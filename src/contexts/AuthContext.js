import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithCustomToken,
  GoogleAuthProvider,
  GithubAuthProvider,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup
} from 'firebase/auth';
import { auth } from '../firebase';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  function signup(email, password) {
    return createUserWithEmailAndPassword(auth, email, password);
  }

  // remember = false: chỉ giữ đăng nhập trong phiên trình duyệt hiện tại
  async function login(email, password, remember = true) {
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    return signInWithEmailAndPassword(auth, email, password);
  }

  // Đăng nhập bằng Google / GitHub (popup)
  function loginWithProvider(name) {
    const provider = name === 'github' ? new GithubAuthProvider() : new GoogleAuthProvider();
    if (name !== 'github') {
      provider.setCustomParameters({ prompt: 'select_account' });
    }
    return signInWithPopup(auth, provider);
  }

  // Gửi mã OTP 6 số + Link đăng nhập 1 chạm tới Gmail (api/google-auth.js)
  async function sendGoogleLoginCode(email) {
    const res = await fetch('/api/google-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'send',
        email,
        origin: typeof window !== 'undefined' ? window.location.origin : ''
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || 'Không thể gửi mã đăng nhập');
      err.code = data.code || `http/${res.status}`;
      err.retryAfter = data.retryAfter;
      throw err;
    }
    return data;
  }

  // Xác thực mã OTP 6 số hoặc Magic Link từ Gmail rồi đăng nhập thẳng vào Firebase Auth
  async function verifyGoogleLogin({ email, code, token, remember = true }) {
    const res = await fetch('/api/google-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify', email, code, token }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.customToken) {
      const err = new Error(data.error || 'Xác thực thất bại');
      err.code = data.code || `http/${res.status}`;
      throw err;
    }
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    return signInWithCustomToken(auth, data.customToken);
  }

  function logout() {
    return signOut(auth);
  }

  async function callApi(user, path, body) {
    const idToken = await user.getIdToken();
    const res = await fetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body || {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || 'Yêu cầu thất bại');
      err.code = data.code || `http/${res.status}`;
      err.retryAfter = data.retryAfter;
      throw err;
    }
    return data;
  }

  // Gửi mã OTP 6 số qua Gmail SMTP (api/send-otp.js)
  function sendVerificationEmail(user) {
    return callApi(user, '/api/send-otp');
  }

  // Xác thực mã OTP (api/verify-otp.js), sau đó làm mới trạng thái emailVerified của user
  async function verifyOtp(user, code) {
    await callApi(user, '/api/verify-otp', { code });
    await user.reload();
    await user.getIdToken(true);
  }

  function resetPassword(email) {
    return sendPasswordResetEmail(auth, email);
  }

  // Cách đăng nhập của tài khoản hiện tại: 'password' | 'google' | 'github'
  function signInMethod(user = auth.currentUser) {
    const ids = (user?.providerData || []).map((p) => p.providerId);
    if (ids.includes('password')) return 'password';
    if (ids.includes('github.com')) return 'github';
    return 'google';
  }

  // Xác thực lại (bắt buộc trước thao tác nhạy cảm như xóa tài khoản)
  async function reauthenticate(password) {
    const user = auth.currentUser;
    if (!user) throw new Error('Chưa đăng nhập');
    const method = signInMethod(user);
    if (method === 'password') {
      const credential = EmailAuthProvider.credential(user.email, password || '');
      await reauthenticateWithCredential(user, credential);
    } else {
      const provider = method === 'github' ? new GithubAuthProvider() : new GoogleAuthProvider();
      await reauthenticateWithPopup(user, provider);
    }
    await user.getIdToken(true);
  }

  // Xóa vĩnh viễn tài khoản + dữ liệu (api/delete-account.js), rồi đăng xuất
  async function deleteAccount(confirmText) {
    const user = auth.currentUser;
    if (!user) throw new Error('Chưa đăng nhập');
    const result = await callApi(user, '/api/delete-account', { confirm: confirmText });
    await signOut(auth).catch(() => {});
    return result;
  }

  // Mã mời (api/invite.js)
  async function getInviteInfo() {
    const user = auth.currentUser;
    if (!user) throw new Error('Chưa đăng nhập');
    const data = await callApi(user, '/api/invite', { action: 'get' });
    if (!data.code) {
      const err = new Error('API mã mời không phản hồi');
      err.code = 'http/404';
      throw err;
    }
    return data;
  }

  // API quản trị (api/admin.js) — định danh hàm ổn định để dùng trong useEffect
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const adminCall = useCallback(async (body) => {
    const user = auth.currentUser;
    if (!user) throw new Error('Chưa đăng nhập');
    return callApi(user, '/api/admin', body);
  }, []);

  // Kích hoạt Premium bằng code lưu trong database (api/premium-code.js)
  async function redeemPremiumCode(code) {
    const user = auth.currentUser;
    if (!user) throw new Error('Chưa đăng nhập');
    return callApi(user, '/api/premium-code', { code });
  }

  // Bắt đầu đăng nhập / đăng ký bằng Discord OAuth2 (không cần đăng nhập trước)
  async function startDiscordLogin() {
    const res = await fetch('/api/discord-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'login-start',
        origin: typeof window !== 'undefined' ? window.location.origin : ''
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) {
      const err = new Error(data.error || 'Không thể kết nối Discord');
      err.code = data.code || `http/${res.status}`;
      throw err;
    }
    return data;
  }

  // Hoàn tất đăng nhập bằng Discord OAuth2 (đổi code lấy customToken & đăng nhập Firebase Auth)
  async function completeDiscordLogin(code, state, remember = true) {
    const res = await fetch('/api/discord-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login-exchange', code, state }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.customToken) {
      const err = new Error(data.error || 'Đăng nhập bằng Discord thất bại');
      err.code = data.code || `http/${res.status}`;
      throw err;
    }
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    const cred = await signInWithCustomToken(auth, data.customToken);
    return { user: cred.user, discord: data.discord, isNewProfile: data.isNewProfile, username: data.username };
  }

  // Liên kết Discord chính chủ qua OAuth2 để đồng bộ avatar & khung trang trí (api/discord-auth.js)
  async function startDiscordLink() {
    const user = auth.currentUser;
    if (!user) throw new Error('Chưa đăng nhập');
    return callApi(user, '/api/discord-auth', {
      action: 'start',
      origin: typeof window !== 'undefined' ? window.location.origin : ''
    });
  }

  async function completeDiscordLink(code, state) {
    const user = auth.currentUser;
    if (!user) throw new Error('Chưa đăng nhập');
    return callApi(user, '/api/discord-auth', { action: 'exchange', code, state });
  }

  async function unlinkDiscord() {
    const user = auth.currentUser;
    if (!user) throw new Error('Chưa đăng nhập');
    return callApi(user, '/api/discord-auth', { action: 'unlink' });
  }

  async function claimInviteReward(milestoneId, choice) {
    const user = auth.currentUser;
    if (!user) throw new Error('Chưa đăng nhập');
    return callApi(user, '/api/invite', { action: 'claim', milestoneId, choice });
  }

  async function redeemInviteCode(code) {
    const user = auth.currentUser;
    if (!user) throw new Error('Chưa đăng nhập');
    return callApi(user, '/api/invite', { action: 'redeem', code });
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const value = {
    currentUser,
    signup,
    login,
    loginWithProvider,
    sendGoogleLoginCode,
    verifyGoogleLogin,
    logout,
    sendVerificationEmail,
    verifyOtp,
    resetPassword,
    signInMethod,
    reauthenticate,
    deleteAccount,
    getInviteInfo,
    redeemInviteCode,
    claimInviteReward,
    redeemPremiumCode,
    startDiscordLogin,
    completeDiscordLogin,
    startDiscordLink,
    completeDiscordLink,
    unlinkDiscord,
    adminCall
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

