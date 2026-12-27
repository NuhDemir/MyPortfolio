import { useState, useCallback, memo } from "react";
import Modal from "../../../../shared/ui/Modal.jsx";
import { PrismAsyncLight as SyntaxHighlighter } from "react-syntax-highlighter";
import { useCodeStyle } from "../../../../shared/editorial/useCodeStyle.js";
import { Play } from "lucide-react";
import { runInSandbox } from "./runInSandbox.js";
import "./BlogCodePlayground.css";

const BlogCodePlayground = memo(({ code: initialCode, language = "javascript", title }) => {
  const [editorCode, setEditorCode] = useState(initialCode || "");
  const [output, setOutput] = useState([]);
  const [runError, setRunError] = useState(null);
  const [hasRun, setHasRun] = useState(false);
  const codeStyle = useCodeStyle();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleRun = useCallback(async () => {
    const { logs, error } = await runInSandbox(editorCode);
    setOutput(logs);
    setRunError(error);
    setHasRun(true);
  }, [editorCode]);

  const handleClear = useCallback(() => {
    setOutput([]);
    setRunError(null);
    setHasRun(false);
  }, []);

  const handleReset = useCallback(() => {
    setEditorCode(initialCode || "");
    handleClear();
  }, [initialCode, handleClear]);

  const handleKeyDown = (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const start = e.target.selectionStart;
      const end = e.target.selectionEnd;
      const newCode = editorCode.slice(0, start) + "  " + editorCode.slice(end);
      setEditorCode(newCode);
      setTimeout(() => {
        e.target.selectionStart = start + 2;
        e.target.selectionEnd = start + 2;
      }, 0);
    }
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      handleRun();
    }
  };

  return (
    <>
      <div
        className="bcp-text-snippet-wrapper"
        role="button"
        tabIndex={0}
        aria-label="Kodu playground'da aç"
        onClick={() => setIsModalOpen(true)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setIsModalOpen(true); } }}
      >
        <div className="cb-snippet-meta">
          <span className="cb-snippet-lang">{language || "javascript"} · canlı</span>
          <span className="cb-snippet-run"><Play size={12} fill="currentColor" /> Çalıştır</span>
        </div>
        <SyntaxHighlighter
          PreTag="div"
          language={language || "javascript"}
          style={codeStyle}
          customStyle={{ margin: 0, padding: 0, background: "transparent", display: "block" }}
          showLineNumbers={false}
          wrapLines={true}
          wrapLongLines={true}
        >
          {initialCode}
        </SyntaxHighlighter>
        <div className="bcp-snippet-hover-overlay">
          <Play size={16} fill="currentColor" /> <span>Playground'da Aç</span>
        </div>
      </div>

      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={title ? `Playground - ${title}` : "Code Playground"}
      >
        <div className="bcp-wrap bcp-wrap--modal">
          <div className="bcp-header">
            <div className="bcp-header__left">
              <span className="bcp-badge">Live</span>
              <span className="bcp-lang">{language}</span>
              {title && <span className="bcp-title">{title}</span>}
            </div>
            <div className="bcp-header__actions">
              <button className="bcp-btn bcp-btn--ghost" onClick={handleReset} title="Başlangıca dön">
                Sıfırla
              </button>
              <button className="bcp-btn bcp-btn--ghost" onClick={handleClear} title="Temizle">
                Temizle
              </button>
              <button className="bcp-btn bcp-btn--run" onClick={handleRun} title="Ctrl+Enter">
                ▶ Çalıştır
              </button>
            </div>
          </div>

          <div className="bcp-editor-area">
            <div className="bcp-line-numbers" aria-hidden="true">
              {editorCode.split("\n").map((_, i) => (
                <span key={i}>{i + 1}</span>
              ))}
            </div>
            <textarea
              className="bcp-textarea"
              value={editorCode}
              onChange={e => setEditorCode(e.target.value)}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              aria-label="Kod editörü"
              rows={Math.max(5, editorCode.split("\n").length + 1)}
            />
          </div>

          {hasRun && (
            <div className="bcp-output">
              <div className="bcp-output__header">
                <span>Konsol Çıktısı</span>
                <span className="bcp-output__count">
                  {output.length} satır
                </span>
              </div>
              <div className="bcp-output__body">
                {runError && (
                  <div className="bcp-output__line bcp-output__line--error">
                    <span className="bcp-output__prefix">✗</span>
                    <span>{runError}</span>
                  </div>
                )}
                {output.length === 0 && !runError && (
                  <div className="bcp-output__line bcp-output__line--empty">
                    Çıktı yok.
                  </div>
                )}
                {output.map((log, i) => (
                  <div key={i} className={`bcp-output__line bcp-output__line--${log.type}`}>
                    <span className="bcp-output__prefix">
                      {log.type === "error" ? "✗" : log.type === "warn" ? "⚠" : "›"}
                    </span>
                    <pre>{log.msg}</pre>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bcp-footer">
            <span>Ctrl+Enter ile çalıştır</span>
          </div>
        </div>
      </Modal>
    </>
  );
});

BlogCodePlayground.displayName = "BlogCodePlayground";
export default BlogCodePlayground;
