import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { FEATURES } from '../constants/features';

const RESEND_COOLDOWN = 60;

// Ô nhập mật khẩu có nút con mắt hiện/ẩn
export function PasswordInput({ floatLabel, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-field">
      <input {...props} type={visible ? 'text' : 'password'} placeholder={floatLabel ? ' ' : props.placeholder} />
      {floatLabel && <label className="float-label" htmlFor={props.id}>{floatLabel}</label>}
      <button
        type="button"
        className="eye-btn"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        tabIndex={-1}
      >
        {visible ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
  </svg>
);

const GithubIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
    <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
  </svg>
);

const DiscordIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="#7289da" aria-hidden="true">
    <path d="M20.32 4.37A19.8 19.8 0 0 0 15.43 2.9a.07.07 0 0 0-.08.04c-.21.38-.45.87-.61 1.26a18.3 18.3 0 0 0-5.49 0 12.6 12.6 0 0 0-.62-1.26.08.08 0 0 0-.08-.04A19.74 19.74 0 0 0 3.68 4.37a.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.1 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1 0-.13l.37-.29a.07.07 0 0 1 .08-.01c3.93 1.8 8.18 1.8 12.07 0a.07.07 0 0 1 .08.01l.37.29a.08.08 0 0 1 0 .13c-.6.35-1.22.65-1.87.9a.08.08 0 0 0-.04.1c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.67-3.55-13.66a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.09-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.33-.96 2.42-2.16 2.42zm7.97 0c-1.18 0-2.16-1.09-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.33-.95 2.42-2.16 2.42z" />
  </svg>
);

// Đăng nhập bằng Google (hỗ trợ gửi mã OTP + Link qua Gmail, hoặc popup Google 1 chạm)
// GitHub đang tạm ẩn thông qua FEATURES.githubLogin
export function SocialButtons({
  onSuccess,
  onError,
  disabled,
  mode = 'login',
  prefillEmail = '',
  remember = true
}) {
  const { loginWithProvider, sendGoogleLoginCode, verifyGoogleLogin, startDiscordLogin, completeDiscordLogin } = useAuth();
  const { language } = useLanguage();
  const L = (vi, en) => (language === 'vi' ? vi : en);

  const [panelOpen, setPanelOpen] = useState(false);
  const [step, setStep] = useState('email'); // 'email' | 'code' | 'verifying-link'
  const [gmail, setGmail] = useState(prefillEmail || '');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [discordBusy, setDiscordBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [panelNotice, setPanelNotice] = useState(null); // { type: 'error' | 'success', text }
  const magicCheckedRef = useRef(false);
  const discordCheckedRef = useRef(false);

  const googleLabel = mode === 'register' ? L('Google', 'Google') : L('Google', 'Google');
  const discordLabel = mode === 'register' ? L('Discord', 'Discord') : L('Discord', 'Discord');

  // Đồng bộ email nếu người dùng đã nhập ở form chính rồi mới bấm nút Google
  useEffect(() => {
    if (!panelOpen && prefillEmail && !gmail) {
      setGmail(prefillEmail);
    }
  }, [prefillEmail, panelOpen, gmail]);

  // Đếm ngược gửi lại mã
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Tự động xử lý khi người dùng bấm vào Magic Link trong Gmail (?g_email=...&g_token=...)
  useEffect(() => {
    if (magicCheckedRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const linkEmail = params.get('g_email');
    const linkToken = params.get('g_token');
    if (!linkEmail || !linkToken) return;

    magicCheckedRef.current = true;
    // Xóa token khỏi thanh địa chỉ ngay để giữ URL sạch và an toàn
    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, document.title, cleanUrl);

    setPanelOpen(true);
    setGmail(linkEmail);
    setStep('verifying-link');
    setBusy(true);
    setPanelNotice(null);

    verifyGoogleLogin({ email: linkEmail, token: linkToken, remember })
      .then((cred) => {
        onSuccess(cred.user);
      })
      .catch((err) => {
        setStep('email');
        setPanelNotice({
          type: 'error',
          text: err.message || L('Liên kết đã hết hạn hoặc không hợp lệ. Hãy gửi mã mới.', 'This link expired or is invalid. Please request a new one.')
        });
      })
      .finally(() => {
        setBusy(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tự động xử lý callback khi Discord OAuth2 quay về /login?code=...&state=dclogin_...
  useEffect(() => {
    if (discordCheckedRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const dcCode = params.get('code');
    const dcState = params.get('state');
    const dcError = params.get('error');
    if (!dcState || !dcState.startsWith('dclogin_')) return;

    discordCheckedRef.current = true;
    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, document.title, cleanUrl);

    if (dcError) {
      onError(L('Bạn đã hủy đăng nhập bằng Discord.', 'Discord sign-in was cancelled.'));
      return;
    }
    if (!dcCode) return;

    setDiscordBusy(true);
    completeDiscordLogin(dcCode, dcState, remember)
      .then((res) => {
        onSuccess(res.user);
      })
      .catch((err) => {
        onError(err.message || L('Đăng nhập bằng Discord thất bại.', 'Discord sign-in failed.'));
      })
      .finally(() => {
        setDiscordBusy(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleDiscordLogin() {
    setDiscordBusy(true);
    try {
      const res = await startDiscordLogin();
      if (res && res.url) {
        window.location.href = res.url;
      } else {
        throw new Error(L('Không nhận được đường dẫn xác thực Discord.', 'Did not receive Discord auth URL.'));
      }
    } catch (err) {
      onError(err.message || L('Không thể kết nối Discord.', 'Could not connect to Discord.'));
      setDiscordBusy(false);
    }
  }

  async function handlePopup(name) {
    setBusy(true);
    setPanelNotice(null);
    try {
      const result = await loginWithProvider(name);
      onSuccess(result.user);
    } catch (err) {
      if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') return;
      const msg =
        err.code === 'auth/account-exists-with-different-credential'
          ? L('Email này đã đăng ký bằng phương thức khác. Hãy đăng nhập bằng phương thức đó.', 'This email is already registered with another sign-in method.')
          : L('Đăng nhập thất bại: ', 'Login failed: ') + err.message;
      if (panelOpen) setPanelNotice({ type: 'error', text: msg });
      else onError(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleSendCode(e) {
    if (e) e.preventDefault();
    const targetEmail = gmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      setPanelNotice({
        type: 'error',
        text: L('Vui lòng nhập địa chỉ Gmail / email hợp lệ.', 'Please enter a valid Gmail / email address.')
      });
      return;
    }
    setBusy(true);
    setPanelNotice(null);
    try {
      const res = await sendGoogleLoginCode(targetEmail);
      setStep('code');
      setCode('');
      setCooldown(res.cooldown || RESEND_COOLDOWN);
      setPanelNotice({
        type: 'success',
        text: L(
          `Đã gửi mã 6 số & link đăng nhập đến ${targetEmail}. Kiểm tra hộp thư (kể cả Spam).`,
          `Sent a 6-digit code & sign-in link to ${targetEmail}. Check your inbox (and Spam).`
        )
      });
    } catch (err) {
      if (err.code === 'google-auth/cooldown') {
        setStep('code');
        setCooldown(err.retryAfter || RESEND_COOLDOWN);
        setPanelNotice({
          type: 'success',
          text: L('Mã & link đã được gửi gần đây. Hãy kiểm tra Gmail của bạn.', 'A code & link was recently sent. Please check your Gmail.')
        });
      } else {
        setPanelNotice({
          type: 'error',
          text: err.message || L('Không thể gửi mã. Vui lòng thử lại.', 'Could not send code. Please try again.')
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyCode(e) {
    if (e) e.preventDefault();
    if (code.length !== 6) {
      setPanelNotice({
        type: 'error',
        text: L('Vui lòng nhập đủ 6 chữ số.', 'Please enter all 6 digits.')
      });
      return;
    }
    setBusy(true);
    setPanelNotice(null);
    try {
      const cred = await verifyGoogleLogin({ email: gmail.trim(), code, remember });
      onSuccess(cred.user);
    } catch (err) {
      setPanelNotice({
        type: 'error',
        text: err.message || L('Mã không đúng hoặc đã hết hạn.', 'Invalid or expired code.')
      });
      if (err.code !== 'google-auth/wrong-code') setCode('');
    } finally {
      setBusy(false);
    }
  }

  function toggleGooglePanel() {
    if (!panelOpen && prefillEmail && !gmail) {
      setGmail(prefillEmail);
    }
    setPanelNotice(null);
    setPanelOpen((v) => !v);
  }

  return (
    <div className="social-auth-wrap">
      <div className="social-grid">
        <button
          type="button"
          className={`social-rect-btn ${panelOpen ? 'is-open' : ''}`}
          title="Google"
          aria-label={mode === 'register' ? L('Đăng ký với Google', 'Sign Up With Google') : L('Đăng nhập với Google', 'Login With Google')}
          aria-expanded={panelOpen}
          disabled={disabled || busy || discordBusy}
          onClick={toggleGooglePanel}
        >
          <GoogleIcon />
          <span>{googleLabel}</span>
          <svg
            className="social-chevron"
            viewBox="0 0 24 24"
            width="13"
            height="13"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        <button
          type="button"
          className="social-rect-btn social-rect-discord"
          title="Discord"
          aria-label={mode === 'register' ? L('Đăng ký với Discord', 'Sign Up With Discord') : L('Đăng nhập với Discord', 'Login With Discord')}
          disabled={disabled || busy || discordBusy}
          onClick={handleDiscordLogin}
        >
          <DiscordIcon />
          <span>{discordBusy ? L('Đang kết nối...', 'Connecting...') : discordLabel}</span>
        </button>

        {FEATURES.githubLogin && (
          <button
            type="button"
            className="social-rect-btn"
            title="GitHub"
            aria-label={mode === 'register' ? 'Sign Up With GitHub' : 'Login With GitHub'}
            disabled={disabled || busy || discordBusy}
            onClick={() => handlePopup('github')}
          >
            <GithubIcon />
            <span>GitHub</span>
          </button>
        )}
      </div>

      {discordBusy && (
        <div className="google-auth-panel">
          <div className="google-auth-verifying">
            <span className="google-auth-spinner" />
            <span>{L('Đang xác thực tài khoản Discord...', 'Authenticating with Discord...')}</span>
          </div>
        </div>
      )}

      {panelOpen && (
        <div className="google-auth-panel">
          <div className="google-auth-head">
            <div className="google-auth-title">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="4" width="20" height="16" rx="2.5" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              <span>{L('Gửi mã & Link qua Gmail', 'Send Code & Link via Gmail')}</span>
            </div>
            <button
              type="button"
              className="google-auth-close"
              onClick={() => { setPanelOpen(false); setPanelNotice(null); }}
              aria-label={L('Đóng', 'Close')}
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {panelNotice && (
            <div className={`google-auth-notice is-${panelNotice.type}`} role={panelNotice.type === 'error' ? 'alert' : 'status'}>
              {panelNotice.text}
            </div>
          )}

          {step === 'verifying-link' ? (
            <div className="google-auth-verifying">
              <span className="google-auth-spinner" />
              <span>{L('Đang xác thực liên kết Gmail...', 'Verifying your Gmail link...')}</span>
            </div>
          ) : step === 'email' ? (
            <div className="google-auth-body">
              <p className="google-auth-hint">
                {L(
                  'Nhập địa chỉ Gmail để nhận mã 6 số và đường dẫn đăng nhập 1 chạm.',
                  'Enter your Gmail address to receive a 6-digit code and 1-click sign-in link.'
                )}
              </p>
              <div className="google-auth-row">
                <input
                  type="email"
                  value={gmail}
                  onChange={(e) => { setGmail(e.target.value); setPanelNotice(null); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSendCode(); } }}
                  placeholder="tenban@gmail.com"
                  aria-label="Gmail"
                  className="google-auth-input"
                  autoComplete="email"
                  disabled={busy}
                />
                <button
                  type="button"
                  className="google-auth-submit"
                  onClick={handleSendCode}
                  disabled={busy || !gmail.trim()}
                >
                  {busy ? L('Đang gửi...', 'Sending...') : L('Gửi mã & Link', 'Send')}
                </button>
              </div>

              <button
                type="button"
                className="google-popup-alt"
                onClick={() => handlePopup('google')}
                disabled={disabled || busy}
              >
                <GoogleIcon />
                <span>{L('Hoặc đăng nhập nhanh bằng cửa sổ Google', 'Or continue with Google popup')}</span>
              </button>
            </div>
          ) : (
            <div className="google-auth-body">
              <p className="google-auth-hint">
                {L(
                  'Bấm trực tiếp vào link trong Gmail hoặc nhập mã 6 số bên dưới:',
                  'Click the link in your Gmail or enter the 6-digit code below:'
                )}
              </p>
              <div className="google-auth-row">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setPanelNotice(null); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleVerifyCode(); } }}
                  placeholder="• • • • • •"
                  aria-label={L('Mã 6 số', '6-digit code')}
                  className="google-auth-input google-auth-otp"
                  disabled={busy}
                />
                <button
                  type="button"
                  className="google-auth-submit"
                  onClick={handleVerifyCode}
                  disabled={busy || code.length !== 6}
                >
                  {busy ? L('Đang kiểm tra...', 'Verifying...') : L('Đăng nhập', 'Verify')}
                </button>
              </div>

              <div className="google-auth-foot">
                <button
                  type="button"
                  className="google-auth-link"
                  onClick={handleSendCode}
                  disabled={busy || cooldown > 0}
                >
                  {cooldown > 0
                    ? L(`Gửi lại (${cooldown}s)`, `Resend (${cooldown}s)`)
                    : L('Gửi lại mã & link', 'Resend code & link')}
                </button>
                <button
                  type="button"
                  className="google-auth-link"
                  onClick={() => { setStep('email'); setCode(''); setPanelNotice(null); }}
                  disabled={busy}
                >
                  {L('Đổi email', 'Change email')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
