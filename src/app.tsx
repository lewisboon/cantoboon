import { Hono, type Context } from "hono";
import { secureHeaders } from "hono/secure-headers";
import { type AppEnv, createApi, MAX_QUERY_LENGTH } from "./api";
import { getEntry, search } from "./dictionary";
import { Developers, Home, Message, Results, Word } from "./pages";
import type { Platform } from "./platform/types";

/** Builds the whole site. Each host passes in its own database and limits. */
export function createApp<Bindings extends object>(platform: (env: Bindings) => Platform) {
  const app = new Hono<AppEnv<Bindings>>();
  app.use(
    secureHeaders({
      crossOriginResourcePolicy: false, // other sites may call the API
      contentSecurityPolicy: { defaultSrc: ["'self'"], frameAncestors: ["'none'"] },
    }),
  );
  app.use(async (c, next) => {
    c.set("platform", platform(c.env));
    await next();
  });

  app.route("/api/v1", createApi<Bindings>());

  app.get("/", (c) => c.html(<Home />));
  app.get("/search", async (c) => {
    const query = (c.req.query("q") ?? "").trim().slice(0, MAX_QUERY_LENGTH);
    if (!query) return c.redirect("/");
    const found = await search(c.var.platform.db, query, { limit: 30, offset: 0 });
    return c.html(<Results query={query} {...found} />);
  });
  app.get("/word/:id", async (c) => {
    const entry = await getEntry(c.var.platform.db, c.req.param("id"));
    return entry ? c.html(<Word entry={entry} />) : notFound(c);
  });
  app.get("/developers", (c) => c.html(<Developers />));

  app.notFound(notFound);
  app.onError((error, c) => {
    console.error(error);
    const text = "Something went wrong on our side. Please try again.";
    if (c.req.path.startsWith("/api/")) return c.json({ error: text }, 500);
    return c.html(<Message title="Sorry" text={text} />, 500);
  });
  return app;
}

function notFound(c: Context) {
  return c.html(<Message title="Page not found" text="Try searching for a word instead." />, 404);
}
