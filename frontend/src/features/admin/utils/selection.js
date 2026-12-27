/** Shift ile aralık seçimi: son tıklanan ile şimdiki arasındaki satırlar eklenir. */
let shiftHeld = false;
if (typeof window !== "undefined") {
  const track = (event) => {
    shiftHeld = event.shiftKey;
  };
  for (const type of ["pointerdown", "keydown", "keyup"]) window.addEventListener(type, track, true);
}

export const isShiftHeld = () => shiftHeld;

export const toggleInRange = (selected, id, order, anchor, shift = shiftHeld) => {
  const next = new Set(selected);
  const from = order.indexOf(anchor);
  const to = order.indexOf(id);
  if (shift && from >= 0 && to >= 0 && from !== to) {
    for (const item of order.slice(Math.min(from, to), Math.max(from, to) + 1)) next.add(item);
  } else if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
};
