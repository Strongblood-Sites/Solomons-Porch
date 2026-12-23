-- Additive queue for the private, timer-driven Gmail bridge. No recipient
-- addresses or email bodies are duplicated from the subscription database.
CREATE TABLE IF NOT EXISTS study_notify_mail_jobs (
  id TEXT PRIMARY KEY, subscriber_id TEXT NOT NULL, slug TEXT,
  status TEXT NOT NULL DEFAULT 'queued', claim_token TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE(slug,subscriber_id)
);
CREATE INDEX IF NOT EXISTS study_notify_mail_pending ON study_notify_mail_jobs(status,created_at);
