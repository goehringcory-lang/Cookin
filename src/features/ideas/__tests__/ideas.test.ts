import { describe, expect, it } from "vitest";
import type { Idea, Recipe, StockStatus } from "@shared/types";
import { applyFilters, freezerLine, liveIdeas, updatedLabel, withStaples } from "../logic";
import { blockedHost, cleanTitle, verifyCandidate } from "../verify";
import { seedIdeas } from "../../../seed/ideas";
import { seedInventory } from "../../../seed";
import { matchLine } from "@shared/catalog";

const status = Object.fromEntries(seedInventory().map((e) => [e.itemId, e.status])) as Record<string, StockStatus>;
const byId = (list: Idea[]) => Object.fromEntries(list.map((i) => [i.id, i]));

describe("liveIdeas", () => {
  it("keeps demo ideas the demo kitchen can make", () => {
    const live = liveIdeas(byId(seedIdeas), {}, status);
    expect(live.map((x) => x.idea.title)).toContain("Black Bean and Cheddar Quesadillas");
    expect(live.every((x) => x.m.a.missing.length === 0)).toBe(true);
  });
  it("drops ideas once an ingredient runs out", () => {
    const q = seedIdeas.find((i) => i.id.includes("quesadillas"))!;
    const out: Record<string, StockStatus> = { ...status };
    for (const id of matchLine("4 flour tortillas")) out[id] = "out";
    expect(liveIdeas(byId([q]), {}, out)).toHaveLength(0);
  });
  it("hides hidden ideas and ones already in the library", () => {
    const [a, b] = seedIdeas;
    const lib = { [b.id]: { id: b.id } as Recipe };
    expect(liveIdeas(byId([{ ...a, hidden: true }, b]), lib, status)).toHaveLength(0);
  });
  it("treats pepper and everyday oil as on hand", () => {
    const s = withStaples({});
    expect(s["black-pepper"]).toBe("have");
    expect(s["olive-oil"]).toBe("have");
  });
});

describe("filters", () => {
  const live = liveIdeas(byId(seedIdeas), {}, status);
  it("30 min or less", () => {
    expect(applyFilters(live, new Set(["under30"])).every((x) => (x.idea.totalMinutes ?? 99) <= 30)).toBe(true);
  });
  it("kid-friendly", () => {
    const k = applyFilters(live, new Set(["kid"]));
    expect(k.length).toBeGreaterThan(0);
    expect(k.every((x) => x.idea.kidFriendly)).toBe(true);
  });
  it("uses freezer stuff", () => {
    const f = applyFilters(live, new Set(["freezer"]));
    expect(f.map((x) => x.idea.title)).toContain("Chicken Fried Rice with Peas and Corn");
    expect(freezerLine(f[0].freezer)).toMatch(/^Uses /);
  });
});

describe("verifyCandidate", () => {
  const base = { id: "my-x", title: "Test", url: "https://example.com/x", ingredients: ["4 flour tortillas", "1 can black beans", "1 cup shredded cheddar", "Salt and pepper", "Cilantro, for garnish"] };
  it("passes when everything required is owned", () => {
    const v = verifyCandidate(base, status, { kidFriendly: true });
    expect(v.ok).toBe(true);
  });
  it("fails with the missing items listed", () => {
    const v = verifyCandidate({ ...base, ingredients: [...base.ingredients, "1 pound shrimp"] }, status);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.reason).toBe("missing");
  });
  it("fails on lines it can't confirm", () => {
    const v = verifyCandidate({ ...base, ingredients: [...base.ingredients, "2 cups glorbnut paste"] }, status);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.reason).toBe("unreadable");
  });
  it("rejects paywalled sites", () => {
    expect(blockedHost("https://cooking.nytimes.com/recipes/1")).toBe(true);
    expect(blockedHost("https://www.americastestkitchen.com/recipes/1")).toBe(true);
    expect(blockedHost("https://www.tasteofhome.com/recipes/x")).toBe(false);
    expect(verifyCandidate({ ...base, url: "https://cooking.nytimes.com/recipes/1" }, status).ok).toBe(false);
  });
});

describe("updatedLabel", () => {
  it("says today with a time", () => {
    const now = new Date(2026, 10, 28, 9, 0).getTime();
    expect(updatedLabel(new Date(2026, 10, 28, 6, 4).getTime(), now)).toBe("Updated today at 6:04 AM");
    expect(updatedLabel(new Date(2026, 10, 27, 6, 4).getTime(), now)).toMatch(/^Updated yesterday/);
  });
});

describe("cleanTitle", () => {
  it("drops a trailing Recipe and (VIDEO)", () => {
    expect(cleanTitle("Honey Glazed Salmon Recipe")).toBe("Honey Glazed Salmon");
    expect(cleanTitle("Honey Garlic Chicken Recipe (VIDEO)")).toBe("Honey Garlic Chicken");
    expect(cleanTitle("Recipe")).toBe("Recipe");
  });
});
