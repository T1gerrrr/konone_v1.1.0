import React, { useEffect, useRef, useState } from 'react';

// Thú cưng pixel theo con trỏ chuột (lấy cảm hứng từ Oneko: glreno/oneko)
// Hỗ trợ 6 kiểu: bunny, cat, shiba, fox, panda, ghost
// Dùng SVG pixel-art nội bộ (crispEdges) -> không phụ thuộc link ảnh ngoài, sắc nét mọi màn hình.

export const ONEKO_PETS = [
  { id: 'bunny', nameVi: 'Thỏ Pixel', nameEn: 'Pixel Bunny' },
  { id: 'cat', nameVi: 'Mèo Oneko', nameEn: 'Oneko Cat' },
  { id: 'shiba', nameVi: 'Chó Shiba', nameEn: 'Shiba Inu' },
  { id: 'fox', nameVi: 'Cáo Cam', nameEn: 'Orange Fox' },
  { id: 'panda', nameVi: 'Gấu Trúc', nameEn: 'Panda' },
  { id: 'ghost', nameVi: 'Ma Cute', nameEn: 'Cute Ghost' }
];

export const ONEKO_PET_IDS = ONEKO_PETS.map((p) => p.id);

export function normalizeOnekoVariant(value) {
  return ONEKO_PET_IDS.includes(value) ? value : 'bunny';
}

function ZzzMarks({ frame }) {
  return (
    <>
      <rect x={frame % 2 === 0 ? 11 : 12} y={frame % 2 === 0 ? 5 : 4} width="2" height="1" fill="#e4e4e7" />
      <rect x={frame % 2 === 0 ? 11 : 12} y={frame % 2 === 0 ? 6 : 5} width="1" height="1" fill="#e4e4e7" />
      <rect x={frame % 2 === 0 ? 11 : 12} y={frame % 2 === 0 ? 7 : 6} width="2" height="1" fill="#e4e4e7" />
    </>
  );
}

function AlertMark() {
  return (
    <>
      <rect x="7" y="0" width="2" height="2" fill="#f65c5c" />
      <rect x="7" y="3" width="2" height="1" fill="#f65c5c" />
    </>
  );
}

function BunnySprite({ state, frame, size = 38 }) {
  const hop = state === 'run' && frame % 2 === 1;
  const sleeping = state === 'sleep';
  const scratch = state === 'scratch' && frame % 2 === 1;
  const alert = state === 'alert';

  if (sleeping) {
    return (
      <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="3" y="13" width="10" height="2" fill="rgba(0,0,0,0.28)" />
        <rect x="4" y="9" width="8" height="4" fill="#ffffff" />
        <rect x="3" y="10" width="10" height="3" fill="#ffffff" />
        <rect x="4" y="8" width="8" height="1" fill="#18181b" />
        <rect x="3" y="9" width="1" height="4" fill="#18181b" />
        <rect x="12" y="9" width="1" height="4" fill="#18181b" />
        <rect x="4" y="13" width="8" height="1" fill="#18181b" />
        <rect x="5" y="9" width="3" height="2" fill="#fbcfe8" />
        <rect x="12" y="10" width="2" height="2" fill="#f4f4f5" />
        <rect x="5" y="11" width="2" height="1" fill="#27272a" />
        <ZzzMarks frame={frame} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      {alert && <AlertMark />}
      <rect x="4" y="14" width="8" height="1" fill="rgba(0,0,0,0.28)" />
      <rect x="5" y={hop ? 1 : 2} width="2" height="4" fill="#ffffff" />
      <rect x="6" y={hop ? 2 : 3} width="1" height="3" fill="#f9a8d4" />
      <rect x={scratch ? 10 : 9} y={hop ? 1 : 2} width="2" height="4" fill="#ffffff" />
      <rect x={scratch ? 10 : 9} y={hop ? 2 : 3} width="1" height="3" fill="#f9a8d4" />
      <rect x="5" y={hop ? 0 : 1} width="2" height="1" fill="#18181b" />
      <rect x={scratch ? 10 : 9} y={hop ? 0 : 1} width="2" height="1" fill="#18181b" />
      <rect x="4" y={hop ? 5 : 6} width="8" height="4" fill="#ffffff" />
      <rect x="5" y={hop ? 4 : 5} width="6" height="1" fill="#ffffff" />
      <rect x="3" y={hop ? 6 : 7} width="1" height="3" fill="#18181b" />
      <rect x="12" y={hop ? 6 : 7} width="1" height="3" fill="#18181b" />
      <rect x="5" y={hop ? 7 : 8} width="1" height="1" fill="#18181b" />
      <rect x="9" y={hop ? 7 : 8} width="1" height="1" fill="#18181b" />
      <rect x="7" y={hop ? 8 : 9} width="1" height="1" fill="#fb7185" />
      <rect x="5" y={hop ? 9 : 10} width="7" height="3" fill="#ffffff" />
      <rect x="4" y={hop ? 10 : 11} width="1" height="2" fill="#18181b" />
      <rect x="12" y={hop ? 10 : 11} width="1" height="2" fill="#18181b" />
      <rect x="12" y={hop ? 9 : 10} width="2" height="2" fill="#f4f4f5" />
      <rect x={hop ? 4 : 5} y={hop ? 12 : 13} width="2" height="1" fill="#e4e4e7" />
      <rect x={hop ? 10 : 9} y={hop ? 12 : 13} width="2" height="1" fill="#e4e4e7" />
    </svg>
  );
}

function CatSprite({ state, frame, size = 38 }) {
  const step = state === 'run' && frame % 2 === 1;
  const sleeping = state === 'sleep';
  const scratch = state === 'scratch' && frame % 2 === 1;
  const alert = state === 'alert';

  if (sleeping) {
    return (
      <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="3" y="13" width="10" height="2" fill="rgba(0,0,0,0.28)" />
        <rect x="4" y="9" width="8" height="4" fill="#fafafa" />
        <rect x="3" y="10" width="10" height="3" fill="#fafafa" />
        <rect x="4" y="8" width="8" height="1" fill="#18181b" />
        <rect x="3" y="9" width="1" height="4" fill="#18181b" />
        <rect x="12" y="9" width="1" height="4" fill="#18181b" />
        <rect x="4" y="13" width="8" height="1" fill="#18181b" />
        <rect x="4" y="7" width="2" height="1" fill="#18181b" />
        <rect x="9" y="7" width="2" height="1" fill="#18181b" />
        <rect x="5" y="11" width="2" height="1" fill="#27272a" />
        <ZzzMarks frame={frame} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      {alert && <AlertMark />}
      <rect x="3" y="14" width="10" height="1" fill="rgba(0,0,0,0.28)" />
      <rect x="4" y={step ? 3 : 4} width="2" height="2" fill="#fafafa" />
      <rect x="10" y={step ? 3 : 4} width="2" height="2" fill="#fafafa" />
      <rect x="4" y={step ? 2 : 3} width="1" height="1" fill="#18181b" />
      <rect x="11" y={step ? 2 : 3} width="1" height="1" fill="#18181b" />
      <rect x="5" y={step ? 4 : 5} width="1" height="1" fill="#fda4af" />
      <rect x="10" y={step ? 4 : 5} width="1" height="1" fill="#fda4af" />
      <rect x="4" y={step ? 5 : 6} width="8" height="4" fill="#fafafa" />
      <rect x="3" y={step ? 6 : 7} width="1" height="3" fill="#18181b" />
      <rect x="12" y={step ? 6 : 7} width="1" height="3" fill="#18181b" />
      <rect x="5" y={step ? 7 : 8} width="1" height="1" fill="#18181b" />
      <rect x="10" y={step ? 7 : 8} width="1" height="1" fill="#18181b" />
      <rect x="7" y={step ? 8 : 9} width="2" height="1" fill="#fb7185" />
      <rect x="5" y={step ? 9 : 10} width="7" height="3" fill="#fafafa" />
      <rect x="4" y={step ? 10 : 11} width="1" height="2" fill="#18181b" />
      <rect x="12" y={step ? 10 : 11} width="1" height="2" fill="#18181b" />
      <rect x="13" y={scratch || step ? 8 : 9} width="1" height="3" fill="#fafafa" />
      <rect x="14" y={scratch || step ? 7 : 8} width="1" height="2" fill="#18181b" />
      <rect x={step ? 4 : 5} y="13" width="2" height="1" fill="#18181b" />
      <rect x={step ? 10 : 9} y="13" width="2" height="1" fill="#18181b" />
    </svg>
  );
}

function ShibaSprite({ state, frame, size = 38 }) {
  const step = state === 'run' && frame % 2 === 1;
  const sleeping = state === 'sleep';
  const scratch = state === 'scratch' && frame % 2 === 1;
  const alert = state === 'alert';

  if (sleeping) {
    return (
      <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="3" y="13" width="10" height="2" fill="rgba(0,0,0,0.28)" />
        <rect x="4" y="9" width="8" height="4" fill="#f59e0b" />
        <rect x="3" y="10" width="10" height="3" fill="#f59e0b" />
        <rect x="4" y="11" width="5" height="2" fill="#fef3c7" />
        <rect x="4" y="8" width="8" height="1" fill="#78350f" />
        <rect x="3" y="9" width="1" height="4" fill="#78350f" />
        <rect x="12" y="9" width="1" height="4" fill="#78350f" />
        <rect x="4" y="13" width="8" height="1" fill="#78350f" />
        <rect x="5" y="11" width="2" height="1" fill="#18181b" />
        <ZzzMarks frame={frame} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      {alert && <AlertMark />}
      <rect x="3" y="14" width="10" height="1" fill="rgba(0,0,0,0.28)" />
      {/* Tai Shiba tam giác vàng */}
      <rect x="4" y={step ? 3 : 4} width="2" height="2" fill="#d97706" />
      <rect x="10" y={step ? 3 : 4} width="2" height="2" fill="#d97706" />
      <rect x="5" y={step ? 4 : 5} width="1" height="1" fill="#fef3c7" />
      <rect x="10" y={step ? 4 : 5} width="1" height="1" fill="#fef3c7" />
      {/* Đầu vàng + má kem */}
      <rect x="4" y={step ? 5 : 6} width="8" height="4" fill="#f59e0b" />
      <rect x="4" y={step ? 7 : 8} width="8" height="2" fill="#fef3c7" />
      <rect x="3" y={step ? 6 : 7} width="1" height="3" fill="#78350f" />
      <rect x="12" y={step ? 6 : 7} width="1" height="3" fill="#78350f" />
      {/* Mắt & mũi đen */}
      <rect x="5" y={step ? 6 : 7} width="1" height="1" fill="#18181b" />
      <rect x="10" y={step ? 6 : 7} width="1" height="1" fill="#18181b" />
      <rect x="7" y={step ? 7 : 8} width="2" height="1" fill="#18181b" />
      {/* Khăn cổ đỏ nhỏ */}
      <rect x="5" y={step ? 9 : 10} width="6" height="1" fill="#ef4444" />
      {/* Thân */}
      <rect x="5" y={step ? 10 : 11} width="7" height="2" fill="#f59e0b" />
      <rect x="6" y={step ? 11 : 12} width="4" height="1" fill="#fef3c7" />
      {/* Đuôi cuộn */}
      <rect x="12" y={scratch || step ? 8 : 9} width="2" height="2" fill="#fbbf24" />
      <rect x="13" y={scratch || step ? 8 : 9} width="1" height="1" fill="#fef3c7" />
      {/* Chân */}
      <rect x={step ? 4 : 5} y="13" width="2" height="1" fill="#fef3c7" />
      <rect x={step ? 10 : 9} y="13" width="2" height="1" fill="#fef3c7" />
    </svg>
  );
}

function FoxSprite({ state, frame, size = 38 }) {
  const step = state === 'run' && frame % 2 === 1;
  const sleeping = state === 'sleep';
  const scratch = state === 'scratch' && frame % 2 === 1;
  const alert = state === 'alert';

  if (sleeping) {
    return (
      <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="3" y="13" width="10" height="2" fill="rgba(0,0,0,0.28)" />
        <rect x="4" y="9" width="8" height="4" fill="#ea580c" />
        <rect x="3" y="10" width="10" height="3" fill="#ea580c" />
        <rect x="10" y="10" width="3" height="2" fill="#ffffff" />
        <rect x="4" y="8" width="8" height="1" fill="#431407" />
        <rect x="5" y="11" width="2" height="1" fill="#18181b" />
        <ZzzMarks frame={frame} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      {alert && <AlertMark />}
      <rect x="3" y="14" width="10" height="1" fill="rgba(0,0,0,0.28)" />
      {/* Tai cáo cao chóp đen */}
      <rect x="4" y={step ? 2 : 3} width="2" height="3" fill="#ea580c" />
      <rect x="10" y={step ? 2 : 3} width="2" height="3" fill="#ea580c" />
      <rect x="4" y={step ? 2 : 3} width="2" height="1" fill="#18181b" />
      <rect x="10" y={step ? 2 : 3} width="2" height="1" fill="#18181b" />
      {/* Đầu cáo cam + má trắng */}
      <rect x="4" y={step ? 5 : 6} width="8" height="4" fill="#f97316" />
      <rect x="4" y={step ? 8 : 9} width="3" height="1" fill="#ffffff" />
      <rect x="9" y={step ? 8 : 9} width="3" height="1" fill="#ffffff" />
      <rect x="5" y={step ? 7 : 8} width="1" height="1" fill="#18181b" />
      <rect x="10" y={step ? 7 : 8} width="1" height="1" fill="#18181b" />
      <rect x="7" y={step ? 8 : 9} width="2" height="1" fill="#18181b" />
      {/* Thân cáo */}
      <rect x="5" y={step ? 9 : 10} width="6" height="3" fill="#ea580c" />
      <rect x="6" y={step ? 10 : 11} width="3" height="2" fill="#ffffff" />
      {/* Đuôi xù chóp trắng */}
      <rect x="11" y={scratch || step ? 9 : 10} width="3" height="2" fill="#f97316" />
      <rect x="13" y={scratch || step ? 8 : 9} width="2" height="2" fill="#ffffff" />
      {/* Chân đen */}
      <rect x={step ? 4 : 5} y="13" width="2" height="1" fill="#18181b" />
      <rect x={step ? 9 : 8} y="13" width="2" height="1" fill="#18181b" />
    </svg>
  );
}

function PandaSprite({ state, frame, size = 38 }) {
  const step = state === 'run' && frame % 2 === 1;
  const sleeping = state === 'sleep';
  const alert = state === 'alert';

  if (sleeping) {
    return (
      <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
        <rect x="3" y="13" width="10" height="2" fill="rgba(0,0,0,0.28)" />
        <rect x="4" y="9" width="8" height="4" fill="#ffffff" />
        <rect x="3" y="10" width="10" height="3" fill="#ffffff" />
        <rect x="4" y="8" width="2" height="2" fill="#18181b" />
        <rect x="9" y="8" width="2" height="2" fill="#18181b" />
        <rect x="8" y="10" width="4" height="3" fill="#18181b" />
        <rect x="5" y="11" width="2" height="1" fill="#18181b" />
        <ZzzMarks frame={frame} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      {alert && <AlertMark />}
      <rect x="3" y="14" width="10" height="1" fill="rgba(0,0,0,0.28)" />
      {/* Tai tròn đen */}
      <rect x="3" y={step ? 3 : 4} width="2" height="2" fill="#18181b" />
      <rect x="11" y={step ? 3 : 4} width="2" height="2" fill="#18181b" />
      {/* Đầu trắng */}
      <rect x="4" y={step ? 4 : 5} width="8" height="5" fill="#ffffff" />
      <rect x="3" y={step ? 5 : 6} width="1" height="3" fill="#18181b" />
      <rect x="12" y={step ? 5 : 6} width="1" height="3" fill="#18181b" />
      {/* Quầng mắt gấu trúc */}
      <rect x="5" y={step ? 6 : 7} width="2" height="2" fill="#18181b" />
      <rect x="9" y={step ? 6 : 7} width="2" height="2" fill="#18181b" />
      <rect x="5" y={step ? 6 : 7} width="1" height="1" fill="#ffffff" />
      <rect x="10" y={step ? 6 : 7} width="1" height="1" fill="#ffffff" />
      {/* Mũi */}
      <rect x="7" y={step ? 8 : 9} width="2" height="1" fill="#18181b" />
      {/* Vai đen + bụng trắng */}
      <rect x="4" y={step ? 9 : 10} width="8" height="2" fill="#18181b" />
      <rect x="5" y={step ? 11 : 12} width="6" height="1" fill="#ffffff" />
      {/* Chân đen */}
      <rect x={step ? 4 : 5} y="13" width="2" height="1" fill="#18181b" />
      <rect x={step ? 10 : 9} y="13" width="2" height="1" fill="#18181b" />
    </svg>
  );
}

function GhostSprite({ state, frame, size = 38 }) {
  const bob = frame % 2 === 1;
  const sleeping = state === 'sleep';
  const alert = state === 'alert';
  const dy = bob ? -1 : 0;

  return (
    <svg viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      {alert && <AlertMark />}
      <rect x="4" y="14" width="8" height="1" fill="rgba(0,0,0,0.22)" />
      {/* Thân ma trắng xanh nhẹ lơ lửng */}
      <rect x="5" y={3 + dy} width="6" height="1" fill="#e0f2fe" />
      <rect x="4" y={4 + dy} width="8" height="7" fill="#f8fafc" />
      <rect x="3" y={5 + dy} width="1" height="6" fill="#cbd5e1" />
      <rect x="12" y={5 + dy} width="1" height="6" fill="#cbd5e1" />
      {/* Đuôi lượn sóng */}
      <rect x="4" y={11 + dy} width="2" height={bob ? 2 : 1} fill="#f8fafc" />
      <rect x="7" y={11 + dy} width="2" height={bob ? 1 : 2} fill="#f8fafc" />
      <rect x="10" y={11 + dy} width="2" height={bob ? 2 : 1} fill="#f8fafc" />
      {/* Mắt & má hồng */}
      {sleeping ? (
        <>
          <rect x="5" y={7 + dy} width="2" height="1" fill="#1e293b" />
          <rect x="9" y={7 + dy} width="2" height="1" fill="#1e293b" />
          <ZzzMarks frame={frame} />
        </>
      ) : (
        <>
          <rect x="5" y={6 + dy} width="2" height="2" fill="#0f172a" />
          <rect x="9" y={6 + dy} width="2" height="2" fill="#0f172a" />
          <rect x="4" y={8 + dy} width="1" height="1" fill="#fda4af" />
          <rect x="11" y={8 + dy} width="1" height="1" fill="#fda4af" />
        </>
      )}
    </svg>
  );
}

export function OnekoPetIcon({ variant = 'bunny', size = 22, state = 'idle', frame = 0 }) {
  switch (normalizeOnekoVariant(variant)) {
    case 'cat':
      return <CatSprite state={state} frame={frame} size={size} />;
    case 'shiba':
      return <ShibaSprite state={state} frame={frame} size={size} />;
    case 'fox':
      return <FoxSprite state={state} frame={frame} size={size} />;
    case 'panda':
      return <PandaSprite state={state} frame={frame} size={size} />;
    case 'ghost':
      return <GhostSprite state={state} frame={frame} size={size} />;
    case 'bunny':
    default:
      return <BunnySprite state={state} frame={frame} size={size} />;
  }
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
      <OnekoPetIcon variant={variant} size={38} state={visual.state} frame={visual.frame} />
    </div>
  );
}
