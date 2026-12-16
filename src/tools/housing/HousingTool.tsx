import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { BackButton } from "../../ui/BackButton";
import { asset } from "../../services/assets";
import { Toggle } from "../../ui/Toggle";
import { readJson, writeJson } from "../../services/storage";
import { biomes, npcs, npcById } from "./data";
import { pylonForSale, scoreResident, townPulse } from "./score";

type Board = Record<string, string | null>;
type Presets = Record<string, Record<string, string>>;

const emptyBoard = (): Board => Object.fromEntries(npcs.map((npc) => [npc.id, null]));

export function HousingTool() {
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [hideHoused, setHideHoused] = useState(true);
  const [presets, setPresets] = useState<Presets>({});
  const [presetName, setPresetName] = useState("");
  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropBiome, setDropBiome] = useState<string | null>(null);
  const dragCleanup = useRef<(() => void) | null>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const dragPoint = useRef({ x: 0, y: 0 });

  useEffect(() => () => dragCleanup.current?.(), []);

  useEffect(() => {
    void readJson<Presets>("housing-presets.json", {}).then(setPresets);
    void readJson<Board>("housing-board.json", emptyBoard()).then((saved) => {
      const next = emptyBoard();
      for (const npc of npcs) {
        const biome = saved[npc.id];
        next[npc.id] = biome && biomes.some((item) => item.id === biome) ? biome : null;
      }
      setBoard(next);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => void writeJson("housing-board.json", board), 200);
    return () => window.clearTimeout(timer);
  }, [board, ready]);

  const pulse = useMemo(() => townPulse(board), [board]);
  const detail = selected && board[selected] ? scoreResident(selected, board[selected] as string, neighbors(board, selected)) : null;
  const visible = npcs.filter((npc) => {
    if (hideHoused && board[npc.id]) return false;
    const text = `${npc.name} ${npc.spawn}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });

  function moveGhost(x: number, y: number) {
    dragPoint.current = { x, y };
    const ghost = ghostRef.current;
    if (!ghost) return;
    ghost.style.transform = `translate(${x - 28}px, ${y - 36}px)`;
    ghost.style.visibility = "visible";
  }

  useLayoutEffect(() => {
    if (!dragging) return;
    moveGhost(dragPoint.current.x, dragPoint.current.y);
  }, [dragging]);

  function place(npcId: string, biomeId: string | null) {
    setBoard((current) => ({ ...current, [npcId]: biomeId }));
    setSelected(npcId);
  }

  function startDrag(npcId: string, event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    const biomeAt = (x: number, y: number) => {
      for (const element of document.elementsFromPoint(x, y)) {
        const biome = element.closest<HTMLElement>("[data-biome]")?.dataset.biome;
        if (biome) return biome;
      }
      return null;
    };
    const move = (moveEvent: PointerEvent) => {
      if (!moved && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 5) return;
      moved = true;
      moveGhost(moveEvent.clientX, moveEvent.clientY);
      setDragging(npcId);
      const biome = biomeAt(moveEvent.clientX, moveEvent.clientY);
      setDropBiome((current) => (current === biome ? current : biome));
    };
    const finish = (endEvent: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      dragCleanup.current = null;
      if (!moved) return;
      const biome = biomeAt(endEvent.clientX, endEvent.clientY);
      setDragging(null);
      setDropBiome(null);
      if (biome) place(npcId, biome);
      const swallow = (clickEvent: MouseEvent) => {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        window.removeEventListener("click", swallow, true);
      };
      window.addEventListener("click", swallow, true);
      window.setTimeout(() => window.removeEventListener("click", swallow, true), 0);
    };
    dragCleanup.current?.();
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    dragCleanup.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
    };
  }

  function savePreset() {
    const name = presetName.trim();
    if (!name) return;
    const housed = Object.fromEntries(Object.entries(board).filter((entry): entry is [string, string] => Boolean(entry[1])));
    const next = { ...presets, [name]: housed };
    setPresets(next);
    void writeJson("housing-presets.json", next);
  }

  return (
    <main className="page">
      <div className="row">
        <BackButton />
      </div>
      <p className="lede">Shop price starts at 100%. Lower is happier. Drag a portrait into a biome, or select one and click a house.</p>
      {pulse && (
        <p>
          {pulse.housed} housed · {pulse.happyPercent}% happy · {pulse.upsetPercent}% upset · happiest {pulse.happiestName} {pulse.happiestPrice}% · angriest {pulse.angriestName} {pulse.angriestPrice}%
        </p>
      )}
      <div className="split">
        <section>
          <div className="houses">
            {biomes.map((biome) => {
              const residents = npcs.filter((npc) => board[npc.id] === biome.id);
              const housed = Object.fromEntries(residents.map((npc) => [npc.id, biome.id]));
              return (
                <article
                  key={biome.id}
                  className={dropBiome === biome.id ? "house is-drop" : "house"}
                  data-biome={biome.id}
                  aria-label={biome.name}
                  onClick={() => selected && place(selected, biome.id)}
                >
                  <header>
                    <strong style={{ color: biome.color }}>{biome.name}</strong>
                    {pylonForSale(biome.id, housed) && <span>Pylon</span>}
                  </header>
                  <div className="wrap">
                    {residents.map((npc) => {
                      const price = scoreResident(npc.id, biome.id, residents.filter((item) => item.id !== npc.id).map((item) => item.id));
                      return (
                        <div
                          key={npc.id}
                          role="button"
                          tabIndex={0}
                          aria-label={npc.name}
                          className={dragging === npc.id ? "npc can-drag is-dragging" : selected === npc.id ? "npc can-drag selected" : "npc can-drag"}
                          onPointerDown={(event) => startDrag(npc.id, event)}
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelected(npc.id);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              event.stopPropagation();
                              setSelected(npc.id);
                            }
                          }}
                        >
                          <img className="portrait" alt="" draggable={false} src={asset(`assets/housing/${npc.id}.png`)} />
                          <span>
                            {npc.name}
                            <br />
                            {price.percent}% {price.mood}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
          {detail && selected && (
            <div className="panel" style={{ marginTop: "0.8rem" }}>
              <div className="row">
                <strong>{npcById[selected].name}</strong>
                <span>{detail.percent}% {detail.mood}</span>
                <span className="spacer" />
                <button className="ghost" onClick={() => place(selected, null)}>Remove</button>
              </div>
              <p>{npcById[selected].spawn}</p>
              <ul>
                {detail.factors.map((factor) => (
                  <li key={factor.label}>{factor.label} ×{factor.multiplier.toFixed(2)}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
        <aside className="panel">
          <div className="row">
            <input value={query} placeholder="Search NPCs" onChange={(event) => setQuery(event.target.value)} />
            <Toggle checked={hideHoused} onChange={setHideHoused} label="Hide housed" />
          </div>
          <div className="row" style={{ margin: "0.6rem 0" }}>
            <input value={presetName} placeholder="Preset name" onChange={(event) => setPresetName(event.target.value)} />
            <button className="solid" onClick={savePreset}>Save</button>
            <button className="ghost" onClick={() => setBoard(emptyBoard())}>Reset</button>
          </div>
          {Object.keys(presets).length > 0 && (
            <select
              value=""
              onChange={(event) => {
                const preset = presets[event.target.value];
                if (!preset) return;
                const next = emptyBoard();
                for (const [npcId, biomeId] of Object.entries(preset)) {
                  if (next[npcId] !== undefined) next[npcId] = biomeId;
                }
                setBoard(next);
                setPresetName(event.target.value);
              }}
            >
              <option value="">Load a preset</option>
              {Object.keys(presets).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          )}
          <div className="scroll" style={{ marginTop: "0.6rem" }}>
            {visible.map((npc) => (
              <div
                key={npc.id}
                role="button"
                tabIndex={0}
                aria-label={npc.name}
                className={dragging === npc.id ? "npc can-drag is-dragging" : selected === npc.id ? "npc can-drag selected" : "npc can-drag"}
                onPointerDown={(event) => startDrag(npc.id, event)}
                onClick={() => setSelected(npc.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelected(npc.id);
                  }
                }}
              >
                <img className="portrait" alt="" draggable={false} src={asset(`assets/housing/${npc.id}.png`)} />
                <span>
                  <strong>{npc.name}</strong>
                  <br />
                  {npc.spawn}
                </span>
              </div>
            ))}
          </div>
        </aside>
      </div>
      {dragging && (
        <div className="drag-ghost" ref={ghostRef} aria-hidden="true">
          <img alt="" draggable={false} src={asset(`assets/housing/${dragging}.png`)} />
          <strong>{npcById[dragging].name}</strong>
        </div>
      )}
    </main>
  );
}

function neighbors(board: Board, npcId: string): string[] {
  const biome = board[npcId];
  if (!biome) return [];
  return Object.entries(board)
    .filter(([other, placed]) => other !== npcId && placed === biome)
    .map(([other]) => other);
}
