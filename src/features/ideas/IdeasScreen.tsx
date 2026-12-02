/**
 * #ideas — "What can I make?": Cory's own recipes he can make now (or is one item short on) first,
 * then dinners from around the web he has every ingredient for. Web ideas are found each morning
 * by the daily finder (tools/ideas); everything is re-checked live here.
 *   #ideas                         browse; tapping one opens #recipe/<id>
 *   #ideas/for=2026-12-03:dinner   picking for an empty night; the recipe screen offers "Add to Thursday"
 */
import { useMemo, useState, type ReactNode } from "react";
import { useCollection, useDoc } from "@shared/store";
import { todayYmd } from "@shared/domain";
import { navigate } from "../../app/nav";
import { useStatusMap } from "../planner/data";
import { dayName, itemName, relDay } from "../planner/logic";
import { href, parseParams, parseSlot } from "../planner/routes";
import { BackIcon, HaveBadge, RecipeImg, Time, ToastHost, toast } from "../planner/ui";
import { applyFilters, FILTERS, freezerLine, picks, PAGE_SIZE, updatedLabel, type IdeaFilter, type Pick } from "./logic";
import { hideIdea, requestMore } from "./actions";
import "./ideas.css";

export function IdeasScreen({ param }: { param?: string }) {
  const { params } = parseParams(param);
  const slot = parseSlot(params.for);
  const ideas = useCollection("ideas");
  const library = useCollection("recipes");
  const status = useStatusMap();
  const run = useDoc("ideaMeta", "run");
  const [on, setOn] = useState<Set<IdeaFilter>>(() => new Set());
  // Each group pages on its own, so a long list of your recipes never hides the new ideas.
  const [limit, setLimit] = useState({ mine: PAGE_SIZE, web: PAGE_SIZE });

  const all = useMemo(() => picks(ideas, library, status), [ideas, library, status]);
  const shown = useMemo(() => applyFilters(all, on), [all, on]);
  const allMine = shown.filter((p) => !p.idea);
  const allWeb = shown.filter((p) => p.idea);
  const mine = allMine.slice(0, limit.mine);
  const web = allWeb.slice(0, limit.web);
  const open = (p: Pick) => navigate(href.recipe(p.id, slot ? { add: params.for } : {}));
  const asked = !!run?.wantMoreAt && run.wantMoreAt > (run.at ?? 0);
  const today = todayYmd();
  const forLabel = slot ? (relDay(slot.date, today) === "Today" ? "tonight" : dayName(slot.date, true)) : undefined;

  const toggle = (f: IdeaFilter) => { const n = new Set(on); if (n.has(f)) n.delete(f); else n.add(f); setOn(n); setLimit({ mine: PAGE_SIZE, web: PAGE_SIZE }); };
  const back = () => (history.length > 1 ? history.back() : navigate("home"));

  return (
    <div className="ck-pl ck-ideas">
      <header className="ck-appbar ck-ideas__bar">
        <button className="ck-icon-btn" aria-label="Back" onClick={back}><BackIcon /></button>
        <div className="ck-ideas__head">
          <h1 className="ck-h1">What can I make?</h1>
          <p className="ck-appbar__sub">
            {forLabel ? `Picking dinner for ${forLabel}. ` : ""}Your recipes first, then new ideas you have every ingredient for.
            {updatedLabel(run?.at) && <span className="ck-ideas__updated"> {updatedLabel(run?.at)}.</span>}
          </p>
        </div>
      </header>

      <div className="ck-chips ck-chips--scroll ck-ideas__chips" role="group" aria-label="Filters">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className="ck-chip ck-chip--filter" aria-pressed={on.has(f.id)} onClick={() => toggle(f.id)}>{f.label}</button>
        ))}
      </div>

      {!run?.at && all.length === 0 ? (
        <div className="ck-card ck-card--pad ck-ideas__empty">
          <h2 className="ck-h2">Your first picks are on the way</h2>
          <p className="ck-muted">Each morning Cookin looks through recipes from around the web and keeps only the ones you have every ingredient for. They’ll show up here after the next run.</p>
        </div>
      ) : shown.length === 0 ? (
        <div className="ck-card ck-card--pad ck-ideas__empty">
          <h2 className="ck-h2">{all.length ? "Nothing matches those filters" : "Nothing you can make right now"}</h2>
          <p className="ck-muted">{all.length ? "Try turning a filter off." : "The last picks used something you’ve since run out of. Tap Find more and the next run will look again."}</p>
          {all.length > 0 && <button className="ck-btn ck-btn--ghost" onClick={() => setOn(new Set())}>Clear filters</button>}
        </div>
      ) : (
        <>
          {mine.length > 0 && (
            <section aria-label="From your recipes">
              <h2 className="ck-overline ck-ideas__group">From your recipes</h2>
              <ul className="ck-ideas__list">
                {mine.map((p) => (
                  <li key={p.id} className="ck-card ck-ideas__card">
                    <PickButton p={p} onOpen={open}>
                      {p.m.a.missing.length === 1 && <p className="ck-small ck-ideas__note">Just need {itemName(p.m.a.missing[0])}</p>}
                      {freezerLine(p.freezer) && <p className="ck-small ck-ideas__note">{freezerLine(p.freezer)}</p>}
                    </PickButton>
                  </li>
                ))}
              </ul>
              <ShowMore left={allMine.length - mine.length} onMore={() => setLimit({ ...limit, mine: limit.mine + PAGE_SIZE })} />
            </section>
          )}
          {web.length > 0 && (
            <section aria-label="New ideas">
              {mine.length > 0 && <h2 className="ck-overline ck-ideas__group">New ideas</h2>}
              <ul className="ck-ideas__list" aria-label="Recipe ideas">
                {web.map((p) => {
                  const idea = p.idea!;
                  return (
                    <li key={p.id} className="ck-card ck-ideas__card">
                      <PickButton p={p} onOpen={open}>
                        {(idea.note || freezerLine(p.freezer)) && (
                          <p className="ck-small ck-ideas__note">{[idea.note, freezerLine(p.freezer)].filter(Boolean).join(" · ")}</p>
                        )}
                      </PickButton>
                      <button className="ck-btn ck-btn--ghost ck-btn--sm ck-ideas__hide" onClick={() => {
                        hideIdea(idea.id);
                        toast(`Hid ${idea.title}. It won’t be suggested again.`, { label: "Undo", run: () => hideIdea(idea.id, false) });
                      }}>Not for us</button>
                    </li>
                  );
                })}
              </ul>
              <ShowMore left={allWeb.length - web.length} onMore={() => setLimit({ ...limit, web: limit.web + PAGE_SIZE })} />
            </section>
          )}
        </>
      )}

      <div className="ck-ideas__footer">
        {asked ? (
          <p className="ck-muted ck-small ck-ideas__asked" role="status">Got it. New picks will be here after tomorrow morning’s run.</p>
        ) : (
          <button className="ck-btn ck-btn--ghost ck-btn--block" onClick={() => { requestMore(); toast("New picks will be here after tomorrow morning’s run."); }}>Find more</button>
        )}
      </div>
      <ToastHost />
    </div>
  );
}

function PickButton({ p, onOpen, children }: { p: Pick; onOpen: (p: Pick) => void; children?: ReactNode }) {
  return (
    <button className="ck-ideas__open" onClick={() => onOpen(p)} aria-label={`Open ${p.recipe.title}`}>
      <div className="ck-ideas__img"><RecipeImg recipe={p.recipe} /></div>
      <div className="ck-ideas__body">
        <h3 className="ck-ideas__title">{p.recipe.title}</h3>
        {p.idea?.site && <span className="ck-muted ck-small">{p.idea.site}</span>}
        <div className="ck-recipe-card__meta">
          <Time minutes={p.recipe.totalMinutes} />
          <HaveBadge missing={p.m.a.missing.length} />
          {p.idea?.kidFriendly && <span className="ck-badge ck-ideas__kid">Kid-friendly</span>}
        </div>
        {children}
      </div>
    </button>
  );
}

function ShowMore({ left, onMore }: { left: number; onMore: () => void }) {
  if (left <= 0) return null;
  return <button className="ck-btn ck-btn--secondary ck-btn--block ck-ideas__more" onClick={onMore}>Show {Math.min(PAGE_SIZE, left)} more</button>;
}
