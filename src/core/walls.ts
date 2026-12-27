import type { Rect } from './geometry';
import { CELL_H, CELL_W, columnCount, ROWS, WALL, type House } from './house';

/** Solid walls and floors of the house, with holes where the doors are. */
export function wallSegments(house: House): Rect[] {
  const built = (column: number, row: number) =>
    house.rooms.some((r) => r.column === column && r.row === row);
  const columns = columnCount(house);
  const walls: Rect[] = [];

  for (let row = 0; row < ROWS; row++) {
    for (let edge = 0; edge <= columns; edge++) {
      if (!built(edge - 1, row) && !built(edge, row)) continue;
      const x = edge * CELL_W - WALL / 2;
      walls.push({ x, y: row * CELL_H - WALL / 2, w: WALL, h: CELL_H + WALL });
    }
  }
  for (let edge = 0; edge <= ROWS; edge++) {
    for (let column = 0; column < columns; column++) {
      if (!built(column, edge - 1) && !built(column, edge)) continue;
      const y = edge * CELL_H - WALL / 2;
      walls.push({ x: column * CELL_W - WALL / 2, y, w: CELL_W + WALL, h: WALL });
    }
  }

  const holes = [...house.doors.filter((door) => door.to !== null), ...house.gaps];
  return holes.reduce(
    (parts, { opening }) => parts.flatMap((wall) => cutOut(wall, opening)),
    walls,
  );
}

function cutOut(wall: Rect, hole: Rect): Rect[] {
  const vertical = wall.h > wall.w;
  if (vertical && hole.x === wall.x && hole.y > wall.y && hole.y + hole.h < wall.y + wall.h) {
    const below = hole.y + hole.h;
    return [
      { ...wall, h: hole.y - wall.y },
      { ...wall, y: below, h: wall.y + wall.h - below },
    ];
  }
  if (!vertical && hole.y === wall.y && hole.x > wall.x && hole.x + hole.w < wall.x + wall.w) {
    const after = hole.x + hole.w;
    return [
      { ...wall, w: hole.x - wall.x },
      { ...wall, x: after, w: wall.x + wall.w - after },
    ];
  }
  return [wall];
}
