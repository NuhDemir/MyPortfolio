import { memo, useRef, useState } from "react";
// eslint-disable-next-line no-unused-vars
import { AnimatePresence, motion } from "framer-motion";
import { useSoundCloudTime } from "@shared";
import { fmtTime } from "@shared/hooks/useSoundCloudPlayer.js";
import {
  PlayIcon, PauseIcon, PrevIcon, NextIcon, VolumeIcon, MuteIcon,
  ListIcon, ExternalIcon, ShuffleIcon, RepeatIcon, RepeatOneIcon, KeyboardIcon,
} from "./icons.jsx";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

/**
 * DiscPlayer — isolated high-frequency playback bar.
 * Consumes `useSoundCloudTime()` directly so PLAY_PROGRESS ticks re-render
 * ONLY this player bar — keeping DiscHome and the 3D scene completely idle.
 */
const DiscPlayer = memo(({
  track, prevTrack, nextTrack, isPlaying, pending, buffering,
  volume, muted, shuffle, repeat, focused, reduced,
  onToggle, onPrev, onNext, onSeekFraction, onSeekBy, onVolume, onMute,
  onToggleShuffle, onCycleRepeat, onOpenIndex, onFocusPlaying, onOpenShortcuts,
}) => {
  const { currentTime, duration } = useSoundCloudTime();
  const barRef = useRef(null);
  const [scrub, setScrub] = useState(null);
  const [hoverFrac, setHoverFrac] = useState(null);
  const [volHover, setVolHover] = useState(false);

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
  const move = (e) => {
    const f = fracAt(e);
    setHoverFrac(f);
    if (scrub != null) setScrub(f);
  };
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

  const repeatLabel = repeat === "one" ? "Tek parça tekrarı (R)" : repeat === "all" ? "Liste tekrarı (R)" : "Tekrar kapalı (R)";
  const activeTipFrac = scrub ?? hoverFrac;

  return (
    <motion.div
      className={`dh-player ${focused ? "is-focused" : ""}`}
      role="region"
      aria-label="Müzik çalar"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 1, ease: EASE_OUT, delay: reduced ? 0 : 0.45 }}
    >
      <div
        className={`dh-player__bar ${scrub != null ? "is-scrub" : ""} ${buffering ? "is-buffering" : ""}`}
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
        onPointerLeave={() => setHoverFrac(null)}
        onPointerUp={up}
        onKeyDown={key}
      >
        <span className="dh-player__rail" />
        {buffering && <span className="dh-player__buffer" aria-hidden="true" />}
        <span className="dh-player__fill" style={{ transform: `scaleX(${frac})` }} />
        <span className="dh-player__knob" style={{ left: `${frac * 100}%` }} />
        {activeTipFrac != null && duration > 0 && (
          <span className="dh-player__scrub-tip" style={{ left: `${activeTipFrac * 100}%` }}>
            {fmtTime(activeTipFrac * duration)}
          </span>
        )}
      </div>

      <div className="dh-player__row">
        <button
          type="button"
          className="dh-player__now"
          onClick={onFocusPlaying}
          disabled={!track}
          title={track ? `${track.title} — plağa odaklan (F)` : undefined}
        >
          <span className={`dh-player__mini-disc ${isPlaying ? "is-spinning" : ""}`} aria-hidden="true">
            {track?.art && <img src={track.art} alt="" decoding="async" referrerPolicy="no-referrer" />}
          </span>
          <span className="dh-player__now-text">
            <span className="dh-eyebrow dh-player__status">
              <span>{buffering ? "Yükleniyor…" : isPlaying ? "Şimdi çalıyor" : pending ? "Hazırlanıyor" : "Duraklatıldı"}</span>
              {isPlaying && (
                <span className="dh-spectrum" aria-hidden="true">
                  <i /><i /><i /><i /><i />
                </span>
              )}
            </span>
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
          </span>
        </button>

        <div className="dh-player__transport">
          <button
            type="button"
            className={`dh-ibtn dh-ibtn--mode ${shuffle ? "is-active" : ""}`}
            onClick={onToggleShuffle}
            aria-pressed={shuffle}
            aria-label={shuffle ? "Karıştırmayı kapat (S)" : "Karıştır (S)"}
            data-tip={shuffle ? "Karıştır: Açık (S)" : "Karıştır (S)"}
          >
            <ShuffleIcon size={16} />
          </button>

          <span className="dh-player__time">{fmtTime(shown)}</span>

          <button
            type="button"
            className="dh-ibtn"
            onClick={onPrev}
            aria-label={prevTrack ? `Önceki: ${prevTrack.title}` : "Önceki şarkı"}
            data-tip={prevTrack ? `Önceki · ${prevTrack.title}` : "Önceki"}
          >
            <PrevIcon />
          </button>

          <button
            type="button"
            className={`dh-play ${isPlaying ? "is-on" : ""} ${pending || buffering ? "is-pending" : ""}`}
            onClick={onToggle}
            aria-label={isPlaying ? "Duraklat (Space)" : "Çal (Space)"}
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

          <button
            type="button"
            className="dh-ibtn"
            onClick={onNext}
            aria-label={nextTrack ? `Sonraki: ${nextTrack.title}` : "Sonraki şarkı"}
            data-tip={nextTrack ? `Sonraki · ${nextTrack.title}` : "Sonraki"}
          >
            <NextIcon />
          </button>

          <span className="dh-player__time is-total">{fmtTime(duration)}</span>

          <button
            type="button"
            className={`dh-ibtn dh-ibtn--mode ${repeat !== "off" ? "is-active" : ""}`}
            onClick={onCycleRepeat}
            aria-label={repeatLabel}
            data-tip={repeatLabel}
          >
            {repeat === "one" ? <RepeatOneIcon size={16} /> : <RepeatIcon size={16} />}
          </button>
        </div>

        <div className="dh-player__aux">
          <div
            className="dh-vol-wrap"
            onMouseEnter={() => setVolHover(true)}
            onMouseLeave={() => setVolHover(false)}
          >
            <button
              type="button"
              className="dh-ibtn"
              onClick={onMute}
              aria-label={muted ? "Sesi aç (M)" : "Sesi kapat (M)"}
              data-tip={muted ? "Sesi aç (M)" : `Ses %${Math.round(vol * 100)} (M)`}
            >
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
            {volHover && <span className="dh-vol__pct">{Math.round(vol * 100)}%</span>}
          </div>

          <button
            type="button"
            className="dh-ibtn dh-ibtn--shortcuts"
            onClick={onOpenShortcuts}
            aria-label="Klavye kısayolları (?)"
            data-tip="Kısayollar (?)"
          >
            <KeyboardIcon size={17} />
          </button>

          <button
            type="button"
            className="dh-ibtn"
            onClick={onOpenIndex}
            aria-label="Şarkı listesi (L)"
            data-tip="Diskografi (L)"
          >
            <ListIcon size={18} />
          </button>

          {track?.permalink && (
            <a
              className="dh-ibtn"
              href={track.permalink}
              target="_blank"
              rel="noreferrer"
              aria-label="SoundCloud'da aç"
              data-tip="SoundCloud'da aç"
            >
              <ExternalIcon size={17} />
            </a>
          )}
        </div>
      </div>
    </motion.div>
  );
});

DiscPlayer.displayName = "DiscPlayer";
export default DiscPlayer;
