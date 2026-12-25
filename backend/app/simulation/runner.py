"""Monte Carlo runner & draft feature scorer mirroring src/simulation/."""

from __future__ import annotations

import hashlib
import time
from datetime import datetime, timezone
from typing import Dict, List, Tuple

import numpy as np

from app.models import (
    CalibrationState,
    ConfidenceAssessment,
    Draft,
    DraftSimulationResult,
    FunnelStats,
    GraphPayload,
    LogResultRequest,
    PercentileRange,
    PersonaId,
    PersonaShareStat,
    RealResultEntry,
    ScoredFeatures,
    SimulateRequest,
    SimulateResponse,
    SimulationVerdict,
)
from app.services.suggestions import generate_rule_suggestions
from app.simulation.graph import PERSONA_CONFIG, PERSONA_ORDER, build_small_world_graph
from app.simulation.mesa_model import ReachRehearsalModel

CONCRETE_TERMS = ["meal", "meals", "hot", "food", "left", "unit", "waste", "waiting", "packed", "family", "shelter"]
DUTY_TERMS = ["shift", "shifts", "schedule", "duties", "duty", "available", "timings", "notice", "volunteers needed"]
URGENCY_TERMS = ["tonight", "today", "now", "by ", "before ", "pm", "am", "hour", "minute", "deadline", "urgent"]
LOCAL_TERMS = ["kolhapur", "rankala", "rajarampuri", "mahalaxmi", "karveer", "shivaji", "ward", "chowk", "local", "near "]
CTA_TERMS = ["tap", "claim", "book", "sign up", "sign-up", "register", "link", "forward", "share"]


def _clamp(v: float, lo: float = 0.08, hi: float = 0.98) -> float:
    return max(lo, min(hi, v))


def score_draft_features(draft: Draft) -> ScoredFeatures:
    hook = draft.openingHook.lower()
    caption = draft.caption.lower()
    combined = f"{hook} {caption} {draft.localLocation.lower()}"

    concrete_hits = sum(1 for t in CONCRETE_TERMS if t in hook)
    duty_hits = sum(1 for t in DUTY_TERMS if t in hook)
    urgency_hits = sum(1 for t in URGENCY_TERMS if t in combined)
    local_hits = sum(1 for t in LOCAL_TERMS if t in combined)
    cta_hits = sum(1 for t in CTA_TERMS if t in caption)
    has_num = any(c.isdigit() for c in draft.openingHook)

    notes: List[str] = []
    if concrete_hits >= 2 and duty_hits == 0:
        hook_type, hook_label = "concrete_need", "Concrete urgent need"
        hook_score = 0.78 + min(0.14, (0.08 if has_num else 0.0) + concrete_hits * 0.02)
        notes.append("Opens with concrete stakes viewers immediately picture.")
    elif urgency_hits >= 2 and duty_hits == 0:
        hook_type, hook_label = "urgent_deadline", "Time-bound deadline"
        hook_score = 0.72 + (0.07 if has_num else 0.02)
    elif duty_hits >= 1:
        hook_type, hook_label = "shift_duty", "Administrative shift notice"
        hook_score = 0.46 + (0.06 if has_num else 0.0)
        notes.append("Opens like a shift roster—clear, but shared less often.")
    else:
        hook_type, hook_label = "general_appeal", "General community appeal"
        hook_score = 0.42 + (0.05 if has_num else 0.0)

    local_relevance = _clamp(0.32 + local_hits * 0.13 + (0.14 if len(draft.localLocation) > 12 else 0.06))
    cta_clarity = _clamp(0.35 + (0.28 if "." in draft.ctaLink else -0.1) + min(0.28, cta_hits * 0.07))
    words = len(draft.caption.split())
    ideal_min, ideal_max = (12, 38) if draft.format == "Story" else (22, 62) if draft.format == "Reel" else (28, 90)
    length_score = 0.86 if ideal_min <= words <= ideal_max else 0.62
    format_fit = 0.84 if draft.format == "Reel" else 0.72 if draft.format == "Story" else 0.68
    urgency_signal = _clamp(0.24 + urgency_hits * 0.14)

    return ScoredFeatures(
        hookType=hook_type,
        hookTypeLabel=hook_label,
        hookScore=_clamp(hook_score),
        ctaClarity=cta_clarity,
        lengthScore=length_score,
        formatFit=format_fit,
        localRelevance=local_relevance,
        urgencySignal=urgency_signal,
        notes=notes,
    )


def _range(values: List[int | float]) -> PercentileRange:
    arr = np.asarray(values, dtype=float)
    return PercentileRange(
        low=int(round(float(np.percentile(arr, 10)))),
        median=int(round(float(np.percentile(arr, 50)))),
        high=int(round(float(np.percentile(arr, 90)))),
    )


def evaluate_confidence(reach: PercentileRange, calibration: CalibrationState) -> ConfidenceAssessment:
    spread_ratio = (reach.high - reach.low) / max(reach.median, 1)
    if calibration.loggedCount == 0:
        return ConfidenceAssessment(
            level="Low",
            badgeText="Low: uncalibrated",
            reason=f"No real post results logged yet (run-to-run spread is ±{round(spread_ratio * 50)}%).",
            spreadRatio=round(spread_ratio, 3),
            loggedResultsCount=0,
        )
    hit_rate = calibration.inRangeCount / calibration.loggedCount
    if calibration.loggedCount >= 3 and hit_rate >= 0.66 and spread_ratio <= 0.65:
        return ConfidenceAssessment(
            level="High",
            badgeText="High: calibrated locally",
            reason=f"{calibration.inRangeCount} of {calibration.loggedCount} real posts landed inside predicted range.",
            spreadRatio=round(spread_ratio, 3),
            loggedResultsCount=calibration.loggedCount,
        )
    if hit_rate >= 0.5 and spread_ratio <= 0.95:
        return ConfidenceAssessment(
            level="Medium",
            badgeText=f"Medium: {calibration.loggedCount} real {'check' if calibration.loggedCount == 1 else 'checks'}",
            reason=f"{calibration.inRangeCount} of {calibration.loggedCount} logged results matched the range.",
            spreadRatio=round(spread_ratio, 3),
            loggedResultsCount=calibration.loggedCount,
        )
    return ConfidenceAssessment(
        level="Low",
        badgeText="Low: recalibrating",
        reason="Real results fell outside the predicted window—uncertainty widened honestly.",
        spreadRatio=round(spread_ratio, 3),
        loggedResultsCount=calibration.loggedCount,
    )


def _simulate_draft(draft: Draft, graph, runs: int, base_seed: int, calibration: CalibrationState) -> DraftSimulationResult:
    features = score_draft_features(draft)
    saw, watched, shared, signed_up, shares_per_1k = [], [], [], [], []
    persona_totals: Dict[PersonaId, int] = {p: 0 for p in PERSONA_ORDER}
    offset = 101 if draft.id == "A" else 907
    frames = []

    for r in range(runs):
        model = ReachRehearsalModel(
            graph=graph,
            features=features,
            draft_format=draft.format,
            calibration=calibration,
            seed=base_seed + offset + r * 37,
            capture_frames=(r == runs // 2),
        )
        out = model.run_all()
        saw.append(out["saw"])
        watched.append(out["watched"])
        shared.append(out["shared"])
        signed_up.append(out["signedUp"])
        shares_per_1k.append((out["shared"] / max(1, out["saw"])) * 1000.0)
        for p in PERSONA_ORDER:
            persona_totals[p] += out["sharesByPersona"][p]
        if out["frames"]:
            frames = out["frames"]

    reach_r = _range(saw)
    watched_r = _range(watched)
    shared_r = _range(shared)
    signup_r = _range(signed_up)
    s1k_r = _range(shares_per_1k)

    total_avg = sum(persona_totals[p] / runs for p in PERSONA_ORDER) or 1.0
    persona_shares = sorted(
        [
            PersonaShareStat(
                personaId=p,
                label=PERSONA_CONFIG[p]["label"],
                shortLabel=PERSONA_CONFIG[p]["shortLabel"],
                color=PERSONA_CONFIG[p]["color"],
                avgShares=round(persona_totals[p] / runs, 1),
                shareOfTotal=round((persona_totals[p] / runs / total_avg) * 100),
            )
            for p in PERSONA_ORDER
        ],
        key=lambda x: x.avgShares,
        reverse=True,
    )

    return DraftSimulationResult(
        draftId=draft.id,
        draftLabel=draft.label,
        shortTitle=draft.shortTitle or f"Opening {draft.id}",
        format=draft.format,
        features=features,
        reach=reach_r,
        funnel=FunnelStats(saw=reach_r, watched=watched_r, shared=shared_r, signedUp=signup_r),
        sharesPer1000Views=s1k_r,
        signUps=signup_r,
        personaShares=persona_shares,
        confidence=evaluate_confidence(reach_r, calibration),
        suggestions=generate_rule_suggestions(draft, features),
        animationFrames=frames,
        runReachSamples=saw,
    )


def run_monte_carlo(req: SimulateRequest, calibration: CalibrationState) -> SimulateResponse:
    if req.seed is not None:
        seed = req.seed
    else:
        digest = hashlib.sha256(
            f"{req.campaignId}|{req.communitySize}|{req.draftA.openingHook}|{req.draftB.openingHook}".encode()
        ).hexdigest()
        seed = (int(digest[:8], 16) % 99999) + 1

    graph, nodes_payload, edges_payload = build_small_world_graph(
        community_size=req.communitySize,
        persona_mix=req.personaMix,
        seed=seed,
    )
    res_a = _simulate_draft(req.draftA, graph, req.runs, seed, calibration)
    res_b = _simulate_draft(req.draftB, graph, req.runs, seed, calibration)

    overlap = max(0, min(res_a.reach.high, res_b.reach.high) - max(res_a.reach.low, res_b.reach.low))
    diff = res_a.reach.median - res_b.reach.median
    if abs(diff) <= 8:
        verdict = SimulationVerdict(
            headline="Too close to call — within uncertainty",
            summary="Both drafts land inside nearly the same reach range across 200 runs.",
            winner="tie",
            withinUncertainty=True,
            overlapAmount=overlap,
        )
    else:
        leader, trailer = (res_a, res_b) if diff > 0 else (res_b, res_a)
        verdict = SimulationVerdict(
            headline=(
                f"{leader.draftLabel} leans ahead, but ranges overlap — within uncertainty"
                if overlap > 0
                else f"{leader.draftLabel} reaches more people with separated ranges"
            ),
            summary=(
                f"{leader.draftLabel} averages higher median reach ({leader.reach.median} vs. {trailer.reach.median})."
            ),
            winner=leader.draftId,
            withinUncertainty=overlap > 0,
            overlapAmount=overlap,
        )

    return SimulateResponse(
        simulationId=f"sim-{int(time.time())}-{seed}",
        campaignId=req.campaignId,
        communitySize=len(nodes_payload),
        runs=req.runs,
        seed=seed,
        timestamp=datetime.now(timezone.utc).isoformat(),
        calibrationApplied=calibration,
        graph=GraphPayload(nodes=nodes_payload, edges=edges_payload),
        draftA=res_a,
        draftB=res_b,
        verdict=verdict,
    )


def apply_real_result(current: CalibrationState, req: LogResultRequest) -> Tuple[RealResultEntry, CalibrationState]:
    in_range = (
        req.predictedSharesPer1000Views.low
        <= req.actualSharesPer1000Views
        <= req.predictedSharesPer1000Views.high
    )
    pred_med = max(1, req.predictedSharesPer1000Views.median)
    error_ratio = (req.actualSharesPer1000Views - pred_med) / pred_med

    entry = RealResultEntry(
        id=f"res-{int(time.time() * 1000)}",
        campaignId=req.campaignId,
        draftId=req.draftId,
        draftLabel=req.draftLabel,
        loggedAt=datetime.now(timezone.utc).isoformat(),
        note=req.note or f"Logged outcome for {req.draftLabel}",
        actualSharesPer1000Views=req.actualSharesPer1000Views,
        actualSignUps=req.actualSignUps,
        actualShiftsCompleted=req.actualShiftsCompleted,
        predictedSharesPer1000Views=req.predictedSharesPer1000Views,
        predictedSignUps=req.predictedSignUps,
        withinPredictedRange=in_range,
        errorRatio=round(error_ratio, 3),
    )

    history = [entry] + current.history
    logged_count = len(history)
    in_range_count = sum(1 for h in history if h.withinPredictedRange)
    hit_rate = in_range_count / logged_count

    avg_ratio = sum(
        max(0.55, min(1.6, h.actualSharesPer1000Views / max(1, h.predictedSharesPer1000Views.median)))
        for h in history
    ) / logged_count
    weight = min(0.65, logged_count * 0.22)
    share_mult = round(max(0.7, min(1.35, 1.0 + (avg_ratio - 1.0) * weight)), 3)

    mean_abs_err = sum(abs(h.errorRatio) for h in history) / logged_count
    unc_mult = round(
        max(0.82, min(1.45, 0.96 - min(0.12, logged_count * 0.03) if hit_rate >= 0.66 else 1.0 + mean_abs_err * 0.35)),
        3,
    )

    if logged_count >= 3 and hit_rate >= 0.66:
        level, label = "High", f"High: {in_range_count}/{logged_count} in range"
        explanation = f"{in_range_count} of {logged_count} real posts landed in range; confidence upgraded to High."
    elif hit_rate >= 0.5:
        level, label = "Medium", f"Medium: {in_range_count}/{logged_count} in range"
        explanation = f"Logged {logged_count} post(s) with {in_range_count} inside predicted range. Log 3+ consistent posts for High."
    else:
        level, label = "Low", "Low: recalibrating"
        explanation = "Actual results landed outside predicted windows; uncertainty widened honestly."

    updated = CalibrationState(
        loggedCount=logged_count,
        inRangeCount=in_range_count,
        level=level,
        label=label,
        explanation=explanation,
        shareMultiplier=share_mult,
        uncertaintyMultiplier=unc_mult,
        lastUpdated=entry.loggedAt,
        history=history,
    )
    return entry, updated
