/**
 * Circle-vs-AABB slide resolver on the floor plane (pure, framework-free).
 * Pushes the circle out of every overlapping box along the shortest vector,
 * which naturally produces sliding along walls and around corners.
 */
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const insideAny = (x, z, boxes, skip) =>
  boxes.some(([a, b, c, d], j) => j !== skip && x > a && x < c && z > b && z < d);

export const resolveCircle = (x, z, r, boxes, iterations = 3) => {
  let px = x;
  let pz = z;
  for (let it = 0; it < iterations; it += 1) {
    let moved = false;
    for (let i = 0; i < boxes.length; i += 1) {
      const [minX, minZ, maxX, maxZ] = boxes[i];
      const cx = clamp(px, minX, maxX);
      const cz = clamp(pz, minZ, maxZ);
      const dx = px - cx;
      const dz = pz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      moved = true;
      if (d2 > 1e-10) {
        const d = Math.sqrt(d2);
        const push = r - d;
        px += (dx / d) * push;
        pz += (dz / d) * push;
      } else {
        // Centre is inside the box: exit through the nearest face that does
        // not land inside a neighbour (e.g. a desk pushed against a wall).
        const exits = [
          [px - minX + r, minX - r, pz],
          [maxX - px + r, maxX + r, pz],
          [pz - minZ + r, px, minZ - r],
          [maxZ - pz + r, px, maxZ + r],
        ].sort((a, b) => a[0] - b[0]);
        const free = exits.find(([, ex, ez]) => !insideAny(ex, ez, boxes, i)) || exits[0];
        px = free[1];
        pz = free[2];
      }
    }
    if (!moved) break;
  }
  return [px, pz];
};

/** Nearest interactable whose stand point is within `radius`, or null. */
export const findNearby = (x, z, items, radius) => {
  let best = null;
  let bestD = radius * radius;
  for (const it of items) {
    const dx = x - it.stand[0];
    const dz = z - it.stand[1];
    const d2 = dx * dx + dz * dz;
    if (d2 <= bestD) { bestD = d2; best = it; }
  }
  return best;
};
