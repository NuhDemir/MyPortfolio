import { useMemo, useState } from "react";
import { BLOG_BLOCK_CATALOG } from "../../../blog/components/Interactive/blocks/blockRegistry.js";

const BASIC = [
  { id: "h2", label: "Başlık", snippet: "## " },
  { id: "h3", label: "Alt başlık", snippet: "### " },
  { id: "liste", label: "Liste", snippet: "- " },
  { id: "gorev", label: "Yapılacaklar", snippet: "- [ ] " },
  { id: "alinti", label: "Alıntı", snippet: "> " },
  { id: "kod", label: "Kod bloğu", snippet: "```javascript\n\n```\n" },
  { id: "tablo", label: "Tablo", snippet: "| Başlık | Başlık |\n| --- | --- |\n| Hücre | Hücre |\n" },
  { id: "gorsel", label: "Görsel", snippet: "![Görseli anlatan metin](https://)" },
  { id: "ayrac", label: "Ayraç", snippet: "\n---\n" },
];
const COMMANDS = [...BASIC, ...BLOG_BLOCK_CATALOG.map(({ id, label, snippet }) => ({ id, label, snippet }))];
const normalize = (value) => value.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFKD").replace(/[\u0300-\u036f]/g, "");

/** Satır başında veya boşluktan sonra "/" yazınca blok menüsü açılan metin alanı. */
const SlashTextarea = ({ textareaRef, value, onValue, onShortcut, ...props }) => {
  const [menu, setMenu] = useState(null); // { start, query }
  const [index, setIndex] = useState(0);
  const items = useMemo(() => (menu ? COMMANDS.filter((item) => normalize(`${item.id} ${item.label}`).includes(normalize(menu.query))).slice(0, 12) : []), [menu]);

  const detect = (element) => {
    const match = element.value.slice(0, element.selectionStart).match(/(?:^|\s)\/([\p{L}\d-]*)$/u);
    setMenu(match ? { start: element.selectionStart - match[1].length - 1, query: match[1] } : null);
    setIndex(0);
  };
  const insert = (item) => {
    const element = textareaRef.current;
    // React Compiler bu okumayı render'a taşır; menü kapalıyken null olur
    const start = menu?.start ?? element.selectionStart;
    const position = start + item.snippet.length;
    onValue(`${value.slice(0, start)}${item.snippet}${value.slice(element.selectionStart)}`);
    setMenu(null);
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(position, position);
    });
  };
  const onKeyDown = (event) => {
    if (!items.length) {
      onShortcut?.(event);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setIndex((index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
    } else if (event.key === "Enter" || event.key === "Tab") {
      event.preventDefault();
      insert(items[index]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setMenu(null);
    }
  };

  return (
    <div className="ops-slash">
      <textarea
        {...props}
        ref={textareaRef}
        value={value}
        onChange={(event) => {
          onValue(event.target.value);
          detect(event.target);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setMenu(null)}
        aria-autocomplete="list"
        aria-controls={items.length ? "slash-menu" : undefined}
        aria-activedescendant={items.length ? `slash-${items[index].id}` : undefined}
      />
      {items.length > 0 && (
        <div className="ops-slash__menu" id="slash-menu" role="listbox" aria-label="Blok ekle">
          {items.map((item, position) => (
            <button key={item.id} id={`slash-${item.id}`} type="button" role="option" aria-selected={position === index} tabIndex={-1} onMouseDown={(event) => { event.preventDefault(); insert(item); }}>
              {item.label} <small>/{item.id}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default SlashTextarea;
