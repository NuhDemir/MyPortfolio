import { useState } from "react";
import { submitContactForm } from "../services/contactService.js";

/** Basit <form> için gönderim durumu: { onSubmit, status, message }. */
export const useQuickContact = (source) => {
  const [state, setState] = useState({ status: "idle", message: "" });
  const onSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setState({ status: "sending", message: "" });
    try {
      await submitContactForm({ ...fields, name: fields.name || fields.email.split("@")[0], cfTurnstileResponse: fields["cf-turnstile-response"] }, source);
      form.reset();
      setState({ status: "sent", message: "Mesajınız ulaştı, teşekkürler." });
    } catch (error) {
      setState({ status: "error", message: error.message });
    }
  };
  return { ...state, onSubmit };
};
