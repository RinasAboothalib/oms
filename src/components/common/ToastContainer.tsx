import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ToastNotice } from '../../types/oms';

interface ToastContainerProps {
  toasts: ToastNotice[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-[80] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const isSuccess = toast.tone === 'success';
          const isError = toast.tone === 'error';
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto cb-float rounded-[16px] px-4 py-3 flex items-start gap-3 text-sm"
            >
              {isSuccess ? (
                <CheckCircle2
                  className="h-4.5 w-4.5 shrink-0 mt-0.5"
                  style={{ color: 'var(--cb-up)' }}
                />
              ) : isError ? (
                <AlertCircle
                  className="h-4.5 w-4.5 shrink-0 mt-0.5"
                  style={{ color: 'var(--cb-down)' }}
                />
              ) : (
                <Info
                  className="h-4.5 w-4.5 shrink-0 mt-0.5"
                  style={{ color: 'var(--cb-primary-ink)' }}
                />
              )}
              <span className="flex-1 text-[13px] font-medium text-[var(--cb-text)] leading-snug">
                {toast.message}
              </span>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="cb-faint hover:text-[var(--cb-text)] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
