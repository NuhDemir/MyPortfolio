/** Sürükle-bırak sıralaması için projelere mevcut sırayla başlangıç değeri verir. */
export const up = async (db) => {
  const projects = db.collection("projects");
  if (await projects.countDocuments({ sortOrder: { $gt: 0 } })) return { skipped: true };
  const docs = await projects.find({}, { projection: { _id: 1 } }).sort({ isFeatured: -1, createdAt: -1 }).toArray();
  if (docs.length) await projects.bulkWrite(docs.map(({ _id }, index) => ({ updateOne: { filter: { _id }, update: { $set: { sortOrder: index + 1 } } } })));
  return { ordered: docs.length };
};
