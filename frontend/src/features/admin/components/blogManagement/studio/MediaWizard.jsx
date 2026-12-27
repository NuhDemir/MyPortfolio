import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ImagePlus, Loader2, X } from "lucide-react";
import { patchMediaSlotInPayload, patchSlotText, scanJsonMediaSlots, slotText } from "../../../utils/jsonMediaSlots.js";
import { imageFiles, uploadImage } from "../../../utils/uploadImage.js";

/**
 * Bir yazının bütün görsellerini (kapak, paylaşım, galeri, içerik) sırayla günceller.
 * `data` { items: [yazı] } zarfıdır; değişiklikler `onFinish` çağrılana kadar taslaktır.
 */
const MediaWizard = ({ data: initial, title, finishLabel = "Değişiklikleri kaydet", onFinish, onClose }) => {
  // Form yeniden çizilince gelen yeni nesne "değişti" sayılmasın
  const [data] = useState(initial);
  const [draft, setDraft] = useState(data);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [crop, setCrop] = useState(true);
  const [size, setSize] = useState("");
  const [advance, setAdvance] = useState(true);
  const dialog = useRef(null);
  const slots = useMemo(() => scanJsonMediaSlots(draft, "blog").groups[0]?.slots ?? [], [draft]);
  const original = useMemo(() => new Map((scanJsonMediaSlots(data, "blog").groups[0]?.slots ?? []).map((slot) => [slot.id, slot.url])), [data]);
  const slot = slots[Math.min(step, slots.length - 1)];
  const text = slot ? slotText(draft, "blog", slot) : null;
  const changedCount = slots.filter((item) => item.url !== original.get(item.id)).length;
  const dirty = draft !== data;

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  const go = (next) => {
    setStep(Math.max(0, Math.min(slots.length - 1, next)));
    setError("");
    setSize("");
  };
  const setUrl = (url, target = slot) => setDraft((current) => patchMediaSlotInPayload(current, "blog", target, url));
  const upload = async (file) => {
    if (!file || busy) return;
    const target = slot;
    setBusy("upload");
    setError("");
    try {
      const url = await uploadImage(file, { ratio: target.isCover && crop ? 16 / 9 : null });
      setUrl(url, target);
      if (advance && step < slots.length - 1) go(step + 1);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy("");
    }
  };
  const finish = async () => {
    setBusy("save");
    setError("");
    try {
      await onFinish(draft);
      onClose();
    } catch (failure) {
      setError(failure.message);
      setBusy("");
    }
  };
  const close = () => !busy && (!dirty || window.confirm("Görsel değişiklikleri kaydedilmedi. Kapatılsın mı?")) && onClose();
  const nextMissing = slots.findIndex((item, index) => index > step && item.status !== "ready");

  return (
    <dialog
      ref={dialog}
      className="ws-dialog ws-media"
      aria-labelledby="ws-media-title"
      onCancel={(event) => { event.preventDefault(); close(); }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.target.matches("input, textarea")) return;
        if (event.key === "ArrowRight") go(step + 1);
        if (event.key === "ArrowLeft") go(step - 1);
      }}
      onPaste={(event) => { const [file] = imageFiles(event.clipboardData); if (file) { event.preventDefault(); upload(file); } }}
    >
      <header>
        <h3 id="ws-media-title">{title} <small>{step + 1}/{slots.length} · {slot?.label}</small></h3>
        <button type="button" className="blg-icon-btn" onClick={close} aria-label="Kapat"><X size={16} /></button>
      </header>
      <ol className="ws-steps">
        {slots.map((item, index) => (
          <li key={item.id}>
            <button type="button" aria-current={index === step ? "step" : undefined} aria-label={`${index + 1}. ${item.label}${item.status === "ready" ? "" : " (eksik)"}`} className={item.status === "ready" ? "" : "is-missing"} onClick={() => go(index)}>
              {item.url ? <img src={item.url} alt="" loading="lazy" /> : <ImagePlus size={15} />}
              {item.url !== original.get(item.id) && <Check size={12} className="ws-steps__done" />}
            </button>
          </li>
        ))}
      </ol>
      {slot && (
        <div className="ws-media__stage">
          <label className="ws-drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); upload(imageFiles(event.dataTransfer)[0]); }}>
            {slot.url ? <img key={slot.url} src={slot.url} alt={text ?? ""} onLoad={(event) => setSize(`${event.target.naturalWidth} × ${event.target.naturalHeight} px`)} onError={() => setError("Bu adresteki görsel açılmıyor; yenisini yükleyin.")} /> : <ImagePlus size={34} />}
            <span>{busy === "upload" ? <><Loader2 size={15} className="jmu-spin" /> Yükleniyor…</> : "Dosya seçin, sürükleyin ya da Ctrl+V ile yapıştırın"}</span>
            <input type="file" accept="image/*" disabled={Boolean(busy)} onChange={(event) => { upload(event.target.files[0]); event.target.value = ""; }} />
          </label>
          <div className="ws-form">
            <p>{slot.group}: {slot.hint}{size && ` · ${size}`}</p>
            <label className="ws-field"><span>Görsel adresi</span><input value={slot.url} onChange={(event) => { setError(""); setUrl(event.target.value); }} placeholder="https://…" /></label>
            {text !== null && <label className="ws-field"><span>Alt metin / açıklama</span><input value={text} onChange={(event) => setDraft(patchSlotText(draft, "blog", slot, event.target.value))} placeholder="Görselde ne olduğunu anlatın" /></label>}
            {slot.isCover && <label className="ws-check"><input type="checkbox" checked={crop} onChange={(event) => setCrop(event.target.checked)} /> Kapağı 16:9 kırp</label>}
            <label className="ws-check"><input type="checkbox" checked={advance} onChange={(event) => setAdvance(event.target.checked)} /> Yükleyince sonrakine geç</label>
            <div className="ops-row">
              {!slot.isCover && slot.url && <button type="button" className="blg-soft-btn" onClick={() => setUrl(slot.url, slots.find((item) => item.isCover))}>Kapak yap</button>}
              {slot.isCover && slot.url && <button type="button" className="blg-soft-btn" onClick={() => setDraft(patchMediaSlotInPayload(draft, "blog", slot, slot.url, { syncCover: true }))}>Paylaşım görseli de yap</button>}
              {slot.url !== original.get(slot.id) && <button type="button" className="blg-soft-btn" onClick={() => setUrl(original.get(slot.id) ?? "")}>Eskisine dön</button>}
            </div>
            {error && <p className="ws-error" role="alert">{error}</p>}
          </div>
        </div>
      )}
      <footer>
        <p role="status">{changedCount ? `${changedCount} görsel değişti` : dirty ? "Metinler değişti" : "Henüz değişiklik yok"}</p>
        <button type="button" className="blg-soft-btn" disabled={step === 0} onClick={() => go(step - 1)}><ArrowLeft size={14} /> Önceki</button>
        <button type="button" className="blg-soft-btn" disabled={step >= slots.length - 1} onClick={() => go(step + 1)}>Sonraki <ArrowRight size={14} /></button>
        {nextMissing >= 0 && <button type="button" className="blg-soft-btn" onClick={() => go(nextMissing)}>Sıradaki eksik</button>}
        <button type="button" className="blg-soft-btn is-primary" disabled={!dirty || Boolean(busy)} onClick={finish}><Check size={14} /> {busy === "save" ? "Kaydediliyor…" : finishLabel}</button>
      </footer>
    </dialog>
  );
};

export default MediaWizard;
