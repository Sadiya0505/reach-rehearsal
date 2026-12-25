from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

DraftFormat = Literal["Reel", "Post", "Story"]
ConfidenceLevel = Literal["Low", "Medium", "High"]
PersonaId = Literal[
    "students",
    "working_professionals",
    "homemakers",
    "local_influencers",
    "elders",
    "past_volunteers",
]


class Draft(BaseModel):
    id: Literal["A", "B"]
    label: str
    shortTitle: str = ""
    goal: str = "Volunteer sign-ups"
    format: DraftFormat = "Reel"
    openingHook: str
    caption: str
    ctaLink: str
    localLocation: str = ""


class ScoredFeatures(BaseModel):
    hookType: str
    hookTypeLabel: str
    hookScore: float
    ctaClarity: float
    lengthScore: float
    formatFit: float
    localRelevance: float
    urgencySignal: float
    notes: List[str] = Field(default_factory=list)


class PercentileRange(BaseModel):
    low: int
    median: int
    high: int


class FunnelStats(BaseModel):
    saw: PercentileRange
    watched: PercentileRange
    shared: PercentileRange
    signedUp: PercentileRange


class PersonaShareStat(BaseModel):
    personaId: PersonaId
    label: str
    shortLabel: str
    color: str
    avgShares: float
    shareOfTotal: int


class GraphNode(BaseModel):
    id: int
    persona: PersonaId
    x: float
    y: float
    degree: int


class GraphEdge(BaseModel):
    source: int
    target: int


class GraphPayload(BaseModel):
    nodes: List[GraphNode]
    edges: List[GraphEdge]


class AnimationFrame(BaseModel):
    tick: int
    states: List[int]
    sawCount: int
    watchedCount: int
    sharedCount: int
    signedUpCount: int


class ConfidenceAssessment(BaseModel):
    level: ConfidenceLevel
    badgeText: str
    reason: str
    spreadRatio: float
    loggedResultsCount: int


class Suggestion(BaseModel):
    id: str
    title: str
    rationale: str
    proposedHook: str
    proposedCaption: Optional[str] = None
    impactArea: Literal["opening", "local_relevance", "cta", "length"]
    source: Literal["rule_template", "llm_api"] = "rule_template"


class RealResultEntry(BaseModel):
    id: str
    campaignId: str
    draftId: Literal["A", "B"]
    draftLabel: str
    loggedAt: str
    note: str
    actualSharesPer1000Views: int
    actualSignUps: int
    actualShiftsCompleted: int
    predictedSharesPer1000Views: PercentileRange
    predictedSignUps: PercentileRange
    withinPredictedRange: bool
    errorRatio: float


class CalibrationState(BaseModel):
    loggedCount: int
    inRangeCount: int
    level: ConfidenceLevel
    label: str
    explanation: str
    shareMultiplier: float
    uncertaintyMultiplier: float
    lastUpdated: Optional[str] = None
    history: List[RealResultEntry] = Field(default_factory=list)


class DraftSimulationResult(BaseModel):
    draftId: Literal["A", "B"]
    draftLabel: str
    shortTitle: str
    format: DraftFormat
    features: ScoredFeatures
    reach: PercentileRange
    funnel: FunnelStats
    sharesPer1000Views: PercentileRange
    signUps: PercentileRange
    personaShares: List[PersonaShareStat]
    confidence: ConfidenceAssessment
    suggestions: List[Suggestion]
    animationFrames: List[AnimationFrame]
    runReachSamples: List[int]


class SimulationVerdict(BaseModel):
    headline: str
    summary: str
    winner: Literal["A", "B", "tie"]
    withinUncertainty: bool
    overlapAmount: int


class SimulateRequest(BaseModel):
    campaignId: str
    campaignTitle: str
    draftA: Draft
    draftB: Draft
    personaMix: Dict[PersonaId, int]
    communitySize: int = Field(default=400, ge=300, le=500)
    runs: int = Field(default=200, ge=20, le=1000)
    seed: Optional[int] = None


class SimulateResponse(BaseModel):
    simulationId: str
    campaignId: str
    communitySize: int
    runs: int
    seed: int
    timestamp: str
    calibrationApplied: CalibrationState
    graph: GraphPayload
    draftA: DraftSimulationResult
    draftB: DraftSimulationResult
    verdict: SimulationVerdict
    engine: Literal["fastapi-mesa-networkx"] = "fastapi-mesa-networkx"


class LogResultRequest(BaseModel):
    campaignId: str
    draftId: Literal["A", "B"]
    draftLabel: str
    note: str = ""
    actualSharesPer1000Views: int = Field(ge=0)
    actualSignUps: int = Field(ge=0)
    actualShiftsCompleted: int = Field(ge=0)
    predictedSharesPer1000Views: PercentileRange
    predictedSignUps: PercentileRange


class LogResultResponse(BaseModel):
    entry: RealResultEntry
    calibration: CalibrationState
