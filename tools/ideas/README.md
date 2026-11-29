# Daily "What can I make?" finder

Every morning a Claude scheduled task (on Cory's Claude subscription, no API key) finds dinner
recipes on public recipe sites that Cory has **every** ingredient for, and loads them into Cookin's
"What can I make?" screen (This week tab). Claude only searches and picks; `run.ts` does the exact part:
it reads the kitchen from Cookin, reads each page's schema.org Recipe data, runs the app's own matcher
(`src/features/ideas/verify.ts`) and publishes only recipes that pass. The app re-checks every idea
live, so anything that uses something Cory has since run out of drops off the list.

Matching rules (Cory, 2026-11-28): salt, pepper, oil and water are always on hand; low counts as have;
amounts don't matter; optional, to-taste and garnish lines never block; any other line the matcher
can't read blocks the recipe. NYT and other paywalled sites are excluded.

## One-time setup (Cory)

1. **Cloudflare Access service token.** Zero Trust → Access → Service credentials → Service Tokens →
   Create, name it `cookin-ideas`, duration *Non-expiring*. Copy the Client ID and Client Secret.
2. **Let it in.** Zero Trust → Access → Applications → Cookin → Policies → Add a policy:
   name `Daily ideas`, Action **Service Auth**, Include → *Service Token* → `cookin-ideas` (the live app
   uses "Any Access Service Token"; the middleware still only accepts IDEAS_CLIENT_ID). Save.
3. **Tell the app which token it is.** `wrangler pages secret put IDEAS_CLIENT_ID --project-name cookin`
   with the Client ID, then redeploy. It must be a secret: because the repo has a wrangler.toml, Pages
   ignores plain-text variables set in the dashboard.
4. **Give the scheduled task the token.** In the Claude project's cloud environment settings, add the
   two values so requests to `cookin.pages.dev` carry them: as Network secrets (headers
   `CF-Access-Client-Id` and `CF-Access-Client-Secret` for host `cookin.pages.dev`) if offered,
   otherwise as environment variables `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`.

Check: `npm run ideas -- kitchen` prints the kitchen. "Cookin refused the request" means one of the
steps above is missing.

## Commands

```bash
npm run ideas -- kitchen                    # pull the kitchen, print stock and today's GOAL
npm run ideas -- check <url> [--kid] [--note "Mild, cheesy pasta"]   # PASS stages it, FAIL says why
npm run ideas -- publish                    # send staged ideas to Cookin, record the run
```

Offline: `COOKIN_SNAPSHOT=snap.json` (a `{docs}` sync dump) replaces the pull, and `publish` writes
`.ideas-run/published.json` instead of posting.

## The scheduled task

- Schedule: daily, 6:00 AM Pacific.
- Repository: this repo, default branch. No commits or pushes.

Prompt:

```text
Daily Cookin "What can I make?" run. Work in the cookin repository. Run `npm ci` first if node_modules is missing.
Do not edit code, commit or push.

1. Run `npm run ideas -- kitchen`. Read the stock lists and the GOAL line. If it prints ERROR, stop and report the error.
2. If the GOAL says none needed, run `npm run ideas -- publish` and finish.
3. Find dinner recipes (main dishes) that use only what is in stock. Pick 2 or 3 in-stock main ingredients at a time,
   proteins and freezer items first, and use WebSearch, for example "ground beef black beans tortillas dinner recipe".
   Prefer these sites, which allow the check to read them: tasteofhome.com, recipetineats.com, pinchofyum.com,
   spendwithpennies.com, natashaskitchen.com, jocooks.com, wellplated.com, food.com, thepioneerwoman.com,
   onceuponachef.com, skinnytaste.com, bbcgoodfood.com, loveandlemons.com, thekitchn.com. Skip NYT Cooking, America's Test
   Kitchen, and Allrecipes, Serious Eats, Simply Recipes, EatingWell, Budget Bytes and Delish (they block
   automated reads or search). Short ingredient
   lists (12 lines or fewer) pass far more often.
4. Check each candidate with `npm run ideas -- check "<url>"`, adding:
   --kid   only for mild, familiar food a picky 2-and-a-half-year-old is likely to eat (pasta, rice, chicken, cheese,
           mild tacos, soups); never for spicy food or strong, saucy flavors.
   --note "<under 40 characters>"  why it's a good pick, e.g. "Mild and cheesy, one pot" or "Freezes well".
   A FAIL lists what is missing; steer the next searches away from those ingredients. SKIP means already seen.
5. Aim for variety: no more than 2 with the same main protein or dish type, and a mix of 30-minutes-or-less,
   kid-friendly and freezer-using dinners. Stop when the number of PASS results reaches the GOAL, or after 60 checks.
6. Run `npm run ideas -- publish`. Report in one or two lines how many new ideas were added and their titles,
   or that none were found and the most common missing ingredients.
```
