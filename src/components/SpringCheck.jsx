import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';

export default function SpringCheck({ checked, color = '#FFD43B', size = 'md' }) {
  const box = size === 'sm' ? 'h-5 w-5 rounded-md' : 'h-6 w-6 rounded-lg';
  return (
    <span
      aria-hidden="true"
      className={`relative flex flex-none items-center justify-center border-2 border-line text-on-accent ${box}`}
      style={{ background: checked ? color : 'var(--surface)' }}
    >
      <AnimatePresence initial={false}>
        {checked ? (
          <motion.span
            key="check"
            className="flex"
            initial={{ scale: 0, rotate: -24 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 24 }}
          >
            <Check size={size === 'sm' ? 13 : 16} strokeWidth={3.6} />
          </motion.span>
        ) : null}
      </AnimatePresence>
    </span>
  );
}
