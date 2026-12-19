import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { subscribeToNewsletter } from "../../services/newsletterService";
import { Modal } from "@shared";
import "./NewsletterModal.css";

const EASE = [0.16, 1, 0.3, 1];

/**
 * NewsletterModal — editorial subscription card: a serif headline, one
 * underlined field, a ruled button. idle → loading → success | error.
 */
export const NewsletterModal = ({ isOpen, onClose }) => {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const inputRef = useRef(null);
  const closeTimer = useRef(null);

  useEffect(() => {
    if (isOpen && status !== "success") setTimeout(() => inputRef.current?.focus(), 350);
  }, [isOpen, status]);
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) return;
    setStatus("loading");
    const result = await subscribeToNewsletter(email);
    if (result.success) {
      setStatus("success");
      setMessage(result.message);
      closeTimer.current = setTimeout(() => { onClose(); setStatus("idle"); setEmail(""); }, 3200);
    } else {
      setStatus("error");
      setMessage(result.message);
    }
  };

  const done = status === "success";

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={done ? "Teşekkürler" : "Bülten"}>
      <div className="nl">
        <AnimatePresence mode="wait" initial={false}>
          {done ? (
            <motion.div key="done" className="nl__done" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: EASE }}>
              <svg className="nl__check" viewBox="0 0 52 52" aria-hidden="true">
                <motion.circle cx="26" cy="26" r="24" fill="none" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8, ease: EASE }} />
                <motion.path d="M15 27l7 7 15-16" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.6, ease: EASE }} />
              </svg>
              <p className="nl__headline">Listedesin.</p>
              <p className="nl__desc">{message || "Yeni yazı yayımlandığında haberin olacak."}</p>
            </motion.div>
          ) : (
            <motion.form key="form" className="nl__form" onSubmit={handleSubmit} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.6, ease: EASE }}>
              <span className="nl__eyebrow">Yazılım · Altyapı · Kariyer</span>
              <p className="nl__headline">Yeni yazılar <em>doğrudan</em> e-postana.</p>
              <p className="nl__desc">Yazdıklarımı ve seçtiğim içerikleri arada bir gönderiyorum. Spam yok, istediğin an çıkabilirsin.</p>
              <label className="nl__field">
                <span className="nl__label">E-posta</span>
                <input
                  ref={inputRef}
                  type="email"
                  placeholder="ad@ornek.com"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); if (status === "error") setStatus("idle"); }}
                  disabled={status === "loading"}
                  required
                  autoComplete="email"
                />
              </label>
              <AnimatePresence>
                {status === "error" && (
                  <motion.p className="nl__error" role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                    {message}
                  </motion.p>
                )}
              </AnimatePresence>
              <button type="submit" className="nl__submit" disabled={status === "loading" || !email}>
                {status === "loading" ? "Kaydediliyor…" : "Abone ol"}
                <span aria-hidden="true">→</span>
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </Modal>
  );
};

export default NewsletterModal;
