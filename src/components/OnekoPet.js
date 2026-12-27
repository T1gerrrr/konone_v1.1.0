import React, { useEffect, useRef, useState } from 'react';

// Thú cưng pixel theo con trỏ chuột (lấy cảm hứng từ Oneko: glreno/oneko)
// Hỗ trợ 2 kiểu: 'bunny' (Thỏ trắng pixel) và 'cat' (Mèo Oneko pixel)
// Dùng SVG pixel-art nội bộ (crispEdges) -> không phụ thuộc link ảnh ngoài, sắc nét mọi màn hình.

function BunnySprite({ state, frame }) {
  const hop = state === 'run' && frame % 2 === 1;
  const sleeping = state === 'sleep';
  const scratch = state === 'scratch' && frame % 2 === 1;
  const alert = state === 'alert';

  if (sleeping) {
    return (
      <svg viewBox="0 0 16 16" width="38" height="38" shapeRendering="crispEdges" aria-hidden="true">
        {/* Bóng dưới đất */}
        <rect x="3" y="13" width="10" height="2" fill="rgba(0,0,0,0.28)" />
        {/* Thân thỏ cuộn tròn */}
        <rect x="4" y="9" width="8" height="4" fill="#ffffff" />
        <rect x="3" y="10" width="10" height="3" fill="#ffffff" />
        <rect x="4" y="8" width="8" height="1" fill="#18181b" />
        <rect x="3" y="9" width="1" height="4" fill="#18181b" />
        <rect x="12" y="9" width="1" height="4" fill="#18181b" />
        <rect x="4" y="13" width="8" height="1" fill="#18181b" />
        {/* Tai cụp xuống khi ngủ */}
        <rect x="5" y="9" width="3" height="2" fill="#fbcfe8" />
        {/* Đuôi bông */}
        <rect x="12" y="10" width="2" height="2" fill="#f4f4f5" />
        {/* Mắt nhắm */}
        <rect x="5" y="11" width="2" height="1" fill="#27272a" />
        {/* Chữ Zzz nhấp nháy */}
        <rect x={frame % 2 === 0 ? 11 : 12} y={frame % 2 === 0 ? 5 : 4} width="2" height="1" fill="#e4e4e7" />
        <rect x={frame % 2 === 0 ? 11 : 12} y={frame % 2 === 0 ? 6 : 5} width="1" height="1" fill="#e4e4e7" />
        <rect x={frame % 2 === 0 ? 11 : 12} y={frame % 2 === 0 ? 7 : 6} width="2" height="1" fill="#e4e4e7" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 16 16" width="38" height="38" shapeRendering="crispEdges" aria-hidden="true">
      {/* Dấu chấm than khi giật mình */}
      {alert && (
        <>
          <rect x="7" y="0" width="2" height="2" fill="#f65c5c" />
          <rect x="7" y="3" width="2" height="1" fill="#f65c5c" />
        </>
      )}
      {/* Bóng dưới chân */}
      <rect x="4" y="14" width="8" height="1" fill="rgba(0,0,0,0.28)" />

      {/* Tai dài (nhún nhẹ khi nhảy hoặc gãi tai) */}
      <rect x="5" y={hop ? 1 : 2} width="2" height="4" fill="#ffffff" />
      <rect x="6" y={hop ? 2 : 3} width="1" height="3" fill="#f9a8d4" />
      <rect x={scratch ? 10 : 9} y={hop ? 1 : 2} width="2" height="4" fill="#ffffff" />
      <rect x={scratch ? 10 : 9} y={hop ? 2 : 3} width="1" height="3" fill="#f9a8d4" />
      {/* Viền tai */}
      <rect x="5" y={hop ? 0 : 1} width="2" height="1" fill="#18181b" />
      <rect x={scratch ? 10 : 9} y={hop ? 0 : 1} width="2" height="1" fill="#18181b" />

      {/* Đầu thỏ */}
      <rect x="4" y={hop ? 5 : 6} width="8" height="4" fill="#ffffff" />
      <rect x="5" y={hop ? 4 : 5} width="6" height="1" fill="#ffffff" />
      <rect x="3" y={hop ? 6 : 7} width="1" height="3" fill="#18181b" />
      <rect x="12" y={hop ? 6 : 7} width="1" height="3" fill="#18181b" />

      {/* Mắt & mũi hồng */}
      <rect x="5" y={hop ? 7 : 8} width="1" height="1" fill="#18181b" />
      <rect x="9" y={hop ? 7 : 8} width="1" height="1" fill="#18181b" />
      <rect x="7" y={hop ? 8 : 9} width="1" height="1" fill="#fb7185" />

      {/* Thân thỏ */}
      <rect x="5" y={hop ? 9 : 10} width="7" height="3" fill="#ffffff" />
      <rect x="4" y={hop ? 10 : 11} width="1" height="2" fill="#18181b" />
      <rect x="12" y={hop ? 10 : 11} width="1" height="2" fill="#18181b" />

      {/* Đuôi bông tròn */}
      <rect x="12" y={hop ? 9 : 10} width="2" height="2" fill="#f4f4f5" />

      {/* Chân (bật lên khi nhảy) */}
      <rect x={hop ? 4 : 5} y={hop ? 12 : 13} width="2" height="1" fill="#e4e4e7" />
      <rect x={hop ? 10 : 9} y={hop ? 12 : 13} width="2" height="1" fill="#e4e4e7" />
    </svg>
  );
}

function CatSprite({ state, frame }) {
  const step = state === 'run' && frame % 2 === 1;
  const sleeping = state === 'sleep';
  const scratch = state === 'scratch' && frame % 2 === 1;
  const alert = state === 'alert';

  if (sleeping) {
    return (
      <svg viewBox="0 0 16 16" width="38" height="38" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="3" y="13" width="10" height="2" fill="rgba(0,0,0,0.28)" />
        <rect x="4" y="9" width="8" height="4" fill="#fafafa" />
        <rect x="3" y="10" width="10" height="3" fill="#fafafa" />
        <rect x="4" y="8" width="8" height="1" fill="#18181b" />
        <rect x="3" y="9" width="1" height="4" fill="#18181b" />
        <rect x="12" y="9" width="1" height="4" fill="#18181b" />
        <rect x="4" y="13" width="8" height="1" fill="#18181b" />
        {/* Tai mèo nhỏ */}
        <rect x="4" y="7" width="2" height="1" fill="#18181b" />
        <rect x="9" y="7" width="2" height="1" fill="#18181b" />
        <rect x="5" y="11" width="2" height="1" fill="#27272a" />
        {/* Zzz */}
        <rect x={frame % 2 === 0 ? 11 : 12} y={frame % 2 === 0 ? 5 : 4} width="2" height="1" fill="#e4e4e7" />
        <rect x={frame % 2 === 0 ? 11 : 12} y={frame % 2 === 0 ? 6 : 5} width="1" height="1" fill="#e4e4e7" />
        <rect x={frame % 2 === 0 ? 11 : 12} y={frame % 2 === 0 ? 7 : 6} width="2" height="1" fill="#e4e4e7" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 16 16" width="38" height="38" shapeRendering="crispEdges" aria-hidden="true">
      {alert && (
        <>
          <rect x="7" y="0" width="2" height="2" fill="#f65c5c" />
          <rect x="7" y="3" width="2" height="1" fill="#f65c5c" />
        </>
      )}
      <rect x="3" y="14" width="10" height="1" fill="rgba(0,0,0,0.28)" />

      {/* Tai mèo nhọn */}
      <rect x="4" y={step ? 3 : 4} width="2" height="2" fill="#fafafa" />
      <rect x="10" y={step ? 3 : 4} width="2" height="2" fill="#fafafa" />
      <rect x="4" y={step ? 2 : 3} width="1" height="1" fill="#18181b" />
      <rect x="11" y={step ? 2 : 3} width="1" height="1" fill="#18181b" />
      <rect x="5" y={step ? 4 : 5} width="1" height="1" fill="#fda4af" />
      <rect x="10" y={step ? 4 : 5} width="1" height="1" fill="#fda4af" />

      {/* Đầu mèo */}
      <rect x="4" y={step ? 5 : 6} width="8" height="4" fill="#fafafa" />
      <rect x="3" y={step ? 6 : 7} width="1" height="3" fill="#18181b" />
      <rect x="12" y={step ? 6 : 7} width="1" height="3" fill="#18181b" />
      {/* Mắt & mũi */}
      <rect x="5" y={step ? 7 : 8} width="1" height="1" fill="#18181b" />
      <rect x="10" y={step ? 7 : 8} width="1" height="1" fill="#18181b" />
      <rect x="7" y={step ? 8 : 9} width="2" height="1" fill="#fb7185" />

      {/* Thân mèo */}
      <rect x="5" y={step ? 9 : 10} width="7" height="3" fill="#fafafa" />
      <rect x="4" y={step ? 10 : 11} width="1" height="2" fill="#18181b" />
      <rect x="12" y={step ? 10 : 11} width="1" height="2" fill="#18181b" />

      {/* Đuôi cong vẫy */}
      <rect x="13" y={scratch || step ? 8 : 9} width="1" height="3" fill="#fafafa" />
      <rect x="14" y={scratch || step ? 7 : 8} width="1" height="2" fill="#18181b" />

      {/* Chân chạy 2 nhịp */}
      <rect x={step ? 4 : 5} y="13" width="2" height="1" fill="#18181b" />
      <rect x={step ? 10 : 9} y="13" width="2" height="1" fill="#18181b" />
    </svg>
  );
}

export default function OnekoPet({ variant = 'bunny', zIndex = 9998 }) {
  const petRef = useRef(null);
  const [visual, setVisual] = useState({ state: 'idle', frame: 0, flip: false });

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    let nekoX = Math.max(48, Math.min(window.innerWidth - 64, 64));
    let nekoY = Math.max(48, Math.min(window.innerHeight - 64, 96));
    let mouseX = nekoX;
    let mouseY = nekoY;

    let idleTicks = 0;
    let frameCount = 0;
    let alertTicks = 0;
    let flip = false;
    let curState = 'idle';

    const SPEED = 11;

    const onMove = (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const place = () => {
      if (petRef.current) {
        petRef.current.style.transform = `translate3d(${Math.round(nekoX - 19)}px, ${Math.round(nekoY - 19)}px, 0) scaleX(${flip ? -1 : 1})`;
      }
    };
    place();

    const tick = setInterval(() => {
      frameCount += 1;
      const dx = mouseX - nekoX;
      const dy = mouseY - nekoY;
      const dist = Math.hypot(dx, dy);

      if (dist < 42) {
        // Đã tới gần chuột -> nghỉ, gãi tai rồi ngủ
        idleTicks += 1;
        if (idleTicks > 55) {
          curState = 'sleep';
        } else if (idleTicks > 18 && idleTicks < 30) {
          curState = 'scratch';
        } else {
          curState = 'idle';
        }
        setVisual({ state: curState, frame: frameCount, flip });
        place();
        return;
      }

      // Nếu đang ngủ / đứng yên lâu mà chuột di chuyển -> giật mình '!' 2 nhịp rồi mới chạy
      if (idleTicks > 12 && alertTicks < 2) {
        alertTicks += 1;
        curState = 'alert';
        if (dx < -4) flip = false;
        else if (dx > 4) flip = true;
        setVisual({ state: curState, frame: frameCount, flip });
        place();
        return;
      }

      idleTicks = 0;
      alertTicks = 0;
      curState = 'run';

      if (dx < -4) flip = false;
      else if (dx > 4) flip = true;

      nekoX += (dx / dist) * SPEED;
      nekoY += (dy / dist) * SPEED;
      nekoX = Math.max(20, Math.min(window.innerWidth - 20, nekoX));
      nekoY = Math.max(20, Math.min(window.innerHeight - 20, nekoY));

      setVisual({ state: curState, frame: frameCount, flip });
      place();
    }, 105);

    return () => {
      clearInterval(tick);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <div
      ref={petRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: 38,
        height: 38,
        zIndex,
        pointerEvents: 'none',
        userSelect: 'none',
        transition: 'transform 105ms linear',
        willChange: 'transform',
        filter: 'drop-shadow(0 3px 6px rgba(0, 0, 0, 0.45))'
      }}
    >
      {variant === 'cat' ? (
        <CatSprite state={visual.state} frame={visual.frame} />
      ) : (
        <BunnySprite state={visual.state} frame={visual.frame} />
      )}
    </div>
  );
}
