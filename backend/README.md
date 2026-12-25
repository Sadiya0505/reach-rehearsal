# Reach Rehearsal Backend (FastAPI + Mesa + NetworkX + MySQL)

This scaffold mirrors the client-side simulation contract in `src/services/api.ts`:

| Method | Endpoint | Purpose |
| ------ | -------- | ------- |
| `GET` | `/health` | Service status check |
| `POST` | `/simulate` | Run 200 seeded Monte Carlo simulations via **Mesa** over a **NetworkX** small-world graph |
| `POST` | `/results` | Log real shares/1k views, sign-ups, and pickup shifts; recalibrate confidence |
| `GET` | `/calibration` | Retrieve current confidence level, multipliers, and history |
| `POST` | `/suggestions` | Rule-based opening suggestions (with `LLM_PROVIDER` hook for Gemini/OpenAI) |

## Setup

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## MySQL Database

Copy `.env.example` to `.env` and apply `schema.sql`:

```bash
mysql -u root -p reach_rehearsal < schema.sql
```

If MySQL is not configured or unreachable, the backend gracefully falls back to an in-memory store so the API still boots cleanly for local demos.
