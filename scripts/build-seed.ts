// Turns data/sample.json into .build/seed.sql, which any SQL database can load.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { searchTerms } from "../src/terms";

type SampleEntry = [
  traditional: string,
  simplified: string,
  jyutping: string,
  label: string | null,
  meanings: string[],
  examples: [chinese: string, jyutping: string, english: string][],
];
const { source, entries } = JSON.parse(readFileSync("data/sample.json", "utf8")) as {
  source: { id: string; name: string; licence: string; credit: string; url: string | null };
  entries: SampleEntry[];
};

const lines = ["search_terms", "examples", "meanings", "entries", "sources"].map(
  (table) => `DELETE FROM ${table};`,
);
const insert = (table: string, ...values: (string | number | null)[]) => {
  const sql = values.map((value) =>
    typeof value === "string" ? `'${value.replaceAll("'", "''")}'` : String(value ?? "NULL"),
  );
  lines.push(`INSERT INTO ${table} VALUES (${sql.join(", ")});`);
};

insert("sources", source.id, source.name, source.licence, source.credit, source.url);
entries.forEach(([traditional, simplified, jyutping, label, meanings, examples], index) => {
  const id = `sample-${jyutping.replaceAll(" ", "")}`;
  insert("entries", id, source.id, traditional, simplified, jyutping, label, index + 1);
  meanings.forEach((english, i) => insert("meanings", id, i, english));
  examples.forEach((example, i) => insert("examples", id, i, ...example));
  for (const { term, kind } of searchTerms({ traditional, simplified, jyutping, meanings })) {
    insert("search_terms", term, kind, id);
  }
});

mkdirSync(".build", { recursive: true });
writeFileSync(".build/seed.sql", `${lines.join("\n")}\n`);
console.log(`Wrote ${entries.length} entries to .build/seed.sql`);
