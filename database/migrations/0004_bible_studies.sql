-- Additive migration; existing directory and site-content data remain untouched.
CREATE TABLE IF NOT EXISTS bible_studies (
  slug TEXT PRIMARY KEY,
  revision INTEGER NOT NULL DEFAULT 1,
  draft TEXT NOT NULL,
  published TEXT,
  published_at TEXT,
  scheduled TEXT,
  scheduled_at TEXT,
  updated_at TEXT NOT NULL
);
