-- Plain SQL only: no SQLite-specific search features, so this schema also
-- works on PostgreSQL if Cantoboon ever moves to a different database.

CREATE TABLE sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  licence TEXT NOT NULL,
  credit TEXT NOT NULL,
  url TEXT
);

-- Entry IDs are permanent: saved words will point at them.
CREATE TABLE entries (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES sources (id),
  traditional TEXT NOT NULL,
  simplified TEXT NOT NULL,
  jyutping TEXT NOT NULL,
  label TEXT,
  commonness INTEGER NOT NULL -- 1 is the most common
);

CREATE TABLE meanings (
  entry_id TEXT NOT NULL REFERENCES entries (id),
  position INTEGER NOT NULL,
  english TEXT NOT NULL,
  PRIMARY KEY (entry_id, position)
);

CREATE TABLE examples (
  entry_id TEXT NOT NULL REFERENCES entries (id),
  position INTEGER NOT NULL,
  chinese TEXT NOT NULL,
  jyutping TEXT NOT NULL,
  english TEXT NOT NULL,
  PRIMARY KEY (entry_id, position)
);

-- Everything a person might type to find an entry, already normalised.
-- kind is 'full' (a whole word or phrase) or 'word' (one word of a meaning).
CREATE TABLE search_terms (
  term TEXT NOT NULL,
  kind TEXT NOT NULL,
  entry_id TEXT NOT NULL REFERENCES entries (id),
  PRIMARY KEY (term, kind, entry_id)
);
