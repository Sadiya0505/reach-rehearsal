import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { CheckCircle2, ClipboardCheck, AlertCircle, Sparkles, RefreshCw } from 'lucide-react';
import { CalibrationState, LogResultRequest, SimulateResponse } from '../types';
import { SAMPLE_REAL_RESULT } from '../data/demoScenario';
import { ConfidenceBadge } from './ConfidenceBadge';

interface RealityCheckStepProps {
  campaignId: string;
  simulation: SimulateResponse | null;
  calibration: CalibrationState;
  onLogResult: (req: LogResultRequest) => Promise<void>;
  onRerunWithCalibration: () => void;
}

export const RealityCheckStep: React.FC<RealityCheckStepProps> = ({
  campaignId,
  simulation,
  calibration,
  onLogResult,
  onRerunWithCalibration,
}) => {
  const [draftId, setDraftId] = useState<'A' | 'B'>('A');
  const [sharesPer1k, setSharesPer1k] = useState<string>('');
  const [signUps, setSignUps] = useState<string>('');
  const [shiftsCompleted, setShiftsCompleted] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [justLoggedMsg, setJustLoggedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedDraft = simulation
    ? draftId === 'A'
      ? simulation.draftA
      : simulation.draftB
    : null;

  const fillSample = () => {
    setDraftId(SAMPLE_REAL_RESULT.draftId);
    const predMid = selectedDraft?.sharesPer1000Views.median ?? SAMPLE_REAL_RESULT.actualSharesPer1000Views;
    setSharesPer1k(String(predMid > 0 ? Math.max(20, predMid - 2) : SAMPLE_REAL_RESULT.actualSharesPer1000Views));
    setSignUps(String(selectedDraft?.signUps.median ?? SAMPLE_REAL_RESULT.actualSignUps));
    setShiftsCompleted(String(Math.max(1, Math.round((selectedDraft?.signUps.median ?? 18) * 0.72))));
    setNote(SAMPLE_REAL_RESULT.note);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setJustLoggedMsg(null);

    const sVal = Number(sharesPer1k);
    const uVal = Number(signUps);
    const shVal = Number(shiftsCompleted);

    if (!Number.isFinite(sVal) || sVal < 0 || sharesPer1k.trim() === '') {
      setErrorMsg('Please enter real shares per 1,000 views.');
      return;
    }
    if (!Number.isFinite(uVal) || uVal < 0 || signUps.trim() === '') {
      setErrorMsg('Please enter sign-ups via your campaign link.');
      return;
    }
    if (!Number.isFinite(shVal) || shVal < 0 || shiftsCompleted.trim() === '') {
      setErrorMsg('Please enter pickup shifts completed.');
      return;
    }

    const predShares = selectedDraft?.sharesPer1000Views ?? { low: 35, median: 52, high: 70 };
    const predSignUps = selectedDraft?.signUps ?? { low: 10, median: 16, high: 24 };

    setSubmitting(true);
    try {
      await onLogResult({
        campaignId,
        draftId,
        draftLabel: selectedDraft ? `${selectedDraft.draftLabel}: ${selectedDraft.shortTitle}` : `Draft ${draftId}`,
        note: note.trim(),
        actualSharesPer1000Views: Math.round(sVal),
        actualSignUps: Math.round(uVal),
        actualShiftsCompleted: Math.round(shVal),
        predictedSharesPer1000Views: predShares,
        predictedSignUps: predSignUps,
      });

      const inWindow = sVal >= predShares.low && sVal <= predShares.high;
      setJustLoggedMsg(
        inWindow
          ? `Logged! Actual (${Math.round(sVal)}/1k) fell inside the predicted ${predShares.low}–${predShares.high} window. Confidence updated.`
          : `Logged! Actual (${Math.round(sVal)}/1k) landed outside ${predShares.low}–${predShares.high}. Future estimates adjusted honestly.`
      );
      setSharesPer1k('');
      setSignUps('');
      setShiftsCompleted('');
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  // Build Recharts predicted range vs actual data
  // Recharts supports stacked range bars: [low, high - low]
  const chartData =
    calibration.history.length > 0
      ? [...calibration.history]
          .reverse()
          .map((h, i) => ({
            name: `Post ${i + 1} (${h.draftId})`,
            low: h.predictedSharesPer1000Views.low,
            span: Math.max(2, h.predictedSharesPer1000Views.high - h.predictedSharesPer1000Views.low),
            high: h.predictedSharesPer1000Views.high,
            median: h.predictedSharesPer1000Views.median,
            actual: h.actualSharesPer1000Views,
            inRange: h.withinPredictedRange,
          }))
      : selectedDraft
      ? [
          {
            name: `Draft ${draftId} (next post)`,
            low: selectedDraft.sharesPer1000Views.low,
            span: Math.max(2, selectedDraft.sharesPer1000Views.high - selectedDraft.sharesPer1000Views.low),
            high: selectedDraft.sharesPer1000Views.high,
            median: selectedDraft.sharesPer1000Views.median,
            actual: sharesPer1k.trim() !== '' && Number.isFinite(Number(sharesPer1k)) ? Number(sharesPer1k) : null,
            inRange: true,
          },
        ]
      : [];

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-civic-700">
            Step 5 of 5 · Calibration loop
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-surface-ink">
            Reality Check: log what actually happened
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-surface-secondary">
            After you post, record real shares, link sign-ups, and completed pickup shifts. The
            model compares reality against its predicted range and updates the confidence label.
          </p>
        </div>

        <button
          type="button"
          onClick={fillSample}
          className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-civic-300 bg-civic-50 px-3 py-1.5 text-xs font-semibold text-civic-800 transition hover:bg-civic-100"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Fill sample field result
        </button>
      </div>

      {/* Live calibration status banner */}
      <section className="rounded-2xl border border-surface-border bg-white p-5 shadow-card">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-surface-secondary">
              Current model calibration
            </p>
            <ConfidenceBadge
              level={calibration.level}
              label={calibration.label}
              reason={calibration.explanation}
            />
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-surface-muted pt-3 text-center md:border-l md:border-t-0 md:pl-5 md:pt-0">
            <div>
              <div className="text-xl font-bold tabular-nums text-surface-ink">
                {calibration.loggedCount}
              </div>
              <div className="text-[11px] text-surface-secondary">Logged posts</div>
            </div>
            <div>
              <div className="text-xl font-bold tabular-nums text-civic-700">
                {calibration.inRangeCount}/{calibration.loggedCount || 0}
              </div>
              <div className="text-[11px] text-surface-secondary">In range</div>
            </div>
            <div>
              <div className="text-xl font-bold tabular-nums text-surface-ink">
                {calibration.shareMultiplier >= 1 ? '+' : ''}
                {Math.round((calibration.shareMultiplier - 1) * 100)}%
              </div>
              <div className="text-[11px] text-surface-secondary">Share drift</div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-surface-border bg-white p-5 shadow-card lg:col-span-5"
        >
          <div className="flex items-center gap-2 border-b border-surface-muted pb-3">
            <ClipboardCheck className="h-4 w-4 text-civic-700" aria-hidden="true" />
            <h3 className="text-sm font-bold text-surface-ink">Log post-campaign results</h3>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-surface-ink">
              Which draft did you publish?
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['A', 'B'] as const).map((id) => {
                const d = simulation ? (id === 'A' ? simulation.draftA : simulation.draftB) : null;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDraftId(id)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      draftId === id
                        ? id === 'A'
                          ? 'border-civic-500 bg-civic-50 text-civic-900 ring-1 ring-civic-200'
                          : 'border-warm-400 bg-warm-50 text-warm-900 ring-1 ring-warm-200'
                        : 'border-surface-border bg-white text-surface-secondary hover:bg-surface-canvas'
                    }`}
                  >
                    <div className="font-bold">Draft {id}</div>
                    <div className="truncate text-[11px]">
                      {d?.shortTitle || (id === 'A' ? 'Meals awaiting pickup' : 'Volunteer shift to fill')}
                    </div>
                  </button>
                );
              })}
            </div>
            {selectedDraft && (
              <p className="mt-1.5 text-[11px] text-surface-secondary">
                Predicted shares/1k:{' '}
                <strong className="font-semibold text-surface-ink tabular-nums">
                  {selectedDraft.sharesPer1000Views.low}–{selectedDraft.sharesPer1000Views.high}
                </strong>{' '}
                (median {selectedDraft.sharesPer1000Views.median})
              </p>
            )}
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-surface-ink">
              Real shares per 1,000 views
            </span>
            <input
              type="number"
              min={0}
              max={1000}
              inputMode="numeric"
              value={sharesPer1k}
              onChange={(e) => setSharesPer1k(e.target.value)}
              placeholder="e.g., 58"
              className="w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm tabular-nums text-surface-ink focus:border-civic-500 focus:outline-none focus:ring-2 focus:ring-civic-100"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-surface-ink">
                Sign-ups via link
              </span>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={signUps}
                onChange={(e) => setSignUps(e.target.value)}
                placeholder="e.g., 19"
                className="w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm tabular-nums text-surface-ink focus:border-civic-500 focus:outline-none focus:ring-2 focus:ring-civic-100"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-surface-ink">
                Pickup shifts completed
              </span>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={shiftsCompleted}
                onChange={(e) => setShiftsCompleted(e.target.value)}
                placeholder="e.g., 14"
                className="w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm tabular-nums text-surface-ink focus:border-civic-500 focus:outline-none focus:ring-2 focus:ring-civic-100"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-surface-ink">
              Field note (optional)
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Posted Thursday 7 PM + shared in 2 WhatsApp groups"
              className="w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-xs text-surface-ink focus:border-civic-500 focus:outline-none focus:ring-2 focus:ring-civic-100"
            />
          </label>

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {justLoggedMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-civic-200 bg-civic-50 px-3 py-2 text-xs text-civic-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-civic-700" aria-hidden="true" />
              <span>{justLoggedMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-civic-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-civic-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-600 focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {submitting ? 'Recalibrating...' : 'Save real result & update confidence'}
          </button>
        </form>

        {/* Chart: Predicted range vs Actual */}
        <section className="flex flex-col rounded-2xl border border-surface-border bg-white p-5 shadow-card lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-surface-ink">
                Predicted range vs. actual shares per 1,000 views
              </h3>
              <p className="text-xs text-surface-secondary">
                Shaded band = simulated 10th–90th percentile window · orange dot = real post result.
              </p>
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="flex h-64 flex-1 items-center justify-center rounded-xl border border-dashed border-surface-border bg-surface-canvas/50 text-center text-xs text-surface-secondary">
              Run a simulation first to plot predicted ranges against actual results.
            </div>
          ) : (
            <div className="h-64 w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 14, right: 20, left: 4, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E9E2" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#4B5955' }}
                    axisLine={{ stroke: '#DCE2DA' }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#4B5955' }}
                    axisLine={{ stroke: '#DCE2DA' }}
                    label={{
                      value: 'Shares / 1k views',
                      angle: -90,
                      position: 'insideLeft',
                      style: { fontSize: 11, fill: '#4B5955' },
                    }}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: string, item: { payload?: { low?: number; high?: number; median?: number } }) => {
                      if (name === 'span') {
                        return [
                          `${item.payload?.low}–${item.payload?.high} (median ${item.payload?.median})`,
                          'Predicted range',
                        ];
                      }
                      if (name === 'actual') {
                        return [`${value} shares / 1k`, 'Actual logged'];
                      }
                      return [null, null];
                    }}
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: '#DCE2DA',
                      fontSize: 12,
                    }}
                  />
                  {/* Invisible offset bar for low bound */}
                  <Bar dataKey="low" stackId="range" fill="transparent" barSize={38} />
                  {/* Visible range span bar (high - low) */}
                  <Bar
                    dataKey="span"
                    stackId="range"
                    fill="#93BFB1"
                    stroke="#2A6354"
                    strokeWidth={1.5}
                    radius={[6, 6, 6, 6]}
                    barSize={38}
                    name="span"
                  />
                  {/* Actual logged point */}
                  <Scatter
                    dataKey="actual"
                    fill="#C26D2D"
                    stroke="#FFFFFF"
                    strokeWidth={2}
                    name="actual"
                  />
                  {selectedDraft && calibration.history.length === 0 && (
                    <ReferenceLine
                      y={selectedDraft.sharesPer1000Views.median}
                      stroke="#1B4D43"
                      strokeDasharray="4 4"
                      label={{
                        value: `Median ${selectedDraft.sharesPer1000Views.median}`,
                        position: 'right',
                        fontSize: 10,
                        fill: '#1B4D43',
                      }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-surface-muted pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-surface-ink">
                <span className="h-2.5 w-4 rounded-sm border border-civic-600 bg-civic-300" />
                Predicted p10–p90 range
              </span>
              <span className="inline-flex items-center gap-1.5 text-surface-ink">
                <span className="h-2.5 w-2.5 rounded-full bg-warm-500 ring-1 ring-white" />
                Actual logged result
              </span>
            </div>

            {calibration.loggedCount > 0 && (
              <button
                type="button"
                onClick={onRerunWithCalibration}
                className="inline-flex items-center gap-1.5 font-semibold text-civic-700 hover:text-civic-900"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Re-run next draft with updated calibration
              </button>
            )}
          </div>
        </section>
      </div>

      {/* History table */}
      {calibration.history.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-surface-border bg-white shadow-card">
          <div className="border-b border-surface-muted px-5 py-3">
            <h3 className="text-sm font-bold text-surface-ink">Logged real results history</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-surface-canvas text-[11px] uppercase tracking-wide text-surface-secondary">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Draft</th>
                  <th className="px-4 py-2.5 font-semibold">Predicted shares/1k</th>
                  <th className="px-4 py-2.5 font-semibold">Actual shares/1k</th>
                  <th className="px-4 py-2.5 font-semibold">Sign-ups</th>
                  <th className="px-4 py-2.5 font-semibold">Shifts completed</th>
                  <th className="px-4 py-2.5 font-semibold">Match</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-muted">
                {calibration.history.map((h) => (
                  <tr key={h.id} className="hover:bg-surface-canvas/50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-surface-ink">{h.draftLabel}</div>
                      <div className="text-[11px] text-surface-secondary">{h.note}</div>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-surface-secondary">
                      {h.predictedSharesPer1000Views.low}–{h.predictedSharesPer1000Views.high}
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums text-surface-ink">
                      {h.actualSharesPer1000Views}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-surface-ink">{h.actualSignUps}</td>
                    <td className="px-4 py-3 tabular-nums text-surface-ink">
                      {h.actualShiftsCompleted}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          h.withinPredictedRange
                            ? 'bg-civic-50 text-civic-800 ring-1 ring-civic-200'
                            : 'bg-warm-50 text-warm-800 ring-1 ring-warm-200'
                        }`}
                      >
                        {h.withinPredictedRange ? 'In range' : 'Outside range'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
