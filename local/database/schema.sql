BEGIN;

CREATE TABLE assets (
  id TEXT PRIMARY KEY,
  name TEXT,
  width INTEGER,
  height INTEGER,
  title TEXT,
  keywords TEXT,
  category INTEGER,
  issue TEXT DEFAULT '',
  original TEXT,
  releases TEXT,
  metadataSource TEXT,
  exportName TEXT,
  alpha TEXT,
  generated TEXT,
  generatedAt INTEGER
);

CREATE TABLE workspace (
  id INTEGER PRIMARY KEY CHECK(id=1),
  salt TEXT,
  payload TEXT
);

PRAGMA user_version = 0;
COMMIT;
