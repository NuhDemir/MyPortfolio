/**
 * galleryLayout — pure 3D spatial layout math for the Projects Exhibition.
 *
 * Modes:
 *   1. "arc"   — Concave curved gallery arc wrapping gently around the viewer.
 *                The centered monolith sits closest and upright; flanking plates
 *                angle inward along the arc and recede softly into depth.
 *   2. "table" — 45° tilted 3D isometric exhibition table matrix where all
 *                visible monoliths float above an invisible architectural plane.
 *   3. Focus   — Selected monolith glides center-stage, enlarges cleanly, and
 *                supports 180° Y-axis flip to inspect its laser-engraved back.
 */

export const CARD = {
  width: 2.34,
  height: 1.47,
  depth: 0.088,
  radius: 0.044,
};

export const FLOOR_Y = -1.04;

export const ARC = {
  radius: 9.2,           // wide museum gallery arc so flanking plates breathe cleanly
  angleStep: 0.355,      // clear architectural spacing (zero awkward clipping!)
  zFocusOffset: 0.62,    // refined forward relief for centered monolith
  windowRadius: 4,
  bankFactor: 0.13,
  verticalArc: 0.025,
};

export const TABLE = {
  tiltX: -0.62,
  tiltY: 0.14,
  colGap: 2.86,
  rowGap: 1.94,
  hoverLift: 0.36,
};

export const CAMERA = {
  arc: { pos: [0, 0.14, 7.85], look: [0, -0.08, 0], fov: 31 },
  table: { pos: [0, 4.75, 8.9], look: [0, -0.32, -0.45], fov: 33 },
  focus: { pos: [0, 0.04, 5.2], look: [0, -0.02, 0] },
  portal: { pos: [0, 0.04, 2.25], look: [0, 0.04, 0] },
};

/** Responsive scale factor derived from R3F viewport width at z=0. */
export const responsiveK = (viewportWidth) => {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) return 1;
  if (viewportWidth < 4.4) return 0.68;
  if (viewportWidth < 6.0) return 0.8;
  if (viewportWidth < 7.8) return 0.92;
  return 1;
};

/** Shortest signed distance on a ring of length `n` (or linear if `n < 4`). */
export const signedOffset = (index, pos, count) => {
  if (count <= 0) return 0;
  if (count < 4) return index - pos;
  const half = count / 2;
  let d = (((index - pos) % count) + count) % count;
  if (d > half) d -= count;
  return d;
};

/**
 * Target transform for a monolith in Curved Gallery Arc mode.
 * Spacing guarantees clean architectural breathing gaps between adjacent
 * monoliths so no flanking plate logo is clipped by the centered plate.
 */
export const arcTransform = (offset, { k = 1, velocity = 0, hover = 0, reduced = false }) => {
  const abs = Math.abs(offset);
  const angle = offset * ARC.angleStep;
  const r = ARC.radius * k;

  // Wide concave gallery curve — clear horizontal separation + gentle wing depth
  const x = Math.sin(angle) * r;
  const arcCurveZ = (1 - Math.cos(angle)) * r * 0.72;
  const centerBoost = Math.exp(-abs * abs * 2.1) * ARC.zFocusOffset * k;
  const z = -arcCurveZ + centerBoost + hover * 0.24;

  // Floating museum height above FLOOR_Y
  const y = 0.04 - abs * abs * ARC.verticalArc + hover * 0.09 + (abs < 0.5 ? 0.04 : 0);

  // Concave inward gallery angle + tactile scroll velocity banking
  const bank = reduced ? 0 : Math.max(-0.2, Math.min(0.2, velocity * ARC.bankFactor));
  const ry = -angle * 0.78 + bank;
  const rx = -hover * 0.032;
  const rz = reduced ? 0 : -bank * 0.14;

  const scale = k * (0.94 - Math.min(0.18, abs * 0.055) + Math.exp(-abs * abs * 2.4) * 0.11 + hover * 0.04);
  const dim = Math.min(0.68, abs * 0.22);

  return { x, y, z, rx, ry, rz, scale, dim };
};

/**
 * Target transform for a monolith in 3D Isometric Exhibition Table mode.
 * Arranges all visible projects cleanly in a 3- or 4-column tilted matrix.
 */
export const tableTransform = (visibleIndex, visibleCount, { k = 1, scrollShift = 0, hover = 0, active = false }) => {
  const cols = visibleCount <= 2 ? visibleCount : visibleCount <= 6 ? 3 : 4;
  const rows = Math.max(1, Math.ceil(visibleCount / cols));
  const col = visibleIndex % cols;
  const row = Math.floor(visibleIndex / cols);

  const colSpan = Math.min(cols, visibleCount - row * cols);
  const cx = (col - (colSpan - 1) / 2) * TABLE.colGap * k * 0.82;
  const cyBase = ((rows - 1) / 2 - row) * TABLE.rowGap * k * 0.86;
  const cy = cyBase + scrollShift * 0.9;

  // Project onto the tilted exhibition tabletop plane
  const cosT = Math.cos(TABLE.tiltX);
  const sinT = Math.sin(TABLE.tiltX);
  const lift = (hover ? TABLE.hoverLift : 0) + (active ? 0.16 : 0);

  const y = cy * cosT + lift * cosT * 0.65 - 0.18;
  const z = cy * sinT - 0.45 + lift * 0.85;
  const x = cx;

  const rx = TABLE.tiltX + (hover ? 0.22 : 0) + (active ? 0.08 : 0);
  const ry = -cx * 0.03 + (hover ? 0 : TABLE.tiltY * 0.25);
  const rz = 0;

  const baseScale = cols >= 4 ? 0.72 : 0.82;
  const scale = k * baseScale * (1 + (hover ? 0.09 : 0) + (active ? 0.04 : 0));
  const dim = hover || active ? 0 : 0.12;

  return { x, y, z, rx, ry, rz, scale, dim };
};

/** Transform for the focused / inspecting monolith (center-stage + 180° flip + free-orbit inspect drag). */
export const focusTransform = ({
  k = 1,
  flipped = false,
  pointerX = 0,
  pointerY = 0,
  dragX = 0,
  dragY = 0,
  reduced = false,
  portal = false,
}) => {
  const tiltX = reduced || portal ? 0 : -pointerY * 0.1 + dragY;
  const tiltY = reduced || portal ? 0 : pointerX * 0.14 + dragX;
  return {
    x: 0,
    y: portal ? 0.04 : 0.06,
    z: portal ? 1.85 : 1.48,
    rx: tiltX,
    ry: (flipped && !portal ? Math.PI : 0) + tiltY,
    rz: 0,
    scale: k * (portal ? 1.48 : 1.18),
    dim: 0,
  };
};

/** Retreat transform for non-focused plates when another monolith is inspected. */
export const retreatTransform = (offset, { k = 1 }) => {
  const dir = offset >= 0 ? 1 : -1;
  return {
    x: dir * (5.8 + Math.abs(offset) * 1.4) * k,
    y: -0.6 - Math.abs(offset) * 0.2,
    z: -5.2 - Math.abs(offset) * 1.1,
    rx: 0.08,
    ry: -dir * 0.65,
    rz: 0,
    scale: k * 0.68,
    dim: 0.85,
  };
};

/** Hidden transform for projects excluded by the current filter (smooth 3D fly-away). */
export const filteredOutTransform = (seed = 0) => ({
  x: Math.sin(seed * 2.1) * 4.5,
  y: -5.8,
  z: -6.5,
  rx: 0.65,
  ry: Math.cos(seed * 1.7) * 0.5,
  rz: 0,
  scale: 0.001,
  dim: 1,
});
