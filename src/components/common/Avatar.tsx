import React, { useEffect, useState } from 'react';

interface AvatarProps {
  src?: string;
  name: string;
  initials: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
};

function isSafeImageUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const Avatar: React.FC<AvatarProps> = ({ src, name, initials, size = 'md' }) => {
  const [failed, setFailed] = useState(false);
  const sizeClass = SIZE_CLASSES[size];

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && isSafeImageUrl(src) && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-[var(--cb-line-2)] shrink-0 bg-[var(--cb-well)]`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClass} rounded-full flex items-center justify-center font-display font-bold tracking-tight shrink-0 select-none bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)] border border-[var(--cb-line)]`}
    >
      {initials}
    </div>
  );
};
