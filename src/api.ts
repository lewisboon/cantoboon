import { Hono } from "hono";
import { cors } from "hono/cors";
import { getEntry, getSources, search } from "./dictionary";
import type { Platform } from "./platform/types";

export const MAX_QUERY_LENGTH = 100;
const MAX_LIMIT = 50;

export type AppEnv<Bindings extends object> = {
  Bindings: Bindings;
  Variables: { platform: Platform };
};

/** Reads a whole number, or returns null if it is not one within range. */
function wholeNumber(value: string | undefined, fallback: number, min: number, max: number) {
  if (value === undefined) return fallback;
  const number = /^\d+$/.test(value) ? Number(value) : NaN;
  return number >= min && number <= max ? number : null;
}

export function createApi<Bindings extends object>() {
  const api = new Hono<AppEnv<Bindings>>();
  api.use(cors({ origin: "*", allowMethods: ["GET"] }));
  api.use(async (c, next) => {
    const { allowRequest } = c.var.platform;
    if (allowRequest && !(await allowRequest(c.req.raw))) {
      c.header("Retry-After", "60");
      return c.json({ error: "Too many requests. Please try again in a minute." }, 429);
    }
    await next();
  });

  api.get("/search", async (c) => {
    const q = c.req.query("q")?.trim();
    if (!q) return c.json({ error: "Add a search, such as ?q=thank+you" }, 400);
    if (q.length > MAX_QUERY_LENGTH) {
      return c.json({ error: `q can be at most ${MAX_QUERY_LENGTH} characters.` }, 400);
    }
    const limit = wholeNumber(c.req.query("limit"), 20, 1, MAX_LIMIT);
    const offset = wholeNumber(c.req.query("offset"), 0, 0, 10_000);
    if (limit === null) return c.json({ error: `limit must be from 1 to ${MAX_LIMIT}.` }, 400);
    if (offset === null) return c.json({ error: "offset must be from 0 to 10000." }, 400);
    const sources = c.req.query("sources")?.split(",").filter(Boolean).slice(0, 20);
    const found = await search(c.var.platform.db, q, {
      limit,
      offset,
      sources: sources?.length ? sources : undefined,
    });
    return c.json({ query: q, limit, offset, ...found });
  });

  api.get("/entries/:id", async (c) => {
    const entry = await getEntry(c.var.platform.db, c.req.param("id"));
    return entry ? c.json(entry) : c.json({ error: "No entry has that ID." }, 404);
  });

  api.get("/sources", async (c) => c.json({ sources: await getSources(c.var.platform.db) }));

  api.all("*", (c) => c.json({ error: "Not found. See /developers for the API guide." }, 404));
  return api;
}
