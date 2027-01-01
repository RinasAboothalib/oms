import React, { useEffect, useRef, useState } from 'react';
import { Building2, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { NavSection } from '../../types/oms';
import { Avatar } from '../common/Avatar';
import { DEMO_PORTRAITS } from '../../data/demoData';

interface TopBarProps {
  activeSection: NavSection;
  onQuickNavigate: (section: NavSection) => void;
  companyName: string;
  pendingLeaveCount: number;
}

const PRIMARY_TABS: Array<{ id: NavSection; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'employees', label: 'Employees' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'leave', label: 'Leave' },
  { id: 'working-hours', label: 'Hours' },
];

const MORE_TABS: Array<{ id: NavSection; label: string }> = [
  { id: 'payroll', label: 'Salary & Payroll' },
  { id: 'announcements', label: 'Announcements' },
  { id: 'reports', label: 'Reports' },
  { id: 'settings', label: 'Settings' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onQuickNavigate,
  companyName,
  pendingLeaveCount,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, []);

  const isInMore = MORE_TABS.some((t) => t.id === activeSection);

  return (
    <header className="px-4 sm:px-6 lg:pl-[92px] lg:pr-7 pt-4 pb-3 flex items-center justify-between gap-4 max-w-[1600px] w-full mx-auto">
      {/* Brand Mark */}
      <button
        type="button"
        onClick={() => onQuickNavigate('overview')}
        className="inline-flex items-center gap-2.5 min-w-0 text-left rounded-[14px]"
      >
        <span className="h-10 w-10 rounded-[13px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)] flex items-center justify-center shrink-0">
          <Building2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block font-display font-bold text-[16px] tracking-[-0.02em] text-[var(--cb-text)] truncate">
            {companyName}
          </span>
          <span className="hidden xl:block text-xs cb-muted whitespace-nowrap">
            Office Management System
          </span>
        </span>
      </button>

      {/* Corbel Centered Glass Pill Navigation */}
      <nav
        aria-label="Primary sections"
        className="hidden lg:flex items-center gap-0.5 rounded-full bg-[var(--cb-glass)] backdrop-blur-md p-1 shadow-[inset_0_0_0_1px_var(--cb-rim)]"
      >
        {PRIMARY_TABS.map((tab) => {
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onQuickNavigate(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`px-3.5 py-2 rounded-full text-[13px] font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-xs'
                  : 'text-[var(--cb-text)] hover:bg-[var(--cb-well)]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.id === 'leave' && pendingLeaveCount > 0 && (
                <span
                  className={`min-w-5 h-4 px-1.5 rounded-full text-[11px] font-bold leading-4 text-center tabular-nums ${
                    active ? 'bg-white/20' : 'bg-[var(--cb-well)]'
                  }`}
                >
                  {pendingLeaveCount}
                </span>
              )}
            </button>
          );
        })}

        <div ref={moreRef} className="relative">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className={`px-3.5 py-2 rounded-full text-[13px] font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
              isInMore
                ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-xs'
                : 'text-[var(--cb-text)] hover:bg-[var(--cb-well)]'
            }`}
          >
            <span>More</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          <AnimatePresence>
            {moreOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.2 }}
                className="cb-float absolute right-0 top-[calc(100%+10px)] z-50 w-56 rounded-[20px] p-1.5"
              >
                {MORE_TABS.map((tab) => {
                  const active = activeSection === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        onQuickNavigate(tab.id);
                        setMoreOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-[14px] text-[13.5px] font-semibold transition-colors ${
                        active
                          ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)]'
                          : 'text-[var(--cb-text)] hover:bg-[var(--cb-well)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </nav>

      {/* Right Zone: Managing Director Profile */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div
          className="h-10 w-10 rounded-full bg-[var(--cb-glass-2)] p-0.5 shadow-[inset_0_0_0_1px_var(--cb-rim)] flex items-center justify-center"
          title="Vikram Menon · Managing Director (Demo)"
        >
          <Avatar src={DEMO_PORTRAITS.director} name="Vikram Menon" initials="VM" size="md" />
        </div>
      </div>
    </header>
  );
};
