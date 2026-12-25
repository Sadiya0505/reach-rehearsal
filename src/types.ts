export type DraftFormat = 'Reel' | 'Post' | 'Story';

export type CampaignGoal =
  | 'Volunteer sign-ups'
  | 'Blood donor bookings'
  | 'Health camp registrations'
  | 'Scheme deadline applications'
  | 'Event attendance';

export type PersonaId =
  | 'students'
  | 'working_professionals'
  | 'homemakers'
  | 'local_influencers'
  | 'elders'
  | 'past_volunteers';

export type HookType =
  | 'concrete_need'
  | 'shift_duty'
  | 'local_story'
  | 'urgent_deadline'
  | 'general_appeal';

export type ConfidenceLevel = 'Low' | 'Medium' | 'High';

export type StepId = 'draft' | 'audience' | 'simulate' | 'compare' | 'reality_check';

export interface PersonaConfig {
  id: PersonaId;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  /** Baseline probability of stopping to view an appeal */
  interest: number;
  /** Relative attention span (affects watching/reading through to CTA) */
  attentionSpan: number;
  /** Probability of sharing after watching a compelling appeal */
  sharingPropensity: number;
  /** Relative broadcast reach multiplier (extra edges / exposure weight) */
  reach: number;
  /** Propensity to click the sign-up link and act */
  actionAffinity: number;
}

export type PersonaMix = Record<PersonaId, number>;

export interface Draft {
  id: 'A' | 'B';
  label: string;
  shortTitle: string;
  goal: CampaignGoal;
  format: DraftFormat;
  openingHook: string;
  caption: string;
  ctaLink: string;
  localLocation: string;
}

export interface ScoredFeatures {
  hookType: HookType;
  hookTypeLabel: string;
  hookScore: number; // 0-1
  ctaClarity: number; // 0-1
  lengthScore: number; // 0-1
  formatFit: number; // 0-1
  localRelevance: number; // 0-1
  urgencySignal: number; // 0-1
  notes: string[];
}

export interface PercentileRange {
  low: number; // 10th percentile
  median: number; // 50th percentile
  high: number; // 90th percentile
}

export interface FunnelStats {
  saw: PercentileRange;
  watched: PercentileRange;
  shared: PercentileRange;
  signedUp: PercentileRange;
}

export interface PersonaShareStat {
  personaId: PersonaId;
  label: string;
  shortLabel: string;
  color: string;
  avgShares: number;
  shareOfTotal: number; // 0-100 percentage
}

export interface GraphNode {
  id: number;
  persona: PersonaId;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  degree: number;
  isSeed?: boolean;
}

export interface GraphEdge {
  source: number;
  target: number;
}

export interface NetworkGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  adjacency: number[][];
}

/** Per-step node state snapshot for animating one representative Monte Carlo run */
export type NodeActivationState = 0 | 1 | 2 | 3 | 4; // 0 unseen, 1 saw, 2 watched, 3 shared, 4 signed up

export interface AnimationFrame {
  tick: number;
  states: NodeActivationState[];
  sawCount: number;
  watchedCount: number;
  sharedCount: number;
  signedUpCount: number;
}

export interface ConfidenceAssessment {
  level: ConfidenceLevel;
  badgeText: string; // e.g. "Low: uncalibrated"
  reason: string;
  spreadRatio: number; // (high - low) / max(median, 1)
  loggedResultsCount: number;
}

export interface Suggestion {
  id: string;
  title: string;
  rationale: string;
  proposedHook: string;
  proposedCaption?: string;
  impactArea: 'opening' | 'local_relevance' | 'cta' | 'length';
  source: 'rule_template' | 'llm_api';
}

export interface DraftSimulationResult {
  draftId: 'A' | 'B';
  draftLabel: string;
  shortTitle: string;
  format: DraftFormat;
  features: ScoredFeatures;
  reach: PercentileRange;
  funnel: FunnelStats;
  sharesPer1000Views: PercentileRange;
  signUps: PercentileRange;
  personaShares: PersonaShareStat[];
  confidence: ConfidenceAssessment;
  suggestions: Suggestion[];
  /** Representative single-run timeline for live network spread animation */
  animationFrames: AnimationFrame[];
  /** Raw median-run counts across the 200 runs (for range histogram/debugging) */
  runReachSamples: number[];
}

export interface SimulationVerdict {
  headline: string;
  summary: string;
  winner: 'A' | 'B' | 'tie';
  withinUncertainty: boolean;
  overlapAmount: number;
}

export interface SimulateRequest {
  campaignId: string;
  campaignTitle: string;
  draftA: Draft;
  draftB: Draft;
  personaMix: PersonaMix;
  communitySize: number; // 300-500
  runs?: number; // defaults to 200
  seed?: number;
}

export interface SimulateResponse {
  simulationId: string;
  campaignId: string;
  communitySize: number;
  runs: number;
  seed: number;
  timestamp: string;
  calibrationApplied: CalibrationState;
  graph: {
    nodes: GraphNode[];
    edges: GraphEdge[];
  };
  draftA: DraftSimulationResult;
  draftB: DraftSimulationResult;
  verdict: SimulationVerdict;
  engine: 'client-ts-mirror' | 'fastapi-mesa-networkx';
}

export interface RealResultEntry {
  id: string;
  campaignId: string;
  draftId: 'A' | 'B';
  draftLabel: string;
  loggedAt: string;
  note: string;
  /** Real metrics entered after publishing */
  actualSharesPer1000Views: number;
  actualSignUps: number;
  actualShiftsCompleted: number;
  /** Snapshot of predicted ranges at the time of logging */
  predictedSharesPer1000Views: PercentileRange;
  predictedSignUps: PercentileRange;
  /** Whether actual shares/1k landed inside the p10-p90 predicted window */
  withinPredictedRange: boolean;
  errorRatio: number; // signed relative error vs predicted median
}

export interface CalibrationState {
  loggedCount: number;
  inRangeCount: number;
  level: ConfidenceLevel;
  label: string; // e.g., "Low: uncalibrated"
  explanation: string;
  /** Gentle multiplicative bias correction learned from real outcomes (clamped 0.7..1.35) */
  shareMultiplier: number;
  /** Spread adjustment factor reflecting empirical prediction error */
  uncertaintyMultiplier: number;
  lastUpdated: string | null;
  history: RealResultEntry[];
}

export interface LogResultRequest {
  campaignId: string;
  draftId: 'A' | 'B';
  draftLabel: string;
  note: string;
  actualSharesPer1000Views: number;
  actualSignUps: number;
  actualShiftsCompleted: number;
  predictedSharesPer1000Views: PercentileRange;
  predictedSignUps: PercentileRange;
}

export interface CampaignScenario {
  id: string;
  title: string;
  organization: string;
  city: string;
  summary: string;
  draftA: Draft;
  draftB: Draft;
  personaMix: PersonaMix;
  communitySize: number;
}
