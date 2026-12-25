"""
Rule-based draft suggestions with a clean async hook for an LLM API
(Gemini or OpenAI) configured via backend/.env.
"""

from __future__ import annotations

import os
from typing import List

from app.models import Draft, ScoredFeatures, Suggestion


def generate_rule_suggestions(draft: Draft, features: ScoredFeatures) -> List[Suggestion]:
    city = (draft.localLocation.split("·")[0].strip() if draft.localLocation else "") or "your area"
    lower = f"{draft.openingHook} {draft.caption}".lower()
    is_food = "meal" in lower or "food" in lower

    suggestions: List[Suggestion] = []
    if features.hookType in ("shift_duty", "general_appeal"):
        suggestions.append(
            Suggestion(
                id=f"{draft.id}-hook-concrete",
                title="Lead with the meals waiting, not the shift slot" if is_food else "Lead with one concrete number",
                rationale="Concrete stakes stop viewers and trigger forwarding faster than administrative notices.",
                proposedHook=(
                    f"42 hot meals are packed near Rankala Lake, {city}—still waiting for a pickup ride tonight."
                    if is_food
                    else f"18 local families in {city} still need support before 8:00 PM tonight."
                ),
                impactArea="opening",
                source="rule_template",
            )
        )
    else:
        suggestions.append(
            Suggestion(
                id=f"{draft.id}-hook-tighter",
                title="Trim the opening to 12–16 punchy words",
                rationale="Shorter first lines read cleanly in the first 2 seconds of a Reel or Story preview.",
                proposedHook=f"{draft.openingHook.split('.')[0].strip()[:96]}—can you help tonight?",
                impactArea="opening",
                source="rule_template",
            )
        )

    suggestions.append(
        Suggestion(
            id=f"{draft.id}-local",
            title="Anchor to a landmark people immediately know",
            rationale="Naming a specific neighbourhood raises forwarding inside local WhatsApp groups.",
            proposedHook=f"{draft.openingHook.rstrip('.')} (near {city} central hub).",
            impactArea="local_relevance",
            source="rule_template",
        )
    )

    suggestions.append(
        Suggestion(
            id=f"{draft.id}-cta",
            title="State the exact time commitment near the link",
            rationale="Telling people the task takes 45 minutes or 60 seconds to book lowers drop-off.",
            proposedHook=draft.openingHook,
            proposedCaption=f"{draft.caption.strip()} Takes under 60 seconds to sign up—one short trip helps tonight.",
            impactArea="cta",
            source="rule_template",
        )
    )
    return suggestions[:3]


async def get_suggestions(draft: Draft, features: ScoredFeatures) -> List[Suggestion]:
    """
    LLM integration hook:
    When LLM_PROVIDER is set to 'gemini' or 'openai' with a valid API key,
    call the provider here and fall back to generate_rule_suggestions on error.
    """
    provider = os.getenv("LLM_PROVIDER", "none").lower()
    if provider in ("gemini", "openai"):
        # Placeholder hook: wire official SDK call when API keys are provisioned.
        pass
    return generate_rule_suggestions(draft, features)
