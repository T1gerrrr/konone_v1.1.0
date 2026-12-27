import React, { useEffect, useState } from 'react';
import './ProfileTextFx.css';

export const USERNAME_EFFECTS = [
  ['none', 'Mặc định', 'Default'],
  ['typewriter', 'Đánh máy', 'Typewriter'],
  ['sparkle', 'Nhấp nháy', 'Neon Blink'],
  ['rainbow', 'Cầu vồng', 'Rainbow'],
  ['glitch', 'Glitch Cyber', 'Cyber Glitch'],
  ['wave', 'Nhún nhảy', 'Wave Bounce']
];

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Tên hiện ra từng ký tự: mờ -> rõ, trượt lên, có độ trễ so le.
 * `play` = false thì giữ ẩn (chờ người xem bấm qua màn Enter).
 */
export function RevealText({ text, play = true, delay = 0, step = 45 }) {
  const chars = Array.from(String(text || ''));
  return (
    <span className={`fx-reveal ${play ? 'is-playing' : ''}`} aria-label={text}>
      {chars.map((ch, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="fx-reveal-char"
          style={{ animationDelay: `${delay + i * step}ms` }}
        >
          {ch === ' ' ? ' ' : ch}
        </span>
      ))}
    </span>
  );
}

/**
 * Mô tả gõ ra từng chữ như máy đánh chữ, kèm ký tự ngẫu nhiên "giải mã" ở đầu bút.
 */
const GLYPHS = '!<>-_\\/[]{}=+*^?#';

export function TypeText({ text, play = true, delay = 0, speed = 38 }) {
  const full = String(text || '');
  const [count, setCount] = useState(0);
  const [glyph, setGlyph] = useState('');

  useEffect(() => {
    if (!play) {
      setCount(0);
      return undefined;
    }
    if (prefersReducedMotion()) {
      setCount(full.length);
      return undefined;
    }
    let i = 0;
    let timer;
    const start = setTimeout(() => {
      timer = setInterval(() => {
        i += 1;
        setCount(i);
        setGlyph(GLYPHS[Math.floor(Math.random() * GLYPHS.length)]);
        if (i >= full.length) {
          clearInterval(timer);
          setGlyph('');
        }
      }, speed);
    }, delay);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [full, play, delay, speed]);

  const done = count >= full.length;
  return (
    <span className="fx-type" aria-label={full}>
      <span aria-hidden="true">{full.slice(0, count)}</span>
      {!done && glyph && (
        <span aria-hidden="true" className="fx-type-glyph">
          {glyph}
        </span>
      )}
    </span>
  );
}

function TypewriterLoop({ text, play = true, delay = 0 }) {
  const full = String(text || '');
  const [count, setCount] = useState(prefersReducedMotion() ? full.length : 0);

  useEffect(() => {
    if (!play) {
      setCount(0);
      return undefined;
    }
    if (prefersReducedMotion()) {
      setCount(full.length);
      return undefined;
    }
    let i = 0;
    let dir = 1;
    let hold = 0;
    let timer;
    const start = setTimeout(() => {
      timer = setInterval(() => {
        if (hold > 0) {
          hold -= 1;
          return;
        }
        i += dir;
        if (i >= full.length) {
          i = full.length;
          dir = -1;
          hold = 14;
        } else if (i <= 0) {
          i = 0;
          dir = 1;
          hold = 4;
        }
        setCount(i);
      }, 115);
    }, delay);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [full, play, delay]);

  return (
    <span className="fx-name-type" aria-label={full}>
      <span aria-hidden="true">{full.slice(0, count) || '\u00A0'}</span>
      <span className="fx-name-caret" aria-hidden="true">|</span>
    </span>
  );
}

/**
 * Hiển thị tên người dùng theo hiệu ứng đã chọn (none | typewriter | sparkle | rainbow | glitch | wave)
 */
export function NameEffectText({ text, effect = 'none', play = true, delay = 150 }) {
  const full = String(text || '');
  if (effect === 'typewriter') {
    return <TypewriterLoop text={full} play={play} delay={delay} />;
  }
  if (effect === 'sparkle') {
    return <span className="fx-name-sparkle">{full}</span>;
  }
  if (effect === 'rainbow') {
    return <span className="fx-name-rainbow">{full}</span>;
  }
  if (effect === 'glitch') {
    return (
      <span className="fx-name-glitch" data-text={full}>
        {full}
      </span>
    );
  }
  if (effect === 'wave') {
    return (
      <span className="fx-name-wave" aria-label={full}>
        {Array.from(full).map((ch, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="fx-name-wave-ch"
            style={{ animationDelay: `${i * 75}ms` }}
          >
            {ch === ' ' ? '\u00A0' : ch}
          </span>
        ))}
      </span>
    );
  }
  return <RevealText text={full} play={play} delay={delay} />;
}
