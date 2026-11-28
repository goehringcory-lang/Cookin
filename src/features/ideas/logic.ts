/**
 * "What can I make?" — pure helpers. Ideas come from the daily finder (tools/ideas); here we
 * re-check each one against the kitchen right now and only keep ones with nothing missing.
 */
import type { Idea, Recipe } from "@shared/types";
import { getItem } from "@shared/catalog";
import { match, QUICK_MINUTES, type Match, type StatusMap } from "../planner/logic";

/**
 * Cory: "salt, pepper, oil and water are always on hand" for recommendations. Salt and water are
 * already assumed by the catalog; pepper and the everyday oils are added here, for ideas only.
 */
export const ALWAYS_ON_HAND = ["black-pepper", "olive-oil", "vegetable-oil", "canola-oil", "cooking-spray"];
export function withStaples(status: StatusMap): StatusMap {
  const out: StatusMap = { ...status };
  for (const id of ALWAYS_ON_HAND) if (out[id] !== "have" && out[id] !== "low") out[id] = "have";
  return out;
}

export type IdeaFilter = "under30" | "kid" | "freezer";
export const FILTERS: { id: IdeaFilter; label: string }[] = [
  { id: "under30", label: `${QUICK_MINUTES} min or less` },
  { id: "kid", label: "Kid-friendly" },
  { id: "freezer", label: "Uses freezer stuff" },
];
/** Shown at once; "Show more" reveals the rest. */
export const PAGE_SIZE = 6;

/** An idea in the shape the recipe screen and matcher expect. */
export function ideaAsRecipe(i: Idea): Recipe {
  return {
    id: i.id, source: "manual", title: i.title, url: i.url, ingredients: i.ingredients, steps: i.steps,
    totalMinutes: i.totalMinutes, yield: i.yield, servings: i.servings, imageUrl: i.imageUrl, tags: i.tags,
    addedVia: "idea", addedAt: i.foundAt, updatedAt: i.updatedAt,
  };
}

export interface IdeaMatch {
  idea: Idea;
  m: Match;
  /** Names of freezer items the recipe uses ("frozen shrimp"). */
  freezer: string[];
}

/**
 * Ideas still makeable now: not hidden, not already in the library (saved or removed there),
 * and every required ingredient owned (low counts). Newest run first, then quickest.
 */
export function liveIdeas(ideas: Record<string, Idea>, library: Record<string, Recipe>, status: StatusMap): IdeaMatch[] {
  const out: IdeaMatch[] = [];
  const st = withStaples(status);
  for (const idea of Object.values(ideas)) {
    if (!idea || idea.hidden || library[idea.id] || !idea.ingredients?.length) continue;
    const m = match(ideaAsRecipe(idea), st);
    if (m.a.missing.length) continue;
    const freezer = m.a.have.map((id) => getItem(id)).filter((it) => it?.location === "freezer" && !ALWAYS_ON_HAND.includes(it.id)).map((it) => it!.name.toLowerCase());
    out.push({ idea, m, freezer });
  }
  const day = (t: number) => Math.floor(t / 86_400_000);
  return out.sort((a, b) => day(b.idea.foundAt) - day(a.idea.foundAt)
    || (a.idea.totalMinutes ?? 999) - (b.idea.totalMinutes ?? 999)
    || a.idea.title.localeCompare(b.idea.title));
}

export function applyFilters(list: IdeaMatch[], on: Set<IdeaFilter>): IdeaMatch[] {
  return list.filter((x) =>
    (!on.has("under30") || (x.idea.totalMinutes != null && x.idea.totalMinutes <= QUICK_MINUTES))
    && (!on.has("kid") || x.idea.kidFriendly === true)
    && (!on.has("freezer") || x.freezer.length > 0));
}

/** "Uses frozen shrimp" / "Uses frozen shrimp and peas" / "Uses 3 freezer items". */
export function freezerLine(names: string[]): string | undefined {
  if (!names.length) return undefined;
  if (names.length === 1) return `Uses ${names[0]}`;
  if (names.length === 2) return `Uses ${names[0]} and ${names[1]}`;
  return `Uses ${names.length} freezer items`;
}

/** "Updated today at 6:04 AM" / "Updated yesterday" / "Updated Nov 26". */
export function updatedLabel(at: number | undefined, now = Date.now()): string | undefined {
  if (!at) return undefined;
  const d = new Date(at), n = new Date(now);
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (sameDay(d, n)) return `Updated today at ${time}`;
  const y = new Date(n); y.setDate(n.getDate() - 1);
  if (sameDay(d, y)) return `Updated yesterday at ${time}`;
  return `Updated ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}
