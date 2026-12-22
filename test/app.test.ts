import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import type { SearchResults } from "../src/dictionary";
import { openSqlite } from "../src/platform/sqlite";
import type { Database } from "../src/platform/types";

let db: Database;
let app: ReturnType<typeof createApp>;
beforeAll(() => {
  db = openSqlite(":memory:", ".build/seed.sql");
  app = createApp(() => ({ db }));
});

async function find(q: string, extra = "") {
  const response = await app.request(`/api/v1/search?q=${encodeURIComponent(q)}${extra}`);
  expect(response.status).toBe(200);
  return (await response.json()) as SearchResults;
}
const words = async (q: string) => (await find(q)).results.map((entry) => entry.traditional);

describe("search", () => {
  it.each(["mgoi", "m goi", "m4 goi1", "M4GOI1", "m̀h gōi", "mhgoi", "唔該", "唔该", "please"])(
    "finds 唔該 first for %s",
    async (q) => expect((await words(q))[0]).toBe("唔該"),
  );
  it("puts the everyday word first", async () => {
    expect(await words("already")).toEqual(["已經", "經已"]);
    expect((await words("thank you")).slice(0, 2)).toEqual(["多謝", "唔該"]);
  });
  it("puts an exact match above a longer word that contains it", async () => {
    expect(await words("tea")).toEqual(["茶", "飲茶"]);
  });
  it("finds words from the start of a spelling", async () => {
    expect(await words("gwongdung")).toEqual(["廣東話"]);
  });
  it.each(["zzzz", "???", "' OR 1=1 --", "%", "_"])("finds nothing for %s", async (q) => {
    expect(await find(q)).toMatchObject({ total: 0, results: [] });
  });
  it("pages without repeating or losing results", async () => {
    const all = await words("m");
    const first = await find("m", "&limit=2");
    const second = await find("m", "&limit=2&offset=2");
    expect(all.length).toBeGreaterThan(3);
    expect(first.total).toBe(all.length);
    expect([...first.results, ...second.results].map((e) => e.traditional)).toEqual(all.slice(0, 4));
  });
  it("filters by source", async () => {
    expect((await find("tea", "&sources=sample")).total).toBe(2);
    expect((await find("tea", "&sources=other")).total).toBe(0);
  });
});

describe("API", () => {
  it("gives every result a source and licence", async () => {
    const { results } = await find("tea");
    for (const { source } of results) expect(source.licence).toBeTruthy();
  });
  it("returns one entry with its examples", async () => {
    const response = await app.request("/api/v1/entries/sample-m4goi1");
    expect(await response.json()).toMatchObject({
      traditional: "唔該",
      examples: [{ english: "The bill, please." }],
    });
  });
  it.each([
    ["/api/v1/search", 400],
    [`/api/v1/search?q=${"a".repeat(101)}`, 400],
    ["/api/v1/search?q=tea&limit=0", 400],
    ["/api/v1/search?q=tea&limit=51", 400],
    ["/api/v1/search?q=tea&offset=-1", 400],
    ["/api/v1/entries/nope", 404],
    ["/api/v1/nope", 404],
  ])("explains what is wrong with %s", async (path, status) => {
    const response = await app.request(path);
    expect(response.status).toBe(status);
    expect(await response.json()).toHaveProperty("error");
  });
  it("can be called from other websites", async () => {
    const response = await app.request("/api/v1/sources", { headers: { Origin: "https://example.com" } });
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
  it("says when a visitor makes too many requests", async () => {
    const limited = createApp(() => ({ db, allowRequest: async () => false }));
    expect((await limited.request("/api/v1/sources")).status).toBe(429);
    expect((await limited.request("/")).status).toBe(200);
  });
});

describe("pages", () => {
  it.each(["/", "/search?q=eat", "/search?q=zzzz", "/word/sample-m4goi1", "/developers"])(
    "%s loads",
    async (path) => expect((await app.request(path)).status).toBe(200),
  );
  it("shows typed text safely", async () => {
    const page = await (await app.request("/search?q=%3Cscript%3Ealert(1)%3C/script%3E")).text();
    expect(page).not.toContain("<script>");
  });
  it("shows a friendly page for a missing word", async () => {
    expect((await app.request("/word/nope")).status).toBe(404);
  });
});
