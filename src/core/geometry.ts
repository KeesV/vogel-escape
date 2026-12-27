export interface Point {
  x: number;
  y: number;
}

export interface Rect extends Point {
  w: number;
  h: number;
}

export function overlaps(a: Rect, b: Rect, margin = 0): boolean {
  return (
    a.x < b.x + b.w + margin &&
    a.x + a.w + margin > b.x &&
    a.y < b.y + b.h + margin &&
    a.y + a.h + margin > b.y
  );
}

export function contains(rect: Rect, p: Point): boolean {
  return p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
}

/** The spot a bird can peck: right in front of its beak, and a bit below. */
export function peckArea(bird: Point, facesLeft: boolean): Rect {
  const reach = 84;
  return { x: facesLeft ? bird.x - reach : bird.x, y: bird.y - 34, w: reach, h: 84 };
}
