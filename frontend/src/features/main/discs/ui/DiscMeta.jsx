import { AnimatePresence, motion } from "framer-motion";
import { fmtClock, fmtCount } from "../domain/trackInfo.js";
import { LineReveal, Rule } from "@shared/editorial/LineReveal.jsx";

/**
 * DiscMeta — credits block for the centred / focused disc (top-left).
 * Each track swap: lines sink out, new lines rise in, hairlines redraw.
 */
const DiscMeta = ({ track, reduced, focused }) => {
  const rows = [
    ["Sanatçı", track.artist],
    ["Tür", track.genre],
    ["Yıl", track.year],
    ["Süre", track.durationMs ? fmtClock(track.durationMs) : ""],
    ["Dinlenme", fmtCount(track.plays)],
  ].filter(([, v]) => v);

  return (
    <div className={`dh-meta ${focused ? "is-focused" : ""}`} aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={track.key} className="dh-meta__inner" exit={{ transition: { staggerChildren: 0 } }}>
          <h1 className="dh-meta__title">
            <LineReveal reduced={reduced}>{track.title}</LineReveal>
          </h1>
          <dl className="dh-meta__rows">
            {rows.map(([label, value], i) => (
              <div className="dh-meta__row" key={label}>
                <Rule reduced={reduced} delay={0.08 + i * 0.06} />
                <dt><LineReveal reduced={reduced} delay={0.12 + i * 0.06}>{label}</LineReveal></dt>
                <dd><LineReveal reduced={reduced} delay={0.16 + i * 0.06}>{value}</LineReveal></dd>
              </div>
            ))}
          </dl>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default DiscMeta;
