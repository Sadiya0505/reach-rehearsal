import { GraphEdge, GraphNode, NetworkGraph, PersonaId, PersonaMix } from '../types';
import { PERSONA_ORDER, PERSONAS } from '../data/demoScenario';
import { SeededRandom } from './prng';

/**
 * Generates a small-world social graph mirroring NetworkX's
 * `nx.watts_strogatz_graph(n, k=6, p=0.16, seed=seed)` plus extra hub links
 * for high-reach personas (local influencers, active past volunteers).
 *
 * Node coordinates are laid out in a calm clustered ring using persona-angle
 * jitter so the canvas preview looks immediately readable and organic without
 * requiring expensive force-simulation frames on load.
 */
export function buildSmallWorldGraph(
  communitySize: number,
  personaMix: PersonaMix,
  seed: number,
  k = 6,
  rewireProb = 0.16
): NetworkGraph {
  const n = Math.max(300, Math.min(500, Math.round(communitySize)));
  const rng = new SeededRandom(seed);

  // Build exact persona quota summing to n
  const quotas = allocatePersonaCounts(n, personaMix);
  const personaPool: PersonaId[] = [];
  for (const id of PERSONA_ORDER) {
    for (let i = 0; i < quotas[id]; i++) {
      personaPool.push(id);
    }
  }
  rng.shuffle(personaPool);

  // Ring layout grouped loosely into local neighborhood pockets
  const nodes: GraphNode[] = [];
  for (let i = 0; i < n; i++) {
    const persona = personaPool[i];
    const angle = (i / n) * Math.PI * 2;
    // Slight deterministic radial spread so nodes form a rich community disc
    const band = persona === 'local_influencers' ? 0.34 : persona === 'past_volunteers' ? 0.56 : 0.78;
    const radialJitter = (rng.next() - 0.5) * 0.42;
    const angleJitter = (rng.next() - 0.5) * 0.14;
    const radius = Math.max(0.1, Math.min(0.92, (band * 0.62 + 0.25 + radialJitter) * 0.48));
    const x = 0.5 + Math.cos(angle + angleJitter) * radius * 1.12;
    const y = 0.5 + Math.sin(angle + angleJitter) * radius * 0.96;

    nodes.push({
      id: i,
      persona,
      x: Math.max(0.05, Math.min(0.95, x)),
      y: Math.max(0.06, Math.min(0.94, y)),
      degree: 0,
    });
  }

  // Adjacency sets for fast duplicate prevention
  const adjSets: Set<number>[] = Array.from({ length: n }, () => new Set<number>());
  const edges: GraphEdge[] = [];

  const addEdge = (u: number, v: number) => {
    if (u === v || adjSets[u].has(v)) return;
    adjSets[u].add(v);
    adjSets[v].add(u);
    edges.push({ source: u, target: v });
  };

  // Step 1: Watts-Strogatz ring lattice + rewiring
  const halfK = Math.floor(k / 2);
  for (let u = 0; u < n; u++) {
    for (let j = 1; j <= halfK; j++) {
      let target = (u + j) % n;
      if (rng.next() < rewireProb) {
        let candidate = rng.int(0, n);
        let guard = 0;
        while ((candidate === u || adjSets[u].has(candidate)) && guard < 12) {
          candidate = rng.int(0, n);
          guard++;
        }
        target = candidate;
      }
      addEdge(u, target);
    }
  }

  // Step 2: Extra local reach edges for influencers & past volunteers
  for (let u = 0; u < n; u++) {
    const pConfig = PERSONAS[nodes[u].persona];
    if (pConfig.reach > 1.2) {
      const extra = nodes[u].persona === 'local_influencers' ? 6 : 2;
      for (let e = 0; e < extra; e++) {
        const v = rng.int(0, n);
        addEdge(u, v);
      }
    }
  }

  const adjacency: number[][] = adjSets.map((s) => Array.from(s));
  for (let i = 0; i < n; i++) {
    nodes[i].degree = adjacency[i].length;
  }

  // Gentle 2-pass relaxation on positions so visually connected nodes pull closer
  for (let iter = 0; iter < 2; iter++) {
    const nextX = new Float64Array(n);
    const nextY = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let sx = nodes[i].x * 2.4;
      let sy = nodes[i].y * 2.4;
      let w = 2.4;
      const nbrs = adjacency[i];
      const limit = Math.min(nbrs.length, 6);
      for (let j = 0; j < limit; j++) {
        const nb = nodes[nbrs[j]];
        sx += nb.x;
        sy += nb.y;
        w += 1;
      }
      // Subtle push from center to prevent collapsing
      const dx = sx / w - 0.5;
      const dy = sy / w - 0.5;
      const dist = Math.hypot(dx, dy) || 0.01;
      const targetScale = dist < 0.14 ? 0.14 / dist : 1;
      nextX[i] = Math.max(0.05, Math.min(0.95, 0.5 + dx * targetScale));
      nextY[i] = Math.max(0.06, Math.min(0.94, 0.5 + dy * targetScale));
    }
    for (let i = 0; i < n; i++) {
      nodes[i].x = nextX[i];
      nodes[i].y = nextY[i];
    }
  }

  return { nodes, edges, adjacency };
}

export function allocatePersonaCounts(total: number, mix: PersonaMix): Record<PersonaId, number> {
  const sum = PERSONA_ORDER.reduce((acc, id) => acc + Math.max(0, mix[id] || 0), 0) || 1;
  const raw = PERSONA_ORDER.map((id) => ({
    id,
    exact: (Math.max(0, mix[id] || 0) / sum) * total,
  }));

  const counts = {} as Record<PersonaId, number>;
  let assigned = 0;
  for (const r of raw) {
    counts[r.id] = Math.floor(r.exact);
    assigned += counts[r.id];
  }

  // Distribute rounding remainder by largest fractional part
  const sorted = [...raw].sort((a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact)));
  let i = 0;
  while (assigned < total) {
    counts[sorted[i % sorted.length].id] += 1;
    assigned += 1;
    i++;
  }
  return counts;
}
