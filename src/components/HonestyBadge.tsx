import React, { useState, useRef, useEffect } from 'react';
import { Info } from 'lucide-react';

interface HonestyBadgeProps {
  compact?: boolean;
}

/**
 * Always-visible honesty disclosure required as part of the Reach Rehearsal pitch.
 * Accessible via hover, keyboard focus, and tap/click on mobile.
 */
export const HonestyBadge: React.FC<HonestyBadgeProps> = ({ compact = false }) => {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-expanded={open}
        aria-describedby="honesty-tooltip"
        className={`inline-flex items-center gap-1.5 rounded-full border border-warm-200 bg-warm-50 text-warm-800 transition-colors hover:bg-warm-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-600 focus-visible:ring-offset-2 ${
          compact ? 'px-2.5 py-1 text-[11px] font-medium' : 'px-3 py-1.5 text-xs font-medium'
        }`}
      >
        <Info className="h-3.5 w-3.5 shrink-0 text-warm-600" aria-hidden="true" />
        <span className="leading-tight">Synthetic audience: estimates, not guarantees.</span>
      </button>

      {open && (
        <div
          id="honesty-tooltip"
          role="tooltip"
          className="absolute right-0 top-full z-50 mt-2 w-72 sm:w-80 rounded-xl border border-surface-border bg-white p-3.5 text-left text-xs leading-relaxed text-surface-ink shadow-card-hover"
        >
          <p className="font-semibold text-civic-900">Why estimates, never a single score?</p>
          <p className="mt-1 text-surface-secondary">
            Cannot replicate any platform&apos;s real ranking system; a synthetic audience may differ
            from real communities.
          </p>
          <p className="mt-2 border-t border-surface-muted pt-2 text-[11px] text-surface-secondary">
            We report 10th–90th percentile ranges across 200 runs and ask you to log real results
            after posting so the confidence label earns trust over time.
          </p>
        </div>
      )}
    </div>
  );
};
