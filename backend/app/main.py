"""
FastAPI backend scaffold for Reach Rehearsal.

Endpoints match `src/services/api.ts`:
  - GET  /health
  - POST /simulate     (200 Monte Carlo runs via Mesa + NetworkX)
  - POST /results      (log real post metrics & recalibrate confidence)
  - GET  /calibration  (fetch current confidence state + history)
  - POST /suggestions  (rule-based mock + LLM API hook)
"""

from __future__ import annotations

import os
from typing import List

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.db import store
from app.models import (
    CalibrationState,
    Draft,
    LogResultRequest,
    LogResultResponse,
    SimulateRequest,
    SimulateResponse,
    Suggestion,
)
from app.services.suggestions import get_suggestions
from app.simulation.runner import apply_real_result, run_monte_carlo, score_draft_features

app = FastAPI(
    title="Reach Rehearsal API",
    version="1.0.0",
    description="Agent-based social spread simulation API built with FastAPI, Mesa, and NetworkX.",
)

origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "engine": "fastapi-mesa-networkx"}


@app.post("/simulate", response_model=SimulateResponse)
def simulate(req: SimulateRequest) -> SimulateResponse:
    calibration = store.get_calibration()
    return run_monte_carlo(req, calibration)


@app.post("/results", response_model=LogResultResponse)
def log_results(req: LogResultRequest) -> LogResultResponse:
    current = store.get_calibration()
    entry, updated = apply_real_result(current, req)
    store.save_result_and_calibration(entry, updated)
    return LogResultResponse(entry=entry, calibration=updated)


@app.get("/calibration", response_model=CalibrationState)
def get_calibration() -> CalibrationState:
    return store.get_calibration()


@app.post("/suggestions", response_model=List[Suggestion])
async def suggestions(draft: Draft) -> List[Suggestion]:
    features = score_draft_features(draft)
    return await get_suggestions(draft, features)
