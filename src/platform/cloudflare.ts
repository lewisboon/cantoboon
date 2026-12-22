import { createApp } from "../app";
import type { Platform } from "./types";

interface Env {
  DB: D1Database;
  RATE_LIMITER?: RateLimit;
}

function cloudflare(env: Env): Platform {
  return {
    db: {
      async all<Row>(sql: string, params: (string | number)[] = []) {
        const { results } = await env.DB.prepare(sql).bind(...params).all<Row>();
        return results;
      },
    },
    async allowRequest(request) {
      if (!env.RATE_LIMITER) return true;
      const key = request.headers.get("CF-Connecting-IP") ?? "unknown";
      return (await env.RATE_LIMITER.limit({ key })).success;
    },
  };
}

export default createApp<Env>(cloudflare);
