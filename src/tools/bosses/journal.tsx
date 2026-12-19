import type { ReactNode } from "react";
import { BackButton } from "../../ui/BackButton";
import type { StageId } from "./types";

export type JournalTab = "overview" | "list" | "order" | "milestones" | "rewards";

export const GATES = new Set(["wall-of-flesh", "plantera", "lunatic-cultist", "moon-lord"]);

export const KICKER: Record<StageId, string> = {
  "pre-hardmode": "Surface → Underworld",
  hardmode: "Mechanical progression",
  "post-plantera": "Jungle Temple and events",
  endgame: "Cultist → Pillars → Moon Lord",
};

export const ROMAN: Record<StageId, string> = {
  "pre-hardmode": "I",
  hardmode: "II",
  "post-plantera": "III",
  endgame: "IV",
};

export const GATE_LINE: Record<string, string> = {
  "wall-of-flesh": "Pre-Hardmode → Hardmode",
  plantera: "Hardmode → Jungle Temple",
  "lunatic-cultist": "Temple → Lunar Events",
  "moon-lord": "Lunar Events → Moon Lord",
};

const TABS: Array<{ id: JournalTab; label: string; icon: ReactNode }> = [
  { id: "overview", label: "Overview", icon: <IconCompass /> },
  { id: "list", label: "Boss List", icon: <IconList /> },
  { id: "order", label: "Progression Order", icon: <IconPath /> },
  { id: "milestones", label: "Major Milestones", icon: <IconStar /> },
  { id: "rewards", label: "Rewards & Drops", icon: <IconChest /> },
];

export function JournalHero() {
  return (
    <header className="journal-hero">
      <BackButton />
      <span className="journal-book" aria-hidden="true">
        <IconBook />
      </span>
      <div>
        <h2>Boss Progression</h2>
        <p>A Terraria boss guide with the recommended order, summon requirements, and the loot that matters.</p>
      </div>
      <Skyline />
    </header>
  );
}

export function JournalTabs({ tab, onChange }: { tab: JournalTab; onChange: (tab: JournalTab) => void }) {
  return (
    <div className="journal-tabs" role="tablist" aria-label="Boss journal">
      {TABS.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          id={`boss-tab-${item.id}`}
          aria-selected={tab === item.id}
          aria-controls={`boss-panel-${item.id}`}
          className={tab === item.id ? "is-on" : undefined}
          onClick={() => onChange(item.id)}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function JournalFrame({
  tab,
  title,
  blurb,
  extra,
  children,
}: {
  tab: JournalTab;
  title: string;
  blurb: string;
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="journal-frame" role="tabpanel" id={`boss-panel-${tab}`} aria-labelledby={`boss-tab-${tab}`}>
      <header className="journal-frame-head">
        <div>
          <h3>{title}</h3>
          <p>{blurb}</p>
        </div>
        {extra}
      </header>
      {children}
    </section>
  );
}

export function JournalLegend() {
  return (
    <ul className="journal-legend">
      <li><i className="is-main" /> Main</li>
      <li><i className="is-optional" /> Optional</li>
      <li><i className="is-event" /> Event</li>
      <li><i className="is-seed" /> Special seed</li>
    </ul>
  );
}

export function ChapterMotif({ stage }: { stage: StageId }) {
  if (stage === "pre-hardmode") {
    return (
      <svg className="journal-motif" viewBox="0 0 88 40" aria-hidden="true">
        <path fill="currentColor" d="M0 40V26l10-8 8 6 12-14 10 10 14-12 12 8 22-10v34z" />
        <path d="M62 22c6-8 16-8 18 0" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    );
  }
  if (stage === "hardmode") {
    return (
      <svg className="journal-motif" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M32 8v8M32 48v8M8 32h8M48 32h8M14 14l6 6M44 44l6 6M50 14l-6 6M20 44l-6 6" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  if (stage === "post-plantera") {
    return (
      <svg className="journal-motif" viewBox="0 0 56 64" aria-hidden="true">
        <path d="M28 60V24M28 36c-12-2-16-14-10-20 8 2 12 10 10 16M28 42c12 0 18-12 12-20-8 4-12 12-12 18" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  return (
    <svg className="journal-motif" viewBox="0 0 80 64" aria-hidden="true">
      <path fill="currentColor" d="M48 14a18 18 0 1 0 0 28 14 14 0 1 1 0-28z" />
      <circle fill="currentColor" cx="16" cy="16" r="1.4" />
      <circle fill="currentColor" cx="28" cy="10" r="1" />
      <circle fill="currentColor" cx="12" cy="30" r="1" />
    </svg>
  );
}

function Skyline() {
  return (
    <svg className="journal-skyline" viewBox="0 0 280 72" aria-hidden="true">
      <circle fill="currentColor" cx="214" cy="18" r="7" />
      <circle fill="currentColor" cx="40" cy="16" r="1.2" />
      <circle fill="currentColor" cx="78" cy="10" r="1" />
      <circle fill="currentColor" cx="150" cy="14" r="1.1" />
      <circle fill="currentColor" cx="186" cy="28" r="1" />
      <path fill="currentColor" d="M8 72V48l10-8 8 6v10h8V40l12-14 12 14v16h10V34l8-10 8 10v22h16V46l14-18 14 18v10h18V52l8-8 8 8v20z" />
    </svg>
  );
}

function IconBook() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H20v16H7.5A2.5 2.5 0 0 0 5 21.5z" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9 7h7M9 11h7" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function IconCompass() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M14.5 9.5 13 13l-3.5 1.5L11 11z" />
    </svg>
  );
}

function IconList() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 7h11M8 12h11M8 17h11" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="4.5" cy="7" r="1" />
      <circle cx="4.5" cy="12" r="1" />
      <circle cx="4.5" cy="17" r="1" />
    </svg>
  );
}

function IconPath() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 16h6l3-8h7" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="m17 6 3 2-3 2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function IconStar() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 4.5 14 9.2l5 .6-3.7 3.3.9 4.9L12 15.8 7.8 18l.9-4.9L5 9.8l5-.6z" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function IconChest() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="8" width="16" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 12h16M12 12v3" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
