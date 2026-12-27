import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { axiosClient } from "@core";
import { useAuthGuard } from "@core/auth/useAuthGuard.js";
import { adminPath } from "../../../core/routing/adminPaths.js";
import { getCurrentUser, login, loginWithPasskey, startDemo, supportsPasskey, verifyTwoFactor } from "../services/authService";
import "../styles/login.css";

const AdminLoginPage = () => {
  const navigate = useNavigate();
  const { refreshUser } = useAuthGuard();
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [challenge, setChallenge] = useState(null); // ikinci adımı bekleyen giriş
  const [notice, setNotice] = useState("");
  const [demoOpen, setDemoOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const user = getCurrentUser();
    if (user?._id && user?.role) navigate(adminPath("dashboard"), { replace: true });
  }, [navigate]);
  useEffect(() => {
    axiosClient.get("/site/flags").then(({ data }) => setDemoOpen(Boolean(data.demoAdminEnabled))).catch(() => {});
  }, []);

  const enter = () => {
    refreshUser();
    window.location.href = adminPath("dashboard");
  };

  const attempt = async (action) => {
    setLoading(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      // Passkey penceresi kapatıldıysa sakin bir metin göster
      setError(failure.name === "NotAllowedError" ? "Passkey doğrulaması tamamlanmadı." : failure.message);
      if (failure.code === "PRE_TOKEN_EXPIRED") backToPassword();
    } finally {
      setLoading(false);
    }
  };

  const backToPassword = () => {
    setChallenge(null);
    setCode("");
    setUseRecovery(false);
  };

  const submitPassword = (event) => {
    event.preventDefault();
    if (!identity || !password) return setError("Kullanıcı adınızı ve şifrenizi girin.");
    return attempt(async () => {
      const result = await login(identity, password);
      if (!result?.twoFactorRequired) return enter();
      setPassword("");
      return setChallenge(result);
    });
  };

  const submitCode = (event) => {
    event.preventDefault();
    return attempt(async () => {
      const result = await verifyTwoFactor(challenge.preToken, code.trim());
      if (result?.method !== "recovery") return enter();
      return setNotice(
        [`Yedek kodla giriş yaptınız; bu kod artık geçersiz. Kalan yedek kod: ${result.recoveryCodesLeft}.`, result.twoFactorNeedsReset && "Sunucu kayıtlı 2FA anahtarını okuyamıyor: Güvenlik sayfasından 2FA'yı kapatıp yeniden kurun."].filter(Boolean).join(" "),
      );
    });
  };

  return (
    <div className="login-page">
      <div className="login-visual">
        <img src="/logo/logo-portfolio-dark-256.webp" alt="" width="128" height="128" className="login-visual__logo" />
        <p className="login-visual__tagline">Portfolyonuzdaki içerik, proje ve yorumları tek yerden yönetin.</p>
      </div>

      <main className="login-form">
        <div className="login-form__inner">
          <div className="login-form__header">
            <h1 className="login-form__title">Hoş geldiniz</h1>
            <p className="login-form__subtitle">
              {notice ? "Giriş başarılı." : !challenge ? "Yönetim paneline giriş yapın." : useRecovery ? "Kayıtlı yedek kodlarınızdan birini girin." : "Authenticator uygulamanızdaki 6 haneli kodu girin."}
            </p>
          </div>

          {error && <div className="login-form__error" role="alert">{error}</div>}

          {notice ? (
            <div className="login-form__fields">
              <p role="status">{notice}</p>
              <button type="button" className="login-form__submit" onClick={enter} autoFocus>Panele geç</button>
            </div>
          ) : challenge ? (
            <form onSubmit={submitCode} className="login-form__fields">
              {challenge.passkeyAvailable && supportsPasskey() && (
                <button type="button" className="login-form__submit" disabled={loading} onClick={() => attempt(async () => { await loginWithPasskey(challenge.preToken, challenge.webauthn); enter(); })}>Passkey ile devam et</button>
              )}
              {challenge.codeAvailable !== false && (
                <>
                  <div className="login-form__group">
                    <label htmlFor="totp-code">{useRecovery ? "Yedek kod" : "Doğrulama kodu"}</label>
                    <input
                      key={String(useRecovery)}
                      type="text"
                      id="totp-code"
                      value={code}
                      onChange={(event) => setCode(event.target.value)}
                      placeholder={useRecovery ? "xxxxx-xxxxx" : "123456"}
                      inputMode={useRecovery ? "text" : "numeric"}
                      autoComplete={useRecovery ? "off" : "one-time-code"}
                      autoCapitalize="none"
                      spellCheck={false}
                      autoFocus
                      required
                    />
                  </div>
                  <button type="submit" className="login-form__submit" disabled={loading || !code.trim()}>{loading ? "Doğrulanıyor…" : "Doğrula ve giriş yap"}</button>
                  <button type="button" className="login-form__back" onClick={() => { setUseRecovery(!useRecovery); setCode(""); setError(""); }}>
                    {useRecovery ? "Authenticator kodu kullan" : "Telefonuma erişemiyorum, yedek kod kullan"}
                  </button>
                </>
              )}
              <button type="button" className="login-form__back" onClick={backToPassword}>← Geri dön</button>
            </form>
          ) : (
            <form onSubmit={submitPassword} noValidate className="login-form__fields">
              <div className="login-form__group">
                <label htmlFor="identity">Kullanıcı adı veya e-posta</label>
                <input type="text" id="identity" value={identity} onChange={(event) => setIdentity(event.target.value)} placeholder="ornek@eposta.com" required autoComplete="username" autoCapitalize="none" />
              </div>
              <div className="login-form__group">
                <label htmlFor="password">Şifre</label>
                <input type="password" id="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" />
              </div>
              <button type="submit" className="login-form__submit" disabled={loading}>{loading ? "Giriş yapılıyor…" : "Giriş yap"}</button>
              {demoOpen && <button type="button" className="login-form__back" disabled={loading} onClick={() => attempt(async () => { await startDemo(); enter(); })}>Demo paneli gez (salt okunur)</button>}
            </form>
          )}

          <Link to="/" className="login-form__back">← Siteye dön</Link>
        </div>
      </main>
    </div>
  );
};

export default AdminLoginPage;
