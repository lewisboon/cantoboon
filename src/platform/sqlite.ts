import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import type { Database } from "./types";

/** Opens a SQLite file (or ":memory:") and fills it if it is empty. */
export function openSqlite(path: string, seedFile: string): Database {
  const db = new DatabaseSync(path);
  const ready = db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'entries'").get();
  if (!ready) {
    for (const file of readdirSync("migrations").sort()) {
      db.exec(readFileSync(`migrations/${file}`, "utf8"));
    }
    db.exec(readFileSync(seedFile, "utf8"));
  }
  return {
    async all<Row>(sql: string, params: (string | number)[] = []) {
      return db.prepare(sql).all(...params) as Row[];
    },
  };
}
