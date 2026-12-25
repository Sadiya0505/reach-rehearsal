import React, { useMemo } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, Users } from 'lucide-react';
import { PersonaId, PersonaMix } from '../types';
import { DEFAULT_MIX, PERSONA_ORDER, PERSONAS } from '../data/demoScenario';
import { buildSmallWorldGraph } from '../simulation/graph';
import { SocialGraphCanvas } from './SocialGraphCanvas';

interface AudienceStepProps {
  personaMix: PersonaMix;
  communitySize: number;
  onChangeMix: (next: PersonaMix) => void;
  onChangeCommunitySize: (size: number) => void;
  onBack: () => void;
  onRunSimulation: () => void;
}

/**
 * Rebalances the other 5 sliders smoothly so all 6 personas always sum to 100%.
 */
function rebalanceMix(current: PersonaMix, changedId: PersonaId, rawNext: number): PersonaMix {
  const nextVal = Math.max(0, Math.min(80, Math.round(rawNext)));
  const remainingTarget = 100 - nextVal;
  const others = PERSONA_ORDER.filter((id) => id !== changedId);
  const otherSum = others.reduce((acc, id) => acc + current[id], 0);

  const updated = { ...current, [changedId]: nextVal };

  if (otherSum <= 0) {
    const share = Math.floor(remainingTarget / others.length);
    let left = remainingTarget;
    others.forEach((id, idx) => {
      const val = idx === others.length - 1 ? left : share;
      updated[id] = val;
      left -= val;
    });
    return updated;
  }

  let assigned = nextVal;
  const exacts = others.map((id) => ({
    id,
    exact: (current[id] / otherSum) * remainingTarget,
  }));

  for (const e of exacts) {
    updated[e.id] = Math.floor(e.exact);
    assigned += updated[e.id];
  }

  const byRemainder = [...exacts].sort(
    (a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact))
  );
  let i = 0;
  while (assigned < 100) {
    updated[byRemainder[i % byRemainder.length].id] += 1;
    assigned++;
    i++;
  }
  while (assigned > 100) {
    const id = byRemainder[i % byRemainder.length].id;
    if (updated[id] > 0) {
      updated[id] -= 1;
      assigned--;
    }
    i++;
  }
  return updated;
}

export const AudienceStep: React.FC<AudienceStepProps> = ({
  personaMix,
  communitySize,
  onChangeMix,
  onChangeCommunitySize,
  onBack,
  onRunSimulation,
}) => {
  const totalPct = PERSONA_ORDER.reduce((acc, id) => acc + personaMix[id], 0);

  // Preview small-world graph reflects live persona mix & community size
  const previewGraph = useMemo(
    () => buildSmallWorldGraph(communitySize, personaMix, 2027),
    [communitySize, personaMix]
  );

  const handleSlider = (id: PersonaId, val: number) => {
    onChangeMix(rebalanceMix(personaMix, id, val));
  };

  const resetKolhapurMix = () => {
    onChangeMix({ ...DEFAULT_MIX });
    onChangeCommunitySize(400);
  };

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-civic-700">
            Step 2 of 5 · Synthetic local community
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-surface-ink">
            Who is in your local audience?
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-surface-secondary">
            Adjust the six persona sliders—they automatically stay balanced at{' '}
            <strong className="font-semibold text-surface-ink">100%</strong>. Each persona has a
            different attention span, sharing habit, and neighbourhood reach.
          </p>
        </div>

        <button
          type="button"
          onClick={resetKolhapurMix}
          className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-surface-border bg-white px-3 py-1.5 text-xs font-medium text-surface-secondary transition hover:border-civic-300 hover:text-surface-ink"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Kolhapur mix
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Persona sliders + Community size */}
        <section className="rounded-2xl border border-surface-border bg-white p-5 shadow-card lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-surface-muted pb-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-civic-700" aria-hidden="true" />
              <h3 className="text-sm font-bold text-surface-ink">Persona mix</h3>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                totalPct === 100
                  ? 'bg-civic-50 text-civic-800 ring-1 ring-civic-200'
                  : 'bg-warm-50 text-warm-800 ring-1 ring-warm-200'
              }`}
            >
              Total: {totalPct}%
            </span>
          </div>

          <div className="space-y-4">
            {PERSONA_ORDER.map((id) => {
              const p = PERSONAS[id];
              const pct = personaMix[id];
              const count = Math.round((pct / 100) * communitySize);
              return (
                <div key={id} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: p.color }}
                        aria-hidden="true"
                      />
                      <label htmlFor={`slider-${id}`} className="text-sm font-semibold text-surface-ink">
                        {p.label}
                      </label>
                    </div>
                    <div className="flex items-baseline gap-2 tabular-nums">
                      <span className="text-[11px] text-surface-secondary">~{count} people</span>
                      <span className="w-10 text-right text-sm font-bold text-surface-ink">{pct}%</span>
                    </div>
                  </div>
                  <input
                    id={`slider-${id}`}
                    type="range"
                    min={0}
                    max={65}
                    step={1}
                    value={pct}
                    onChange={(e) => handleSlider(id, Number(e.target.value))}
                    className="civic-slider"
                    style={{ ['--slider-color' as string]: p.color }}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-surface-secondary">
                    <span>{p.description}</span>
                    <span className="hidden text-[10px] font-medium text-surface-secondary/80 sm:inline">
                      Share {Math.round(p.sharingPropensity * 100)}% · Reach {p.reach.toFixed(1)}×
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Community size */}
          <div className="mt-6 rounded-xl border border-surface-border bg-surface-canvas p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <label htmlFor="community-size" className="text-sm font-semibold text-surface-ink">
                  Synthetic community size
                </label>
                <p className="text-xs text-surface-secondary">
                  300–500 local people connected in a small-world network (family, college &amp;
                  neighbourhood clusters).
                </p>
              </div>
              <span className="shrink-0 rounded-lg bg-white px-3 py-1 text-base font-bold tabular-nums text-civic-800 shadow-sm ring-1 ring-surface-border">
                {communitySize}
              </span>
            </div>
            <input
              id="community-size"
              type="range"
              min={300}
              max={500}
              step={20}
              value={communitySize}
              onChange={(e) => onChangeCommunitySize(Number(e.target.value))}
              className="civic-slider mt-3"
            />
            <div className="mt-1 flex justify-between text-[11px] text-surface-secondary">
              <span>300 nodes (ward circle)</span>
              <span>400 nodes (neighbourhood)</span>
              <span>500 nodes (wider city)</span>
            </div>
          </div>
        </section>

        {/* Right: Small-world social graph preview */}
        <aside className="flex flex-col rounded-2xl border border-surface-border bg-white p-5 shadow-card lg:col-span-5">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-surface-ink">Social graph preview</h3>
              <p className="text-xs text-surface-secondary">
                {previewGraph.nodes.length} nodes · {previewGraph.edges.length} connections (small-world)
              </p>
            </div>
            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-surface-secondary">
              Watts-Strogatz
            </span>
          </div>

          <div className="flex-1 overflow-hidden rounded-xl border border-surface-muted bg-surface-canvas/70 p-1">
            <SocialGraphCanvas
              nodes={previewGraph.nodes}
              edges={previewGraph.edges}
              mode="persona"
              height={320}
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
            {PERSONA_ORDER.map((id) => {
              const p = PERSONAS[id];
              return (
                <div key={id} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: p.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-surface-ink">{p.shortLabel}</span>
                  <span className="ml-auto tabular-nums text-surface-secondary">{personaMix[id]}%</span>
                </div>
              );
            })}
          </div>

          <p className="mt-3 border-t border-surface-muted pt-2.5 text-[11px] leading-relaxed text-surface-secondary">
            Larger ringed dots represent local influencers and past volunteers who bridge multiple
            friend circles.
          </p>
        </aside>
      </div>

      {/* Action bar */}
      <div className="flex flex-col-reverse items-stretch justify-between gap-3 rounded-2xl border border-surface-border bg-white p-4 shadow-card sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-surface-border px-4 py-2.5 text-sm font-medium text-surface-secondary transition hover:bg-surface-muted hover:text-surface-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to drafts
        </button>

        <button
          type="button"
          onClick={onRunSimulation}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-civic-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-civic-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-600 focus-visible:ring-offset-2"
        >
          <span>Run 200 simulations</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
