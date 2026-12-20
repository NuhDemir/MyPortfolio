import { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck, ShieldOff, KeyRound, Monitor, Globe, LogOut,
  Copy, Check, RefreshCw, AlertTriangle, Loader2,
} from "lucide-react";
import {
  fetchSessions, revokeSession, logoutAllDevices,
  setupTwoFactor, enableTwoFactor, disableTwoFactor,
} from "../services/authService";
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
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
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
      setSessions(await fetchSessions());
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
      setTwoFactorEnabled(true);
      setSetupData(null);
      setTotpCode("");
      setRecoveryCodes(result.recoveryCodes ?? []);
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
      setTwoFactorEnabled(false);
      setDisableCode("");
      setNotice("2FA kapatıldı.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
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

        {!twoFactorEnabled && !setupData && (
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
            <p className="sec-hint">
              2FA kapatmak için authenticator'daki güncel kodu girin.
            </p>
            <div className="sec-inline-form">
              <input
                type="text"
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                placeholder="123456"
                inputMode="numeric"
                maxLength={6}
                aria-label="Kapatma doğrulama kodu"
              />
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
