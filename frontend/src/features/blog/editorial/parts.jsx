import { AnimatePresence, motion } from "framer-motion";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";

/**
 * Small, single-purpose presentational pieces of the editorial blog.
 * Each takes data + flags and owns only its own motion.
 */

/** Room around the page: tinted paper, optional blurred cover, accent pattern, grain. */
export const BlogAmbience = ({ artUrl, dim = false }) => (
  <div className={`bx-amb ${dim ? "is-dim" : ""}`} aria-hidden="true">
    <div className="bx-amb__paper" />
    <AnimatePresence>
      {artUrl && (
        <motion.div
          key={artUrl}
          className="bx-amb__art"
          style={{ backgroundImage: `url(${artUrl})` }}
          initial={{ opacity: 0, scale: 1.3 }}
          animate={{ opacity: 1, scale: 1.12 }}
          exit={{ opacity: 0, transition: { duration: 0.9 } }}
          transition={{ duration: 1.6, ease: EASE_OUT }}
        />
      )}
    </AnimatePresence>
    <div className="bx-amb__wash" />
    <div className="bx-amb__pattern" />
    <div className="bx-amb__grain" />
  </div>
);

/** Words rising out of masks, staggered — on mount or when scrolled into view. */
export const SplitTitle = ({ text, as: Tag = "h1", className = "", delay = 0, reduced, inView = false }) => {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const trigger = inView ? { whileInView: "show", viewport: { once: true, amount: 0.4 } } : { animate: "show" };
  return (
    <Tag className={className} aria-label={text}>
      <motion.span initial="hide" {...trigger} transition={{ staggerChildren: reduced ? 0 : 0.055, delayChildren: delay }} style={{ display: "inline" }}>
        {words.map((w, i) => (
          <span className="ed-line" key={`${w}-${i}`} aria-hidden="true">
            <motion.span
              className="ed-line__in"
              variants={{ hide: reduced ? { opacity: 0 } : { y: "110%", rotate: 4 }, show: reduced ? { opacity: 1 } : { y: "0%", rotate: 0 } }}
              transition={{ duration: reduced ? 0.2 : 1, ease: EASE_OUT }}
            >
              {w}
            </motion.span>
            {i < words.length - 1 ? " " : ""}
          </span>
        ))}
      </motion.span>
    </Tag>
  );
};

/** Label / value rows separated by hairlines that draw in on view. */
export const CreditsTable = ({ rows, reduced, className = "" }) => (
  <dl className={`bx-credits ${className}`}>
    {rows.filter(([, v]) => v !== "" && v != null).map(([label, value], i) => (
      <motion.div
        className="bx-credits__row"
        key={label}
        initial="hide"
        whileInView="show"
        viewport={{ once: true, amount: 0.6 }}
        transition={{ delayChildren: reduced ? 0 : i * 0.06 }}
      >
        <motion.span
          className="ed-rule"
          aria-hidden="true"
          variants={{ hide: { scaleX: reduced ? 1 : 0 }, show: { scaleX: 1 } }}
          transition={{ duration: 1.1, ease: EASE_OUT }}
        />
        <dt>{label}</dt>
        <motion.dd
          variants={{ hide: { opacity: 0, y: reduced ? 0 : 10 }, show: { opacity: 1, y: 0 } }}
          transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.1 }}
        >
          {value}
        </motion.dd>
      </motion.div>
    ))}
  </dl>
);

/** Corner registration marks (+) like a print proof. */
export const ProofMarks = () => (
  <div className="bx-marks" aria-hidden="true"><i /><i /><i /><i /></div>
);
