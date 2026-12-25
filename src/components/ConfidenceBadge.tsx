import React from 'react';
import { ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { ConfidenceLevel } from '../types';

interface ConfidenceBadgeProps {
  level: ConfidenceLevel;
  label: string;
  reason?: string;
  size?: 'sm' | 'md';
}

const STYLES: Record<ConfidenceLevel, { container: string; icon: React.ReactNode }> = {
  Low: {
    container: 'bg-warm-50 border-warm-200 text-warm-800',
    icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-warm-600" aria-hidden="true" />,
  },
  Medium: {
    container: 'bg-amber-50 border-amber-200 text-amber-900',
    icon: <ShieldQuestion className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />,
  },
  High: {
    container: 'bg-civic-50 border-civic-200 text-civic-800',
    icon: <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-civic-600" aria-hidden="true" />,
  },
};

export const ConfidenceBadge: React.FC<ConfidenceBadgeProps> = ({
  level,
  label,
  reason,
  size = 'md',
}) => {
  const style = STYLES[level];
  return (
    <div className="flex flex-col gap-1">
      <span
        className={`inline-flex w-fit items-center gap-1.5 rounded-full border font-semibold ${
          style.container
        } ${size === 'sm' ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'}`}
      >
        {style.icon}
        <span>{label}</span>
      </span>
      {reason && <p className="text-xs leading-snug text-surface-secondary">{reason}</p>}
    </div>
  );
};
