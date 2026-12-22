# Cantoboon

A free Cantonese dictionary for complete beginners, with a public API.

This is an early version with 25 placeholder words. It has no audio or sign-in yet.

## Run it

Needs Node 22.13 or later.

```bash
npm install
npm run dev             # ordinary Node server on http://localhost:3000
npm run dev:cloudflare  # the same site inside Cloudflare's local simulator
npm test
```

## Deploy to Cloudflare

GitHub Actions does this. Each pull request gets its own link, posted as a comment, and `main`
goes live. Until the two secrets below exist, the deploy step is skipped.

1. Create a [Cloudflare account](https://dash.cloudflare.com/sign-up) and open **Workers & Pages**
   once, so that it gives you a `workers.dev` address.
2. Create an [API token](https://dash.cloudflare.com/profile/api-tokens) from the
   **Edit Cloudflare Workers** template, and add the permission **Account > D1 > Edit**.
3. In this repository, open **Settings > Secrets and variables > Actions** and add
   `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

The databases are created on the first deploy. Pull requests share one preview database, which is
separate from the live one. Preview links are public to anyone who has the address.

## Moving to another host

Only `src/platform/` knows where the site is running. To move:

- **Any server or container host:** use the `Dockerfile`, or `npm run seed && npm start`. It runs
  the same site on a SQLite file set by `DATABASE_PATH`, and tests run on this version.
- **Another database:** implement the one-method `Database` interface in `src/platform/types.ts`.
  Queries and the table layout avoid SQLite-only features. PostgreSQL would need `?` placeholders
  rewritten as `$1`, `$2`, and has not been tested.
- **The data:** `wrangler d1 export` downloads a Cloudflare database as SQL.

Rules that keep this true: no Cloudflare imports outside `src/platform/cloudflare.ts`, and entry
IDs never change. User accounts should follow the same rules, with users, favourites and lists in
our own tables under our own user IDs.

## Layout

| Path | What it does |
|---|---|
| `src/pages.tsx` | The web pages |
| `src/api.ts` | The public API, under `/api/v1` |
| `src/dictionary.ts` | Search and lookups |
| `src/romanisation.ts`, `src/terms.ts` | The spellings that find each word |
| `src/platform/` | Everything specific to a host |
| `data/`, `scripts/build-seed.ts` | Sample words, and the script that loads them |
