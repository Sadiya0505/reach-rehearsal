import {
  AnimationFrame,
  CalibrationState,
  DraftFormat,
  NetworkGraph,
  NodeActivationState,
  PersonaId,
  ScoredFeatures,
} from '../types';
import { PERSONAS } from '../data/demoScenario';
import { SeededRandom } from './prng';

export interface SingleRunOutput {
  saw: number;
  watched: number;
  shared: number;
  signedUp: number;
  sharesByPersona: Record<PersonaId, number>;
  animationFrames?: AnimationFrame[];
}

function clamp(v: number, min = 0.01, max = 0.96): number {
  return Math.max(min, Math.min(max, v));
}

function getFormatParams(format: DraftFormat) {
  switch (format) {
    case 'Reel':
      return { baseExposure: 1.08, watchBoost: 1.06, shareBoost: 1.08, maxTicks: 8 };
    case 'Story':
      return { baseExposure: 0.94, watchBoost: 1.0, shareBoost: 0.92, maxTicks: 6 };
    case 'Post':
    default:
      return { baseExposure: 0.88, watchBoost: 0.94, shareBoost: 0.95, maxTicks: 7 };
  }
}

/**
 * Single agent-based simulation run mirroring a Mesa `ReachRehearsalModel`
 * running over a NetworkX small-world social graph.
 *
 * Each tick, newly exposed agents progress through:
 *   1. see      -> node becomes aware of the appeal
 *   2. watch    -> stops scrolling / reads past the opening hook
 *   3. share    -> forwards to WhatsApp groups / reposts, exposing neighbours
 *   4. sign up  -> follows the campaign link to commit
 */
export function runSingleAgentSimulation(
  graph: NetworkGraph,
  features: ScoredFeatures,
  format: DraftFormat,
  seed: number,
  calibration: CalibrationState,
  captureFrames = false
): SingleRunOutput {
  const rng = new SeededRandom(seed);
  const n = graph.nodes.length;
  const formatParams = getFormatParams(format);

  // State per agent: 0 unseen, 1 saw, 2 watched, 3 shared, 4 signedUp
  const states: NodeActivationState[] = new Array(n).fill(0);
  const exposedThisWave = new Uint8Array(n);
  const processedWatch = new Uint8Array(n);

  const sharesByPersona: Record<PersonaId, number> = {
    students: 0,
    working_professionals: 0,
    homemakers: 0,
    local_influencers: 0,
    elders: 0,
    past_volunteers: 0,
  };

  // Pick initial seeders (NGO's own follower start: mix of past volunteers + 1-2 local hubs)
  const volunteerNodes: number[] = [];
  const influencerNodes: number[] = [];
  const otherNodes: number[] = [];
  for (const node of graph.nodes) {
    if (node.persona === 'past_volunteers') volunteerNodes.push(node.id);
    else if (node.persona === 'local_influencers') influencerNodes.push(node.id);
    else otherNodes.push(node.id);
  }
  rng.shuffle(volunteerNodes);
  rng.shuffle(influencerNodes);
  rng.shuffle(otherNodes);

  const seedCount = Math.max(12, Math.round(n * 0.045));
  const initialSeeds: number[] = [];
  const pushFrom = (src: number[], count: number) => {
    for (let i = 0; i < count && i < src.length; i++) initialSeeds.push(src[i]);
  };
  pushFrom(volunteerNodes, Math.ceil(seedCount * 0.5));
  pushFrom(influencerNodes, Math.min(2, influencerNodes.length));
  pushFrom(otherNodes, seedCount - initialSeeds.length);

  // Initial exposure directly from the NGO's post + local feed
  const currentWave: number[] = [];
  for (const id of initialSeeds) {
    if (states[id] === 0) {
      states[id] = 1;
      exposedThisWave[id] = 1;
      currentWave.push(id);
    }
  }

  // Run-level environmental variability (timing, algorithm luck, competing news)
  // Scaled gently by uncertaintyMultiplier learned from Reality Check
  const envSpread = 0.16 * calibration.uncertaintyMultiplier;
  const runNoise = Math.max(0.68, Math.min(1.36, 1 + (rng.next() + rng.next() - 1) * envSpread * 1.4));

  const frames: AnimationFrame[] = [];
  let sawCount = currentWave.length;
  let watchedCount = 0;
  let sharedCount = 0;
  let signedUpCount = 0;

  if (captureFrames) {
    frames.push({
      tick: 0,
      states: [...states],
      sawCount,
      watchedCount,
      sharedCount,
      signedUpCount,
    });
  }

  // Passive algorithmic impression wave on tick 1 proportional to format & early hook quality
  const passiveReachTarget = Math.round(
    n * (0.14 + features.hookScore * 0.1 + features.formatFit * 0.06) * formatParams.baseExposure * runNoise
  );
  const shuffledAll = Array.from({ length: n }, (_, i) => i);
  rng.shuffle(shuffledAll);
  for (let i = 0; i < shuffledAll.length && i < passiveReachTarget; i++) {
    const id = shuffledAll[i];
    if (states[id] === 0) {
      states[id] = 1;
      sawCount++;
      currentWave.push(id);
    }
  }

  let frontier = currentWave;
  for (let tick = 1; tick <= formatParams.maxTicks && frontier.length > 0; tick++) {
    const nextFrontierSet = new Set<number>();
    const waveDecay = Math.pow(0.86, tick - 1);

    for (const id of frontier) {
      if (processedWatch[id]) continue;
      processedWatch[id] = 1;

      const node = graph.nodes[id];
      const persona = PERSONAS[node.persona];

      // Step 2: See -> Watch (hook quality + attention span + local relevance)
      const pWatch = clamp(
        (0.18 + features.hookScore * 0.34 + features.localRelevance * 0.14 + features.lengthScore * 0.1) *
          (0.62 + persona.interest * 0.32 + persona.attentionSpan * 0.24) *
          formatParams.watchBoost *
          waveDecay *
          Math.min(1.18, Math.max(0.82, runNoise)),
        0.08,
        0.86
      );

      if (rng.next() < pWatch) {
        states[id] = 2;
        watchedCount++;

        // Step 3: Watch -> Share (realistic 3%–10% share rate per viewer -> ~30–100 shares / 1k views)
        const pShare = clamp(
          persona.sharingPropensity *
            (0.08 + features.hookScore * 0.16 + features.localRelevance * 0.1 + features.urgencySignal * 0.06) *
            formatParams.shareBoost *
            calibration.shareMultiplier *
            waveDecay *
            runNoise,
          0.015,
          0.32
        );

        let didShare = false;
        if (rng.next() < pShare) {
          didShare = true;
          states[id] = 3;
          sharedCount++;
          sharesByPersona[node.persona] += 1;

          // Step 4: Expose neighbours when agent shares
          const nbrs = graph.adjacency[id];
          const exposureProb = clamp(
            (0.32 + features.localRelevance * 0.2 + (persona.reach - 0.9) * 0.18) *
              formatParams.baseExposure *
              Math.min(1.24, Math.max(0.76, runNoise)),
            0.2,
            0.82
          );
          for (const nbId of nbrs) {
            if (states[nbId] === 0 && rng.next() < exposureProb) {
              states[nbId] = 1;
              sawCount++;
              nextFrontierSet.add(nbId);
            }
          }
        }

        // Step 5: Sign-up action via campaign link (realistic local volunteer conversion)
        const actionBoost = didShare ? 1.85 : 1.0;
        const pSignUp = clamp(
          persona.actionAffinity *
            (0.1 + features.ctaClarity * 0.24 + features.urgencySignal * 0.14 + features.localRelevance * 0.1) *
            actionBoost *
            Math.min(1.2, Math.max(0.8, runNoise)),
          0.008,
          0.26
        );
        if (rng.next() < pSignUp) {
          states[id] = 4;
          signedUpCount++;
        }
      }
    }

    frontier = Array.from(nextFrontierSet);
    if (captureFrames) {
      frames.push({
        tick,
        states: [...states],
        sawCount,
        watchedCount,
        sharedCount,
        signedUpCount,
      });
    }
  }

  return {
    saw: sawCount,
    watched: watchedCount,
    shared: sharedCount,
    signedUp: signedUpCount,
    sharesByPersona,
    animationFrames: captureFrames ? frames : undefined,
  };
}
