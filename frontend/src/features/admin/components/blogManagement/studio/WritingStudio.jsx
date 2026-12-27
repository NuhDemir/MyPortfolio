import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Copy, FileDown, FileUp, Images, Pencil, Trash2 } from "lucide-react";
import {
  buildJsonFence, chunkProblems, fenceBody, insertChunk, isRawBlock, moveChunk, parseImage, parseTable, removeChunk, repairJson, replaceChunk, splitChunks,
} from "../../../utils/contentBlocks.js";
import {
  buildSearch, doubledWords, findAll, fixTypography, fromMarkdownFile, linksOf, longSentences, moveSection, outline, readability, repeatedWords, toMarkdownFile,
} from "../../../utils/textTools.js";
import { nameToAlt, uploadImage } from "../../../utils/uploadImage.js";
import { listProjectsForLinks } from "./linkSources.js";
import { readLibrary, removeFromLibrary } from "./blockLibrary.js";

const TABS = [["blocks", "Bloklar"], ["media", "Görseller"], ["outline", "Bölümler"], ["text", "Metin"], ["links", "Bağlantılar"], ["library", "Kitaplık"], ["file", "Dosya ve kart"]];

const Blocks = ({ content, onChange, onEdit, onJump }) => {
  const [all, setAll] = useState(false);
  const chunks = useMemo(() => splitChunks(content), [content]);
  const shown = all ? chunks : chunks.filter((chunk) => chunk.kind !== "text");
  const broken = chunks.filter((chunk) => chunk.kind === "fence" && !chunk.unclosed && chunk.type !== "code" && !isRawBlock(chunk.type) && repairJson(fenceBody(chunk)).repaired);
  const summary = (chunk) => {
    if (chunk.kind === "image") return parseImage(chunk.text).alt ?? "Karşılaştırma";
    if (chunk.kind === "fence" && !isRawBlock(chunk.type)) {
      const { value } = repairJson(fenceBody(chunk));
      return value?.title ?? value?.question ?? value?.body ?? "";
    }
    if (chunk.kind === "table") return parseTable(chunk.text).columns.join(" · ");
    return (chunk.kind === "fence" ? fenceBody(chunk) : chunk.text.replace(/^#+ /, "")).slice(0, 80);
  };
  return (
    <>
      <div className="ops-row">
        <label className="ws-check"><input type="checkbox" checked={all} onChange={(event) => setAll(event.target.checked)} /> Metin parçalarını da göster</label>
        {broken.length > 0 && <button type="button" className="blg-soft-btn" onClick={() => onChange(broken.toReversed().reduce((text, chunk) => replaceChunk(text, chunk, buildJsonFence(chunk.lang, repairJson(fenceBody(chunk)).value)), content))}>{broken.length} bozuk JSON bloğunu onar</button>}
      </div>
      {shown.length === 0 && <p>Yazıda henüz blok yok. Yazarken / tuşuyla ya da blok kütüphanesinden ekleyin.</p>}
      <ol className="ws-rows">
        {shown.map((chunk) => {
          const problems = chunkProblems(chunk);
          return (
            <li key={chunk.index}>
              <button type="button" className="ws-rows__main" onClick={() => onJump(chunk.start, chunk.end)} title="Kaynakta göster">
                <strong>{chunk.label}</strong><span>{summary(chunk)}</span>{problems[0] && <small className="ws-error">{problems[0]}</small>}
              </button>
              <span className="ws-item__tools">
                <button type="button" className="blg-soft-btn" onClick={() => onEdit(chunk)}><Pencil size={13} /> Düzenle</button>
                <button type="button" className="blg-icon-btn" disabled={!chunk.index} aria-label="Yukarı taşı" onClick={() => onChange(moveChunk(content, chunk.index, chunk.index - 1))}><ArrowUp size={13} /></button>
                <button type="button" className="blg-icon-btn" disabled={chunk.index === chunks.length - 1} aria-label="Aşağı taşı" onClick={() => onChange(moveChunk(content, chunk.index, chunk.index + 1))}><ArrowDown size={13} /></button>
                <button type="button" className="blg-icon-btn" aria-label="Çoğalt" onClick={() => onChange(insertChunk(content, chunk.index + 1, chunk.text))}><Copy size={13} /></button>
                <button type="button" className="blg-icon-btn is-danger" aria-label="Sil" onClick={() => onChange(removeChunk(content, chunk.index))}><Trash2 size={13} /></button>
              </span>
            </li>
          );
        })}
      </ol>
    </>
  );
};

const Media = ({ content, onChange, onInsert, onOpenWizard }) => {
  const [status, setStatus] = useState("");
  const [results, setResults] = useState(null);
  const chunks = useMemo(() => splitChunks(content), [content]);
  const run = chunks.map((chunk, index) => (chunk.type === "image" && chunks[index + 1]?.type === "image" ? index : -1)).find((index) => index >= 0) ?? -1;
  const bulk = async (files, asGallery) => {
    const images = [];
    const failed = [];
    for (const file of files) {
      setStatus(`${images.length + failed.length + 1}/${files.length} yükleniyor…`);
      try {
        images.push({ url: await uploadImage(file), caption: nameToAlt(file) });
      } catch (error) {
        failed.push(`${file.name}: ${error.message}`);
      }
    }
    if (images.length) onInsert(asGallery ? buildJsonFence("gallery", { title: "", images }) : images.map((image) => `![${image.caption}](${image.url})`).join("\n\n"));
    setStatus(failed.length ? failed.join(" · ") : `${images.length} görsel eklendi.`);
  };
  const mergeGallery = () => {
    let end = run;
    while (chunks[end + 1]?.type === "image") end += 1;
    const images = chunks.slice(run, end + 1).map((chunk) => parseImage(chunk.text)).map(({ url, alt }) => ({ url, caption: alt }));
    onChange(`${content.slice(0, chunks[run].start)}${buildJsonFence("gallery", { title: "", images })}${content.slice(chunks[end].end)}`);
  };
  const check = async () => {
    setStatus("Görseller denetleniyor…");
    const urls = [...new Set(content.match(/https?:\/\/[^\s"')|]+\.(?:png|jpe?g|webp|gif|avif|svg)[^\s"')|]*|https?:\/\/(?:res\.cloudinary|images\.(?:unsplash|pexels))[^\s"')|]+/gi) ?? [])];
    const found = await Promise.all(urls.map((url) => new Promise((resolve) => {
      const image = new Image();
      const timer = setTimeout(() => resolve({ url, ok: false }), 12_000);
      image.onload = () => { clearTimeout(timer); resolve({ url, ok: true, width: image.naturalWidth, height: image.naturalHeight }); };
      image.onerror = () => { clearTimeout(timer); resolve({ url, ok: false }); };
      image.src = url;
    })));
    setResults(found);
    setStatus(`${found.length} görselden ${found.filter((item) => !item.ok).length} tanesi açılmıyor.`);
  };
  return (
    <>
      <div className="ops-row">
        <button type="button" className="blg-soft-btn is-primary" onClick={onOpenWizard}><Images size={14} /> Görselleri adım adım güncelle</button>
        <label className="blg-soft-btn">Toplu yükle<input type="file" hidden multiple accept="image/*" onChange={(event) => { bulk([...event.target.files], false); event.target.value = ""; }} /></label>
        <label className="blg-soft-btn">Galeri olarak yükle<input type="file" hidden multiple accept="image/*" onChange={(event) => { bulk([...event.target.files], true); event.target.value = ""; }} /></label>
        <button type="button" className="blg-soft-btn" onClick={check}>Kırık görsel tara</button>
        {run >= 0 && <button type="button" className="blg-soft-btn" onClick={mergeGallery}>Ardışık görselleri galeri yap</button>}
      </div>
      <p role="status">{status || "İpucu: görseli yazı alanına sürükleyebilir ya da Ctrl+V ile yapıştırabilirsiniz."}</p>
      {results?.some((item) => !item.ok || item.width < 800) && <ul className="ws-rows">{results.filter((item) => !item.ok || item.width < 800).map((item) => <li key={item.url}><span className="ws-rows__main"><strong>{item.ok ? `Küçük: ${item.width} × ${item.height}` : "Açılmıyor"}</strong><span>{item.url}</span></span></li>)}</ul>}
    </>
  );
};

const Outline = ({ content, onChange, onJump, onToc, tocCount }) => {
  const heads = useMemo(() => outline(content), [content]);
  return (
    <>
      <div className="ops-row">
        <button type="button" className="blg-soft-btn" disabled={!heads.length} onClick={() => onToc(heads.map(({ level, title, anchor }) => ({ level, title, anchor })))}>İçindekileri başlıklardan oluştur</button>
        <small>Kayıtlı içindekiler: {tocCount} madde</small>
      </div>
      {!heads.length && <p>Bölüm için ## ile başlık ekleyin.</p>}
      <ol className="ws-rows">
        {heads.map((head, index) => (
          <li key={head.start} style={{ paddingLeft: (head.level - 2) * 18 }}>
            <button type="button" className="ws-rows__main" onClick={() => onJump(head.start, head.start)}><strong>{head.title}</strong><span>{head.words} kelime{head.words > 400 ? " · bölmeyi düşünün" : ""}</span></button>
            <span className="ws-item__tools">
              <button type="button" className="blg-icon-btn" aria-label={`${head.title} bölümünü yukarı taşı`} onClick={() => onChange(moveSection(content, index, -1))}><ArrowUp size={13} /></button>
              <button type="button" className="blg-icon-btn" aria-label={`${head.title} bölümünü aşağı taşı`} onClick={() => onChange(moveSection(content, index, 1))}><ArrowDown size={13} /></button>
            </span>
          </li>
        ))}
      </ol>
    </>
  );
};

const GOAL_KEY = "admin-blog-word-goal";
const Text = ({ content, onChange, onJump, words }) => {
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [options, setOptions] = useState({ regex: false, caseSensitive: false, wholeWord: false });
  const [cursor, setCursor] = useState(0);
  const [goal, setGoal] = useState(() => Number(localStorage.getItem(GOAL_KEY)) || 1200);
  const pattern = useMemo(() => buildSearch(query, options), [query, options]);
  const matches = useMemo(() => findAll(content, pattern), [content, pattern]);
  const score = useMemo(() => readability(content), [content]);
  const long = useMemo(() => longSentences(content).slice(0, 6), [content]);
  const repeated = useMemo(() => repeatedWords(content), [content]);
  const doubled = useMemo(() => doubledWords(content), [content]);
  const next = () => {
    if (!matches.length) return;
    const match = matches[cursor % matches.length];
    onJump(match.start, match.end);
    setCursor((cursor + 1) % matches.length);
  };
  // Düz metin aramasında $1 gibi dizgeler olduğu gibi yazılır
  const replaceAll = () => onChange(content.replace(pattern, options.regex ? replacement : () => replacement));
  const jumpText = (text) => {
    const start = content.indexOf(text.slice(0, 40));
    if (start >= 0) onJump(start, start + Math.min(text.length, 40));
  };
  return (
    <>
      <div className="ws-find">
        <input aria-label="Bul" placeholder="Bul" value={query} onChange={(event) => { setQuery(event.target.value); setCursor(0); }} onKeyDown={(event) => event.key === "Enter" && next()} />
        <input aria-label="Yerine yaz" placeholder="Yerine yaz" value={replacement} onChange={(event) => setReplacement(event.target.value)} />
        <button type="button" className="blg-soft-btn" disabled={!matches.length} onClick={next}>Sonraki</button>
        <button type="button" className="blg-soft-btn" disabled={!matches.length} onClick={replaceAll}>{matches.length} yeri değiştir</button>
      </div>
      <div className="ops-row">
        {[["caseSensitive", "Büyük/küçük harf"], ["wholeWord", "Tam kelime"], ["regex", "Düzenli ifade"]].map(([key, label]) => <label key={key} className="ws-check"><input type="checkbox" checked={options[key]} onChange={(event) => setOptions({ ...options, [key]: event.target.checked })} /> {label}</label>)}
        {query && !pattern && <small className="ws-error">Düzenli ifade geçersiz.</small>}
        <button type="button" className="blg-soft-btn" onClick={() => onChange(fixTypography(content))}>Tırnak, boşluk ve üç noktayı düzelt</button>
      </div>
      <label className="ws-goal">Hedef <input type="number" min="100" step="100" value={goal} onChange={(event) => { const value = Number(event.target.value); setGoal(value); localStorage.setItem(GOAL_KEY, value); }} /> kelime <progress max={goal || 1} value={Math.min(words, goal)} /> {words}/{goal}</label>
      {score && <p><strong>Okunabilirlik {score.score}/100, {score.label.toLocaleLowerCase("tr")}.</strong> Cümle başına ortalama {score.wordsPerSentence} kelime.</p>}
      {doubled.length > 0 && <p>Yan yana tekrar: {doubled.map((text) => <button key={text} type="button" className="blg-snip-btn" onClick={() => jumpText(text)}>{text}</button>)}</p>}
      {repeated.length > 0 && <p>Sık geçen: {repeated.map(({ word, count }) => <button key={word} type="button" className="blg-snip-btn" onClick={() => setQuery(word)}>{word} ×{count}</button>)}</p>}
      {long.length > 0 && <><p>En uzun cümleler</p><ul className="ws-rows">{long.map((sentence) => <li key={sentence.text}><button type="button" className="ws-rows__main" onClick={() => jumpText(sentence.text)}><strong>{sentence.words} kelime</strong><span>{sentence.text}</span></button></li>)}</ul></>}
    </>
  );
};

const Links = ({ content, blogs, currentSlug, onInsert, onJump }) => {
  const [query, setQuery] = useState("");
  const [projects, setProjects] = useState(null);
  useEffect(() => {
    let alive = true;
    listProjectsForLinks().then((list) => alive && setProjects(list), () => alive && setProjects([]));
    return () => {
      alive = false;
    };
  }, []);
  const targets = useMemo(() => [...(blogs ?? []).filter((blog) => blog.slug !== currentSlug).map((blog) => ({ href: `/blog/${blog.slug}`, title: blog.title, kind: blog.status === "published" ? "Yazı" : "Taslak yazı" })), ...(projects ?? [])], [blogs, currentSlug, projects]);
  const links = useMemo(() => linksOf(content), [content]);
  const known = new Set(targets.map((target) => target.href));
  const broken = projects?.length ? links.filter(({ href }) => /^\/(blog|projects)\/[^/#?]+/.test(href) && !known.has(href.replace(/[#?].*$/, "").replace(/\/$/, "")) && href !== `/blog/${currentSlug}`) : [];
  const needle = query.toLocaleLowerCase("tr");
  return (
    <>
      <input aria-label="Yazı veya proje ara" placeholder="Bağlanacak yazı ya da projeyi arayın" value={query} onChange={(event) => setQuery(event.target.value)} />
      <ul className="ws-rows">{targets.filter((target) => target.title?.toLocaleLowerCase("tr").includes(needle)).slice(0, 8).map((target) => <li key={target.href}><button type="button" className="ws-rows__main" onClick={() => onInsert(`[${target.title}](${target.href})`, true)}><strong>{target.title}</strong><span>{target.kind}{links.some((link) => link.href === target.href) ? " · zaten bağlı" : ""}</span></button></li>)}</ul>
      {broken.length > 0 && <><p className="ws-error">Karşılığı bulunmayan iç bağlantılar</p><ul className="ws-rows">{broken.map((link) => <li key={link.start}><button type="button" className="ws-rows__main" onClick={() => onJump(link.start, link.start + link.text.length + 2)}><strong>{link.text}</strong><span>{link.href}</span></button></li>)}</ul></>}
      <small>Yazıda {links.length} bağlantı var.</small>
    </>
  );
};

const Library = ({ onInsert }) => {
  const [items, setItems] = useState(readLibrary);
  if (!items.length) return <p>Kitaplık boş. Bir bloğu düzenlerken “Kitaplığa ekle” deyin; başka yazılarda tek tıkla kullanın.</p>;
  return <ul className="ws-rows">{items.map((item) => <li key={item.id}><button type="button" className="ws-rows__main" onClick={() => onInsert(item.text)}><strong>{item.name}</strong><span>{new Date(item.id).toLocaleDateString("tr-TR")}</span></button><button type="button" className="blg-icon-btn is-danger" aria-label={`${item.name} kitaplıktan sil`} onClick={() => { removeFromLibrary(item.id); setItems(readLibrary()); }}><Trash2 size={13} /></button></li>)}</ul>;
};

const FileAndCard = ({ formData, cover, onFields }) => {
  const seo = formData.seo ?? {};
  const title = seo.title || formData.title || "Başlık";
  const description = seo.description || formData.excerpt || "Açıklama";
  const image = seo.ogImage || cover;
  const download = () => {
    const url = URL.createObjectURL(new Blob([toMarkdownFile(formData)], { type: "text/markdown" }));
    Object.assign(document.createElement("a"), { href: url, download: `${formData.slug || "yazi"}.md` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const open = async (file) => {
    if (!file) return;
    if (formData.content && !window.confirm("Dosyadaki içerik mevcut metnin yerine geçsin mi? Ctrl+Z ile geri alabilirsiniz.")) return;
    onFields(fromMarkdownFile(await file.text()));
  };
  return (
    <>
      <div className="ops-row">
        <button type="button" className="blg-soft-btn" onClick={download}><FileDown size={14} /> .md indir</button>
        <label className="blg-soft-btn"><FileUp size={14} /> .md aç<input type="file" hidden accept=".md,.markdown,text/markdown,text/plain" onChange={(event) => { open(event.target.files[0]); event.target.value = ""; }} /></label>
      </div>
      <div className="ws-cards">
        <figure><figcaption>Arama sonucu</figcaption><small>nuhdemir.me › blog › {formData.slug || "…"}</small><strong>{title.length > 60 ? `${title.slice(0, 58)}…` : title}</strong><p>{description.length > 160 ? `${description.slice(0, 157)}…` : description}</p></figure>
        <figure><figcaption>Sosyal medya kartı</figcaption>{image ? <img src={image} alt="" /> : <i>Paylaşım görseli yok</i>}<strong>{title}</strong><p>{description}</p></figure>
      </div>
    </>
  );
};

/** Yazı düzenleme ekranının araç paneli: blok, görsel, bölüm, metin, bağlantı ve dosya işleri. */
const WritingStudio = ({ formData, words, blogs, cover, onContent, onFields, onEdit, onJump, onInsert, onOpenWizard }) => {
  const [tab, setTab] = useState("blocks");
  const content = String(formData.content ?? "");
  // Ağır çözümlemeler yazmayı yavaşlatmasın; işlemler güncel metinle yapılır
  const deferred = useDeferredValue(content);
  const shared = { content: deferred, onChange: onContent, onJump, onInsert };
  return (
    <section className="ws" aria-label="Yazı stüdyosu" onKeyDown={(event) => event.key === "Enter" && event.target.matches("input") && event.preventDefault()}>
      <div className="ws-tabs" role="tablist" aria-label="Yazı araçları">
        {TABS.map(([id, label]) => <button key={id} type="button" role="tab" id={`ws-tab-${id}`} aria-controls="ws-panel" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <div className="ws-panel" role="tabpanel" id="ws-panel" aria-labelledby={`ws-tab-${tab}`}>
        {tab === "blocks" && <Blocks {...shared} onEdit={onEdit} />}
        {tab === "media" && <Media {...shared} onOpenWizard={onOpenWizard} />}
        {tab === "outline" && <Outline {...shared} tocCount={formData.tableOfContents?.length ?? 0} onToc={(tableOfContents) => onFields({ tableOfContents })} />}
        {tab === "text" && <Text {...shared} words={words} />}
        {tab === "links" && <Links {...shared} blogs={blogs} currentSlug={formData.slug} />}
        {tab === "library" && <Library onInsert={onInsert} />}
        {tab === "file" && <FileAndCard formData={formData} cover={cover} onFields={onFields} />}
      </div>
    </section>
  );
};

export default WritingStudio;
