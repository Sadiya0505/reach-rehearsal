import { CampaignScenario, PersonaConfig, PersonaId, PersonaMix } from '../types';

export const PERSONA_ORDER: PersonaId[] = [
  'past_volunteers',
  'students',
  'working_professionals',
  'homemakers',
  'local_influencers',
  'elders',
];

export const PERSONAS: Record<PersonaId, PersonaConfig> = {
  past_volunteers: {
    id: 'past_volunteers',
    label: 'Past volunteers',
    shortLabel: 'Past volunteers',
    description: 'Already helped before; most likely to act and pass urgent appeals on.',
    color: '#1B4D43',
    interest: 0.86,
    attentionSpan: 0.82,
    sharingPropensity: 0.54,
    reach: 1.25,
    actionAffinity: 0.42,
  },
  students: {
    id: 'students',
    label: 'College students',
    shortLabel: 'Students',
    description: 'Fast to watch Reels and forward urgent local stories to campus groups.',
    color: '#2F8A7B',
    interest: 0.68,
    attentionSpan: 0.58,
    sharingPropensity: 0.44,
    reach: 1.35,
    actionAffinity: 0.24,
  },
  working_professionals: {
    id: 'working_professionals',
    label: 'Working professionals',
    shortLabel: 'Professionals',
    description: 'Short attention window, but strong evening scooter/car pickup capacity.',
    color: '#3F6A8A',
    interest: 0.52,
    attentionSpan: 0.48,
    sharingPropensity: 0.25,
    reach: 1.05,
    actionAffinity: 0.26,
  },
  homemakers: {
    id: 'homemakers',
    label: 'Homemakers & families',
    shortLabel: 'Homemakers',
    description: 'High care for food waste and active sharers inside housing-society groups.',
    color: '#C26D2D',
    interest: 0.74,
    attentionSpan: 0.72,
    sharingPropensity: 0.46,
    reach: 1.15,
    actionAffinity: 0.2,
  },
  local_influencers: {
    id: 'local_influencers',
    label: 'Local influencers',
    shortLabel: 'Influencers',
    description: 'Small share of community, wide reach when an appeal feels real and local.',
    color: '#9E4B5A',
    interest: 0.58,
    attentionSpan: 0.52,
    sharingPropensity: 0.5,
    reach: 2.35,
    actionAffinity: 0.16,
  },
  elders: {
    id: 'elders',
    label: 'Elders & retirees',
    shortLabel: 'Elders',
    description: 'Patient readers who forward trusted civic notices to family circles.',
    color: '#7A7654',
    interest: 0.62,
    attentionSpan: 0.78,
    sharingPropensity: 0.34,
    reach: 0.9,
    actionAffinity: 0.14,
  },
};

export const KOLHAPUR_FOOD_RESCUE_DEMO: CampaignScenario = {
  id: 'kolhapur-food-rescue',
  title: 'Evening Surplus Meal Rescue — Kolhapur',
  organization: 'Annadaan Seva Kolhapur',
  city: 'Kolhapur',
  summary:
    'Food rescue NGO recruiting local volunteers to collect surplus meals tonight. Compare opening with the meals waiting for pickup versus opening with the volunteer shift to fill.',
  communitySize: 400,
  personaMix: {
    students: 28,
    working_professionals: 22,
    homemakers: 18,
    local_influencers: 6,
    elders: 12,
    past_volunteers: 14,
  },
  draftA: {
    id: 'A',
    label: 'Draft A',
    shortTitle: 'Meals awaiting pickup',
    goal: 'Volunteer sign-ups',
    format: 'Reel',
    openingHook:
      '42 hot meals are packed at Mahalaxmi Annakshetra in Kolhapur right now—with no pickup driver yet.',
    caption:
      '42 freshly cooked meals are waiting near Rankala Lake, Kolhapur. If they are not picked up by 9:30 PM tonight, they go to waste. Can you spare 45 minutes on a scooter or car to deliver to two night shelters in Rajarampuri? Tap the link to claim tonight’s route.',
    ctaLink: 'https://annadaan-kolhapur.org/volunteer/tonight',
    localLocation: 'Kolhapur · Rankala & Rajarampuri',
  },
  draftB: {
    id: 'B',
    label: 'Draft B',
    shortTitle: 'Volunteer shift to fill',
    goal: 'Volunteer sign-ups',
    format: 'Reel',
    openingHook:
      'We have 3 open volunteer pickup shifts to fill for our evening food rescue schedule.',
    caption:
      'Volunteers needed: 3 open evening pickup shifts available from 8:00 PM to 9:30 PM. Duties include collecting sealed meal boxes and dropping them off at partner shelters in Kolhapur. Please review the shift timings and complete the sign-up form using the link below.',
    ctaLink: 'https://annadaan-kolhapur.org/volunteer/tonight',
    localLocation: 'Kolhapur',
  },
};

export const EXTRA_SCENARIOS: CampaignScenario[] = [
  KOLHAPUR_FOOD_RESCUE_DEMO,
  {
    id: 'kolhapur-blood-drive',
    title: 'Emergency O-Negative Blood Drive',
    organization: 'Sahyadri Civic Blood Bank',
    city: 'Kolhapur',
    summary:
      'Urgent Saturday donor drive after low ward reserves. Compare a specific ward story against a general donor notice.',
    communitySize: 380,
    personaMix: {
      students: 32,
      working_professionals: 26,
      homemakers: 12,
      local_influencers: 6,
      elders: 10,
      past_volunteers: 14,
    },
    draftA: {
      id: 'A',
      label: 'Draft A',
      shortTitle: 'Named hospital shortage',
      goal: 'Blood donor bookings',
      format: 'Reel',
      openingHook:
        'Only 4 units of O-negative blood are left at CPR Hospital, Kolhapur before Sunday surgeries.',
      caption:
        'Four units left is a single road accident away from zero. Our mobile camp sits near Shivaji Chowk this Saturday, 9 AM to 2 PM. Takes 30 minutes to donate and keeps three patients safe. Book your 10-minute slot at the link.',
      ctaLink: 'https://sahyadriblood.org/book/cpr-sat',
      localLocation: 'Kolhapur · Shivaji Chowk',
    },
    draftB: {
      id: 'B',
      label: 'Draft B',
      shortTitle: 'General camp announcement',
      goal: 'Blood donor bookings',
      format: 'Post',
      openingHook: 'Join our community blood donation camp this Saturday morning in Kolhapur.',
      caption:
        'We are organizing a blood donation drive for local hospitals. Healthy adults aged 18–60 are welcome to participate and support the community. Registration details and timing are available on our link.',
      ctaLink: 'https://sahyadriblood.org/book/cpr-sat',
      localLocation: 'Kolhapur',
    },
  },
  {
    id: 'scheme-deadline-alert',
    title: 'PM-KISAN & Ration e-KYC Deadline',
    organization: 'Karveer Civic Helpdesk',
    city: 'Kolhapur',
    summary:
      '48-hour reminder for local families to finish e-KYC before benefits pause. Compare concrete deadline stakes vs. circular wording.',
    communitySize: 420,
    personaMix: {
      students: 16,
      working_professionals: 20,
      homemakers: 28,
      local_influencers: 5,
      elders: 22,
      past_volunteers: 9,
    },
    draftA: {
      id: 'A',
      label: 'Draft A',
      shortTitle: '48-hour family stake',
      goal: 'Scheme deadline applications',
      format: 'Story',
      openingHook:
        'Friday 6 PM is the last call—after that, Kolhapur families risk paused ration & ₹2,000 support.',
      caption:
        'Bring just your Aadhaar and ration card to the Karveer Ward Office helpdesk before Friday evening. Free assistance takes 10 minutes—please forward this to a parent or neighbour who may miss the deadline.',
      ctaLink: 'https://karveer-helpdesk.org/ekyc-checklist',
      localLocation: 'Kolhapur · Karveer Ward Office',
    },
    draftB: {
      id: 'B',
      label: 'Draft B',
      shortTitle: 'Official circular notice',
      goal: 'Scheme deadline applications',
      format: 'Post',
      openingHook: 'Important notice regarding the upcoming e-KYC verification deadline.',
      caption:
        'Beneficiaries under applicable welfare schemes are requested to complete mandatory e-KYC verification at the nearest centre prior to the cutoff date. Check document guidelines at the link provided.',
      ctaLink: 'https://karveer-helpdesk.org/ekyc-checklist',
      localLocation: 'Kolhapur',
    },
  },
];

export const BLANK_DRAFT = (id: 'A' | 'B'): DraftScenarioBlank => ({
  id,
  label: `Draft ${id}`,
  shortTitle: '',
  goal: 'Volunteer sign-ups',
  format: 'Reel',
  openingHook: '',
  caption: '',
  ctaLink: '',
  localLocation: '',
});

type DraftScenarioBlank = CampaignScenario['draftA'];

export const DEFAULT_MIX: PersonaMix = { ...KOLHAPUR_FOOD_RESCUE_DEMO.personaMix };

/** Sample realistic post-campaign entry offered as a quick-fill button inside Reality Check */
export const SAMPLE_REAL_RESULT = {
  draftId: 'A' as const,
  note: 'Posted Thursday 7:15 PM on Instagram Reels + 2 Kolhapur volunteer WhatsApp groups',
  actualSharesPer1000Views: 112,
  actualSignUps: 22,
  actualShiftsCompleted: 16,
};
