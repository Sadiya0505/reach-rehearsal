"""
Mesa agent-based model for Reach Rehearsal.

Mirrors `src/simulation/model.ts` on the client side. Each agent sits on a
NetworkX small-world graph and progresses through:
    0 (unseen) -> 1 (saw) -> 2 (watched) -> 3 (shared) -> 4 (signed up)
"""

from __future__ import annotations

import math
import random
from typing import Dict, List, Set

import networkx as nx
from mesa import Agent, Model

from app.models import AnimationFrame, CalibrationState, DraftFormat, PersonaId, ScoredFeatures
from app.simulation.graph import PERSONA_CONFIG, PERSONA_ORDER


FORMAT_PARAMS = {
    "Reel": {"baseExposure": 1.08, "watchBoost": 1.06, "shareBoost": 1.08, "maxTicks": 8},
    "Story": {"baseExposure": 0.94, "watchBoost": 1.00, "shareBoost": 0.92, "maxTicks": 6},
    "Post": {"baseExposure": 0.88, "watchBoost": 0.94, "shareBoost": 0.95, "maxTicks": 7},
}


class CommunityMemberAgent(Agent):
    """Synthetic local resident belonging to one of six outreach personas."""

    def __init__(self, model: "ReachRehearsalModel", node_id: int, persona: PersonaId):
        super().__init__(model)
        self.node_id = node_id
        self.persona: PersonaId = persona
        # 0 unseen, 1 saw, 2 watched, 3 shared, 4 signed up
        self.state: int = 0
        self.processed: bool = False


class ReachRehearsalModel(Model):
    """Agent-based campaign spread simulation over a NetworkX small-world graph."""

    def __init__(
        self,
        graph: nx.Graph,
        features: ScoredFeatures,
        draft_format: DraftFormat,
        calibration: CalibrationState,
        seed: int,
        capture_frames: bool = False,
    ):
        super().__init__(seed=seed)
        self.graph = graph
        self.features = features
        self.params = FORMAT_PARAMS.get(draft_format, FORMAT_PARAMS["Reel"])
        self.calibration = calibration
        self.rng = random.Random(seed)
        self.capture_frames = capture_frames

        env_spread = 0.16 * calibration.uncertaintyMultiplier
        self.run_noise = max(
            0.68, min(1.36, 1.0 + (self.rng.random() + self.rng.random() - 1.0) * env_spread * 1.4)
        )

        self.member_by_node: Dict[int, CommunityMemberAgent] = {}
        for node_id, data in graph.nodes(data=True):
            agent = CommunityMemberAgent(self, node_id=node_id, persona=data["persona"])
            self.member_by_node[node_id] = agent

        self.saw_count = 0
        self.watched_count = 0
        self.shared_count = 0
        self.signed_up_count = 0
        self.shares_by_persona: Dict[PersonaId, int] = {p: 0 for p in PERSONA_ORDER}
        self.frames: List[AnimationFrame] = []
        self.frontier: List[int] = self._seed_initial_exposure()

    def _snapshot(self, tick: int) -> None:
        if not self.capture_frames:
            return
        states = [self.member_by_node[i].state for i in range(len(self.member_by_node))]
        self.frames.append(
            AnimationFrame(
                tick=tick,
                states=states,
                sawCount=self.saw_count,
                watchedCount=self.watched_count,
                sharedCount=self.shared_count,
                signedUpCount=self.signed_up_count,
            )
        )

    def _seed_initial_exposure(self) -> List[int]:
        n = len(self.member_by_node)
        volunteers = [nid for nid, a in self.member_by_node.items() if a.persona == "past_volunteers"]
        influencers = [nid for nid, a in self.member_by_node.items() if a.persona == "local_influencers"]
        others = [
            nid
            for nid, a in self.member_by_node.items()
            if a.persona not in ("past_volunteers", "local_influencers")
        ]
        self.rng.shuffle(volunteers)
        self.rng.shuffle(influencers)
        self.rng.shuffle(others)

        seed_count = max(12, round(n * 0.045))
        seeds = volunteers[: math.ceil(seed_count * 0.5)] + influencers[:2]
        remaining = max(0, seed_count - len(seeds))
        seeds.extend(others[:remaining])

        wave: List[int] = []
        for nid in seeds:
            agent = self.member_by_node[nid]
            if agent.state == 0:
                agent.state = 1
                self.saw_count += 1
                wave.append(nid)

        self._snapshot(0)

        # Passive platform feed wave
        passive_target = round(
            n
            * (0.14 + self.features.hookScore * 0.10 + self.features.formatFit * 0.06)
            * self.params["baseExposure"]
            * self.run_noise
        )
        all_ids = list(self.member_by_node.keys())
        self.rng.shuffle(all_ids)
        for nid in all_ids[:passive_target]:
            agent = self.member_by_node[nid]
            if agent.state == 0:
                agent.state = 1
                self.saw_count += 1
                wave.append(nid)
        return wave

    def run_all(self) -> dict:
        for tick in range(1, self.params["maxTicks"] + 1):
            if not self.frontier:
                break
            wave_decay = 0.86 ** (tick - 1)
            next_frontier: Set[int] = set()

            for nid in self.frontier:
                agent = self.member_by_node[nid]
                if agent.processed:
                    continue
                agent.processed = True
                p = PERSONA_CONFIG[agent.persona]

                p_watch = max(
                    0.08,
                    min(
                        0.86,
                        (
                            0.18
                            + self.features.hookScore * 0.34
                            + self.features.localRelevance * 0.14
                            + self.features.lengthScore * 0.10
                        )
                        * (0.62 + p["interest"] * 0.32 + p["attentionSpan"] * 0.24)
                        * self.params["watchBoost"]
                        * wave_decay
                        * max(0.82, min(1.18, self.run_noise)),
                    ),
                )
                if self.rng.random() >= p_watch:
                    continue

                agent.state = 2
                self.watched_count += 1

                p_share = max(
                    0.015,
                    min(
                        0.32,
                        p["sharingPropensity"]
                        * (
                            0.08
                            + self.features.hookScore * 0.16
                            + self.features.localRelevance * 0.10
                            + self.features.urgencySignal * 0.06
                        )
                        * self.params["shareBoost"]
                        * self.calibration.shareMultiplier
                        * wave_decay
                        * self.run_noise,
                    ),
                )
                did_share = False
                if self.rng.random() < p_share:
                    did_share = True
                    agent.state = 3
                    self.shared_count += 1
                    self.shares_by_persona[agent.persona] += 1

                    exposure_prob = max(
                        0.20,
                        min(
                            0.82,
                            (0.32 + self.features.localRelevance * 0.20 + (p["reach"] - 0.9) * 0.18)
                            * self.params["baseExposure"]
                            * max(0.76, min(1.24, self.run_noise)),
                        ),
                    )
                    for nb_id in self.graph.neighbors(nid):
                        nb = self.member_by_node[nb_id]
                        if nb.state == 0 and self.rng.random() < exposure_prob:
                            nb.state = 1
                            self.saw_count += 1
                            next_frontier.add(nb_id)

                p_signup = max(
                    0.008,
                    min(
                        0.26,
                        p["actionAffinity"]
                        * (
                            0.10
                            + self.features.ctaClarity * 0.24
                            + self.features.urgencySignal * 0.14
                            + self.features.localRelevance * 0.10
                        )
                        * (1.85 if did_share else 1.0)
                        * max(0.80, min(1.20, self.run_noise)),
                    ),
                )
                if self.rng.random() < p_signup:
                    agent.state = 4
                    self.signed_up_count += 1

            self.frontier = list(next_frontier)
            self._snapshot(tick)

        return {
            "saw": self.saw_count,
            "watched": self.watched_count,
            "shared": self.shared_count,
            "signedUp": self.signed_up_count,
            "sharesByPersona": self.shares_by_persona,
            "frames": self.frames,
        }
