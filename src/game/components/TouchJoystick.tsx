import { useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';

interface TouchJoystickProps {
  onVectorChange: (vec: { x: number; y: number }) => void;
  onActionPress?: () => void;
  actionLabel?: string | null;
}

export function TouchJoystick({
  onVectorChange,
  onActionPress,
  actionLabel,
}: TouchJoystickProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);
  const maxRadius = 34;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    onVectorChange({ x: dx / maxRadius, y: dy / maxRadius });
  };

  const reset = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onVectorChange({ x: 0, y: 0 });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex items-end justify-between px-4 sm:px-6 lg:hidden">
      {/* Virtual Thumbstick */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          activePointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          reset();
        }}
        onPointerCancel={reset}
        className="pointer-events-auto relative w-24 h-24 rounded-full bg-white/90 dark:bg-[#191628]/90 border-2 border-[#D8CEFF] dark:border-[#392E63] shadow-lg touch-none flex items-center justify-center"
        aria-label="Virtual movement joystick"
      >
        <div
          className="w-10 h-10 rounded-full bg-[#6D4AFF] border-2 border-white shadow-md transition-transform duration-75"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Nearby Interactive Action Button */}
      {actionLabel && onActionPress && (
        <button
          type="button"
          onClick={onActionPress}
          className="pointer-events-auto h-12 px-4 rounded-2xl bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-xs font-bold shadow-lg inline-flex items-center gap-2 border border-white/25 cursor-pointer active:scale-95 transition-transform"
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span className="max-w-[160px] truncate">{actionLabel}</span>
        </button>
      )}
    </div>
  );
}
