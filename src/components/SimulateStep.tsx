import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Play, RotateCcw, CheckCircle2 } from 'lucide-react';
import { SimulateResponse } from '../types';
import { SocialGraphCanvas } from './SocialGraphCanvas';

interface SimulateStepProps {
  simulation: SimulateResponse | null;
  isComputing: boolean;
  autoAdvanceFromDemo?: boolean;
  onReplay: () => void;
  onBack: () => void;
  onContinueToCompare: () => void;
}

const TARGET_RUNS = 200;

export const SimulateStep: React.FC<SimulateStepProps> = ({
  simulation,
  isComputing,
  autoAdvanceFromDemo = false,
  onReplay,
  onBack,
  onContinueToCompare,
}) => {
  const [runCounter, setRunCounter] = useState(0);
  const [frameIndex, setFrameIndex] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!simulation || isComputing) {
      setRunCounter(0);
      setFrameIndex(0);
      setDone(false);
      return;
    }

    const totalFrames = Math.max(
      simulation.draftA.animationFrames.length,
      simulation.draftB.animationFrames.length,
      1
    );

    const startTime = performance.now();
    const durationMs = 2600;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Ease-out run counter feels smooth & responsive
      const eased = 1 - Math.pow(1 - progress, 2.2);
      setRunCounter(Math.round(eased * TARGET_RUNS));
      setFrameIndex(Math.min(totalFrames - 1, Math.floor(progress * totalFrames)));

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setRunCounter(TARGET_RUNS);
        setFrameIndex(totalFrames - 1);
        setDone(true);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [simulation, isComputing]);

  // If guided demo is active, gently transition to Compare once the animation finishes
  useEffect(() => {
    if (done && autoAdvanceFromDemo) {
      const t = window.setTimeout(() => {
        onContinueToCompare();
      }, 950);
      return () => window.clearTimeout(t);
    }
  }, [done, autoAdvanceFromDemo, onContinueToCompare]);

  const frameA =
    simulation && simulation.draftA.animationFrames.length > 0
      ? simulation.draftA.animationFrames[
          Math.min(frameIndex, simulation.draftA.animationFrames.length - 1)
        ]
      : null;

  const frameB =
    simulation && simulation.draftB.animationFrames.length > 0
      ? simulation.draftB.animationFrames[
          Math.min(frameIndex, simulation.draftB.animationFrames.length - 1)
        ]
      : null;

  const progressPct = Math.round((runCounter / TARGET_RUNS) * 100);

  return (
    <div className="animate-fade-up space-y-5">
      {/* Header + Run counter */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-civic-700">
            Step 3 of 5 · Agent-based Monte Carlo simulation
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-surface-ink">
            Watching both appeals spread
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-surface-secondary">
            Each person on the graph decides to <strong className="text-surface-ink">see</strong>,{' '}
            <strong className="text-surface-ink">watch</strong>,{' '}
            <strong className="text-surface-ink">share</strong> to neighbours, or{' '}
            <strong className="text-surface-ink">sign up</strong>. We repeat this 200 times to
            capture uncertainty honestly.
          </p>
        </div>

        {/* Run Counter Pill */}
        <div className="flex items-center gap-3 rounded-2xl border border-surface-border bg-white px-4 py-2.5 shadow-card">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-surface-secondary">
              Monte Carlo runs
            </p>
            <div className="flex items-baseline gap-1 tabular-nums">
              <span className="text-2xl font-bold text-civic-800">{runCounter}</span>
              <span className="text-xs font-medium text-surface-secondary">/ {TARGET_RUNS}</span>
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-civic-50 text-civic-700">
            {done ? (
              <CheckCircle2 className="h-5 w-5 text-civic-700" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 animate-pulse-soft fill-current" aria-hidden="true" />
            )}
          </div>
        </div>
      </div>

      {/* Thin progress bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
        <div
          className="h-full rounded-full bg-civic-600 transition-all duration-150"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Loading skeleton state */}
      {(!simulation || isComputing) && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {['A', 'B'].map((lbl) => (
            <div
              key={lbl}
              className="flex h-80 flex-col items-center justify-center rounded-2xl border border-surface-border bg-white p-6 text-center shadow-card"
            >
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-civic-200 border-t-civic-700" />
              <p className="mt-3 text-sm font-semibold text-surface-ink">
                Building small-world graph for Draft {lbl}...
              </p>
              <p className="mt-1 text-xs text-surface-secondary">
                Running 200 seeded simulations offline
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Side-by-side live animated spread */}
      {simulation && !isComputing && (
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Draft A graph */}
            <section className="overflow-hidden rounded-2xl border border-civic-200 bg-white shadow-card">
              <div className="flex items-center justify-between border-b border-surface-muted bg-civic-50/70 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-civic-700 text-xs font-bold text-white">
                    A
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-surface-ink">
                      {simulation.draftA.shortTitle}
                    </h3>
                    <p className="text-[11px] text-surface-secondary">
                      {simulation.draftA.format} · {simulation.draftA.features.hookTypeLabel}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-civic-800 ring-1 ring-civic-200">
                  Wave {frameA?.tick ?? 0}
                </span>
              </div>

              <div className="bg-surface-canvas/50 p-2">
                <SocialGraphCanvas
                  nodes={simulation.graph.nodes}
                  edges={simulation.graph.edges}
                  mode="spread"
                  states={frameA?.states}
                  accent="teal"
                  height={280}
                />
              </div>

              <div className="grid grid-cols-4 divide-x divide-surface-muted border-t border-surface-muted bg-white text-center text-xs">
                <div className="py-2.5">
                  <div className="font-bold tabular-nums text-surface-ink">{frameA?.sawCount ?? 0}</div>
                  <div className="text-[10px] text-surface-secondary">Saw</div>
                </div>
                <div className="py-2.5">
                  <div className="font-bold tabular-nums text-civic-600">{frameA?.watchedCount ?? 0}</div>
                  <div className="text-[10px] text-surface-secondary">Watched</div>
                </div>
                <div className="py-2.5">
                  <div className="font-bold tabular-nums text-civic-700">{frameA?.sharedCount ?? 0}</div>
                  <div className="text-[10px] text-surface-secondary">Shared</div>
                </div>
                <div className="py-2.5">
                  <div className="font-bold tabular-nums text-civic-900">{frameA?.signedUpCount ?? 0}</div>
                  <div className="text-[10px] text-surface-secondary">Signed up</div>
                </div>
              </div>
            </section>

            {/* Draft B graph */}
            <section className="overflow-hidden rounded-2xl border border-warm-200 bg-white shadow-card">
              <div className="flex items-center justify-between border-b border-surface-muted bg-warm-50/80 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-warm-600 text-xs font-bold text-white">
                    B
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-surface-ink">
                      {simulation.draftB.shortTitle}
                    </h3>
                    <p className="text-[11px] text-surface-secondary">
                      {simulation.draftB.format} · {simulation.draftB.features.hookTypeLabel}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-warm-800 ring-1 ring-warm-200">
                  Wave {frameB?.tick ?? 0}
                </span>
              </div>

              <div className="bg-surface-canvas/50 p-2">
                <SocialGraphCanvas
                  nodes={simulation.graph.nodes}
                  edges={simulation.graph.edges}
                  mode="spread"
                  states={frameB?.states}
                  accent="warm"
                  height={280}
                />
              </div>

              <div className="grid grid-cols-4 divide-x divide-surface-muted border-t border-surface-muted bg-white text-center text-xs">
                <div className="py-2.5">
                  <div className="font-bold tabular-nums text-surface-ink">{frameB?.sawCount ?? 0}</div>
                  <div className="text-[10px] text-surface-secondary">Saw</div>
                </div>
                <div className="py-2.5">
                  <div className="font-bold tabular-nums text-warm-600">{frameB?.watchedCount ?? 0}</div>
                  <div className="text-[10px] text-surface-secondary">Watched</div>
                </div>
                <div className="py-2.5">
                  <div className="font-bold tabular-nums text-warm-700">{frameB?.sharedCount ?? 0}</div>
                  <div className="text-[10px] text-surface-secondary">Shared</div>
                </div>
                <div className="py-2.5">
                  <div className="font-bold tabular-nums text-warm-800">{frameB?.signedUpCount ?? 0}</div>
                  <div className="text-[10px] text-surface-secondary">Signed up</div>
                </div>
              </div>
            </section>
          </div>

          {/* Color Legend */}
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-xl border border-surface-border bg-white px-4 py-2.5 text-[11px] text-surface-secondary">
            <span className="font-semibold text-surface-ink">Node states (single median run shown):</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#DCE2DA]" /> Unseen
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#A3CEC0]" /> Saw
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#4F9C87]" /> Watched
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-civic-700 ring-2 ring-civic-200" /> Shared
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-civic-900 ring-2 ring-white ring-offset-1 ring-offset-civic-300" /> Signed up
            </span>
          </div>
        </>
      )}

      {/* Action bar */}
      <div className="flex flex-col-reverse items-stretch justify-between gap-3 rounded-2xl border border-surface-border bg-white p-4 shadow-card sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-surface-border px-4 py-2.5 text-sm font-medium text-surface-secondary transition hover:bg-surface-muted hover:text-surface-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Audience
          </button>
          <button
            type="button"
            onClick={onReplay}
            disabled={isComputing}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-surface-border px-3.5 py-2.5 text-sm font-medium text-surface-secondary transition hover:bg-surface-muted hover:text-surface-ink disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Replay
          </button>
        </div>

        <button
          type="button"
          onClick={onContinueToCompare}
          disabled={!simulation || isComputing}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-civic-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-civic-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-600 focus-visible:ring-offset-2 disabled:opacity-50"
        >
          <span>{autoAdvanceFromDemo && done ? 'Opening comparison...' : 'Compare ranges & verdict'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
