import { Draft, ScoredFeatures, Suggestion } from '../types';

/**
 * Generates 2–3 plain-English opening revision suggestions.
 *
 * Defaults to transparent rule-based templates so the prototype works 100%
 * offline with zero API keys.
 *
 * LLM API HOOK:
 * Replace or wrap `generateSuggestionsForDraft` with a call to your backend
 * `POST /suggestions` endpoint (e.g., Gemini or OpenAI) by setting
 * `VITE_SUGGESTIONS_MODE=llm` and implementing the branch in `src/services/api.ts`.
 */
export function generateRuleBasedSuggestions(draft: Draft, features: ScoredFeatures): Suggestion[] {
  const suggestions: Suggestion[] = [];
  const city = draft.localLocation.split('·')[0].trim() || 'your area';
  const isFoodRescue =
    draft.caption.toLowerCase().includes('meal') || draft.openingHook.toLowerCase().includes('meal');
  const isBloodDrive =
    draft.caption.toLowerCase().includes('blood') || draft.openingHook.toLowerCase().includes('blood');
  const isScheme =
    draft.caption.toLowerCase().includes('kyc') ||
    draft.caption.toLowerCase().includes('ration') ||
    draft.caption.toLowerCase().includes('scheme');

  if (features.hookType === 'shift_duty' || features.hookType === 'general_appeal') {
    if (isFoodRescue) {
      suggestions.push({
        id: `${draft.id}-hook-concrete`,
        title: 'Lead with the meals waiting, not the shift slot',
        rationale:
          'Viewers stop and forward concrete stakes faster than open roster notices.',
        proposedHook: `42 hot meals are packed near Rankala Lake, ${city}—still waiting for a pickup ride tonight.`,
        proposedCaption: `42 freshly cooked meals are ready near Rankala Lake in ${city} and must reach two night shelters by 9:30 PM. Can you spare 45 minutes on a scooter or car? Tap the link to claim one pickup route tonight.`,
        impactArea: 'opening',
        source: 'rule_template',
      });
    } else if (isBloodDrive) {
      suggestions.push({
        id: `${draft.id}-hook-concrete`,
        title: 'Name the ward shortage in the first line',
        rationale:
          'Specific numbers help local viewers understand why sharing matters right now.',
        proposedHook: `Only 4 O-negative units remain at CPR Hospital, ${city} before Sunday surgeries.`,
        impactArea: 'opening',
        source: 'rule_template',
      });
    } else if (isScheme) {
      suggestions.push({
        id: `${draft.id}-hook-concrete`,
        title: 'Put the family impact in the opening sentence',
        rationale:
          'Plain-language consequences outperform official notice phrasing in community groups.',
        proposedHook: `Friday 6 PM is last call—after that, ${city} families risk paused ration & ₹2,000 support.`,
        impactArea: 'opening',
        source: 'rule_template',
      });
    } else {
      suggestions.push({
        id: `${draft.id}-hook-concrete`,
        title: 'Replace the broad opening with one concrete number',
        rationale:
          'A single count (meals, patients, seats, or hours left) helps neighbours picture the need immediately.',
        proposedHook: `18 local families in ${city} still need support before 8:00 PM tonight—can one neighbour step in?`,
        impactArea: 'opening',
        source: 'rule_template',
      });
    }
  } else {
    suggestions.push({
      id: `${draft.id}-hook-tighter`,
      title: 'Trim the opening to 12–16 punchy words',
      rationale:
        'Shorter first lines read cleanly inside the first 2 seconds of a Reel or Story preview.',
      proposedHook: isFoodRescue
        ? `42 hot meals in ${city} need a pickup by 9:30 PM—zero drivers booked yet.`
        : draft.openingHook.split(/[.!]/)[0].trim().slice(0, 96) + '—can you help tonight?',
      impactArea: 'opening',
      source: 'rule_template',
    });
  }

  if (features.localRelevance < 0.78) {
    suggestions.push({
      id: `${draft.id}-local`,
      title: 'Anchor to a landmark people immediately know',
      rationale:
        'Naming a neighbourhood or landmark increases forwarding inside local WhatsApp and college groups.',
      proposedHook: isFoodRescue
        ? `${draft.openingHook.replace(/\.$/, '')} (near Mahalaxmi Annakshetra & Rajarampuri).`
        : `${draft.openingHook.replace(/\.$/, '')} — right near ${city}'s main hub.`,
      proposedCaption: draft.caption.includes('Rajarampuri')
        ? draft.caption
        : `${draft.caption} Pickup and drop points are both within 15 minutes of ${city} central neighbourhoods.`,
      impactArea: 'local_relevance',
      source: 'rule_template',
    });
  } else {
    suggestions.push({
      id: `${draft.id}-forward-nudge`,
      title: 'Add a quiet “share with one group” nudge',
      rationale:
        'Even people who cannot volunteer tonight often forward the appeal if you tell them who to tag.',
      proposedHook: draft.openingHook,
      proposedCaption: draft.caption.toLowerCase().includes('forward')
        ? draft.caption
        : `${draft.caption} Even if you cannot step out tonight, forwarding this to one local scooter or society group helps fill the route.`,
      impactArea: 'local_relevance',
      source: 'rule_template',
    });
  }

  if (features.ctaClarity < 0.8 || features.lengthScore < 0.78) {
    suggestions.push({
      id: `${draft.id}-cta`,
      title: 'Make the sign-up step feel quick and low-effort',
      rationale:
        'Stating the exact time commitment (e.g., 45 minutes) reduces drop-off between watching and signing up.',
      proposedHook: draft.openingHook,
      proposedCaption: draft.caption.toLowerCase().includes('45') || draft.caption.toLowerCase().includes('10 minute')
        ? draft.caption
        : `${draft.caption.replace(/\s*$/, '')} Form takes under 60 seconds—one 45-minute trip makes the difference.`,
      impactArea: 'cta',
      source: 'rule_template',
    });
  } else {
    suggestions.push({
      id: `${draft.id}-cta-contrast`,
      title: 'Test a direct question right before the link',
      rationale:
        'A simple yes/no question keeps readers engaged right as they decide whether to tap the campaign link.',
      proposedHook: draft.openingHook,
      proposedCaption: draft.caption.includes('?')
        ? draft.caption
        : `${draft.caption.replace(/\s*$/, '')} Could you take one route before 9:30 PM? Tap the link to confirm.`,
      impactArea: 'cta',
      source: 'rule_template',
    });
  }

  return suggestions.slice(0, 3);
}

/**
 * Single hook point for swapping in a real LLM API later.
 * Set `useRemoteLlm` / backend endpoint in `services/api.ts` when an API key is configured.
 */
export async function fetchSuggestionsWithFallback(
  draft: Draft,
  features: ScoredFeatures
): Promise<Suggestion[]> {
  return generateRuleBasedSuggestions(draft, features);
}
