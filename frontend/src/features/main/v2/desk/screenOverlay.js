/**
 * Bridge between the 3D glass and the DOM overlay that hosts the live UI.
 * The scene projects the glass corners to canvas pixels every frame and writes
 * the rectangle straight onto this element's style (no React re-render, no
 * CSS-3D transforms → identical result in every browser / zoom / DPI).
 */
export const screenOverlay = {
  el: null,     // positioned host element (set by MainV2)
  inner: null,  // design-size element that gets scaled
  designWidth: 0,
};
