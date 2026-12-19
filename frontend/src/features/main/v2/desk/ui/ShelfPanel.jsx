import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

/**
 * Accessible DOM twin of the bookshelf (Blog / Kaynaklar views).
 * Shares the selection with the 3D books: row hover/focus pulls the book out,
 * book hover highlights (and scrolls to) the row. Click opens the page.
 */
const COPY = {
  post: { title: "Blog", sub: "Raftaki her roman bir yazı", all: "/blog", allLabel: "Tüm yazılar", empty: "Henüz yazı yok ya da yüklenemedi." },
  resource: { title: "Kaynaklar", sub: "Alt raflardaki kılavuzlar", all: "/kaynaklar", allLabel: "Tüm kaynaklar", empty: "Henüz kaynak yok ya da yüklenemedi." },
};

const ShelfPanel = ({ kind, items, status, activeKey, onActivate, onOpen, reduced }) => {
  const copy = COPY[kind];
  const listRef = useRef(null);

  // Keep the row of the book under the pointer in view.
  useEffect(() => {
    if (!activeKey || !listRef.current) return;
    const row = listRef.current.querySelector(`[data-key="${CSS.escape(activeKey)}"]`);
    row?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, [activeKey, reduced]);

  return (
    <motion.aside
      className="dk-shelf"
      aria-labelledby="dk-shelf-title"
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0, transition: { delay: reduced ? 0 : 0.35, type: "spring", stiffness: 300, damping: 30 } }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
    >
      <header className="dk-shelf__head">
        <h2 id="dk-shelf-title">{copy.title}</h2>
        <p>{copy.sub} · {items.length}</p>
      </header>

      {(status === "loading" || status === "idle") && (
        <ul className="dk-shelf__list" aria-busy="true">{Array.from({ length: 5 }, (_, i) => <li key={i} className="dk-shelf__skel" />)}</ul>
      )}
      {(status === "empty" || status === "error") && items.length === 0 && <p className="dk-shelf__empty">{copy.empty}</p>}

      {items.length > 0 && (
        <ul className="dk-shelf__list" ref={listRef}>
          {items.map((it) => (
            <li key={it.key}>
              <a
                href={it.href}
                data-key={it.key}
                className={`dk-shelf__row ${activeKey === it.key ? "is-on" : ""}`}
                onMouseEnter={() => onActivate(it.key)}
                onMouseLeave={() => onActivate(null, it.key)}
                onFocus={() => onActivate(it.key)}
                onBlur={() => onActivate(null, it.key)}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.button !== 0) return;
                  e.preventDefault();
                  onOpen(it.href);
                }}
              >
                <span className="dk-shelf__spine" aria-hidden="true" data-type={it.type || "post"} />
                <span className="dk-shelf__text">
                  <strong>{it.title}</strong>
                  {it.meta && <em>{it.meta}</em>}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}

      <footer className="dk-shelf__foot">
        <Link to={copy.all} className="dk-btn dk-btn--primary">{copy.allLabel}</Link>
      </footer>
    </motion.aside>
  );
};

export default ShelfPanel;
