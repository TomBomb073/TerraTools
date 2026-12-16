import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSecrets } from "../../services/secrets";
import { BackButton } from "../../ui/BackButton";
import { Button } from "../../ui/Button";
import { PageHeader } from "../../ui/PageHeader";
import { FalconGame, type FalconMode } from "./game";

export default function RedFalconTool() {
  const navigate = useNavigate();
  const secrets = useSecrets();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<FalconGame | null>(null);
  const mutedRef = useRef(false);
  const [mode, setMode] = useState<FalconMode>("boot");
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (!secrets.enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const game = new FalconGame(canvas, {
      onMode: setMode,
      onExit: () => navigate("/"),
      onMuted: (value) => {
        mutedRef.current = value;
        setMuted(value);
      },
      reduced,
    });
    gameRef.current = game;
    game.setMuted(mutedRef.current);
    game.start();
    return () => {
      game.stop();
      gameRef.current = null;
    };
  }, [navigate, secrets.enabled]);

  useEffect(() => {
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    if (!frame || !canvas) return;
    const fit = () => {
      const bounds = frame.getBoundingClientRect();
      const scale = Math.max(1, Math.floor(Math.min((bounds.width - 8) / 256, (window.innerHeight - 150) / 240)));
      canvas.style.width = `${256 * scale}px`;
      canvas.style.height = `${240 * scale}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  if (!secrets.enabled) {
    return (
      <main className="page">
        <PageHeader
          title="Secret"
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

  const showBack = mode === "boot" || mode === "controls" || mode === "pause" || mode === "over" || mode === "ending";

  return (
    <div className="falcon-page">
      <div className="falcon-bar">
        {showBack && <BackButton />}
        <Button variant="secondary" aria-pressed={muted} onClick={() => gameRef.current?.setMuted(!mutedRef.current)}>
          {muted ? "Unmute" : "Mute"}
        </Button>
      </div>
      <div className="falcon-stage" ref={frameRef}>
        <canvas ref={canvasRef} width={256} height={240} tabIndex={0} aria-label="Red Falcon: Crimson Commandos" />
      </div>
    </div>
  );
}
