/** Map.groupBy karşılığı; Node 20'de bulunmadığı için kendi sürümümüz kullanılır. */
export const groupBy = (items, keyOf) => {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
};
