import { html } from "hono/html";
import type { PropsWithChildren } from "hono/jsx";
import type { Entry, FullEntry, SearchResults } from "./dictionary";

const TONES: Record<string, { name: string; line: string }> = {
  "1": { name: "high and level", line: "M2 4H22" },
  "2": { name: "rising to high", line: "M2 14L22 4" },
  "3": { name: "middle and level", line: "M2 9H22" },
  "4": { name: "low and falling", line: "M2 14L22 19" },
  "5": { name: "low, rising to middle", line: "M2 16L22 10" },
  "6": { name: "low and level", line: "M2 14H22" },
};

const LABELS: Record<string, string> = {
  spoken: "Used in everyday speech",
  written: "Used in writing more than speech",
};

function Layout({ title, query, children }: PropsWithChildren<{ title: string; query?: string }>) {
  return (
    <>
      {html`<!doctype html>`}
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta name="color-scheme" content="light dark" />
          <title>{title}</title>
          <link rel="icon" href="/favicon.ico" />
          <link rel="stylesheet" href="/style.css" />
        </head>
        <body>
          <header>
            <a class="brand" href="/">Cantoboon</a>
            <form action="/search" role="search">
              <input
                type="search"
                name="q"
                value={query}
                aria-label="Search the dictionary"
                placeholder="Type a word"
                autocapitalize="none"
                autocomplete="off"
                maxlength={100}
                required
              />
              <button>Search</button>
            </form>
          </header>
          <main>{children}</main>
          <footer>
            <p>Early test version with a handful of sample words.</p>
            <a href="/developers">For developers</a>
          </footer>
        </body>
      </html>
    </>
  );
}

/** Jyutping with a small line under each syllable showing how the tone moves. */
function Jyutping({ text }: { text: string }) {
  return (
    <span class="jyutping" lang="yue-Latn">
      {text.split(" ").map((syllable) => {
        const tone = TONES[syllable.slice(-1)];
        return (
          <span class="syllable">
            {syllable}
            {tone && (
              <svg viewBox="0 0 24 22" role="img" aria-label={`Tone: ${tone.name}`}>
                <path d={tone.line} />
              </svg>
            )}
          </span>
        );
      })}
    </span>
  );
}

function Label({ label }: { label: string | null }) {
  return label ? <span class="label">{label}</span> : null;
}

export function Home() {
  return (
    <Layout title="Cantoboon: Cantonese dictionary for beginners">
      <h1>Find the Cantonese word people really say</h1>
      <p>Type an English word, or spell a Cantonese word the way it sounds. Tones are optional.</p>
      <ul class="tries" aria-label="Searches to try">
        {["thank you", "mgoi", "eat", "多謝"].map((q) => (
          <li>
            <a href={`/search?q=${encodeURIComponent(q)}`}>{q}</a>
          </li>
        ))}
      </ul>
    </Layout>
  );
}

function ResultCard({ entry, first }: { entry: Entry; first: boolean }) {
  return (
    <li>
      <a class="card" href={`/word/${entry.id}`}>
        {first && <span class="top">Most common</span>}
        <span class="chinese" lang="yue-Hant">{entry.traditional}</span>
        <Jyutping text={entry.jyutping} />
        <span class="meaning">{entry.meanings.join("; ")}</span>
        <Label label={entry.label} />
      </a>
    </li>
  );
}

export function Results({ query, total, results }: SearchResults & { query: string }) {
  return (
    <Layout title={`${query} in Cantonese | Cantoboon`} query={query}>
      <h1 class="small">
        {total === 0 ? "No matches" : `${total} ${total === 1 ? "match" : "matches"}`} for “{query}”
      </h1>
      {total === 0 ? (
        <p>Check the spelling, or try a simpler word. This test version only knows a few words.</p>
      ) : (
        <ol class="results">
          {results.map((entry, i) => (
            <ResultCard entry={entry} first={i === 0 && total > 1} />
          ))}
        </ol>
      )}
    </Layout>
  );
}

export function Word({ entry }: { entry: FullEntry }) {
  return (
    <Layout title={`${entry.traditional} (${entry.jyutping}) | Cantoboon`}>
      <article>
        <h1 class="chinese" lang="yue-Hant">{entry.traditional}</h1>
        <Jyutping text={entry.jyutping} />
        <ul class="meanings">
          {entry.meanings.map((meaning) => (
            <li>{meaning}</li>
          ))}
        </ul>
        {entry.label && (
          <p>
            <Label label={entry.label} /> {LABELS[entry.label]}
          </p>
        )}
        {entry.examples.length > 0 && <h2>Examples</h2>}
        {entry.examples.map((example) => (
          <div class="example">
            <p class="chinese" lang="yue-Hant">{example.chinese}</p>
            <p class="jyutping" lang="yue-Latn">{example.jyutping}</p>
            <p>{example.english}</p>
          </div>
        ))}
        <p class="credit">Source: {entry.source.credit}</p>
      </article>
    </Layout>
  );
}

export function Developers() {
  return (
    <Layout title="API | Cantoboon">
      <h1>Cantoboon API</h1>
      <p>Free, read-only and returns JSON. It needs no key, and websites can call it directly.</p>
      <h2>Search</h2>
      <p><a href="/api/v1/search?q=thank+you"><code>GET /api/v1/search?q=thank+you</code></a></p>
      <p>
        <code>q</code> can be English, Jyutping, Yale or Chinese. Optional: <code>limit</code> (1 to
        50), <code>offset</code>, and <code>sources</code>, a comma-separated list of source IDs.
      </p>
      <h2>One word</h2>
      <p><a href="/api/v1/entries/sample-m4goi1"><code>GET /api/v1/entries/sample-m4goi1</code></a></p>
      <h2>Data sources and licences</h2>
      <p><a href="/api/v1/sources"><code>GET /api/v1/sources</code></a></p>
      <p>Too many requests in a minute returns status 429. Please wait before trying again.</p>
    </Layout>
  );
}

export function Message({ title, text }: { title: string; text: string }) {
  return (
    <Layout title={`${title} | Cantoboon`}>
      <h1>{title}</h1>
      <p>{text}</p>
    </Layout>
  );
}
