import { useState, useRef, useCallback, useMemo, memo } from "react";
import { ArrowRight, Check, CheckCircle2, Lightbulb, RotateCcw, Sparkles, Trophy, XCircle } from "lucide-react";
import "./Quiz.css";

/**
 * Editorial Quiz / Question Component.
 * - Fixes prior Rules-of-Hooks violation (all hooks run unconditionally).
 * - Supports both single-question (`{ question, options, answer }`) and
 *   multi-question (`{ title, questions: [...] }`) formats seamlessly.
 * - Harmonized with warm editorial paper/ink/accent tokens in light & dark mode.
 */
const Quiz = memo(({ quizData }) => {
  const parsed = useMemo(() => {
    try {
      return typeof quizData === "string" ? JSON.parse(quizData) : quizData;
    } catch {
      return null;
    }
  }, [quizData]);

  const questions = useMemo(() => {
    if (!parsed) return [];
    if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
      return parsed.questions.filter((q) => q?.question && Array.isArray(q?.options));
    }
    if (parsed.question && Array.isArray(parsed.options)) {
      return [parsed];
    }
    return [];
  }, [parsed]);

  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [results, setResults] = useState([]);
  const [finished, setFinished] = useState(false);
  const wrapRef = useRef(null);

  const current = questions[step] || null;
  const correctIndex = useMemo(() => {
    if (!current) return -1;
    return typeof current.answer === "number"
      ? current.answer
      : current.options.findIndex((o) => o === current.answer);
  }, [current]);

  const handleSelect = useCallback((idx) => {
    if (submitted) return;
    setSelected(idx);
  }, [submitted]);

  const handleSubmit = useCallback(() => {
    if (selected === null || submitted || !current) return;
    const isCorrect = selected === correctIndex;
    setSubmitted(true);
    setResults((prev) => [...prev.slice(0, step), isCorrect]);
  }, [selected, submitted, current, correctIndex, step]);

  const handleNext = useCallback(() => {
    if (step + 1 < questions.length) {
      setStep((s) => s + 1);
      setSelected(null);
      setSubmitted(false);
      setShowHint(false);
    } else {
      setFinished(true);
    }
  }, [step, questions.length]);

  const handleReset = useCallback(() => {
    setStep(0);
    setSelected(null);
    setSubmitted(false);
    setShowHint(false);
    setResults([]);
    setFinished(false);
    wrapRef.current?.focus();
  }, []);

  if (!current) {
    return (
      <div className="qz-wrap qz-wrap--err">
        Geçersiz soru/quiz verisi. <code>question</code> ve <code>options</code> alanları zorunludur.
      </div>
    );
  }

  const total = questions.length;
  const correctTotal = results.filter(Boolean).length;
  const isCurrentCorrect = submitted && selected === correctIndex;

  if (finished && total > 1) {
    const pct = Math.round((correctTotal / total) * 100);
    return (
      <div className="qz-wrap" ref={wrapRef} tabIndex={-1}>
        <div className="qz-header">
          <div className="qz-header-left">
            <Sparkles size={13} />
            <span className="qz-badge">{parsed?.title || "Bilgi Kontrolü"} · Tamamlandı</span>
          </div>
          <span className="qz-step-pill">{correctTotal}/{total}</span>
        </div>
        <div className="qz-summary">
          <Trophy size={28} />
          <h4>%{pct} Başarı</h4>
          <p>{total} sorudan {correctTotal} tanesini doğru yanıtladın.</p>
          <button type="button" className="qz-reset" onClick={handleReset}>
            <RotateCcw size={14} /> Yeniden Çöz
          </button>
        </div>
      </div>
    );
  }

  const getOptionClass = (idx) => {
    let cls = "qz-option";
    if (selected === idx) cls += " qz-option--selected";
    if (submitted) {
      if (idx === correctIndex) cls += " qz-option--correct";
      else if (selected === idx) cls += " qz-option--wrong";
      else cls += " qz-option--neutral";
    }
    return cls;
  };

  return (
    <div className="qz-wrap" ref={wrapRef} tabIndex={-1}>
      <div className="qz-header">
        <div className="qz-header-left">
          <Sparkles size={13} />
          <span className="qz-badge">
            {parsed?.title || "Bilgi Testi"}
            {total > 1 ? ` · ${step + 1}/${total}` : ""}
          </span>
        </div>
        {current.hint && (
          <button
            type="button"
            className="qz-hint-btn"
            onClick={() => setShowHint((v) => !v)}
            aria-expanded={showHint}
          >
            <Lightbulb size={13} />
            <span>{showHint ? "İpucunu gizle" : "İpucu"}</span>
          </button>
        )}
      </div>

      {total > 1 && (
        <div className="qz-progress-rail" aria-hidden="true">
          <span style={{ width: `${((step + (submitted ? 1 : 0)) / total) * 100}%` }} />
        </div>
      )}

      {showHint && current.hint && (
        <div className="qz-hint-box">
          <Lightbulb size={14} />
          <span>{current.hint}</span>
        </div>
      )}

      <p className="qz-question">{current.question}</p>

      <div className="qz-options" role="radiogroup" aria-label={current.question}>
        {current.options.map((opt, idx) => (
          <button
            key={idx}
            type="button"
            role="radio"
            aria-checked={selected === idx}
            className={getOptionClass(idx)}
            onClick={() => handleSelect(idx)}
            disabled={submitted}
          >
            <span className="qz-option__marker">
              {submitted && idx === correctIndex ? (
                <CheckCircle2 size={15} />
              ) : submitted && idx !== correctIndex && selected === idx ? (
                <XCircle size={15} />
              ) : (
                String.fromCharCode(65 + idx)
              )}
            </span>
            <span className="qz-option__text">{opt}</span>
          </button>
        ))}
      </div>

      {!submitted ? (
        <div className="qz-actions">
          <button type="button" className="qz-submit" onClick={handleSubmit} disabled={selected === null}>
            <Check size={15} />
            <span>Cevabı Kontrol Et</span>
          </button>
        </div>
      ) : (
        <div className={`qz-result ${isCurrentCorrect ? "qz-result--correct" : "qz-result--wrong"}`}>
          <div className="qz-result-header">
            <div className="qz-result__icon">
              {isCurrentCorrect ? <Trophy size={18} /> : <Lightbulb size={18} />}
            </div>
            <div className="qz-result__body">
              <p className="qz-result__verdict">
                {isCurrentCorrect
                  ? "Doğru! Harika bir çıkarım."
                  : `Doğru cevap: "${current.options[correctIndex]}"`}
              </p>
              {current.explanation && <p className="qz-result__explanation">{current.explanation}</p>}
            </div>
          </div>
          <div className="qz-result__actions">
            {total > 1 ? (
              <button type="button" className="qz-submit" onClick={handleNext}>
                <span>{step + 1 < total ? "Sonraki Soru" : "Sonucu Gör"}</span>
                <ArrowRight size={14} />
              </button>
            ) : (
              <button type="button" className="qz-reset" onClick={handleReset} aria-label="Tekrar dene">
                <RotateCcw size={13.5} />
                <span>Tekrar Çöz</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

Quiz.displayName = "Quiz";
export default Quiz;
