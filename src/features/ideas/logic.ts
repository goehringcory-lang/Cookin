/**
 * "What can I make?" — pure helpers. Cory's own recipes come first (makeable now, or one item
 * short), then ideas from the daily finder (tools/ideas), re-checked against the kitchen right
 * now and kept only when nothing is missing.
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

const freezerNames = (m: Match) =>
  m.a.have.map((id) => getItem(id)).filter((it) => it?.location === "freezer" && !ALWAYS_ON_HAND.includes(it.id)).map((it) => it!.name.toLowerCase());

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
    out.push({ idea, m, freezer: freezerNames(m) });
  }
  const day = (t: number) => Math.floor(t / 86_400_000);
  return out.sort((a, b) => day(b.idea.foundAt) - day(a.idea.foundAt)
    || (a.idea.totalMinutes ?? 999) - (b.idea.totalMinutes ?? 999)
    || a.idea.title.localeCompare(b.idea.title));
}

/** Cory's own recipes may show when they need at most this many items (same rule as Swap). */
export const MINE_MAX_MISSING = 1;

export interface RecipeMatch {
  recipe: Recipe;
  m: Match;
  freezer: string[];
}

/**
 * Recipes from Cory's library he can make now, or nearly (one item short). Uses the plain kitchen
 * status, like the recipe screen and Swap do for library recipes. Most makeable first: fewest
 * missing, then fewest running low, then quickest.
 */
export function myMakeable(library: Record<string, Recipe>, status: StatusMap): RecipeMatch[] {
  const out: RecipeMatch[] = [];
  for (const r of Object.values(library)) {
    if (!r || r.archived || r.removed || !r.ingredients?.length) continue;
    const m = match(r, status);
    if (m.a.missing.length > MINE_MAX_MISSING) continue;
    out.push({ recipe: r, m, freezer: freezerNames(m) });
  }
  return out.sort((a, b) => a.m.a.missing.length - b.m.a.missing.length
    || a.m.low.length - b.m.low.length
    || (a.recipe.totalMinutes ?? 999) - (b.recipe.totalMinutes ?? 999)
    || a.recipe.title.localeCompare(b.recipe.title));
}

/** One row on the screen: one of Cory's recipes, or an idea from the daily finder. */
export interface Pick {
  id: string;
  recipe: Recipe;
  m: Match;
  freezer: string[];
  /** Set for ideas from the web; absent for Cory's own recipes. */
  idea?: Idea;
}

/** Cory's recipes first (most makeable first), then the web ideas. */
export function picks(ideas: Record<string, Idea>, library: Record<string, Recipe>, status: StatusMap): Pick[] {
  return [
    ...myMakeable(library, status).map((x): Pick => ({ id: x.recipe.id, recipe: x.recipe, m: x.m, freezer: x.freezer })),
    ...liveIdeas(ideas, library, status).map((x): Pick => ({ id: x.idea.id, recipe: ideaAsRecipe(x.idea), m: x.m, freezer: x.freezer, idea: x.idea })),
  ];
}

export function applyFilters<T extends Pick>(list: T[], on: Set<IdeaFilter>): T[] {
  return list.filter((x) =>
    (!on.has("under30") || (x.recipe.totalMinutes != null && x.recipe.totalMinutes <= QUICK_MINUTES))
    && (!on.has("kid") || x.idea?.kidFriendly === true)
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
