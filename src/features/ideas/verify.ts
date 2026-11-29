/**
 * The strict "you have everything" check the daily finder (tools/ideas) runs on each candidate
 * recipe before it's offered. Pure, so tests cover it. Rules (Cory, 2026-11-28):
 *  - salt, pepper, oil and water are always on hand (catalog `assumed` / generic oil);
 *  - "low" counts as have; amounts don't matter;
 *  - optional, to-taste and garnish lines never block;
 *  - every other line must match a catalog item he owns. A line the matcher can't read blocks it,
 *    because "probably fine" isn't "have everything".
 */
import type { Idea, StockStatus } from "@shared/types";
import { match } from "../planner/logic";
import { getItem } from "@shared/catalog";
import { withStaples } from "./logic";
import type { ImportRecipe } from "../nyt-sync/core/protocol";

/** Paywalled sites: Cory can't open the steps without a subscription. */
export const BLOCKED_HOSTS = ["nytimes.com", "nyti.ms", "americastestkitchen.com", "cooksillustrated.com", "cookscountry.com", "177milkstreet.com", "epicurious.com"];

export const blockedHost = (url: string) => {
  try { const h = new URL(url).hostname.replace(/^www\./, ""); return BLOCKED_HOSTS.some((b) => h === b || h.endsWith("." + b)); } catch { return true; }
};

export type Verdict =
  | { ok: true; idea: Idea; freezer: string[] }
  | { ok: false; reason: "paywalled" | "no_ingredients" | "missing" | "unreadable"; missing?: string[]; unreadable?: string[] };

export function verifyCandidate(
  r: ImportRecipe,
  status: Record<string, StockStatus | undefined>,
  extra: { site?: string; kidFriendly?: boolean; note?: string; now?: number } = {},
): Verdict {
  if (!r.url || blockedHost(r.url)) return { ok: false, reason: "paywalled" };
  if (!r.ingredients || r.ingredients.length < 3) return { ok: false, reason: "no_ingredients" };
  const now = extra.now ?? Date.now();
  const idea: Idea = {
    id: r.id, title: cleanTitle(r.title), url: r.url, ingredients: r.ingredients, steps: r.steps,
    totalMinutes: r.totalMinutes, yield: r.yield, servings: r.servings, imageUrl: r.imageUrl, tags: r.tags,
    site: extra.site, kidFriendly: extra.kidFriendly, note: extra.note, foundAt: now, updatedAt: now,
  };
  const m = match({ ...idea, source: "manual", addedAt: now }, withStaples(status));
  const name = (id: string) => (getItem(id)?.name ?? id).toLowerCase();
  if (m.a.missing.length) return { ok: false, reason: "missing", missing: m.a.missing.map(name) };
  const unreadable = m.a.lines
    .filter((l) => l.status === "unknown" && !(l.parsed.optional || l.parsed.garnish || l.parsed.toTaste))
    .map((l) => l.line);
  if (unreadable.length) return { ok: false, reason: "unreadable", unreadable };
  const freezer = m.a.have.filter((id) => getItem(id)?.location === "freezer").map(name);
  for (const k of Object.keys(idea) as (keyof Idea)[]) if (idea[k] === undefined) delete idea[k];
  return { ok: true, idea, freezer };
}

/** "Honey Glazed Salmon Recipe" -> "Honey Glazed Salmon"; "Easy Teriyaki Chicken Recipe (VIDEO)" -> "Easy Teriyaki Chicken". */
export const cleanTitle = (t: string) => t.replace(/\s*\((video|easy|recipe)\)\s*$/i, "").replace(/\s+recipe$/i, "").trim() || t;
