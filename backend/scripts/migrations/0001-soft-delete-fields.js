/** Eski kayıtlara çöp kutusu alanını ekler (sorgular alan yokken de çalışır; indeks için). */
export const up = async (db) => {
  const result = {};
  for (const name of ["blogs", "projects", "resources"]) {
    result[name] = (await db.collection(name).updateMany({ deletedAt: { $exists: false } }, { $set: { deletedAt: null } })).modifiedCount;
  }
  return result;
};
