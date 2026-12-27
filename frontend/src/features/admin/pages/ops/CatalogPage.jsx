import { useState } from "react";
import BlogContentRenderer from "../../../blog/components/Interactive/BlogContentRenderer.jsx";
import { BLOCK_CATEGORIES, BLOG_BLOCK_CATALOG } from "../../../blog/components/Interactive/blocks/blockRegistry.js";
import PanelBoundary from "../../components/common/PanelBoundary.jsx";
import { showAdminToast } from "../../utils/adminToast.js";

const CATEGORIES = Array.isArray(BLOCK_CATEGORIES) ? BLOCK_CATEGORIES.map((item) => (typeof item === "string" ? { id: item, label: item } : item)) : Object.entries(BLOCK_CATEGORIES).map(([id, item]) => ({ id, label: item.label ?? item }));

/** Yazılarda kullanılabilen her bloğun çalışan örneği ve kopyalanabilir kaynağı. */
const CatalogPage = () => {
  const [category, setCategory] = useState(BLOG_BLOCK_CATALOG[0].category);
  const blocks = BLOG_BLOCK_CATALOG.filter((block) => block.category === category);
  const copy = (block) => navigator.clipboard.writeText(block.snippet).then(() => showAdminToast(`${block.label} panoya kopyalandı.`, { type: "success" }), () => showAdminToast("Pano kullanılamıyor.", { type: "error" }));
  return (
    <div className="ops-stack">
      <header className="ops-panel__head">
        <div><h1>Bileşen kataloğu</h1><p>{BLOG_BLOCK_CATALOG.length} blok. Örneği kopyalayıp yazıya yapıştırın ya da editörde / ile ekleyin.</p></div>
        <label className="ops-field"><span>Kategori</span><select value={category} onChange={(event) => setCategory(event.target.value)}>{CATEGORIES.filter(({ id }) => BLOG_BLOCK_CATALOG.some((block) => block.category === id)).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select></label>
      </header>
      {blocks.map((block) => (
        <section key={block.id} className="ops-panel">
          <header className="ops-panel__head"><div><h2>{block.label}</h2><p>{block.desc}</p></div><button type="button" className="admin-btn" onClick={() => copy(block)}>Kaynağı kopyala</button></header>
          <PanelBoundary label={block.label}><BlogContentRenderer content={block.snippet} /></PanelBoundary>
        </section>
      ))}
    </div>
  );
};

export default CatalogPage;
