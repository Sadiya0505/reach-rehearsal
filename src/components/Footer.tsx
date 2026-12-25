import React from 'react';
import { isRemoteBackendConfigured } from '../services/api';

interface FooterProps {
  onResetCalibration: () => void;
  hasLoggedResults: boolean;
}

export const Footer: React.FC<FooterProps> = ({ onResetCalibration, hasLoggedResults }) => {
  return (
    <footer className="mt-10 border-t border-surface-border bg-white/80">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-surface-secondary sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-surface-ink">Reach Rehearsal</span>
          <span>•</span>
          <span>
            Engine:{' '}
            {isRemoteBackendConfigured()
              ? 'FastAPI + Mesa + NetworkX (with offline fallback)'
              : 'Offline client-side ABM (mirrors Mesa + NetworkX)'}
          </span>
          <span>•</span>
          <span>Zero ad budget or API key required.</span>
        </div>

        <div className="flex items-center gap-3">
          {hasLoggedResults && (
            <button
              type="button"
              onClick={onResetCalibration}
              className="underline decoration-surface-border underline-offset-2 transition hover:text-surface-ink"
            >
              Reset logged calibration
            </button>
          )}
          <span className="text-surface-secondary/80">Team Last Minute Legends · WCE 2027</span>
        </div>
      </div>
    </footer>
  );
};
