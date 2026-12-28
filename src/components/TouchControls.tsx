import React, { useRef, useState } from 'react';
import { Vec2 } from '../game/types';

interface TouchControlsProps {
  onMoveVector: (vec: Vec2) => void;
  onInteract: () => void;
  interactLabel?: string;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onMoveVector,
  onInteract,
  interactLabel,
}) => {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState<Vec2>({ x: 0, y: 0 });
  const activeTouchId = useRef<number | null>(null);

  const updateFromPoint = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 14;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMoveVector({ x: dx / maxR, y: dy / maxR });
  };

  const reset = () => {
    activeTouchId.current = null;
    setKnob({ x: 0, y: 0 });
    onMoveVector({ x: 0, y: 0 });
  };

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 18,
        left: 18,
        right: 18,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        pointerEvents: 'none',
        zIndex: 25,
      }}
    >
      {/* Virtual Joystick */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          activeTouchId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromPoint(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activeTouchId.current === e.pointerId) {
            updateFromPoint(e.clientX, e.clientY);
          }
        }}
        onPointerUp={reset}
        onPointerCancel={reset}
        style={{
          width: 110,
          height: 110,
          borderRadius: '50%',
          background: 'rgba(15, 23, 42, 0.55)',
          border: '2px solid rgba(250, 204, 21, 0.65)',
          position: 'relative',
          pointerEvents: 'auto',
          touchAction: 'none',
        }}
      >
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: '50%',
            background: '#f97316',
            border: '2px solid #fef08a',
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`,
          }}
        />
      </div>

      {/* Interact Button */}
      <button
        onClick={onInteract}
        className="btn-primary"
        style={{
          pointerEvents: 'auto',
          borderRadius: 999,
          padding: '16px 22px',
          fontSize: 14,
          boxShadow: '0 4px 16px rgba(0,0,0,0.6)',
          opacity: interactLabel ? 1 : 0.45,
        }}
      >
        {interactLabel ? interactLabel : 'INTERACT'}
      </button>
    </div>
  );
};
