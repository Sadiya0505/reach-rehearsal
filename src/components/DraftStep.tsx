import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Link2,
  MapPin,
  Sparkles,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import {
  CampaignGoal,
  CampaignScenario,
  Draft,
  DraftFormat,
  Suggestion,
} from '../types';
import { EXTRA_SCENARIOS } from '../data/demoScenario';
import { suggestDraftImprovements } from '../services/api';

interface DraftStepProps {
  campaignTitle: string;
  organization: string;
  draftA: Draft;
  draftB: Draft;
  onUpdateDraft: (id: 'A' | 'B', patch: Partial<Draft>) => void;
  onSwitchScenario: (scenario: CampaignScenario) => void;
  onContinue: () => void;
}

const GOALS: CampaignGoal[] = [
  'Volunteer sign-ups',
  'Blood donor bookings',
  'Health camp registrations',
  'Scheme deadline applications',
  'Event attendance',
];

const FORMATS: DraftFormat[] = ['Reel', 'Post', 'Story'];

interface DraftCardProps {
  draft: Draft;
  accent: 'teal' | 'warm';
  onChange: (patch: Partial<Draft>) => void;
  onSyncLink?: () => void;
  sharedLinkMatch: boolean;
}

const DraftCard: React.FC<DraftCardProps> = ({
  draft,
  accent,
  onChange,
  onSyncLink,
  sharedLinkMatch,
}) => {
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const [loadingSug, setLoadingSug] = useState(false);
  const [appliedId, setAppliedId] = useState<string | null>(null);

  const isTeal = accent === 'teal';
  const ringClass = isTeal
    ? 'border-civic-200 focus-within:border-civic-500'
    : 'border-warm-200 focus-within:border-warm-400';
  const badgeClass = isTeal
    ? 'bg-civic-700 text-white'
    : 'bg-warm-600 text-white';
  const tintHeader = isTeal ? 'bg-civic-50/70' : 'bg-warm-50/80';

  const handleSuggest = async () => {
    setLoadingSug(true);
    setAppliedId(null);
    try {
      const items = await suggestDraftImprovements(draft);
      setSuggestions(items);
    } finally {
      setLoadingSug(false);
    }
  };

  const applySuggestion = (s: Suggestion) => {
    onChange({
      openingHook: s.proposedHook,
      ...(s.proposedCaption ? { caption: s.proposedCaption } : {}),
    });
    setAppliedId(s.id);
  };

  const wordCount = draft.caption.trim().split(/\s+/).filter(Boolean).length;

  return (
    <section
      className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-card transition-shadow hover:shadow-card-hover ${ringClass}`}
      aria-label={`${draft.label} editor`}
    >
      {/* Card header */}
      <div className={`flex items-center justify-between gap-2 border-b border-surface-border px-4 py-3 ${tintHeader}`}>
        <div className="flex items-center gap-2.5">
          <span className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${badgeClass}`}>
            {draft.id}
          </span>
          <div>
            <h3 className="text-sm font-bold text-surface-ink">{draft.label}</h3>
            <p className="text-[11px] text-surface-secondary">
              {draft.shortTitle || 'Untitled opening'}
            </p>
          </div>
        </div>

        {/* Format pills */}
        <div className="inline-flex rounded-lg border border-surface-border bg-white p-0.5" role="group" aria-label="Post format">
          {FORMATS.map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => onChange({ format: fmt })}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                draft.format === fmt
                  ? isTeal
                    ? 'bg-civic-700 text-white'
                    : 'bg-warm-600 text-white'
                  : 'text-surface-secondary hover:text-surface-ink'
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Form body */}
      <div className="flex flex-1 flex-col gap-3.5 p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-surface-ink">Opening angle label</span>
            <input
              type="text"
              value={draft.shortTitle}
              onChange={(e) => onChange({ shortTitle: e.target.value })}
              placeholder={draft.id === 'A' ? 'e.g., Meals awaiting pickup' : 'e.g., Volunteer shift to fill'}
              className="w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-surface-ink placeholder:text-surface-secondary/60 focus:border-civic-500 focus:outline-none focus:ring-2 focus:ring-civic-100"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-surface-ink">Campaign goal</span>
            <select
              value={draft.goal}
              onChange={(e) => onChange({ goal: e.target.value as CampaignGoal })}
              className="w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-sm text-surface-ink focus:border-civic-500 focus:outline-none focus:ring-2 focus:ring-civic-100"
            >
              {GOALS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="mb-1 flex items-center justify-between text-xs font-semibold text-surface-ink">
            <span>Opening hook (first line / first 2 seconds)</span>
            <span className="font-normal text-surface-secondary">
              {draft.openingHook.trim().split(/\s+/).filter(Boolean).length} words
            </span>
          </span>
          <textarea
            rows={2}
            value={draft.openingHook}
            onChange={(e) => onChange({ openingHook: e.target.value })}
            placeholder="What stops a neighbour from scrolling past?"
            className="w-full resize-none rounded-xl border border-surface-border bg-surface-canvas/40 px-3 py-2 text-sm font-medium leading-relaxed text-surface-ink placeholder:font-normal placeholder:text-surface-secondary/60 focus:border-civic-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-civic-100"
          />
        </label>

        <label className="block">
          <span className="mb-1 flex items-center justify-between text-xs font-semibold text-surface-ink">
            <span>Full caption / spoken script</span>
            <span className="font-normal text-surface-secondary">{wordCount} words</span>
          </span>
          <textarea
            rows={4}
            value={draft.caption}
            onChange={(e) => onChange({ caption: e.target.value })}
            placeholder="Write the full urgent appeal in plain, everyday language..."
            className="w-full resize-none rounded-xl border border-surface-border bg-white px-3 py-2 text-sm leading-relaxed text-surface-ink placeholder:text-surface-secondary/60 focus:border-civic-500 focus:outline-none focus:ring-2 focus:ring-civic-100"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-surface-ink">
              <Link2 className="h-3.5 w-3.5 text-surface-secondary" aria-hidden="true" />
              CTA sign-up link
            </span>
            <div className="flex gap-1.5">
              <input
                type="url"
                value={draft.ctaLink}
                onChange={(e) => onChange({ ctaLink: e.target.value })}
                placeholder="https://your-ngo.org/join"
                className="w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-xs text-surface-ink placeholder:text-surface-secondary/60 focus:border-civic-500 focus:outline-none focus:ring-2 focus:ring-civic-100"
              />
              {!sharedLinkMatch && onSyncLink && (
                <button
                  type="button"
                  onClick={onSyncLink}
                  title="Match Draft A link for a fair test"
                  className="shrink-0 rounded-xl border border-surface-border px-2 py-1 text-[11px] font-semibold text-civic-700 hover:bg-civic-50"
                >
                  Sync
                </button>
              )}
            </div>
          </label>

          <label className="block">
            <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-surface-ink">
              <MapPin className="h-3.5 w-3.5 text-surface-secondary" aria-hidden="true" />
              Local area / landmark
            </span>
            <input
              type="text"
              value={draft.localLocation}
              onChange={(e) => onChange({ localLocation: e.target.value })}
              placeholder="e.g., Kolhapur · Rankala"
              className="w-full rounded-xl border border-surface-border bg-white px-3 py-2 text-xs text-surface-ink placeholder:text-surface-secondary/60 focus:border-civic-500 focus:outline-none focus:ring-2 focus:ring-civic-100"
            />
          </label>
        </div>

        {/* Suggest improvement button */}
        <div className="mt-1 border-t border-surface-muted pt-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleSuggest}
              disabled={loadingSug}
              className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-surface-canvas px-3 py-1.5 text-xs font-semibold text-civic-800 transition hover:border-civic-300 hover:bg-civic-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-600 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5 text-civic-600" aria-hidden="true" />
              <span>{loadingSug ? 'Reviewing opening...' : 'Suggest improvement'}</span>
            </button>
            <span className="text-[11px] text-surface-secondary">
              Rule-based mock (LLM-ready hook)
            </span>
          </div>

          {suggestions && (
            <div className="mt-3 space-y-2 rounded-xl border border-civic-100 bg-civic-50/50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wide text-civic-800">
                  Suggested revisions
                </span>
                <button
                  type="button"
                  onClick={() => setSuggestions(null)}
                  className="text-[11px] font-medium text-surface-secondary hover:text-surface-ink"
                >
                  Hide
                </button>
              </div>
              {suggestions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-lg border border-white bg-white p-2.5 text-xs shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-surface-ink">{s.title}</p>
                      <p className="mt-0.5 text-[11px] text-surface-secondary">{s.rationale}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => applySuggestion(s)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                        appliedId === s.id
                          ? 'bg-civic-100 text-civic-800'
                          : 'bg-civic-700 text-white hover:bg-civic-800'
                      }`}
                    >
                      {appliedId === s.id ? (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Applied
                        </>
                      ) : (
                        'Apply'
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5 rounded-md bg-surface-canvas px-2 py-1 text-[11px] italic text-surface-ink">
                    &ldquo;{s.proposedHook}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export const DraftStep: React.FC<DraftStepProps> = ({
  campaignTitle,
  organization,
  draftA,
  draftB,
  onUpdateDraft,
  onSwitchScenario,
  onContinue,
}) => {
  const isBlank = !draftA.openingHook.trim() && !draftB.openingHook.trim();
  const canContinue = draftA.openingHook.trim().length > 0 && draftB.openingHook.trim().length > 0;
  const sameLink = draftA.ctaLink.trim() === draftB.ctaLink.trim();

  return (
    <div className="animate-fade-up space-y-6">
      {/* Screen header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-civic-700">
            Step 1 of 5 · {organization || 'New Campaign'}
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-surface-ink">
            {campaignTitle || 'Compare two draft appeals'}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-surface-secondary">
            Keep the same sign-up link and goal in both cards so you test the{' '}
            <strong className="font-semibold text-surface-ink">opening hook</strong> fairly before
            posting.
          </p>
        </div>

        {/* Optional scenario switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-surface-secondary">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Examples:
          </span>
          {EXTRA_SCENARIOS.map((sc) => {
            const label =
              sc.id === 'kolhapur-food-rescue'
                ? 'Food rescue'
                : sc.id === 'kolhapur-blood-drive'
                ? 'Blood drive'
                : 'Scheme deadline';
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onSwitchScenario(sc)}
                className="rounded-full border border-surface-border bg-white px-2.5 py-1 text-[11px] font-medium text-surface-secondary transition hover:border-civic-300 hover:bg-civic-50 hover:text-civic-800"
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty state notice if user clicked Blank */}
      {isBlank && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-civic-300 bg-civic-50/50 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-civic-700" aria-hidden="true" />
            <div className="text-xs text-surface-ink">
              <p className="font-semibold">Starting with blank drafts</p>
              <p className="text-surface-secondary">
                Write an opening hook for both Draft A and Draft B, or pick an example above to
                rehearse right away.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSwitchScenario(EXTRA_SCENARIOS[0])}
            className="shrink-0 rounded-lg border border-civic-300 bg-white px-3 py-1.5 text-xs font-semibold text-civic-800 hover:bg-civic-100"
          >
            Fill Kolhapur food rescue
          </button>
        </div>
      )}

      {/* Side-by-side Draft cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <DraftCard
          draft={draftA}
          accent="teal"
          sharedLinkMatch={sameLink}
          onChange={(patch) => onUpdateDraft('A', patch)}
        />
        <DraftCard
          draft={draftB}
          accent="warm"
          sharedLinkMatch={sameLink}
          onChange={(patch) => onUpdateDraft('B', patch)}
          onSyncLink={() => onUpdateDraft('B', { ctaLink: draftA.ctaLink })}
        />
      </div>

      {/* Single primary action bar */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-surface-border bg-white p-4 shadow-card sm:flex-row sm:items-center">
        <div className="text-xs text-surface-secondary">
          {!sameLink && draftA.ctaLink && draftB.ctaLink ? (
            <span className="font-medium text-warm-700">
              Tip: both drafts currently have different links. Use the same link to keep the A/B
              test fair.
            </span>
          ) : canContinue ? (
            <span>Both drafts are ready. Next, tune the local community mix.</span>
          ) : (
            <span>Add an opening hook to both Draft A and Draft B to continue.</span>
          )}
        </div>
        <button
          type="button"
          onClick={onContinue}
          disabled={!canContinue}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-civic-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-civic-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-civic-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-surface-border disabled:text-surface-secondary"
        >
          <span>Choose audience</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
