import { useState } from "react";
import { useOpsAction } from "../../hooks/useOpsAction.js";
import { opsPost } from "../../services/opsService.js";
import { resolveBlogId } from "../../utils/blogManagement.js";

/** Taslak paylaşım bağlantısı ve dil eşleştirme. */
const BlogPublishTools = ({ editingId, language, blogs = [] }) => {
  const [link, setLink] = useState("");
  const [partner, setPartner] = useState("");
  const preview = useOpsAction(() => opsPost("preview-token", { type: "blog", id: editingId, hours: 72 }), { success: "Önizleme bağlantısı hazır (3 gün geçerli)." });
  const translate = useOpsAction(() => opsPost("translations/link", { ids: [editingId, partner] }), { success: "Yazılar birbirinin çevirisi olarak bağlandı." });
  const current = blogs.find((blog) => resolveBlogId(blog) === editingId);
  const linked = blogs.filter((blog) => current?.translationGroupId && blog.translationGroupId === current.translationGroupId && blog !== current);

  return (
    <div className="ops-stack">
      <div className="ops-row">
        <button type="button" className="admin-btn" disabled={preview.isPending} onClick={() => preview.mutate(undefined, { onSuccess: ({ token }) => setLink(`${window.location.origin}/onizleme/${token}`) })}>Taslak önizleme bağlantısı oluştur</button>
        {link && <><input readOnly value={link} aria-label="Önizleme bağlantısı" onFocus={(event) => event.target.select()} /><button type="button" className="admin-btn" onClick={() => navigator.clipboard.writeText(link)}>Kopyala</button></>}
      </div>
      <div className="ops-row">
        {linked.length > 0 ? <span>Çevirisi: {linked.map((blog) => `${blog.title} (${blog.language})`).join(", ")}</span> : (
          <>
            <select value={partner} onChange={(event) => setPartner(event.target.value)} aria-label="Çevirisi olan yazı">
              <option value="">Diğer dildeki karşılığı…</option>
              {blogs.filter((blog) => (blog.language || "tr") !== (language || "tr")).map((blog) => <option key={resolveBlogId(blog)} value={resolveBlogId(blog)}>{blog.title} ({blog.language})</option>)}
            </select>
            <button type="button" className="admin-btn" disabled={!partner || translate.isPending} onClick={() => translate.mutate()}>Çeviri olarak bağla</button>
          </>
        )}
      </div>
    </div>
  );
};

export default BlogPublishTools;
