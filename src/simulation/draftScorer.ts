import { Draft, HookType, ScoredFeatures } from '../types';

const CONCRETE_NEED_TERMS = [
  'meal',
  'meals',
  'hot',
  'food',
  'left',
  'unit',
  'units',
  'waste',
  'waiting',
  'packed',
  'patient',
  'patients',
  'family',
  'families',
  'shelter',
  'child',
  'children',
  'pause',
  'paused',
  'risk',
  'save',
];

const SHIFT_DUTY_TERMS = [
  'shift',
  'shifts',
  'schedule',
  'duties',
  'duty',
  'available',
  'timings',
  'organize',
  'organizing',
  'applicable',
  'beneficiaries',
  'mandatory',
  'guidelines',
  'notice',
  'announcement',
  'volunteers needed',
];

const URGENCY_TERMS = [
  'tonight',
  'today',
  'right now',
  'now',
  'by ',
  'before ',
  'pm',
  'am',
  'hour',
  'hours',
  'minutes',
  'last call',
  'deadline',
  'saturday',
  'friday',
  'sunday',
  '48',
  'urgent',
  'emergency',
];

const LOCAL_TERMS = [
  'kolhapur',
  'rankala',
  'rajarampuri',
  'mahalaxmi',
  'karveer',
  'shivaji',
  'cpr',
  'tarabai',
  'shahupuri',
  'ward',
  'chowk',
  'shelter',
  'campus',
  'college',
  'neighbour',
  'neighbor',
  'local',
  'society',
  'street',
  'near ',
];

const CTA_ACTION_TERMS = [
  'tap',
  'claim',
  'book',
  'sign up',
  'sign-up',
  'register',
  'link',
  'forward',
  'share',
  'bring',
  'join',
  'minutes',
];

const HOOK_LABELS: Record<HookType, string> = {
  concrete_need: 'Concrete urgent need',
  local_story: 'Specific local story',
  urgent_deadline: 'Time-bound deadline',
  shift_duty: 'Administrative shift notice',
  general_appeal: 'General community appeal',
};

function clamp(v: number, min = 0.08, max = 0.98): number {
  return Math.max(min, Math.min(max, v));
}

function countHits(text: string, words: string[]): number {
  let count = 0;
  for (const w of words) {
    if (text.includes(w)) count++;
  }
  return count;
}

/**
 * Rule-based feature extractor mirroring `backend/app/simulation/runner.py`.
 * Scores observable writing qualities: hook type, CTA clarity, length fit,
 * format fit, local relevance, and urgency signal.
 *
 * Notice: we never expose these as a single "viral score" — they feed the
 * agent-based simulation where stochastic social spread determines ranges.
 */
export function scoreDraftFeatures(draft: Draft): ScoredFeatures {
  const hook = draft.openingHook.toLowerCase();
  const caption = draft.caption.toLowerCase();
  const combined = `${hook} ${caption} ${draft.localLocation.toLowerCase()}`;

  const concreteHits = countHits(hook, CONCRETE_NEED_TERMS);
  const dutyHits = countHits(hook, SHIFT_DUTY_TERMS);
  const urgencyHits = countHits(combined, URGENCY_TERMS);
  const localHits = countHits(combined, LOCAL_TERMS);
  const ctaHits = countHits(caption, CTA_ACTION_TERMS);
  const hasNumbers = /\d/.test(draft.openingHook);
  const hasQuestion = draft.caption.includes('?');
  const hasValidUrl = draft.ctaLink.trim().startsWith('http') || draft.ctaLink.trim().includes('.');

  // Determine hook type
  let hookType: HookType = 'general_appeal';
  let hookScore = 0.44;
  const notes: string[] = [];

  if (concreteHits >= 2 && dutyHits === 0) {
    hookType = 'concrete_need';
    hookScore = 0.78 + Math.min(0.14, (hasNumbers ? 0.08 : 0) + concreteHits * 0.02);
    notes.push('Opens with concrete, visual stakes that people immediately picture.');
  } else if (urgencyHits >= 2 && dutyHits === 0) {
    hookType = 'urgent_deadline';
    hookScore = 0.72 + Math.min(0.12, hasNumbers ? 0.07 : 0.02);
    notes.push('Leads with a clear deadline, reducing hesitation before scrolling past.');
  } else if (localHits >= 2 && dutyHits === 0) {
    hookType = 'local_story';
    hookScore = 0.7 + (hasNumbers ? 0.05 : 0);
    notes.push('Grounds the opening in a recognizable neighborhood reference.');
  } else if (dutyHits >= 1) {
    hookType = 'shift_duty';
    hookScore = 0.46 + (hasNumbers ? 0.06 : 0);
    notes.push('Opens like a roster or notice—clear, but less likely to trigger sharing.');
  } else {
    hookType = 'general_appeal';
    hookScore = 0.42 + (hasNumbers ? 0.05 : 0);
    notes.push('Opening is broad; adding a concrete count or place helps people stop.');
  }

  // Subtle bonus for concise, punchy opening lines
  const hookWords = draft.openingHook.trim().split(/\s+/).filter(Boolean).length;
  if (hookWords >= 8 && hookWords <= 20) {
    hookScore += 0.04;
  } else if (hookWords > 26 || hookWords < 5) {
    hookScore -= 0.08;
    notes.push(
      hookWords < 5
        ? 'Opening hook is very short—consider adding who, where, or how urgent.'
        : 'Opening hook is long; trimming below 20 words improves first-glance retention.'
    );
  }

  // Local relevance
  const locationBonus = draft.localLocation.trim().length > 12 ? 0.14 : draft.localLocation.trim().length > 3 ? 0.06 : 0;
  const localRelevance = clamp(0.32 + localHits * 0.13 + locationBonus);
  if (localHits < 2) {
    notes.push('Add a specific landmark, ward, or neighbourhood to raise local forwarding.');
  }

  // CTA clarity
  const ctaClarity = clamp(
    0.35 + (hasValidUrl ? 0.28 : -0.1) + Math.min(0.28, ctaHits * 0.07) + (hasQuestion ? 0.06 : 0)
  );
  if (!hasValidUrl) {
    notes.push('No clear sign-up link detected—people who care may drop off without a direct path.');
  }

  // Caption length fit (ideal varies by format)
  const wordCount = draft.caption.trim().split(/\s+/).filter(Boolean).length;
  const idealMin = draft.format === 'Story' ? 12 : draft.format === 'Reel' ? 22 : 28;
  const idealMax = draft.format === 'Story' ? 38 : draft.format === 'Reel' ? 62 : 90;
  let lengthScore = 0.86;
  if (wordCount < idealMin) {
    lengthScore = clamp(0.86 - ((idealMin - wordCount) / idealMin) * 0.45, 0.35, 0.86);
  } else if (wordCount > idealMax) {
    lengthScore = clamp(0.86 - ((wordCount - idealMax) / 60) * 0.45, 0.35, 0.86);
  }

  // Format fit (Reels carry stronger passive reach; Stories move fast; Posts hold detail well)
  let formatFit = 0.72;
  if (draft.format === 'Reel') {
    formatFit = 0.84;
  } else if (draft.format === 'Story') {
    formatFit = urgencyHits >= 2 ? 0.78 : 0.64;
  } else {
    formatFit = draft.goal === 'Scheme deadline applications' ? 0.78 : 0.66;
  }

  const urgencySignal = clamp(0.24 + urgencyHits * 0.14);

  return {
    hookType,
    hookTypeLabel: HOOK_LABELS[hookType],
    hookScore: clamp(hookScore),
    ctaClarity,
    lengthScore,
    formatFit,
    localRelevance,
    urgencySignal,
    notes,
  };
}
