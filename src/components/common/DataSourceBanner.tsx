import React from 'react';
import { Database, ArrowUpRight } from 'lucide-react';
import { CURRENT_DATA_MODE } from '../../services/firebaseArchitecture';

interface DataSourceBannerProps {
  onOpenArchitecture: () => void;
}

export const DataSourceBanner: React.FC<DataSourceBannerProps> = ({ onOpenArchitecture }) => {
  return (
    <div className="cb-pane px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start sm:items-center gap-3">
        <span className="h-8 w-8 rounded-full bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
          <Database className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="text-xs leading-relaxed cb-muted">
          <span className="font-display font-bold text-[var(--cb-text)]">{CURRENT_DATA_MODE.label}</span>
          <span className="mx-1.5 opacity-40" aria-hidden="true">·</span>
          <span>
            Showing fictional records for <strong className="font-semibold text-[var(--cb-text)]">Northstar Operations Ltd.</strong> Session edits are stored locally in memory; Firebase Authentication and Cloud Firestore are not connected yet.
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={onOpenArchitecture}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
      >
        <span>Architecture Readiness</span>
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};
