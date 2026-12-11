CREATE TABLE IF NOT EXISTS site_content (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL DEFAULT 0,
  draft TEXT CHECK (draft IS NULL OR (json_valid(draft) AND json_type(draft) = 'object')),
  published TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(published) AND json_type(published) = 'object')
);

INSERT OR IGNORE INTO site_content (id) VALUES (1);
