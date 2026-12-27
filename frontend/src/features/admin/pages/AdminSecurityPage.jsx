import { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck, ShieldOff, KeyRound, Monitor, Globe, LogOut,
  Copy, Check, RefreshCw, AlertTriangle, Loader2,
} from "lucide-react";
import {
  fetchSessions, revokeSession, logoutAllDevices,
  setupTwoFactor, enableTwoFactor, disableTwoFactor,
  fetchSecurityStatus, regenerateRecoveryCodes, changePassword,
  listPasskeys, registerPasskey, removePasskey, supportsPasskey,
} from "../services/authService";
import { clearStoredUser } from "@core/auth/authStorage.js";
import { adminPath } from "@core/routing/adminPaths.js";
import "../styles/security.css";

const formatDate = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleString("tr-TR", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  });
};

const shortenUserAgent = (ua) => {
  if (!ua) return "Bilinmeyen cihaz";
  const browser = ua.match(/(Chrome|Firefox|Safari|Edg)\/[\d.]+/)?.[0]?.split("/")[0];
  const os = ua.includes("Windows") ? "Windows"
    : ua.includes("Mac") ? "macOS"
    : ua.includes("Android") ? "Android"
    : ua.includes("iPhone") || ua.includes("iPad") ? "iOS"
    : ua.includes("Linux") ? "Linux" : "";
  return [browser, os].filter(Boolean).join(" · ") || ua.slice(0, 40);
};

const CopyButton = ({ value }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="sec-copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch { /* panoya erişim yok */ }
      }}
      aria-label="Kopyala"
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
    </button>
  );
};

const AdminSecurityPage = () => {
  const [status, setStatus] = useState(null); // sunucudaki gerçek durum
  const [passkeys, setPasskeys] = useState([]);
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", repeat: "" });
  const twoFactorEnabled = Boolean(status?.twoFactorEnabled);
  const [setupData, setSetupData] = useState(null); // { secret, otpauthUrl }
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const [totpCode, setTotpCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadSessions = useCallback(async () => {
    try {
      const [sessionList, security, keys] = await Promise.all([fetchSessions(), fetchSecurityStatus(), listPasskeys()]);
      setSessions(sessionList);
      setStatus(security);
      setPasskeys(keys);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleStartSetup = async () => {
    setError(""); setNotice(""); setRecoveryCodes(null);
    setLoading(true);
    try {
      setSetupData(await setupTwoFactor());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEnable = async () => {
    setError(""); setNotice("");
    setLoading(true);
    try {
      const result = await enableTwoFactor(totpCode.trim());
      setSetupData(null);
      setTotpCode("");
      setRecoveryCodes(result.recoveryCodes ?? []);
      await loadSessions();
      setNotice("2FA etkinleştirildi. Yedek kodları güvenli bir yere kaydedin.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async () => {
    setError(""); setNotice("");
    setLoading(true);
    try {
      await disableTwoFactor(disableCode.trim());
      setRecoveryCodes(null);
      setDisableCode("");
      await loadSessions();
      setNotice("2FA kapatıldı.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const act = async (action, message) => {
    setError(""); setNotice("");
    setLoading(true);
    try {
      await action();
      if (message) setNotice(message);
    } catch (err) {
      setError(err.name === "NotAllowedError" ? "Passkey işlemi tamamlanmadı." : err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = () => act(async () => {
    const result = await regenerateRecoveryCodes(disableCode.trim());
    setDisableCode("");
    setRecoveryCodes(result.recoveryCodes ?? []);
    await loadSessions();
  }, "Yeni yedek kodlar hazır; eskileri artık geçersiz.");

  const handlePassword = (event) => {
    event.preventDefault();
    if (passwords.newPassword !== passwords.repeat) return setError("Yeni şifreler aynı değil.");
    return act(async () => {
      await changePassword({ currentPassword: passwords.currentPassword, newPassword: passwords.newPassword });
      clearStoredUser();
      window.alert("Şifre değiştirildi. Tüm oturumlar kapatıldı; yeni şifrenizle giriş yapın.");
      window.location.href = adminPath("login");
    });
  };

  const handleRevoke = async (jti) => {
    setError(""); setNotice("");
    try {
      await revokeSession(jti);
      setNotice("Oturum kapatıldı.");
      await loadSessions();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLogoutAll = async () => {
    if (!window.confirm("Tüm cihazlardaki oturumlar kapatılacak (bu cihaz dahil). Devam edilsin mi?")) {
      return;
    }
    await logoutAllDevices();
  };

  return (
    <div className="sec-page">
      <header className="sec-page__header">
        <div>
          <h1>Güvenlik</h1>
          <p>Oturumlar, iki adımlı doğrulama ve hesap erişimi</p>
        </div>
        <button type="button" className="sec-btn sec-btn--ghost" onClick={loadSessions}>
          <RefreshCw size={14} />
          <span>Yenile</span>
        </button>
      </header>

      {error && (
        <div className="sec-alert sec-alert--error" role="alert">
          <AlertTriangle size={15} />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="sec-alert sec-alert--ok" role="status">
          <Check size={15} />
          <span>{notice}</span>
        </div>
      )}

      {/* ── 2FA ─────────────────────────────────────────────────────────── */}
      <section className="sec-card">
        <div className="sec-card__head">
          <KeyRound size={16} />
          <div>
            <h2>İki Adımlı Doğrulama (TOTP)</h2>
            <p>Google Authenticator, 1Password, Aegis vb. ile uyumlu</p>
          </div>
          {twoFactorEnabled && <span className="sec-badge sec-badge--on">Etkin</span>}
        </div>

        {status && !twoFactorEnabled && !setupData && (
          <div className="sec-card__body">
            <p className="sec-hint">
              Şifreniz ele geçirilse bile hesabınıza authenticator kodu olmadan
              giriş yapılamaz. Kurulum ~1 dakika sürer.
            </p>
            <button
              type="button"
              className="sec-btn sec-btn--primary"
              onClick={handleStartSetup}
              disabled={loading}
            >
              {loading ? <Loader2 size={14} className="sec-spin" /> : <ShieldCheck size={14} />}
              <span>2FA'yı Başlat</span>
            </button>
          </div>
        )}

        {setupData && (
          <div className="sec-card__body">
            {setupData.qrSvg && (
              <div className="sec-qr">
                <img src={setupData.qrSvg} alt="2FA QR kodu — authenticator ile tarayın" width="200" height="200" />
                <p className="sec-qr__hint">QR'ı authenticator uygulamanızla tarayın</p>
              </div>
            )}
            <ol className="sec-steps">
              <li>Telefonunuzdaki authenticator uygulamasında "Hesap ekle" → "Kurulum anahtarını gir" seçin.</li>
              <li>
                Aşağıdaki gizli anahtarı girin (veya otpauth bağlantısını kopyalayın):
                <div className="sec-secret">
                  <code>{setupData.secret}</code>
                  <CopyButton value={setupData.secret} />
                </div>
                <div className="sec-secret sec-secret--url">
                  <code>{setupData.otpauthUrl}</code>
                  <CopyButton value={setupData.otpauthUrl} />
                </div>
              </li>
              <li>Uygulamanın ürettiği 6 haneli kodu aşağıya girin.</li>
            </ol>

            <div className="sec-inline-form">
              <input
                type="text"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="123456"
                inputMode="numeric"
                maxLength={6}
                aria-label="Doğrulama kodu"
              />
              <button
                type="button"
                className="sec-btn sec-btn--primary"
                onClick={handleEnable}
                disabled={loading || totpCode.trim().length < 6}
              >
                <ShieldCheck size={14} />
                <span>Doğrula ve Etkinleştir</span>
              </button>
            </div>
          </div>
        )}

        {recoveryCodes && (
          <div className="sec-card__body">
            <button type="button" className="sec-btn sec-btn--ghost" onClick={() => navigator.clipboard.writeText(recoveryCodes.join("\n"))}><Copy size={14} /><span>Tümünü kopyala</span></button>
            <p className="sec-hint">
              <strong>Yedek kodlar — yalnızca bu kez gösterilir.</strong> Telefonunuza
              erişemezseniz bu kodlardan biriyle giriş yapabilirsiniz (her kod tek kullanımlık).
            </p>
            <ul className="sec-codes">
              {recoveryCodes.map((code) => (
                <li key={code}>
                  <code>{code}</code>
                  <CopyButton value={code} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {twoFactorEnabled && (
          <div className="sec-card__body">
            {status.twoFactorReadable === false && (
              <p className="sec-alert sec-alert--error" role="alert">Sunucu kayıtlı 2FA anahtarını çözemiyor; authenticator kodları kabul edilmez. Bir yedek kodla 2FA'yı kapatıp yeniden kurun.</p>
            )}
            <p className="sec-hint">
              Kalan yedek kod: <strong>{status.recoveryCodesLeft}</strong>. Kapatmak veya yedek kodları yenilemek için authenticator kodunu (ya da bir yedek kodu) girin.
            </p>
            <div className="sec-inline-form">
              <input
                type="text"
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                placeholder="Kod"
                maxLength={40}
                autoComplete="one-time-code"
                aria-label="Authenticator kodu veya yedek kod"
              />
              <button type="button" className="sec-btn sec-btn--ghost" onClick={handleRegenerate} disabled={loading || disableCode.trim().length < 6}>
                <RefreshCw size={14} />
                <span>Yedek kodları yenile</span>
              </button>
              <button
                type="button"
                className="sec-btn sec-btn--danger"
                onClick={handleDisable}
                disabled={loading || disableCode.trim().length < 6}
              >
                <ShieldOff size={14} />
                <span>2FA'yı Kapat</span>
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="sec-card">
        <div className="sec-card__head">
          <KeyRound size={16} />
          <div>
            <h2>Passkey</h2>
            <p>Parmak izi, yüz tanıma veya güvenlik anahtarıyla ikinci adımı tamamlayın</p>
          </div>
        </div>
        <div className="sec-card__body">
          {passkeys.length > 0 && (
            <ul className="sec-sessions">
              {passkeys.map((key) => (
                <li key={key.credentialId} className="sec-session">
                  <div className="sec-session__info">
                    <span className="sec-session__device">Passkey …{key.credentialId.slice(-6)}</span>
                    <span className="sec-session__meta">Eklendi {formatDate(key.createdAt)}</span>
                  </div>
                  <button type="button" className="sec-btn sec-btn--danger-ghost" onClick={() => window.confirm("Bu passkey silinsin mi?") && act(async () => { await removePasskey(key.credentialId); await loadSessions(); }, "Passkey silindi.")}>Sil</button>
                </li>
              ))}
            </ul>
          )}
          {supportsPasskey() ? (
            <button type="button" className="sec-btn sec-btn--primary" disabled={loading} onClick={() => act(async () => { await registerPasskey(); await loadSessions(); }, "Passkey eklendi.")}>Passkey ekle</button>
          ) : <p className="sec-hint">Bu tarayıcı passkey desteklemiyor.</p>}
        </div>
      </section>

      <section className="sec-card">
        <div className="sec-card__head">
          <KeyRound size={16} />
          <div>
            <h2>Şifre değiştir</h2>
            <p>Değişince tüm cihazlardaki oturumlar kapanır</p>
          </div>
        </div>
        <form className="sec-card__body" onSubmit={handlePassword}>
          <div className="sec-inline-form">
            <input type="password" aria-label="Mevcut şifre" placeholder="Mevcut şifre" autoComplete="current-password" required value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} />
            <input type="password" aria-label="Yeni şifre (en az 12 karakter)" placeholder="Yeni şifre (en az 12)" autoComplete="new-password" minLength={12} required value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} />
            <input type="password" aria-label="Yeni şifre tekrar" placeholder="Yeni şifre tekrar" autoComplete="new-password" minLength={12} required value={passwords.repeat} onChange={(e) => setPasswords({ ...passwords, repeat: e.target.value })} />
            <button className="sec-btn sec-btn--primary" disabled={loading}>Değiştir</button>
          </div>
        </form>
      </section>

      {/* ── Oturumlar ───────────────────────────────────────────────────── */}
      <section className="sec-card">
        <div className="sec-card__head">
          <Monitor size={16} />
          <div>
            <h2>Aktif Oturumlar</h2>
            <p>Şu anda açık olan cihazlar; tek tıkla kapatabilirsiniz</p>
          </div>
        </div>

        <div className="sec-card__body">
          {sessions.length === 0 ? (
            <p className="sec-hint">Oturum listesi boş görünüyor.</p>
          ) : (
            <ul className="sec-sessions">
              {sessions.map((session) => (
                <li
                  key={session.jti}
                  className={`sec-session ${session.current ? "sec-session--current" : ""}`}
                >
                  <div className="sec-session__info">
                    <span className="sec-session__device">
                      {shortenUserAgent(session.userAgent)}
                    </span>
                    <span className="sec-session__meta">
                      <Globe size={11} /> {session.ip ?? "—"} · Giriş {formatDate(session.createdAt)}
                    </span>
                  </div>
                  <div className="sec-session__actions">
                    {session.current && <span className="sec-badge">Bu cihaz</span>}
                    <button
                      type="button"
                      className="sec-btn sec-btn--danger-ghost"
                      onClick={() => handleRevoke(session.jti)}
                      disabled={session.current}
                      title={session.current ? "Bu oturumu kapatmak için 'Tüm Cihazlardan Çık'ı kullanın" : "Oturumu kapat"}
                    >
                      <LogOut size={13} />
                      <span>Kapat</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <button
            type="button"
            className="sec-btn sec-btn--danger"
            onClick={handleLogoutAll}
          >
            <LogOut size={14} />
            <span>Tüm Cihazlardan Çık</span>
          </button>
        </div>
      </section>
    </div>
  );
};

export default AdminSecurityPage;
