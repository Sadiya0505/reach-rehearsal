import React from 'react';
import { Play, Radio, RotateCcw } from 'lucide-react';
import { CalibrationState } from '../types';
import { HonestyBadge } from './HonestyBadge';

interface HeaderProps {
  calibration: CalibrationState;
  demoActive: boolean;
  onLoadDemo: () => void;
  onResetBlank: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  calibration,
  demoActive,
  onLoadDemo,
  onResetBlank,
}) => {
  const confDot =
    calibration.level === 'High'
      ? 'bg-civic-600'
      : calibration.level === 'Medium'
      ? 'bg-amber-500'
      : 'bg-warm-500';

  return (
    <header className="sticky top-0 z-40 border-b border-surface-border bg-white/95 backdrop-blur-sm">
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-civic-700 text-white shadow-sm">
              <Radio className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight text-surface-ink sm:text-lg">
                Reach Rehearsal
              </h1>
              <p className="text-xs text-surface-secondary">
                Rehearse your campaign before you post it.
              </p>
            </div>
          </div>

          {/* Honesty badge + Demo CTA */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <div className="hidden items-center gap-1.5 rounded-full border border-surface-border bg-surface-muted/70 px-2.5 py-1 text-[11px] font-medium text-surface-secondary md:inline-flex">
              <span className={`h-2 w-2 rounded-full ${confDot}`} aria-hidden="true" />
              <span>Model: {calibration.label}</span>
            </div>

            <HonestyBadge />

            <button
              type="button"
              onClick={onResetBlank}
              title="Start from a blank draft"
              className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-white px-2.5 py-1.5 text-xs font-medium text-surface-secondary transition hover:border-civic-300 hover:text-surface-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-600"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Blank</span>
            </button>

            <button
              type="button"
              onClick={onLoadDemo}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-600 focus-visible:ring-offset-1 ${
                demoActive
                  ? 'border border-civic-300 bg-civic-50 text-civic-800 hover:bg-civic-100'
                  : 'bg-civic-700 text-white shadow-sm hover:bg-civic-800'
              }`}
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Load demo</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
