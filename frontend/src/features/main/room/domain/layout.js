/**
 * Room layout — single source of truth (pure data, no React / three).
 * Units are metres. Origin = room centre on the floor. -z is the back wall.
 */

export const ROOM = { w: 7, d: 5.6, h: 2.8 };
export const HALF_W = ROOM.w / 2; // 3.5
export const HALF_D = ROOM.d / 2; // 2.8

export const WINDOW = { x: 0.95, y: 1.55, w: 1.9, h: 1.3 };
export const DOOR = { z: 1.75, w: 0.95, h: 2.05 };

export const PLAYER = { radius: 0.26, speed: 2.1, spawn: [0, 0, 1.15] };

/** Furniture placements used by both the scene and the collision solver. */
export const PLACEMENTS = {
  desk: { pos: [-2.2, 0, -2.42], size: [1.5, 0.75, 0.68] },
  chair: { pos: [-2.15, 0, -1.72] },
  corkboard: { pos: [-1.12, 1.6, -HALF_D + 0.02], size: [0.95, 0.68] },
  console: { pos: [0.95, 0, -2.57], size: [1.75, 0.56, 0.44] },
  plant: { pos: [3.05, 0, -2.4] },
  bookshelf: { pos: [3.32, 0, -0.9], size: [0.34, 2.0, 1.45] },
  mailbox: { pos: [HALF_W - 0.02, 1.12, 0.55] },
  piano: { pos: [-3.18, 0, 0.42], size: [0.62, 1.22, 1.45] },
  bench: { pos: [-2.5, 0, 0.42] },
  rug: { pos: [0.2, 0, 0.55], size: [2.7, 1.8] },
  armchair: { pos: [1.35, 0, 1.95] },
  floorLamp: { pos: [2.1, 0, 2.35] },
  sideTable: { pos: [0.55, 0, 2.2] },
  cat: { pos: [-0.62, 0, 1.62] },
};

/**
 * Axis-aligned obstacles on the floor plane: [minX, minZ, maxX, maxZ].
 * The player is a circle; the solver slides it along these boxes.
 */
export const OBSTACLES = [
  // walls (thick, outside the room)
  [-HALF_W - 1, -HALF_D - 1, HALF_W + 1, -HALF_D],
  [-HALF_W - 1, HALF_D, HALF_W + 1, HALF_D + 1],
  [-HALF_W - 1, -HALF_D - 1, -HALF_W, HALF_D + 1],
  [HALF_W, -HALF_D - 1, HALF_W + 1, HALF_D + 1],
  // furniture
  [-2.98, -2.8, -1.42, -2.06], // desk
  [-2.45, -2.02, -1.85, -1.42], // chair
  [0.05, -2.8, 1.85, -2.33], // console
  [2.78, -2.8, 3.5, -2.12], // plant
  [3.12, -1.65, 3.5, -0.15], // bookshelf
  [-3.5, -0.32, -2.86, 1.16], // piano
  [-2.72, 0.12, -2.28, 0.72], // bench
  [0.95, 1.6, 1.78, 2.42], // armchair
  [1.95, 2.18, 2.28, 2.52], // floor lamp
  [0.32, 1.98, 0.78, 2.42], // side table
  [-0.86, 1.48, -0.38, 1.76], // sleeping cat
];

/** Clamp target points (click-to-move) to the walkable rectangle. */
export const WALKABLE = {
  minX: -HALF_W + PLAYER.radius,
  maxX: HALF_W - PLAYER.radius,
  minZ: -HALF_D + PLAYER.radius,
  maxZ: HALF_D - PLAYER.radius,
};
