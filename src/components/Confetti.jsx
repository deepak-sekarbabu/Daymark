import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';

const PARTICLE_COLORS = ['#FFD43B', '#FF8A75', '#3DD9BC', '#B49CFF', '#7CCBFF', '#FFA3C7'];

export function useConfetti() {
  const reduce = useReducedMotion();
  const [bursts, setBursts] = useState([]);
  const timers = useRef(new Set());

  useEffect(
    () => () => {
      timers.current.forEach((timer) => clearTimeout(timer));
      timers.current.clear();
    },
    [],
  );

  const burst = useCallback(
    (x, y, accent) => {
      if (reduce) return;
      const id = `${Date.now()}-${Math.random()}`;
      const palette = accent ? [accent, ...PARTICLE_COLORS] : PARTICLE_COLORS;
      const pieces = Array.from({ length: 14 }, (_, index) => {
        const angle = (Math.PI * 2 * index) / 14 + (Math.random() - 0.5) * 0.5;
        const distance = 36 + Math.random() * 44;
        return {
          dx: Math.cos(angle) * distance,
          dy: Math.sin(angle) * distance - 18,
          rotate: (Math.random() * 2 - 1) * 170,
          size: 5 + Math.random() * 5,
          color: palette[index % palette.length],
          round: index % 3 === 0,
          delay: Math.random() * 0.04,
        };
      });
      setBursts((current) => [...current.slice(-5), { id, x, y, pieces }]);
      const timer = setTimeout(() => {
        setBursts((current) => current.filter((item) => item.id !== id));
        timers.current.delete(timer);
      }, 900);
      timers.current.add(timer);
    },
    [reduce],
  );

  const burstFromElement = useCallback(
    (element, accent) => {
      if (!element) return;
      const rect = element.getBoundingClientRect();
      burst(rect.left + rect.width / 2, rect.top + rect.height / 2, accent);
    },
    [burst],
  );

  return { bursts, burst, burstFromElement };
}

export function ConfettiLayer({ bursts }) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[95] overflow-hidden" aria-hidden="true">
      {bursts.map((item) => (
        <div key={item.id} className="absolute" style={{ left: item.x, top: item.y }}>
          {item.pieces.map((piece, index) => (
            <motion.span
              key={index}
              className="absolute block"
              style={{
                width: piece.size,
                height: piece.round ? piece.size : piece.size * 1.7,
                borderRadius: piece.round ? 999 : 2,
                background: piece.color,
                border: '1.5px solid #1C1B2E',
              }}
              initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.7 }}
              animate={{
                x: piece.dx,
                y: piece.dy + 30,
                opacity: 0,
                rotate: piece.rotate,
                scale: 1,
              }}
              transition={{
                duration: 0.72,
                delay: piece.delay,
                ease: [0.15, 0.75, 0.3, 1],
              }}
            />
          ))}
        </div>
      ))}
    </div>,
    document.body,
  );
}
