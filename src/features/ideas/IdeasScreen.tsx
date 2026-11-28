/**
 * #ideas — "What can I make?": dinners from around the web that Cory has every ingredient for
 * right now. Found each morning by the daily finder (tools/ideas), re-checked live here.
 *   #ideas                         browse; tapping one opens #recipe/<id>
 *   #ideas/for=2026-12-03:dinner   picking for an empty night; the recipe screen offers "Add to Thursday"
 */
import { useMemo, useState } from "react";
import { useCollection, useDoc } from "@shared/store";
import { todayYmd } from "@shared/domain";
import { navigate } from "../../app/nav";
import { useStatusMap } from "../planner/data";
import { dayName, relDay } from "../planner/logic";
import { href, parseParams, parseSlot } from "../planner/routes";
import { BackIcon, HaveBadge, RecipeImg, Time, ToastHost, toast } from "../planner/ui";
import { applyFilters, FILTERS, freezerLine, liveIdeas, PAGE_SIZE, updatedLabel, type IdeaFilter } from "./logic";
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
  const [limit, setLimit] = useState(PAGE_SIZE);

  const all = useMemo(() => liveIdeas(ideas, library, status), [ideas, library, status]);
  const shown = useMemo(() => applyFilters(all, on), [all, on]);
  const asked = !!run?.wantMoreAt && run.wantMoreAt > (run.at ?? 0);
  const today = todayYmd();
  const forLabel = slot ? (relDay(slot.date, today) === "Today" ? "tonight" : dayName(slot.date, true)) : undefined;

  const toggle = (f: IdeaFilter) => { const n = new Set(on); if (n.has(f)) n.delete(f); else n.add(f); setOn(n); setLimit(PAGE_SIZE); };
  const back = () => (history.length > 1 ? history.back() : navigate("home"));

  return (
    <div className="ck-pl ck-ideas">
      <header className="ck-appbar ck-ideas__bar">
        <button className="ck-icon-btn" aria-label="Back" onClick={back}><BackIcon /></button>
        <div className="ck-ideas__head">
          <h1 className="ck-h1">What can I make?</h1>
          <p className="ck-appbar__sub">
            {forLabel ? `Picking dinner for ${forLabel}. ` : ""}Dinners you have every ingredient for.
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
        <ul className="ck-ideas__list" aria-label="Recipe ideas">
          {shown.slice(0, limit).map(({ idea, freezer }) => (
            <li key={idea.id} className="ck-card ck-ideas__card">
              <button className="ck-ideas__open" onClick={() => navigate(href.recipe(idea.id, slot ? { add: params.for } : {}))} aria-label={`Open ${idea.title}`}>
                <div className="ck-ideas__img"><RecipeImg recipe={idea} /></div>
                <div className="ck-ideas__body">
                  <h2 className="ck-ideas__title">{idea.title}</h2>
                  {idea.site && <span className="ck-muted ck-small">{idea.site}</span>}
                  <div className="ck-recipe-card__meta">
                    <Time minutes={idea.totalMinutes} />
                    <HaveBadge missing={0} />
                    {idea.kidFriendly && <span className="ck-badge ck-ideas__kid">Kid-friendly</span>}
                  </div>
                  {(idea.note || freezerLine(freezer)) && (
                    <p className="ck-small ck-ideas__note">{[idea.note, freezerLine(freezer)].filter(Boolean).join(" · ")}</p>
                  )}
                </div>
              </button>
              <button className="ck-btn ck-btn--ghost ck-btn--sm ck-ideas__hide" onClick={() => {
                hideIdea(idea.id);
                toast(`Hid ${idea.title}. It won’t be suggested again.`, { label: "Undo", run: () => hideIdea(idea.id, false) });
              }}>Not for us</button>
            </li>
          ))}
        </ul>
      )}

      <div className="ck-ideas__footer">
        {shown.length > limit && (
          <button className="ck-btn ck-btn--secondary ck-btn--block" onClick={() => setLimit(limit + PAGE_SIZE)}>Show {Math.min(PAGE_SIZE, shown.length - limit)} more</button>
        )}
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
