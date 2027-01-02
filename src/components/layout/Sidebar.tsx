import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  UserCircle2,
  MoreHorizontal,
  ChevronRight,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isAdminRole, isSuperAdminRole, type AppRole, type NavSection } from '../../types/oms';

interface SidebarProps {
  role: AppRole;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenMobile: () => void;
  pendingLeaveCount: number;
  onExpandedChange?: (expanded: boolean) => void;
}

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  superAdminOnly?: boolean;
}

const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'employees', label: 'Employees', icon: Users, adminOnly: true },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  { id: 'leave', label: 'Leave Management', icon: CalendarClock },
  { id: 'working-hours', label: 'Working Hours', icon: Clock3 },
  { id: 'payroll', label: 'Salary & Payroll', icon: Wallet },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
  { id: 'reports', label: 'Reports', icon: BarChart3, adminOnly: true },
  { id: 'admin-management', label: 'Admin Management', icon: ShieldCheck, superAdminOnly: true },
  { id: 'profile', label: 'My Profile', icon: UserCircle2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  role,
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  onOpenMobile,
  pendingLeaveCount,
  onExpandedChange,
}) => {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const dockRef = useRef<HTMLElement>(null);

  const navItems = useMemo(
    () =>
      ALL_NAV_ITEMS.filter((item) => {
        if (item.superAdminOnly) return isSuperAdminRole(role);
        if (item.adminOnly) return isAdminRole(role);
        return true;
      }),
    [role]
  );

  const mobilePrimaryIds = useMemo<NavSection[]>(
    () =>
      isAdminRole(role)
        ? ['overview', 'employees', 'attendance', 'leave']
        : ['overview', 'attendance', 'leave', 'profile'],
    [role]
  );

  const expanded = hovered || pinned;

  useEffect(() => {
    onExpandedChange?.(expanded);
  }, [expanded, onExpandedChange]);

  useEffect(() => {
    if (!pinned) return;
    const handleOutside = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setPinned(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [pinned]);

  const handleSelect = (id: NavSection) => {
    onSelectSection(id);
    onCloseMobile();
  };

  return (
    <>
      {/* Floating Expandable Vertical Dock (Desktop lg+) */}
      <div className="hidden lg:flex fixed left-5 top-0 bottom-0 z-40 items-center pointer-events-none">
        <motion.nav
          ref={dockRef}
          aria-label="Workspace dock navigation"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPinned((prev) => !prev);
            }
          }}
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{
            opacity: 1,
            scale: 1,
            width: expanded ? 236 : 58,
            borderRadius: expanded ? 28 : 30,
          }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className={`pointer-events-auto flex flex-col gap-1 bg-[var(--cb-dock)] p-2 text-[var(--cb-on-dock)] backdrop-blur-xl border border-white/10 overflow-hidden ${
            expanded
              ? 'shadow-[0_24px_48px_-14px_rgba(10,20,30,0.58)]'
              : 'shadow-[0_20px_40px_-18px_rgba(10,20,30,0.5)]'
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                title={!expanded ? item.label : undefined}
                className={`group relative flex items-center h-[42px] w-full rounded-full transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white/16 opacity-100'
                    : 'opacity-75 hover:opacity-100 hover:bg-white/10'
                }`}
              >
                <span className="relative flex h-[42px] w-[42px] shrink-0 items-center justify-center">
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  {item.id === 'leave' && pendingLeaveCount > 0 && !expanded && (
                    <span className="absolute right-0.5 top-0.5 h-4 min-w-4 px-1 rounded-full bg-[var(--cb-coral)] text-[#14202a] text-[10px] font-bold leading-4 text-center">
                      {pendingLeaveCount}
                    </span>
                  )}
                </span>

                <motion.span
                  initial={false}
                  animate={{
                    opacity: expanded ? 1 : 0,
                    x: expanded ? 0 : -6,
                  }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="font-display font-semibold text-[13.5px] whitespace-nowrap pr-2 pointer-events-none"
                >
                  {item.label}
                </motion.span>

                {item.id === 'leave' && pendingLeaveCount > 0 && expanded && (
                  <span className="ml-auto mr-3 h-5 min-w-5 px-1.5 rounded-full bg-[var(--cb-coral)] text-[#14202a] text-[11px] font-bold leading-5 text-center tabular-nums shrink-0">
                    {pendingLeaveCount}
                  </span>
                )}

                {isActive && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full bg-white shrink-0 ${
                      expanded
                        ? item.id === 'leave' && pendingLeaveCount > 0
                          ? 'hidden'
                          : 'ml-auto mr-3.5'
                        : 'absolute right-1 top-1/2 -translate-y-1/2'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}

          <span className="mx-2.5 my-1 h-px bg-white/15" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setPinned((prev) => !prev)}
            aria-label={pinned ? 'Collapse sidebar' : 'Expand sidebar'}
            aria-expanded={expanded}
            className="flex items-center h-[42px] w-full rounded-full opacity-75 hover:opacity-100 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <span className="flex h-[42px] w-[42px] shrink-0 items-center justify-center">
              <ChevronRight
                className={`h-[18px] w-[18px] transition-transform duration-200 ${
                  pinned ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </span>
            <motion.span
              initial={false}
              animate={{
                opacity: expanded ? 1 : 0,
                x: expanded ? 0 : -6,
              }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="font-display font-medium text-[12.5px] whitespace-nowrap pr-3 opacity-85 pointer-events-none"
            >
              {pinned ? 'Collapse' : 'Keep expanded'}
            </motion.span>
          </button>
        </motion.nav>
      </div>

      {/* Mobile Floating Bottom Dock (< lg) */}
      <div className="lg:hidden fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 pointer-events-none">
        <nav
          aria-label="Mobile dock navigation"
          className="pointer-events-auto flex items-center gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-14px_rgba(10,20,30,0.55)] border border-white/10"
        >
          {mobilePrimaryIds.map((id) => {
            const item = navItems.find((n) => n.id === id);
            if (!item) return null;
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
                {navItems.map((item) => {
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
