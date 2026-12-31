/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';

export interface TouchMoveInput {
  /** -1 = left, +1 = right */
  x: number;
  /** -1 = backward, +1 = forward */
  y: number;
}

export interface TouchLookDelta {
  dx: number;
  dy: number;
}

interface TouchControlsProps {
  moveRef: React.MutableRefObject<TouchMoveInput>;
  lookDeltaRef: React.MutableRefObject<TouchLookDelta>;
}

const DEADZONE = 0.08;
const MAX_LOOK_STEP = 75;

/**
 * Multi-touch mobile/iPad controls hardened for iOS/iPadOS Safari:
 * - Safe pointer-capture with lostpointercapture, window blur, and visibilitychange resets
 * - Clamped look deltas to prevent camera jump glitches when Safari drops a frame
 * - Zero backdrop-blur filters for silky 60 FPS WebGL compositing
 */
export function TouchControls({ moveRef, lookDeltaRef }: TouchControlsProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0, maxR: 42 });

  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });

  const setKnobOffset = (ox: number, oy: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
    }
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    moveRef.current.x = 0;
    moveRef.current.y = 0;
    if (knobRef.current) {
      knobRef.current.style.transition = 'transform 140ms ease-out';
    }
    setKnobOffset(0, 0);
  };

  const resetLook = () => {
    lookPointerId.current = null;
  };

  useEffect(() => {
    const move = moveRef.current;
    const look = lookDeltaRef.current;

    // Global safety net so iOS multitasking, dock swipes, or missed pointerup never stick controls
    const onGlobalUp = (e: PointerEvent) => {
      if (joyPointerId.current !== null && e.pointerId === joyPointerId.current) {
        resetJoystick();
      }
      if (lookPointerId.current !== null && e.pointerId === lookPointerId.current) {
        resetLook();
      }
    };
    const onGlobalReset = () => {
      resetJoystick();
      resetLook();
      look.dx = 0;
      look.dy = 0;
    };

    window.addEventListener('pointerup', onGlobalUp, { passive: true });
    window.addEventListener('pointercancel', onGlobalUp, { passive: true });
    window.addEventListener('blur', onGlobalReset);
    document.addEventListener('visibilitychange', onGlobalReset);

    return () => {
      window.removeEventListener('pointerup', onGlobalUp);
      window.removeEventListener('pointercancel', onGlobalUp);
      window.removeEventListener('blur', onGlobalReset);
      document.removeEventListener('visibilitychange', onGlobalReset);
      move.x = 0;
      move.y = 0;
      look.dx = 0;
      look.dy = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moveRef, lookDeltaRef]);

  const updateJoystick = (clientX: number, clientY: number) => {
    const { x: ox, y: oy, maxR } = joyOrigin.current;
    let dx = clientX - ox;
    let dy = clientY - oy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxR) {
      const s = maxR / dist;
      dx *= s;
      dy *= s;
    }

    setKnobOffset(dx, dy);

    const nx = dx / maxR;
    const ny = -dy / maxR; // screen up (-dy) -> forward (+1)
    const mag = Math.hypot(nx, ny);

    if (mag < DEADZONE) {
      moveRef.current.x = 0;
      moveRef.current.y = 0;
    } else {
      const scaled = Math.min(1, (mag - DEADZONE) / (1 - DEADZONE));
      moveRef.current.x = (nx / mag) * scaled;
      moveRef.current.y = (ny / mag) * scaled;
    }
  };

  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!baseRef.current) return;
    // Allow reclaiming if a previous pointer went stale
    joyPointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore Safari capture errors safely; global pointerup still tracks release
    }

    const rect = baseRef.current.getBoundingClientRect();
    const maxR = Math.max(34, rect.width * 0.36);
    joyOrigin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      maxR,
    };

    if (knobRef.current) {
      knobRef.current.style.transition = 'none';
    }
    updateJoystick(e.clientX, e.clientY);
  };

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.preventDefault();
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const onJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.stopPropagation();
    resetJoystick();
  };

  const onLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.pointerId === joyPointerId.current) return;
    if (lookPointerId.current !== null && lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = e.pointerId;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore Safari capture errors safely
    }
  };

  const onLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    e.preventDefault();
    e.stopPropagation();
    const rawDx = e.clientX - lastLookPos.current.x;
    const rawDy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };

    // Clamp single-step deltas so Safari touch-jump events never spin the camera abruptly
    const dx = Math.max(-MAX_LOOK_STEP, Math.min(MAX_LOOK_STEP, rawDx));
    const dy = Math.max(-MAX_LOOK_STEP, Math.min(MAX_LOOK_STEP, rawDy));
    lookDeltaRef.current.dx += dx;
    lookDeltaRef.current.dy += dy;
  };

  const onLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    e.stopPropagation();
    resetLook();
  };

  return (
    <div
      style={{ touchAction: 'none' }}
      className="pointer-events-none fixed inset-0 z-20 select-none"
    >
      {/* Right-side invisible touch-drag area for camera rotation */}
      <div
        style={{ touchAction: 'none' }}
        onPointerDown={onLookDown}
        onPointerMove={onLookMove}
        onPointerUp={onLookUp}
        onPointerCancel={onLookUp}
        onLostPointerCapture={onLookUp}
        className="pointer-events-auto absolute inset-y-0 right-0 w-[56%] touch-none"
      />

      {/* Subtle look-direction ring indicator in bottom-right corner */}
      <div
        style={{
          right: 'max(1.25rem, calc(env(safe-area-inset-right) + 0.75rem))',
          bottom: 'max(1.25rem, calc(env(safe-area-inset-bottom) + 0.75rem))',
        }}
        className="pointer-events-none absolute flex h-24 w-24 items-center justify-center rounded-full border border-white/30 bg-black/20 sm:h-28 sm:w-28"
      >
        <svg
          viewBox="0 0 64 64"
          className="h-14 w-14 text-white/65 sm:h-16 sm:w-16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M26 14l6-6 6 6" />
          <path d="M26 50l6 6 6-6" />
          <path d="M14 26l-6 6 6 6" />
          <path d="M50 26l6 6-6 6" />
          <circle cx="32" cy="32" r="5" fill="currentColor" stroke="none" opacity="0.7" />
        </svg>
      </div>

      {/* Bottom-left virtual joystick pad (larger hit target than visual base) */}
      <div
        style={{
          touchAction: 'none',
          left: 'max(1rem, calc(env(safe-area-inset-left) + 0.5rem))',
          bottom: 'max(1rem, calc(env(safe-area-inset-bottom) + 0.5rem))',
        }}
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
        onLostPointerCapture={onJoyUp}
        className="pointer-events-auto absolute flex h-36 w-36 touch-none items-center justify-center sm:h-40 sm:w-40"
      >
        <div
          ref={baseRef}
          className="relative flex h-28 w-28 items-center justify-center rounded-full border border-white/40 bg-black/30 shadow-lg sm:h-32 sm:w-32"
        >
          {/* Subtle cardinal direction ticks */}
          <span className="absolute top-2 h-0 w-0 border-x-[5px] border-b-[6px] border-x-transparent border-b-white/50" />
          <span className="absolute bottom-2 h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent border-t-white/50" />
          <span className="absolute left-2 h-0 w-0 border-y-[5px] border-r-[6px] border-y-transparent border-r-white/50" />
          <span className="absolute right-2 h-0 w-0 border-y-[5px] border-l-[6px] border-y-transparent border-l-white/50" />

          {/* Tactile thumb knob */}
          <div
            ref={knobRef}
            className="h-12 w-12 rounded-full border border-white/80 bg-white/65 shadow-md will-change-transform sm:h-14 sm:w-14"
          />
        </div>
      </div>
    </div>
  );
}
