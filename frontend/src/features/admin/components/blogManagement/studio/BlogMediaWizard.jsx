import { useEffect, useState } from "react";
import { exportBlogEnvelope, importBlogsJson } from "../../../services/blogService.js";
import { showAdminToast } from "../../../utils/adminToast.js";
import MediaWizard from "./MediaWizard.jsx";

/** Kayıtlı yazının görsellerini formu açmadan günceller; önceki hâl sürüm geçmişine yazılır. */
const BlogMediaWizard = ({ blog, onClose, onSaved }) => {
  const [data, setData] = useState(null);
  const slug = blog.slug;
  useEffect(() => {
    let alive = true;
    exportBlogEnvelope(slug).then(
      (envelope) => alive && setData(envelope),
      (error) => {
        if (!alive) return;
        showAdminToast(error.message, { type: "error" });
        onClose();
      },
    );
    return () => {
      alive = false;
    };
  }, [slug, onClose]);

  const save = async (next) => {
    const { slug: key, thumbnail, galleryImages, content, seo } = next.items[0];
    await importBlogsJson({ data: { format: next.format, items: [{ slug: key, thumbnail, galleryImages, content, seo }] }, note: "Görsel güncellemesi" });
    showAdminToast("Yazının görselleri güncellendi.", { type: "success" });
    await onSaved();
  };
  return data ? <MediaWizard data={data} title={blog.title} onFinish={save} onClose={onClose} /> : null;
};

export default BlogMediaWizard;
