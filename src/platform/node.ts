import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { createApp } from "../app";
import { openSqlite } from "./sqlite";

// Runs Cantoboon on any ordinary server. Put a rate limiter in front of it
// (nginx, Caddy or similar) before opening the API to the public.
const db = openSqlite(process.env.DATABASE_PATH ?? ":memory:", ".build/seed.sql");
const server = new Hono();
server.use(serveStatic({ root: "./public" }));
server.route("/", createApp(() => ({ db })));

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: server.fetch, port }, () => console.log(`Cantoboon: http://localhost:${port}`));
