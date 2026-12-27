import React, { useLayoutEffect, useRef, useState } from 'react';
import PublicProfile from './PublicProfile';
import './LiveDemoPanel.css';

const DEVICES = {
  desktop: { w: 1280, h: 720 },
  mobile: { w: 390, h: 780 }
};

export default function LiveDemoPanel({ profile, username, L }) {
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
  );
}
