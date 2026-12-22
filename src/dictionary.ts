import type { Database } from "./platform/types";
import { normalise } from "./romanisation";

export interface Source {
  id: string;
  name: string;
  licence: string;
  credit: string;
  url: string | null;
}

export interface Entry {
  id: string;
  traditional: string;
  simplified: string;
  jyutping: string;
  label: string | null;
  meanings: string[];
  source: Source;
}

export interface FullEntry extends Entry {
  examples: { chinese: string; jyutping: string; english: string }[];
}

export interface SearchOptions {
  limit: number;
  offset: number;
  sources?: string[];
}

export interface SearchResults {
  total: number;
  results: Entry[];
}

interface EntryRow {
  id: string;
  traditional: string;
  simplified: string;
  jyutping: string;
  label: string | null;
  source_id: string;
  source_name: string;
  licence: string;
  credit: string;
  url: string | null;
}

const ENTRY_COLUMNS = `e.id, e.traditional, e.simplified, e.jyutping, e.label,
  s.id AS source_id, s.name AS source_name, s.licence, s.credit, s.url`;

const placeholders = (values: unknown[]) => values.map(() => "?").join(", ");

/** The first string that sorts after everything starting with `prefix`. */
const afterPrefix = (prefix: string) => `${prefix}\u{10FFFF}`;

export async function search(
  db: Database,
  query: string,
  { limit, offset, sources }: SearchOptions,
): Promise<SearchResults> {
  const phrase = normalise(query);
  if (!phrase) return { total: 0, results: [] };

  const compact = phrase.replaceAll(" ", "");
  const words = [...new Set(phrase.split(" "))].slice(0, 8);
  // Best match first: the exact thing typed, then every English word present,
  // then words that merely start with it. Ties go to the more common word.
  const matches = `
    SELECT entry_id, MIN(quality) AS quality FROM (
      SELECT entry_id, 0 AS quality FROM search_terms WHERE kind = 'full' AND term IN (?, ?)
      UNION ALL
      SELECT entry_id, 1 AS quality FROM search_terms
        WHERE kind = 'word' AND term IN (${placeholders(words)})
        GROUP BY entry_id HAVING COUNT(*) = ?
      UNION ALL
      SELECT entry_id, 2 AS quality FROM search_terms
        WHERE kind = 'full' AND ((term >= ? AND term < ?) OR (term >= ? AND term < ?))
    ) found GROUP BY entry_id`;
  const params: (string | number)[] = [
    phrase, compact,
    ...words, words.length,
    phrase, afterPrefix(phrase), compact, afterPrefix(compact),
  ];
  const from = `FROM (${matches}) m
    JOIN entries e ON e.id = m.entry_id
    JOIN sources s ON s.id = e.source_id
    ${sources ? `WHERE e.source_id IN (${placeholders(sources)})` : ""}`;
  if (sources) params.push(...sources);

  const [rows, counts] = await Promise.all([
    db.all<EntryRow>(
      `SELECT ${ENTRY_COLUMNS} ${from} ORDER BY m.quality, e.commonness, e.id LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    ),
    db.all<{ total: number }>(`SELECT COUNT(*) AS total ${from}`, params),
  ]);
  return { total: counts[0]?.total ?? 0, results: await withMeanings(db, rows) };
}

export async function getEntry(db: Database, id: string): Promise<FullEntry | null> {
  const rows = await db.all<EntryRow>(
    `SELECT ${ENTRY_COLUMNS} FROM entries e JOIN sources s ON s.id = e.source_id WHERE e.id = ?`,
    [id],
  );
  const [entry] = await withMeanings(db, rows);
  if (!entry) return null;
  const examples = await db.all<FullEntry["examples"][number]>(
    "SELECT chinese, jyutping, english FROM examples WHERE entry_id = ? ORDER BY position",
    [id],
  );
  return { ...entry, examples };
}

export function getSources(db: Database): Promise<Source[]> {
  return db.all<Source>("SELECT id, name, licence, credit, url FROM sources ORDER BY id");
}

async function withMeanings(db: Database, rows: EntryRow[]): Promise<Entry[]> {
  if (rows.length === 0) return [];
  const meanings = await db.all<{ entry_id: string; english: string }>(
    `SELECT entry_id, english FROM meanings
     WHERE entry_id IN (${placeholders(rows)}) ORDER BY entry_id, position`,
    rows.map((row) => row.id),
  );
  return rows.map(({ source_id, source_name, licence, credit, url, ...entry }) => ({
    ...entry,
    meanings: meanings.filter((m) => m.entry_id === entry.id).map((m) => m.english),
    source: { id: source_id, name: source_name, licence, credit, url },
  }));
}
