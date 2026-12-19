import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { roomActions, useRoomStore } from "../application/roomStore.js";

/**
 * Loader + START gate (pattern shared by the referenced award sites).
 * Progress eases towards 90 % while the 3D chunk loads, completes on the first
 * rendered frame; START is the user gesture that unlocks Web Audio.
 */
const LINES = [
  "Plaklar raflara diziliyor",
  "Kahve demleniyor",
  "Piyano akort ediliyor",
  "Kitaplar tozlanıyor",
  "Kedi uyandırılmıyor",
  "Işıklar ayarlanıyor",
];

const Gate = () => {
  const ready = useRoomStore((s) => s.sceneReady);
  const [p, setP] = useState(0);
  const startRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => {
      setP((v) => (ready ? Math.min(1, v + 0.08) : Math.min(0.9, v + (0.9 - v) * 0.06 + 0.002)));
    }, 60);
    return () => clearInterval(id);
  }, [ready]);

  const done = p >= 1;
  useEffect(() => { if (done) startRef.current?.focus(); }, [done]);

  const line = LINES[Math.min(LINES.length - 1, Math.floor(p * LINES.length))];

  return (
    <motion.div
      className="rm-gate"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rm-gate-title"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.6 } }}
    >
      <div className="rm-gate__card">
        <svg className="rm-gate__doodle" viewBox="0 0 120 80" aria-hidden="true">
          <path d="M10 70c18-2 82-2 100 0M22 70V34h76v36M30 34c2-14 14-24 30-24s28 10 30 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="60" cy="52" r="10" fill="none" stroke="currentColor" strokeWidth="4" />
          <circle cx="60" cy="52" r="2.5" fill="currentColor" />
        </svg>
        <h1 id="rm-gate-title" className="rm-gate__title">Nuh&apos;un Odası</h1>
        <p className="rm-gate__line" aria-live="polite">{done ? "Oda hazır." : `${line}…`}</p>
        <div className="rm-gate__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)} aria-label="Yükleniyor">
          <span style={{ transform: `scaleX(${p})` }} />
        </div>
        <p className="rm-gate__pct">{Math.round(p * 100)}%</p>
        <button
          ref={startRef}
          type="button"
          className="rm-gate__start"
          onClick={roomActions.start}
          disabled={!done}
        >
          {done ? "İçeri gir" : "Hazırlanıyor"}
        </button>
        <p className="rm-gate__note">Sesli bir deneyim · kulaklık önerilir</p>
      </div>
    </motion.div>
  );
};

export default Gate;
