import { test, expect } from "./fixtures";
import { openDemoAt } from "./helpers";

test.describe("What can I make?", () => {
  test("card on This week opens ideas you have everything for, with filters", async ({ page }) => {
    await openDemoAt(page, "home");
    await page.getByRole("button", { name: /What can I make\?/ }).first().click();
    await expect(page.getByRole("heading", { name: "What can I make?", level: 1 })).toBeVisible();
    const list = page.getByRole("list", { name: "Recipe ideas" });
    await expect(list.getByRole("listitem")).not.toHaveCount(0);
    await expect(list.getByText("Have everything").first()).toBeVisible();
    await page.getByRole("button", { name: "Kid-friendly" }).click();
    for (const item of await list.getByRole("listitem").all()) await expect(item.getByText("Kid-friendly", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Uses freezer stuff" }).click();
    await expect(list.getByRole("button", { name: "Open Chicken Fried Rice with Peas and Corn" })).toBeVisible();
  });

  test("an idea can be added to a night, which saves it to Recipes", async ({ page }) => {
    await openDemoAt(page, "ideas");
    await page.getByRole("button", { name: "Open Black Bean and Cheddar Quesadillas" }).click();
    await expect(page.getByText("Found by Cookin")).toBeVisible();
    await page.getByRole("button", { name: "Add to a night" }).click();
    await page.getByRole("menuitem").nth(1).click();
    await expect(page.getByText(/^Added to/)).toBeVisible();
    // Saved: it's a library recipe now, so it moves up from the web ideas to "From your recipes".
    await expect(page.getByRole("button", { name: "Remove from my library" })).toBeVisible();
    await page.goto(page.url().replace(/#.*/, "#ideas"));
    await expect(page.getByRole("list", { name: "Recipe ideas" }).getByRole("button", { name: "Open Black Bean and Cheddar Quesadillas" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "From your recipes" }).getByRole("button", { name: "Open Black Bean and Cheddar Quesadillas" })).toBeVisible();
  });

  test("Not for us hides an idea, Find more asks the next run", async ({ page }) => {
    await openDemoAt(page, "ideas");
    const card = page.getByRole("listitem").filter({ hasText: "Sesame Peanut Noodles" });
    await card.getByRole("button", { name: "Not for us" }).click();
    await expect(page.getByRole("button", { name: "Open Sesame Peanut Noodles" })).toHaveCount(0);
    await page.getByRole("button", { name: "Find more" }).click();
    await expect(page.getByRole("status").filter({ hasText: /next|tomorrow/ }).first()).toBeVisible();
  });

  test("your own recipes come before web ideas", async ({ page }) => {
    await openDemoAt(page, "ideas");
    const mine = page.getByRole("region", { name: "From your recipes" });
    await expect(mine.getByRole("listitem")).not.toHaveCount(0);
    const order = await page.locator(".ck-ideas__open").evaluateAll((els) => els.map((e) => !!e.closest('[aria-label="Recipe ideas"]')));
    expect(order.indexOf(true)).toBeGreaterThan(0);
    expect(order.slice(order.indexOf(true)).every(Boolean)).toBe(true);
  });

  test("empty nights link to ideas for that night", async ({ page }) => {
    await openDemoAt(page, "home", "noplan=1");
    await page.getByRole("button", { name: "What can I make?" }).nth(1).click();
    await expect(page.getByText(/Picking dinner for/)).toBeVisible();
    await page.getByRole("listitem").first().getByRole("button").first().click();
    await expect(page.getByRole("button", { name: /^Add to / })).toBeVisible();
  });
});
