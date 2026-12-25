# Reach Rehearsal

**Rehearse your campaign before you post it.**

Reach Rehearsal helps NGOs, volunteer groups, and civic bodies test whether an urgent campaign appeal (food rescue, blood drive, health camp, or scheme deadline) is likely to spread *before* publishing — with **no ad budget, no analytics background, and no API key required**.

Instead of a single opaque "viral score", it simulates how a synthetic local community reacts to and shares two draft appeals across **200 Monte Carlo runs**, shows **10th–90th percentile reach ranges** with a **confidence label**, and lets teams **recalibrate** the model after posting real results.

> **Honesty disclosure (core to the pitch):** *Synthetic audience: estimates, not guarantees.* Cannot replicate any platform's real ranking system; a synthetic audience may differ from real communities.

---

## Quick Start (Frontend — Works Offline)

```bash
npm install
npm run dev
```

Open `http://localhost:5173` and click **Load demo** in the top bar.

To build for production:

```bash
npm run build
npm run preview
```

---

## 90-Second Demo Flow (Kolhapur Food Rescue)

1. **Draft:** Side-by-side Draft A (*meals awaiting pickup*) vs. Draft B (*volunteer shift to fill*), using the same sign-up link and goal (`Volunteer sign-ups`). Click **Suggest improvement** to preview rule-based revisions.
2. **Audience:** Tune 6 persona sliders (auto-summing to 100%) and community size (`300–500` nodes), with a live Watts-Strogatz small-world social graph preview.
3. **Simulate:** Watch both appeals spread wave-by-wave across the network canvas while the **200-run** Monte Carlo counter completes.
4. **Compare (Hero Screen):**
   - Reach range bars (`p10 / median / p90`) on a shared scale so overlap is immediately visible
   - Drop-off funnel: `saw` → `watched` → `shared` → `signed up`
   - Who shares, by persona (Recharts bar chart)
   - Estimated shares per 1,000 views (range)
   - Confidence label (`Low: uncalibrated` initially) with a one-line reason
   - Plain-English verdict that explicitly flags **"within uncertainty"** when ranges overlap
   - 2–3 opening revision suggestions with one-click **Apply & re-test**
5. **Reality Check:** Log real shares per 1,000 views, sign-ups via the campaign link, and pickup shifts completed. Compare **predicted range vs. actual** and watch the confidence label update and explain why.

---

## Project Architecture

```text
src/
  data/demoScenario.ts        # Preloaded Kolhapur food rescue + blood drive + scheme deadline examples
  simulation/
    prng.ts                   # Deterministic seeded PRNG (Mulberry32)
    graph.ts                  # Small-world Watts-Strogatz graph (mirrors NetworkX)
    draftScorer.ts            # Feature scoring: hook type, CTA clarity, length, format, local relevance
    model.ts                  # Agent-based step model: see -> watch -> share -> expose (mirrors Mesa)
    monteCarlo.ts             # 200-run Monte Carlo percentile aggregation, verdict & calibration math
    suggestions.ts            # Rule-based suggestion templates (with clear LLM API hook)
  services/api.ts             # POST /simulate, POST /results, GET /calibration, POST /suggestions
  components/                 # Calm civic/NGO React + Tailwind + Recharts + Canvas UI
backend/                      # FastAPI + Mesa + NetworkX + MySQL scaffold
```

## Connecting the Optional FastAPI + Mesa + NetworkX Backend

By default, `src/services/api.ts` runs the matching agent-based model client-side and persists calibration in `localStorage` so the app runs offline with zero setup errors.

To connect the Python backend:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate      # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Then set `VITE_API_BASE_URL=http://localhost:8000` in a `.env.local` file at the project root. See [`backend/README.md`](./backend/README.md) for MySQL schema setup and the LLM API hook.

---

## Team

**Last Minute Legends** — WCE Hackathon 2027  
Kolhapur Institute of Technology, College of Engineering, Kolhapur
