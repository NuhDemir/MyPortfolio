/**
 * Desk-corner layout — single source of truth (metres, pure data).
 * Origin: floor centre. Back wall at -z, left wall at -x.
 */
export const FLOOR = { size: 3.4, slab: 0.22 };
export const HALF = FLOOR.size / 2;
export const WALL = { h: 2.6, t: 0.14 };

export const DESK = { pos: [0.15, 0, -1.2], top: 0.787 };
const T = DESK.top;

export const PLACE = {
  desk: { url: "/models/desk/metal_office_desk.glb", pos: DESK.pos, rot: 0 },
  chair: { url: "/models/desk/GreenChair_01.glb", pos: [0.12, 0, -0.5], rot: Math.PI + 0.25 },
  /** Chair pose per camera view — it rolls out of whichever shot is active. */
  chairPoses: {
    screen: { pos: [-0.72, 0, -0.18], rot: Math.PI + 1.05 },
    // pushed in under the desk → clear line of sight from the camera to the shelf
    blog: { pos: [0.15, 0, -0.9], rot: Math.PI },
    resources: { pos: [0.15, 0, -0.9], rot: Math.PI },
  },
  shelf: { url: "/models/desk/Shelf_01.glb", pos: [-HALF, 0, -0.45], rot: Math.PI / 2 },
  lamp: { url: "/models/desk/desk_lamp_arm_01.glb", pos: [-0.72, T, -1.52], rot: 0.6 },
  plant: { url: "/models/desk/potted_plant_04.glb", pos: [-0.62, T, -1.0], rot: 0 },
  frame: { url: "/models/desk/standing_picture_frame_01.glb", pos: [0.98, T, -0.95], rot: -0.5 },

  imac: { pos: [0.15, T, -1.48] },
  keyboard: { pos: [0.13, T, -0.98] },
  mouse: { pos: [0.48, T, -0.98] },
  mug: { pos: [-0.3, T, -0.9] },
  turntable: { pos: [0.75, T, -1.36] },
  speakerL: { pos: [-0.4, T, -1.5] },
  speakerR: { pos: [1.08, T, -1.5] },
  rug: { pos: [0.1, 0, -0.55], size: [2.3, 1.7] },
};

/** iMac-style display: 24" class panel. */
export const SCREEN = { w: 0.54, h: 0.31, px: 820 }; // px = HTML layout width (lower → larger text)

/** Camera stops: { position, target }. */
export const VIEWS = {
  overview: { position: [3.3, 2.5, 3.1], target: [0, 0.85, -0.85] },
  screen: { position: [0.15, 1.12, -0.62], target: [0.15, 1.08, -1.46] },
  turntable: { position: [1.05, 1.32, -0.72], target: [0.75, 0.82, -1.36] },
  // Bookshelf on the left wall: blog = upper boards, resources = lower boards
  // Shot from the front-right so the shelf sits left of the DOM panel
  // Square-on and pulled back: shelf sits between the card slot (left) and the list panel (right)
  blog: { position: [1.2, 1.33, -0.45], target: [-1.57, 1.33, -0.45] },
  resources: { position: [1.2, 0.66, -0.45], target: [-1.57, 0.66, -0.45] },
};

/**
 * Screen placement constants (metres, relative to the iMac panel).
 * Tune live in dev with the Leva panel (Ekran view), then paste values here.
 *   screenY   – lifts the whole display (bezel + glass + HTML); stand grows with it
 *   htmlY     – extra lift (kept for the owner's tuning panel)
 * The live UI is pinned to the glass by projection, so no HTML offsets are needed.
 */
/** Total vertical lift of the display (used by geometry, camera and lights). */
export const displayLift = (t) => t.screenY + t.htmlY;

export const SCREEN_TUNE = {
  screenY: 0.02,
  htmlY: 0, // extra display lift (0 = default height); body, stand, camera and bias light follow it
};
