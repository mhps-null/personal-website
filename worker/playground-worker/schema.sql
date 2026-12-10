CREATE TABLE IF NOT EXISTS guestbook_entries (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  handle TEXT,
  website TEXT,
  message TEXT NOT NULL,
  upvotes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_guestbook_created_at
  ON guestbook_entries(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_guestbook_upvotes
  ON guestbook_entries(upvotes DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS guestbook_votes (
  entry_id TEXT NOT NULL,
  voter_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (entry_id, voter_hash)
);
