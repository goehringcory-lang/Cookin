/** Writes for "What can I make?": save an idea to the library, hide it, ask for more. */
import { store } from "@shared/store";
import type { Idea, Recipe } from "@shared/types";
import { LEFTOVER_SERVINGS } from "../nyt-sync/core/merge";
import { ideaAsRecipe } from "./logic";

/** Copy an idea into Recipes under the same id (labeled "Found by Cookin"). Returns the saved recipe. */
export function saveIdea(idea: Idea): Recipe {
  const prev = store.get("recipes", idea.id);
  const now = Date.now();
  const r: Recipe = { ...ideaAsRecipe(idea), ...prev, archived: false, removed: false, addedVia: prev?.addedVia ?? "idea", addedAt: prev?.addedAt ?? now, updatedAt: now };
  if (r.makesLeftovers === undefined && r.servings) r.makesLeftovers = r.servings >= LEFTOVER_SERVINGS;
  store.put("recipes", idea.id, r);
  return r;
}

/** "Not for us": never shown again, and the finder skips it. */
export function hideIdea(id: string, hidden = true) {
  const prev = store.get("ideas", id);
  if (prev) store.put("ideas", id, { ...prev, hidden, updatedAt: Date.now() });
}

/** "Find more": the next daily run adds a fresh batch. */
export function requestMore() {
  const prev = store.get("ideaMeta", "run");
  store.put("ideaMeta", "run", { ...prev, wantMoreAt: Date.now(), updatedAt: Date.now() });
}
