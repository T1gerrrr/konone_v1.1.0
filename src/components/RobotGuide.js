import React, { useEffect, useMemo, useRef, useState } from 'react';
import { OnekoPetIcon } from './OnekoPet';
import './RobotGuide.css';

function storageKey(uid, scope) {
  return `konone_robot_guide_dismissed_${scope}_${uid || 'guest'}`;
}

export function BunnyGuideMascot({ happy = false }) {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setFrame((f) => (f + 1) % 2), 620);
    return () => clearInterval(id);
  }, []);

  return (
    <span className="robot-mascot-svg" aria-hidden="true">
      <OnekoPetIcon variant="bunny" size={44} state={happy ? 'run' : 'idle'} frame={frame} />
    </span>
  );
}

/**
 * Linh vật Robot hướng dẫn từng bước.
 * - `steps`: [{ id, title, text, done, targetSelector, actionLabel, onAction }]
 * - Tự động chuyển sang bước tiếp theo khi `done` chuyển từ false -> true.
 * - Có nút "Bỏ qua" để ẩn hoàn toàn robot (lưu localStorage).
 */
export default function RobotGuide({ uid, scope = 'editor', steps = [], L }) {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(storageKey(uid, scope)) === '1';
    } catch {
      return false;
    }
  });

  // Chọn bước đầu tiên chưa hoàn thành làm bước mở đầu
  const firstIncomplete = useMemo(() => {
    const idx = steps.findIndex((s) => !s.done);
    return idx === -1 ? Math.max(0, steps.length - 1) : idx;
  }, [steps]);

  const [stepIndex, setStepIndex] = useState(firstIncomplete);
  const prevDoneRef = useRef(steps.map((s) => Boolean(s.done)));

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(storageKey(uid, scope)) === '1');
    } catch {
      setDismissed(false);
    }
  }, [uid, scope]);

  // Tự động nhảy sang bước kế tiếp khi người dùng vừa hoàn thành bước hiện tại
  useEffect(() => {
    const cur = steps[stepIndex];
    const wasDone = prevDoneRef.current[stepIndex];
    if (cur && cur.done && !wasDone && stepIndex < steps.length - 1) {
      const nextIdx = steps.findIndex((s, i) => i > stepIndex && !s.done);
      setStepIndex(nextIdx !== -1 ? nextIdx : stepIndex + 1);
    }
    prevDoneRef.current = steps.map((s) => Boolean(s.done));
  }, [steps, stepIndex]);

  // Highlight nhẹ vùng mục tiêu khi đổi bước
  useEffect(() => {
    if (dismissed) return undefined;
    const cur = steps[stepIndex];
    if (!cur?.targetSelector) return undefined;
    const el = document.querySelector(cur.targetSelector);
    if (!el) return undefined;
    el.classList.add('robot-guide-highlight');
    return () => {
      el.classList.remove('robot-guide-highlight');
    };
  }, [dismissed, stepIndex, steps]);

  if (dismissed || !steps.length) return null;

  const safeIndex = Math.min(stepIndex, steps.length - 1);
  const step = steps[safeIndex];
  const isLast = safeIndex >= steps.length - 1;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(storageKey(uid, scope), '1');
    } catch {
      // ignore
    }
  };

  const handleFocusTarget = () => {
    if (step.onAction) {
      step.onAction();
      return;
    }
    if (step.targetSelector) {
      const el = document.querySelector(step.targetSelector);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const input = el.querySelector('input, textarea, button');
        if (input && typeof input.focus === 'function') {
          setTimeout(() => input.focus(), 320);
        }
      }
    }
  };

  const handleNext = () => {
    if (isLast) {
      handleDismiss();
    } else {
      setStepIndex((i) => Math.min(steps.length - 1, i + 1));
    }
  };

  return (
    <aside className="robot-guide-wrap" role="dialog" aria-label={L('Thỏ hướng dẫn KonOne', 'KonOne Bunny Guide')}>
      <button
        type="button"
        className="robot-guide-avatar-btn"
        onClick={handleFocusTarget}
        title={L('Đi tới mục đang hướng dẫn', 'Scroll to highlighted section')}
      >
        <BunnyGuideMascot happy={Boolean(step.done || isLast)} />
      </button>

      <div className="robot-guide-bubble">
        <div className="robot-guide-head">
          <div className="robot-guide-badge">
            <span>{L('Thỏ hướng dẫn', 'KonBunny')}</span>
            {steps.length > 1 && (
              <span className="robot-guide-step-count">
                {safeIndex + 1}/{steps.length}
              </span>
            )}
          </div>
          <button
            type="button"
            className="robot-guide-skip"
            onClick={handleDismiss}
          >
            {L('Bỏ qua', 'Skip')}
          </button>
        </div>

        <div className="robot-guide-title">{step.title}</div>
        <p className="robot-guide-text">{step.text}</p>

        <div className="robot-guide-foot">
          {steps.length > 1 ? (
            <div className="robot-guide-dots" aria-hidden="true">
              {steps.map((s, idx) => (
                <span
                  key={s.id || idx}
                  className={`robot-guide-dot ${idx === safeIndex ? 'is-active' : ''} ${s.done ? 'is-done' : ''}`}
                />
              ))}
            </div>
          ) : (
            <span />
          )}

          <div className="robot-guide-btns">
            {(step.actionLabel || step.targetSelector) && (
              <button type="button" className="robot-guide-btn ghost" onClick={handleFocusTarget}>
                {step.actionLabel || L('Đi tới', 'Go to')}
              </button>
            )}
            <button type="button" className="robot-guide-btn primary" onClick={handleNext}>
              {isLast ? L('Hoàn tất', 'Done') : L('Tiếp theo →', 'Next →')}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
