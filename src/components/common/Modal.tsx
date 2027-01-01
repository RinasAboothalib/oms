import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-xl',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(14,24,32,0.34)] backdrop-blur-[6px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="oms-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} cb-float rounded-[24px] overflow-hidden max-h-[90vh] flex flex-col text-[var(--cb-text)]`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[var(--cb-line)]">
          <div>
            <h2 id="oms-modal-title" className="text-base font-display font-bold text-[var(--cb-text)]">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs cb-faint">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="h-8 w-8 rounded-full flex items-center justify-center cb-muted hover:text-[var(--cb-text)] hover:bg-[var(--cb-well)] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};
