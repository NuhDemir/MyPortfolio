import { RedirectModel } from "../../../modules/ops/models/index.js";
import { emitEvent } from "../events/eventBus.js";

/**
 * Blog / Project / Resource ortak yaşam döngüsü:
 *  - soft delete: silinen kayıt 30 gün çöp kutusunda kalır, tüm sorgulardan gizlenir
 *  - slug değişince eski yol için otomatik 301 kaydı
 *  - yayın değişikliklerinde "content.changed" olayı (Netlify rebuild, SSE)
 */
export const contentLifecycle = (schema, { basePath, type }) => {
  schema.add({
    deletedAt: { type: Date, default: null, index: true },
    trashedSlug: { type: String, default: null },
  });

  const hideTrashed = function hideTrashed() {
    if (this.getOptions().withDeleted) return;
    if (this.getFilter().deletedAt === undefined) this.where({ deletedAt: null });
  };
  schema.pre(["find", "findOne", "countDocuments", "distinct", "findOneAndUpdate", "updateMany", "updateOne"], hideTrashed);
  schema.pre("aggregate", function hideTrashedAggregate() {
    if (this.options?.withDeleted) return;
    const first = this.pipeline()[0];
    // $text / $geoNear ilk aşamada kalmalı
    if (first?.$geoNear || first?.$match?.$text) this.pipeline().splice(1, 0, { $match: { deletedAt: null } });
    else this.pipeline().unshift({ $match: { deletedAt: null } });
  });

  const recordRedirect = async (from, to) => {
    if (!from || !to || from === to) return;
    const fromPath = `${basePath}/${from}`;
    const toPath = `${basePath}/${to}`;
    await RedirectModel.deleteOne({ from: toPath }); // döngü olmasın (A→B→A)
    await RedirectModel.updateMany({ to: fromPath }, { $set: { to: toPath } }); // zinciri kısalt
    await RedirectModel.updateOne({ from: fromPath }, { $set: { to: toPath, auto: true } }, { upsert: true });
  };

  schema.pre("save", async function rememberSlug() {
    if (this.isNew || !this.isModified("slug") || this.deletedAt) return;
    const previous = await this.constructor.findById(this._id).select("slug").lean();
    this.$locals.previousSlug = previous?.slug;
  });
  schema.post("save", async function afterSave(doc) {
    if (doc.$locals.previousSlug) {
      await recordRedirect(doc.$locals.previousSlug, doc.slug);
      doc.$locals.previousSlug = null;
    }
    emitEvent("content.changed", { type, slug: doc.slug, id: String(doc._id) });
  });

  schema.pre("findOneAndUpdate", async function rememberSlugOnUpdate() {
    const update = this.getUpdate() ?? {};
    const nextSlug = update.slug ?? update.$set?.slug;
    if (!nextSlug) return;
    const previous = await this.model.findOne(this.getFilter()).select("slug").lean();
    if (previous) this.$previousSlug = { from: previous.slug, to: nextSlug };
  });
  schema.post("findOneAndUpdate", async function afterUpdate() {
    if (this.$previousSlug) await recordRedirect(this.$previousSlug.from, this.$previousSlug.to);
    // Sayaç artışları (görüntüleme/beğeni) içerik değişikliği sayılmaz
    if (!this.getUpdate()?.$inc) emitEvent("content.changed", { type, slug: this.$previousSlug?.to });
  });

  /** Kaydı çöpe taşır; slug'ı serbest bırakır ki aynı adla yeni içerik açılabilsin. */
  schema.statics.moveToTrash = async function moveToTrash(filter) {
    const docs = await this.find(filter).select("slug").lean();
    if (!docs.length) return 0;
    const now = new Date();
    await this.bulkWrite(
      docs.map((doc) => ({
        updateOne: {
          filter: { _id: doc._id },
          update: { $set: { deletedAt: now, trashedSlug: doc.slug, slug: `${doc.slug}--cop-${doc._id}` } },
        },
      })),
    );
    emitEvent("content.changed", { type, trashed: docs.length });
    return docs.length;
  };

  schema.statics.restoreFromTrash = async function restoreFromTrash(id) {
    const doc = await this.findOne({ _id: id, deletedAt: { $ne: null } }).lean();
    if (!doc) return null;
    const wanted = doc.trashedSlug || doc.slug;
    const taken = await this.exists({ slug: wanted });
    const slug = taken ? `${wanted}-${String(doc._id).slice(-5)}` : wanted;
    await this.collection.updateOne({ _id: doc._id }, { $set: { deletedAt: null, trashedSlug: null, slug } });
    emitEvent("content.changed", { type, slug });
    return { id: String(doc._id), title: doc.title, slug };
  };
};

export default contentLifecycle;
