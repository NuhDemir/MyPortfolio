import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { fmtTime } from "@shared/hooks/useSoundCloudPlayer.js";
import {
  PlayIcon, PauseIcon, PrevIcon, NextIcon, VolumeIcon, MuteIcon,
  ListIcon, KeyboardIcon, DiscIcon,
} from "./icons/DoodleIcons.jsx";

/**
 * PlayerDock — floating "Liquid Glass" capsule (controls layer only;
 * content never sits on glass). Scrubbable, keyboard-operable progress.
 */
const PlayerDock = ({
  isPlaying, pending, track, currentTime, duration, volume, muted,
  onToggle, onPrev, onNext, onSeekFraction, onSeekBy, onVolume, onMute,
  onOpenPlaylist, onOpenShortcuts, playlistOpen, reduced,
}) => {
  const barRef = useRef(null);
  const [scrub, setScrub] = useState(null);

  const title = track?.title || "SoundCloud çalma listesi";
  const artist = track?.user?.username || "Nuh Demir";
  const art = track?.artwork_url;
  const frac = scrub ?? (duration > 0 ? Math.min(1, currentTime / duration) : 0);
  const shownTime = scrub != null ? scrub * duration : currentTime;
  const vol = muted ? 0 : volume;

  const fracFromEvent = (e) => {
    const r = barRef.current.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  };

  const onBarDown = (e) => {
    if (!duration) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setScrub(fracFromEvent(e));
  };
  const onBarMove = (e) => { if (scrub != null) setScrub(fracFromEvent(e)); };
  const onBarUp = (e) => {
    if (scrub == null) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    onSeekFraction(fracFromEvent(e));
    setScrub(null);
  };
  const onBarKey = (e) => {
    const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: duration * 0.1, PageDown: -duration * 0.1 }[e.key];
    if (step != null) { e.preventDefault(); onSeekBy(step); return; }
    if (e.key === "Home") { e.preventDefault(); onSeekFraction(0); }
    if (e.key === "End") { e.preventDefault(); onSeekFraction(0.999); }
  };

  return (
    <div className="mn3-dock" role="region" aria-label="Müzik çalar">
      <motion.div
        className="mn3-dock__glass"
        initial={reduced ? false : { y: 40, opacity: 0, scale: 0.96 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 26, delay: reduced ? 0 : 0.9 }}
      >
        <div className="mn3-dock__now">
          <span className={`mn3-dock__art ${isPlaying && !reduced ? "is-spinning" : ""}`}>
            {art ? <img src={art} alt="" width="44" height="44" /> : <DiscIcon size={22} />}
          </span>
          <div className="mn3-dock__meta" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={title}
                className="mn3-dock__title"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8, filter: "blur(4px)" }}
                transition={{ duration: 0.28, ease: [0.22, 0, 0, 1] }}
                title={title}
              >
                {title}
              </motion.span>
            </AnimatePresence>
            <span className="mn3-dock__artist">{artist}</span>
          </div>
        </div>

        <div className="mn3-dock__transport">
          <button type="button" className="mn3-btn" onClick={onPrev} aria-label="Önceki parça (P)">
            <PrevIcon size={18} />
          </button>
          <button
            type="button"
            className={`mn3-btn mn3-btn--play ${pending ? "is-pending" : ""}`}
            onClick={onToggle}
            aria-label={isPlaying ? "Duraklat (Space)" : "Oynat (Space)"}
            aria-busy={pending || undefined}
          >
            {isPlaying ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
          </button>
          <button type="button" className="mn3-btn" onClick={onNext} aria-label="Sonraki parça (N)">
            <NextIcon size={18} />
          </button>
        </div>

        <div className="mn3-dock__progress">
          <span className="mn3-dock__time">{fmtTime(shownTime)}</span>
          <div
            ref={barRef}
            className={`mn3-dock__bar ${scrub != null ? "is-scrubbing" : ""}`}
            role="slider"
            tabIndex={duration ? 0 : -1}
            aria-label="Parça ilerlemesi"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(shownTime)}
            aria-valuetext={`${fmtTime(shownTime)} / ${fmtTime(duration)}`}
            aria-disabled={!duration || undefined}
            onPointerDown={onBarDown}
            onPointerMove={onBarMove}
            onPointerUp={onBarUp}
            onPointerCancel={() => setScrub(null)}
            onKeyDown={onBarKey}
          >
            <span className="mn3-dock__track" />
            <span className="mn3-dock__fill" style={{ transform: `scaleX(${frac})` }} />
            <span className="mn3-dock__thumb" style={{ left: `${frac * 100}%` }} />
          </div>
          <span className="mn3-dock__time mn3-dock__time--end">{fmtTime(duration)}</span>
        </div>

        <div className="mn3-dock__aux">
          <div className="mn3-dock__vol">
            <button type="button" className="mn3-btn mn3-btn--sm" onClick={onMute} aria-label={muted ? "Sesi aç (M)" : "Sesi kapat (M)"} aria-pressed={muted}>
              {vol === 0 ? <MuteIcon size={18} /> : <VolumeIcon size={18} />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={vol}
              onChange={(e) => onVolume(parseFloat(e.target.value))}
              className="mn3-dock__vol-slider"
              style={{ "--v": `${vol * 100}%` }}
              aria-label="Ses seviyesi"
              aria-valuetext={`%${Math.round(vol * 100)}`}
            />
          </div>
          <button
            type="button"
            className={`mn3-btn mn3-btn--sm ${playlistOpen ? "is-active" : ""}`}
            onClick={onOpenPlaylist}
            aria-label="Parça listesi (L)"
            aria-haspopup="dialog"
            aria-expanded={playlistOpen}
          >
            <ListIcon size={18} />
          </button>
          <button type="button" className="mn3-btn mn3-btn--sm mn3-dock__kbd" onClick={onOpenShortcuts} aria-label="Klavye kısayolları (?)" aria-haspopup="dialog">
            <KeyboardIcon size={18} />
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default PlayerDock;
