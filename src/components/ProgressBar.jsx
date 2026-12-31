import { motion, useReducedMotion } from 'framer-motion';

export default function ProgressBar({ value, color = '#FFD43B', label, delay = 0, className = '' }) {
  const reduce = useReducedMotion();
  const percent = Math.min(100, Math.max(0, Number(value) || 0));

  return (
    <div
      className={`progress-track ${className}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      style={{ '--accent': color }}
    >
      <motion.div
        className="progress-fill"
        initial={reduce ? false : { width: 0 }}
        animate={{ width: `${percent}%` }}
        transition={
          reduce
            ? { duration: 0 }
            : { type: 'spring', stiffness: 140, damping: 22, delay }
        }
        style={{ minWidth: percent > 0 ? 10 : 0 }}
      />
    </div>
  );
}
