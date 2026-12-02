/** The "What can I make?" card at the top of This week, and the small link on empty nights. */
import { useMemo } from "react";
import { useCollection, useDoc } from "@shared/store";
import { navigate } from "../../app/nav";
import { useStatusMap } from "../planner/data";
import { picks } from "./logic";

export const ideasHref = (slot?: string) => (slot ? `ideas/for=${slot}` : "ideas");

export function useIdeaCount(): { count: number; ran: boolean } {
  const ideas = useCollection("ideas");
  const library = useCollection("recipes");
  const status = useStatusMap();
  const run = useDoc("ideaMeta", "run");
  const count = useMemo(() => picks(ideas, library, status).filter((p) => p.m.a.missing.length === 0).length, [ideas, library, status]);
  return { count, ran: !!run?.at };
}

export function IdeasCard() {
  const { count, ran } = useIdeaCount();
  const sub = count > 0 ? `${count} ${count === 1 ? "dinner" : "dinners"} you have everything for`
    : ran ? "Nothing you can make right now" : "New ideas from around the web, every morning";
  return (
    <button className="ck-card ck-card--pad ck-ideas-card" onClick={() => navigate(ideasHref())}>
      <span className="ck-ideas-card__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M12 3l1.9 4.6L18.5 9l-4.6 1.9L12 15.5l-1.9-4.6L5.5 9l4.6-1.4zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z" /></svg>
      </span>
      <span className="ck-ideas-card__text">
        <b>What can I make?</b>
        <span className="ck-muted ck-small">{sub}</span>
      </span>
      <svg className="ck-ideas-card__go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
    </button>
  );
}

export function IdeasLink({ slot }: { slot: string }) {
  return (
    <button className="ck-ideas-link" onClick={() => navigate(ideasHref(slot))}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 4.6L18.5 9l-4.6 1.9L12 15.5l-1.9-4.6L5.5 9l4.6-1.4z" /></svg>
      What can I make?
    </button>
  );
}
