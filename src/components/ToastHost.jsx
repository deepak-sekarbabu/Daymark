import { AnimatePresence, motion } from 'framer-motion';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { useApp } from '../state/AppContext';

const TONES = {
  success: { Icon: CircleCheck, color: '#3DD9BC' },
  error: { Icon: CircleAlert, color: '#FF8A75' },
  info: { Icon: Info, color: '#FFD43B' },
};

export default function ToastHost() {
  const { toast, dismissToast } = useApp();
  const tone = toast ? (TONES[toast.tone] ?? TONES.success) : TONES.success;
  const Icon = tone.Icon;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex justify-center px-4 md:bottom-6 md:justify-end md:px-6"
      aria-live="polite"
      aria-atomic="true"
    >
      <AnimatePresence>
        {toast ? (
          <motion.div
            key={toast.id}
            role="status"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl border-2 px-4 py-3 shadow-pop"
            style={{ background: 'var(--ink)', color: 'var(--bg)', borderColor: 'var(--ink)' }}
          >
            <Icon
              size={20}
              strokeWidth={2.5}
              aria-hidden="true"
              className="mt-0.5 flex-none"
              style={{ color: tone.color }}
            />
            <p className="flex-1 text-sm font-semibold leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="toast-dismiss -mr-1 -mt-1 flex h-8 w-8 flex-none items-center justify-center rounded-full opacity-80 transition hover:opacity-100"
              style={{ color: 'var(--bg)' }}
            >
              <X size={16} strokeWidth={2.6} />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
