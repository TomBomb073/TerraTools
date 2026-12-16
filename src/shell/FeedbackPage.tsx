import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useSecrets } from "../services/secrets";
import { openFeedbackIssue } from "../services/feedback";
import { BackButton } from "../ui/BackButton";
import { Button } from "../ui/Button";
import { PageHeader } from "../ui/PageHeader";

type Phase = "idle" | "lift" | "feed" | "shred" | "done";

const STRIP_COUNT = 9;

export function FeedbackPage() {
  const secrets = useSecrets();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [comment, setComment] = useState("");
  const [slip, setSlip] = useState<{ name: string; comment: string } | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [showRealFeedback, setShowRealFeedback] = useState(false);
  const [pile, setPile] = useState<string[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => () => {
    timers.current.forEach((id) => window.clearTimeout(id));
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = comment.trim();
    if (!text || phase !== "idle") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timers.current.forEach((id) => window.clearTimeout(id));
    setSlip({ name: name.trim() || "Unsigned", comment: text });
    setPile([]);
    setName("");
    setComment("");
    setShowRealFeedback(false);
    setPhase("lift");
    const marks: Array<[Phase, number]> = reduced
      ? [["shred", 40], ["done", 500]]
      : [["feed", 420], ["shred", 1680], ["done", 2600]];
    timers.current = marks.map(([next, delay]) => window.setTimeout(() => {
      setPhase(next);
      if (next === "shred") {
        setPile(strips(text));
        setShowRealFeedback(true);
      }
    }, delay));
    timers.current.push(window.setTimeout(() => {
      setPhase("idle");
      setSlip(null);
    }, reduced ? 1100 : 4300));
  }

  if (!secrets.enabled) {
    return (
      <main className="page">
        <PageHeader
          title="Feedback"
          subtitle="Super secret settings are off."
          leading={<BackButton to="/settings" />}
        />
        <section className="panel settings-card">
          <p className="lede">Turn on super secret settings to open beta and dev features.</p>
          <Button variant="secondary" onClick={() => navigate("/settings")}>Open settings</Button>
        </section>
      </main>
    );
  }

  const busy = phase !== "idle";
  return (
    <main className="page feedback">
      <div className="feed-back">
        <BackButton to="/settings" />
      </div>
      <div className="feed-stage">
        <form className={busy ? "feed-form is-busy" : "feed-form"} onSubmit={submit}>
          <label>
            Name
            <input value={name} maxLength={40} placeholder="Your name" onChange={(event) => setName(event.target.value)} disabled={busy} />
          </label>
          <label>
            Comment
            <textarea value={comment} maxLength={400} rows={6} placeholder="Write the note" onChange={(event) => setComment(event.target.value)} disabled={busy} />
          </label>
          <Button type="submit" disabled={busy || comment.trim().length === 0}>Submit</Button>
        </form>
        <div className="shredder-rig">
          <p className="sr-only" aria-live="polite">
            {phase === "lift" || phase === "feed" ? "The note is on its way to the shredder." : phase === "shred" || phase === "done" ? "The note has been shredded." : ""}
          </p>
          {slip && (
            <article className={`paper-note is-${phase}`} aria-hidden="true">
              <strong>{slip.name}</strong>
              <p>{slip.comment}</p>
            </article>
          )}
          <div className={phase === "shred" ? "shredder is-running" : "shredder"}>
            <div className="shredder-slot" />
            <div className="shredder-body">
              <div className="shredder-teeth" />
              <span>Feedback Folder</span>
            </div>
            <div className="shredder-bin">
              {pile.map((piece, index) => (
                <span
                  key={`${piece}-${index}`}
                  className="shred-strip"
                  style={{ ["--strip-left" as string]: `${6 + index * 10}%`, ["--strip-tilt" as string]: `${index % 2 === 0 ? -3 : 4}deg`, ["--strip-height" as string]: `${58 + (index % 3) * 10}px`, animationDelay: `${index * 40}ms` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
      {showRealFeedback && (
        <section className="feed-real panel" aria-live="polite">
          <div>
            <h3>Send real feedback</h3>
            <p className="lede">
              The shredder was just for fun. To reach the developer, open GitHub and submit the form — it creates a
              public issue on TerraTools (sign in with GitHub).
            </p>
          </div>
          <Button type="button" onClick={() => void openFeedbackIssue()}>
            Open feedback on GitHub
          </Button>
        </section>
      )}
    </main>
  );
}

function strips(comment: string): string[] {
  const words = comment.split(/\s+/).filter(Boolean);
  const pieces = words.length > 0 ? words : [comment];
  return Array.from({ length: STRIP_COUNT }, (_, index) => pieces[index % pieces.length]?.slice(0, 8) ?? "");
}
