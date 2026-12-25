-- MySQL 8+ schema for Reach Rehearsal
-- Mirrors the API models in backend/app/models.py and src/types.ts

CREATE TABLE IF NOT EXISTS campaigns (
    id VARCHAR(100) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    organization VARCHAR(255) DEFAULT '',
    goal VARCHAR(120) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS drafts (
    id VARCHAR(100) PRIMARY KEY,
    campaign_id VARCHAR(100) NOT NULL,
    variant ENUM('A', 'B') NOT NULL,
    short_title VARCHAR(180) DEFAULT '',
    format ENUM('Reel', 'Post', 'Story') NOT NULL DEFAULT 'Reel',
    opening_hook TEXT NOT NULL,
    caption TEXT NOT NULL,
    cta_link VARCHAR(512) NOT NULL,
    local_location VARCHAR(180) DEFAULT '',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS simulations (
    id VARCHAR(100) PRIMARY KEY,
    campaign_id VARCHAR(100) NOT NULL,
    community_size INT NOT NULL,
    runs INT NOT NULL DEFAULT 200,
    seed INT NOT NULL,
    persona_mix_json JSON NOT NULL,
    draft_a_summary_json JSON NOT NULL,
    draft_b_summary_json JSON NOT NULL,
    verdict_json JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS real_results (
    id VARCHAR(100) PRIMARY KEY,
    campaign_id VARCHAR(100) NOT NULL,
    draft_variant ENUM('A', 'B') NOT NULL,
    draft_label VARCHAR(255) NOT NULL,
    note TEXT,
    actual_shares_per_1k INT NOT NULL,
    actual_sign_ups INT NOT NULL,
    actual_shifts_completed INT NOT NULL,
    predicted_shares_low INT NOT NULL,
    predicted_shares_median INT NOT NULL,
    predicted_shares_high INT NOT NULL,
    predicted_signups_low INT NOT NULL,
    predicted_signups_median INT NOT NULL,
    predicted_signups_high INT NOT NULL,
    within_predicted_range BOOLEAN NOT NULL,
    error_ratio DOUBLE NOT NULL,
    logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS calibration_state (
    id INT PRIMARY KEY DEFAULT 1,
    logged_count INT NOT NULL DEFAULT 0,
    in_range_count INT NOT NULL DEFAULT 0,
    confidence_level ENUM('Low', 'Medium', 'High') NOT NULL DEFAULT 'Low',
    confidence_label VARCHAR(120) NOT NULL DEFAULT 'Low: uncalibrated',
    explanation TEXT NOT NULL,
    share_multiplier DOUBLE NOT NULL DEFAULT 1.0,
    uncertainty_multiplier DOUBLE NOT NULL DEFAULT 1.0,
    updated_at TIMESTAMP NULL
);
