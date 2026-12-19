import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { fmtTime } from "@shared/hooks/useSoundCloudPlayer.js";
import { PlayIcon, PauseIcon, PrevIcon, NextIcon, VolumeIcon, MuteIcon, ListIcon, ExternalIcon } from "./icons.jsx";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

/**
 * DiscPlayer — the audio component in the disc language: a hairline
 * timeline, serif clock, round transport and a quiet volume rail.
 * Pure view: every action is a prop (the AudioPort's commands).
 */
const DiscPlayer = ({
  track, isPlaying, pending, currentTime, duration, volume, muted, focused, reduced,
  onToggle, onPrev, onNext, onSeekFraction, onSeekBy, onVolume, onMute, onOpenIndex,
}) => {
  const barRef = useRef(null);
  const [scrub, setScrub] = useState(null);
  const frac = scrub ?? (duration > 0 ? Math.min(1, currentTime / duration) : 0);
  const shown = scrub != null ? scrub * duration : currentTime;
  const vol = muted ? 0 : volume;

  const fracAt = (e) => {
    const r = barRef.current.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  };
  const down = (e) => {
    if (!duration) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setScrub(fracAt(e));
  };
  const move = (e) => { if (scrub != null) setScrub(fracAt(e)); };
  const up = (e) => {
    if (scrub == null) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    onSeekFraction(fracAt(e));
    setScrub(null);
  };
  const key = (e) => {
    const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
    if (step != null) { e.preventDefault(); e.stopPropagation(); onSeekBy(step); }
    if (e.key === "Home") { e.preventDefault(); onSeekFraction(0); }
  };

  return (
    <motion.div
      className={`dh-player ${focused ? "is-focused" : ""}`}
      role="region"
      aria-label="Müzik çalar"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 1, ease: EASE_OUT, delay: reduced ? 0 : 0.5 }}
    >
      <div
        className={`dh-player__bar ${scrub != null ? "is-scrub" : ""}`}
        ref={barRef}
        role="slider"
        tabIndex={0}
        aria-label="Şarkı konumu"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration) || 0}
        aria-valuenow={Math.round(shown) || 0}
        aria-valuetext={`${fmtTime(shown)} / ${fmtTime(duration)}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onKeyDown={key}
      >
        <span className="dh-player__rail" />
        <span className="dh-player__fill" style={{ transform: `scaleX(${frac})` }} />
        <span className="dh-player__knob" style={{ left: `${frac * 100}%` }} />
      </div>

      <div className="dh-player__row">
        <div className="dh-player__now">
          <span className="dh-eyebrow">{isPlaying ? "Şimdi çalıyor" : pending ? "Hazırlanıyor" : "Duraklatıldı"}</span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={track?.key || "none"}
              className="dh-player__title"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
            >
              {track?.title || "SoundCloud çalma listesi"}
            </motion.span>
          </AnimatePresence>
        </div>

        <div className="dh-player__transport">
          <span className="dh-player__time">{fmtTime(shown)}</span>
          <button type="button" className="dh-ibtn" onClick={onPrev} aria-label="Önceki şarkı"><PrevIcon /></button>
          <button
            type="button"
            className={`dh-play ${isPlaying ? "is-on" : ""} ${pending ? "is-pending" : ""}`}
            onClick={onToggle}
            aria-label={isPlaying ? "Duraklat" : "Çal"}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isPlaying ? "pause" : "play"}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="dh-play__icon"
              >
                {isPlaying ? <PauseIcon size={22} /> : <PlayIcon size={22} />}
              </motion.span>
            </AnimatePresence>
          </button>
          <button type="button" className="dh-ibtn" onClick={onNext} aria-label="Sonraki şarkı"><NextIcon /></button>
          <span className="dh-player__time is-total">{fmtTime(duration)}</span>
        </div>

        <div className="dh-player__aux">
          <button type="button" className="dh-ibtn" onClick={onMute} aria-label={muted ? "Sesi aç" : "Sesi kapat"}>
            {vol === 0 ? <MuteIcon size={18} /> : <VolumeIcon size={18} />}
          </button>
          <input
            className="dh-vol"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={vol}
            onChange={(e) => onVolume(Number(e.target.value))}
            aria-label="Ses düzeyi"
            style={{ "--v": vol }}
          />
          <button type="button" className="dh-ibtn" onClick={onOpenIndex} aria-label="Şarkı listesi (L)"><ListIcon size={18} /></button>
          {track?.permalink && (
            <a className="dh-ibtn" href={track.permalink} target="_blank" rel="noreferrer" aria-label="SoundCloud'da aç">
              <ExternalIcon size={17} />
            </a>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default DiscPlayer;
