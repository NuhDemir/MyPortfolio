import { ClipboardPaste, Columns3, Rows3, X } from "lucide-react";
import { useState } from "react";
import { parseDelimited } from "../../../utils/contentBlocks.js";

/** Sütun adları ve hücreleri düzenlenen tablo; Excel, Sheets veya CSV yapıştırılabilir. */
const GridEditor = ({ columns, rows, onChange, onPasteRows }) => {
  const [note, setNote] = useState("");
  const setCell = (row, column, value) => onChange({ columns, rows: rows.map((cells, index) => (index === row ? cells.with(column, value) : cells)) });
  const importText = (text) => {
    const table = parseDelimited(text);
    if (table.length < 2 || table[0].length < 2) {
      setNote("Yapıştırılan metinde en az 2 satır ve 2 sütun olmalı.");
      return false;
    }
    setNote(`${table.length - 1} satır, ${table[0].length} sütun alındı.`);
    onPasteRows(table);
    return true;
  };
  return (
    <div className="ws-grid" onPaste={(event) => { const text = event.clipboardData.getData("text"); if (/[\t\n]/.test(text.trim()) && importText(text)) event.preventDefault(); }}>
      <div className="ws-grid__scroll">
        <table>
          <thead>
            <tr>
              {columns.map((column, index) => (
                <th key={index}>
                  <input aria-label={`${index + 1}. sütun adı`} value={column} onChange={(event) => onChange({ columns: columns.with(index, event.target.value), rows })} />
                  {columns.length > 2 && <button type="button" aria-label={`${column} sütununu sil`} onClick={() => onChange({ columns: columns.toSpliced(index, 1), rows: rows.map((row) => row.toSpliced(index, 1)) })}><X size={12} /></button>}
                </th>
              ))}
              <th aria-label="Satır işlemleri" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, index) => <td key={index}><input aria-label={`${rowIndex + 1}. satır, ${columns[index]}`} value={cell} onChange={(event) => setCell(rowIndex, index, event.target.value)} /></td>)}
                <td><button type="button" aria-label={`${rowIndex + 1}. satırı sil`} onClick={() => onChange({ columns, rows: rows.toSpliced(rowIndex, 1) })}><X size={12} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ops-row">
        <button type="button" className="blg-soft-btn" onClick={() => onChange({ columns, rows: [...rows, columns.map(() => "")] })}><Rows3 size={13} /> Satır</button>
        <button type="button" className="blg-soft-btn" onClick={() => onChange({ columns: [...columns, `seri${columns.length}`], rows: rows.map((row) => [...row, ""]) })}><Columns3 size={13} /> Sütun</button>
        <button type="button" className="blg-soft-btn" onClick={() => navigator.clipboard.readText().then(importText, () => setNote("Pano okunamadı; tabloya tıklayıp Ctrl+V yapın."))}><ClipboardPaste size={13} /> Excel/CSV yapıştır</button>
        <small role="status">{note}</small>
      </div>
    </div>
  );
};

export default GridEditor;
