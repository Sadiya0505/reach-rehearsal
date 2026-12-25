import {
  CalibrationState,
  ConfidenceAssessment,
  ConfidenceLevel,
  Draft,
  DraftSimulationResult,
  LogResultRequest,
  NetworkGraph,
  PercentileRange,
  PersonaId,
  PersonaShareStat,
  RealResultEntry,
  SimulateRequest,
  SimulateResponse,
  SimulationVerdict,
} from '../types';
import { PERSONA_ORDER, PERSONAS } from '../data/demoScenario';
import { scoreDraftFeatures } from './draftScorer';
import { buildSmallWorldGraph } from './graph';
import { runSingleAgentSimulation } from './model';
import { hashString } from './prng';
import { generateRuleBasedSuggestions } from './suggestions';

export function createInitialCalibration(): CalibrationState {
  return {
    loggedCount: 0,
    inRangeCount: 0,
    level: 'Low',
    label: 'Low: uncalibrated',
    explanation:
      'No real campaign results have been logged yet. Treat these ranges as rough directional estimates until you compare against posted results.',
    shareMultiplier: 1.0,
    uncertaintyMultiplier: 1.0,
    lastUpdated: null,
    history: [],
  };
}

export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return Math.round(sorted[lo]);
  const weight = idx - lo;
  return Math.round(sorted[lo] * (1 - weight) + sorted[hi] * weight);
}

function computeRange(values: number[]): PercentileRange {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    low: percentile(sorted, 0.1),
    median: percentile(sorted, 0.5),
    high: percentile(sorted, 0.9),
  };
}

export function evaluateConfidence(
  reach: PercentileRange,
  calibration: CalibrationState
): ConfidenceAssessment {
  const spreadRatio = (reach.high - reach.low) / Math.max(reach.median, 1);

  if (calibration.loggedCount === 0) {
    return {
      level: 'Low',
      badgeText: 'Low: uncalibrated',
      reason: `No real post results logged yet (run-to-run spread is ±${Math.round((spreadRatio / 2) * 100)}%).`,
      spreadRatio,
      loggedResultsCount: 0,
    };
  }

  const hitRate = calibration.inRangeCount / calibration.loggedCount;

  if (calibration.loggedCount >= 3 && hitRate >= 0.66 && spreadRatio <= 0.65) {
    return {
      level: 'High',
      badgeText: 'High: calibrated locally',
      reason: `${calibration.inRangeCount} of ${calibration.loggedCount} real posts landed inside the predicted range with tight run spread.`,
      spreadRatio,
      loggedResultsCount: calibration.loggedCount,
    };
  }

  if (calibration.loggedCount >= 1 && hitRate >= 0.5 && spreadRatio <= 0.95) {
    return {
      level: 'Medium',
      badgeText: `Medium: ${calibration.loggedCount} real ${calibration.loggedCount === 1 ? 'check' : 'checks'}`,
      reason: `${calibration.inRangeCount} of ${calibration.loggedCount} logged results matched the range; more posts tighten this further.`,
      spreadRatio,
      loggedResultsCount: calibration.loggedCount,
    };
  }

  return {
    level: 'Low',
    badgeText: calibration.loggedCount > 0 ? 'Low: recalibrating' : 'Low: uncalibrated',
    reason:
      hitRate < 0.5
        ? `Only ${calibration.inRangeCount} of ${calibration.loggedCount} real posts fell in range—uncertainty widened honestly.`
        : `High run-to-run variance (±${Math.round((spreadRatio / 2) * 100)}%) across this community graph.`,
    spreadRatio,
    loggedResultsCount: calibration.loggedCount,
  };
}

/**
 * Recomputes global calibration state after logging a real post outcome.
 * Adjusts both the share multiplier (gentle shrinkage toward empirical reality)
 * and uncertainty multiplier (widens ranges if predictions missed).
 */
export function applyRealResultToCalibration(
  current: CalibrationState,
  req: LogResultRequest
): { entry: RealResultEntry; calibration: CalibrationState } {
  const withinPredictedRange =
    req.actualSharesPer1000Views >= req.predictedSharesPer1000Views.low &&
    req.actualSharesPer1000Views <= req.predictedSharesPer1000Views.high;

  const predMedian = Math.max(1, req.predictedSharesPer1000Views.median);
  const errorRatio = (req.actualSharesPer1000Views - predMedian) / predMedian;

  const entry: RealResultEntry = {
    id: `res-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    campaignId: req.campaignId,
    draftId: req.draftId,
    draftLabel: req.draftLabel,
    loggedAt: new Date().toISOString(),
    note: req.note.trim() || `Logged outcome for ${req.draftLabel}`,
    actualSharesPer1000Views: req.actualSharesPer1000Views,
    actualSignUps: req.actualSignUps,
    actualShiftsCompleted: req.actualShiftsCompleted,
    predictedSharesPer1000Views: req.predictedSharesPer1000Views,
    predictedSignUps: req.predictedSignUps,
    withinPredictedRange,
    errorRatio,
  };

  const history = [entry, ...current.history];
  const loggedCount = history.length;
  const inRangeCount = history.filter((h) => h.withinPredictedRange).length;
  const hitRate = inRangeCount / loggedCount;

  // Smooth bias correction using observed / predicted median across history
  const avgRatio =
    history.reduce(
      (acc, h) => acc + Math.max(0.55, Math.min(1.6, h.actualSharesPer1000Views / Math.max(1, h.predictedSharesPer1000Views.median))),
      0
    ) / loggedCount;
  const weight = Math.min(0.65, loggedCount * 0.22);
  const shareMultiplier = Number(
    Math.max(0.7, Math.min(1.35, 1 + (avgRatio - 1) * weight)).toFixed(3)
  );

  // If real outcomes fall inside range, tighten slightly; if outside, widen honestly
  const meanAbsErr = history.reduce((acc, h) => acc + Math.abs(h.errorRatio), 0) / loggedCount;
  const uncertaintyMultiplier = Number(
    Math.max(0.82, Math.min(1.45, hitRate >= 0.66 ? 0.96 - Math.min(0.12, loggedCount * 0.03) : 1 + meanAbsErr * 0.35)).toFixed(3)
  );

  let level: ConfidenceLevel = 'Low';
  let label = 'Low: uncalibrated';
  let explanation = '';

  if (loggedCount >= 3 && hitRate >= 0.66) {
    level = 'High';
    label = `High: ${inRangeCount}/${loggedCount} in range`;
    explanation = `Confidence moved up because ${inRangeCount} of ${loggedCount} real posts landed inside the predicted window. Bias adjustment is now ${shareMultiplier >= 1 ? '+' : ''}${Math.round((shareMultiplier - 1) * 100)}%.`;
  } else if (hitRate >= 0.5) {
    level = 'Medium';
    label = `Medium: ${inRangeCount}/${loggedCount} in range`;
    explanation = withinPredictedRange
      ? `Your latest real result (${req.actualSharesPer1000Views} shares per 1,000 views) landed inside the predicted ${req.predictedSharesPer1000Views.low}–${req.predictedSharesPer1000Views.high} window. Confidence moved from ${current.level} to Medium (${inRangeCount}/${loggedCount} matched). Log 3+ consistent posts to reach High.`
      : `Real result (${req.actualSharesPer1000Views}/1k views) was outside the latest window, keeping confidence at Medium (${inRangeCount}/${loggedCount} matched). Future ranges shifted by ${shareMultiplier >= 1 ? '+' : ''}${Math.round((shareMultiplier - 1) * 100)}%.`;
  } else {
    level = 'Low';
    label = 'Low: recalibrating';
    explanation = `Your logged result (${req.actualSharesPer1000Views} shares per 1,000 views) fell outside the predicted ${req.predictedSharesPer1000Views.low}–${req.predictedSharesPer1000Views.high} range. Confidence stays Low while the model adjusts future ranges by ${shareMultiplier >= 1 ? '+' : ''}${Math.round((shareMultiplier - 1) * 100)}% and widens uncertainty.`;
  }

  return {
    entry,
    calibration: {
      loggedCount,
      inRangeCount,
      level,
      label,
      explanation,
      shareMultiplier,
      uncertaintyMultiplier,
      lastUpdated: entry.loggedAt,
      history,
    },
  };
}

function simulateSingleDraft(
  draft: Draft,
  graph: NetworkGraph,
  runs: number,
  baseSeed: number,
  calibration: CalibrationState
): DraftSimulationResult {
  const features = scoreDraftFeatures(draft);
  const sawArr: number[] = [];
  const watchedArr: number[] = [];
  const sharedArr: number[] = [];
  const signedUpArr: number[] = [];
  const sharesPer1kArr: number[] = [];
  const personaShareTotals: Record<PersonaId, number> = {
    students: 0,
    working_professionals: 0,
    homemakers: 0,
    local_influencers: 0,
    elders: 0,
    past_volunteers: 0,
  };

  // Run Monte Carlo batch
  const draftSeedOffset = draft.id === 'A' ? 101 : 907;
  let representativeFrames = undefined as DraftSimulationResult['animationFrames'] | undefined;
  const medianTargetRun = Math.floor(runs / 2);

  for (let r = 0; r < runs; r++) {
    const out = runSingleAgentSimulation(
      graph,
      features,
      draft.format,
      baseSeed + draftSeedOffset + r * 37,
      calibration,
      r === medianTargetRun
    );
    sawArr.push(out.saw);
    watchedArr.push(out.watched);
    sharedArr.push(out.shared);
    signedUpArr.push(out.signedUp);
    sharesPer1kArr.push((out.shared / Math.max(1, out.saw)) * 1000);

    for (const pId of PERSONA_ORDER) {
      personaShareTotals[pId] += out.sharesByPersona[pId];
    }
    if (out.animationFrames) {
      representativeFrames = out.animationFrames;
    }
  }

  const reach = computeRange(sawArr);
  const watched = computeRange(watchedArr);
  const shared = computeRange(sharedArr);
  const signedUp = computeRange(signedUpArr);
  const sharesPer1000Views = computeRange(sharesPer1kArr);

  const totalAvgShares = PERSONA_ORDER.reduce((acc, id) => acc + personaShareTotals[id] / runs, 0) || 1;
  const personaShares: PersonaShareStat[] = PERSONA_ORDER.map((id) => {
    const avg = personaShareTotals[id] / runs;
    return {
      personaId: id,
      label: PERSONAS[id].label,
      shortLabel: PERSONAS[id].shortLabel,
      color: PERSONAS[id].color,
      avgShares: Number(avg.toFixed(1)),
      shareOfTotal: Math.round((avg / totalAvgShares) * 100),
    };
  }).sort((a, b) => b.avgShares - a.avgShares);

  return {
    draftId: draft.id,
    draftLabel: draft.label,
    shortTitle: draft.shortTitle || `Opening ${draft.id}`,
    format: draft.format,
    features,
    reach,
    funnel: { saw: reach, watched, shared, signedUp },
    sharesPer1000Views,
    signUps: signedUp,
    personaShares,
    confidence: evaluateConfidence(reach, calibration),
    suggestions: generateRuleBasedSuggestions(draft, features),
    animationFrames: representativeFrames || [],
    runReachSamples: sawArr,
  };
}

function buildVerdict(
  a: DraftSimulationResult,
  b: DraftSimulationResult,
  calibration: CalibrationState
): SimulationVerdict {
  const overlapStart = Math.max(a.reach.low, b.reach.low);
  const overlapEnd = Math.min(a.reach.high, b.reach.high);
  const overlapAmount = Math.max(0, overlapEnd - overlapStart);
  const diffMedian = a.reach.median - b.reach.median;
  const minMedianDiff = Math.abs(diffMedian);

  if (minMedianDiff <= 8) {
    return {
      headline: 'Too close to call — within uncertainty',
      summary: `Both drafts land in nearly the same reach range (${a.reach.low}–${a.reach.high} vs. ${b.reach.low}–${b.reach.high}). Pick the version that feels clearest to your volunteers, or revise one opening and re-run.`,
      winner: 'tie',
      withinUncertainty: true,
      overlapAmount,
    };
  }

  const leader = diffMedian > 0 ? a : b;
  const trailer = diffMedian > 0 ? b : a;

  if (overlapAmount > 0) {
    return {
      headline: `${leader.draftLabel} leans ahead, but ranges overlap — within uncertainty`,
      summary: `${leader.draftLabel} (“${leader.shortTitle}”) averages higher median reach (${leader.reach.median} vs. ${trailer.reach.median}) and shares (${leader.sharesPer1000Views.median} vs. ${trailer.sharesPer1000Views.median} per 1,000 views), yet the 10th–90th percentile ranges overlap by ${overlapAmount} people. ${calibration.loggedCount === 0 ? 'Because the model is uncalibrated, treat this as a gentle nudge—revise the weaker opening or log your real result after posting.' : 'Treat this difference cautiously until more real posts narrow the overlap.'}`,
      winner: leader.draftId,
      withinUncertainty: true,
      overlapAmount,
    };
  }

  return {
    headline: `${leader.draftLabel} reaches more people with separated ranges`,
    summary: `Across 200 simulated runs, ${leader.draftLabel} (“${leader.shortTitle}”) stays above ${trailer.draftLabel} even at its cautious 10th-percentile estimate (${leader.reach.low} vs. ${trailer.reach.high}). ${calibration.loggedCount === 0 ? 'Still verify in the real world after posting—this audience is synthetic.' : 'Consistent real-world checks strengthen trust in this gap.'}`,
    winner: leader.draftId,
    withinUncertainty: false,
    overlapAmount: 0,
  };
}

/**
 * Full 200-run Monte Carlo comparison mirroring `POST /simulate` on the
 * FastAPI + Mesa + NetworkX backend.
 */
export function runMonteCarloComparison(
  request: SimulateRequest,
  calibration: CalibrationState
): SimulateResponse {
  const runs = request.runs ?? 200;
  const seed =
    request.seed ??
    (hashString(
      `${request.campaignId}|${request.communitySize}|${JSON.stringify(request.personaMix)}|${request.draftA.openingHook}|${request.draftB.openingHook}`
    ) %
      99999) +
      1;

  const graph = buildSmallWorldGraph(request.communitySize, request.personaMix, seed);

  const draftA = simulateSingleDraft(request.draftA, graph, runs, seed, calibration);
  const draftB = simulateSingleDraft(request.draftB, graph, runs, seed, calibration);
  const verdict = buildVerdict(draftA, draftB, calibration);

  return {
    simulationId: `sim-${Date.now()}-${seed}`,
    campaignId: request.campaignId,
    communitySize: graph.nodes.length,
    runs,
    seed,
    timestamp: new Date().toISOString(),
    calibrationApplied: calibration,
    graph: {
      nodes: graph.nodes,
      edges: graph.edges,
    },
    draftA,
    draftB,
    verdict,
    engine: 'client-ts-mirror',
  };
}
