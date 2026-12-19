/**
 * layout — where each disc sits (pure math, no three.js).
 *
 * Browse: discs ride a diagonal "string" from lower-left to upper-right,
 *         the centred one slightly larger and closer to the camera.
 * Focus : the chosen disc flies to the middle and faces the camera like a
 *         record on a platter; the rest scatter left/right off its axis.
 *
 * `d`     = disc index − scroll position (float; 0 = centred)
 * `focus` = 0…1 progress of the focus flight (tweened by the scene)
 * `k`     = responsive factor (1 on wide screens, < 1 on narrow ones)
 */
export const LAYOUT = Object.freeze({
  stepX: 2.45,
  stepY: 0.92,
  stepZ: 0.62,
  centerScale: 1.14,
  sideScale: 0.96,
  browseRot: [-0.86, 0.2, 0.34],
  focusRot: [-0.38, 0, 0],
  focusScale: 1.3,
  focusY: 0.32,
  scatterX: 5.6,
  scatterGap: 2.1,
  windowRadius: 4.6, // discs further than this are not rendered
});

const lerp = (a, b, t) => a + (b - a) * t;

export const browsePose = (d, k = 1) => {
  const ad = Math.abs(d);
  const near = Math.min(1, ad);
  return {
    x: d * LAYOUT.stepX * k,
    y: d * LAYOUT.stepY * k - 0.18,
    z: -ad * LAYOUT.stepZ + (1 - near) * 0.35,
    rx: LAYOUT.browseRot[0] + (1 - near) * 0.12,
    ry: LAYOUT.browseRot[1] - d * 0.05,
    rz: LAYOUT.browseRot[2],
    s: lerp(LAYOUT.centerScale, LAYOUT.sideScale, near) * (k < 1 ? lerp(0.82, 1, k) : 1),
  };
};

export const focusPose = (d, isFocused, k = 1) => {
  if (isFocused) {
    return {
      x: 0,
      y: LAYOUT.focusY * k,
      z: 0.55,
      rx: LAYOUT.focusRot[0],
      ry: LAYOUT.focusRot[1],
      rz: LAYOUT.focusRot[2],
      s: LAYOUT.focusScale * (k < 1 ? lerp(0.78, 1, k) : 1),
    };
  }
  const side = d < 0 ? -1 : 1;
  const ad = Math.max(1, Math.abs(d));
  return {
    x: side * (LAYOUT.scatterX + (ad - 1) * LAYOUT.scatterGap) * Math.max(0.75, k),
    y: -0.55 - (ad - 1) * 0.25,
    z: -1.1 - ad * 0.3,
    rx: LAYOUT.browseRot[0] - 0.1,
    ry: side * 0.55,
    rz: LAYOUT.browseRot[2] * side,
    s: 0.92,
  };
};

/** Blend browse → focus pose by `focus` (0…1). */
export const discPose = (d, focus, isFocused, k = 1) => {
  const a = browsePose(d, k);
  if (focus <= 0.0001) return a;
  const b = focusPose(d, isFocused, k);
  return {
    x: lerp(a.x, b.x, focus),
    y: lerp(a.y, b.y, focus),
    z: lerp(a.z, b.z, focus),
    rx: lerp(a.rx, b.rx, focus),
    ry: lerp(a.ry, b.ry, focus),
    rz: lerp(a.rz, b.rz, focus),
    s: lerp(a.s, b.s, focus),
  };
};

/** Responsive factor from the visible world width at the disc plane. */
export const responsiveK = (viewportWidth) => Math.max(0.55, Math.min(1, viewportWidth / 11));
