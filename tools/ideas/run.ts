/**
 * Daily "What can I make?" finder — the command-line half. A scheduled Claude task (see README.md)
 * searches the web for dinner recipes, and this script does everything that must be exact:
 * reads Cory's kitchen from Cookin, reads each recipe page's real ingredient list, runs the app's
 * own matcher on it (src/features/ideas/verify.ts), and publishes only recipes that pass.
 *
 *   npm run ideas -- kitchen                      pull the kitchen; print what's in stock and the goal
 *   npm run ideas -- check <url> [--kid] [--note "Mild, cheesy pasta"]
 *                                                 verify one recipe page; PASS stages it for publish
 *   npm run ideas -- publish                      send staged ideas to Cookin and record the run
 *
 * Env: COOKIN_URL (default https://cookin.pages.dev). Cloudflare Access service token as
 * CF_ACCESS_CLIENT_ID + CF_ACCESS_CLIENT_SECRET, unless the environment injects those headers itself.
 * State between commands lives in IDEAS_STATE (default .ideas-run/ in the repo, git-ignored).
 * Offline testing: COOKIN_SNAPSHOT=<file.json> with { docs: WireDoc[] } replaces the pull, and
 * publish then writes to <state>/published.json instead of posting.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Idea, IdeaRun, Recipe, StockStatus, WireDoc, CatalogItem } from "@shared/types";
import { getItem, setCustomItems } from "@shared/catalog";
import { readRecipePage } from "../../src/features/nyt-sync/core/link";
import { liveIdeas } from "../../src/features/ideas/logic";
import { blockedHost, verifyCandidate } from "../../src/features/ideas/verify";

const BASE = (process.env.COOKIN_URL || "https://cookin.pages.dev").replace(/\/$/, "");
const DIR = process.env.IDEAS_STATE || join(process.cwd(), ".ideas-run");
/** Ideas the app should have on hand after a run; "Find more" asks for this many new ones. */
const TARGET = 12;
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

interface State {
  status: Record<string, StockStatus>;
  custom: CatalogItem[];
  /** Ids never to offer again: every idea ever found (incl. hidden) and every library recipe. */
  seen: string[];
  run?: IdeaRun;
  live: number;
  staged: (Idea & { freezer?: string[] })[];
}

const headers = (): Record<string, string> => {
  const h: Record<string, string> = {};
  if (process.env.CF_ACCESS_CLIENT_ID) h["CF-Access-Client-Id"] = process.env.CF_ACCESS_CLIENT_ID;
  if (process.env.CF_ACCESS_CLIENT_SECRET) h["CF-Access-Client-Secret"] = process.env.CF_ACCESS_CLIENT_SECRET;
  return h;
};

async function api(path: string, init: RequestInit = {}): Promise<unknown> {
  const res = await fetch(BASE + path, { ...init, redirect: "manual", headers: { ...headers(), ...(init.headers as Record<string, string>) } });
  if (res.status >= 300 && res.status < 400 || res.status === 401 || res.status === 403) {
    throw new Error(`Cookin refused the request (${res.status}). The Cloudflare Access service token is missing, wrong, or not allowed by the Access policy, or IDEAS_CLIENT_ID isn't set on the Pages project.`);
  }
  if (!res.ok) throw new Error(`Cookin ${path} failed: ${res.status} ${await res.text().catch(() => "")}`.slice(0, 300));
  return res.json();
}

async function pullAll(): Promise<WireDoc[]> {
  if (process.env.COOKIN_SNAPSHOT) return (JSON.parse(readFileSync(process.env.COOKIN_SNAPSHOT, "utf8")) as { docs: WireDoc[] }).docs;
  const docs = new Map<string, WireDoc>();
  let since = 0;
  for (let i = 0; i < 200; i++) {
    const page = await api(`/api/sync?since=${since}`) as { docs: WireDoc[]; cursor: number; more: boolean };
    for (const d of page.docs) docs.set(`${d.c}/${d.id}`, d);
    since = page.cursor;
    if (!page.more) break;
  }
  return [...docs.values()];
}

const load = (): State => {
  const f = join(DIR, "state.json");
  if (!existsSync(f)) throw new Error("Run `kitchen` first.");
  const s = JSON.parse(readFileSync(f, "utf8")) as State;
  setCustomItems(s.custom as never);
  return s;
};
const save = (s: State) => { mkdirSync(DIR, { recursive: true }); writeFileSync(join(DIR, "state.json"), JSON.stringify(s, null, 1)); };

async function kitchen() {
  const docs = await pullAll();
  const of = <T>(c: string) => Object.fromEntries(docs.filter((d) => d.c === c && d.data).map((d) => [d.id, d.data as T]));
  const inv = of<{ itemId: string; status: StockStatus }>("inventory");
  const custom = Object.values(of<CatalogItem>("customItems"));
  setCustomItems(custom as never);
  const status = Object.fromEntries(Object.values(inv).map((e) => [e.itemId, e.status])) as Record<string, StockStatus>;
  const recipes = of<Recipe>("recipes");
  const ideas = of<Idea>("ideas");
  const run = of<IdeaRun>("ideaMeta").run;
  const live = liveIdeas(ideas, recipes, status).length;
  const s: State = { status, custom, seen: [...new Set([...Object.keys(ideas), ...Object.keys(recipes)])], run, live, staged: [] };
  save(s);

  const owned = Object.entries(status).filter(([, v]) => v === "have" || v === "low");
  const byLoc: Record<string, string[]> = { freezer: [], fridge: [], pantry: [] };
  for (const [id, v] of owned) {
    const it = getItem(id);
    if (!it) continue;
    (byLoc[it.location] ??= []).push(it.name.toLowerCase() + (v === "low" ? " (low)" : ""));
  }
  const wantMore = !!run?.wantMoreAt && run.wantMoreAt > (run.at ?? 0);
  const goal = Math.max(wantMore ? TARGET : TARGET - live, wantMore ? 8 : 0);
  console.log(`Kitchen: ${owned.length} items in stock.`);
  for (const loc of ["freezer", "fridge", "pantry"]) console.log(`\n${loc.toUpperCase()} (${byLoc[loc].length}): ${byLoc[loc].sort().join(", ")}`);
  console.log(`\nIdeas still makeable in the app: ${live}. ${wantMore ? "Cory tapped Find more." : ""}`);
  console.log(`Already seen or saved (skip): ${s.seen.length} recipes.`);
  console.log(goal > 0 ? `GOAL: find ${goal} new recipes that PASS.` : "GOAL: none needed today (app already has enough). Run publish to record the run.");
}

async function check(url: string, flags: { kid: boolean; note?: string }) {
  const s = load();
  if (!/^https:\/\//.test(url)) return console.log("FAIL bad url (https only)");
  if (blockedHost(url)) return console.log("FAIL paywalled site, skip it");
  let html = "", finalUrl = url;
  try {
    const res = await fetch(url, { redirect: "follow", headers: { "user-agent": UA, accept: "text/html", "accept-language": "en-US,en;q=0.9" }, signal: AbortSignal.timeout(20_000) });
    html = await res.text();
    finalUrl = res.url || url;
    if (!res.ok) return console.log(`FAIL page returned ${res.status}`);
  } catch (e) { return console.log(`FAIL could not load page (${(e as Error).message})`); }
  const page = readRecipePage(html, finalUrl);
  if (!page.ok) return console.log("FAIL no recipe data on the page (needs schema.org Recipe); try another site");
  if (page.source === "nyt") return console.log("FAIL NYT is excluded");
  const r = page.recipe;
  if (s.seen.includes(r.id) || s.staged.some((x) => x.id === r.id)) return console.log("SKIP already seen, saved or staged");
  const site = html.match(/<meta[^>]+property=["']og:site_name["'][^>]*content=["']([^"']+)["']/i)?.[1]
    ?? new URL(finalUrl).hostname.replace(/^www\./, "");
  const v = verifyCandidate(r, s.status, { site: decode(site), kidFriendly: flags.kid || undefined, note: flags.note });
  if (!v.ok) {
    s.seen.push(r.id); save(s); // never re-check a recipe that failed today
    if (v.reason === "missing") return console.log(`FAIL missing: ${v.missing!.join(", ")}`);
    if (v.reason === "unreadable") return console.log(`FAIL can't confirm these lines: ${v.unreadable!.slice(0, 4).join(" | ")}`);
    return console.log(`FAIL ${v.reason}`);
  }
  s.staged.push({ ...v.idea, freezer: v.freezer });
  save(s);
  console.log(`PASS ${r.title}${r.totalMinutes ? ` (${r.totalMinutes} min)` : " (no time listed)"}${v.freezer.length ? ` · freezer: ${v.freezer.join(", ")}` : ""} · staged ${s.staged.length}`);
}

async function publish() {
  const s = load();
  const now = Date.now();
  const changes: WireDoc[] = s.staged.map(({ freezer: _f, ...idea }) => { void _f; return { c: "ideas", id: idea.id, data: { ...idea, foundAt: now, updatedAt: now }, updatedAt: now }; });
  const run: IdeaRun = { ...s.run, at: now, added: changes.length, updatedAt: now };
  changes.push({ c: "ideaMeta", id: "run", data: run, updatedAt: now });
  if (process.env.COOKIN_SNAPSHOT) {
    writeFileSync(join(DIR, "published.json"), JSON.stringify({ changes }, null, 1));
  } else {
    const res = await api("/api/sync", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ changes }) }) as { applied: number; rejected: number[] };
    if (res.rejected?.length) throw new Error(`Cookin rejected ${res.rejected.length} docs`);
  }
  console.log(`Published ${changes.length - 1} new ideas: ${s.staged.map((x) => x.title).join("; ") || "none"}.`);
  s.staged = []; s.run = run; save(s);
}

const decode = (t: string) => t.replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"');

const [cmd, ...rest] = process.argv.slice(2).filter((a, i) => !(i === 0 && a === "--"));
const flag = (n: string) => rest.includes(n);
const opt = (n: string) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : undefined; };
const main = cmd === "kitchen" ? kitchen()
  : cmd === "check" && rest[0] ? check(rest[0], { kid: flag("--kid"), note: opt("--note") })
  : cmd === "publish" ? publish()
  : Promise.reject(new Error("Usage: ideas kitchen | check <url> [--kid] [--note text] | publish"));
main.catch((e) => { console.error(`ERROR ${(e as Error).message}`); process.exit(1); });
