import {
  CalibrationState,
  Draft,
  LogResultRequest,
  RealResultEntry,
  SimulateRequest,
  SimulateResponse,
  Suggestion,
} from '../types';
import { scoreDraftFeatures } from '../simulation/draftScorer';
import {
  applyRealResultToCalibration,
  createInitialCalibration,
  runMonteCarloComparison,
} from '../simulation/monteCarlo';
import { fetchSuggestionsWithFallback } from '../simulation/suggestions';

const STORAGE_KEY = 'reach_rehearsal_calibration_v1';

/**
 * Optional FastAPI backend URL (set `VITE_API_BASE_URL=http://localhost:8000`
 * in `.env.local` to route requests to the Python Mesa + NetworkX server).
 * When unset or unreachable, every endpoint transparently runs client-side
 * so the prototype works completely offline with zero setup errors.
 */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';

function loadLocalCalibration(): CalibrationState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialCalibration();
    const parsed = JSON.parse(raw) as CalibrationState;
    if (typeof parsed.loggedCount !== 'number') return createInitialCalibration();
    return parsed;
  } catch {
    return createInitialCalibration();
  }
}

function saveLocalCalibration(state: CalibrationState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in restricted browser modes
  }
}

/**
 * POST /simulate
 * Runs 200 seeded Monte Carlo simulations across a small-world social graph
 * for both Draft A and Draft B and returns percentile ranges + confidence.
 */
export async function simulateCampaign(request: SimulateRequest): Promise<SimulateResponse> {
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      if (res.ok) {
        return (await res.json()) as SimulateResponse;
      }
    } catch {
      // Fall back cleanly to offline client-side engine
    }
  }

  const calibration = loadLocalCalibration();
  return runMonteCarloComparison(request, calibration);
}

/**
 * POST /results
 * Logs real post-campaign metrics (shares per 1,000 views, sign-ups via link,
 * shifts completed) and returns the recalibrated confidence state.
 */
export async function logRealResult(
  request: LogResultRequest
): Promise<{ entry: RealResultEntry; calibration: CalibrationState }> {
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/results`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      if (res.ok) {
        const data = (await res.json()) as { entry: RealResultEntry; calibration: CalibrationState };
        saveLocalCalibration(data.calibration);
        return data;
      }
    } catch {
      // Fall back cleanly to localStorage calibration
    }
  }

  const current = loadLocalCalibration();
  const updated = applyRealResultToCalibration(current, request);
  saveLocalCalibration(updated.calibration);
  return updated;
}

/**
 * GET /calibration
 * Returns current confidence label, calibration multipliers, and logged history.
 */
export async function getCalibration(): Promise<CalibrationState> {
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/calibration`);
      if (res.ok) {
        const data = (await res.json()) as CalibrationState;
        saveLocalCalibration(data);
        return data;
      }
    } catch {
      // Fall back cleanly to offline calibration state
    }
  }
  return loadLocalCalibration();
}

/**
 * Helper to reset logged calibration entries back to "Low: uncalibrated" for demo replays.
 */
export function resetCalibrationLocal(): CalibrationState {
  const fresh = createInitialCalibration();
  saveLocalCalibration(fresh);
  return fresh;
}

/**
 * POST /suggestions (rule-based template mock with clean LLM API hook).
 */
export async function suggestDraftImprovements(draft: Draft): Promise<Suggestion[]> {
  if (API_BASE_URL) {
    try {
      const res = await fetch(`${API_BASE_URL}/suggestions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      if (res.ok) {
        return (await res.json()) as Suggestion[];
      }
    } catch {
      // Fall back cleanly to local rule-based templates
    }
  }
  const features = scoreDraftFeatures(draft);
  return fetchSuggestionsWithFallback(draft, features);
}

export function isRemoteBackendConfigured(): boolean {
  return Boolean(API_BASE_URL);
}
