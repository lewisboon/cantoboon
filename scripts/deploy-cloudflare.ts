// Deploys to Cloudflare. Creates the database on first use, so there is nothing
// to set up by hand.
//   tsx scripts/deploy-cloudflare.ts production
//   tsx scripts/deploy-cloudflare.ts preview pr-12
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";

const [target, previewName] = process.argv.slice(2);
if (target !== "production" && !(target === "preview" && previewName)) {
  throw new Error("Usage: deploy-cloudflare.ts production | preview <name>");
}

const CONFIG = "wrangler.deploy.jsonc";
const PLACEHOLDER = "00000000-0000-0000-0000-000000000000";
const databaseName = target === "production" ? "cantoboon" : "cantoboon-preview";

const wrangler = (...args: string[]) =>
  execFileSync("npx", ["wrangler", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });

function findDatabase(): string | undefined {
  const databases = JSON.parse(wrangler("d1", "list", "--json")) as { name: string; uuid: string }[];
  return databases.find((database) => database.name === databaseName)?.uuid;
}

let databaseId = findDatabase();
if (!databaseId) {
  console.log(`Creating the ${databaseName} database`);
  wrangler("d1", "create", databaseName);
  databaseId = findDatabase();
}
if (!databaseId) throw new Error(`Could not create the ${databaseName} database.`);

// Both bindings get this target's ID, so a preview can never reach live data.
writeFileSync(CONFIG, readFileSync("wrangler.jsonc", "utf8").replaceAll(PLACEHOLDER, databaseId));

console.log(wrangler("d1", "migrations", "apply", "DB", "--remote", "-c", CONFIG));
wrangler("d1", "execute", "DB", "--remote", "--yes", "--file", ".build/seed.sql", "-c", CONFIG);

if (target === "production") {
  console.log(wrangler("deploy", "-c", CONFIG));
} else {
  const output = wrangler("preview", "--name", previewName!, "--json", "-c", CONFIG);
  const { preview } = JSON.parse(output.slice(output.indexOf("{"))) as { preview: { urls?: string[] } };
  const url = preview.urls?.[0];
  if (!url) throw new Error("Cloudflare returned no preview link. Is a workers.dev subdomain set up?");
  console.log(`Preview: ${url}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `url=${url}\n`);
}
