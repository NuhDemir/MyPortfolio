import { useCallback, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { useTheme } from "@core";
import { useLenis } from "@shared/editorial/useLenis.js";
import { useEditorialBody } from "@shared/editorial/useEditorialBody.js";
import { EASE_OUT } from "@shared/editorial/motionTokens.js";
import EditorialNav from "@shared/editorial/EditorialNav.jsx";
import { SplitTitle } from "@features/blog/editorial/parts.jsx";
import { useCopy, useLocalClock } from "@features/about/editorial/useAboutPage.js";
import "@shared/editorial/editorial.css";
import {
  buildVCardFile,
  STAMP_BY_ID,
} from "@features/contact/editorial/stamps.js";
import {
  useContactProfile,
  usePostcardForm,
} from "@features/contact/editorial/useContactEditorial.js";
import {
  ContactAmbience,
  DirectChannels,
  PostcardDesk,
  StampTray,
} from "@features/contact/editorial/parts.jsx";
import "@features/contact/editorial/contact-editorial.css";

/**
 * ContactPage — "Posta Masası": an interactive airmail dispatch studio
 * aligned with the site's editorial universe:
 *   Masthead (live Ankara clock, availability pulse, timezone offset)
 *   → StampTray (4 perforated postage stamps tinting the whole page live)
 *   → PostcardDesk (ruled letter paper, mounted stamp + postmark, Caveat live signature, wax seal dispatch)
 *   → DirectChannels (giant copyable email, vCard download, live social directory, dispatch notes).
 */
const ContactPage = () => {
  useLenis();
  const [searchParams] = useSearchParams();
  const { theme, toggleTheme } = useTheme();
  const reduced = !!useReducedMotion();
  const profile = useContactProfile();
  const clock = useLocalClock(profile.timeZone);
  const [copiedId, copy] = useCopy(1800);

  const initialTopic = searchParams.get("konu") || "proje";
  const form = usePostcardForm(initialTopic);
  const { selectTopic } = form;
  const stamp = STAMP_BY_ID[form.topic] || STAMP_BY_ID.proje;

  useEffect(() => {
    const param = searchParams.get("konu");
    if (param && STAMP_BY_ID[param]) selectTopic(param);
  }, [searchParams, selectTopic]);

  useEffect(() => {
    document.title = "İletişim — Nuh Demir";
  }, []);

  useEditorialBody({
    accent: stamp.accent,
    deep: stamp.deep,
    soft: stamp.soft,
    dark: theme === "dark",
  });

  const downloadVCard = useCallback(() => {
    const vcf = buildVCardFile(profile);
    const blob = new Blob([vcf], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), {
      href: url,
      download: "nuh-demir.vcf",
    });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [profile]);

  const vars = {
    "--cx-accent": stamp.accent,
    "--cx-deep": stamp.deep,
    "--cx-soft": stamp.soft,
  };

  const diffLabel =
    clock && clock.diff === 0
      ? "seninle aynı saatte"
      : clock && clock.diff > 0
        ? `senden +${clock.diff} sa önde`
        : clock
          ? `senden ${clock.diff} sa geride`
          : "";

  return (
    <main className="cx" style={vars} id="contact">
      <ContactAmbience />
      <EditorialNav
        night={theme === "dark"}
        onToggleTheme={toggleTheme}
        reduced={reduced}
        variant="page"
      />

      {/* ── Masthead ─────────────────────────────────────────────────── */}
      <header className="cx-mast">
        <div className="cx-mast__top">
          <span className="ed-eyebrow">Nuh Demir — Posta Masası</span>
          <span className="cx-mast__pulse">
            <i
              className={`is-${profile.availability.status || "open"}`}
              aria-hidden="true"
            />
            {profile.availability.label}
          </span>
        </div>

        <motion.span
          className="cx-rule"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 1.2, ease: EASE_OUT }}
        />

        <div className="cx-mast__titlewrap">
          <SplitTitle text="İletişim" className="cx-mast__title" reduced={reduced} delay={0.1} />
          <motion.sup
            className="cx-mast__code"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.75, duration: 0.7, ease: EASE_OUT }}
          >
            (PAR AVION)
          </motion.sup>
        </div>

        <motion.span
          className="cx-rule"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 1.2, ease: EASE_OUT, delay: 0.16 }}
        />

        <motion.dl
          className="cx-mast__facts"
          initial="hide"
          animate="show"
          transition={{ staggerChildren: 0.07, delayChildren: 0.45 }}
        >
          {[
            ["Konum", profile.location],
            [
              "Yerel Saat",
              clock ? (
                <span className={`cx-clock ${clock.awake ? "" : "is-asleep"}`}>
                  {clock.time}
                  {diffLabel && <small>{diffLabel}</small>}
                </span>
              ) : (
                "UTC+3"
              ),
            ],
            ["Koordinat", profile.coordinates],
            ["Dönüş", profile.responseTime],
          ].map(([k, v]) => (
            <motion.div
              key={k}
              variants={{ hide: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
              transition={{ duration: 0.75, ease: EASE_OUT }}
            >
              <dt className="ed-eyebrow">{k}</dt>
              <dd>{v}</dd>
            </motion.div>
          ))}
        </motion.dl>

        <motion.p
          className="cx-mast__lede"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.85, duration: 0.9 }}
        >
          {profile.availability.note}
        </motion.p>
      </header>

      {/* ── 01 · Interactive Postage Stamp Tray ──────────────────────── */}
      <StampTray activeId={form.topic} onSelect={form.selectTopic} reduced={reduced} />

      {/* ── 02 · Physical Two-Sided Airmail Postcard Desk ────────────── */}
      <PostcardDesk form={form} stamp={stamp} profile={profile} reduced={reduced} />

      {/* ── 03–05 · Direct Email, Social Directory & Dispatch Notes ──── */}
      <DirectChannels
        profile={profile}
        copiedId={copiedId}
        onCopy={copy}
        onDownloadVCard={downloadVCard}
        reduced={reduced}
      />
    </main>
  );
};

export default ContactPage;
