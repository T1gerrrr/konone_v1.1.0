import React, { useState, useEffect, useRef, useMemo } from 'react';
import gsap from 'gsap';
import { useParams, Link } from 'react-router-dom';
import { collection, query, where, getDocs, doc, updateDoc, increment } from 'firebase/firestore';
import { db } from '../firebase';
import {
  SnowEffect,
  RainEffect,
  StarsEffect,
  ParticlesEffect,
  LeavesEffect,
  AuroraEffect,
  FireworksEffect,
  MatrixEffect,
  ConfettiEffect,
  NebulaEffect
} from './Effects';
import { getYouTubeVideoId } from '../utils/youtube';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { notifySuccess } from '../notify/notify';
import LanyardCard from './LanyardCard';
import WakeSlider from './WakeSlider';
import SplashCursor from './SplashCursor';
import BlobCursor from './BlobCursor';
import CursorFx from './CursorFx';
import OnekoPet from './OnekoPet';
import { isDirectVideoUrl, isDirectMediaUrl, trackNameFromUrl } from '../utils/video';
import { NameEffectText, TypeText } from './ProfileTextFx';
import { dateKey } from '../utils/dateKey';
import { extractAccentFromImages } from '../utils/color';
import GamePresence from './GamePresence';
import WebAboutAdvanced from './WebAboutAdvanced';
import { PREMIUM_LAYOUTS, FREE_LINK_LIMIT, isPremiumActive } from '../constants/premium';
import { PLATFORM_BY_KEY } from '../constants/socialPlatforms';
import { resolveProfileBadges } from '../constants/badges';
import './PublicProfile.css';

// Tài khoản miễn phí: tắt các tính năng Premium (kể cả khi dữ liệu cũ còn lưu)
function applyFreePlan(p) {
  if (!p || isPremiumActive(p)) return p;
  let left = FREE_LINK_LIMIT;
  const socialLinks = {};
  Object.entries(p.socialLinks || {}).forEach(([k, v]) => {
    if (left > 0 && v && String(v).trim()) {
      socialLinks[k] = v;
      left -= 1;
    }
  });
  const customLinks = (Array.isArray(p.customLinks) ? p.customLinks : [])
    .filter((c) => c?.url)
    .slice(0, Math.max(0, left));
  return {
    ...p,
    layout: PREMIUM_LAYOUTS.includes(p.layout) ? 'card' : p.layout,
    effect: 'none',
    backgroundVideo: '',
    splashCursor: p.splashCursor ? { ...p.splashCursor, enabled: false } : p.splashCursor,
    blobCursor: p.blobCursor ? { ...p.blobCursor, enabled: false } : p.blobCursor,
    cursorFx: p.cursorFx ? { ...p.cursorFx, id: '' } : p.cursorFx,
    otherSettings: p.otherSettings ? { ...p.otherSettings, onekoEnabled: false } : p.otherSettings,
    socialLinks,
    customLinks
  };
}

function formatAudioTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

function hexToRgba(hex, alpha = 0.5) {
  if (!hex || typeof hex !== 'string') return `rgba(65, 65, 65, ${alpha})`;
  if (hex.startsWith('rgba') || hex.startsWith('rgb')) return hex;
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(65, 65, 65, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// applyCursor: trang xem mẫu toàn màn hình muốn dùng con trỏ của mẫu (xem trước thu nhỏ thì không)
export default function PublicProfile({ previewProfile = null, applyCursor = false }) {
  const isPreview = Boolean(previewProfile); // xem trước mẫu: dùng dữ liệu truyền vào, không có tác dụng phụ
  const { username } = useParams();
  const { language } = useLanguage();
  const { currentUser } = useAuth();
  const L = (vi, en) => (language === 'vi' ? vi : en);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false); // Start with false, will play after Enter
  const [volume, setVolume] = useState(50);
  const [showVolumeControl, setShowVolumeControl] = useState(false);
  const [showEnterOverlay, setShowEnterOverlay] = useState(!previewProfile);
  const [enterMounted, setEnterMounted] = useState(!previewProfile);
  const [audioTrackTitle, setAudioTrackTitle] = useState('');
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [syncedAccent, setSyncedAccent] = useState(null);
  const viewCountUpdated = useRef(false);
  const tiltRef = useRef(null);
  const outsideSocialsRef = useRef(null);
  const profileRootRef = useRef(null);
  const introPlayedRef = useRef(false);

  // Tự động trích xuất màu chủ đạo từ avatar hoặc banner để đồng bộ các icon/thanh điều khiển góc dưới
  const accentAvatar = profile?.avatar || '';
  const accentCover = profile?.coverImage || '';
  const accentBg = profile?.backgroundImage || '';
  useEffect(() => {
    let cancelled = false;
    const sources = [accentAvatar, accentCover, accentBg].filter(Boolean);
    if (!sources.length) {
      setSyncedAccent(null);
      return undefined;
    }
    extractAccentFromImages(sources).then((hex) => {
      if (!cancelled) setSyncedAccent(hex);
    });
    return () => {
      cancelled = true;
    };
  }, [accentAvatar, accentCover, accentBg]);

  // Hiệu ứng nghiêng 3D nhẹ theo con trỏ chuột (GSAP) cho thẻ Basic, cụm Icon ngoài thẻ, Khung nhạc & Hero WEB
  const tiltEnabled = !isPreview && profile?.otherSettings?.tilt3D !== false && profile?.layout !== 'lanyard';
  useEffect(() => {
    const targets = [tiltRef.current, outsideSocialsRef.current].filter(Boolean);
    if (!tiltEnabled || !targets.length || typeof window === 'undefined') return undefined;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (reduced || coarse) return undefined;

    const isWeb = profile?.layout === 'web';
    const maxDeg = isWeb ? 5.5 : 7.5; // Nghiêng nhẹ, mượt và sang
    const maxShift = isWeb ? 7 : 8;

    const movers = targets.map((el) => {
      gsap.set(el, { transformPerspective: 1000, transformOrigin: 'center center' });
      return {
        el,
        rotX: gsap.quickTo(el, 'rotationX', { duration: 0.45, ease: 'power3.out' }),
        rotY: gsap.quickTo(el, 'rotationY', { duration: 0.45, ease: 'power3.out' }),
        pxTo: gsap.quickTo(el, '--tilt-px', { duration: 0.45, ease: 'power3.out' }),
        pyTo: gsap.quickTo(el, '--tilt-py', { duration: 0.45, ease: 'power3.out' })
      };
    });

    const onMove = (e) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      movers.forEach((m) => {
        m.rotY(nx * maxDeg);
        m.rotX(-ny * maxDeg);
        m.pxTo(nx * maxShift);
        m.pyTo(ny * maxShift);
      });
    };

    const onReset = () => {
      movers.forEach((m) => {
        m.rotX(0);
        m.rotY(0);
        m.pxTo(0);
        m.pyTo(0);
      });
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onReset);
    window.addEventListener('blur', onReset);

    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onReset);
      window.removeEventListener('blur', onReset);
      targets.forEach((el) => {
        gsap.set(el, { clearProps: 'transform,transformPerspective,transformOrigin,--tilt-px,--tilt-py' });
      });
    };
  }, [tiltEnabled, profile?.layout, profile?.socialPosition, profile?.musicUrl]);

  // Gỡ lớp overlay Enter mượt sau khi hiệu ứng mờ dần kết thúc (440ms)
  useEffect(() => {
    if (showEnterOverlay || !enterMounted) return undefined;
    const t = setTimeout(() => setEnterMounted(false), 440);
    return () => clearTimeout(t);
  }, [showEnterOverlay, enterMounted]);

  // Hiệu ứng mở màn GSAP tuần tự (Avatar -> Tên + Tag -> Huy hiệu/Bio -> Icon mạng xã hội -> Nhạc/Góc dưới) khi bấm Enter
  useEffect(() => {
    if (isPreview || showEnterOverlay || loading || !profile || introPlayedRef.current) return undefined;
    const root = profileRootRef.current;
    if (!root) return undefined;
    introPlayedRef.current = true;

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    const q = (sel) => Array.from(root.querySelectorAll(sel));
    const card = q('.guns-basic-card, .web-hero-inner');
    const avatar = q('.guns-basic-avatar-wrap, .web-hero-avatar-box');
    const nameRow = q('.guns-basic-name-row, .web-hero-title-row');
    const meta = q('.guns-basic-badges-pill, .guns-basic-bio, .web-hero-tagline');
    const socials = q('.guns-basic-socials-row .social-icon, .guns-basic-socials .social-icon, .outside-card-socials .social-icon, .web-hero-socials .social-icon, .guns-outside-socials-row .social-icon');
    const extras = q('.gp-card, .guns-audio-player-card, .guns-audio-player-box, .profile-views-bottom-left, .music-controls, .web-scroll-down-cta');

    const allTargets = [...card, ...avatar, ...nameRow, ...meta, ...socials, ...extras];
    if (!allTargets.length) return undefined;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        onComplete: () => {
          gsap.set(allTargets, { clearProps: 'opacity,filter,transform' });
        }
      });

      if (card.length) {
        tl.fromTo(card, { opacity: 0, y: 24, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.52 }, 0.04);
      }
      if (avatar.length) {
        tl.fromTo(
          avatar,
          { opacity: 0, y: 22, scale: 0.7, filter: 'blur(12px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.62, ease: 'back.out(1.65)' },
          0.12
        );
      }
      if (nameRow.length) {
        tl.fromTo(
          nameRow,
          { opacity: 0, y: 18, filter: 'blur(10px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.52 },
          0.25
        );
      }
      if (meta.length) {
        tl.fromTo(
          meta,
          { opacity: 0, y: 14, filter: 'blur(6px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.44, stagger: 0.09 },
          0.36
        );
      }
      if (socials.length) {
        tl.fromTo(
          socials,
          { opacity: 0, y: 16, scale: 0.72 },
          { opacity: 1, y: 0, scale: 1, duration: 0.42, stagger: 0.055, ease: 'back.out(1.8)' },
          0.48
        );
      }
      if (extras.length) {
        tl.fromTo(
          extras,
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.46, stagger: 0.07 },
          0.56
        );
      }
    }, root);

    return () => ctx.revert();
  }, [isPreview, showEnterOverlay, loading, profile]);

  // Ẩn toàn bộ thanh cuộn khi đang ở trang hồ sơ public
  useEffect(() => {
    if (isPreview) return undefined;
    const root = document.documentElement;
    root.classList.add('pp-hide-scrollbar');
    document.body.classList.add('pp-hide-scrollbar');
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      root.classList.remove('pp-hide-scrollbar');
      document.body.classList.remove('pp-hide-scrollbar');
      window.removeEventListener('scroll', onScroll);
    };
  }, [isPreview]);

  // Get YouTube video ID (before early returns)
  // Nhạc: link YouTube, hoặc link tệp trực tiếp (mp3/mp4...) — tệp trực tiếp dùng mã giả "direct:<url>"
  const ytMusicId = profile?.musicUrl ? getYouTubeVideoId(profile.musicUrl) : null;
  const directMusicUrl = !ytMusicId && isDirectMediaUrl(profile?.musicUrl) ? profile.musicUrl.trim() : null;
  const youtubeVideoId = ytMusicId || (directMusicUrl ? `direct:${directMusicUrl}` : null);
  const isDirectMusic = Boolean(directMusicUrl);

  // Fetch YouTube track title & poll playback progress for the bottom Audio Player Box
  useEffect(() => {
    if (!youtubeVideoId) {
      setAudioTrackTitle('');
      setAudioCurrentTime(0);
      setAudioDuration(0);
      return undefined;
    }

    let cancelled = false;
    if (isDirectMusic) {
      setAudioTrackTitle(trackNameFromUrl(directMusicUrl));
    } else {
      fetch(`https://noembed.com/embed?url=https://www.youtube.com/watch?v=${youtubeVideoId}`)
        .then((res) => res.json())
        .then((data) => {
          if (!cancelled && data?.title) {
            setAudioTrackTitle(data.title);
          }
        })
        .catch(() => { });
    }

    const timer = setInterval(() => {
      const p = window.youtubePlayer;
      if (p && typeof p.getCurrentTime === 'function') {
        try {
          const cur = p.getCurrentTime() || 0;
          const dur = (typeof p.getDuration === 'function' ? p.getDuration() : 0) || 0;
          setAudioCurrentTime(cur);
          if (dur > 0) setAudioDuration(dur);
        } catch {
          // ignore
        }
      }
    }, 500);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [youtubeVideoId, isDirectMusic, directMusicUrl]);

  useEffect(() => {
    // Xem trước mẫu: dùng thẳng dữ liệu truyền vào (không truy vấn, không đếm lượt xem)
    if (previewProfile) {
      setProfile(applyFreePlan(previewProfile));
      setLoading(false);
      return;
    }
    // Reset view count flag khi username thay đổi
    viewCountUpdated.current = false;

    async function fetchProfile() {
      try {
        // Normalize username to lowercase for query
        const normalizedUsername = username.toLowerCase().trim();
        console.log('Fetching profile for username:', normalizedUsername);

        const profilesRef = collection(db, 'profiles');
        const q = query(profilesRef, where('username', '==', normalizedUsername));
        const querySnapshot = await getDocs(q);

        console.log('Query result:', querySnapshot.empty ? 'Empty' : `Found ${querySnapshot.size} profiles`);

        if (querySnapshot.empty) {
          setError({ code: 'not-found' });
        } else {
          const profileDoc = querySnapshot.docs[0];
          const profileData = profileDoc.data();
          console.log('Profile data found:', profileData);
          // Tăng view count chỉ 1 lần (không đếm khi hồ sơ đang ẩn)
          if (profileData.isHidden) {
            viewCountUpdated.current = true;
            setProfile(applyFreePlan(profileData));
          } else if (!viewCountUpdated.current) {
            viewCountUpdated.current = true;
            try {
              const profileRef = doc(db, 'profiles', profileDoc.id);
              try {
                // Tổng lượt xem + lượt xem theo ngày (cho biểu đồ ở Dashboard)
                await updateDoc(profileRef, {
                  viewCount: increment(1),
                  [`viewsByDay.${dateKey()}`]: increment(1)
                });
              } catch (dayErr) {
                // Rules cũ chỉ cho phép sửa viewCount -> vẫn đếm tổng
                await updateDoc(profileRef, { viewCount: increment(1) });
              }
              // Cập nhật view count trong profile data để hiển thị ngay
              const currentViewCount = profileData.viewCount || 0;
              setProfile(applyFreePlan({
                ...profileData,
                viewCount: currentViewCount + 1
              }));
            } catch (viewError) {
              console.error('Error updating view count:', viewError);
              // Nếu lỗi, vẫn hiển thị profile với view count cũ
              setProfile(applyFreePlan(profileData));
            }
          } else {
            // Nếu đã tăng rồi, chỉ set profile data
            setProfile(applyFreePlan(profileData));
          }
        }
      } catch (error) {
        console.error('Error fetching profile:', error);
        setError({ code: 'load', message: error.message });
      } finally {
        setLoading(false);
      }
    }

    if (username) {
      fetchProfile();
    } else {
      setError({ code: 'invalid' });
      setLoading(false);
    }
  }, [username, previewProfile]);

  // ===== Phát nhạc YouTube =====
  // Trình duyệt chỉ cho phát nhạc có tiếng sau khi người dùng tương tác, nên:
  //  1) Khi player sẵn sàng -> thử tự phát ngay (được thì phát luôn).
  //  2) Nếu bị chặn -> phát ở lần chạm/click/phím đầu tiên (gồm nút Enter), gọi
  //     playVideo() đồng bộ trong chính sự kiện đó để iOS/Android chấp nhận.
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const lastVolumeRef = useRef(50); // ghi nhớ mức âm lượng gần nhất > 0 để khôi phục khi bật lại
  const wantPlayRef = useRef(false); // người dùng đã yêu cầu phát
  const userPausedRef = useRef(false); // người dùng tự bấm tắt nhạc
  const playerHostRef = useRef(null);
  const [playerReady, setPlayerReady] = useState(false);

  // Video nền YouTube: giữ iframe ẩn cho tới khi YouTube báo "đang phát", để giao diện của YouTube
  // (nút Trước / Tạm dừng / Sau lúc đang tải) không bao giờ lộ ra khi tải lại trang.
  const bgFrameRef = useRef(null);
  const [bgPlaying, setBgPlaying] = useState(false);
  const bgVideoUrl = profile?.backgroundVideo || '';
  useEffect(() => {
    setBgPlaying(false);
    if (!bgVideoUrl || !getYouTubeVideoId(bgVideoUrl)) return undefined;
    const ORIGIN = 'https://www.youtube.com';
    const post = (msg) => {
      try {
        const w = bgFrameRef.current && bgFrameRef.current.contentWindow;
        if (w) w.postMessage(JSON.stringify(msg), ORIGIN);
      } catch (e) {
        // ignore
      }
    };
    const onMessage = (e) => {
      if (e.origin !== ORIGIN) return;
      if (!bgFrameRef.current || e.source !== bgFrameRef.current.contentWindow) return;
      let d = e.data;
      if (typeof d === 'string') {
        try {
          d = JSON.parse(d);
        } catch (err) {
          return;
        }
      }
      if (!d) return;
      const state = d.event === 'onStateChange' ? d.info : d.info && d.info.playerState;
      if (state === 1) setBgPlaying(true);
      else if (state === 0) {
        // Tự lặp (không dùng playlist vì nó làm YouTube hiện nút Trước/Sau)
        post({ event: 'command', func: 'seekTo', args: [0, true] });
        post({ event: 'command', func: 'playVideo', args: [] });
      }
    };
    window.addEventListener('message', onMessage);
    // Đăng ký nhận sự kiện từ player; gửi lặp lại tới khi nhận được trạng thái đầu tiên
    const ping = setInterval(() => post({ event: 'listening', id: 1, channel: 'widget' }), 400);
    // Phòng khi không nhận được tín hiệu: vẫn hiện video sau 8 giây
    const fallback = setTimeout(() => setBgPlaying(true), 8000);
    return () => {
      window.removeEventListener('message', onMessage);
      clearInterval(ping);
      clearTimeout(fallback);
    };
  }, [bgVideoUrl]);
  const overlayOpenRef = useRef(true);
  overlayOpenRef.current = showEnterOverlay;

  // Điện thoại / máy tính bảng: playVideo() qua API (postMessage) KHÔNG mang theo lần chạm
  // của người dùng vào iframe YouTube, nên iOS/Android chặn tiếng. Cách chắc chắn: cho chính
  // iframe YouTube phủ lên màn "Nhấn để vào" (gần như trong suốt) -> lần chạm rơi vào YouTube.
  const isTouch = useMemo(
    () =>
      typeof window !== 'undefined' &&
      ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window),
    []
  );
  const tapToPlay = isTouch && showEnterOverlay && Boolean(youtubeVideoId) && playerReady;

  // Chạm vào iframe làm cửa sổ mất focus -> nếu sau 1.5s nhạc vẫn chưa phát thì vẫn mở trang
  useEffect(() => {
    if (!tapToPlay) return undefined;
    let timer = null;
    const onBlur = () => {
      wantPlayRef.current = true;
      timer = setTimeout(() => {
        if (overlayOpenRef.current) setShowEnterOverlay(false);
      }, 1500);
    };
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('blur', onBlur);
      clearTimeout(timer);
    };
  }, [tapToPlay]);

  const startMusic = () => {
    wantPlayRef.current = true;
    const p = window.youtubePlayer;
    if (!p || typeof p.playVideo !== 'function') return; // onReady sẽ phát tiếp
    try {
      if (volumeRef.current > 0) p.unMute();
      p.setVolume(volumeRef.current);
      p.playVideo();
    } catch (e) {
      // ignore
    }
  };

  // Nhạc từ tệp trực tiếp: bọc <audio> thành đối tượng có cùng giao diện với YouTube player
  useEffect(() => {
    if (!isDirectMusic) return undefined;
    const audio = new Audio();
    audio.src = directMusicUrl;
    audio.loop = true;
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    audio.volume = Math.min(1, Math.max(0, volumeRef.current / 100));

    const player = {
      playVideo: () => { const pr = audio.play(); if (pr && pr.catch) pr.catch(() => { }); },
      pauseVideo: () => audio.pause(),
      setVolume: (v) => { audio.volume = Math.min(1, Math.max(0, v / 100)); },
      mute: () => { audio.muted = true; },
      unMute: () => { audio.muted = false; },
      isMuted: () => audio.muted,
      seekTo: (t) => { audio.currentTime = t; },
      getCurrentTime: () => audio.currentTime || 0,
      getDuration: () => (Number.isFinite(audio.duration) ? audio.duration : 0)
    };
    const onPlay = () => {
      setIsPlaying(true);
      if (overlayOpenRef.current) setShowEnterOverlay(false);
    };
    const onPause = () => setIsPlaying(false);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    window.youtubePlayer = player;
    setPlayerReady(true);
    if (!isPreview && !userPausedRef.current && wantPlayRef.current) player.playVideo();

    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.pause();
      audio.src = '';
      if (window.youtubePlayer === player) window.youtubePlayer = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directMusicUrl]);

  useEffect(() => {
    if (!youtubeVideoId || isDirectMusic || !playerHostRef.current) return undefined;

    // Div con do mình tạo để YouTube thay bằng iframe, tránh đụng DOM của React
    const mount = document.createElement('div');
    playerHostRef.current.appendChild(mount);

    if (!window.YT || !window.YT.Player) {
      if (!document.getElementById('yt-iframe-api')) {
        const tag = document.createElement('script');
        tag.id = 'yt-iframe-api';
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(tag);
      }
    }

    let player = null;
    let disposed = false;
    let checkYT = null;

    const initPlayer = () => {
      if (disposed || !window.YT || !window.YT.Player) return;
      clearInterval(checkYT);
      player = new window.YT.Player(mount, {
        width: '200',
        height: '200',
        videoId: youtubeVideoId,
        playerVars: {
          autoplay: isPreview ? 0 : 1,
          controls: 0,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          cc_load_policy: 0
        },
        events: {
          onReady: (event) => {
            if (disposed) return;
            window.youtubePlayer = event.target;
            // Không cho focus bằng phím Tab (Space/K sẽ tạm dừng và hiện giao diện YouTube)
            try {
              const frame = event.target.getIframe && event.target.getIframe();
              if (frame) {
                frame.setAttribute('tabindex', '-1');
                frame.setAttribute('aria-hidden', 'true');
              }
            } catch (e) {
              // ignore
            }
            setPlayerReady(true);
            event.target.setVolume(volumeRef.current);
            // Thử tự phát ngay khi vào trang (tắt ở chế độ xem trước Demo Profile)
            if (!isPreview && !userPausedRef.current) {
              try {
                event.target.playVideo();
              } catch (e) {
                // ignore
              }
            }
          },
          onStateChange: (event) => {
            const YTS = window.YT && window.YT.PlayerState;
            if (!YTS) return;
            if (event.data === YTS.PLAYING) {
              setIsPlaying(true);
              // Người dùng chạm trúng YouTube trên mobile -> nhạc đã phát, đóng màn chờ
              if (overlayOpenRef.current) setShowEnterOverlay(false);
              try {
                if (volumeRef.current > 0 && event.target.isMuted && event.target.isMuted()) event.target.unMute();
              } catch (e) {
                // ignore
              }
            } else if (event.data === YTS.ENDED) {
              // Tự lặp bằng lệnh (không dùng tham số playlist vì nó làm YouTube hiện nút Trước/Sau)
              if (!userPausedRef.current) {
                try {
                  event.target.seekTo(0, true);
                  event.target.playVideo();
                } catch (e) {
                  setIsPlaying(false);
                }
              } else setIsPlaying(false);
            } else if (event.data === YTS.PAUSED) setIsPlaying(false);
          }
        }
      });
    };

    if (window.YT && window.YT.Player) initPlayer();
    else checkYT = setInterval(initPlayer, 100);

    return () => {
      disposed = true;
      clearInterval(checkYT);
      try {
        if (player && player.destroy) player.destroy();
      } catch (e) {
        // ignore
      }
      if (window.youtubePlayer === player) window.youtubePlayer = null;
      mount.remove();
    };
  }, [youtubeVideoId, isDirectMusic, isPreview]);

  // Nếu tự phát bị chặn: phát ở lần tương tác đầu tiên (desktop + mobile)
  useEffect(() => {
    if (isPreview || !youtubeVideoId || isPlaying) return undefined;
    const onFirstGesture = (e) => {
      if (userPausedRef.current) return;
      // Không chặn / kích hoạt trùng khi người dùng bấm trực tiếp vào cụm nút âm lượng
      if (e.target && e.target.closest && e.target.closest('.music-controls')) return;
      startMusic();
    };
    const opts = { capture: true, passive: true };
    const events = ['pointerdown', 'touchend', 'click', 'keydown'];
    events.forEach((ev) => document.addEventListener(ev, onFirstGesture, opts));
    return () => events.forEach((ev) => document.removeEventListener(ev, onFirstGesture, opts));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtubeVideoId, isPlaying]);

  // Đổi âm lượng (không khởi tạo lại player)
  useEffect(() => {
    const p = window.youtubePlayer;
    if (!p || typeof p.setVolume !== 'function') return;
    try {
      p.setVolume(volume);
      if (volume === 0) p.mute();
      else p.unMute();
    } catch (e) {
      // ignore
    }
  }, [volume]);

  // Desktop: nhấn phím Enter/Space để vào trang (như bấm nút Click)
  useEffect(() => {
    if (!showEnterOverlay) return undefined;
    const onKey = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        userPausedRef.current = false;
        startMusic();
        setShowEnterOverlay(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showEnterOverlay]);

  const isSoundOn = isPlaying && volume > 0;

  function handleVolumeChange(val) {
    const next = Math.max(0, Math.min(100, Number(val) || 0));
    volumeRef.current = next;
    setVolume(next);
    if (next > 0) {
      lastVolumeRef.current = next;
      // Kéo thanh âm lượng lên khi nhạc đang tạm dừng -> tự phát luôn để đồng bộ trạng thái
      if (!isPlaying) {
        userPausedRef.current = false;
        startMusic();
      }
    }
  }

  function toggleMusic(e) {
    if (e) e.stopPropagation();
    const p = window.youtubePlayer;
    try {
      if (isSoundOn) {
        userPausedRef.current = true;
        wantPlayRef.current = false;
        if (p && typeof p.pauseVideo === 'function') p.pauseVideo();
        setIsPlaying(false);
      } else {
        // Nếu âm lượng đang ở 0% -> khôi phục lại mức gần nhất trước khi phát
        if (volumeRef.current <= 0) {
          const restored = lastVolumeRef.current > 0 ? lastVolumeRef.current : 50;
          volumeRef.current = restored;
          setVolume(restored);
        }
        userPausedRef.current = false;
        startMusic();
      }
    } catch (err) {
      console.error('Error toggling music:', err);
    }
  }

  // Tiêu đề tab trình duyệt: rút gọn "@DisplayName | KonOne" với hiệu ứng đánh máy + nhún nhảy
  const tabName = profile?.username || '';
  const tabDisplay = profile?.displayName || '';
  const tabHidden = Boolean(profile?.isHidden) && !(currentUser && currentUser.uid === profile?.userId);
  useEffect(() => {
    if (isPreview) return undefined;
    const original = document.title;
    if (!tabName || tabHidden) {
      document.title = 'KonOne';
      return () => {
        document.title = original;
      };
    }

    const handle = `@${(tabDisplay || tabName).trim()}`;
    const full = `${handle} | KonOne`;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      document.title = full;
      return () => {
        document.title = original;
      };
    }

    // Tạo hiệu ứng "nhún nhảy" trên từng ký tự chữ của handle (sóng chữ hoa/thường kết hợp nhịp)
    const bounceFrame = (step) => {
      const chars = [...handle];
      const letterIdx = [];
      chars.forEach((ch, idx) => {
        if (/[a-zA-ZÀ-ỹ]/.test(ch)) letterIdx.push(idx);
      });
      if (!letterIdx.length) return full;
      const activePos = letterIdx[step % letterIdx.length];
      const bounced = chars
        .map((ch, idx) => {
          if (idx === activePos) {
            return ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase();
          }
          return ch;
        })
        .join('');
      const sep = step % 2 === 0 ? '│' : '┃';
      return `${bounced} ${sep} KonOne`;
    };

    // Chu trình: Đánh máy -> Nhún nhảy -> Xóa ngược -> Lặp lại
    let phase = 'type'; // 'type' | 'bounce' | 'erase'
    let i = 1;
    let bounceStep = 0;
    const maxBounce = Math.max(8, Math.min(14, handle.length + 3));
    let pauseTicks = 0;

    document.title = `${full.slice(0, 1)}▎`;

    const timer = setInterval(() => {
      if (pauseTicks > 0) {
        pauseTicks -= 1;
        return;
      }

      if (phase === 'type') {
        i += 1;
        if (i >= full.length) {
          i = full.length;
          document.title = full;
          phase = 'bounce';
          bounceStep = 0;
          pauseTicks = 2;
        } else {
          document.title = `${full.slice(0, i)}▎`;
        }
      } else if (phase === 'bounce') {
        if (bounceStep >= maxBounce) {
          document.title = full;
          phase = 'erase';
          pauseTicks = 3;
        } else {
          document.title = bounceFrame(bounceStep);
          bounceStep += 1;
        }
      } else {
        i -= 1;
        if (i <= 1) {
          i = 1;
          document.title = `${full.slice(0, 1)}▎`;
          phase = 'type';
          pauseTicks = 2;
        } else {
          document.title = `${full.slice(0, i)}▎`;
        }
      }
    }, 170);

    return () => {
      clearInterval(timer);
      document.title = original;
    };
  }, [tabName, tabDisplay, tabHidden, isPreview]);

  // Apply custom cursor if available
  useEffect(() => {
    if (!profile || (isPreview && !applyCursor)) return;

    // Check if user has premium
    const isPremium = profile.isPremium && profile.premiumExpiresAt?.toDate ?
      profile.premiumExpiresAt.toDate() > new Date() :
      (profile.isPremium && profile.premiumExpiresAt ? new Date(profile.premiumExpiresAt) > new Date() : false);

    if (profile.cursorIcon && isPremium) {
      console.log('Applying custom cursor:', profile.cursorIcon);
      // Remove existing style if any
      const existingStyle = document.getElementById('custom-cursor-style');
      if (existingStyle) {
        existingStyle.remove();
      }

      // Mũi kiếm / gươm nằm ở góc trên-trái (2 2), các con trỏ tròn nằm ở tâm (16 16)
      const isPointed = /\/cursors\/(katana|sword)\.svg$/i.test(profile.cursorIcon);
      const hot = isPointed ? '2 2' : '16 16';

      // Apply cursor to the entire document body when on this page
      document.body.style.cursor = `url(${profile.cursorIcon}) ${hot}, auto`;

      // Also apply to all elements in public-profile with higher specificity
      const style = document.createElement('style');
      style.id = 'custom-cursor-style';
      style.textContent = `
        body {
          cursor: url(${profile.cursorIcon}) ${hot}, auto !important;
        }
        .public-profile,
        .public-profile * {
          cursor: url(${profile.cursorIcon}) ${hot}, auto !important;
        }
        .public-profile button,
        .public-profile a,
        .public-profile input[type="range"] {
          cursor: url(${profile.cursorIcon}) ${hot}, pointer !important;
        }
      `;
      document.head.appendChild(style);

      return () => {
        document.body.style.cursor = '';
        const existingStyle = document.getElementById('custom-cursor-style');
        if (existingStyle) {
          existingStyle.remove();
        }
      };
    } else {
      // Reset cursor if no custom cursor
      document.body.style.cursor = '';
      const existingStyle = document.getElementById('custom-cursor-style');
      if (existingStyle) {
        existingStyle.remove();
      }
    }
  }, [profile?.cursorIcon, profile?.isPremium, profile?.premiumExpiresAt, profile, isPreview, applyCursor]);

  if (loading) {
    return (
      <div className="profile-loading">
        <div className="loading-spinner"></div>
        <p>{L("Đang tải hồ sơ...", "Loading profile...")}</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="profile-error">
        <h2>
          😕{' '}
          {error?.code === 'load'
            ? L('Lỗi khi tải hồ sơ: ', 'Error loading profile: ') + error.message
            : error?.code === 'invalid'
              ? L('Tên người dùng không hợp lệ', 'Invalid username')
              : L('Không tìm thấy hồ sơ', 'Profile not found')}
        </h2>
        <p>{L("Hồ sơ này không tồn tại hoặc đã bị xóa.", "This profile does not exist or has been removed.")}</p>
      </div>
    );
  }

  // Hồ sơ bị chủ tạm ẩn: người khác chỉ thấy màn hình đen "TẠM ẨN"
  const isOwner = Boolean(currentUser && currentUser.uid === profile.userId);
  if (profile.isHidden && !isOwner) {
    return (
      <div className="profile-hidden-screen">
        <span>{L('TẠM ẨN', 'TEMPORARILY HIDDEN')}</span>
      </div>
    );
  }

  const socialLinks = profile.socialLinks || {};

  // Card color - default to magenta if not set
  const cardColor = profile.cardColor || '#C71585';

  // Handle Enter button click
  // Nút Enter: gọi phát nhạc NGAY trong sự kiện click/chạm (không setTimeout)
  // để Safari iOS / Chrome Android không chặn.
  const handleEnter = () => {
    userPausedRef.current = false;
    if (youtubeVideoId) startMusic();
    setShowEnterOverlay(false);
  };

  // Check if user has premium
  const isPremium = profile.isPremium && profile.premiumExpiresAt?.toDate ?
    profile.premiumExpiresAt.toDate() > new Date() :
    (profile.isPremium && profile.premiumExpiresAt ? new Date(profile.premiumExpiresAt) > new Date() : false);

  // Get background video ID
  const backgroundVideoId = profile.backgroundVideo ? getYouTubeVideoId(profile.backgroundVideo) : null;
  const backgroundVideoFile = !backgroundVideoId && isDirectVideoUrl(profile.backgroundVideo) ? profile.backgroundVideo.trim() : null;
  const socialModes = profile.socialModes || {};
  const isInsideSocial = (profile.socialPosition || 'inside') === 'inside';
  const hasAnySocialOrCustom =
    Object.values(socialLinks).some((v) => Boolean(v && String(v).trim())) ||
    (Array.isArray(profile.customLinks) && profile.customLinks.length > 0);
  const profileBadges = resolveProfileBadges(profile, isPremium);
  const effectiveTextColor = profile.textColor || '#ffffff';
  const glowOn = profile.glowSettings || { username: true, socials: true, badges: true };

  // Bố cục WEB: trang Giới thiệu (tùy chọn) + Shop dạng danh sách + Poster/chữ cũ ở cuối
  const webAboutText = String(profile.webAboutText || '').trim();
  const webAboutAdvanced = profile.webAboutMode === 'advanced';
  const webAboutOn = Boolean(profile.webAboutEnabled) && (webAboutText.length > 0 || webAboutAdvanced);
  const webShopItems = (Array.isArray(profile.webShopItems) ? profile.webShopItems : [])
    .filter((it) => it && /^https?:\/\//i.test(String(it.url || '').trim()))
    .slice(0, 30);
  const webShopOn = Boolean(profile.webShopEnabled) && webShopItems.length > 0;
  const webNextSectionId = webAboutOn ? 'web-about' : webShopOn ? 'web-shop' : 'web-poster-showcase';
  const webPanelStyle = {
    background:
      (profile.profileOpacity ?? 0) <= 2
        ? 'transparent'
        : hexToRgba(
          profile.lanyardCardColor || profile.cardColor || '#121216',
          Math.max(0.15, (profile.profileOpacity ?? 0) / 100)
        ),
    backdropFilter:
      (profile.profileBlur ?? 0) > 0
        ? `blur(${Math.round(((profile.profileBlur ?? 0) / 100) * 40)}px)`
        : 'none',
    WebkitBackdropFilter:
      (profile.profileBlur ?? 0) > 0
        ? `blur(${Math.round(((profile.profileBlur ?? 0) / 100) * 40)}px)`
        : 'none'
  };

  const renderSocialIconsBlock = (extraClass = '') => {
    if (!hasAnySocialOrCustom || profile.otherSettings?.showLinks === false) return null;
    return (
      <div className={`social-icons-container ${extraClass}`.trim()}>
        {Object.entries(socialLinks)
          .filter(([, val]) => Boolean(val && String(val).trim()))
          .map(([key, val]) => {
            const p = PLATFORM_BY_KEY[key];
            const raw = String(val).trim();
            const isTextMode = socialModes[key] === 'text';
            const href =
              raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('mailto:')
                ? raw
                : key === 'email' && raw.includes('@')
                  ? `mailto:${raw}`
                  : `https://${raw}`;
            const iconClr =
              profile.otherSettings?.monochromeIcons !== false && profile.iconColor
                ? profile.iconColor
                : p?.color || '#ffffff';

            const glowStyle =
              glowOn.socials !== false
                ? {
                  color: iconClr,
                  filter: `drop-shadow(0 0 9px ${iconClr}aa)`
                }
                : { color: iconClr };

            if (isTextMode) {
              return (
                <button
                  key={key}
                  type="button"
                  className={`social-icon ${key}`}
                  title={`${p ? p.name : key}: ${raw} ${L('(bấm để sao chép)', '(click to copy)')}`}
                  style={{ ...glowStyle, cursor: 'pointer' }}
                  onClick={() => {
                    navigator.clipboard?.writeText(raw);
                    notifySuccess(`${L('Đã sao chép', 'Copied')} ${p ? p.name : key}: ${raw}`);
                  }}
                >
                  {p ? (
                    p.icon
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="9" />
                    </svg>
                  )}
                </button>
              );
            }

            return (
              <a
                key={key}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={`social-icon ${key}`}
                title={p ? p.name : key}
                style={glowStyle}
              >
                {p ? (
                  p.icon
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="9" />
                  </svg>
                )}
              </a>
            );
          })}

        {Array.isArray(profile.customLinks) &&
          profile.customLinks.map((item) => {
            if (!item?.url) return null;
            const raw = String(item.url).trim();
            const href = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
            return (
              <a
                key={item.id || item.url}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="social-icon custom-url"
                title={item.label || item.url}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18" />
                  <path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18z" />
                </svg>
              </a>
            );
          })}
      </div>
    );
  };

  // Render effect based on profile.effect
  // Free effects: snow, particles, confetti, fireworks
  // Premium effects: rain, stars, leaves, aurora, matrix, nebula
  const renderEffect = () => {
    switch (profile.effect) {
      case 'snow':
        return <SnowEffect />;
      case 'particles':
        return <ParticlesEffect />;
      case 'confetti':
        return <ConfettiEffect />;
      case 'fireworks':
        return <FireworksEffect />;
      case 'rain':
        return isPremium ? <RainEffect /> : null;
      case 'stars':
        return isPremium ? <StarsEffect /> : null;
      case 'leaves':
        return isPremium ? <LeavesEffect /> : null;
      case 'aurora':
        return isPremium ? <AuroraEffect /> : null;
      case 'matrix':
        return isPremium ? <MatrixEffect /> : null;
      case 'nebula':
        return isPremium ? <NebulaEffect /> : null;
      default:
        return null;
    }
  };

  // Chủ hồ sơ đang xem trang của chính mình (chỉ chủ mới thấy gợi ý trang trí trống)
  const isBasicOwner = !isPreview && Boolean(currentUser && profile?.userId && currentUser.uid === profile.userId);
  const isBasicLayout = !profile.layout || profile.layout === 'card';
  const hasAnySocialLinks =
    Object.values(profile.socialLinks || {}).some((v) => Boolean(v && String(v).trim())) ||
    (Array.isArray(profile.customLinks) && profile.customLinks.some((c) => Boolean(c && c.url)));
  const hasBasicMediaBg = Boolean(
    profile.backgroundImage ||
    (backgroundVideoId && isPremium) ||
    (backgroundVideoFile && isPremium)
  );
  // Tùy chỉnh thẻ: nếu người dùng chưa chỉnh độ trong suốt/độ mờ/gradient -> dùng mặc định kính mờ mới theo spec
  const hasCustomCardStyle =
    Number(profile.profileOpacity || 0) > 0 ||
    Number(profile.profileBlur || 0) > 0 ||
    Boolean(profile.profileGradient);

  const basicCardInlineStyle = (() => {
    if (!hasCustomCardStyle) {
      return {};
    }
    const op = Math.max(0, Math.min(100, Number(profile.profileOpacity ?? 38))) / 100;
    const bl = Math.max(0, Math.min(100, Number(profile.profileBlur ?? 0)));
    const baseHex = profile.lanyardCardColor || profile.cardColor || '#0a0a0e';
    return {
      background:
        op <= 0.02
          ? 'transparent'
          : profile.profileGradient
            ? `linear-gradient(145deg, ${hexToRgba(
              profile.gradientFrom || baseHex,
              op
            )}, ${hexToRgba(
              profile.gradientTo || profile.lanyardStrapColor || cardColor,
              op * 0.65
            )})`
            : hexToRgba(baseHex, op),
      borderColor: op <= 0.05 ? 'transparent' : 'rgba(255, 255, 255, 0.10)',
      backdropFilter: bl > 0 ? `blur(${Math.round((bl / 100) * 40)}px) saturate(140%)` : 'none',
      WebkitBackdropFilter: bl > 0 ? `blur(${Math.round((bl / 100) * 40)}px) saturate(140%)` : 'none',
      boxShadow: op <= 0.05 ? 'none' : undefined
    };
  })();

  return (
    <div
      ref={profileRootRef}
      className={`public-profile ${isBasicLayout ? 'public-profile-basic' : ''} ${isBasicLayout && !hasBasicMediaBg ? 'basic-default-bg' : ''} ${profile.layout === 'lanyard' ? 'public-profile-lanyard' : ''} ${profile.layout === 'web' ? 'public-profile-web' : ''} ${showEnterOverlay && !isPreview ? 'is-awaiting-enter' : ''}`.trim()}
      style={{
        backgroundImage: profile.backgroundImage ? `url(${profile.backgroundImage})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
        minHeight: '100vh',
        '--name-scale': (Number(profile.nameScale) || 100) / 100,
        '--bio-scale': (Number(profile.bioScale) || 100) / 100
      }}
    >
      {/* Website Logo */}
      <Link to="/" className="profile-logo">
        <img
          src="/logo-konone-v1.png"
          alt="KonOne Logo"
          className="logo-icon"
        />
        {/* <span className="logo-text">KonOne</span> */}
      </Link>

      {/* Background Video (Premium) */}
      {backgroundVideoId && isPremium && (
        <div className="background-video-container">
          <iframe
            ref={bgFrameRef}
            style={{ opacity: bgPlaying ? 1 : 0, transition: 'opacity 0.6s ease' }}
            src={`https://www.youtube.com/embed/${backgroundVideoId}?autoplay=1&mute=1&controls=0&showinfo=0&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}&disablekb=1&fs=0&iv_load_policy=3&cc_load_policy=0`}
            frameBorder="0"
            allow="autoplay; encrypted-media"
            tabIndex={-1}
            aria-hidden="true"
            className="background-video"
            title={L("Video nền", "Background Video")}
          />
          <div className="video-overlay"></div>
        </div>
      )}

      {backgroundVideoFile && isPremium && (
        <div className="background-video-container">
          <video
            className="background-video-file"
            src={backgroundVideoFile}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            aria-hidden="true"
          />
          <div className="video-overlay"></div>
        </div>
      )}

      {/* Background Overlay: ở Basic chỉ phủ gradient tối nhẹ mép trên & dưới, KHÔNG làm mờ nền */}
      {hasBasicMediaBg && (
        <div className={`background-overlay${isBasicLayout ? ' basic-edge-scrim' : ''}`}></div>
      )}

      {/* Effects */}
      {renderEffect()}

      {/* Enter Overlay — tối giản chỉ hiển thị chữ theo đúng font Display Name của hồ sơ */}
      {enterMounted && !loading && profile && (
        <div
          className={`enter-overlay ${showEnterOverlay ? '' : 'is-leaving'}`}
          role="button"
          tabIndex={0}
          aria-label={L('Nhấn để vào', 'Click to enter')}
          onClick={handleEnter}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleEnter();
            }
          }}
        >
          <div className="enter-overlay-content">
            <span
              className="enter-text-only"
              style={{
                fontFamily: profile.textFontFamily || 'inherit',
                color: effectiveTextColor || '#ffffff',
                textShadow: `0 0 22px ${(effectiveTextColor || '#ffffff')}66`
              }}
            >
              {L('nhấn để vào...', 'click to enter...')}
            </span>
          </div>
        </div>
      )}

      {/* YouTube Music Player (Hidden) */}
      {youtubeVideoId && (
        // Không dùng display:none — iOS/Safari sẽ không phát iframe bị ẩn hẳn.
        <div
          ref={playerHostRef}
          aria-hidden="true"
          className={`yt-audio-host ${tapToPlay ? 'is-tap-target' : ''}`}
          style={
            tapToPlay
              ? {
                // Mobile: phủ lên màn "Nhấn để vào" để lần chạm rơi vào YouTube
                position: 'fixed',
                inset: 0,
                width: '100vw',
                height: '100vh',
                opacity: 0.01,
                zIndex: 10001,
                pointerEvents: 'auto',
                overflow: 'hidden'
              }
              : {
                // Ẩn nhưng vẫn "hiển thị" (không display:none) để trình duyệt không dừng nhạc
                position: 'fixed',
                left: 0,
                bottom: 0,
                width: '200px',
                height: '200px',
                opacity: 0.01,
                zIndex: -1,
                pointerEvents: 'none',
                overflow: 'hidden',
                // Cắt hết phần hiển thị (vẫn giữ kích thước 200x200 để nhạc không bị dừng): giao diện YouTube không thể lộ ra
                clipPath: 'inset(100%)'
              }
          }
        ></div>
      )}

      {/* Music Controls with ReactBits WakeSlider */}
      {profile.splashCursor?.enabled && (
        <SplashCursor
          colors={
            Array.isArray(profile.splashCursor.colors) && profile.splashCursor.colors.length
              ? profile.splashCursor.colors
              : ['#f65c5c', '#dc2626', '#a21caf']
          }
          rainbow={Boolean(profile.splashCursor.rainbow)}
          size={Number(profile.splashCursor.size ?? 1)}
          force={Number(profile.splashCursor.force ?? 1)}
          swirl={Number(profile.splashCursor.swirl ?? 3)}
          trail={Number(profile.splashCursor.trail ?? 1)}
          clickSplash={profile.splashCursor.clickSplash !== false}
          colorSpeed={Number(profile.splashCursor.colorSpeed ?? 1)}
          intensity={Number(profile.splashCursor.intensity ?? 1)}
          momentum={Number(profile.splashCursor.momentum ?? 1)}
          shading={Number(profile.splashCursor.shading ?? 1)}
          glow={Number(profile.splashCursor.glow ?? 0)}
          quality={profile.splashCursor.quality || 'high'}
          intro
          contained={false}
        />
      )}

      {profile.blobCursor?.enabled && !profile.splashCursor?.enabled && (
        <BlobCursor
          material={profile.blobCursor.material || 'chrome'}
          color={profile.blobCursor.color || '#3B82F6'}
          blend={profile.blobCursor.blend || 'normal'}
          size={Number(profile.blobCursor.size ?? 140)}
          morph={Number(profile.blobCursor.morph ?? 0)}
          morphSpeed={Number(profile.blobCursor.morphSpeed ?? 0.4)}
          depth={Number(profile.blobCursor.depth ?? 1)}
          trail={Number(profile.blobCursor.trail ?? 16)}
          lag={Number(profile.blobCursor.lag ?? 0.55)}
          goo={Number(profile.blobCursor.goo ?? 1)}
          stretch={Number(profile.blobCursor.stretch ?? 0.6)}
          wobble={Number(profile.blobCursor.wobble ?? 1)}
          drip={Number(profile.blobCursor.drip ?? 0)}
          shine={Number(profile.blobCursor.shine ?? 1)}
          splash={profile.blobCursor.splash !== false}
          splashCount={Number(profile.blobCursor.splashCount ?? 6)}
          splashSpeed={Number(profile.blobCursor.splashSpeed ?? 0.5)}
          splashSize={Number(profile.blobCursor.splashSize ?? 0.5)}
          splashGravity={Number(profile.blobCursor.splashGravity ?? 0)}
          regrow={Number(profile.blobCursor.regrow ?? 0.5)}
          shadow={Boolean(profile.blobCursor.shadow)}
          hideCursor={profile.blobCursor.hideCursor !== false}
          style={{ position: 'fixed', inset: 0, zIndex: 48 }}
        />
      )}

      {profile.cursorFx?.id && !profile.splashCursor?.enabled && !profile.blobCursor?.enabled && (
        <CursorFx
          id={profile.cursorFx.id}
          length={Number(profile.cursorFx.length ?? 20)}
          size={Number(profile.cursorFx.size ?? 3)}
          trailSpeed={Number(profile.cursorFx.trailSpeed ?? 0.4)}
          particles={Number(profile.cursorFx.particles ?? 15)}
          rate={Number(profile.cursorFx.rate ?? 0.4)}
          zIndex={48}
        />
      )}

      {!isPreview && profile.otherSettings?.onekoEnabled && (
        <OnekoPet variant={profile.onekoVariant === 'cat' ? 'cat' : 'bunny'} />
      )}

      {youtubeVideoId && profile.otherSettings?.volumeControl !== false && (() => {
        const bottomAccent = syncedAccent || profile.discord?.bannerColor || profile.musicAccentColor || profile.iconColor || '#f5f5f5';
        return (
          <div
            className="music-controls"
            onMouseEnter={() => setShowVolumeControl(true)}
            onMouseLeave={() => setShowVolumeControl(false)}
          >
            <div
              className="music-controls-wrapper"
              style={{
                borderColor: `${bottomAccent}44`,
                boxShadow: `0 8px 24px rgba(0, 0, 0, 0.42), 0 0 16px ${bottomAccent}22`
              }}
            >
              <div
                className={`wake-volume-popover ${showVolumeControl ? 'is-open' : ''}`}
                aria-hidden={!showVolumeControl}
                style={{
                  borderColor: `${bottomAccent}38`,
                  color: bottomAccent
                }}
              >
                <WakeSlider
                  value={volume}
                  defaultValue={50}
                  min={0}
                  max={100}
                  step={1}
                  bars={32}
                  height={44}
                  restHeight={10}
                  gap={4}
                  fillColor={bottomAccent}
                  crestColor={bottomAccent}
                  trackColor="rgba(255, 255, 255, 0.16)"
                  sensitivity={1}
                  reach={6}
                  skew={0.6}
                  glide={0.3}
                  smoothing={100}
                  showValue
                  formatValue={(v) => `${v}%`}
                  onChange={handleVolumeChange}
                  disabled={!showVolumeControl}
                  ariaLabel={L('Âm lượng', 'Volume')}
                />
              </div>
              <button
                type="button"
                onClick={toggleMusic}
                className={`music-toggle-btn ${isSoundOn ? 'is-playing' : 'is-muted'}`}
                style={{ color: isSoundOn ? bottomAccent : `${bottomAccent}88` }}
                aria-label={isSoundOn ? L('Tắt âm thanh', 'Mute audio') : L('Bật âm thanh', 'Unmute audio')}
                aria-pressed={isSoundOn}
                title={isSoundOn ? L('Tắt nhạc', 'Pause music') : L('Bật nhạc', 'Play music')}
              >
                {isSoundOn ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <line x1="23" y1="9" x2="17" y2="15" />
                    <line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        );
      })()}

      {/* Profile Content - Centered Card */}
      <div className={`profile-container ${isBasicLayout ? 'basic-mode' : ''} ${profile.layout === 'lanyard' ? 'lanyard-mode' : ''} ${profile.layout === 'web' ? 'web-mode' : ''}`.trim()}>
        {/* Standard Basic Layout — Redesigned Glass Card */}
        {isBasicLayout && (
          <div
            ref={tiltRef}
            className={`profile-card-3d guns-basic-card basic-redesign-card${tiltEnabled ? ' is-tilt-3d' : ''}`}
            style={basicCardInlineStyle}
          >
            <div className="profile-card-info guns-basic-info">
              {/* 1. Avatar tròn 96px (84px trên mobile) */}
              <div className={`guns-basic-avatar-wrap ${profile.otherSettings?.avatarBorder ? 'avatar-bordered' : ''}`}>
                {profile.avatar ? (
                  <img
                    src={profile.avatar}
                    alt={profile.displayName || profile.username}
                    className="guns-basic-avatar"
                  />
                ) : (
                  <div className="guns-basic-avatar guns-basic-avatar-fallback">
                    {(profile.displayName || profile.username || 'K').charAt(0).toUpperCase()}
                  </div>
                )}
                {profile.avatarFrame && (
                  <img
                    src={profile.avatarFrame}
                    alt={L("Khung avatar", "Avatar Frame")}
                    className="guns-basic-avatar-frame"
                  />
                )}
              </div>

              {/* 2. Tên hiển thị + Tag Discord (nếu bật) */}
              <div className="basic-identity-stack">
                <div className="guns-basic-name-row">
                  <h1
                    className="guns-basic-username"
                    style={{
                      color: effectiveTextColor,
                      fontFamily: profile.textFontFamily || 'inherit',
                      textShadow:
                        glowOn.username !== false
                          ? `0 0 18px ${effectiveTextColor === '#ffffff' ? 'rgba(255, 255, 255, 0.35)' : `${effectiveTextColor}77`}`
                          : profile.text3DEffect
                            ? '3px 3px 0px rgba(0,0,0,0.35), 6px 6px 0px rgba(0,0,0,0.2)'
                            : 'none'
                    }}
                  >
                    <NameEffectText
                      text={profile.displayName || profile.username || 'KonOne'}
                      effect={profile.usernameEffect || 'none'}
                      play={!showEnterOverlay}
                      delay={150}
                    />
                  </h1>
                  {profile.otherSettings?.showDiscordTag && (() => {
                    const dcClan = profile.discord?.clan || profile.discord?.raw?.clan || profile.discord?.raw?.primary_guild || null;
                    const tagText = String(profile.discordTag || dcClan?.tag || '').trim().slice(0, 8);
                    if (!tagText) return null;
                    const badgeUrl =
                      dcClan?.identity_guild_id && dcClan?.badge
                        ? `https://cdn.discordapp.com/clan-badges/${dcClan.identity_guild_id}/${dcClan.badge}.png?size=32`
                        : '';
                    return (
                      <span className="discord-name-tag" title={`Discord Tag: ${tagText}`}>
                        {badgeUrl ? (
                          <img src={badgeUrl} alt="" className="discord-name-tag-ico" />
                        ) : (
                          <svg className="discord-name-tag-svg" viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
                            <path d="M20.32 4.37A19.8 19.8 0 0 0 15.43 2.9a.07.07 0 0 0-.08.04c-.21.38-.45.87-.61 1.26a18.3 18.3 0 0 0-5.49 0 12.6 12.6 0 0 0-.62-1.26.08.08 0 0 0-.08-.04A19.74 19.74 0 0 0 3.68 4.37a.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.1 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1 0-.13l.37-.29a.07.07 0 0 1 .08-.01c3.93 1.8 8.18 1.8 12.07 0a.07.07 0 0 1 .08.01l.37.29a.08.08 0 0 1 0 .13c-.6.35-1.22.65-1.87.9a.08.08 0 0 0-.04.1c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.67-3.55-13.66a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.09-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.33-.96 2.42-2.16 2.42zm7.97 0c-1.18 0-2.16-1.09-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.33-.95 2.42-2.16 2.42z" />
                          </svg>
                        )}
                        <span>{tagText}</span>
                      </span>
                    );
                  })()}
                </div>

                {/* 3. Huy hiệu (18px, gọn ngay dưới tên) */}
                {profileBadges.length > 0 && (
                  <div
                    className="guns-badges-pill"
                    style={{ color: effectiveTextColor }}
                  >
                    {profileBadges.map((b) => (
                      <span
                        key={b.key}
                        className={`guns-badge-ico badge-${b.key}`}
                        title={b.label}
                        style={{
                          filter:
                            glowOn.badges !== false
                              ? `drop-shadow(0 0 7px ${effectiveTextColor})`
                              : 'none'
                        }}
                      >
                        {b.icon}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* 4. Dòng bio ngắn (tối đa 2 dòng + ellipsis; chủ hồ sơ chưa nhập -> gợi ý mờ) */}
              {profile.bio ? (
                <p
                  className="guns-basic-bio"
                  style={{
                    color: effectiveTextColor === '#ffffff' ? 'rgba(255, 255, 255, 0.78)' : effectiveTextColor,
                    fontFamily: profile.textFontFamily || 'inherit'
                  }}
                >
                  <TypeText text={profile.bio} play={!showEnterOverlay} delay={500} />
                </p>
              ) : isBasicOwner ? (
                <Link to="/edit-profile" className="basic-empty-bio-hint">
                  {L('Viết vài dòng giới thiệu về bạn…', 'Write a short bio about yourself…')}
                </Link>
              ) : null}

              {/* 5. Location (nếu có) */}
              {profile.location && (
                <div className="guns-basic-location" style={{ color: `${effectiveTextColor}aa` }}>
                  <span>{profile.location}</span>
                </div>
              )}

              {/* 5b. Game đang chơi (nếu có) */}
              <GamePresence profile={profile} textColor={effectiveTextColor} />

              {/* 6. Presence / Discord Box (nếu có) */}
              {(profile.presenceTitle || profile.presenceSubtitle) && (
                <div
                  className="guns-discord-presence-card"
                  style={{ borderColor: `${effectiveTextColor}1a` }}
                >
                  <div className="guns-presence-left">
                    <img
                      src={profile.avatar || '/logo-konone-v1.png'}
                      alt=""
                      className="guns-presence-thumb"
                    />
                    <div className="guns-presence-meta">
                      <strong style={{ color: effectiveTextColor }}>
                        {profile.presenceTitle || profile.displayName}
                      </strong>
                      <span>
                        <i className="presence-online-dot" />
                        {profile.presenceSubtitle || L('Đang hoạt động trên KonOne', 'Active on KonOne')}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* 7. Hàng Icon Mạng xã hội bên trong card (hoặc gợi ý mờ cho chủ hồ sơ nếu chưa có link nào) */}
              {isInsideSocial && (
                hasAnySocialLinks ? (
                  renderSocialIconsBlock('inside-card-socials guns-glow-socials basic-socials-row')
                ) : isBasicOwner ? (
                  <Link to="/links" className="basic-empty-socials-hint">
                    <span className="basic-empty-socials-icons" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                      </svg>
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                      </svg>
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                    </span>
                    <span className="basic-empty-socials-label">{L('Thêm liên kết của bạn', 'Add your social links')}</span>
                  </Link>
                ) : null
              )}

              {/* 8. Thanh nhạc BÊN TRONG card (mặc định ẩn — chỉ hiện khi bật showMusicPlayer; nhạc nền vẫn phát bình thường) */}
              {youtubeVideoId ? (
                profile.otherSettings?.showMusicPlayer ? (
                  <div
                    className="basic-audio-bar"
                    style={{
                      color: effectiveTextColor,
                      ...(profile.musicBoxColor ? { background: hexToRgba(profile.musicBoxColor, 0.45) } : {})
                    }}
                  >
                    <img
                      src={
                        ytMusicId
                          ? `https://img.youtube.com/vi/${ytMusicId}/hqdefault.jpg`
                          : profile.avatar || '/logo-konone-v1.png'
                      }
                      alt={L("Ảnh bìa nhạc", "Audio Thumbnail")}
                      className="basic-audio-thumb"
                      onLoad={(e) => {
                        if (
                          ytMusicId &&
                          !e.currentTarget.dataset.fallback &&
                          e.currentTarget.naturalWidth === 120 &&
                          e.currentTarget.naturalHeight === 90
                        ) {
                          e.currentTarget.dataset.fallback = '1';
                          e.currentTarget.src = profile.avatar || '/logo-konone-v1.png';
                        }
                      }}
                      onError={(e) => {
                        if (!e.currentTarget.dataset.fallback) {
                          e.currentTarget.dataset.fallback = '1';
                          e.currentTarget.src = profile.avatar || '/logo-konone-v1.png';
                        }
                      }}
                    />

                    <div className="basic-audio-main">
                      <div className="basic-audio-title" style={{ color: effectiveTextColor }}>
                        {audioTrackTitle || profile.musicTitle || `${profile.displayName || profile.username} — Audio`}
                      </div>
                      <div className="basic-audio-timeline-row">
                        <span className="basic-audio-time">
                          {formatAudioTime(audioCurrentTime)}
                        </span>
                        <div
                          className="basic-audio-progress-track"
                          onClick={(e) => {
                            const p = window.youtubePlayer;
                            if (!p || !audioDuration) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                            const nextSec = ratio * audioDuration;
                            try {
                              p.seekTo(nextSec, true);
                              setAudioCurrentTime(nextSec);
                            } catch {
                              // ignore
                            }
                          }}
                        >
                          <div
                            className="basic-audio-progress-fill"
                            style={{
                              width: `${audioDuration > 0 ? Math.min(100, (audioCurrentTime / audioDuration) * 100) : 12}%`,
                              background: profile.musicAccentColor || 'rgba(255, 255, 255, 0.9)'
                            }}
                          />
                        </div>
                        <span className="basic-audio-time">
                          {formatAudioTime(audioDuration || 198)}
                        </span>
                      </div>
                    </div>

                    <div className="basic-audio-controls" style={{ color: profile.musicAccentColor || effectiveTextColor }}>
                      <button
                        type="button"
                        className="basic-audio-btn"
                        onClick={toggleMusic}
                        aria-label={isPlaying ? L('Tạm dừng', 'Pause') : L('Phát', 'Play')}
                        title={isPlaying ? L('Tạm dừng', 'Pause') : L('Phát', 'Play')}
                      >
                        {isPlaying ? (
                          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                            <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        )}
                      </button>
                      <button
                        type="button"
                        className="basic-audio-btn"
                        aria-label={L('Phát lại từ đầu', 'Restart')}
                        title={L('Phát lại từ đầu', 'Restart')}
                        onClick={() => {
                          try {
                            window.youtubePlayer?.seekTo(0, true);
                            setAudioCurrentTime(0);
                          } catch {}
                        }}
                      >
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                          <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ) : null
              ) : isBasicOwner ? (
                <Link to="/edit-profile" className="basic-empty-audio-hint">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 18V5l12-2v13" />
                    <circle cx="6" cy="18" r="3" />
                    <circle cx="18" cy="16" r="3" />
                  </svg>
                  <span>{L('Gắn nhạc nền cho hồ sơ', 'Add background music to your profile')}</span>
                </Link>
              ) : null}
            </div>
          </div>
        )}

        {/* Modern Layout */}
        {profile.layout === 'modern' && (
          <div className="modern-layout-container">
            <div className="modern-avatar-wrapper">
              <div className="modern-avatar-halo" style={{ background: `radial-gradient(circle, ${cardColor}66 0%, transparent 70%)` }}></div>
              {profile.avatar ? (
                <div className={`modern-avatar-container ${profile.otherSettings?.avatarBorder ? 'avatar-bordered' : 'avatar-plain'}`}>
                  <img src={profile.avatar} alt={profile.displayName} className="modern-avatar" />
                  {profile.avatarFrame && (
                    <img
                      src={profile.avatarFrame}
                      alt={L("Khung avatar", "Avatar Frame")}
                      className="modern-avatar-frame"
                    />
                  )}
                </div>
              ) : (
                <div className="modern-avatar-placeholder">
                  <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </div>
              )}
            </div>

            <div className="modern-content">
              <h1
                className="modern-name"
                style={{
                  fontFamily: profile.textFontFamily || 'Arial',
                  color: 'white',
                  textShadow: profile.text3DEffect
                    ? `3px 3px 0px rgba(0,0,0,0.3), 6px 6px 0px rgba(0,0,0,0.2), 9px 9px 0px rgba(0,0,0,0.1)`
                    : '0 2px 10px rgba(0, 0, 0, 0.5)',
                }}
              >
                {profile.displayName || L('Chưa có tên', 'No name yet')}
              </h1>

              {profile.bio && (
                <p className="modern-bio">{profile.bio}</p>
              )}

              {profile.location && (
                <div className="modern-location">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  <span>{profile.location}</span>
                </div>
              )}

              {/* Premium Music Player Presence Card */}
              {(profile.presenceTitle || profile.presenceSubtitle) && (
                <div className="music-player-card">
                  <div className="player-disc-container">
                    <div className={`vinyl-disc ${isPlaying ? 'spinning' : ''}`}>
                      <div className="vinyl-texture"></div>
                      <div className="disc-avatar-container">
                        {profile.avatar ? (
                          <img src={profile.avatar} alt={L("Ảnh đại diện", "Avatar")} className="disc-avatar" />
                        ) : (
                          <div className="disc-avatar-placeholder">
                            {profile.displayName?.charAt(0).toUpperCase() || '?'}
                          </div>
                        )}
                      </div>
                      <div className="disc-center-hole"></div>
                    </div>
                  </div>
                  <div className="player-info-container">
                    <div className="song-details">
                      <div className="song-title">{profile.presenceTitle || (language === 'vi' ? 'Không có tiêu đề' : 'No title')}</div>
                      <div className="artist-name">{profile.presenceSubtitle || (language === 'vi' ? 'Không có mô tả' : 'No description')}</div>
                    </div>

                    <div className="playback-controls">
                      <div className="progress-container">
                        <div className="progress-bar-bg">
                          <div className="progress-bar-fill" style={{ width: isPlaying ? '45%' : '0%' }}></div>
                        </div>
                      </div>

                      <div className="control-icons">
                        <svg className="control-icon" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M6 6h2v12H6zm3.5 6L18 18V6z" />
                        </svg>
                        <div className="play-pause-btn">
                          {isPlaying ? (
                            <svg viewBox="0 0 24 24" fill="currentColor">
                              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                            </svg>
                          ) : (
                            <svg viewBox="0 0 24 24" fill="currentColor">
                              <path d="M8 5v14l11-7z" />
                            </svg>
                          )}
                        </div>
                        <svg className="control-icon" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M6 18l8.5-6L6 6zm9-12v12h2V6z" />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* View Count at bottom for Modern layout */}
              {isInsideSocial && renderSocialIconsBlock('inside-card-socials')}
              {profile.viewCount !== undefined && (
                <div className="modern-views">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" />
                  </svg>
                  <span>{profile.viewCount.toLocaleString()}{' '}{L("lượt xem", "views")}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ReactBits 3D Hanging Lanyard Card Layout */}
        {profile.layout === 'lanyard' && (
          <LanyardCard
            profile={profile}
            interactive={true}
            compact={false}
            fullScreen={true}
            strapColor={profile.lanyardStrapColor || cardColor}
            cardBgColor={profile.lanyardCardColor || profile.cardColor || '#18161c'}
            cardOpacity={profile.profileOpacity ?? 0}
            cardBlur={profile.profileBlur ?? 0}
            badgeLabel={profile.lanyardBadgeLabel || 'KONONE PASS'}
          />
        )}

        {/* Bố cục WEB (MonkeDev Hero + Scroll xuống Poster Đứng bên trái & Chữ Giới thiệu bên phải) */}
        {profile.layout === 'web' && (
          <div className="web-layout-root">
            <div className="web-crt-grid-overlay" aria-hidden="true" />

            {/* PHẦN 1: HERO TRÊN ĐẦU GIỐNG ẢNH MONKEDEV */}
            <section className="web-hero-section">
              <div ref={tiltRef} className={`web-hero-inner${tiltEnabled ? ' is-tilt-3d' : ''}`}>
                <div className={`web-hero-avatar-box ${profile.otherSettings?.avatarBorder ? 'avatar-bordered' : 'avatar-plain'}`}>
                  {profile.avatar ? (
                    <img
                      src={profile.avatar}
                      alt={profile.displayName || profile.username}
                      className="web-hero-avatar"
                    />
                  ) : (
                    <div className="web-hero-avatar web-hero-avatar-fallback">
                      {(profile.displayName || profile.username || 'K').charAt(0).toUpperCase()}
                    </div>
                  )}
                  {profile.avatarFrame && (
                    <img
                      src={profile.avatarFrame}
                      alt={L("Khung avatar", "Avatar Frame")}
                      className="web-hero-avatar-frame"
                    />
                  )}
                </div>

                <div className="web-hero-meta">
                  <div className="web-hero-title-row">
                    <h1
                      className="web-hero-name"
                      style={{
                        color: effectiveTextColor,
                        fontFamily:
                          profile.textFontFamily && profile.textFontFamily !== 'Arial'
                            ? profile.textFontFamily
                            : "'Courier New', Consolas, monospace",
                        textShadow:
                          glowOn.username !== false
                            ? `0 0 18px ${effectiveTextColor}cc, 0 0 34px ${effectiveTextColor}55`
                            : 'none'
                      }}
                    >
                      <NameEffectText
                        text={profile.displayName || profile.username || 'KonOne'}
                        effect={profile.usernameEffect || 'none'}
                        play={!showEnterOverlay}
                        delay={150}
                      />
                    </h1>

                    {profile.otherSettings?.showDiscordTag && (() => {
                      const dcClan = profile.discord?.clan || profile.discord?.raw?.clan || profile.discord?.raw?.primary_guild || null;
                      const tagText = String(profile.discordTag || dcClan?.tag || '').trim().slice(0, 8);
                      if (!tagText) return null;
                      const badgeUrl =
                        dcClan?.identity_guild_id && dcClan?.badge
                          ? `https://cdn.discordapp.com/clan-badges/${dcClan.identity_guild_id}/${dcClan.badge}.png?size=32`
                          : '';
                      return (
                        <span className="discord-name-tag web-discord-tag" title={`Discord Tag: ${tagText}`}>
                          {badgeUrl ? (
                            <img src={badgeUrl} alt="" className="discord-name-tag-ico" />
                          ) : (
                            <svg className="discord-name-tag-svg" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                              <path d="M20.32 4.37A19.8 19.8 0 0 0 15.43 2.9a.07.07 0 0 0-.08.04c-.21.38-.45.87-.61 1.26a18.3 18.3 0 0 0-5.49 0 12.6 12.6 0 0 0-.62-1.26.08.08 0 0 0-.08-.04A19.74 19.74 0 0 0 3.68 4.37a.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.1 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1 0-.13l.37-.29a.07.07 0 0 1 .08-.01c3.93 1.8 8.18 1.8 12.07 0a.07.07 0 0 1 .08.01l.37.29a.08.08 0 0 1 0 .13c-.6.35-1.22.65-1.87.9a.08.08 0 0 0-.04.1c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.67-3.55-13.66a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.09-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.33-.96 2.42-2.16 2.42zm7.97 0c-1.18 0-2.16-1.09-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.33-.95 2.42-2.16 2.42z" />
                            </svg>
                          )}
                          <span>{tagText}</span>
                        </span>
                      );
                    })()}

                    <span className="web-hero-divider-bar">|</span>

                    {profileBadges.length > 0 && (
                      <div className="web-hero-badges-pill" style={{ color: effectiveTextColor }}>
                        {profileBadges.map((b) => (
                          <span
                            key={b.key}
                            className={`guns-badge-ico badge-${b.key}`}
                            title={b.label}
                            style={{
                              filter:
                                glowOn.badges !== false
                                  ? `drop-shadow(0 0 8px ${effectiveTextColor})`
                                  : 'none'
                            }}
                          >
                            {b.icon}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div
                    className="web-hero-tagline"
                    style={{
                      color: effectiveTextColor,
                      fontFamily:
                        profile.textFontFamily && profile.textFontFamily !== 'Arial'
                          ? profile.textFontFamily
                          : "'Courier New', Consolas, monospace"
                    }}
                  >
                    <TypeText
                      text={
                        profile.bio ||
                        (profile.location
                          ? `${profile.location} | ${profile.viewCount || 0} Views`
                          : `KonOne Creator | @${profile.username}`)
                      }
                      play={!showEnterOverlay}
                      delay={800}
                    />
                    <span className="web-hero-blinking-cursor">|</span>
                  </div>

                  {isInsideSocial && renderSocialIconsBlock('web-hero-socials guns-glow-socials')}
                </div>
              </div>

              <a
                href={`#${webNextSectionId}`}
                className={`web-scroll-down-cta ${scrolled ? 'is-hidden' : ''}`}
                style={{
                  color: syncedAccent || profile.discord?.bannerColor || profile.iconColor || '#ffffff',
                  filter: `drop-shadow(0 0 10px ${(syncedAccent || profile.discord?.bannerColor || profile.iconColor || '#ffffff')}66)`
                }}
                aria-label={language === 'vi' ? 'Cuộn xuống' : 'Scroll down'}
              >
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </a>
            </section>

            {/* PHẦN 2 (tùy chọn): TRANG GIỚI THIỆU Ở GIỮA — nhập nhiều chữ */}
            {webAboutOn && (
              <section id="web-about" className="web-showcase-section web-about-section">
                {webAboutAdvanced ? (
                  <WebAboutAdvanced
                    profile={profile}
                    badges={profileBadges}
                    textColor={effectiveTextColor}
                    glowBadges={glowOn.badges !== false}
                  />
                ) : (
                  <div className="web-about-container" style={{ color: effectiveTextColor }}>
                    <h2 className="web-about-title" style={{ color: effectiveTextColor }}>
                      {profile.webAboutTitle || L('Về tôi', 'About Me')}
                    </h2>
                    {String(profile.webAboutSubtitle || '').trim() && (
                      <p className="web-about-subtitle" style={{ color: `${effectiveTextColor}88` }}>
                        {profile.webAboutSubtitle}
                      </p>
                    )}
                    <div className="web-about-text" style={{ color: effectiveTextColor }}>
                      {webAboutText}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* PHẦN 3: SHOP — danh sách liên kết */}
            {webShopOn && (
              <section id="web-shop" className="web-showcase-section web-shop-section">
                <div className="web-shop-wrap">
                  <h2
                    className="web-intro-heading web-shop-heading"
                    style={{
                      color: effectiveTextColor,
                      textShadow: glowOn.username !== false ? `0 0 16px ${effectiveTextColor}55` : 'none'
                    }}
                  >
                    {profile.webShopTitle || 'Shop'}
                  </h2>
                  <div className="web-shop-list">
                    {webShopItems.map((it, i) => {
                      const url = String(it.url).trim();
                      return (
                        <a
                          key={`${url}-${i}`}
                          className="web-shop-item"
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          style={{
                            backdropFilter: webPanelStyle.backdropFilter,
                            WebkitBackdropFilter: webPanelStyle.WebkitBackdropFilter,
                            color: effectiveTextColor
                          }}
                        >
                          <span className="web-shop-item-title">{it.title || url}</span>
                          <span className="web-shop-item-url" style={{ color: `${effectiveTextColor}99` }}>
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                            </svg>
                            {url}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* PHẦN CUỐI TRANG: POSTER ĐỨNG BÊN TRÁI, CHỮ GIỚI THIỆU BÊN PHẢI */}
            <section id="web-poster-showcase" className="web-showcase-section">
              <div
                className="web-showcase-container"
                style={webPanelStyle}
              >
                {/* Cột trái: Poster đứng */}
                <div className="web-poster-column">
                  <div
                    className="web-vertical-poster-frame"
                    style={{
                      borderColor: `${profile.lanyardStrapColor || '#22c55e'}44`
                    }}
                  >
                    {profile.webPosterImage || profile.coverImage || profile.avatar ? (
                      <img
                        src={profile.webPosterImage || profile.coverImage || profile.avatar}
                        alt={profile.displayName || profile.username}
                        className="web-vertical-poster-img"
                      />
                    ) : (
                      <div className="web-vertical-poster-fallback">
                        <span>{(profile.displayName || profile.username || 'K').charAt(0).toUpperCase()}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Cột phải: Chữ giới thiệu */}
                <div className="web-intro-column" style={{ color: effectiveTextColor }}>
                  <span
                    className="web-intro-eyebrow"
                    style={{ color: profile.lanyardStrapColor || '#22c55e' }}
                  >
                    {L("GIỚI THIỆU", "ABOUT / INTRODUCTION")}
                  </span>

                  <h2
                    className="web-intro-heading"
                    style={{
                      color: effectiveTextColor,
                      textShadow:
                        glowOn.username !== false
                          ? `0 0 16px ${effectiveTextColor}55`
                          : 'none'
                    }}
                  >
                    {profile.webIntroTitle ||
                      L(
                        `Giới thiệu về ${profile.displayName || profile.username}`,
                        `About ${profile.displayName || profile.username}`
                      )}
                  </h2>

                  <div
                    className="web-intro-body-text"
                    style={{ color: `${effectiveTextColor}dd` }}
                  >
                    {profile.webIntroText ||
                      profile.bio ||
                      L(
                        `Xin chào! Tôi là ${profile.displayName || profile.username}. Cảm ơn bạn đã ghé thăm trang hồ sơ cá nhân của tôi trên KonOne.`,
                        `Hi! I'm ${profile.displayName || profile.username}. Thanks for visiting my profile on KonOne.`
                      )}
                  </div>

                  {profile.location && (
                    <div className="web-intro-meta-tags">
                      <span className="web-meta-chip">📍 {profile.location}</span>
                      <span className="web-meta-chip">@{profile.username}</span>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Social Links Icons Outside Card */}
      {!isInsideSocial && (
        <div
          ref={outsideSocialsRef}
          className={`outside-socials-tilt-wrap${tiltEnabled ? ' is-tilt-3d' : ''}`}
        >
          {renderSocialIconsBlock('outside-card-socials guns-glow-socials')}
        </div>
      )}

      {/* Gợi ý thêm ảnh/video nền ở góc dưới (chỉ hiện với chủ hồ sơ ở bố cục Basic khi chưa có nền) */}
      {isBasicLayout && !hasBasicMediaBg && isBasicOwner && (
        <Link to="/edit-profile" className="basic-empty-bg-hint">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="2.5" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
          <span>{L('Thêm ảnh/video nền', 'Add background image/video')}</span>
        </Link>
      )}

      {/* View Count - Bottom Left */}
      {profile.viewCount !== undefined && (() => {
        const viewAccent = syncedAccent || profile.discord?.bannerColor || profile.musicAccentColor || profile.iconColor || 'rgba(255, 255, 255, 0.85)';
        return (
          <div
            className="profile-views-bottom-left"
            style={{
              position: 'fixed',
              bottom: '20px',
              left: '20px',
              fontSize: '14px',
              color: viewAccent,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(14, 14, 18, 0.72)',
              border: `1px solid ${syncedAccent ? `${syncedAccent}38` : 'rgba(255, 255, 255, 0.12)'}`,
              padding: '8px 12px',
              borderRadius: '20px',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              zIndex: 10,
              boxShadow: syncedAccent
                ? `0 4px 16px rgba(0, 0, 0, 0.35), 0 0 12px ${syncedAccent}1f`
                : '0 2px 10px rgba(0, 0, 0, 0.3)'
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <span>{profile.viewCount.toLocaleString()}</span>
          </div>
        );
      })()}
    </div>
  );
}

