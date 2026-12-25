import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Edit3,
  Share2,
} from 'lucide-react';
import { DraftSimulationResult, SimulateResponse, Suggestion } from '../types';
import { ConfidenceBadge } from './ConfidenceBadge';

interface CompareStepProps {
  simulation: SimulateResponse | null;
  onApplySuggestionAndRerun: (draftId: 'A' | 'B', suggestion: Suggestion) => void;
  onEditDrafts: () => void;
  onGoToRealityCheck: () => void;
}

interface RangeBarProps {
  label: string;
  sublabel: string;
  low: number;
  median: number;
  high: number;
  maxScale: number;
  accent: 'teal' | 'warm';
  unit?: string;
}

const RangeBar: React.FC<RangeBarProps> = ({
  label,
  sublabel,
  low,
  median,
  high,
  maxScale,
  accent,
  unit = '',
}) => {
  const safeMax = Math.max(1, maxScale);
  const leftPct = Math.max(0, Math.min(100, (low / safeMax) * 100));
  const widthPct = Math.max(2, Math.min(100 - leftPct, ((high - low) / safeMax) * 100));
  const medianPct = Math.max(0, Math.min(100, (median / safeMax) * 100));

  const isTeal = accent === 'teal';
  const trackFill = isTeal ? 'bg-civic-200 border-civic-400' : 'bg-warm-200 border-warm-400';
  const medianPin = isTeal ? 'bg-civic-800' : 'bg-warm-700';
  const badgeColor = isTeal ? 'bg-civic-700 text-white' : 'bg-warm-600 text-white';

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`inline-flex h-5 w-5 items-center justify-center rounded text-[11px] font-bold ${badgeColor}`}>
            {label}
          </span>
          <span className="text-sm font-semibold text-surface-ink">{sublabel}</span>
        </div>
        <div className="flex items-baseline gap-1.5 text-xs tabular-nums">
          <span className="text-surface-secondary">Range</span>
          <strong className="text-sm font-bold text-surface-ink">
            {low}–{high}
            {unit}
          </strong>
          <span className="text-surface-secondary">
            (median {median}
            {unit})
          </span>
        </div>
      </div>

      {/* Horizontal range bar */}
      <div className="relative h-7 w-full rounded-lg bg-surface-muted/80 px-0.5">
        {/* Subtle gridlines */}
        <div className="pointer-events-none absolute inset-0 flex justify-between px-0.5">
          {[0, 1, 2, 3, 4].map((tick) => (
            <div key={tick} className="h-full w-px bg-surface-border/60" />
          ))}
        </div>

        {/* 10th - 90th percentile span */}
        <div
          className={`absolute top-1.5 h-4 rounded-md border ${trackFill} transition-all duration-500`}
          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
          title={`10th to 90th percentile: ${low} to ${high}${unit}`}
        />

        {/* 50th percentile (median) marker */}
        <div
          className={`absolute top-0.5 h-6 w-1 -translate-x-1/2 rounded-full ${medianPin} shadow-sm transition-all duration-500`}
          style={{ left: `${medianPct}%` }}
          title={`Median (50th percentile): ${median}${unit}`}
        />
      </div>

      <div className="flex justify-between text-[10px] font-medium tabular-nums text-surface-secondary">
        <span>0</span>
        <span>{Math.round(safeMax * 0.25)}</span>
        <span>{Math.round(safeMax * 0.5)}</span>
        <span>{Math.round(safeMax * 0.75)}</span>
        <span>{safeMax}</span>
      </div>
    </div>
  );
};

interface DraftColumnProps {
  result: DraftSimulationResult;
  accent: 'teal' | 'warm';
  onApplySuggestion: (suggestion: Suggestion) => void;
}

const DraftDetailCard: React.FC<DraftColumnProps> = ({
  result,
  accent,
  onApplySuggestion,
}) => {
  const isTeal = accent === 'teal';
  const barColor = isTeal ? 'bg-civic-600' : 'bg-warm-500';
  const lightTint = isTeal ? 'bg-civic-50/70 border-civic-200' : 'bg-warm-50/80 border-warm-200';
  const pillBg = isTeal ? 'bg-civic-700' : 'bg-warm-600';

  const baseSaw = Math.max(1, result.funnel.saw.median);
  const funnelSteps = [
    { key: 'Saw', range: result.funnel.saw, pct: 100 },
    {
      key: 'Watched',
      range: result.funnel.watched,
      pct: Math.round((result.funnel.watched.median / baseSaw) * 100),
    },
    {
      key: 'Shared',
      range: result.funnel.shared,
      pct: Math.round((result.funnel.shared.median / baseSaw) * 100),
    },
    {
      key: 'Signed up',
      range: result.funnel.signedUp,
      pct: Math.round((result.funnel.signedUp.median / baseSaw) * 100),
    },
  ];

  return (
    <section
      className="flex flex-col overflow-hidden rounded-2xl border border-surface-border bg-white shadow-card"
      aria-label={`${result.draftLabel} detailed comparison`}
    >
      {/* Header */}
      <div className={`border-b px-5 py-4 ${lightTint}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-white ${pillBg}`}>
              {result.draftId}
            </span>
            <div>
              <h3 className="text-base font-bold text-surface-ink">{result.draftLabel}: {result.shortTitle}</h3>
              <p className="text-xs text-surface-secondary">
                {result.format} · {result.features.hookTypeLabel}
              </p>
            </div>
          </div>

          <div className="text-right tabular-nums">
            <p className="inline-flex items-center gap-1 text-[11px] font-medium text-surface-secondary">
              <Share2 className="h-3 w-3" aria-hidden="true" />
              Est. shares / 1,000 views
            </p>
            <p className="text-lg font-bold text-surface-ink">
              {result.sharesPer1000Views.low}–{result.sharesPer1000Views.high}
            </p>
            <p className="text-[11px] text-surface-secondary">
              median {result.sharesPer1000Views.median}
            </p>
          </div>
        </div>

        <div className="mt-3">
          <ConfidenceBadge
            level={result.confidence.level}
            label={result.confidence.badgeText}
            reason={result.confidence.reason}
            size="sm"
          />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-5 p-5">
        {/* Drop-off funnel */}
        <div>
          <div className="mb-2.5 flex items-baseline justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wide text-surface-ink">
              Drop-off funnel (p10–p90 range)
            </h4>
            <span className="text-[11px] text-surface-secondary">Median % of viewers</span>
          </div>
          <div className="space-y-2.5">
            {funnelSteps.map((step, i) => (
              <div key={step.key}>
                <div className="mb-1 flex items-baseline justify-between text-xs">
                  <span className="font-semibold text-surface-ink">
                    {i + 1}. {step.key}
                  </span>
                  <span className="tabular-nums text-surface-secondary">
                    <strong className="font-semibold text-surface-ink">
                      {step.range.low}–{step.range.high}
                    </strong>{' '}
                    ({step.pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className={`h-full rounded-full ${barColor} transition-all duration-500`}
                    style={{
                      width: `${Math.max(step.pct > 0 ? 3 : 0, Math.min(100, step.pct))}%`,
                      opacity: Math.max(0.45, 1 - i * 0.14),
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Opening revision suggestions */}
        <div className="mt-auto border-t border-surface-muted pt-4">
          <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-surface-ink">
            <Sparkles className="h-3.5 w-3.5 text-civic-700" aria-hidden="true" />
            Suggestions to revise the opening
          </h4>
          <ul className="space-y-2">
            {result.suggestions.map((s) => (
              <li
                key={s.id}
                className="rounded-xl border border-surface-border bg-surface-canvas/70 p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-surface-ink">{s.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-surface-secondary">
                      {s.rationale}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplySuggestion(s)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-civic-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-civic-800 transition hover:bg-civic-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-600"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    Apply &amp; re-test
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

export const CompareStep: React.FC<CompareStepProps> = ({
  simulation,
  onApplySuggestionAndRerun,
  onEditDrafts,
  onGoToRealityCheck,
}) => {
  if (!simulation) {
    return (
      <div className="rounded-2xl border border-dashed border-surface-border bg-white p-10 text-center shadow-card">
        <h3 className="text-base font-bold text-surface-ink">No simulation results yet</h3>
        <p className="mt-1 text-sm text-surface-secondary">
          Run the 200-run simulation first to compare reach ranges, funnels, and persona sharing.
        </p>
        <button
          type="button"
          onClick={onEditDrafts}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-civic-700 px-4 py-2 text-sm font-semibold text-white hover:bg-civic-800"
        >
          Go to drafts
        </button>
      </div>
    );
  }

  const { draftA, draftB, verdict, communitySize, runs } = simulation;
  const maxReachScale = Math.min(
    communitySize,
    Math.ceil(Math.max(draftA.reach.high, draftB.reach.high) * 1.12 / 25) * 25
  );

  // Build combined persona chart dataset
  const personaChartData = draftA.personaShares.map((pa) => {
    const pb = draftB.personaShares.find((x) => x.personaId === pa.personaId);
    return {
      persona: pa.shortLabel,
      draftA: pa.shareOfTotal,
      draftB: pb?.shareOfTotal ?? 0,
      avgA: pa.avgShares,
      avgB: pb?.avgShares ?? 0,
    };
  });

  const maxShare1kScale = Math.ceil(
    Math.max(draftA.sharesPer1000Views.high, draftB.sharesPer1000Views.high, 40) * 1.15 / 10
  ) * 10;

  return (
    <div className="animate-fade-up space-y-6">
      {/* Screen heading */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-civic-700">
            Step 4 of 5 · {runs} runs · {communitySize} synthetic neighbours
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-surface-ink">
            Compare reach ranges before you post
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-surface-secondary">
            Instead of a single &ldquo;viral score&rdquo;, compare the 10th–90th percentile spread
            and median marker for each draft.
          </p>
        </div>

        <button
          type="button"
          onClick={onEditDrafts}
          className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-surface-border bg-white px-3 py-1.5 text-xs font-medium text-surface-secondary transition hover:border-civic-300 hover:text-surface-ink"
        >
          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
          Edit drafts
        </button>
      </div>

      {/* Plain-English Verdict Banner */}
      <section
        className={`rounded-2xl border p-4 shadow-card sm:p-5 ${
          verdict.withinUncertainty
            ? 'border-warm-200 bg-warm-50/75'
            : 'border-civic-200 bg-civic-50/80'
        }`}
        aria-live="polite"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            {verdict.withinUncertainty ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warm-600" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-civic-700" aria-hidden="true" />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-surface-ink">{verdict.headline}</h3>
                {verdict.withinUncertainty && (
                  <span className="rounded-full bg-warm-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-warm-800">
                    Within uncertainty
                  </span>
                )}
              </div>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-surface-secondary">
                {verdict.summary}
              </p>
            </div>
          </div>

          <div className="shrink-0 sm:max-w-[230px]">
            <ConfidenceBadge
              level={draftA.confidence.level}
              label={draftA.confidence.badgeText}
              size="sm"
            />
          </div>
        </div>
      </section>

      {/* Hero Range Bars: Reach + Shares per 1,000 views */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-2xl border border-surface-border bg-white p-5 shadow-card lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-surface-ink">
                Estimated reach range (people who see the post)
              </h3>
              <p className="text-xs text-surface-secondary">
                Shaded bar = 10th to 90th percentile · vertical tick = median across {runs} runs
              </p>
            </div>
            {verdict.overlapAmount > 0 && (
              <span className="rounded-full bg-warm-50 px-2.5 py-0.5 text-[11px] font-semibold text-warm-800 ring-1 ring-warm-200">
                Ranges overlap by ~{verdict.overlapAmount} people
              </span>
            )}
          </div>

          <div className="space-y-5">
            <RangeBar
              label="A"
              sublabel={draftA.shortTitle}
              low={draftA.reach.low}
              median={draftA.reach.median}
              high={draftA.reach.high}
              maxScale={maxReachScale}
              accent="teal"
            />
            <RangeBar
              label="B"
              sublabel={draftB.shortTitle}
              low={draftB.reach.low}
              median={draftB.reach.median}
              high={draftB.reach.high}
              maxScale={maxReachScale}
              accent="warm"
            />
          </div>

          {/* Secondary compact shares/1k comparison */}
          <div className="mt-6 border-t border-surface-muted pt-4">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-surface-ink">
              Estimated shares per 1,000 views (range)
            </h4>
            <div className="space-y-3.5">
              <RangeBar
                label="A"
                sublabel="Shares / 1k views"
                low={draftA.sharesPer1000Views.low}
                median={draftA.sharesPer1000Views.median}
                high={draftA.sharesPer1000Views.high}
                maxScale={maxShare1kScale}
                accent="teal"
              />
              <RangeBar
                label="B"
                sublabel="Shares / 1k views"
                low={draftB.sharesPer1000Views.low}
                median={draftB.sharesPer1000Views.median}
                high={draftB.sharesPer1000Views.high}
                maxScale={maxShare1kScale}
                accent="warm"
              />
            </div>
          </div>
        </section>

        {/* Who shares, by persona */}
        <section className="flex flex-col rounded-2xl border border-surface-border bg-white p-5 shadow-card lg:col-span-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-surface-ink">Who shares, by persona</h3>
            <p className="text-xs text-surface-secondary">
              Share of total forwards contributed by each local group (%).
            </p>
          </div>

          <div className="h-64 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={personaChartData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
                barGap={2}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E4E9E2" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#4B5955' }}
                  tickFormatter={(v) => `${v}%`}
                  axisLine={{ stroke: '#DCE2DA' }}
                />
                <YAxis
                  type="category"
                  dataKey="persona"
                  width={92}
                  tick={{ fontSize: 11, fill: '#17211F', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    `${value}% of shares`,
                    name === 'draftA' ? `Draft A (${draftA.shortTitle})` : `Draft B (${draftB.shortTitle})`,
                  ]}
                  contentStyle={{
                    borderRadius: 12,
                    borderColor: '#DCE2DA',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="draftA" name="draftA" fill="#1B4D43" radius={[0, 4, 4, 0]} barSize={10} />
                <Bar dataKey="draftB" name="draftB" fill="#C26D2D" radius={[0, 4, 4, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 flex items-center justify-center gap-5 border-t border-surface-muted pt-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-surface-ink">
              <span className="h-2.5 w-2.5 rounded-sm bg-civic-700" /> Draft A
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-surface-ink">
              <span className="h-2.5 w-2.5 rounded-sm bg-warm-500" /> Draft B
            </span>
          </div>
        </section>
      </div>

      {/* Side-by-side Funnels + Confidence + Opening revision suggestions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <DraftDetailCard
          result={draftA}
          accent="teal"
          onApplySuggestion={(s) => onApplySuggestionAndRerun('A', s)}
        />
        <DraftDetailCard
          result={draftB}
          accent="warm"
          onApplySuggestion={(s) => onApplySuggestionAndRerun('B', s)}
        />
      </div>

      {/* Single primary action bar */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-surface-border bg-white p-4 shadow-card sm:flex-row sm:items-center">
        <p className="text-xs text-surface-secondary">
          Posted your chosen draft? Close the feedback loop in{' '}
          <strong className="font-semibold text-surface-ink">Reality Check</strong> so the
          confidence label learns from your real community.
        </p>
        <button
          type="button"
          onClick={onGoToRealityCheck}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-civic-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-civic-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-600 focus-visible:ring-offset-2"
        >
          <span>Log real results</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
