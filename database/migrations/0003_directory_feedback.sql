CREATE TABLE IF NOT EXISTS directory_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('report', 'submission')),
  listing_id INTEGER,
  payload TEXT NOT NULL CHECK (json_valid(payload) AND json_type(payload) = 'object'),
  approved_payload TEXT,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'approved', 'dismissed')),
  notification TEXT NOT NULL DEFAULT 'pending'
    CHECK (notification IN ('pending', 'sending', 'sent', 'failed')),
  notification_attempted_at INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT,
  CHECK (kind != 'report' OR (listing_id IS NOT NULL AND state != 'approved'))
);

-- statement-breakpoint
CREATE INDEX IF NOT EXISTS directory_feedback_queue ON directory_feedback(state, id DESC);

-- statement-breakpoint
CREATE TABLE IF NOT EXISTS directory_feedback_rate (
  bucket INTEGER NOT NULL,
  visitor TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket, visitor)
);

-- statement-breakpoint
-- Approving and publishing happen in the same statement. An error in the
-- listing insert leaves the submission pending.
CREATE TRIGGER IF NOT EXISTS directory_feedback_approve
AFTER UPDATE OF state ON directory_feedback
WHEN OLD.state = 'pending' AND NEW.state = 'approved' AND NEW.kind = 'submission'
BEGIN
  SELECT RAISE(ABORT, 'Directory listing already exists')
  WHERE EXISTS (
    SELECT 1 FROM directory_entries
    WHERE kind = 'church'
      AND lower(trim(name)) = lower(trim(json_extract(NEW.approved_payload, '$.name')))
      AND lower(trim(city)) = lower(trim(json_extract(NEW.approved_payload, '$.city')))
      AND lower(trim(country)) = lower(trim(json_extract(NEW.approved_payload, '$.country')))
  );

  INSERT INTO directory_entries (
    kind, name, city, state, country, postal_code, address, latitude, longitude,
    status, website, pastor, assistant_pastor, associate_minister, contact,
    phones_json, email, services_json, source_name, source_url, is_published
  ) VALUES (
    'church', json_extract(NEW.approved_payload, '$.name'), json_extract(NEW.approved_payload, '$.city'),
    json_extract(NEW.approved_payload, '$.state'), json_extract(NEW.approved_payload, '$.country'),
    json_extract(NEW.approved_payload, '$.postal_code'), json_extract(NEW.approved_payload, '$.address'),
    json_extract(NEW.approved_payload, '$.latitude'), json_extract(NEW.approved_payload, '$.longitude'),
    json_extract(NEW.approved_payload, '$.status'), json_extract(NEW.approved_payload, '$.website'),
    json_extract(NEW.approved_payload, '$.pastor'), json_extract(NEW.approved_payload, '$.assistant_pastor'),
    json_extract(NEW.approved_payload, '$.associate_minister'), json_extract(NEW.approved_payload, '$.contact'),
    json_extract(NEW.approved_payload, '$.phones_json'), json_extract(NEW.approved_payload, '$.email'),
    json_extract(NEW.approved_payload, '$.services_json'), json_extract(NEW.approved_payload, '$.source_name'),
    json_extract(NEW.approved_payload, '$.source_url'), 1
  );

  UPDATE directory_feedback SET listing_id = last_insert_rowid() WHERE id = NEW.id;
END;
