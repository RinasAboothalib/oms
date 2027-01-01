import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';

export type TileTone = 'sky' | 'mint' | 'lemon' | 'coral' | 'ocean' | 'glass';

interface StatCardProps {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  tone?: TileTone;
  index?: number;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'glass',
  index = 0,
}) => {
  const surfaceClass =
    tone === 'glass'
      ? 'cb-pane'
      : tone === 'ocean'
        ? 'cb-ocean'
        : `cb-tile cb-${tone}`;

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: index * 0.05 }}
      whileHover={{ y: -2, transition: { duration: 0.25 } }}
      className={`${surfaceClass} p-5 flex flex-col justify-between gap-3 min-w-0`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="cb-muted text-[12.5px] font-semibold truncate">{label}</span>
        <span className="cb-well h-8 w-8 rounded-full flex items-center justify-center shrink-0 text-[var(--cb-text)]">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <div>
        <div className="text-[26px] font-display font-bold tracking-[-0.025em] text-[var(--cb-text)] tabular-nums leading-[1.1]">
          {value}
        </div>
        <p className="mt-1.5 text-xs cb-faint leading-relaxed">{detail}</p>
      </div>
    </motion.article>
  );
};
