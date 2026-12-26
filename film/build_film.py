"""Vogel Escape intro film: builds the scene, renders and encodes all variants.

Everything is self-made cut-out geometry in 3D space; the sparrow uses the same
drawing as public/assets/bird/*.svg. Needs Blender 5.x, ffmpeg and cwebp.

Usage (headless; never touches an open Blender session):
  BL=/Applications/Blender.app/Contents/MacOS/Blender
  $BL -b --factory-startup -P film/build_film.py -- --work DIR
      all five films plus posters -> public/assets/film/
  ... -- --work DIR --variants cookie,cheese     only these treats
  ... -- --work DIR --stills 0,54,97,140         only test stills, in DIR/stills
  ... -- --work DIR --encode-only                re-encode the frames in DIR/frames

DIR receives the frames and vogel-film.blend; keep it outside the repo.
Frame f is shown at f / 24 seconds.
"""

import argparse
import math
import random
import re
import subprocess
import sys
from pathlib import Path

import bpy
from mathutils.geometry import tessellate_polygon

FPS = 24
END = 180
SPOT = 54
DART = 84
SLAM = 97
TURN = 106
BONK = 123
VARIANTS = ["cookie", "apple-pie", "sunflower-seeds", "cheese", "pancake"]

INK = "#3a2417"
SKY, GRASS, ROOF, WOOD = "#a9dcf5", "#7cc46b", "#d0644c", "#c98f5e"
CREAM, WHITE = "#f4efe2", "#ffffff"
TEAL, TEAL_DARK = "#4f9a94", "#35706c"

# Window opening in the facade (world units, x and z).
X0, X1, Z0, Z1 = 1.45, 5.35, 1.35, 5.15
SASH_H = 1.97
RAISED = 1.62
UPPER_Y, LOWER_Y = 0.06, 0.16

BIRD_S = 0.0148
FRONT_S = 0.0128
EPS = 0.003


# ---------------------------------------------------------------- drawing kit
def bezier(a, b, c, d, n=14):
    out = []
    for i in range(1, n + 1):
        t = i / n
        u = 1 - t
        out.append(
            tuple(
                u**3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t**3 * d[k]
                for k in (0, 1)
            )
        )
    return out


def svg(d):
    """Parses absolute M/L/H/V/C/Z path data into [(points, closed), ...]."""
    tokens = re.findall(r"[MLHVCZ]|-?\d*\.?\d+", d)
    subs, pts, cmd, i = [], [], None, 0

    def num():
        nonlocal i
        i += 1
        return float(tokens[i - 1])

    while i < len(tokens):
        if tokens[i].isalpha():
            cmd = tokens[i]
            i += 1
            if cmd == "Z":
                subs.append((pts, True))
                pts = []
                continue
            if cmd == "M" and pts:
                subs.append((pts, False))
                pts = []
        if cmd in "ML":
            pts.append((num(), num()))
        elif cmd == "H":
            pts.append((num(), pts[-1][1]))
        elif cmd == "V":
            pts.append((pts[-1][0], num()))
        elif cmd == "C":
            b, c, e = (num(), num()), (num(), num()), (num(), num())
            pts += bezier(pts[-1], b, c, e)
    if pts:
        subs.append((pts, False))
    return subs


def ell(cx, cy, rx, ry=None, n=40, a0=0.0, a1=360.0):
    ry = rx if ry is None else ry
    full = abs(a1 - a0) >= 360
    steps = n if full else n + 1
    return [
        (
            cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
            cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n)),
        )
        for i in range(steps)
    ]


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def rrect(x0, y0, x1, y1, r):
    return (
        ell(x1 - r, y1 - r, r, n=6, a0=0, a1=90)
        + ell(x0 + r, y1 - r, r, n=6, a0=90, a1=180)
        + ell(x0 + r, y0 + r, r, n=6, a0=180, a1=270)
        + ell(x1 - r, y0 + r, r, n=6, a0=270, a1=360)
    )


def srgb(hex_color):
    values = [int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in values]


def material(color, alpha=1.0):
    name = f"film {color} {alpha:.2f}"
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = (*srgb(color), 1)
    if alpha < 1:
        mix = nodes.new("ShaderNodeMixShader")
        mix.inputs[0].default_value = alpha
        links.new(nodes.new("ShaderNodeBsdfTransparent").outputs[0], mix.inputs[1])
        links.new(emit.outputs[0], mix.inputs[2])
        links.new(mix.outputs[0], out.inputs["Surface"])
        mat.surface_render_method = "BLENDED"
    else:
        links.new(emit.outputs[0], out.inputs["Surface"])
    mat.diffuse_color = (*srgb(color), alpha)
    return mat


class Art:
    """A paper cut-out: every layer lies a hair closer to the camera."""

    def __init__(self, scale=1.0, pivot=(0, 0), up=1):
        self.s, self.p, self.up = scale, pivot, up
        self.verts, self.faces, self.mats, self.names = [], [], [], []
        self.layer = 0

    def _add(self, pts, faces, color, alpha):
        key = (color, alpha)
        if key not in self.names:
            self.names.append(key)
        base, y = len(self.verts), -self.layer * EPS
        for x, z in pts:
            self.verts.append(
                ((x - self.p[0]) * self.s, y, (z - self.p[1]) * self.s * self.up)
            )
        self.faces += [[base + i for i in f] for f in faces]
        self.mats += [self.names.index(key)] * len(faces)

    def fill(self, pts, color, alpha=1.0):
        self.layer += 1
        tris = tessellate_polygon([[(x, z, 0) for x, z in pts]])
        self._add(pts, tris, color, alpha)
        return self

    def stroke(self, pts, w, color=INK, closed=False):
        self.layer += 1
        clean = [p for i, p in enumerate(pts) if i == 0 or math.dist(p, pts[i - 1]) > 1e-6]
        ends = clean + clean[:1] if closed else clean
        for a, b in zip(ends, ends[1:]):
            length = math.dist(a, b)
            if length < 1e-6:
                continue
            nx, nz = -(b[1] - a[1]) / length * w / 2, (b[0] - a[0]) / length * w / 2
            quad = [(a[0] + nx, a[1] + nz), (b[0] + nx, b[1] + nz)]
            quad += [(b[0] - nx, b[1] - nz), (a[0] - nx, a[1] - nz)]
            self._add(quad, [[0, 1, 2, 3]], color, 1.0)
        for p in clean:
            self._add(ell(*p, w / 2, n=12), [list(range(12))], color, 1.0)
        return self

    def shape(self, pts, color, w, ink=INK):
        return self.fill(pts, color).stroke(pts, w, ink, True)

    def path(self, d, fill=None, w=0.0, ink=INK):
        for pts, closed in svg(d):
            if fill:
                self.fill(pts, fill)
            if w:
                self.stroke(pts, w, ink, closed)
        return self

    def build(self, name, loc=(0, 0, 0), parent=None):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        for color, alpha in self.names:
            mesh.materials.append(material(color, alpha))
        mesh.polygons.foreach_set("material_index", self.mats)
        obj = bpy.data.objects.new(name, mesh)
        return place(obj, loc, parent)


def place(obj, loc=(0, 0, 0), parent=None):
    SCENE.collection.objects.link(obj)
    obj.location = loc
    obj.parent = parent
    return obj


def empty(name, loc=(0, 0, 0), parent=None):
    return place(bpy.data.objects.new(name, None), loc, parent)


def quad3d(name, corners, color):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(corners, [], [[0, 1, 2, 3]])
    mesh.materials.append(material(color))
    return place(bpy.data.objects.new(name, mesh))


# ---------------------------------------------------------------- easing
def clamp(t):
    return max(0.0, min(1.0, t))


def ramp(f, a, b):
    return clamp((f - a) / (b - a))


def smooth(t):
    return t * t * (3 - 2 * t)


def out_back(t, k=2.2):
    return 1 + (k + 1) * (t - 1) ** 3 + k * (t - 1) ** 2


def track(f, keys, ease=smooth):
    """Eases between (frame, value) keys; values are numbers or tuples."""
    if f <= keys[0][0]:
        return keys[0][1]
    for (fa, a), (fb, b) in zip(keys, keys[1:]):
        if f <= fb:
            t = ease(ramp(f, fa, fb))
            if isinstance(a, tuple):
                return tuple(p + (q - p) * t for p, q in zip(a, b))
            return a + (b - a) * t
    return keys[-1][1]


# ---------------------------------------------------------------- set
def build_outside():
    quad3d("sky", [(-40, 30, -20), (50, 30, -20), (50, 30, 40), (-40, 30, 40)], SKY)
    quad3d("lawn", [(-40, -14, 0), (50, -14, 0), (50, 14, 0), (-40, 14, 0)], GRASS)
    hills = Art()
    hills.fill(ell(-9, -1.0, 11, 4.2), "#9bd58a").fill(ell(6, -1.5, 13, 4.0), "#8fce7e")
    hills.fill(ell(22, -1.0, 11, 4.4), "#9bd58a").build("hills", (0, 13.9, 0))
    sun = Art().fill(ell(0, 0, 1.5), "#fff0b0").fill(ell(0, 0, 1.12), "#ffdf6b")
    sun.build("sun", (-6.6, 28, 13.3))
    clouds = []
    for i, (x, z, s) in enumerate([(-1.6, 11.2, 1.25), (-10.5, 9.4, 0.8), (13.5, 13.0, 1.0)]):
        art = Art(s)
        art.fill(ell(-1.5, 0.1, 0.9), WHITE).fill(ell(0, 0.55, 1.35), WHITE)
        art.fill(ell(1.6, 0.15, 1.0), WHITE).fill(rrect(-2.4, -0.8, 2.6, 0.25, 0.5), WHITE)
        clouds.append(art.build(f"cloud{i}", (x, 26, z)))
    for i, (x, y, s) in enumerate([(-5.6, 5, 1.1), (-8.2, 8, 1.0), (13.4, 6, 1.4)]):
        art = Art(s).fill(rect(-0.17, 0, 0.17, 2), "#7a5233")
        art.fill(ell(0, 2.5, 1.25), "#5fa653").fill(ell(-0.4, 2.85, 0.75), "#72b864")
        art.build(f"tree{i}", (x, y, 0))
    fence = Art()
    fence.shape(rect(-9, 0.55, 0, 0.72), CREAM, 0.045)
    for i in range(14):
        x = -8.6 + i * 0.62
        fence.shape([(x, 0), (x + 0.3, 0), (x + 0.3, 0.95), (x + 0.15, 1.15), (x, 0.95)], CREAM, 0.045)
    fence.build("fence", (0, 1.2, 0))
    rng = random.Random(4)
    for i, x in enumerate([-3.6, -2.7, -1.5, 0.3, 6.6, 7.4, -4.3]):
        color = ["#f2604a", "#ffd34d", "#e58ac0"][i % 3]
        flower = Art().stroke([(0, 0), (0.02, 0.34)], 0.05, "#4f9447")
        for k in range(5):
            a = math.radians(90 + 72 * k)
            flower.fill(ell(0.1 * math.cos(a), 0.4 + 0.1 * math.sin(a), 0.085, n=16), color)
        flower.fill(ell(0, 0.4, 0.06, n=16), WHITE)
        flower.build(f"flower{i}", (x, -0.9 - rng.random() * 0.8, 0))
    return clouds


def build_house():
    left, right, eave = -0.5, 10.6, 5.6
    face, line = "#f6dfa4", "#ebcb86"
    wall = Art()
    for r in [
        (left, 0, X0, eave), (X1, 0, right, eave), (X0, 0, X1, Z0), (X0, Z1, X1, eave),
    ]:
        wall.fill(rect(*r), face)
    z = 0.95
    while z < eave - 0.2:
        for a, b in [(left, X0), (X1, right)] if Z0 < z < Z1 else [(left, right)]:
            wall.fill(rect(a, z, b, z + 0.035), line)
        z += 0.42
    wall.fill(rect(left, eave - 0.42, right, eave), "#e2c07c")
    wall.shape(rect(left, 0, right, 0.5), "#b9a48c", 0.055)
    for x in [0.6, 1.9, 3.1, 4.4, 5.6, 6.9, 10.3]:
        wall.stroke([(x, 0.05), (x, 0.45)], 0.04, "#8f7b66")
    wall.stroke([(left, 0), (left, eave)], 0.055).stroke([(right, 0), (right, eave)], 0.055)
    wall.build("facade")

    chimney = Art().shape(rect(7.7, 6, 8.75, 8.0), "#9c4a3a", 0.06)
    chimney.shape(rect(7.55, 7.85, 8.9, 8.15), "#b55a47", 0.06)
    chimney.build("chimney", (0, 0.5, 0))
    roof = Art()
    peak, a, b = (5.05, 8.35), (-1.25, 5.45), (11.35, 5.45)
    tri = [a, b, peak]
    roof.fill(tri, ROOF)
    for row in range(1, 6):
        zr = 5.45 + row * 0.47
        half = (peak[1] - zr) / (peak[1] - 5.45) * 6.3
        n = int(half * 2 / 0.62)
        for k in range(n):
            x = 5.05 + (k - (n - 1) / 2) * 0.62
            if half - abs(x - 5.05) > 0.4:
                roof.stroke(ell(x, zr, 0.27, 0.2, n=8, a0=180, a1=360), 0.05, "#b5503b")
    roof.stroke(tri, 0.07, INK, True)
    roof.shape(rect(-1.3, 5.3, 11.4, 5.5), CREAM, 0.055)
    roof.build("roof", (0, -0.35, 0))

    door = Art().shape(rrect(7.75, 0.1, 9.75, 3.9, 0.35), CREAM, 0.055)
    door.shape(rrect(7.95, 0.12, 9.55, 3.7, 0.25), TEAL, 0.05)
    door.shape(ell(8.75, 2.75, 0.45), "#ffe9a8", 0.05)
    door.stroke([(8.75, 2.3), (8.75, 3.2)], 0.05).stroke([(8.3, 2.75), (9.2, 2.75)], 0.05)
    door.shape(rrect(8.25, 0.6, 9.25, 1.8, 0.1), "#5fa9a3", 0.035, TEAL_DARK)
    door.shape(ell(9.3, 1.95, 0.09), "#f2c14e", 0.035)
    door.shape(rect(7.5, 0, 10.0, 0.22), "#b9a48c", 0.05)
    door.build("door", (0, -0.12, 0))

    shutters = []
    for i, x in enumerate([0.12, 5.72]):
        art = Art(pivot=(0, 0)).shape(rrect(0, 0, 0.96, 3.9, 0.06), TEAL, 0.055)
        for k in range(9):
            art.stroke([(0.17, 0.42 + k * 0.38), (0.79, 0.42 + k * 0.38)], 0.05, TEAL_DARK)
        shutters.append(art.build(f"shutter{i}", (x, -0.08, 1.3)))

    trim = Art()
    t = 0.2
    for r in [(X0 - t, Z0, X0, Z1), (X1, Z0, X1 + t, Z1), (X0 - t, Z1, X1 + t, Z1 + 0.24)]:
        trim.shape(rect(*r), CREAM, 0.05)
    trim.build("trim", (0, -0.12, 0))
    sill = Art().shape(rrect(X0 - 0.36, Z0 - 0.2, X1 + 0.36, Z0, 0.06), CREAM, 0.05)
    sill.build("sill", (0, -0.3, 0))
    for name, xs, zs in [("jambL", X0, None), ("jambR", X1, None), ("sillTop", None, Z0)]:
        if zs is None:
            c = [(xs, -0.12, Z0), (xs, 0.4, Z0), (xs, 0.4, Z1), (xs, -0.12, Z1)]
        else:
            c = [(X0 - 0.3, -0.3, zs), (X1 + 0.3, -0.3, zs), (X1 + 0.3, 0.4, zs), (X0 - 0.3, 0.4, zs)]
        quad3d(name, c, "#ddd3bd" if zs is None else "#fffaf0")

    box = Art().shape(rrect(1.75, 0.55, 5.05, 1.0, 0.06), WOOD, 0.05)
    box.stroke([(2.0, 0.78), (4.8, 0.78)], 0.035, "#a86f48").build("flowerbox", (0, -0.62, 0))
    blooms = []
    for i in range(9):
        x = 2.0 + i * 0.35
        art = Art()
        art.fill(ell(-0.12, 0.05, 0.16, 0.11, n=16), "#4f9447")
        art.fill(ell(0.13, 0.04, 0.16, 0.11, n=16), "#5fa653")
        color = ["#f2604a", "#ffffff", "#e58ac0"][i % 3]
        for k in range(5):
            a = math.radians(90 + 72 * k)
            art.fill(ell(0.085 * math.cos(a), 0.17 + 0.085 * math.sin(a), 0.075, n=14), color)
        art.fill(ell(0, 0.17, 0.05, n=12), "#ffd34d")
        blooms.append(art.build(f"bloom{i}", (x, -0.57, 0.98)))
    return shutters, blooms


def build_inside():
    room = Art().fill(rect(-0.4, 0.1, 9, 5.55), "#b9ddb0")
    for row in range(12):
        for k in range(19):
            x, z = -0.1 + k * 0.5 + (0.25 if row % 2 else 0), 0.3 + row * 0.45
            room.fill(ell(x, z, 0.085, n=14), "#a6d09c")
    room.build("wallpaper", (0, 2.6, 0))
    quad3d("tabletop", [(0.2, 0.5, 1.47), (8, 0.5, 1.47), (8, 1.9, 1.47), (0.2, 1.9, 1.47)], "#dba878")
    Art().shape(rect(0.2, 1.2, 8, 1.47), WOOD, 0.045).build("tableedge", (0, 0.49, 0))
    for side, x in [(1, X0 - 0.12), (-1, X1 + 0.12)]:
        art = Art()
        cloth = svg("M0 5.2 L1.15 5.2 C1.0 4.4 0.75 3.7 0.2 3.3 C0.35 2.6 0.35 2.0 0.3 1.3 L-1.5 1.3 L-1.5 5.2 Z")
        pts = [(px * side, pz) for px, pz in cloth[0][0]]
        art.shape(pts, "#f2866f", 0.045)
        for d in ["M0.35 5.1 C0.35 4.4 0.25 3.9 0.12 3.4", "M0.75 5.1 C0.68 4.4 0.5 3.9 0.2 3.45"]:
            art.stroke([(px * side, pz) for px, pz in svg(d)[0][0]], 0.035, "#d0644c")
        art.shape(rrect(min(0, 0.34 * side), 3.2, max(0, 0.34 * side), 3.36, 0.05), "#ffe08a", 0.035)
        art.build(f"curtain{side}", (x, 1.95, 0))
    lamp = Art().stroke([(0, 0), (0, -0.55)], 0.04)
    lamp.shape([(-0.2, -0.5), (0.2, -0.5), (0.52, -0.98), (-0.52, -0.98)], "#ffd34d", 0.045)
    lamp.shape(ell(0, -0.98, 0.17, n=20, a0=180, a1=360), "#fff6d8", 0.04)
    return lamp.build("lamp", (3.4, 1.8, 5.35))


def glass(x0, z0, x1, z1):
    """Tint plus slanted highlights, without overlaps so the alpha stays even."""
    art = Art().fill(rect(x0, z0, x1, z1), "#d9f2ff", 0.022)
    h = z1 - z0
    slant = 0.55 * h
    for a, w in [(0.01, 0.05), (0.36, 0.17), (0.44, 0.06), (0.67, 0.11)]:
        x = x0 + a * (x1 - x0) + slant * 0.2
        art.fill([(x, z0), (x + w, z0), (x + w + slant, z1), (x + slant, z1)], WHITE, 0.2)
    return art


def build_sashes():
    def frame(z_bottom, bottom, top, side, muntin):
        art, h = Art(), SASH_H
        x0, x1 = X0 + 0.02, X1 - 0.02
        a, b, c, d = x0 + side, x1 - side, z_bottom + bottom, z_bottom + h - top
        for r in [
            (x0, z_bottom, a, z_bottom + h), (b, z_bottom, x1, z_bottom + h),
            (a, z_bottom, b, c), (a, d, b, z_bottom + h),
        ]:
            art.fill(rect(*r), "#fffdf5")
        art.stroke(rect(x0, z_bottom, x1, z_bottom + h), 0.05, INK, True)
        art.stroke(rect(a, c, b, d), 0.045, INK, True)
        if muntin:
            m = (x0 + x1) / 2
            art.shape(rect(m - 0.06, c, m + 0.06, d), "#fffdf5", 0.04)
        return art, (a, c, b, d)

    art, hole = frame(Z1 - SASH_H, 0.15, 0.15, 0.16, True)
    art.build("upperSash", (0, UPPER_Y, 0))
    glass(*hole).build("upperGlass", (0, UPPER_Y + 0.02, 0))
    lower = empty("lowerSash", (0, LOWER_Y, 0))
    art, hole = frame(Z0, 0.24, 0.15, 0.16, False)
    for x in (2.35, 4.45):
        art.shape(rrect(x - 0.18, Z0 + 0.075, x + 0.18, Z0 + 0.155, 0.035), "#f2c14e", 0.035)
    art.build("lowerFrame", (0, 0, 0), lower)
    glass(*hole).build("lowerGlass", (0, 0.02, 0), lower)
    return lower


# ---------------------------------------------------------------- sparrow
BODY = (
    "M34 74 C34 54 56 48 68 38 C70 20 84 12 96 16 C110 20 114 34 110 46 "
    "C110 74 96 94 68 94 C48 94 34 88 34 74 Z"
)
WINGS = {
    "up": (
        "M52 58 C40 40 28 14 34 4 C44 6 50 14 54 18 C58 14 64 16 65 24 C72 26 78 44 74 58 Z",
        "M50 48 C42 34 37 20 38 12 M58 46 C54 34 53 26 54 20",
    ),
    "mid": (
        "M74 56 C58 44 32 42 10 50 C14 58 22 60 26 61 C24 66 32 70 38 69 C46 76 66 74 76 66 Z",
        "M26 61 C38 58 48 58 56 60 M38 69 C46 66 52 66 58 67",
    ),
    "down": (
        "M74 54 C60 52 44 58 40 72 C36 84 36 94 40 100 C48 98 52 94 54 90 C60 92 64 88 65 83 "
        "C74 80 80 68 78 58 Z",
        "M54 90 C52 82 54 74 58 68 M65 83 C64 77 66 72 68 68",
    ),
    "sit": (
        "M78 56 C62 48 42 56 24 72 C34 78 52 82 66 78 C76 74 82 64 78 56 Z",
        "M36 72 C48 72 58 70 66 64 M48 78 C58 77 66 73 71 68",
    ),
}


def build_side_bird(root):
    def art(px=70, py=60):
        return Art(BIRD_S, (px, py), -1)

    def at(px, py, layer):
        return ((px - 70) * BIRD_S, -layer * 0.05, (60 - py) * BIRD_S)

    w, parts = 3.5, {}
    body = art()
    body.path("M54 90 L44 97 M64 92 L54 99", None, 4, "#d9822b")
    body.path("M40 66 L6 74 L4 84 L14 86 L46 82 Z", "#6f4526", w)
    body.path(BODY, "#a06a3c")
    body.path(
        "M50 86 C66 88 84 78 88 58 C96 60 104 56 108 52 C106 76 94 93 68 93 C60 93 54 90 50 86 Z",
        "#f2ddba",
    )
    body.path("M71 34 C74 20 86 13 97 17 C104 19 109 24 110.5 30 C98 24 84 26 71 34 Z", "#7d4a2a")
    body.fill(ell(86, 50, 6.5, 4.5), "#f29c86")
    body.path("M102 52 C104 58 100 64 94 62 C96 58 98 54 102 52 Z", INK)
    body.path(BODY, None, w)
    parts["body"] = body.build("sideBody", (0, 0, 0), root)
    beak = art().path("M109 36 L125 43 L109 50 Z", "#f2a33a", w)
    parts["beak"] = beak.build("sideBeak", (0, -0.05, 0), root)
    beak = art().path("M108 41 L119 52 L105 53 Z", "#d9822b", w)
    beak.path("M108 33 L126 38 L109 46 Z", "#f2a33a", w)
    parts["beakOpen"] = beak.build("sideBeakOpen", (0, -0.05, 0), root)
    eye = art(94, 38).shape(ell(94, 38, 8), WHITE, 2.5)
    parts["eye"] = eye.build("sideEye", at(94, 38, 1), root)
    pupil = art(96.5, 38).fill(ell(96.5, 38, 4.8), "#22130b").fill(ell(98.5, 36, 1.7), WHITE)
    parts["pupil"] = pupil.build("sidePupil", at(96.5, 38, 1.5), root)
    for name, (shape, lines) in WINGS.items():
        wing = art().path(shape, "#8a5a34", w).path(lines, None, 2.5)
        parts[f"wing_{name}"] = wing.build(f"wing_{name}", (0, -0.1, 0), root)
    return parts


def mirrored(d):
    return [([(-x, y) for x, y in pts], closed) for pts, closed in svg(d)]


def build_front_bird(root):
    def art(px=0, py=0):
        return Art(FRONT_S, (px, py), -1)

    def at(px, py, layer):
        return (px * FRONT_S, -layer * 0.03, -py * FRONT_S)

    w, parts = 3.8, {}
    half = svg("M0 -52 C20 -52 32 -40 32 -22 C32 -10 44 0 44 20 C44 40 26 50 0 50")[0][0]
    outline = half + [(-x, y) for x, y in reversed(half[1:-1])]
    body = art()
    for s in (-1, 1):
        for dx in (-7, 0, 7):
            body.stroke([(15 * s, 46), (15 * s + dx, 60)], 4.2, "#d9822b")
    body.fill(outline, "#a06a3c")
    belly = svg("M0 12 C16 12 31 14 33 26 C34 40 20 48.5 0 48.5")[0][0]
    body.fill(belly + [(-x, y) for x, y in reversed(belly[1:-1])], "#f2ddba")
    cap = svg("M0 -51 C19 -51 31 -40 31 -24 C22 -36 8 -36 0 -27")[0][0]
    body.fill(cap + [(-x, y) for x, y in reversed(cap[1:-1])], "#7d4a2a")
    for s in (-1, 1):
        body.fill(ell(25 * s, 0, 7.5, 5), "#f29c86")
    body.fill(svg("M-11 17 C-6 13 6 13 11 17 C10 25 4 31 0 32 C-4 31 -10 25 -11 17 Z")[0][0], INK)
    body.stroke(outline, w, INK, True)
    parts["body"] = body.build("frontBody", (0, 0, 0), root)
    for s, name in ((-1, "L"), (1, "R")):
        eye = art().shape(ell(0, 0, 11.5), WHITE, 3)
        parts[f"eye{name}"] = eye.build(f"frontEye{name}", at(13.5 * s, -18, 2), root)
        pupil = art().fill(ell(0, 0, 5), "#22130b").fill(ell(1.7, -1.8, 1.8), WHITE)
        parts[f"pupil{name}"] = pupil.build(f"frontPupil{name}", at(13.5 * s, -18, 3), root)
        lid = art().shape(ell(0, 0, 11.5), "#a06a3c", 3).stroke([(-9, 2), (0, 5), (9, 2)], 3)
        parts[f"lid{name}"] = lid.build(f"frontLid{name}", at(13.5 * s, -18, 3.5), root)
        brow = art().stroke([(-6 * s, -3), (0, -1.5), (6 * s, 2.5)], 3.4)
        parts[f"brow{name}"] = brow.build(f"frontBrow{name}", at(14 * s, -36, 3), root)
        wing = art()
        shape = (
            "M-6 10 C-2 -4 4 -14 7 -26 C10 -36 20 -35 20 -26 C24 -34 34 -30 32 -20 "
            "C37 -24 45 -18 41 -8 C36 6 18 22 0 22 Z"
        )
        lines = "M20 -24 C18 -16 15 -10 12 -5 M32 -18 C29 -10 25 -4 20 1"
        for d, fill, lw in ((shape, "#8a5a34", w), (lines, None, 2.6)):
            for pts, closed in svg(d) if s > 0 else mirrored(d):
                if fill:
                    wing.fill(pts, fill)
                wing.stroke(pts, lw, INK, closed)
        parts[f"wing{name}"] = wing.build(f"frontWing{name}", at(35 * s, 8, 2), root)
    mouth = art()
    mouth.shape(ell(0, 8, 10.5, 11.5), "#8c2434", 3.2).fill(ell(0, 14, 6.2, 4), "#f2788a")
    parts["mouth"] = mouth.build("frontMouth", at(0, 0, 3), root)
    beak = art().path("M-10 -1 C-6 -9 6 -9 10 -1 C6 4 2 6 0 8 C-2 6 -6 4 -10 -1 Z", "#f2a33a", 3.2)
    parts["beak"] = beak.build("frontBeak", at(0, -3, 4), root)
    return parts


# ---------------------------------------------------------------- treats
TREAT_S = 0.0158


def plate(art, rx=52):
    art.shape(ell(0, -5, rx, 7.5), CREAM, 3.2)
    art.fill(ell(0, -6.5, rx * 0.72, 4), "#dcd3c0")


def cookie(art):
    plate(art)
    edge = []
    for i in range(72):
        a = math.tau * i / 72
        r = 35 + 0.9 * math.sin(7 * a) + 0.7 * math.sin(11 * a + 1)
        edge.append((r * math.cos(a), -41 + r * math.sin(a)))
    art.fill(edge, "#c8843f")
    art.fill([(x * 0.93 - 1.5, (y + 41) * 0.92 - 43) for x, y in edge], "#e5ab64")
    art.stroke(edge, 3.8, INK, True)
    chips = [(-14, -58, 6), (8, -63, 5), (21, -47, 6.2), (0, -43, 6.6), (-22, -38, 5.4),
             (-9, -23, 6), (13, -26, 6.4), (26, -30, 3.6), (-5, -70, 3.4), (-26, -51, 3.2)]
    for i, (x, y, r) in enumerate(chips):
        art.fill(ell(x, y, r, r * 0.86, n=9), "#4f2a18")
        art.fill(ell(x - r * 0.3, y - r * 0.3, r * 0.28, n=10), "#9a6a4a")
    for x, y in [(-15, -45), (12, -53), (4, -30), (-17, -28), (24, -38), (3, -54)]:
        art.fill(ell(x, y, 1.3, n=8), "#b8742f")


def apple_pie(art):
    cy, rx, ry = -42, 43, 23
    art.shape([(-45, -36), (45, -36), (37, -3), (-37, -3)], "#e9f3f8", 3.8)
    art.fill([(-39.5, -18), (39.5, -18), (37.8, -11), (-37.8, -11)], "#6fa9d8")
    art.shape(ell(0, cy, rx + 3, ry + 3), "#c98238", 3.8)
    art.fill(ell(0, cy, rx - 5, ry - 4), "#b8402c")
    a, b = rx - 5, ry - 4
    turn = math.radians(52)
    for sign in (1, -1):
        c, s = math.cos(turn * sign), math.sin(turn * sign)
        for k in (-0.62, 0, 0.62):
            pts = []
            for off, direction in ((-0.15, 1), (0.15, -1)):
                v = k + off
                u = math.sqrt(max(0, 1 - v * v)) * direction
                pts += [(-u, v), (u, v)]
            strip = [((u * c - v * s) * a, cy + (u * s + v * c) * b) for u, v in pts]
            art.shape(strip, "#f0b862" if sign > 0 else "#f6c878", 2.2, "#7d4a22")
    for i in range(30):
        ang = math.tau * (i + 0.5) / 30
        x, y = rx * math.cos(ang), cy + ry * math.sin(ang)
        art.shape(ell(x, y, 5.6, 4.4, n=16), "#eaa94f", 2.2, "#7d4a22")
    art.stroke(ell(0, cy, rx + 5.8, ry + 4.8, n=60), 3.4, INK, True)


def sunflower_seeds(art):
    def seed(x, y, ang, k):
        c, s = math.cos(math.radians(ang)), math.sin(math.radians(ang))

        def turn(pts):
            return [(x + ((p - 20) * c - (q - 26) * s) * k, y + ((p - 20) * s + (q - 26) * c) * k)
                    for p, q in pts]

        body = svg("M20 3 C30 14 36 26 33 36 C30 45 10 45 7 36 C4 26 10 14 20 3 Z")[0][0]
        art.shape(turn(body), "#fff3d0", 3.0)
        for pts, _ in svg("M20 9 C18 20 17 32 19 41 M14 18 C10 26 10 33 12 39 M26 18 C30 26 30 33 28 39"):
            art.stroke(turn(pts), 3.4 * k, "#5b4636")

    rows = [(-54, [(-12, -20), (10, 24)]), (-47, [(-29, -50), (0, 4), (28, 48)]),
            (-41, [(-17, 28), (15, -30)]), (-37, [(-36, -75), (-3, 85), (35, 70)])]
    for y, items in rows:
        for x, ang in items:
            seed(x, y, ang, 0.66)
    art.path("M-50 -36 C-48 -12 -30 -2 0 -2 C30 -2 48 -12 50 -36 Z", "#dc583a", 4)
    art.path("M-41 -28 C-34 -25 -24 -23.5 -16 -23", None, 4, "#ffdf9c")
    for k in range(10):
        a = math.tau * k / 10
        art.shape(ell(12 * math.cos(a) + 4, -18 + 12 * math.sin(a) * 0.95, 4.6, n=14), "#ffcf3f", 1.6)
    art.shape(ell(4, -18, 8), "#6b4226", 1.8)
    seed(52, -8, 78, 0.6)
    seed(-54, -8, -65, 0.6)


def cheese(art):
    plate(art, 56)
    art.shape([(-46, -8), (46, -8), (46, -42), (-46, -36)], "#ffc83a", 3.8)
    art.shape([(-46, -36), (46, -42), (18, -70)], "#ffe384", 3.8)
    for x, y, rx, ry in [(-24, -22, 8, 7), (4, -29, 5.5, 5), (23, -20, 9.5, 8.5), (-3, -14, 4, 3.4),
                         (38, -34, 3.6, 3.4), (-37, -30, 3, 2.7)]:
        art.shape(ell(x, y, rx, ry), "#e2951f", 2.4)
        art.fill(ell(x + rx * 0.15, y + ry * 0.28, rx * 0.62, ry * 0.52), "#f2ad2e")
    for x, y, rx, ry in [(14, -53, 8, 4.2), (-10, -45, 5.4, 2.8), (31, -48, 4, 2.2)]:
        art.shape(ell(x, y, rx, ry), "#f0b83c", 2.2)


def pancake(art):
    plate(art, 58)
    rx, ry, t = 45, 13, 7
    for i, dx in enumerate([1, -2, 2, -1, 1]):
        y = -14 - i * 8
        slab = ell(dx, y, rx, ry, a0=0, a1=180) + ell(dx, y - t, rx, ry, a0=180, a1=360)
        art.shape(slab, "#f4cf86", 3.4)
        art.fill(ell(dx, y - t, rx - 1.6, ry - 1.4), "#d99548")
    y = -14 - 4 * 8 - 7
    art.fill(ell(1, y, rx - 6, ry - 3.4), "#c67c33")
    art.path(
        "M-31 -54 C-26 -63 -8 -61 4 -62 C20 -63 36 -60 35 -53 C35 -49 32 -47 31 -45 L31 -28 "
        "C31 -22 23 -22 23 -28 L23 -41 C20 -39 14 -39 11 -39 L11 -20 C11 -13 2 -13 2 -20 L2 -39 "
        "C-6 -39 -11 -40 -14 -41 L-14 -31 C-14 -25 -22 -25 -22 -31 L-22 -45 C-28 -47 -33 -50 -31 -54 Z",
        "#8c3b14", 2.8,
    )
    art.path("M-22 -55 C-16 -58 -8 -58 -3 -58", None, 2.8, "#d88a4a")
    art.stroke([(6.5, -34), (6.5, -22)], 2.2, "#d88a4a")
    art.shape([(-2, -61), (13, -57), (22, -63), (7, -68)], "#fff0a0", 2.6)
    art.shape([(-2, -61), (13, -57), (13, -51), (-2, -55)], "#ffe169", 2.6)
    art.shape([(13, -57), (22, -63), (22, -57), (13, -51)], "#f4c945", 2.6)


TREATS = {
    "cookie": cookie, "apple-pie": apple_pie, "sunflower-seeds": sunflower_seeds,
    "cheese": cheese, "pancake": pancake,
}
TREAT_AT = (4.38, 1.0, 1.47)


def build_treats():
    groups = {}
    for name, draw in TREATS.items():
        art = Art(TREAT_S, (0, 0), -1)
        draw(art)
        groups[name] = [art.build(f"treat {name}", TREAT_AT)]
    steam = []
    for i, x in enumerate((-0.32, 0.02, 0.36)):
        pts = []
        for k in range(17):
            u = k / 16
            pts.append((0.07 * math.sin(u * 7.5), u * 0.62, 0.035 * math.sin(math.pi * u) + 0.004))
        ribbon = [(a - r, b) for a, b, r in pts] + [(a + r, b) for a, b, r in reversed(pts)]
        art = Art().fill(ribbon, WHITE, 0.75)
        wisp = art.build(f"steam{i}", (TREAT_AT[0] + x, 0.9, 2.55))
        steam.append(wisp)
    groups["apple-pie"] += steam
    return groups, steam


# ---------------------------------------------------------------- effects
def build_effects():
    fx = {}
    mark = Art().path("M-0.13 0.95 C-0.13 1.12 0.13 1.12 0.13 0.95 L0.075 0.36 C0.06 0.27 -0.06 0.27 -0.075 0.36 Z",
                      "#f2604a", 0.06)
    mark.shape(ell(0, 0.1, 0.1), "#f2604a", 0.06)
    fx["mark"] = mark.build("mark")
    star = []
    for k in range(8):
        r, a = (0.3 if k % 2 == 0 else 0.075), math.radians(90 + 45 * k)
        star.append((r * math.cos(a), r * math.sin(a)))
    for i in range(2):
        fx[f"star{i}"] = Art().shape(star, "#fff6c9", 0.035).build(f"star{i}")
    fx["puffs"] = []
    for i in range(10):
        puff = Art()
        blobs = [(-0.17, -0.02, 0.17), (0.02, 0.1, 0.22), (0.2, -0.03, 0.16), (0.02, -0.08, 0.17)]
        for x, z, r in blobs:
            puff.fill(ell(x, z, r + 0.035), INK)
        for x, z, r in blobs:
            puff.fill(ell(x, z, r), "#fff8ea")
        fx["puffs"].append(puff.build(f"puff{i}"))
    burst = Art()
    for cx, angles in ((X0 - 0.1, (125, 155, 185, 212)), (X1 + 0.1, (55, 25, -5, -32))):
        for k, deg in enumerate(angles):
            a = math.radians(deg)
            dx, dz = math.cos(a), math.sin(a)
            r0, r1 = 0.36, 0.95 if k % 2 == 0 else 0.75
            pts = [(cx + dx * r0 - dz * 0.03, Z0 + 0.1 + dz * r0 + dx * 0.03),
                   (cx + dx * r1 - dz * 0.085, Z0 + 0.1 + dz * r1 + dx * 0.085),
                   (cx + dx * r1 + dz * 0.085, Z0 + 0.1 + dz * r1 - dx * 0.085),
                   (cx + dx * r0 + dz * 0.03, Z0 + 0.1 + dz * r0 - dx * 0.03)]
            burst.shape(pts, "#ffd34d", 0.04)
    fx["burst"] = burst.build("burst", (0, -0.75, 0))
    fx["lines"] = []
    for i in range(3):
        fx["lines"].append(Art().fill([(0, -0.045), (0.08, 0), (0, 0.045), (-1, 0)], WHITE).build(f"line{i}"))
    feather = Art()
    feather.path("M-0.26 0 C-0.16 0.14 0.12 0.15 0.3 0.04 C0.18 -0.1 -0.1 -0.13 -0.26 0 Z", "#8a5a34", 0.04)
    feather.stroke([(-0.38, -0.02), (0.14, 0.03)], 0.03)
    fx["feather"] = feather.build("feather")
    fog = Art().fill(ell(0, 0, 0.36, 0.25), WHITE, 0.05)
    fx["fog"] = fog.build("fog")
    return fx


# ---------------------------------------------------------------- animation
def flight(f):
    """Position of the sparrow outside, until it stops in the air."""
    x = track(f, [(0, -3.0), (SPOT - 2, 0.55)], lambda t: 0.55 * t + 0.45 * smooth(t))
    z = track(f, [(0, 5.0), (14, 3.8), (36, 4.3), (SPOT - 2, 3.0)])
    th = math.tau * smooth(ramp(f, 11, 37))
    return x + 0.85 * math.sin(th), -1.6 + 0.6 * ramp(f, 30, SPOT), z + 0.85 * (1 - math.cos(th))


def wrap(a):
    return (a + math.pi) % math.tau - math.pi


def bird_state(f):
    """Everything about the sparrow at frame f."""
    s = {"front": False, "rot": 0.0, "sx": 1.0, "sz": 1.0, "wing": "mid", "eye": 1.0, "pupil": 1.0,
         "look": (0, 0), "open": False}
    flap = ["up", "mid", "down", "mid"]
    if f < SPOT:
        s["pos"] = flight(f)
        a, b = flight(f - 1), flight(f + 1)
        th = smooth(ramp(f, 11, 37))
        if 0 < th < 1:
            tangent = math.atan2(b[2] - a[2], b[0] - a[0])
            blend = smooth(min(1, min(f - 11, 37 - f) / 5))
            s["rot"] = math.tau * th + wrap(tangent - math.tau * th) * blend * 0.8
        else:
            s["rot"] = 0.6 * math.atan2(b[2] - a[2], max(0.05, b[0] - a[0]))
        brake = ramp(f, 45, 50) * (1 - ramp(f, 51, SPOT))
        s["rot"] += 0.45 * brake
        s["wing"] = flap[(f // 2) % 4]
    elif f < DART:
        t = f - SPOT
        hop = 0.34 * math.sin(math.pi * ramp(t, 0, 9))
        bob = 0.05 * math.sin(t * 0.8) * ramp(t, 9, 13)
        back = smooth(ramp(f, DART - 7, DART - 1))
        s["pos"] = (0.55 - 0.42 * back, -1.0, 3.0 + hop + bob + 0.12 * back)
        s["rot"] = 0.12 * math.sin(math.pi * ramp(t, 0, 9)) - 0.22 * ramp(t, 10, 14) * (1 - back) - 0.32 * back
        s["wing"] = "up" if t < 5 else flap[(f // 2) % 4]
        pop = out_back(ramp(t, 0, 5))
        s["eye"] = 1 + 0.42 * pop - 0.17 * ramp(t, 14, 20)
        s["pupil"] = 1 + 0.25 * ramp(t, 8, 12)
        s["look"] = (2.2 * ramp(t, 0, 3), 1.6 * ramp(t, 4, 8))
        s["open"] = 1 <= t < 22
        s["sx"], s["sz"] = 1 + 0.02 * back - 0.12 * back, 1 + 0.1 * back
        if t < 9:
            k = math.sin(math.pi * ramp(t, 0, 9))
            s["sx"], s["sz"] = 1 - 0.07 * k, 1 + 0.09 * k
    elif f < SLAM:
        t = ramp(f, DART - 1, DART + 7)
        e = t * t * (2.2 - 1.2 * t) if t < 1 else 1
        # Stays in front of the wall until tail and all are within the opening.
        y = track(f, [(DART - 1, -1.0), (DART + 6, -0.35), (DART + 9, 0.8)], lambda u: u)
        s["pos"] = (0.13 + 2.65 * e, y, 3.12 - 0.92 * smooth(t) + 0.28 * ramp(f, DART + 7, SLAM - 1))
        fast = math.sin(math.pi * t)
        s["rot"] = -0.32 * fast + 0.22 * ramp(f, DART + 6, DART + 9) * (1 - ramp(f, DART + 9, SLAM))
        s["sx"], s["sz"] = 1 + 0.16 * fast, 1 - 0.14 * fast
        s["wing"] = "sit" if f < DART + 7 else flap[(f // 2) % 4]
        s["eye"], s["pupil"], s["look"] = 1.2, 1.2, (2, 1)
        s["open"] = f >= DART + 8
    elif f < TURN + 3:
        t = f - SLAM
        jump = 0.1 * math.sin(math.pi * ramp(t, 0, 7))
        shiver = 0.025 * (-1) ** f if 1 <= t <= 9 else 0
        s["pos"] = (2.78 + shiver, 0.8, 2.48 + jump * (t > 0) - 0.12 * smooth(ramp(t, 0, 8)))
        s["wing"] = "mid" if t == 0 else "up"
        s["eye"], s["pupil"] = 1.5, 0.55
        s["look"] = (-2.5 * ramp(t, 5, 8), 0)
        s["sx"] = max(0.16, math.cos(math.pi / 2 * ramp(f, TURN - 1, TURN + 3)))
        s["sz"] = 1 + 0.1 * math.sin(math.pi * ramp(t, 0, 7))
    else:
        s["front"] = True
        t = ramp(f, BONK - 7, BONK)
        go = t * t
        s["pos"] = (2.78 - 0.2 * go, 0.8 - 0.42 * go, 2.36 + 0.03 * go)
        s["sx"] = max(0.16, out_back(ramp(f, TURN + 2, TURN + 8), 1.4))
        hit = f - BONK
        if hit >= 0:
            k = math.exp(-hit * 0.32) * math.cos(hit * 0.95)
            s["sx"], s["sz"] = 1 + 0.17 * k, 1 - 0.15 * k
            x, y, z = s["pos"]
            s["pos"] = (x, y, z - 0.09 * smooth(ramp(f, BONK + 18, END - 8)))
        air = max(0, 1 - ramp(f, BONK - 5, BONK))
        s["flap"] = 0.55 * math.sin(f * 1.9) * air + 0.06 * ramp(f, BONK - 5, BONK) + (
            0.12 * math.exp(-max(0, hit) * 0.25) * math.sin(max(0, hit) * 1.3))
        s["pupil"] = 0.62
        glance = smooth(ramp(f, BONK + 24, BONK + 27)) * (1 - smooth(ramp(f, BONK + 36, BONK + 39)))
        s["look"] = (5.5 * glance, 2.0 * glance)
        s["eye"] = 1.0 + (0.12 * math.exp(-hit * 0.2) if hit >= 0 else 0.08)
        s["blink"] = f in (BONK, BONK + 1) or f in (BONK + 16, BONK + 17, BONK + 41, BONK + 42)
    return s


def pane_offset(f):
    if f < SLAM - 4:
        wobble = 0.03 * math.sin((f - DART - 4) * 2.2) if DART + 4 < f else 0
        return RAISED + wobble
    if f <= SLAM:
        t = (f - (SLAM - 4)) / 4
        return RAISED * (1 - t * t)
    return [0, 0.13, 0.17, 0.12, 0, 0.05, 0.03, 0][min(7, f - SLAM)]


def camera_state(f):
    w = track(f, [(0, 16.3), (8, 16.0), (SPOT - 2, 8.8), (DART - 2, 8.3), (SLAM - 2, 7.2), (BONK - 4, 6.5), (END, 5.4)])
    cx = track(f, [(0, 2.95), (8, 2.9), (SPOT - 2, 2.75), (DART - 2, 2.65), (SLAM, 3.3), (END, 3.3)])
    cz = track(f, [(0, 3.95), (8, 3.9), (SPOT - 2, 3.05), (DART - 2, 2.9), (SLAM, 2.75), (BONK, 2.6), (END, 2.5)])
    for start, amp in ((SLAM, 0.17), (BONK, 0.045)):
        t = f - start
        if 0 <= t < 14:
            k = amp * math.exp(-t * 0.3)
            cz += -k * math.cos(t * 2.4)
            cx += 0.45 * k * math.sin(t * 2.9)
    return cx, -w / 0.8, cz


def animate(rig):
    keyed = {}

    def put(obj, f, loc=None, scale=None, rot=None, show=None):
        if loc is not None:
            obj.location = loc
            obj.keyframe_insert("location", frame=f)
        if scale is not None:
            obj.scale = scale if isinstance(scale, tuple) else (scale,) * 3
            obj.keyframe_insert("scale", frame=f)
        if rot is not None:
            obj.rotation_euler = (0, -rot, 0)
            obj.keyframe_insert("rotation_euler", frame=f)
        if show is not None and keyed.get(obj.name) != show:
            keyed[obj.name] = show
            obj.hide_render = obj.hide_viewport = not show
            obj.keyframe_insert("hide_render", frame=f)
            obj.keyframe_insert("hide_viewport", frame=f)

    side, front, fx = rig["side"], rig["front"], rig["fx"]
    base = {o.name: o.location.copy() for o in SCENE.objects}
    rng = random.Random(7)
    puffs = [(X0 + 0.1 - 0.1 * i, -1) if i < 5 else (X1 - 0.1 + 0.1 * (i - 5), 1) for i in range(10)]
    puffs = [(x, d * rng.uniform(0.5, 1.5), rng.uniform(0.15, 0.85), rng.uniform(0.8, 1.35)) for x, d in puffs]

    for f in range(END):
        put(rig["camera"], f, camera_state(f))
        put(rig["lower"], f, (0, LOWER_Y, pane_offset(f)))

        b = bird_state(f)
        put(rig["bird"], f, b["pos"], (b["sx"], 1, b["sz"]), b["rot"])
        is_side = not b["front"]
        put(side["body"], f, show=is_side)
        put(side["beak"], f, show=is_side and not b["open"])
        put(side["beakOpen"], f, show=is_side and b["open"])
        for name in WINGS:
            put(side[f"wing_{name}"], f, show=is_side and b["wing"] == name)
        lx, ly = b["look"]
        eye = b["eye"]
        p0 = base[side["pupil"].name]
        put(side["eye"], f, scale=(eye, 1, eye), show=is_side)
        put(side["pupil"], f, (p0[0] + lx * BIRD_S, p0[1], p0[2] - ly * BIRD_S), (b["pupil"], 1, b["pupil"]), show=is_side)
        for name in ("body", "mouth", "beak"):
            put(front[name], f, show=not is_side)
        for n, sign in (("L", 1), ("R", -1)):
            blink = b.get("blink", False)
            p0 = base[front[f"pupil{n}"].name]
            put(front[f"eye{n}"], f, scale=(eye, 1, eye), show=not is_side and not blink)
            put(front[f"pupil{n}"], f, (p0[0] + lx * FRONT_S, p0[1], p0[2] - ly * FRONT_S),
                (b["pupil"], 1, b["pupil"]), show=not is_side and not blink)
            put(front[f"lid{n}"], f, show=not is_side and blink)
            put(front[f"brow{n}"], f, show=not is_side)
            put(front[f"wing{n}"], f, rot=b.get("flap", 0) * -sign, show=not is_side)

        t = f - SPOT
        px, py, pz = b["pos"]
        size = out_back(ramp(t, 0, 5), 3) * (1 - ramp(t, 20, 23))
        put(fx["mark"], f, (px + 0.5, py - 0.05, pz + 0.74), max(0.001, 0.85 * size), 0.12 * math.sin(t * 0.9) - 0.1,
            show=0 < t < 23)
        for i, (dx, dz, start) in enumerate(((-0.62, 1.08, 6), (0.66, 0.86, 11))):
            u = ramp(t, start, start + 13)
            put(fx[f"star{i}"], f, (TREAT_AT[0] + dx, 0.85, TREAT_AT[2] + dz), max(0.001, math.sin(math.pi * u)),
                u * 1.2, show=0 < u < 1)

        for i, line in enumerate(fx["lines"]):
            u = f - DART
            on = 1 <= u <= 6
            tail = bird_state(max(DART, f - 1))["pos"]
            put(line, f, (tail[0] - 0.75 - 0.18 * (i % 2), tail[1] + 0.02, tail[2] + 0.55 - 0.32 * i), (1.0 + 0.5 * (i % 2), 1, 1), -0.3,
                show=on)
        t = f - SLAM
        for i, (puff, (x, vx, vz, size)) in enumerate(zip(fx["puffs"], puffs)):
            u = ramp(t, -0.5, 17 + 3 * (i % 3))
            go = 1 - (1 - u) ** 3
            grow = size * min(1, 0.55 + u * 4) * (1 - smooth(ramp(u, 0.45, 1)))
            put(puff, f, (x + vx * go, -0.7 - 0.05 * i, Z0 + 0.05 + vz * go), max(0.001, grow), vx * u,
                show=t >= 0 and u < 1)
        put(fx["burst"], f, show=0 <= t <= 4)
        for i, bloom in enumerate(rig["blooms"]):
            p = base[bloom.name]
            jump = 0.2 * abs(math.sin(math.pi * ramp(t, 0, 7 + i % 3))) * (0.7 + 0.3 * (i % 2)) if t > 0 else 0
            put(bloom, f, (p[0], p[1], p[2] + jump), rot=0.05 * math.sin(f * 0.16 + i))
        swing = 0.16 * math.exp(-t * 0.035) * math.sin(t * 0.36) if t > 0 else 0
        put(rig["lamp"], f, rot=swing)
        for i, shutter in enumerate(rig["shutters"]):
            p = base[shutter.name]
            put(shutter, f, (p[0] + (0.05 * math.exp(-t * 0.35) * (-1) ** t if t >= 0 else 0), p[1], p[2]))

        u = ramp(f, SLAM + 1, SLAM + 62)
        put(fx["feather"], f, (1.15 + 0.42 * math.sin(u * 11) - 0.25 * u, -1.0, 2.6 + 0.25 * math.sin(ramp(u, 0, 0.12) * 3.1) - 2.55 * u),
            0.95, 0.55 * math.cos(u * 11), show=0 < u < 1)

        t = f - BONK
        put(fx["fog"], f, (b["pos"][0], LOWER_Y + 0.045, b["pos"][2] - 0.02),
            max(0.001, out_back(ramp(t, 0, 5)) * (1 - 0.25 * ramp(t, 8, 50))), show=t >= 0)
        for i, wisp in enumerate(rig["steam"]):
            u = (f / 40 + i * 0.37) % 1
            p = base[wisp.name]
            grow = math.sin(math.pi * u)
            put(wisp, f, (p[0], p[1], p[2] - 0.05 + 0.3 * u), (max(0.001, grow), 1, max(0.001, grow)))
        for i, cloud in enumerate(rig["clouds"]):
            p = base[cloud.name]
            put(cloud, f, (p[0] + f * 0.006 * (1 + i % 2), p[1], p[2]))


# ---------------------------------------------------------------- scene and output
SCENE = None


def build_scene():
    global SCENE
    SCENE = bpy.data.scenes.new("Vogel Escape film")
    r = SCENE.render
    r.engine = "BLENDER_EEVEE"
    r.resolution_x, r.resolution_y, r.resolution_percentage = 1280, 720, 100
    r.fps, r.fps_base = FPS, 1.0
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGB"
    r.use_motion_blur = False
    r.filter_size = 1.2
    SCENE.eevee.taa_render_samples = 24
    SCENE.frame_start, SCENE.frame_end = 0, END - 1
    view = SCENE.view_settings
    SCENE.display_settings.display_device = "sRGB"
    view.view_transform, view.look, view.exposure, view.gamma = "Standard", "None", 0, 1

    data = bpy.data.cameras.new("film camera")
    data.sensor_width = 36
    data.lens = 18 / 0.4
    data.clip_start, data.clip_end = 1, 80
    camera = place(bpy.data.objects.new("film camera", data))
    camera.rotation_euler = (math.pi / 2, 0, 0)
    SCENE.camera = camera

    clouds = build_outside()
    shutters, blooms = build_house()
    lamp = build_inside()
    lower = build_sashes()
    bird = empty("sparrow")
    treats, steam = build_treats()
    rig = {
        "camera": camera, "clouds": clouds, "shutters": shutters, "blooms": blooms, "lamp": lamp,
        "lower": lower, "bird": bird, "side": build_side_bird(bird), "front": build_front_bird(bird),
        "steam": steam, "fx": build_effects(),
    }
    animate(rig)
    return treats


def show_treat(treats, name):
    for key, objects in treats.items():
        for obj in objects:
            obj.hide_render = obj.hide_viewport = key != name


def render(folder, frames=None):
    folder.mkdir(parents=True, exist_ok=True)
    for f in frames or range(END):
        SCENE.frame_set(f)
        SCENE.render.filepath = str(folder / f"{f:04d}.png")
        bpy.ops.render.render(write_still=True, scene=SCENE.name)


def encode(frames, name, out, tools):
    out.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [tools["ffmpeg"], "-y", "-v", "error", "-framerate", str(FPS), "-i", str(frames / "%04d.png"),
         "-frames:v", str(END), "-an",
         "-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,"
                "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709",
         "-c:v", "libx264", "-preset", "veryslow", "-tune", "animation", "-crf", "27",
         "-profile:v", "high", "-level:v", "4.0", "-g", str(FPS), "-keyint_min", str(FPS // 2),
         "-maxrate", "4M", "-bufsize", "8M", "-fps_mode", "cfr", "-video_track_timescale", "24000",
         "-movflags", "+faststart", str(out / f"{name}.mp4")],
        check=True,
    )
    subprocess.run(
        [tools["cwebp"], "-quiet", "-preset", "drawing", "-m", "6", "-q", "84", str(frames / "0000.png"),
         "-o", str(out / f"{name}.webp")],
        check=True,
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--work", required=True, type=Path)
    parser.add_argument("--out", type=Path, default=Path(__file__).resolve().parent.parent / "public/assets/film")
    parser.add_argument("--variants", default=",".join(VARIANTS))
    parser.add_argument("--stills", default="")
    parser.add_argument("--encode-only", action="store_true")
    parser.add_argument("--ffmpeg", default="/opt/homebrew/bin/ffmpeg")
    parser.add_argument("--cwebp", default="/opt/homebrew/bin/cwebp")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    work = args.work.resolve()
    work.mkdir(parents=True, exist_ok=True)
    tools = {"ffmpeg": args.ffmpeg, "cwebp": args.cwebp}
    if args.encode_only:
        for name in args.variants.split(","):
            encode(work / "frames" / name, name, args.out, tools)
        return
    treats = build_scene()
    variants = args.variants.split(",")
    show_treat(treats, variants[0])
    for window in bpy.context.window_manager.windows:
        window.scene = SCENE
    bpy.ops.wm.save_as_mainfile(filepath=str(work / "vogel-film.blend"), copy=True)
    for name in variants:
        show_treat(treats, name)
        if args.stills:
            render(work / "stills" / name, [int(f) for f in args.stills.split(",")])
        else:
            render(work / "frames" / name)
            encode(work / "frames" / name, name, args.out, tools)


if __name__ == "__main__":
    main()
