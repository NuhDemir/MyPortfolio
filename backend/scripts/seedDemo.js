/**
 * Yerel geliştirme için örnek içerik: npm run seed:demo
 * Yalnızca yerel veritabanında çalışır; canlı veriye asla yazmaz. Tekrar çalıştırılabilir.
 */
import "dotenv/config";
import mongoose from "mongoose";
import BlogModel from "../src/modules/blog/infrastructure/persistence/mongoose/BlogModel.js";
import { ProjectModel } from "../src/modules/project/infrastructure/persistence/mongoose/ProjectModel.js";
import ResourceModel from "../src/modules/resources/infrastructure/persistence/mongoose/ResourceModel.js";
import { UserModel } from "../src/modules/auth/infrastructure/persistence/mongoose/UserModel.js";

const uri = process.env.MONGO_URI || process.env.MONGODB_URI || "";
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(uri)) {
  console.error("Güvenlik: seed:demo yalnızca yerel MongoDB'de (localhost) çalışır.");
  process.exit(1);
}

const TOPICS = ["React ile durum yönetimi", "Node.js akışları", "MongoDB indeksleri", "CSS container query", "Web Vitals ölçümü", "Erişilebilir formlar"];

await mongoose.connect(uri);
const author = await UserModel.findOne({ role: "admin" }).select("_id").lean();
if (!author) {
  console.error("Önce yönetici oluşturun: npm run seed:admin");
  await mongoose.disconnect();
  process.exit(1);
}
const upsert = async (Model, slug, data) => {
  if (await Model.exists({ slug })) return;
  await Model.create({ slug, ...data });
};
for (const [index, title] of TOPICS.entries()) {
  const tags = [["React", "JavaScript"], ["Node.js"], ["MongoDB"], ["CSS"], ["Performans"], ["Erişilebilirlik"]][index];
  await upsert(BlogModel, `demo-yazi-${index + 1}`, {
    title, author: author._id, tags, category: "Teknoloji", status: index === 5 ? "draft" : "published", isPublished: index !== 5,
    publishedAt: new Date(Date.now() - index * 86_400_000 * 9), excerpt: `${title} üzerine örnek yazı.`,
    content: `## Giriş\n\nBu, **${title}** için örnek içeriktir.\n\n\`\`\`js\nconsole.log("merhaba");\n\`\`\`\n\n## Sonuç\n\nÖrnek kapanış paragrafı.`,
  });
  await upsert(ProjectModel, `demo-proje-${index + 1}`, {
    title: `Demo Proje ${index + 1}`, description: `${title} konulu örnek proje.`, shortDescription: title, sortOrder: index + 1,
    metadata: { title: `Demo Proje ${index + 1}`, status: "published" }, tags,
  });
  await upsert(ResourceModel, `demo-kaynak-${index + 1}`, { title: `Demo Kaynak: ${title}`, url: `https://example.com/kaynak-${index + 1}`, description: `${title} için örnek kaynak.`, type: "makale", tags });
}
console.log("Demo verisi hazır:", { blogs: await BlogModel.countDocuments(), projects: await ProjectModel.countDocuments(), resources: await ResourceModel.countDocuments() });
await mongoose.disconnect();
