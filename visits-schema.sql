CREATE TABLE IF NOT EXISTS trial_visits (
    id TEXT PRIMARY KEY,
    opened_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    switched INTEGER NOT NULL CHECK (switched IN (0, 1)),
    shared INTEGER NOT NULL DEFAULT 0 CHECK (shared IN (0, 1))
);

CREATE TABLE IF NOT EXISTS trial_visit_exclusions (
    id TEXT PRIMARY KEY,
    reason TEXT NOT NULL
);

CREATE VIEW IF NOT EXISTS trial_shared_visit_metrics AS
SELECT COUNT(*) AS visits,
       COALESCE(SUM(v.switched), 0) AS switched_visits,
       ROUND(100.0 * SUM(v.switched) / NULLIF(COUNT(*), 0), 1) AS switched_percent
FROM trial_visits v
WHERE v.shared = 1
  AND NOT EXISTS (SELECT 1 FROM trial_visit_exclusions e WHERE e.id = v.id);
