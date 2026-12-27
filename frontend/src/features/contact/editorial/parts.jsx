import TurnstileWidget from "@shared/ui/TurnstileWidget.jsx";
import { useRef } from "react";
import { AnimatePresence, motion, useSpring } from "motion/react";
import { ArrowUpRight, Check, Copy, Download, RotateCcw, Send, Sparkles } from "lucide-react";
import "@fontsource/caveat/500.css";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import {
  DISPATCH_NOTES,
  formatPostmarkDate,
  PLATFORM_LABELS,
  STAMP_PRESETS,
} from "./stamps.js";

/** Editorial airmail atmosphere: stamp-tinted paper, subtle coordinate meridians, paper grain. */
export const ContactAmbience = () => (
  <div className="cx-amb" aria-hidden="true">
    <div className="cx-amb__paper" />
    <div className="cx-amb__coords" />
    <div className="cx-amb__grain" />
  </div>
);

/** Minimalist engraved postage stamp motifs (crisp fine-line SVG). */
const StampGlyph = ({ id }) => {
  if (id === "proje") {
    return (
      <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <circle cx="20" cy="20" r="13" strokeDasharray="2 3" />
        <path d="M20 7v26M7 20h26M12 12l16 16M28 12L12 28" opacity="0.55" />
        <polygon points="20,11 23,20 20,29 17,20" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (id === "kariyer") {
    return (
      <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <path d="M8 29h24M11 29V18a9 9 0 0 1 18 0v11" />
        <path d="M16 29v-7a4 4 0 0 1 8 0v7" />
        <circle cx="20" cy="9" r="2.2" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (id === "kaynak") {
    return (
      <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <path d="M8 12c4-2 8-2 12 1 4-3 8-3 12-1v17c-4-2-8-2-12 1-4-3-8-3-12-1V12z" />
        <path d="M20 13v17" />
        <path d="M25 14v8l2.5-1.8L30 22v-8" fill="currentColor" stroke="none" opacity="0.85" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M10 18h16v6a8 8 0 0 1-16 0v-6z" />
      <path d="M26 19h3a3 3 0 0 1 0 6h-3" />
      <path d="M14 14c0-2 2-2 2-4M20 14c0-2 2-2 2-4" strokeLinecap="round" />
      <path d="M9 32h18" strokeLinecap="round" />
    </svg>
  );
};

/** Perforated archival postage stamp (selectable in tray or mounted on postcard). */
export const PostageStamp = ({ stamp, mounted = false }) => (
  <span
    className={`cx-stamp ${mounted ? "cx-stamp--mounted" : ""}`}
    style={{ "--stamp-accent": stamp.accent, "--stamp-deep": stamp.deep }}
  >
    <span className="cx-stamp__inner">
      <span className="cx-stamp__top">
        <span>POSTA</span>
        <b>{stamp.code.split("·")[0].trim()}</b>
      </span>
      <span className="cx-stamp__art">
        <StampGlyph id={stamp.id} />
      </span>
      <span className="cx-stamp__bot">{stamp.short}</span>
    </span>
  </span>
);

/** Circular wavy-line ink cancellation postmark stamped over the mounted stamp. */
export const Postmark = ({ city = "ANKARA", dateText }) => (
  <div className="cx-postmark" aria-hidden="true">
    <svg className="cx-postmark__waves" viewBox="0 0 96 42" fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M2 8 Q14 2 26 8 T50 8 T74 8 T94 8" />
      <path d="M2 16 Q14 10 26 16 T50 16 T74 16 T94 16" />
      <path d="M2 24 Q14 18 26 24 T50 24 T74 24 T94 24" />
      <path d="M2 32 Q14 26 26 32 T50 32 T74 32 T94 32" />
    </svg>
    <span className="cx-postmark__ring">
      <b>{city.split(",")[0].toUpperCase()}</b>
      <i>{dateText}</i>
      <span>PAR AVION</span>
    </span>
  </div>
);

/** Interactive tray of 4 perforated postage stamps ("Bir Pul Seç"). */
export const StampTray = ({ activeId, onSelect, reduced }) => (
  <section className="cx-tray" aria-label="Konu pulu seç">
    <div className="cx-tray__head">
      <span className="ed-eyebrow">01 — Bir Pul Seç</span>
      <span className="ed-eyebrow">Seçtiğin pul mektubun rengini ve akışını ayarlar</span>
    </div>

    <div className="cx-tray__grid" role="radiogroup" aria-label="İletişim konusu">
      {STAMP_PRESETS.map((stamp, idx) => {
        const isOn = stamp.id === activeId;
        return (
          <motion.button
            key={stamp.id}
            type="button"
            role="radio"
            aria-checked={isOn}
            className={`cx-tray__item ${isOn ? "is-on" : ""}`}
            style={{ "--stamp-accent": stamp.accent, "--tilt": `${idx % 2 === 0 ? -1.4 : 1.3}deg` }}
            onClick={() => onSelect(stamp.id)}
            whileHover={reduced ? undefined : { y: -4 }}
            whileTap={reduced ? undefined : { scale: 0.985 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
          >
            <PostageStamp stamp={stamp} />
            <span className="cx-tray__copy">
              <span className="cx-tray__code">{stamp.code}</span>
              <strong>{stamp.title}</strong>
              <small>{stamp.subtitle}</small>
            </span>
          </motion.button>
        );
      })}
    </div>
  </section>
);

/** Sculpted magnetic ND Wax Seal submit button. */
const WaxSealButton = ({ sealing, reduced }) => {
  const ref = useRef(null);
  const mx = useSpring(0, { stiffness: 220, damping: 18 });
  const my = useSpring(0, { stiffness: 220, damping: 18 });

  const onMove = (e) => {
    if (reduced || sealing || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    mx.set((e.clientX - (r.left + r.width / 2)) * 0.2);
    my.set((e.clientY - (r.top + r.height / 2)) * 0.28);
  };
  const onLeave = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <motion.button
      ref={ref}
      type="submit"
      className={`cx-seal-btn ${sealing ? "is-sealing" : ""}`}
      style={{ x: mx, y: my }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      disabled={sealing}
      whileTap={reduced ? undefined : { scale: 0.96 }}
    >
      <span className="cx-wax" aria-hidden="true">
        <span>ND</span>
      </span>
      <span className="cx-seal-btn__text">
        <b>{sealing ? "Mühürleniyor…" : "Mühürle & Gönder"}</b>
        <small>{sealing ? "Hava postası yola çıkıyor" : "Ctrl / ⌘ + Enter"}</small>
      </span>
      <Send size={15} className="cx-seal-btn__ico" aria-hidden="true" />
    </motion.button>
  );
};

/** Hand-stamped postal dispatch receipt shown after successful delivery. */
const DispatchReceipt = ({ receipt, onReset, reduced }) => (
  <motion.div
    className="cx-receipt"
    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.96 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    exit={{ opacity: 0, y: -16 }}
    transition={{ duration: 0.65, ease: EASE_OUT }}
  >
    <div className="cx-receipt__top">
      <div>
        <span className="ed-eyebrow">Hava Postası Alındı Makbuzu</span>
        <p className="cx-receipt__ref">{receipt.refCode}</p>
      </div>
      <motion.div
        className="cx-receipt__stamp"
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 2.1, rotate: -24 }}
        animate={{ opacity: 1, scale: 1, rotate: -9 }}
        transition={reduced ? { duration: 0.25 } : { type: "spring", stiffness: 360, damping: 18, delay: 0.18 }}
      >
        <span>POSTALANDI</span>
        <small>ALINDI ✳</small>
      </motion.div>
    </div>

    <h2 className="cx-receipt__title">Mektubun yola çıktı, {receipt.name}.</h2>
    <p className="cx-receipt__lede">
      Mesajın başarıyla ulaştı. Genellikle 24 saat içinde <strong>{receipt.email}</strong> adresine
      dönüş yapacağım.
    </p>

    <dl className="cx-receipt__meta">
      <div>
        <dt>Pul / Konu</dt>
        <dd>{receipt.stamp.code} — {receipt.stamp.title}</dd>
      </div>
      {receipt.detail && (
        <div>
          <dt>Detay</dt>
          <dd>{receipt.detail}</dd>
        </div>
      )}
      <div>
        <dt>Özet</dt>
        <dd>{receipt.message}</dd>
      </div>
    </dl>

    <div className="cx-receipt__actions">
      <button type="button" className="cx-pill is-primary" onClick={onReset}>
        <RotateCcw size={14} /> Yeni Mektup Yaz
      </button>
    </div>
  </motion.div>
);

/**
 * PostcardDesk — The physical two-sided editorial airmail postcard.
 * Left: ruled letter writing area + quick starter prompts.
 * Right: mounted animated postage stamp + postmark + lined address fields + live Caveat signature.
 */
export const PostcardDesk = ({ form, stamp, profile, reduced }) => {
  const dateText = formatPostmarkDate();
  const wordCount = form.fields.message.trim()
    ? form.fields.message.trim().split(/\s+/).length
    : 0;

  const onKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      form.submit();
    }
  };

  return (
    <section className="cx-desk" aria-label="Posta kartı masası">
      <div className="cx-desk__head">
        <span className="ed-eyebrow">02 — Posta Kartını Yaz</span>
        <span className="ed-eyebrow">ALICI: {profile.fullName.toUpperCase()} · {profile.location.toUpperCase()}</span>
      </div>

      <AnimatePresence mode="wait">
        {form.status === "success" && form.receipt ? (
          <DispatchReceipt
            key="receipt"
            receipt={form.receipt}
            onReset={form.reset}
            reduced={reduced}
          />
        ) : (
          <motion.form
            key="card"
            className={`cx-card ${form.status === "sealing" ? "is-sealing" : ""}`}
            onSubmit={form.submit}
            onKeyDown={onKeyDown}
            noValidate
            initial={{ opacity: 0, y: reduced ? 0 : 20 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: form.status === "sealing" && !reduced ? 0.985 : 1,
            }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -30, rotate: -2, scale: 0.95 }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
          >
            {/* Refined subtle airmail barber-edge border along top */}
            <span className="cx-card__airmail" aria-hidden="true" />

            <div className="cx-card__grid">
              {/* Left side: Lined stationery letter area */}
              <div className="cx-card__letter">
                <div className="cx-card__salutation">
                  <span className="cx-card__dear">Sevgili Nuh,</span>
                  <span className="cx-card__date">{dateText}</span>
                </div>

                {/* Quick starter prompts */}
                {stamp.prompts?.length > 0 && form.fields.message.trim().length < 24 && (
                  <div className="cx-prompts" aria-label="Hızlı başlangıç cümleleri">
                    <span className="cx-prompts__label">
                      <Sparkles size={11} aria-hidden="true" /> Hızlı başlangıç:
                    </span>
                    {stamp.prompts.map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="cx-prompt-chip"
                        onClick={() => form.applyPrompt(p)}
                      >
                        “{p.length > 58 ? `${p.slice(0, 58)}…` : p}”
                      </button>
                    ))}
                  </div>
                )}

                <label className="cx-letter-field">
                  <span className="sr-only">Mesajın</span>
                  <textarea
                    name="message"
                    rows={8}
                    value={form.fields.message}
                    onChange={(e) => form.setField("message", e.target.value)}
                    placeholder={stamp.placeholder}
                    aria-invalid={Boolean(form.errors.message)}
                    required
                  />
                </label>

                <div className="cx-letter-foot">
                  {form.errors.message ? (
                    <span className="cx-field-err" role="alert">{form.errors.message}</span>
                  ) : (
                    <span className="cx-wordcount">
                      {wordCount > 0 ? `${wordCount} kelime` : "Serbestçe yazabilirsin"}
                    </span>
                  )}
                </div>
              </div>

              {/* Right side: Mounted Stamp + Postmark + Lined Address Fields + Handwritten Signature */}
              <div className="cx-card__address">
                <div className="cx-card__postal-corner">
                  <Postmark city={profile.location} dateText={dateText} />
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={stamp.id}
                      className="cx-card__stamp-slot"
                      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.35, rotate: -14, y: -12 }}
                      animate={{ opacity: 1, scale: 1, rotate: 2.5, y: 0 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.85, rotate: 8 }}
                      transition={{ type: "spring", stiffness: 360, damping: 22 }}
                    >
                      <PostageStamp stamp={stamp} mounted />
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="cx-lines">
                  <label className={`cx-line-field ${form.errors.name ? "has-err" : ""}`}>
                    <span>KİMDEN *</span>
                    <input
                      type="text"
                      name="name"
                      autoComplete="name"
                      value={form.fields.name}
                      onChange={(e) => form.setField("name", e.target.value)}
                      placeholder="Adın ve soyadın"
                      aria-invalid={Boolean(form.errors.name)}
                      required
                    />
                    {form.errors.name && <em role="alert">{form.errors.name}</em>}
                  </label>

                  <label className={`cx-line-field ${form.errors.email ? "has-err" : ""}`}>
                    <span>DÖNÜŞ ADRESİ (E-POSTA) *</span>
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      value={form.fields.email}
                      onChange={(e) => form.setField("email", e.target.value)}
                      placeholder="ornek@alanadi.com"
                      aria-invalid={Boolean(form.errors.email)}
                      required
                    />
                    {form.errors.email && <em role="alert">{form.errors.email}</em>}
                  </label>

                  {stamp.contextType === "chips" && (
                    <div className="cx-line-field cx-line-field--chips">
                      <span>{stamp.contextLabel}</span>
                      <div className="cx-ctx-chips" role="group" aria-label={stamp.contextLabel}>
                        {stamp.contextOptions.map((opt) => {
                          const on = form.fields.context === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              className={`cx-ctx-chip ${on ? "is-on" : ""}`}
                              aria-pressed={on}
                              onClick={() => form.setField("context", on ? "" : opt)}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(stamp.contextType === "input" || stamp.contextType === "url") && (
                    <label className="cx-line-field">
                      <span>{stamp.contextLabel}</span>
                      <input
                        type={stamp.contextType === "url" ? "url" : "text"}
                        name="context"
                        value={form.fields.context}
                        onChange={(e) => form.setField("context", e.target.value)}
                        placeholder={stamp.contextPlaceholder}
                      />
                    </label>
                  )}

                  {/* Live handwritten signature preview */}
                  <div className="cx-signature" aria-hidden="true">
                    <span className="cx-signature__label">İMZA</span>
                    <span className="cx-signature__hand">
                      {form.fields.name.trim() || "İmzan burada görünür"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Postcard Footer: Error banner + Wax Seal Dispatch */}
            {/* Bot tuzağı ve (yapılandırılmışsa) Turnstile */}
            <input name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999 }} value={form.fields.company ?? ""} onChange={(e) => form.setField("company", e.target.value)} />
            <TurnstileWidget onVerify={(token) => form.setField("turnstile", token)} />
            <footer className="cx-card__footer">
              <div className="cx-card__status">
                {form.status === "error" && form.errorMsg ? (
                  <span className="cx-field-err" role="alert">{form.errorMsg}</span>
                ) : (
                  <span className="ed-eyebrow">
                    PAR AVION · DOĞRUDAN GELEN KUTUSUNA · SPAM FİLTRELİ
                  </span>
                )}
              </div>

              <WaxSealButton sealing={form.status === "sealing"} reduced={reduced} />
            </footer>
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  );
};

/** Direct email giant headline, vCard download, social directory, and dispatch notes. */
export const DirectChannels = ({ profile, copiedId, onCopy, onDownloadVCard, reduced }) => (
  <>
    {/* Giant Direct Email Strip */}
    <section className="cx-direct" aria-label="Doğrudan e-posta">
      <span className="cx-rule" />
      <div className="cx-direct__head">
        <span className="ed-eyebrow">03 — Doğrudan Hat</span>
        <span className="ed-eyebrow">Tıkla & kopyala · veya rehberine ekle</span>
      </div>

      <button
        type="button"
        className="cx-direct__email"
        onClick={() => onCopy(profile.email, "email")}
        title="E-posta adresini kopyala"
      >
        <span>{profile.email}</span>
        <em className={`cx-direct__badge ${copiedId === "email" ? "is-on" : ""}`}>
          {copiedId === "email" ? (
            <>
              <Check size={14} /> Kopyalandı
            </>
          ) : (
            <>
              <Copy size={14} /> Kopyala
            </>
          )}
        </em>
      </button>

      <div className="cx-direct__actions">
        <a href={`mailto:${profile.email}`} className="cx-pill is-primary">
          Mail Uygulamasında Aç <ArrowUpRight size={14} />
        </a>
        <button type="button" className="cx-pill" onClick={onDownloadVCard}>
          <Download size={14} /> Rehbere Ekle (.vcf)
        </button>
      </div>
    </section>

    {/* Social Directory + Working Notes */}
    <section className="cx-lower" aria-label="Sosyal kanallar ve çalışma notları">
      <div className="cx-socials">
        <span className="ed-eyebrow">04 — Diğer Kanallar</span>
        <ol className="cx-social-list">
          {profile.socials.map((s, i) => {
            const info = PLATFORM_LABELS[s.platform] || {
              name: s.label || s.platform || "Bağlantı",
              hint: "",
            };
            return (
              <motion.li
                key={s.url}
                initial={{ opacity: 0, y: reduced ? 0 : 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.7, ease: EASE_OUT, delay: reduced ? 0 : i * 0.05 }}
              >
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="cx-social-row">
                  <span className="cx-social-row__num">{String(i + 1).padStart(2, "0")}</span>
                  <strong className="cx-social-row__name">{info.name}</strong>
                  <span className="cx-social-row__hint">{s.handle || info.hint}</span>
                  <span className="cx-social-row__arrow" aria-hidden="true">↗</span>
                </a>
              </motion.li>
            );
          })}
        </ol>
      </div>

      <div className="cx-notes">
        <span className="ed-eyebrow">05 — İletişim Notları</span>
        <ol className="cx-notes__list">
          {DISPATCH_NOTES.map((item, i) => (
            <motion.li
              key={item.num}
              initial={{ opacity: 0, y: reduced ? 0 : 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.7, ease: EASE_OUT, delay: reduced ? 0 : i * 0.07 }}
            >
              <span className="cx-notes__num">{item.num}</span>
              <div>
                <h2>{item.title}</h2>
                <p>{item.body}</p>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  </>
);
