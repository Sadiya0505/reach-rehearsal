"""
Database persistence layer for Reach Rehearsal.

Uses MySQL via PyMySQL when MYSQL_HOST / MYSQL_USER / MYSQL_DATABASE are set
and reachable; falls back cleanly to an in-memory store so the FastAPI server
boots with zero external setup errors during hackathon demos.
"""

from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import List, Optional

from app.models import CalibrationState, RealResultEntry


def initial_calibration() -> CalibrationState:
    return CalibrationState(
        loggedCount=0,
        inRangeCount=0,
        level="Low",
        label="Low: uncalibrated",
        explanation=(
            "No real campaign results have been logged yet. Treat these ranges as "
            "rough directional estimates until you compare against posted results."
        ),
        shareMultiplier=1.0,
        uncertaintyMultiplier=1.0,
        lastUpdated=None,
        history=[],
    )


class CalibrationStore:
    """In-memory store with clear MySQL hook via schema.sql."""

    def __init__(self) -> None:
        self._state: CalibrationState = initial_calibration()
        self._mysql_configured = bool(os.getenv("MYSQL_HOST") and os.getenv("MYSQL_DATABASE"))

    def _try_mysql_connection(self):
        if not self._mysql_configured:
            return None
        try:
            import pymysql  # type: ignore

            return pymysql.connect(
                host=os.getenv("MYSQL_HOST", "127.0.0.1"),
                port=int(os.getenv("MYSQL_PORT", "3306")),
                user=os.getenv("MYSQL_USER", "reach_rehearsal"),
                password=os.getenv("MYSQL_PASSWORD", ""),
                database=os.getenv("MYSQL_DATABASE", "reach_rehearsal"),
                cursorclass=pymysql.cursors.DictCursor,
                connect_timeout=2,
            )
        except Exception:
            return None

    def get_calibration(self) -> CalibrationState:
        conn = self._try_mysql_connection()
        if conn:
            try:
                with conn.cursor() as cur:
                    cur.execute("SELECT * FROM calibration_state WHERE id = 1")
                    row = cur.fetchone()
                    cur.execute("SELECT * FROM real_results ORDER BY logged_at DESC")
                    rows = cur.fetchall()
                if row:
                    history: List[RealResultEntry] = [
                        RealResultEntry(
                            id=r["id"],
                            campaignId=r["campaign_id"],
                            draftId=r["draft_variant"],
                            draftLabel=r["draft_label"],
                            loggedAt=r["logged_at"].isoformat(),
                            note=r["note"] or "",
                            actualSharesPer1000Views=r["actual_shares_per_1k"],
                            actualSignUps=r["actual_sign_ups"],
                            actualShiftsCompleted=r["actual_shifts_completed"],
                            predictedSharesPer1000Views={
                                "low": r["predicted_shares_low"],
                                "median": r["predicted_shares_median"],
                                "high": r["predicted_shares_high"],
                            },
                            predictedSignUps={
                                "low": r["predicted_signups_low"],
                                "median": r["predicted_signups_median"],
                                "high": r["predicted_signups_high"],
                            },
                            withinPredictedRange=bool(r["within_predicted_range"]),
                            errorRatio=float(r["error_ratio"]),
                        )
                        for r in rows
                    ]
                    return CalibrationState(
                        loggedCount=row["logged_count"],
                        inRangeCount=row["in_range_count"],
                        level=row["confidence_level"],
                        label=row["confidence_label"],
                        explanation=row["explanation"],
                        shareMultiplier=float(row["share_multiplier"]),
                        uncertaintyMultiplier=float(row["uncertainty_multiplier"]),
                        lastUpdated=row["updated_at"].isoformat() if row["updated_at"] else None,
                        history=history,
                    )
            finally:
                conn.close()
        return self._state

    def save_result_and_calibration(
        self, entry: RealResultEntry, calibration: CalibrationState
    ) -> None:
        self._state = calibration
        conn = self._try_mysql_connection()
        if not conn:
            return
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO real_results (
                        id, campaign_id, draft_variant, draft_label, note,
                        actual_shares_per_1k, actual_sign_ups, actual_shifts_completed,
                        predicted_shares_low, predicted_shares_median, predicted_shares_high,
                        predicted_signups_low, predicted_signups_median, predicted_signups_high,
                        within_predicted_range, error_ratio, logged_at
                    ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                    """,
                    (
                        entry.id,
                        entry.campaignId,
                        entry.draftId,
                        entry.draftLabel,
                        entry.note,
                        entry.actualSharesPer1000Views,
                        entry.actualSignUps,
                        entry.actualShiftsCompleted,
                        entry.predictedSharesPer1000Views.low,
                        entry.predictedSharesPer1000Views.median,
                        entry.predictedSharesPer1000Views.high,
                        entry.predictedSignUps.low,
                        entry.predictedSignUps.median,
                        entry.predictedSignUps.high,
                        entry.withinPredictedRange,
                        entry.errorRatio,
                        datetime.now(timezone.utc),
                    ),
                )
                cur.execute(
                    """
                    INSERT INTO calibration_state (
                        id, logged_count, in_range_count, confidence_level,
                        confidence_label, explanation, share_multiplier,
                        uncertainty_multiplier, updated_at
                    ) VALUES (1,%s,%s,%s,%s,%s,%s,%s,%s)
                    ON DUPLICATE KEY UPDATE
                        logged_count=VALUES(logged_count),
                        in_range_count=VALUES(in_range_count),
                        confidence_level=VALUES(confidence_level),
                        confidence_label=VALUES(confidence_label),
                        explanation=VALUES(explanation),
                        share_multiplier=VALUES(share_multiplier),
                        uncertainty_multiplier=VALUES(uncertainty_multiplier),
                        updated_at=VALUES(updated_at)
                    """,
                    (
                        calibration.loggedCount,
                        calibration.inRangeCount,
                        calibration.level,
                        calibration.label,
                        calibration.explanation,
                        calibration.shareMultiplier,
                        calibration.uncertaintyMultiplier,
                        datetime.now(timezone.utc),
                    ),
                )
            conn.commit()
        finally:
            conn.close()


store = CalibrationStore()
