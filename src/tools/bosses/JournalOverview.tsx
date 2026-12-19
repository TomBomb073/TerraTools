import { PATH } from "./data";
import { ChapterMotif, KICKER, ROMAN } from "./journal";
import { MainRail, SideCluster, type BossPick } from "./nodes";
import type { StagePath } from "./types";

export function JournalOverview({ pick }: { pick: BossPick }) {
  return (
    <div className="journal-chapters">
      {PATH.map((stage) => (
        <JournalChapter key={stage.id} stage={stage} pick={pick} />
      ))}
    </div>
  );
}

function JournalChapter({ stage, pick }: { stage: StagePath; pick: BossPick }) {
  const main = stage.lanes.find((lane) => lane.tone === "main");
  const sides = stage.lanes.filter((lane) => lane.tone !== "main");
  return (
    <article className={`journal-chapter is-${stage.id}`}>
      <i className="journal-tick is-tl" aria-hidden="true" />
      <i className="journal-tick is-tr" aria-hidden="true" />
      <i className="journal-tick is-bl" aria-hidden="true" />
      <i className="journal-tick is-br" aria-hidden="true" />
      <ChapterMotif stage={stage.id} />
      <header>
        <span className="journal-num">{ROMAN[stage.id]}</span>
        <b>{stage.title}</b>
        <span>{KICKER[stage.id]}</span>
      </header>
      <div className="journal-chapter-body">
        {main && <MainRail cells={main.cells} climactic={stage.id === "endgame"} pick={pick} />}
        {sides.length > 0 && (
          <div className="journal-sides">
            {sides.map((lane) => (
              <SideCluster key={lane.label} lane={lane} pick={pick} />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
