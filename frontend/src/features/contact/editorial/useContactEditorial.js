import { useCallback, useEffect, useState } from "react";
import { submitContactForm } from "../services/contactService.js";
import { fetchAboutContent } from "@features/about/services/aboutService.js";
import { DEFAULT_CONTACT, STAMP_BY_ID } from "./stamps.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const makeRefCode = () => {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const rand = Math.floor(100 + Math.random() * 900);
  return `ND-${dd}${mm}-${rand}`;
};

/**
 * useContactProfile — pulls live location, availability, timezone, and socials
 * from `/api/about` with clean local fallbacks if offline.
 */
export const useContactProfile = () => {
  const [profile, setProfile] = useState({
    ...DEFAULT_CONTACT,
    socials: [
      { platform: "github", url: "https://github.com/NuhDemir", handle: "@NuhDemir" },
      { platform: "linkedin", url: "https://www.linkedin.com/in/nuhdemir", handle: "in/nuhdemir" },
    ],
  });

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();

    fetchAboutContent(controller.signal)
      .then((doc) => {
        if (!alive || !doc) return;
        const p = doc.profile || {};
        const socials = Array.isArray(doc.socials)
          ? doc.socials
              .filter((s) => s?.url && /^https?:\/\//i.test(s.url))
              .map((s) => ({
                platform: String(s.platform || "").toLowerCase(),
                label: s.label || "",
                url: s.url,
                handle: s.handle || "",
              }))
          : [];

        setProfile((prev) => ({
          ...prev,
          fullName: p.fullName || prev.fullName,
          email: p.email || prev.email,
          location: p.location || prev.location,
          timeZone: p.timeZone || prev.timeZone,
          availability: {
            status: p.availability?.status || prev.availability.status,
            label: p.availability?.label || prev.availability.label,
            note: p.availability?.note || prev.availability.note,
          },
          socials: socials.length > 0 ? socials : prev.socials,
        }));
      })
      .catch(() => {
        /* keep clean defaults */
      });

    return () => {
      alive = false;
      controller.abort();
    };
  }, []);

  return profile;
};

/**
 * usePostcardForm — manages postcard state, stamp topic, contextual detail,
 * validation, dispatch, and receipt snapshot.
 */
export const usePostcardForm = (initialTopic = "proje") => {
  const validInitial = STAMP_BY_ID[initialTopic] ? initialTopic : "proje";
  const [topic, setTopic] = useState(validInitial);
  const [fields, setFields] = useState({
    name: "",
    email: "",
    context: "",
    message: "",
  });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | sealing | success | error
  const [errorMsg, setErrorMsg] = useState("");
  const [receipt, setReceipt] = useState(null);

  const selectTopic = useCallback((nextTopic) => {
    if (!STAMP_BY_ID[nextTopic]) return;
    setTopic(nextTopic);
    setFields((prev) => ({ ...prev, context: "" }));
  }, []);

  const setField = useCallback((name, value) => {
    setFields((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => (prev[name] ? { ...prev, [name]: "" } : prev));
    setErrorMsg("");
  }, []);

  const applyPrompt = useCallback((promptText) => {
    setFields((prev) => ({
      ...prev,
      message: prev.message.trim() ? `${prev.message.trim()}\n\n${promptText}` : `${promptText} `,
    }));
    setErrors((prev) => (prev.message ? { ...prev, message: "" } : prev));
  }, []);

  const validate = useCallback(() => {
    const next = {};
    if (fields.name.trim().length < 2) next.name = "Adını yazmalısın.";
    if (!EMAIL_RE.test(fields.email.trim())) next.email = "Geçerli bir e-posta adresi gir.";
    if (fields.message.trim().length < 10) next.message = "En az birkaç kelimelik bir not bırak.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }, [fields]);

  const submit = useCallback(
    async (e) => {
      if (e) e.preventDefault();
      if (status === "sealing") return;
      if (!validate()) return;

      const stamp = STAMP_BY_ID[topic] || STAMP_BY_ID.proje;
      setStatus("sealing");
      setErrorMsg("");

      const payload = {
        name: fields.name.trim(),
        email: fields.email.trim(),
        topic: stamp.title,
        _subject: `[${stamp.code}] ${stamp.title} — ${fields.name.trim()}`,
        ...(fields.context.trim() && { detail: fields.context.trim() }),
        message: fields.message.trim(),
        company: fields.company,
        cfTurnstileResponse: fields.turnstile,
      };

      try {
        // Keep a brief tactile pause so the wax-seal animation breathes cleanly
        await Promise.all([
          submitContactForm(payload),
          new Promise((resolve) => setTimeout(resolve, 680)),
        ]);

        setReceipt({
          refCode: makeRefCode(),
          sentAt: new Date().toISOString(),
          stamp,
          name: payload.name,
          email: payload.email,
          detail: payload.detail || "",
          message: payload.message,
        });
        setStatus("success");
      } catch (err) {
        setStatus("error");
        setErrorMsg(err?.message || "Gönderim sırasında bir sorun oluştu. Lütfen tekrar dene.");
      }
    },
    [status, validate, topic, fields],
  );

  const reset = useCallback(() => {
    setStatus("idle");
    setErrorMsg("");
    setErrors({});
    setReceipt(null);
    setFields({ name: "", email: "", context: "", message: "" });
  }, []);

  return {
    topic,
    selectTopic,
    fields,
    setField,
    applyPrompt,
    errors,
    status,
    errorMsg,
    receipt,
    submit,
    reset,
  };
};
