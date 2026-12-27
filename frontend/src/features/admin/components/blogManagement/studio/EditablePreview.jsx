import { memo, useDeferredValue, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Copy, GripVertical, Pencil, Trash2 } from "lucide-react";
import BlogContentRenderer from "../../../../blog/components/Interactive/BlogContentRenderer.jsx";
import { chunkProblems, insertChunk, moveChunk, removeChunk, splitChunks } from "../../../utils/contentBlocks.js";

/** Yazının önizlemesi: her parça yerinde düzenlenir, sürüklenir, çoğaltılır, silinir. */
const EditablePreview = ({ content: latest, onChange, onEdit }) => {
  // Uzun yazıda her tuşta bütün parçaları çizmek yazmayı yavaşlatır
  const content = useDeferredValue(latest);
  const chunks = useMemo(() => splitChunks(content), [content]);
  const [dragged, setDragged] = useState(null);
  const [over, setOver] = useState(null);
  if (!chunks.length) return <p>Yazmaya başlayınca parçalar burada görünür.</p>;
  return (
    <div className="ws-preview">
      {chunks.map((chunk) => {
        const problem = chunkProblems(chunk)[0];
        return (
          <section
            key={`${chunk.index}-${chunk.type}`}
            className={`ws-chunk ${over === chunk.index ? "is-over" : ""} ${problem ? "has-problem" : ""}`}
            aria-label={`${chunk.index + 1}. parça: ${chunk.label}`}
            onDoubleClick={() => onEdit(chunk)}
            onDragOver={(event) => { if (dragged !== null) { event.preventDefault(); setOver(chunk.index); } }}
            onDrop={(event) => { if (dragged === null) return; event.preventDefault(); onChange(moveChunk(content, dragged, chunk.index)); setDragged(null); setOver(null); }}
          >
            <div className="ws-chunk__bar">
              <span draggable onDragStart={(event) => { event.dataTransfer.setData("text/plain", ""); setDragged(chunk.index); }} onDragEnd={() => { setDragged(null); setOver(null); }} title="Sürükleyerek taşı"><GripVertical size={14} /></span>
              <button type="button" className="ws-chunk__edit" onClick={() => onEdit(chunk)}><Pencil size={12} /> {chunk.label}</button>
              <button type="button" disabled={chunk.index === 0} aria-label={`${chunk.label} yukarı taşı`} onClick={() => onChange(moveChunk(content, chunk.index, chunk.index - 1))}><ArrowUp size={13} /></button>
              <button type="button" disabled={chunk.index === chunks.length - 1} aria-label={`${chunk.label} aşağı taşı`} onClick={() => onChange(moveChunk(content, chunk.index, chunk.index + 1))}><ArrowDown size={13} /></button>
              <button type="button" aria-label={`${chunk.label} çoğalt`} onClick={() => onChange(insertChunk(content, chunk.index + 1, chunk.text))}><Copy size={13} /></button>
              <button type="button" aria-label={`${chunk.label} sil`} onClick={() => onChange(removeChunk(content, chunk.index))}><Trash2 size={13} /></button>
            </div>
            {problem && <small className="ws-error">{problem}</small>}
            <BlogContentRenderer content={chunk.text} />
          </section>
        );
      })}
    </div>
  );
};

export default memo(EditablePreview);
