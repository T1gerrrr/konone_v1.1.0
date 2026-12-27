import React, { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PublicProfile from './PublicProfile';
import { FEATURES } from '../constants/features';
import './LiveDemoPanel.css';

const DEVICES = {
  desktop: { w: 1280, h: 720 },
  mobile: { w: 390, h: 780 }
};

export const QUICK_PRESETS = [
  {
    id: 'obsidian-glass',
    nameVi: 'Kính tối',
    nameEn: 'Obsidian',
    tagVi: 'Tối giản',
    tagEn: 'Minimal',
    previewBg: 'linear-gradient(145deg, #0a0a10 0%, #1d1226 58%, #3c1c20 100%)',
    previewCard: 'rgba(10, 10, 14, 0.56)',
    previewAccent: '#ffffff',
    previewBorder: 'rgba(255, 255, 255, 0.16)',
    style: {
      profileOpacity: 38,
      profileBlur: 45,
      cardColor: '#0a0a0e',
      lanyardCardColor: '#0a0a0e',
      profileGradient: false,
      gradientFrom: '#0a0a0e',
      gradientTo: '#1f1628',
      textColor: '#ffffff',
      iconColor: '#ffffff',
      musicAccentColor: '#ffffff',
      textFontFamily: 'Satoshi',
      usernameEffect: 'none',
      effect: 'none',
      glowSettings: { username: true, socials: true, badges: true }
    }
  },
  {
    id: 'crimson-neon',
    nameVi: 'Crimson',
    nameEn: 'Crimson',
    tagVi: 'Nổi bật',
    tagEn: 'Vibrant',
    previewBg: 'linear-gradient(145deg, #13070c 0%, #3a0d1b 55%, #b91c3a 100%)',
    previewCard: 'rgba(26, 12, 18, 0.62)',
    previewAccent: '#ff7a7a',
    previewBorder: 'rgba(246, 92, 92, 0.34)',
    style: {
      profileOpacity: 46,
      profileBlur: 52,
      cardColor: '#1a0c12',
      lanyardCardColor: '#1a0c12',
      profileGradient: true,
      gradientFrom: '#1c0a12',
      gradientTo: '#f65c5c',
      textColor: '#ffffff',
      iconColor: '#ff7a7a',
      musicAccentColor: '#f65c5c',
      textFontFamily: 'Space Grotesk',
      usernameEffect: 'sparkle',
      effect: 'particles',
      glowSettings: { username: true, socials: true, badges: true }
    }
  },
  {
    id: 'katana-clear',
    nameVi: 'Katana',
    nameEn: 'Katana',
    tagVi: 'Không khung',
    tagEn: 'Frameless',
    previewBg: 'linear-gradient(145deg, #070d18 0%, #0f2744 58%, #0284c7 100%)',
    previewCard: 'transparent',
    previewAccent: '#7dd3fc',
    previewBorder: 'rgba(125, 211, 252, 0.28)',
    style: {
      profileOpacity: 0,
      profileBlur: 0,
      transparentCard: true,
      cardColor: '#090f18',
      lanyardCardColor: '#090f18',
      profileGradient: false,
      gradientFrom: '#0b1220',
      gradientTo: '#38bdf8',
      textColor: '#f0f9ff',
      iconColor: '#7dd3fc',
      musicAccentColor: '#38bdf8',
      textFontFamily: 'DotGothic16',
      usernameEffect: 'glitch',
      cursorIcon: '/cursors/katana.svg',
      effect: 'snow',
      glowSettings: { username: true, socials: true, badges: true }
    }
  }
];

export default function LiveDemoPanel({ profile, username, L, onApplyPreset, activePresetId }) {
  const [device, setDevice] = useState('desktop'); // 'desktop' | 'mobile'
  const screenRef = useRef(null);
  const [scale, setScale] = useState(0.32);

  const dims = DEVICES[device] || DEVICES.desktop;

  useLayoutEffect(() => {
    const el = screenRef.current;
    if (!el) return undefined;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / dims.w);
    };
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [dims.w, device]);

  const cleanUser = String(username || profile?.username || '').trim();
  const displayUrl = cleanUser ? `konone.online/${cleanUser}` : 'konone.online/yourname';

  return (
    <>
      <div className="live-demo-card">
        <div className="live-demo-head">
          <div className="live-demo-title">
            <span className="live-demo-dot" aria-hidden="true" />
            <strong>{L('Demo Profile', 'Demo Profile')}</strong>
          </div>

          <div className="live-demo-controls">
            <div className="live-demo-devices" role="tablist" aria-label={L('Kích thước màn hình', 'Viewport size')}>
              <button
                type="button"
                role="tab"
                aria-selected={device === 'desktop'}
                className={`live-demo-dev-btn ${device === 'desktop' ? 'active' : ''}`}
                onClick={() => setDevice('desktop')}
                title={L('Xem kiểu máy tính', 'Desktop preview')}
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="3" width="20" height="14" rx="2" />
                  <line x1="8" y1="21" x2="16" y2="21" />
                  <line x1="12" y1="17" x2="12" y2="21" />
                </svg>
                <span>{L('Máy tính', 'Desktop')}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={device === 'mobile'}
                className={`live-demo-dev-btn ${device === 'mobile' ? 'active' : ''}`}
                onClick={() => setDevice('mobile')}
                title={L('Xem kiểu điện thoại', 'Mobile preview')}
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="5" y="2" width="14" height="20" rx="2.5" />
                  <line x1="12" y1="18" x2="12.01" y2="18" />
                </svg>
                <span>{L('Điện thoại', 'Mobile')}</span>
              </button>
            </div>

            {cleanUser && (
              <a
                href={`/${cleanUser}`}
                target="_blank"
                rel="noopener noreferrer"
                className="live-demo-open-btn"
                title={L('Mở trang thật trong tab mới', 'Open live page in new tab')}
                aria-label={L('Mở trang thật', 'Open live page')}
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
              </a>
            )}
          </div>
        </div>

        <div className={`live-demo-stage-wrap is-${device}`}>
          <div className={`live-demo-frame is-${device}`}>
            {device === 'desktop' ? (
              <div className="live-demo-browser-bar" aria-hidden="true">
                <div className="live-demo-traffic">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="live-demo-url">{displayUrl}</div>
              </div>
            ) : (
              <div className="live-demo-phone-notch" aria-hidden="true" />
            )}

            <div
              ref={screenRef}
              className="live-demo-screen"
              style={{ aspectRatio: `${dims.w} / ${dims.h}` }}
            >
              <div
                className="live-demo-canvas"
                style={{
                  width: dims.w,
                  height: dims.h,
                  transform: `scale(${scale})`
                }}
              >
                <PublicProfile previewProfile={profile} applyCursor={false} />
              </div>
            </div>
          </div>
        </div>

        <div className="live-demo-foot">
          <span>
            {device === 'desktop'
              ? L('Khung máy tính · 1280×720', 'Desktop · 1280×720')
              : L('Khung điện thoại · 390×780', 'Mobile · 390×780')}
          </span>
          <span>{L('Cập nhật trực tiếp khi chỉnh sửa', 'Live preview')}</span>
        </div>
      </div>

      {onApplyPreset && (
        <div className="live-presets-card">
          <div className="live-presets-head">
            <div className="live-presets-title">
              <span>{L('Mẫu nhanh', 'Quick presets')}</span>
              <span className="live-presets-sub">{L('Giữ nguyên ảnh & liên kết', 'Keeps your content')}</span>
            </div>
            {FEATURES.profileTemplate && (
              <Link to="/profile-template" className="live-presets-more">
                {L('Xem tất cả →', 'All templates →')}
              </Link>
            )}
          </div>

          <div className="live-presets-grid">
            {QUICK_PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`live-preset-tile ${isActive ? 'is-active' : ''}`}
                  onClick={() => onApplyPreset(preset)}
                  title={L(`Áp dụng mẫu ${preset.nameVi}`, `Apply ${preset.nameEn} preset`)}
                >
                  <span
                    className="live-preset-thumb"
                    style={{ background: preset.previewBg }}
                    aria-hidden="true"
                  >
                    <span
                      className="live-preset-mini-card"
                      style={{
                        background: preset.previewCard,
                        borderColor: preset.previewBorder
                      }}
                    >
                      <span className="live-preset-mini-avatar" style={{ borderColor: preset.previewAccent }} />
                      <span className="live-preset-mini-line" style={{ background: preset.previewAccent }} />
                      <span className="live-preset-mini-line is-short" />
                      <span className="live-preset-mini-dots">
                        <span style={{ background: preset.previewAccent }} />
                        <span style={{ background: preset.previewAccent }} />
                        <span style={{ background: preset.previewAccent }} />
                      </span>
                    </span>
                  </span>
                  <span className="live-preset-meta">
                    <span className="live-preset-name">{L(preset.nameVi, preset.nameEn)}</span>
                    <span className="live-preset-tag">{L(preset.tagVi, preset.tagEn)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
