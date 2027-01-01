import React from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  CalendarClock,
  Clock3,
  Wallet,
  Megaphone,
  BarChart3,
  Settings,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { NavSection } from '../../types/oms';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenMobile: () => void;
  pendingLeaveCount: number;
}

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'employees', label: 'Employees', icon: Users },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'leave', label: 'Leave Management', icon: CalendarClock },
  { id: 'working-hours', label: 'Working Hours', icon: Clock3 },
  { id: 'payroll', label: 'Salary & Payroll', icon: Wallet },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  onOpenMobile,
  pendingLeaveCount,
}) => {
  const handleSelect = (id: NavSection) => {
    onSelectSection(id);
    onCloseMobile();
  };

  return (
    <>
      {/* Corbel Floating Vertical Dock (Desktop lg+) */}
      <div className="hidden lg:flex fixed left-5 top-0 bottom-0 z-40 items-center pointer-events-none">
        <motion.nav
          aria-label="Workspace dock navigation"
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-auto flex flex-col gap-1 rounded-full bg-[var(--cb-dock)] p-2 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,20,30,0.5)] backdrop-blur-md border border-white/10"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className="cb-dock-btn"
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                {item.id === 'leave' && pendingLeaveCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 h-4 min-w-4 px-1 rounded-full bg-[var(--cb-coral)] text-[#14202a] text-[10px] font-bold leading-4 text-center">
                    {pendingLeaveCount}
                  </span>
                )}
                <span className="cb-tipr">{item.label}</span>
              </button>
            );
          })}
        </motion.nav>
      </div>

      {/* Corbel Mobile Floating Bottom Dock (< lg) */}
      <div className="lg:hidden fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 pointer-events-none">
        <nav
          aria-label="Mobile dock navigation"
          className="pointer-events-auto flex items-center gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-14px_rgba(10,20,30,0.55)] border border-white/10"
        >
          {(['overview', 'employees', 'attendance', 'leave'] as NavSection[]).map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className="cb-dock-btn"
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                {id === 'leave' && pendingLeaveCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 h-4 min-w-4 px-1 rounded-full bg-[var(--cb-coral)] text-[#14202a] text-[10px] font-bold leading-4 text-center">
                    {pendingLeaveCount}
                  </span>
                )}
              </button>
            );
          })}

          <span className="mx-1 my-2 w-px h-5 bg-white/15" aria-hidden="true" />

          <button
            type="button"
            onClick={() => (mobileOpen ? onCloseMobile() : onOpenMobile())}
            aria-label="More pages"
            aria-expanded={mobileOpen}
            className="cb-dock-btn"
          >
            <MoreHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </nav>
      </div>

      {/* Mobile More Sheet */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px] lg:hidden"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="All modules"
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.25 }}
              className="cb-float fixed inset-x-3 bottom-20 z-50 mx-auto max-w-sm rounded-[24px] p-2.5 text-[var(--cb-text)] lg:hidden max-h-[70vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between px-3 py-1.5">
                <span className="font-display font-bold text-sm">All Modules</span>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close menu"
                  className="h-8 w-8 rounded-full flex items-center justify-center cb-muted hover:bg-[var(--cb-well)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ul className="space-y-0.5 mt-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[14px] text-sm font-semibold transition-colors ${
                          active
                            ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)]'
                            : 'hover:bg-[var(--cb-well)]'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="h-4 w-4" />
                          <span>{item.label}</span>
                        </span>
                        {item.id === 'leave' && pendingLeaveCount > 0 && (
                          <span className="text-xs font-mono tabular-nums opacity-80">
                            {pendingLeaveCount}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
