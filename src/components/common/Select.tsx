import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

interface SelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: Array<SelectOption<T>>;
  ariaLabel?: string;
  placeholder?: string;
  variant?: 'pill' | 'field';
  icon?: React.ReactNode;
  className?: string;
  menuMinWidth?: number;
}

export function Select<T extends string = string>({
  value,
  onChange,
  options,
  ariaLabel,
  placeholder = 'Select...',
  variant = 'pill',
  icon,
  className = '',
  menuMinWidth = 190,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estimatedHeight = Math.min(264, options.length * 38 + 14);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const width = Math.max(rect.width, menuMinWidth);
    const clampedLeft = Math.min(
      Math.max(12, rect.left),
      Math.max(12, window.innerWidth - width - 12)
    );

    setCoords({
      top: openUpward ? rect.top - 8 : rect.bottom + 8,
      left: clampedLeft,
      width,
      openUpward,
    });
  }, [menuMinWidth, options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleScrollOrResize = () => updatePosition();

    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, updatePosition]);

  const handleOpen = () => {
    if (open) {
      setOpen(false);
    } else {
      setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
      setOpen(true);
    }
  };

  const handleSelect = (optionValue: T) => {
    onChange(optionValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!open) {
      if (
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'Enter' ||
        event.key === ' '
      ) {
        event.preventDefault();
        setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
        setOpen(true);
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % options.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const chosen = options[activeIndex];
      if (chosen) handleSelect(chosen.value);
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  const portalRoot =
    typeof document !== 'undefined'
      ? (document.querySelector('.cb') ?? document.body)
      : null;

  const baseTriggerClass =
    variant === 'pill'
      ? 'h-[40px] rounded-full px-4'
      : 'h-[40px] w-full rounded-[14px] px-3.5';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        onClick={handleOpen}
        onKeyDown={handleKeyDown}
        className={`group inline-flex items-center justify-between gap-2.5 text-[13.5px] font-medium text-[var(--cb-text)] transition-all duration-150 cursor-pointer whitespace-nowrap select-none focus:outline-none ${baseTriggerClass} ${
          open
            ? 'bg-[var(--cb-glass-3)] border border-[var(--cb-text)]/35 ring-2 ring-[var(--cb-primary)]/18 shadow-[0_4px_12px_-6px_rgba(15,23,42,0.18)]'
            : 'bg-[var(--cb-glass-2)] border border-[var(--cb-line-2)] hover:bg-[var(--cb-glass-3)] hover:border-[var(--cb-text)]/25 shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
        } ${className}`}
      >
        <span className="inline-flex items-center gap-2 min-w-0 truncate">
          {icon && <span className="cb-faint shrink-0 flex items-center">{icon}</span>}
          <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 cb-faint transition-transform duration-200 ${
            open ? 'rotate-180 text-[var(--cb-text)]' : 'group-hover:text-[var(--cb-text)]'
          }`}
          aria-hidden="true"
        />
      </button>

      {portalRoot &&
        createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.ul
                ref={menuRef}
                role="listbox"
                aria-label={ariaLabel}
                initial={{ opacity: 0, y: coords.openUpward ? 6 : -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: coords.openUpward ? 4 : -4, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  width: coords.width,
                  transform: coords.openUpward ? 'translateY(-100%)' : undefined,
                  zIndex: 70,
                }}
                className="cb-float rounded-[16px] p-1.5 max-h-[264px] overflow-y-auto focus:outline-none space-y-0.5"
              >
                {options.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === activeIndex;
                  return (
                    <li
                      key={opt.value}
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelect(opt.value);
                      }}
                      className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-[11px] text-[13px] transition-colors cursor-pointer select-none ${
                        isSelected
                          ? 'bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)] font-semibold'
                          : isHighlighted
                            ? 'bg-[var(--cb-well)] text-[var(--cb-text)] font-medium'
                            : 'text-[var(--cb-text)] font-medium hover:bg-[var(--cb-well)]'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-[var(--cb-primary-ink)]"
                          aria-hidden="true"
                        />
                      )}
                    </li>
                  );
                })}
              </motion.ul>
            )}
          </AnimatePresence>,
          portalRoot
        )}
    </>
  );
}
