import React, { useState } from 'react';
import { ShieldCheck, Database, Building2, Check, Palette, Sun, Moon } from 'lucide-react';
import type { CompanySettings, CorbelPalette, CorbelTheme } from '../../types/oms';
import {
  CURRENT_DATA_MODE,
  FIRESTORE_COLLECTIONS,
  ROLE_PERMISSION_MATRIX,
} from '../../services/firebaseArchitecture';

interface SettingsModuleProps {
  settings: CompanySettings;
  onUpdateSettings: (updated: CompanySettings) => void;
  theme: CorbelTheme;
  palette: CorbelPalette;
  onChangeTheme: (theme: CorbelTheme) => void;
  onChangePalette: (palette: CorbelPalette) => void;
}

const PALETTE_OPTIONS: Array<{
  id: CorbelPalette;
  label: string;
  description: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'ocean',
    label: 'Ocean',
    description: 'Corporate deep navy, cool sky & aqua tiles',
    swatches: ['#142D4E', '#9fcbef', '#9fdce0'],
  },
  {
    id: 'pastel',
    label: 'Pastel',
    description: 'Soft air sky, mint, lemon & warm coral tiles',
    swatches: ['#2a6f9a', '#a7e1ca', '#f6b4a3'],
  },
  {
    id: 'mono',
    label: 'Mono',
    description: 'Architectural monochrome with subtle blue accents',
    swatches: ['#12151a', '#2563eb', '#e5e8ed'],
  },
  {
    id: 'sage',
    label: 'Sage',
    description: 'Botanical forest green, sage & sunlit oat',
    swatches: ['#2f6b4f', '#bfe0c4', '#ece2a8'],
  },
];

export const SettingsModule: React.FC<SettingsModuleProps> = ({
  settings,
  onUpdateSettings,
  theme,
  palette,
  onChangeTheme,
  onChangePalette,
}) => {
  const [formState, setFormState] = useState<CompanySettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(formState);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Corbel Appearance & Palette Controls */}
      <section className="cb-pane overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--cb-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 rounded-[12px] cb-well text-[var(--cb-text)] flex items-center justify-center">
              <Palette className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Workspace Theme & Palette
              </h2>
              <p className="text-xs cb-faint">
                Switch between light or dark surface contrast and four executive color palettes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 cb-well rounded-full self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                theme === 'light'
                  ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)]'
                  : 'cb-muted hover:text-[var(--cb-text)]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                theme === 'dark'
                  ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)]'
                  : 'cb-muted hover:text-[var(--cb-text)]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dark</span>
            </button>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {PALETTE_OPTIONS.map((option) => {
            const active = palette === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onChangePalette(option.id)}
                className={`text-left p-4 rounded-[18px] transition-all border ${
                  active
                    ? 'bg-[var(--cb-glass-3)] border-[var(--cb-text)] shadow-xs'
                    : 'bg-[var(--cb-glass-2)] border-[var(--cb-line)] hover:border-[var(--cb-line-2)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-1.5">
                    {option.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="h-4 w-4 rounded-full border border-black/10"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  {active && (
                    <span className="h-5 w-5 rounded-full bg-[var(--cb-pill)] text-[var(--cb-on-pill)] flex items-center justify-center">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <div className="text-sm font-display font-bold text-[var(--cb-text)]">
                  {option.label}
                </div>
                <p className="text-xs cb-faint mt-0.5 leading-snug">{option.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Corporate Policy Configuration */}
      <form onSubmit={handleSave} className="cb-pane overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--cb-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 rounded-[12px] cb-well text-[var(--cb-text)] flex items-center justify-center">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Organization & Workweek Policies
              </h2>
              <p className="text-xs cb-faint">
                Session-level configuration for corporate attendance and payroll rules
              </p>
            </div>
          </div>

          <button type="submit" className="cb-btn cb-btn-ink self-start sm:self-auto">
            {savedNotice ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Saved to Session</span>
              </>
            ) : (
              <span>Save Policy Changes</span>
            )}
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Company Display Name
            </label>
            <input
              type="text"
              value={formState.companyName}
              onChange={(e) => setFormState({ ...formState, companyName: e.target.value })}
              className="cb-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Timezone
            </label>
            <input
              type="text"
              value={formState.timezone}
              onChange={(e) => setFormState({ ...formState, timezone: e.target.value })}
              className="cb-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Workweek Schedule
            </label>
            <input
              type="text"
              value={formState.workweekDays}
              onChange={(e) => setFormState({ ...formState, workweekDays: e.target.value })}
              className="cb-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Standard Start Time
            </label>
            <input
              type="time"
              value={formState.standardStartTime}
              onChange={(e) =>
                setFormState({ ...formState, standardStartTime: e.target.value })
              }
              className="cb-input font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Standard End Time
            </label>
            <input
              type="time"
              value={formState.standardEndTime}
              onChange={(e) =>
                setFormState({ ...formState, standardEndTime: e.target.value })
              }
              className="cb-input font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Late Grace Period (Minutes)
            </label>
            <input
              type="number"
              min={0}
              max={60}
              value={formState.lateGraceMinutes}
              onChange={(e) =>
                setFormState({
                  ...formState,
                  lateGraceMinutes: Number(e.target.value) || 0,
                })
              }
              className="cb-input font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Overtime Rate Multiplier
            </label>
            <input
              type="number"
              step={0.1}
              min={1}
              max={3}
              value={formState.overtimeMultiplier}
              onChange={(e) =>
                setFormState({
                  ...formState,
                  overtimeMultiplier: Number(e.target.value) || 1.5,
                })
              }
              className="cb-input font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Annual Leave Entitlement (Days)
            </label>
            <input
              type="number"
              min={0}
              max={45}
              value={formState.annualLeaveAllowanceDays}
              onChange={(e) =>
                setFormState({
                  ...formState,
                  annualLeaveAllowanceDays: Number(e.target.value) || 20,
                })
              }
              className="cb-input font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Monthly Payroll Cutoff Day
            </label>
            <input
              type="number"
              min={1}
              max={31}
              value={formState.payrollCycleDay}
              onChange={(e) =>
                setFormState({
                  ...formState,
                  payrollCycleDay: Number(e.target.value) || 28,
                })
              }
              className="cb-input font-mono tabular-nums"
            />
          </div>
        </div>
      </form>

      {/* Firebase Authentication & Cloud Firestore Readiness */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 cb-pane p-6 space-y-4">
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 rounded-[12px] cb-well text-[var(--cb-text)] flex items-center justify-center">
              <Database className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Database & Auth Readiness
              </h2>
              <p className="text-xs cb-faint">
                Current Status:{' '}
                <strong style={{ color: 'var(--cb-warn)' }}>Not Connected (Demo Mode)</strong>
              </p>
            </div>
          </div>

          <p className="text-xs cb-muted leading-relaxed">
            {CURRENT_DATA_MODE.description}
          </p>

          <div className="pt-2 border-t border-[var(--cb-line)]">
            <div className="text-xs font-display font-bold text-[var(--cb-text)] mb-2">
              Prepared Cloud Firestore Collections
            </div>
            <ul className="space-y-1.5 text-xs font-mono cb-muted">
              {Object.entries(FIRESTORE_COLLECTIONS).map(([key, path]) => (
                <li
                  key={key}
                  className="flex items-center justify-between gap-2 py-1 border-b border-[var(--cb-line)] last:border-b-0"
                >
                  <span className="cb-faint">{key}</span>
                  <span className="text-[var(--cb-text)] truncate">{path}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="lg:col-span-7 cb-pane p-6 space-y-4">
          <div className="flex items-center gap-3">
            <span
              className="h-9 w-9 rounded-[12px] flex items-center justify-center"
              style={{ backgroundColor: 'var(--cb-primary-soft)', color: 'var(--cb-primary-ink)' }}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Planned Firebase Authentication Role Matrix
              </h2>
              <p className="text-xs cb-faint">
                Target role-based access control model for production Firestore rules
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--cb-line)] cb-faint">
                  <th className="py-2.5 pr-4 font-semibold">Role</th>
                  <th className="py-2.5 px-4 font-semibold">Access Scope</th>
                  <th className="py-2.5 pl-4 font-semibold">Planned Capabilities</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cb-line)]">
                {ROLE_PERMISSION_MATRIX.map((row) => (
                  <tr key={row.key}>
                    <td className="py-3 pr-4 font-display font-bold text-[var(--cb-text)] whitespace-nowrap">
                      {row.role}
                    </td>
                    <td className="py-3 px-4 cb-muted whitespace-nowrap">{row.scope}</td>
                    <td className="py-3 pl-4 cb-faint leading-relaxed">
                      {row.capabilities}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
