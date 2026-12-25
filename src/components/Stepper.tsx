import React from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { StepId } from '../types';

export interface StepDefinition {
  id: StepId;
  label: string;
  shortHint: string;
}

export const STEPS: StepDefinition[] = [
  { id: 'draft', label: 'Draft', shortHint: 'Write A & B appeals' },
  { id: 'audience', label: 'Audience', shortHint: 'Set persona mix' },
  { id: 'simulate', label: 'Simulate', shortHint: 'Watch 200 runs' },
  { id: 'compare', label: 'Compare', shortHint: 'Ranges & verdict' },
  { id: 'reality_check', label: 'Reality Check', shortHint: 'Log real results' },
];

interface StepperProps {
  currentStep: StepId;
  hasSimulation: boolean;
  onSelectStep: (step: StepId) => void;
}

export const Stepper: React.FC<StepperProps> = ({
  currentStep,
  hasSimulation,
  onSelectStep,
}) => {
  const currentIdx = STEPS.findIndex((s) => s.id === currentStep);

  return (
    <nav aria-label="Rehearsal steps" className="border-b border-surface-border bg-white">
      <div className="mx-auto max-w-6xl px-3 py-2.5 sm:px-6">
        <ol className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:gap-2">
          {STEPS.map((step, idx) => {
            const isActive = step.id === currentStep;
            const isDone = idx < currentIdx || (hasSimulation && step.id === 'simulate' && currentIdx > 2);
            const isReachable =
              idx <= 2 || hasSimulation || step.id === 'reality_check';

            return (
              <li key={step.id} className="flex shrink-0 items-center sm:flex-1">
                <button
                  type="button"
                  onClick={() => onSelectStep(step.id)}
                  disabled={!isReachable}
                  aria-current={isActive ? 'step' : undefined}
                  className={`group flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-600 sm:px-3 ${
                    isActive
                      ? 'bg-civic-50 text-civic-900 ring-1 ring-inset ring-civic-200'
                      : isReachable
                      ? 'text-surface-secondary hover:bg-surface-muted hover:text-surface-ink'
                      : 'cursor-not-allowed text-surface-secondary/50'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                      isActive
                        ? 'bg-civic-700 text-white'
                        : isDone
                        ? 'bg-civic-100 text-civic-800'
                        : 'bg-surface-muted text-surface-secondary'
                    }`}
                  >
                    {isDone && !isActive ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold sm:text-[13px]">
                      {step.label}
                    </div>
                    <div className="hidden truncate text-[11px] text-surface-secondary lg:block">
                      {step.shortHint}
                    </div>
                  </div>
                </button>
                {idx < STEPS.length - 1 && (
                  <ChevronRight
                    className="mx-0.5 h-4 w-4 shrink-0 text-surface-border sm:mx-1"
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
};
