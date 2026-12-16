import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { asset } from "../../services/assets";
import { Tooltip } from "../../ui/Tooltip";
import {
  ACCESSORY_SLOTS,
  clearAccessory,
  clearBuff,
  contributionLines,
  filtersFor,
  FILTER_LABEL,
  gearById,
  loadoutTotals,
  pickerItems,
  pickerLines,
  placeAccessory,
  presetFlags,
  setBuff,
  slotLabel,
  togglePreset,
  type GearGlyph,
  type GearItem,
  type GearSlot,
} from "./loadout";
import type { DamageClass, DpsInput, Loadout, Weapon } from "./types";

const CLASS_LABEL: Record<DamageClass, string> = { melee: "Melee", ranged: "Ranged", magic: "Magic", summon: "Summon" };

const PICKER_TITLE: Record<GearSlot, string> = {
  head: "Select helmet",
  body: "Select chest",
  legs: "Select legs",
  accessory: "Select accessory",
  buff: "Select buff",
};

interface PickerState {
  slot: GearSlot;
  index: number;
  anchor: HTMLElement;
}

export function LoadoutEditor({
  setup,
  weapon,
  onChange,
  onBonus,
}: {
  setup: DpsInput;
  weapon: Weapon;
  onChange: (partial: Partial<DpsInput>) => void;
  onBonus: (group: "damage" | "crit", key: keyof DpsInput["damage"], raw: string) => void;
}) {
  const [picker, setPicker] = useState<PickerState | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [active, setActive] = useState(0);
  const [frame, setFrame] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const loadout = setup.loadout;

  const currentId = picker ? currentItemId(loadout, picker) : "";
  const items = useMemo(() => {
    if (!picker) return [];
    return pickerItems(picker.slot, query, filter, takenIds(loadout, picker), currentItemId(loadout, picker));
  }, [picker, query, filter, loadout]);
  const flags = presetFlags(loadout, weapon.damageClass);
  const totals = loadoutTotals(loadout, weapon, setup.ammoId);
  const vortexReady = loadout.head === "vortex-helmet" && loadout.body === "vortex-breastplate" && loadout.legs === "vortex-leggings";
  const obsidianCount = [loadout.head === "obsidian-outlaw-hat", loadout.body === "obsidian-longcoat", loadout.legs === "obsidian-pants"].filter(Boolean).length;

  useEffect(() => {
    if (!picker) return;
    searchRef.current?.focus();
  }, [picker]);

  useEffect(() => {
    if (!picker) return;
    const anchor = picker.anchor;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setPicker(null);
    }
    function onPointer(event: MouseEvent) {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target) || anchor.contains(target)) return;
      setPicker(null);
    }
    function onMove(event: Event) {
      if (popoverRef.current?.contains(event.target as Node)) return;
      setFrame((value) => value + 1);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [picker]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>("[data-active='true']")?.scrollIntoView({ block: "nearest" });
  }, [active, items]);

  function open(slot: GearSlot, index: number, anchor: HTMLElement) {
    setQuery("");
    setFilter("all");
    setActive(0);
    setPicker((current) => (current?.anchor === anchor ? null : { slot, index, anchor }));
  }

  function equip(item: GearItem) {
    if (!picker) return;
    if (picker.slot === "head" || picker.slot === "body" || picker.slot === "legs") {
      onChange({ loadout: { ...loadout, [picker.slot]: item.id } });
    } else if (picker.slot === "accessory") {
      onChange({ loadout: placeAccessory(loadout, item.id, picker.index) });
    } else {
      onChange({ loadout: setBuff(loadout, picker.index, item.id) });
    }
    setPicker(null);
  }

  function removeCurrent() {
    if (!picker || !currentId) return;
    if (picker.slot === "head" || picker.slot === "body" || picker.slot === "legs") {
      onChange({ loadout: { ...loadout, [picker.slot]: "" } });
    } else if (picker.slot === "accessory") {
      onChange({ loadout: clearAccessory(loadout, picker.index) });
    } else {
      onChange({ loadout: clearBuff(loadout, picker.index) });
    }
    setPicker(null);
  }

  function setPreset(kind: "none" | "emblem" | "avenger" | "destroyer") {
    onChange({ loadout: togglePreset(loadout, kind, weapon.damageClass) });
  }

  const place = picker ? placePopover(picker.anchor.getBoundingClientRect()) : null;
  void frame;

  return (
    <div className="dps-loadout">
      <div className="dps-preset-line">
        <span className="dps-kicker">Preset</span>
        <div className="dps-chips">
          <Tooltip content="Removes class emblems, Avenger Emblem, and Destroyer Emblem from accessory slots.">
            <button type="button" className={`dps-chip ${flags.none ? "is-on" : ""}`} aria-pressed={flags.none} onClick={() => setPreset("none")}>None</button>
          </Tooltip>
          <Tooltip content={`Equips the ${CLASS_LABEL[weapon.damageClass].toLowerCase()} emblem for +15% ${CLASS_LABEL[weapon.damageClass].toLowerCase()} damage.`}>
            <button type="button" className={`dps-chip ${flags.emblem ? "is-on" : ""}`} aria-pressed={flags.emblem} onClick={() => setPreset("emblem")}>Emblem</button>
          </Tooltip>
          <Tooltip content="Equips Avenger Emblem for +12% damage.">
            <button type="button" className={`dps-chip ${flags.avenger ? "is-on" : ""}`} aria-pressed={flags.avenger} onClick={() => setPreset("avenger")}>Avenger</button>
          </Tooltip>
          <Tooltip content="Equips Destroyer Emblem for +10% damage and +8% crit.">
            <button type="button" className={`dps-chip ${flags.destroyer ? "is-on" : ""}`} aria-pressed={flags.destroyer} onClick={() => setPreset("destroyer")}>Destroyer</button>
          </Tooltip>
        </div>
      </div>

      <section className="dps-group">
        <h4>Armour</h4>
        <div className="dps-slot-row is-armor">
          <GearSlotButton slot="head" itemId={loadout.head} loadout={loadout} weapon={weapon} ammoId={setup.ammoId} onOpen={open} />
          <GearSlotButton slot="body" itemId={loadout.body} loadout={loadout} weapon={weapon} ammoId={setup.ammoId} onOpen={open} />
          <GearSlotButton slot="legs" itemId={loadout.legs} loadout={loadout} weapon={weapon} ammoId={setup.ammoId} onOpen={open} />
        </div>
        {vortexReady && (
          <div className="dps-condition">
            <div>
              <strong>Vortex stealth</strong>
              <span>{loadout.vortexStealth ? "+80% ranged damage · +20% ranged crit" : "Off"}</span>
            </div>
            <div className="dps-chips">
              <button type="button" className={`dps-chip ${loadout.vortexStealth ? "is-on" : ""}`} aria-pressed={loadout.vortexStealth} onClick={() => onChange({ loadout: { ...loadout, vortexStealth: true } })}>On</button>
              <button type="button" className={`dps-chip ${loadout.vortexStealth ? "" : "is-on"}`} aria-pressed={!loadout.vortexStealth} onClick={() => onChange({ loadout: { ...loadout, vortexStealth: false } })}>Off</button>
            </div>
          </div>
        )}
        {obsidianCount > 0 && (
          <p className="dps-set-note">
            {obsidianCount === 3 ? "Obsidian set · +15% whip speed" : `Obsidian set ${obsidianCount}/3`}
          </p>
        )}
      </section>

      <section className="dps-group">
        <h4>Accessories</h4>
        <div className="dps-slot-row is-accessories">
          {Array.from({ length: ACCESSORY_SLOTS }, (_, index) => (
            <GearSlotButton key={index} slot="accessory" index={index} itemId={loadout.accessories[index] ?? ""} loadout={loadout} weapon={weapon} ammoId={setup.ammoId} onOpen={open} />
          ))}
        </div>
      </section>

      <section className="dps-group">
        <h4>Potions</h4>
        <div className="dps-slot-row is-buffs">
          {loadout.buffs.map((id, index) => (
            <GearSlotButton key={`${id}-${index}`} slot="buff" index={index} itemId={id} loadout={loadout} weapon={weapon} ammoId={setup.ammoId} onOpen={open} />
          ))}
          {loadout.buffs.length < GEAR_BUFF_COUNT && (
            <GearSlotButton slot="buff" index={-1} itemId="" loadout={loadout} weapon={weapon} ammoId={setup.ammoId} onOpen={open} />
          )}
        </div>
      </section>

      <p className="dps-totals">
        <span className="dps-kicker">Loadout totals</span>
        <span>
          Damage {signed(totals.damage)}
          <span aria-hidden="true"> · </span>
          Crit {signed(totals.crit)}
          <span aria-hidden="true"> · </span>
          Speed {signed(totals.speed)}
          <span aria-hidden="true"> · </span>
          Armor pen +{totals.pen}
          {totals.extras.map((extra) => (
            <span key={extra}> · {extra}</span>
          ))}
        </span>
      </p>

      <section className="dps-group">
        <h4>Additional bonuses</h4>
        <div className="dps-additional">
          <NumberField label={`${CLASS_LABEL[weapon.damageClass]} damage`} value={setup.damage[weapon.damageClass]} suffix="%" onChange={(raw) => onBonus("damage", weapon.damageClass, raw)} />
          {weapon.role !== "whip" && (
            <NumberField label={`${CLASS_LABEL[weapon.damageClass]} crit`} value={setup.crit[weapon.damageClass]} suffix="%" onChange={(raw) => onBonus("crit", weapon.damageClass, raw)} />
          )}
          {(weapon.timing === "melee" || weapon.timing === "whip") && (
            <NumberField label="Melee speed" value={setup.meleeSpeed} suffix="%" onChange={(raw) => onChange({ meleeSpeed: readNumber(raw, 0, 500, 0) })} />
          )}
          {weapon.timing === "whip" && (
            <NumberField label="Whip speed" value={setup.whipSpeed} suffix="%" onChange={(raw) => onChange({ whipSpeed: readNumber(raw, 0, 500, 0) })} />
          )}
          <NumberField label="Armor pen" value={setup.armorPenetration} onChange={(raw) => onChange({ armorPenetration: readNumber(raw, 0, 1000, 0) })} />
          {setup.damage.generic !== 0 && (
            <NumberField label="All damage" value={setup.damage.generic} suffix="%" onChange={(raw) => onBonus("damage", "generic", raw)} />
          )}
          {setup.crit.generic !== 0 && (
            <NumberField label="All crit" value={setup.crit.generic} suffix="%" onChange={(raw) => onBonus("crit", "generic", raw)} />
          )}
        </div>
      </section>

      {picker && place && createPortal(
        <div
          ref={popoverRef}
          className="dps-picker"
          role="dialog"
          aria-label={PICKER_TITLE[picker.slot]}
          style={{ top: place.top, left: place.left, maxHeight: place.maxHeight }}
        >
          <strong className="dps-picker-title">{PICKER_TITLE[picker.slot]}</strong>
          <input
            ref={searchRef}
            value={query}
            placeholder={picker.slot === "buff" ? "Search buffs..." : picker.slot === "accessory" ? "Search accessories..." : "Search armour..."}
            aria-label={picker.slot === "buff" ? "Search buffs" : picker.slot === "accessory" ? "Search accessories" : "Search armour"}
            aria-activedescendant={items[active] ? `dps-pick-${items[active].id}` : undefined}
            autoComplete="off"
            onChange={(event) => { setQuery(event.target.value); setActive(0); }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((index) => (items.length === 0 ? 0 : Math.min(items.length - 1, index + 1)));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((index) => Math.max(0, index - 1));
              } else if (event.key === "Enter" && items[active]) {
                event.preventDefault();
                equip(items[active]);
              }
            }}
          />
          <div className="dps-picker-filters">
            {filtersFor(picker.slot).map((entry) => (
              <button key={entry} type="button" className={`dps-chip ${filter === entry ? "is-on" : ""}`} aria-pressed={filter === entry} onClick={() => { setFilter(entry); setActive(0); }}>
                {FILTER_LABEL[entry]}
              </button>
            ))}
          </div>
          <ul ref={listRef} className="dps-picker-list" role="listbox" aria-label="Items">
            {items.map((item, index) => (
              <li key={item.id}>
                <button
                  id={`dps-pick-${item.id}`}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  data-active={index === active ? "true" : "false"}
                  className={`dps-picker-item ${index === active ? "is-active" : ""}`}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => equip(item)}
                >
                  <GearIcon item={item} />
                  <span>
                    <strong>{item.name}</strong>
                    <small>{[slotLabel(item.slot), ...pickerLines(item)].join(" · ")}</small>
                  </span>
                </button>
              </li>
            ))}
            {items.length === 0 && <li className="dps-empty">No matching items.</li>}
          </ul>
          <button type="button" className="dps-picker-clear" disabled={!currentId} onClick={removeCurrent}>Remove item</button>
        </div>,
        document.body,
      )}
    </div>
  );
}

const GEAR_BUFF_COUNT = 8;

function GearSlotButton({
  slot,
  index = 0,
  itemId,
  loadout,
  weapon,
  ammoId,
  onOpen,
}: {
  slot: GearSlot;
  index?: number;
  itemId: string;
  loadout: Loadout;
  weapon: Weapon;
  ammoId: string;
  onOpen: (slot: GearSlot, index: number, anchor: HTMLElement) => void;
}) {
  const item = itemId ? gearById(itemId) : undefined;
  const lines = item ? contributionLines(item, loadout, weapon, ammoId) : [];
  const emptyLabel = slot === "buff" && index < 0 ? "Add" : slot === "accessory" ? "Empty" : slotLabel(slot);
  const button = (
    <button
      type="button"
      className="dps-slot-card"
      aria-label={item ? `${item.name} slot` : `Empty ${emptyLabel.toLowerCase()} slot`}
      aria-haspopup="dialog"
      onClick={(event) => onOpen(slot, index, event.currentTarget)}
    >
      <span className={`dps-slot ${item ? "is-filled" : ""}`}>
        {item ? <GearIcon item={item} /> : (
          <>
            <span className="dps-slot-ghost" aria-hidden="true"><GearGlyph glyph={emptyGlyph(slot)} tint="currentColor" /></span>
            <span className="dps-slot-plus" aria-hidden="true">+</span>
          </>
        )}
      </span>
      <strong className="dps-slot-name">{item ? item.name : emptyLabel}</strong>
      {lines.map((line) => (
        <span key={line} className={`dps-slot-stat ${line === "Not this weapon" ? "is-muted" : ""}`}>{line}</span>
      ))}
    </button>
  );
  if (!item) return button;
  const kind = item.set ? "Armor set" : slotLabel(item.slot);
  return (
    <Tooltip content={<span className="dps-tip-lines">{`${item.name}\n${kind}\n\nEffects:\n${item.details.join("\n")}`}</span>}>
      {button}
    </Tooltip>
  );
}

function GearIcon({ item }: { item: GearItem }) {
  const [broken, setBroken] = useState(false);
  if (!item.icon || broken) return <GearGlyph glyph={item.glyph} tint={item.tint} />;
  return (
    <img
      className="dps-gear-icon"
      alt=""
      draggable={false}
      src={asset(`assets/dps/${item.icon}`)}
      onError={() => setBroken(true)}
    />
  );
}

function GearGlyph({ glyph, tint }: { glyph: GearGlyph; tint: string }) {
  const props = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: tint, strokeWidth: 1.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const, "aria-hidden": true };
  if (glyph === "helmet") {
    return <svg {...props}><path d="M4 14a8 8 0 0 1 16 0" /><path d="M4 14h16v2.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V14z" /><path d="M9 18.5V21M15 18.5V21" /></svg>;
  }
  if (glyph === "chest") {
    return <svg {...props}><path d="M8 4l4 2 4-2 4 3v13H4V7l4-3z" /><path d="M12 6v14" /></svg>;
  }
  if (glyph === "legs") {
    return <svg {...props}><path d="M7 3h10v6l-1 12H13l-1-8-1 8H8L7 9V3z" /></svg>;
  }
  if (glyph === "quiver") {
    return <svg {...props}><path d="M8 3h6l2 4v14H8V3z" /><path d="M10 8h5M9 12h2M14 14l4-6" /></svg>;
  }
  if (glyph === "emblem") {
    return <svg {...props}><circle cx="12" cy="12" r="7" /><path d="M12 7.5l1.2 2.6 2.8.3-2.1 1.9.6 2.8L12 13.8 9.5 15.1l.6-2.8-2.1-1.9 2.8-.3L12 7.5z" fill={tint} stroke="none" /></svg>;
  }
  if (glyph === "charm") {
    return <svg {...props}><path d="M12 3l2 4 4 .4-3 2.8.9 4.2L12 12.2 8.1 14.4 9 10.2 6 7.4 10 7l2-4z" /></svg>;
  }
  return <svg {...props}><path d="M9 3h6v4l2 2v2a5 5 0 0 1-10 0V9l2-2V3z" /><path d="M9 3h6" /></svg>;
}

function emptyGlyph(slot: GearSlot): GearGlyph {
  if (slot === "head") return "helmet";
  if (slot === "body") return "chest";
  if (slot === "legs") return "legs";
  if (slot === "accessory") return "emblem";
  return "flask";
}

function currentItemId(loadout: Loadout, picker: PickerState): string {
  if (picker.slot === "head" || picker.slot === "body" || picker.slot === "legs") return loadout[picker.slot];
  if (picker.slot === "accessory") return loadout.accessories[picker.index] ?? "";
  return loadout.buffs[picker.index] ?? "";
}

function takenIds(loadout: Loadout, picker: PickerState): string[] {
  if (picker.slot === "accessory") return loadout.accessories.filter((id, index) => id && index !== picker.index);
  if (picker.slot === "buff") return loadout.buffs.filter((id, index) => id && index !== picker.index);
  return [loadout.head, loadout.body, loadout.legs].filter((id, index) => id && ["head", "body", "legs"][index] !== picker.slot);
}

function placePopover(rect: DOMRect): { top: number; left: number; maxHeight: number } {
  const width = 300;
  const margin = 8;
  const left = Math.min(Math.max(margin, rect.left), window.innerWidth - width - margin);
  const below = window.innerHeight - rect.bottom - margin;
  const above = rect.top - margin;
  const openBelow = below >= 200 || below >= above;
  const maxHeight = Math.max(160, Math.min(360, (openBelow ? below : above) - 6));
  const top = openBelow ? rect.bottom + 6 : Math.max(margin, rect.top - 6 - maxHeight);
  return { top, left, maxHeight };
}

function NumberField({ label, value, onChange, suffix }: { label: string; value: number; onChange: (raw: string) => void; suffix?: string }) {
  return (
    <label className="dps-field">
      {label}
      <span className="dps-number">
        <input type="number" value={Number.isFinite(value) ? value : 0} onChange={(event) => onChange(event.target.value)} />
        {suffix && <em>{suffix}</em>}
      </span>
    </label>
  );
}

function readNumber(raw: string, min: number, max: number, fallback: number): number {
  if (raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function signed(value: number): string {
  if (!value) return "+0%";
  return `${value > 0 ? "+" : ""}${value}%`;
}
