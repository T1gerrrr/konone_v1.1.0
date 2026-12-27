import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { addDoc, collection, doc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { notifySuccess } from '../notify/notify';
import './ClaimUsernameBar.css';

const HIDDEN_PATHS = new Set([
  '/login',
  '/register',
  '/verify-email',
  '/edit-profile',
  '/admin'
]);

const RESERVED_USERNAMES = new Set([
  'login',
  'register',
  'dashboard',
  'edit-profile',
  'edit-layout',
  'links',
  'admin',
  'premium',
  'invite',
  'community',
  'leaderboard',
  'verify-email',
  'profile-template',
  'template',
  'terms',
  'privacy',
  'copyright',
  'api'
]);

const USERNAME_RE = /^[a-z0-9_.-]{3,24}$/;

export default function ClaimUsernameBar() {
  const { currentUser } = useAuth();
  const { language } = useLanguage();
  const L = (vi, en) => (language === 'vi' ? vi : en);
  const location = useLocation();
  const navigate = useNavigate();

  const [needsUsername, setNeedsUsername] = useState(false);
  const [stubDocId, setStubDocId] = useState(null);
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const isHiddenRoute = HIDDEN_PATHS.has(location.pathname);

  useEffect(() => {
    setDismissed(false);
  }, [currentUser?.uid]);

  useEffect(() => {
    let cancelled = false;
    if (!currentUser || !currentUser.emailVerified || isHiddenRoute) {
      setNeedsUsername(false);
      return undefined;
    }

    (async () => {
      try {
        const q = query(collection(db, 'profiles'), where('userId', '==', currentUser.uid));
        const snap = await getDocs(q);
        if (cancelled) return;
        if (snap.empty) {
          setStubDocId(null);
          setNeedsUsername(true);
          return;
        }
        const first = snap.docs[0];
        const data = first.data() || {};
        const hasUsername = Boolean(String(data.username || '').trim());
        if (!hasUsername) {
          setStubDocId(first.id);
          setNeedsUsername(true);
        } else {
          setStubDocId(null);
          setNeedsUsername(false);
        }
      } catch {
        if (!cancelled) setNeedsUsername(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentUser, isHiddenRoute, location.pathname]);

  if (!needsUsername || dismissed || isHiddenRoute) return null;

  const handleChange = (e) => {
    const cleaned = e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 24);
    setUsername(cleaned);
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clean = username.trim().toLowerCase();
    if (!clean) {
      setError(L('Vui lòng nhập username của bạn.', 'Please enter your username.'));
      return;
    }
    if (!USERNAME_RE.test(clean)) {
      setError(L('Username dài 3–24 ký tự (a-z, 0-9, _, ., -).', '3–24 chars (a-z, 0-9, _, ., -).'));
      return;
    }
    if (RESERVED_USERNAMES.has(clean)) {
      setError(L('Username này không thể sử dụng.', 'This username is reserved.'));
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const dupQ = query(collection(db, 'profiles'), where('username', '==', clean));
      const dupSnap = await getDocs(dupQ);
      const taken = dupSnap.docs.some((d) => d.id !== stubDocId);
      if (taken) {
        setError(L('Username này đã có người dùng. Hãy chọn tên khác.', 'Username already taken. Try another.'));
        setSubmitting(false);
        return;
      }

      const now = new Date();
      const defaultDisplay = currentUser.displayName || clean;

      if (stubDocId) {
        await updateDoc(doc(db, 'profiles', stubDocId), {
          username: clean,
          displayName: defaultDisplay,
          updatedAt: now
        });
      } else {
        await addDoc(collection(db, 'profiles'), {
          userId: currentUser.uid,
          username: clean,
          displayName: defaultDisplay,
          bio: '',
          email: currentUser.email || '',
          avatar: currentUser.photoURL || '',
          avatarFrame: '',
          coverImage: '',
          backgroundImage: '',
          backgroundVideo: '',
          musicUrl: '',
          effect: 'none',
          layout: 'card',
          profileOpacity: 0,
          profileBlur: 0,
          textColor: '#ffffff',
          bgColor: '#000000',
          iconColor: '#ffffff',
          textFontFamily: 'Satoshi',
          socialLinks: {},
          customLinks: [],
          otherSettings: {
            monochromeIcons: true,
            animatedTitle: false,
            swapBoxColors: false,
            volumeControl: true,
            tilt3D: true,
            showLinks: true,
            showMusicPlayer: false
          },
          viewCount: 0,
          createdAt: now,
          updatedAt: now
        });
      }

      setNeedsUsername(false);
      notifySuccess(
        L(`Đã tạo hồ sơ @${clean}! Bắt đầu tùy chỉnh ngay nhé.`, `Profile @${clean} created! Let's customize it.`)
      );
      navigate('/edit-profile');
    } catch (err) {
      setError(L('Không thể tạo hồ sơ: ', 'Could not create profile: ') + (err?.message || ''));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="claim-username-dock" role="dialog" aria-label={L('Tạo username hồ sơ', 'Claim profile username')}>
      <form className="claim-username-bar" onSubmit={handleSubmit}>
        <div className="claim-username-lead">
          <span className="claim-username-dot" aria-hidden="true" />
          <span className="claim-username-label">
            {L('Chọn username để tạo hồ sơ', 'Claim your profile username')}
          </span>
        </div>

        <div className={`claim-username-input-wrap ${error ? 'has-error' : ''}`}>
          <span className="claim-username-prefix">konone.online/</span>
          <input
            type="text"
            value={username}
            onChange={handleChange}
            placeholder={L('ten-cua-ban', 'yourname')}
            autoComplete="off"
            spellCheck="false"
            disabled={submitting}
            aria-label="Username"
          />
        </div>

        <div className="claim-username-actions">
          <button type="submit" className="claim-username-submit" disabled={submitting || !username.trim()}>
            {submitting ? L('Đang tạo...', 'Creating...') : L('Tạo hồ sơ', 'Create')}
            {!submitting && (
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            )}
          </button>

          <button
            type="button"
            className="claim-username-close"
            onClick={() => setDismissed(true)}
            aria-label={L('Đóng tạm thời', 'Dismiss')}
            title={L('Để sau', 'Later')}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </form>

      {error && <div className="claim-username-error" role="alert">{error}</div>}
    </div>
  );
}
