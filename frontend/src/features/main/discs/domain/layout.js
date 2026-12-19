/**
 * layout — where each disc sits (pure math, no three.js).
 *
 * Browse: discs ride a great "ferris wheel" — a wide arc whose apex sits
 *         just above the middle of the screen and whose rim dips into the
 *         bottom corners. Scrolling turns the wheel: each disc, in turn,
 *         is carried over the apex (the browse position) and away again.
 *         The wheel is endless — `d` is wrapped mod count, so scrolling
 *         past the last disc carries straight on into the first.
 * Focus : the chosen disc flies to the middle and faces the camera like a
 *         record on a platter; the rest scatter left/right off its axis.
 *
 * `d`     = disc index − scroll position (float; 0 = on the apex)
 * `focus` = 0…1 progress of the focus flight (tweened by the scene)
 * `k`     = responsive factor (1 on wide screens, < 1 on narrow ones)
 */
export const LAYOUT = Object.freeze({
  wheel: { radius: 4.4, apexY: 0.22, step: 0.5 }, // arc radius / apex height / radians per disc
  centerScale: 1.14,
  sideScale: 0.96,
  browseRot: [-0.3, 0, 0],
  focusRot: [-0.38, 0, 0],
  focusScale: 1.3,
  focusY: 0.32,
  scatterX: 5.6,
  scatterGap: 2.1,
  windowRadius: 3.4, // discs further than this are not rendered
});

const lerp = (a, b, t) => a + (b - a) * t;

export const browsePose = (d, k = 1) => {
  const ad = Math.abs(d);
  const near = Math.min(1, ad);
  const { radius, apexY, step } = LAYOUT.wheel;
  const th = d * step; // angle around the wheel (0 = apex)
  return {
    x: radius * Math.sin(th) * k,
    y: (apexY + radius * (Math.cos(th) - 1)) * k,
    z: -0.16 * ad,
    rx: LAYOUT.browseRot[0],
    ry: -th * 0.42, // turn edge-on as they ride down the rim
    rz: th * 0.1,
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
