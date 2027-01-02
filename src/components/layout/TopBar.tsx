import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  ChevronDown,
  Settings,
  UserCircle2,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isAdminRole, isSuperAdminRole, type AppRole, type NavSection } from '../../types/oms';
import { Avatar } from '../common/Avatar';
import { makeInitials } from '../../utils/dateTime';

interface TopBarProps {
  onQuickNavigate: (section: NavSection) => void;
  onSignOut: () => void;
  companyName: string;
  userName: string;
  userEmail: string;
  userRole: AppRole;
  designation?: string;
  avatarUrl?: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  onQuickNavigate,
  onSignOut,
  companyName,
  userName,
  userEmail,
  userRole,
  designation,
  avatarUrl,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const roleTierName =
    userRole === 'super_admin'
      ? 'Super Admin'
      : userRole === 'admin'
        ? 'Admin'
        : 'Employee';
  const roleLabel =
    designation ||
    (userRole === 'super_admin'
      ? 'Super Admin'
      : userRole === 'admin'
        ? 'Administrator'
        : 'Employee');
  const initials = makeInitials(userName || userEmail);

  useEffect(() => {
    if (!menuOpen) return;

    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleNavigate = (section: NavSection) => {
    setMenuOpen(false);
    onQuickNavigate(section);
  };

  return (
    <header className="relative z-30 w-full px-4 sm:px-6 lg:pl-0 lg:pr-7 pt-4 pb-3">
      <div className="relative z-30 w-full rounded-[22px] bg-[var(--cb-glass-2)] backdrop-blur-xl px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-4 shadow-[inset_0_0_0_1px_var(--cb-rim),0_12px_32px_-20px_rgba(15,23,42,0.28)] transition-shadow duration-200">
        {/* Left: Expanded Application Identity */}
        <button
          type="button"
          onClick={() => handleNavigate('overview')}
          className="group inline-flex items-center gap-3.5 min-w-0 text-left rounded-[14px] py-0.5 pr-2 -ml-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cb-primary)]/40 cursor-pointer"
        >
          <span className="h-11 w-11 sm:h-12 sm:w-12 rounded-[14px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)] flex items-center justify-center shrink-0 shadow-[0_8px_20px_-10px_rgba(15,23,42,0.5)] transition-transform duration-200 group-hover:scale-[1.03]">
            <Building2 className="h-5 w-5 sm:h-[22px] sm:w-[22px]" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex flex-col justify-center">
            <span className="font-display font-bold text-[16px] sm:text-[19px] tracking-[-0.025em] text-[var(--cb-text)] leading-[1.15] truncate">
              Office Management System
            </span>
            <span className="flex items-center gap-2 text-[12px] sm:text-[13px] font-medium cb-muted leading-[1.3] mt-0.5 truncate">
              <span className="truncate">{companyName}</span>
            </span>
          </span>
        </button>

        {/* Right: User Profile Trigger */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Open profile menu"
              className={`group flex items-center gap-2.5 rounded-full pl-1.5 pr-2 sm:pr-3.5 py-1.5 border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cb-primary)]/40 ${
                menuOpen
                  ? 'bg-[var(--cb-glass-3)] border-[var(--cb-line-2)] shadow-[0_4px_12px_-6px_rgba(15,23,42,0.2)]'
                  : 'bg-transparent border-transparent hover:bg-[var(--cb-glass-3)] hover:border-[var(--cb-line)]'
              }`}
            >
              <span className="rounded-full transition-transform duration-200 group-hover:scale-[1.04] ring-1 ring-[var(--cb-line-2)] group-hover:ring-[var(--cb-primary)]/40">
                <Avatar
                  src={avatarUrl}
                  name={userName}
                  initials={initials}
                  size="md"
                />
              </span>
              <span className="hidden sm:flex flex-col items-start leading-tight text-left">
                <span className="font-display font-bold text-[13.5px] text-[var(--cb-text)] tracking-[-0.01em] whitespace-nowrap max-w-[160px] truncate">
                  {userName}
                </span>
                <span className="text-[11.5px] font-medium cb-faint whitespace-nowrap mt-0.5 max-w-[160px] truncate">
                  {roleLabel}
                </span>
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 cb-faint transition-transform duration-200 ${
                  menuOpen ? 'rotate-180 text-[var(--cb-text)]' : 'group-hover:text-[var(--cb-text)]'
                }`}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  role="menu"
                  aria-label="User profile menu"
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="cb-float absolute right-0 top-[calc(100%+10px)] z-50 w-72 rounded-[18px] overflow-hidden"
                >
                  {/* User Identity Header */}
                  <div className="p-4 border-b border-[var(--cb-line)] flex items-center gap-3">
                    <Avatar
                      src={avatarUrl}
                      name={userName}
                      initials={initials}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-bold text-[13.5px] text-[var(--cb-text)] truncate">
                        {userName}
                      </div>
                      <div className="text-[11.5px] font-medium text-[var(--cb-primary-ink)] truncate">
                        {roleTierName}{designation ? ` · ${designation}` : ''}
                      </div>
                      <div className="text-[11px] cb-faint truncate mt-0.5">
                        {userEmail}
                      </div>
                    </div>
                  </div>

                  {/* Quick Navigation Items */}
                  <div className="p-1.5 space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleNavigate('overview')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[var(--cb-text)] hover:bg-[var(--cb-well)] transition-colors cursor-pointer"
                    >
                      <LayoutDashboard className="h-4 w-4 cb-muted shrink-0" aria-hidden="true" />
                      <span>{isAdminRole(userRole) ? 'Admin Dashboard' : 'My Dashboard'}</span>
                    </button>
                    {isSuperAdminRole(userRole) && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleNavigate('admin-management')}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[var(--cb-text)] hover:bg-[var(--cb-well)] transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="h-4 w-4 cb-muted shrink-0" aria-hidden="true" />
                        <span>Admin Management</span>
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleNavigate('profile')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[var(--cb-text)] hover:bg-[var(--cb-well)] transition-colors cursor-pointer"
                    >
                      <UserCircle2 className="h-4 w-4 cb-muted shrink-0" aria-hidden="true" />
                      <span>My Profile</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleNavigate('settings')}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13px] font-medium text-[var(--cb-text)] hover:bg-[var(--cb-well)] transition-colors cursor-pointer"
                    >
                      <Settings className="h-4 w-4 cb-muted shrink-0" aria-hidden="true" />
                      <span>Settings & Preferences</span>
                    </button>
                  </div>

                  <div className="p-1.5 border-t border-[var(--cb-line)]">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13px] font-semibold hover:bg-[var(--cb-down-soft)] transition-colors cursor-pointer"
                      style={{ color: 'var(--cb-down)' }}
                    >
                      <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};
