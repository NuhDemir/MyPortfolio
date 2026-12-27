import { useEffect, useRef, useState } from "react";
import { setSudoPrompt } from "@core";
import { elevate } from "../../services/authService.js";
import Dialog from "./Dialog.jsx";

/** Hassas işlem öncesi yeniden doğrulama. axiosClient 403 SUDO_REQUIRED alınca açılır. */
const SudoDialog = () => {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(null);

  const settle = (ok) => {
    pending.current?.resolve(ok);
    pending.current = null;
    setOpen(false);
    setValue("");
    setError("");
  };

  useEffect(() => {
    setSudoPrompt(() => {
      if (!pending.current) {
        const deferred = {};
        deferred.promise = new Promise((resolve) => {
          deferred.resolve = resolve;
        });
        pending.current = deferred;
        setOpen(true);
      }
      return pending.current.promise;
    });
    return () => setSudoPrompt(null);
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      // 2FA açıksa sunucu kodu, kapalıysa şifreyi dikkate alır
      const code = value.trim();
      await elevate({ password: value, ...(code.length <= 40 && { code }) });
      settle(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} title="Kimliğinizi doğrulayın" onClose={() => settle(false)}>
      <form onSubmit={submit} className="ops-stack">
        <p>Bu işlem hassas. 2FA açıksa authenticator kodunuzu (ya da yedek kod), kapalıysa şifrenizi girin. Kısa bir süre tekrar sorulmaz.</p>
        <label className="ops-field">
          Authenticator kodu veya şifre
          <input type="password" value={value} onChange={(event) => setValue(event.target.value)} autoComplete="off" autoFocus required />
        </label>
        {error && <p className="ops-error" role="alert">{error}</p>}
        <div className="ops-row">
          <button type="submit" className="admin-btn admin-btn--primary" disabled={busy || !value}>{busy ? "Doğrulanıyor…" : "Doğrula"}</button>
          <button type="button" className="admin-btn" onClick={() => settle(false)}>Vazgeç</button>
        </div>
      </form>
    </Dialog>
  );
};

export default SudoDialog;
