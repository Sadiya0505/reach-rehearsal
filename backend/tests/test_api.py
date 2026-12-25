"""Lightweight smoke tests for the FastAPI + Mesa + NetworkX backend."""

from fastapi.testclient import TestClient

from app.main import app


def test_health_and_simulate_and_calibration():
    client = TestClient(app)

    r_health = client.get("/health")
    assert r_health.status_code == 200
    assert r_health.json()["engine"] == "fastapi-mesa-networkx"

    payload = {
        "campaignId": "kolhapur-food-rescue",
        "campaignTitle": "Evening Surplus Meal Rescue — Kolhapur",
        "communitySize": 320,
        "runs": 30,
        "seed": 42,
        "personaMix": {
            "students": 28,
            "working_professionals": 22,
            "homemakers": 18,
            "local_influencers": 6,
            "elders": 12,
            "past_volunteers": 14,
        },
        "draftA": {
            "id": "A",
            "label": "Draft A",
            "shortTitle": "Meals awaiting pickup",
            "goal": "Volunteer sign-ups",
            "format": "Reel",
            "openingHook": "42 hot meals are packed at Mahalaxmi Annakshetra in Kolhapur right now.",
            "caption": "42 meals near Rankala Lake need pickup by 9:30 PM. Tap the link to help tonight.",
            "ctaLink": "https://annadaan-kolhapur.org/volunteer/tonight",
            "localLocation": "Kolhapur · Rankala",
        },
        "draftB": {
            "id": "B",
            "label": "Draft B",
            "shortTitle": "Volunteer shift to fill",
            "goal": "Volunteer sign-ups",
            "format": "Reel",
            "openingHook": "We have 3 open volunteer pickup shifts to fill tonight.",
            "caption": "Volunteers needed for 8 PM shift timings in Kolhapur. Sign up via the link.",
            "ctaLink": "https://annadaan-kolhapur.org/volunteer/tonight",
            "localLocation": "Kolhapur",
        },
    }

    r_sim = client.post("/simulate", json=payload)
    assert r_sim.status_code == 200
    data = r_sim.json()
    assert data["draftA"]["reach"]["low"] <= data["draftA"]["reach"]["median"] <= data["draftA"]["reach"]["high"]
    assert data["calibrationApplied"]["label"] == "Low: uncalibrated"

    r_cal = client.get("/calibration")
    assert r_cal.status_code == 200
    assert r_cal.json()["loggedCount"] == 0
