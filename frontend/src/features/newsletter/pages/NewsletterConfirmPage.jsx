import { useEffect, useRef, useState } from "react";
import { CheckCircle2, XCircle, MailCheck, MailX } from "lucide-react";
import axios from "axios";
import { Link } from "react-router-dom";
import "../newsletter.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  (window.location.hostname === "localhost"
    ? "http://localhost:5000/api"
    : "https://nuhdemirdev.onrender.com/api");

/**
 * Double opt-in onay/çıkış sayfası.
 * E-postadaki bağlantı buraya yönlendirir: /bulten-onay?token=... | /bulten-cikis?token=...
 */
const NewsletterConfirmPage = ({ mode = "confirm" }) => {
  const isConfirm = mode === "confirm";
  const [state, setState] = useState("loading"); // loading | ok | error
  const [message, setMessage] = useState("");
  const attempted = useRef(false);

  useEffect(() => {
    if (attempted.current) return;
    attempted.current = true;

    const token = new URLSearchParams(window.location.search).get("token");

    if (!token) {
      setState("error");
      setMessage("Bağlantıda onay token'ı bulunamadı.");
      return;
    }

    const endpoint = isConfirm ? "confirm" : "unsubscribe";

    axios
      .post(`${API_BASE_URL}/newsletter/${endpoint}`, { token })
      .then((response) => {
        setState("ok");
        setMessage(response.data?.message ?? "İşlem tamamlandı.");
      })
      .catch((error) => {
        setState("error");
        setMessage(
          error?.response?.data?.message ||
            "İşlem tamamlanamadı. Bağlantının süresi dolmuş olabilir."
        );
      });
  }, [isConfirm]);

  const Icon =
    state === "ok"
      ? isConfirm ? CheckCircle2 : MailX
      : state === "error"
        ? XCircle
        : isConfirm ? MailCheck : MailX;

  return (
    <div className="nl-confirm">
      <div className="nl-confirm__card">
        <span className={`nl-confirm__icon nl-confirm__icon--${state}`}>
          <Icon size={30} />
        </span>

        <h1 className="nl-confirm__title">
          {state === "loading" && (isConfirm ? "Abonelik onaylanıyor…" : "İşlem yapılıyor…")}
          {state === "ok" && (isConfirm ? "Abonelik onaylandı" : "Abonelikten ayrıldınız")}
          {state === "error" && "İşlem başarısız"}
        </h1>

        <p className="nl-confirm__message">{message || "…"}</p>

        <Link to="/" className="nl-confirm__home">← Siteye dön</Link>
      </div>
    </div>
  );
};

export default NewsletterConfirmPage;
