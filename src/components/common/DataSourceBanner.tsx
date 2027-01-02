import React from 'react';
import { Database, ArrowUpRight } from 'lucide-react';
import { CURRENT_DATA_MODE } from '../../services/firebaseArchitecture';

interface DataSourceBannerProps {
  onOpenArchitecture: () => void;
}

export const DataSourceBanner: React.FC<DataSourceBannerProps> = ({ onOpenArchitecture }) => {
  return (
    <section
      aria-label="System data status"
      className="relative overflow-hidden rounded-[18px] bg-[var(--cb-glass-2)] backdrop-blur-xl shadow-[inset_0_0_0_1px_var(--cb-line-2),0_8px_22px_-18px_rgba(15,23,42,0.22)] px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3.5"
    >
      {/* Subtle Left Accent Indicator */}
      <span
        aria-hidden="true"
        className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full bg-[var(--cb-primary)]"
      />

      <div className="flex items-start gap-3.5 pl-1 min-w-0">
        <span
          className="h-9 w-9 rounded-[11px] flex items-center justify-center shrink-0 mt-0.5 md:mt-0 border border-[var(--cb-primary)]/15"
          style={{
            backgroundColor: 'var(--cb-primary-soft)',
            color: 'var(--cb-primary-ink)',
          }}
        >
          <Database className="h-[17px] w-[17px]" aria-hidden="true" />
        </span>

        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-display font-bold text-[13px] tracking-[-0.01em] text-[var(--cb-text)]">
              {CURRENT_DATA_MODE.label}
            </span>
            <span
              aria-hidden="true"
              className="h-1 w-1 rounded-full bg-[var(--cb-primary)] opacity-75"
            />
            <span
              className="text-[11px] font-semibold tracking-[0.02em] uppercase"
              style={{ color: 'var(--cb-primary-ink)' }}
            >
              Local Session Mode
            </span>
          </div>
          <p className="text-[12.5px] leading-relaxed cb-muted">
            Showing fictional records for{' '}
            <strong className="font-semibold text-[var(--cb-text)]">
              ABC Company
            </strong>{' '}
            Session edits are stored locally in memory; Firebase Authentication and Cloud Firestore are not connected yet.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenArchitecture}
        className="group self-start md:self-center inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-semibold text-[var(--cb-text)] bg-[var(--cb-glass-3)] border border-[var(--cb-line-2)] hover:border-[var(--cb-primary)]/45 hover:text-[var(--cb-primary-ink)] shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ml-[54px] md:ml-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cb-primary)]/40"
      >
        <span>Architecture Readiness</span>
        <ArrowUpRight
          className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          aria-hidden="true"
        />
      </button>
    </section>
  );
};
