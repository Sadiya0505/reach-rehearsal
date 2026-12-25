"""Small-world social graph builder using NetworkX."""

from __future__ import annotations

import math
import random
from typing import Dict, List, Tuple

import networkx as nx

from app.models import PersonaId

PERSONA_ORDER: List[PersonaId] = [
    "past_volunteers",
    "students",
    "working_professionals",
    "homemakers",
    "local_influencers",
    "elders",
]

PERSONA_CONFIG: Dict[PersonaId, dict] = {
    "past_volunteers": {
        "label": "Past volunteers",
        "shortLabel": "Past volunteers",
        "color": "#1B4D43",
        "interest": 0.86,
        "attentionSpan": 0.82,
        "sharingPropensity": 0.54,
        "reach": 1.25,
        "actionAffinity": 0.42,
    },
    "students": {
        "label": "College students",
        "shortLabel": "Students",
        "color": "#2F8A7B",
        "interest": 0.68,
        "attentionSpan": 0.58,
        "sharingPropensity": 0.44,
        "reach": 1.35,
        "actionAffinity": 0.24,
    },
    "working_professionals": {
        "label": "Working professionals",
        "shortLabel": "Professionals",
        "color": "#3F6A8A",
        "interest": 0.52,
        "attentionSpan": 0.48,
        "sharingPropensity": 0.25,
        "reach": 1.05,
        "actionAffinity": 0.26,
    },
    "homemakers": {
        "label": "Homemakers & families",
        "shortLabel": "Homemakers",
        "color": "#C26D2D",
        "interest": 0.74,
        "attentionSpan": 0.72,
        "sharingPropensity": 0.46,
        "reach": 1.15,
        "actionAffinity": 0.20,
    },
    "local_influencers": {
        "label": "Local influencers",
        "shortLabel": "Influencers",
        "color": "#9E4B5A",
        "interest": 0.58,
        "attentionSpan": 0.52,
        "sharingPropensity": 0.50,
        "reach": 2.35,
        "actionAffinity": 0.16,
    },
    "elders": {
        "label": "Elders & retirees",
        "shortLabel": "Elders",
        "color": "#7A7654",
        "interest": 0.62,
        "attentionSpan": 0.78,
        "sharingPropensity": 0.34,
        "reach": 0.90,
        "actionAffinity": 0.14,
    },
}


def allocate_persona_counts(total: int, mix: Dict[PersonaId, int]) -> Dict[PersonaId, int]:
    s = sum(max(0, mix.get(p, 0)) for p in PERSONA_ORDER) or 1
    exact = {p: (max(0, mix.get(p, 0)) / s) * total for p in PERSONA_ORDER}
    counts = {p: int(math.floor(exact[p])) for p in PERSONA_ORDER}
    remainder = sorted(PERSONA_ORDER, key=lambda p: exact[p] - counts[p], reverse=True)
    assigned = sum(counts.values())
    idx = 0
    while assigned < total:
        counts[remainder[idx % len(remainder)]] += 1
        assigned += 1
        idx += 1
    return counts


def build_small_world_graph(
    community_size: int,
    persona_mix: Dict[PersonaId, int],
    seed: int,
    k: int = 6,
    rewire_prob: float = 0.16,
) -> Tuple[nx.Graph, List[dict], List[dict]]:
    """
    Constructs a NetworkX Watts-Strogatz small-world social graph with persona
    attributes and hub edges for local influencers / past volunteers.
    """
    n = max(300, min(500, int(community_size)))
    rng = random.Random(seed)
    g = nx.watts_strogatz_graph(n=n, k=k, p=rewire_prob, seed=seed)

    counts = allocate_persona_counts(n, persona_mix)
    pool: List[PersonaId] = []
    for pid in PERSONA_ORDER:
        pool.extend([pid] * counts[pid])
    rng.shuffle(pool)

    # Extra hub bridges for high-reach personas
    for node_id in range(n):
        persona = pool[node_id]
        cfg = PERSONA_CONFIG[persona]
        g.nodes[node_id]["persona"] = persona
        if cfg["reach"] > 1.2:
            extra = 6 if persona == "local_influencers" else 2
            for _ in range(extra):
                target = rng.randrange(n)
                if target != node_id:
                    g.add_edge(node_id, target)

    # Normalized circular neighborhood layout for frontend rendering
    nodes_payload: List[dict] = []
    for i in range(n):
        persona = g.nodes[i]["persona"]
        angle = (i / n) * math.tau
        band = 0.34 if persona == "local_influencers" else 0.56 if persona == "past_volunteers" else 0.78
        radius = max(0.1, min(0.92, (band * 0.62 + 0.25 + (rng.random() - 0.5) * 0.42) * 0.48))
        x = max(0.05, min(0.95, 0.5 + math.cos(angle + (rng.random() - 0.5) * 0.14) * radius * 1.12))
        y = max(0.06, min(0.94, 0.5 + math.sin(angle + (rng.random() - 0.5) * 0.14) * radius * 0.96))
        nodes_payload.append(
            {
                "id": i,
                "persona": persona,
                "x": round(x, 4),
                "y": round(y, 4),
                "degree": int(g.degree(i)),
            }
        )

    edges_payload = [{"source": int(u), "target": int(v)} for u, v in g.edges()]
    return g, nodes_payload, edges_payload
