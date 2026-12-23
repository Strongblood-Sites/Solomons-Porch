-- Optional, additive setup. The Worker also initializes these tables on demand.
CREATE TABLE IF NOT EXISTS study_notify_settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS study_notify_subscribers (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, address TEXT NOT NULL, data TEXT,
  active INTEGER NOT NULL DEFAULT 0, joined_at TEXT NOT NULL, verified_at TEXT,
  confirm_token TEXT, confirm_expires TEXT, unsubscribe_token TEXT, last_request TEXT,
  UNIQUE(kind,address)
);
CREATE TABLE IF NOT EXISTS study_notify_publications (
  slug TEXT PRIMARY KEY, title TEXT NOT NULL, published_at TEXT NOT NULL, notify INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS study_notify_deliveries (
  slug TEXT NOT NULL, subscriber_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0, next_attempt TEXT NOT NULL, updated_at TEXT NOT NULL,
  PRIMARY KEY(slug,subscriber_id)
);
CREATE TABLE IF NOT EXISTS study_notify_daily (
  day TEXT NOT NULL, category TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY(day,category)
);
CREATE INDEX IF NOT EXISTS study_notify_pending ON study_notify_deliveries(status,next_attempt);
