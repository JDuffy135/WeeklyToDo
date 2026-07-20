CREATE TABLE IF NOT EXISTS topics (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS weeks (
  id TEXT PRIMARY KEY,
  off_day_budget INTEGER NOT NULL DEFAULT 0,
  off_days TEXT NOT NULL DEFAULT '[]',
  carryover_handled INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS bundles (
  id TEXT PRIMARY KEY,
  week_id TEXT NOT NULL,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  week_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  time_of_day TEXT,
  estimate_minutes INTEGER,
  assigned_date TEXT,
  bundle_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  carried_from_week_id TEXT
);

CREATE TABLE IF NOT EXISTS day_notes (
  date TEXT PRIMARY KEY,
  note TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tasks_week ON tasks (week_id);
CREATE INDEX IF NOT EXISTS idx_tasks_bundle ON tasks (bundle_id);
CREATE INDEX IF NOT EXISTS idx_bundles_week ON bundles (week_id);
