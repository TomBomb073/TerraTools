import { useEffect, useMemo, useRef, useState } from "react";
import { readJson, writeJson } from "../../services/storage";
import { BackButton } from "../../ui/BackButton";
import { Toggle } from "../../ui/Toggle";
import { Tooltip } from "../../ui/Tooltip";
import { calculateDps } from "./calculate";
import { AMMO, DPS_CATALOG, ENEMIES, defaultAmmoId, modifierSummary, modifiersFor, recommendedModifier, searchWeapons, weaponById } from "./data";
import { DEFAULT_INPUT, DIFFICULTIES, EMPTY_BONUSES, type BonusPercents, type DamageClass, type DpsInput, type DpsResult, type Modifier, type Weapon, type WeaponBreakdown } from "./types";

const SAVE = "dps-setup.json";

interface SaveFile {
  version: 1;
  input: DpsInput;
  /** Legacy saves still carry mode; it is ignored. */
  mode?: "simple" | "advanced";
}

const CLASS_LABEL: Record<DamageClass, string> = { melee: "Melee", ranged: "Ranged", magic: "Magic", summon: "Summon" };

const DIFFICULTY_TIP = "Difficulty changes this target's health and the banner multiplier. Classic and Journey banners are ×1.5. Expert, Master, and Legendary banners are ×2. Defense still removes half the enemy's defense on every difficulty.";

export function DpsTool() {
  const [setup, setSetup] = useState<DpsInput>(freshInput());
  const [query, setQuery] = useState("");
  const [picking, setPicking] = useState(false);
  const [ready, setReady] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    void readJson<SaveFile>(SAVE, { version: 1, input: freshInput() }).then((saved) => {
      setSetup(sanitize(saved.input));
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => void writeJson(SAVE, { version: 1, input: setup }), 200);
    return () => window.clearTimeout(timer);
  }, [setup, ready]);

  useEffect(() => {
    if (picking) searchRef.current?.focus();
  }, [picking]);

  useEffect(() => {
    if (!picking) return;
    function onPointer(event: MouseEvent) {
      if (!pickerRef.current?.contains(event.target as Node)) setPicking(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [picking]);

  const weapon = weaponById(setup.weaponId) ?? DPS_CATALOG.weapons[0];
  const result = useMemo(() => calculateDps(DPS_CATALOG, setup), [setup]);
  const matches = useMemo(() => searchWeapons(query), [query]);
  const modifiers = modifiersFor(weapon);
  const currentModifier = modifiers.find((entry) => entry.name === result.primary.modifierName) ?? modifiers[0];
  const ammo = AMMO.filter((entry) => entry.kind === weapon.ammo);
  const varied = weapon.parts.some((part) => part.ideal !== part.typical);
  const recommended = recommendedModifier(weapon);
  const recommendedName = modifiers.find((entry) => entry.id === recommended)?.name ?? "No modifier";
  const labels = bonusLabels(weapon);
  const loadout = matchingLoadout(setup, weapon.damageClass);
  const hero = result.phases[0];
  const enemy = ENEMIES.find((entry) => entry.id === setup.targetId);
  const totalHealth = result.phases.reduce((sum, phase) => sum + phase.health, 0);
  const averageHit = perAttack(result.primary);

  function selectWeapon(id: string) {
    const next = weaponById(id);
    if (!next) return;
    setSetup((current) => ({
      ...current,
      weaponId: id,
      modifierId: modifiersFor(next).some((entry) => entry.id === current.modifierId) ? current.modifierId : "none",
      ammoId: next.ammo === "none" ? "" : AMMO.some((entry) => entry.id === current.ammoId && entry.kind === next.ammo) ? current.ammoId : defaultAmmoId(next),
      pairedId: "",
    }));
    setQuery("");
    setPicking(false);
  }

  function patch(partial: Partial<DpsInput>) {
    setSetup((current) => ({ ...current, ...partial }));
  }

  function patchBonus(group: "damage" | "crit", key: keyof BonusPercents, raw: string) {
    const value = readNumber(raw, -100, 2000, 0);
    setSetup((current) => ({ ...current, [group]: { ...current[group], [key]: value } }));
  }

  function applyLoadout(kind: "clear" | "emblem" | "avenger" | "destroyer") {
    const damage = { ...EMPTY_BONUSES };
    const crit = { ...EMPTY_BONUSES };
    if (kind === "emblem") damage[weapon.damageClass] = 15;
    if (kind === "avenger") damage.generic = 12;
    if (kind === "destroyer") {
      damage.generic = 10;
      crit.generic = 8;
    }
    patch({ damage, crit });
  }

  const rows = damageFlow(weapon, currentModifier, setup, result, hero?.dps ?? 0);

  const phaseTip = result.phases.map((phase) => `${phase.name}: ${trimNum(phase.health, 0)} HP, ${trimNum(phase.defense, 0)} defense`).join("\n");

  return (
    <main className="page dps">
      <header className="dps-head">
        <BackButton />
        <div className="dps-head-copy">
          <h2>DPS Calculator</h2>
          <p>A weapon, a target, and the damage between them.</p>
        </div>
      </header>
      <div className="dps-stage">
        <div className="dps-top">
          <section className="dps-face dps-weapon" ref={pickerRef}>
            <div className="dps-face-top">
              <span className="dps-kicker">Weapon</span>
              {picking ? (
                <button type="button" className="dps-text-btn" onClick={() => setPicking(false)}>Cancel</button>
              ) : (
                <button type="button" className="dps-text-btn" onClick={() => { setQuery(""); setPicking(true); }}>Change</button>
              )}
            </div>
            {picking ? (
              <div className="dps-search">
                <input
                  ref={searchRef}
                  id="dps-search"
                  value={query}
                  placeholder="Search weapons..."
                  aria-label="Search weapons"
                  autoComplete="off"
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setPicking(false);
                    if (event.key === "Enter" && matches[0]) {
                      event.preventDefault();
                      selectWeapon(matches[0].id);
                    }
                  }}
                />
                {query.trim() && (
                  <ul className="dps-menu">
                    {matches.map((entry) => (
                      <li key={entry.id}>
                        <button type="button" className="dps-result" onClick={() => selectWeapon(entry.id)}>
                          <Mark weapon={entry} />
                          <span className="dps-result-copy">
                            <strong>{entry.name}</strong>
                            <small>{CLASS_LABEL[entry.damageClass]}</small>
                          </span>
                          <span>{entry.damage} dmg</span>
                          <span>{entry.useTime} use</span>
                          <span>{entry.crit}% crit</span>
                        </button>
                      </li>
                    ))}
                    {matches.length === 0 && <li className="dps-empty">That weapon is not in the calculator yet.</li>}
                  </ul>
                )}
              </div>
            ) : (
              <div className="dps-identity">
                <Mark weapon={weapon} />
                <div>
                  <h3>{weapon.name}</h3>
                  <p>{CLASS_LABEL[weapon.damageClass]} · {result.primary.modifierName}</p>
                  <p className="dps-identity-stats">
                    {trimNum(result.primary.tooltipDamage)} dmg
                    <span aria-hidden="true"> · </span>
                    {trimNum(result.primary.critChance * 100)}% crit
                    <span aria-hidden="true"> · </span>
                    {weapon.useTime} use
                  </p>
                </div>
              </div>
            )}
          </section>

          <section className="dps-face dps-hero" aria-live="polite">
            <span className="dps-kicker">Expected DPS</span>
            <strong className="dps-dps">{trimNum(hero?.dps ?? 0)}</strong>
            <dl className="dps-metrics">
              <Support label="Average hit" value={trimNum(averageHit)} />
              <Support label="Attack rate" value={rateText(result.primary.attacksPerSecond)} />
              <Support label="Crit" value={`${trimNum(result.primary.critChance * 100)}%`} />
              <Support label="TTK" value={seconds(result.ttkSeconds)} />
            </dl>
            <p className="dps-strip">
              Direct {trimNum(result.combinedDps)}
              <span aria-hidden="true"> · </span>
              DoT {trimNum(result.dotDps)}
              <span aria-hidden="true"> · </span>
              Pen {trimNum(result.armorPenetration, 0)}
              <span aria-hidden="true"> · </span>
              Defense {trimNum(result.effectiveDefense, 0)}
              <span aria-hidden="true"> · </span>
              Lost {trimNum(result.defenseRemoved, 0)}
              <span aria-hidden="true"> · </span>
              {trimNum(result.primary.useTicks, 0)} ticks
              {result.phases.length > 1 && <> · opening phase</>}
            </p>
            {result.primary.manaLimited && (
              <p className="dps-strip">Burst {trimNum(result.primary.burstDps)} · sustained {trimNum(result.primary.sustainedDps)}</p>
            )}
          </section>

          <section className="dps-face dps-target">
            <div className="dps-face-top">
              <span className="dps-kicker">Target</span>
              <span className="dps-inline-actions">
                {result.targetNote && (
                  <Tooltip content={result.targetNote}>
                    <button type="button" className="dps-info" aria-label="Target notes">i</button>
                  </Tooltip>
                )}
                <Tooltip content={DIFFICULTY_TIP}>
                  <button type="button" className="dps-info" aria-label="How difficulty changes the target">i</button>
                </Tooltip>
              </span>
            </div>
            <div className="dps-target-picks">
              <label>
                <span className="sr-only">Target</span>
                <select value={setup.targetId} onChange={(event) => patch({ targetId: event.target.value })}>
                  {ENEMIES.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
                  <option value="custom">Custom target</option>
                </select>
              </label>
              <label>
                <span className="sr-only">Difficulty</span>
                <select value={setup.difficulty} onChange={(event) => patch({ difficulty: event.target.value as DpsInput["difficulty"] })}>
                  {DIFFICULTIES.map((difficulty) => (
                    <option key={difficulty} value={difficulty}>{difficulty[0].toUpperCase() + difficulty.slice(1)}</option>
                  ))}
                </select>
              </label>
            </div>
            {setup.targetId === "custom" ? (
              <div className="dps-inline-stats">
                <NumberField label="HP" value={setup.customHealth} onChange={(raw) => patch({ customHealth: readNumber(raw, 1, 9_999_999, 1000) })} />
                <NumberField label="Def" value={setup.customDefense} onChange={(raw) => patch({ customDefense: readNumber(raw, -100, 1000, 0) })} />
              </div>
            ) : (
              <div className="dps-inline-stats">
                <span><em>HP</em><strong>{trimNum(totalHealth, 0)}</strong></span>
                <span><em>Def</em><strong>{trimNum(hero?.defense ?? 0, 0)}</strong></span>
                {result.phases.length > 1 && (
                  <Tooltip content={<span className="dps-tip-lines">{phaseTip}</span>}>
                    <button type="button" className="dps-text-btn">{result.phases.length} phases</button>
                  </Tooltip>
                )}
              </div>
            )}
            <div className="dps-toggles">
              <Tooltip content="Banners raise damage against normal enemies. Bosses never take banner damage.">
                <span><Toggle label={enemy?.boss && setup.banner ? "Banner ignored" : "Banner"} checked={setup.banner} onChange={(banner) => patch({ banner })} /></span>
              </Tooltip>
              <Tooltip content="Terraria rolls each hit from 85% to 115%. The DPS number uses the average of those rolls. Ranges show in the breakdown.">
                <span><Toggle label="Variance" checked={setup.variance} onChange={(variance) => patch({ variance })} /></span>
              </Tooltip>
            </div>
          </section>
        </div>

        <div className="dps-lower">
          <section className="dps-panel dps-build">
            <div className="dps-panel-top">
              <h3>Build</h3>
              {currentModifier.id !== recommended && (
                <Tooltip content={modifierSummary(modifiers.find((entry) => entry.id === recommended) ?? currentModifier)}>
                  <button type="button" className="dps-text-btn" onClick={() => patch({ modifierId: recommended })}>{recommendedName} · Apply</button>
                </Tooltip>
              )}
            </div>
            <div className="dps-build-line">
              <Tooltip content={modifierSummary(currentModifier)}>
                <label className="dps-field">
                  Modifier
                  <select value={setup.modifierId} onChange={(event) => patch({ modifierId: event.target.value })}>
                    {modifiers.map((modifier) => <option key={modifier.id} value={modifier.id}>{modifier.name}</option>)}
                  </select>
                </label>
              </Tooltip>
              {ammo.length > 0 && (
                <label className="dps-field">
                  Ammo
                  <select value={setup.ammoId} onChange={(event) => patch({ ammoId: event.target.value })}>
                    {ammo.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
                  </select>
                </label>
              )}
            </div>
            <div className={`dps-bonuses ${labels.speed ? "" : "is-pair"}`}>
              <NumberField label="Damage" value={setup.damage[weapon.damageClass]} onChange={(raw) => patchBonus("damage", weapon.damageClass, raw)} suffix="%" />
              {labels.crit && (
                <NumberField label="Crit" value={setup.crit[weapon.damageClass]} onChange={(raw) => patchBonus("crit", weapon.damageClass, raw)} suffix="%" />
              )}
              {labels.speed && (
                <NumberField label="Speed" value={setup.meleeSpeed} onChange={(raw) => patch({ meleeSpeed: readNumber(raw, 0, 500, 0) })} suffix="%" />
              )}
            </div>
            <div className="dps-chips">
              <Tooltip content="Clears damage and crit bonuses.">
                <button type="button" className={`dps-chip ${loadout === "none" ? "is-on" : ""}`} aria-pressed={loadout === "none"} onClick={() => applyLoadout("clear")}>None</button>
              </Tooltip>
              <Tooltip content={`+15% ${CLASS_LABEL[weapon.damageClass].toLowerCase()} damage.`}>
                <button type="button" className={`dps-chip ${loadout === "emblem" ? "is-on" : ""}`} aria-pressed={loadout === "emblem"} onClick={() => applyLoadout("emblem")}>Emblem</button>
              </Tooltip>
              <Tooltip content="+12% damage.">
                <button type="button" className={`dps-chip ${loadout === "avenger" ? "is-on" : ""}`} aria-pressed={loadout === "avenger"} onClick={() => applyLoadout("avenger")}>Avenger</button>
              </Tooltip>
              <Tooltip content="+10% damage and +8% crit.">
                <button type="button" className={`dps-chip ${loadout === "destroyer" ? "is-on" : ""}`} aria-pressed={loadout === "destroyer"} onClick={() => applyLoadout("destroyer")}>Destroyer</button>
              </Tooltip>
            </div>

            {varied && (
              <div className="dps-field">
                <span>Projectiles</span>
                <div className="dps-chips">
                  {(["typical", "ideal", "manual"] as const).map((hitMode) => (
                    <button key={hitMode} type="button" className={`dps-chip ${setup.hitMode === hitMode ? "is-on" : ""}`} onClick={() => patch({ hitMode, manualHits: setup.manualHits || weapon.parts[0]?.typical || 1 })}>
                      {hitMode === "typical" ? "Typical" : hitMode === "ideal" ? "Ideal" : "Manual"}
                    </button>
                  ))}
                </div>
                {setup.hitMode === "manual" && (
                  <NumberField label="Hits per attack" value={setup.manualHits} onChange={(raw) => patch({ manualHits: readNumber(raw, 0, 20, 1) })} />
                )}
              </div>
            )}

            {(weapon.role === "minion" || weapon.role === "sentry" || weapon.role === "whip") && (
              <div className="dps-bonuses is-pair">
                <NumberField label="Minions" value={setup.minions} onChange={(raw) => patch({ minions: readNumber(raw, 1, 20, 1) })} />
                <label className="dps-field">
                  {weapon.role === "whip" ? "Tagged minion" : "Whip tag"}
                  <select value={setup.pairedId} onChange={(event) => patch({ pairedId: event.target.value })}>
                    <option value="">None</option>
                    {DPS_CATALOG.weapons.filter((entry) => (weapon.role === "whip" ? entry.role === "minion" : entry.role === "whip")).map((entry) => (
                      <option key={entry.id} value={entry.id}>{entry.name}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {weapon.damageClass === "magic" && (
              <div className="dps-magic">
                <Toggle label="Infinite mana" checked={setup.manaMode === "infinite"} onChange={(checked) => patch({ manaMode: checked ? "infinite" : "real" })} />
                {setup.manaMode === "real" && (
                  <div className="dps-bonuses is-pair">
                    <NumberField label="Max mana" value={setup.maxMana} onChange={(raw) => patch({ maxMana: readNumber(raw, 0, 2000, 200) })} />
                    <label className="dps-check">
                      <input type="checkbox" checked={setup.usePotions} onChange={(event) => patch({ usePotions: event.target.checked, manaSickness: event.target.checked ? setup.manaSickness || 25 : 0 })} />
                      Mana potions
                    </label>
                  </div>
                )}
              </div>
            )}

            <details className="dps-fold">
              <summary>More bonuses</summary>
              <div className="dps-fold-body">
                <div className="dps-extra">
                  <NumberField label="Generic damage %" value={setup.damage.generic} onChange={(raw) => patchBonus("damage", "generic", raw)} />
                  <NumberField label="Generic crit %" value={setup.crit.generic} onChange={(raw) => patchBonus("crit", "generic", raw)} />
                  <NumberField label="Whip speed %" value={setup.whipSpeed} onChange={(raw) => patch({ whipSpeed: readNumber(raw, 0, 500, 0) })} />
                  <NumberField label="Armor penetration" value={setup.armorPenetration} onChange={(raw) => patch({ armorPenetration: readNumber(raw, 0, 1000, 0) })} />
                </div>
                <div className="dps-checks">
                  <Check label="Magic Quiver" checked={setup.quiver} onChange={(quiver) => patch({ quiver })} />
                  <Check label="Molten Quiver" checked={setup.moltenQuiver} onChange={(moltenQuiver) => patch({ moltenQuiver })} />
                  <Check label="Archery" checked={setup.archery} onChange={(archery) => patch({ archery })} />
                  <Check label="Shroomite helmet" checked={setup.shroomiteHead} onChange={(shroomiteHead) => patch({ shroomiteHead })} />
                  <Check label="Vortex stealth" checked={setup.vortexStealth} onChange={(vortexStealth) => patch({ vortexStealth })} />
                  <Check label="Obsidian armor" checked={setup.obsidianArmor} onChange={(obsidianArmor) => patch({ obsidianArmor })} />
                  <Check label="Well Fed" checked={setup.wellFed} onChange={(wellFed) => patch({ wellFed })} />
                  <Check label="Wrath" checked={setup.wrath} onChange={(wrath) => patch({ wrath })} />
                  <Check label="Rage" checked={setup.rage} onChange={(rage) => patch({ rage })} />
                  <Check label="Magic Power" checked={setup.magicPower} onChange={(magicPower) => patch({ magicPower })} />
                  <Check label="Summoning potion" checked={setup.summoningPotion} onChange={(summoningPotion) => patch({ summoningPotion })} />
                  <Check label="Bewitched" checked={setup.bewitched} onChange={(bewitched) => patch({ bewitched })} />
                  <Check label="Striking Moment" checked={setup.strikingMoment} onChange={(strikingMoment) => patch({ strikingMoment })} />
                </div>
                {weapon.damageClass === "magic" && setup.manaMode === "real" && (
                  <div className="dps-extra">
                    <NumberField label="Mana cost reduction %" value={setup.manaCostReduction} onChange={(raw) => patch({ manaCostReduction: readNumber(raw, 0, 100, 0) })} />
                    <NumberField label="Regen bonus" value={setup.manaRegenBonus} onChange={(raw) => patch({ manaRegenBonus: readNumber(raw, 0, 200, 0) })} />
                    <NumberField label="Mana Sickness %" value={setup.manaSickness} onChange={(raw) => patch({ manaSickness: readNumber(raw, 0, 100, 0) })} />
                  </div>
                )}
              </div>
            </details>
          </section>

          <section className="dps-panel dps-break">
            <div className="dps-panel-top">
              <h3>Damage breakdown</h3>
              <Tooltip content={<span className="dps-tip-lines">{[...result.primary.steps, ...(result.paired?.steps ?? []), ...result.primary.notes, ...(result.paired?.notes ?? [])].join("\n")}</span>}>
                <button type="button" className="dps-info" aria-label="Calculation details">i</button>
              </Tooltip>
            </div>
            <dl className="dps-flow">
              {rows.map((row) => (
                <div key={row.label} className={row.accent ? "is-result" : undefined}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </main>
  );
}

function Support({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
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

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="dps-check">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

function Mark({ weapon }: { weapon: Weapon }) {
  return <span className={`dps-mark dps-${weapon.damageClass}`} aria-hidden="true">{CLASS_LABEL[weapon.damageClass].slice(0, 2)}</span>;
}

interface FlowRow {
  label: string;
  value: string;
  accent?: boolean;
}

function damageFlow(weapon: Weapon, modifier: Modifier, setup: DpsInput, result: DpsResult, heroDps: number): FlowRow[] {
  const primary = result.primary;
  const rows: FlowRow[] = [
    { label: "Base damage", value: trimNum(weapon.damage, 0) },
    { label: "Weapon modifier", value: signedPercent(modifier.damage) },
    { label: "Modified damage", value: trimNum(primary.prefixedDamage, 0) },
    { label: "Damage bonuses", value: formatDamageBonuses(setup, weapon) },
  ];
  if (primary.tooltipDamage !== primary.prefixedDamage) {
    rows.push({ label: "After bonuses", value: trimNum(primary.tooltipDamage, 0) });
  }
  if (result.bannerApplied) rows.push({ label: "Banner", value: factorText(result.bannerFactor) });

  for (const part of primary.parts) {
    const prefix = primary.parts.length > 1 ? `${part.name} · ` : "";
    if (part.base !== primary.tooltipDamage) {
      const bridge = weapon.ammo !== "none" ? "With ammunition" : "Scaled hit";
      rows.push({ label: `${prefix}${bridge}`, value: trimNum(part.base, 0) });
    }
    const defended = Math.round(part.nominalBefore) !== Math.round(part.nonCrit);
    if (defended) {
      rows.push({ label: `${prefix}Before defense`, value: trimNum(part.nominalBefore, 0) });
      rows.push({ label: `${prefix}Defense reduction`, value: `-${trimNum(part.nominalBefore - part.nonCrit, 0)}` });
      rows.push({ label: `${prefix}After defense`, value: trimNum(part.nonCrit, 0) });
    } else {
      rows.push({ label: `${prefix}Normal hit`, value: trimNum(part.nonCrit, 0) });
    }
    if (primary.critChance > 0) rows.push({ label: `${prefix}Critical hit`, value: trimNum(part.critHit, 0) });
    if (setup.variance) {
      rows.push({ label: `${prefix}Normal range`, value: rangeText(part.nonCritMin, part.nonCritMax) });
      if (primary.critChance > 0) rows.push({ label: `${prefix}Crit range`, value: rangeText(part.critMin, part.critMax) });
    }
  }

  if (primary.critChance > 0) rows.push({ label: "Crit chance", value: `${trimNum(primary.critChance * 100)}%` });
  if (primary.parts.length > 1) {
    for (const part of primary.parts) rows.push({ label: `${part.name} expected`, value: trimNum(part.expected) });
  }
  rows.push({ label: "Expected hit", value: trimNum(perAttack(primary)) });
  rows.push({ label: "Attack rate", value: rateText(primary.attacksPerSecond) });
  if (result.paired) rows.push({ label: result.paired.name, value: trimNum(result.paired.dps) });
  rows.push({
    label: result.paired ? `Final DPS · ${result.paired.name}` : "Final DPS",
    value: trimNum(heroDps),
    accent: true,
  });
  return rows;
}

function formatDamageBonuses(setup: DpsInput, weapon: Weapon): string {
  const parts: string[] = [];
  const push = (points: number, label: string) => {
    if (points) parts.push(`${points > 0 ? "+" : ""}${trimNum(points, 0)}% ${label}`);
  };
  push(setup.damage.generic, "damage");
  push(setup.damage[weapon.damageClass], `${CLASS_LABEL[weapon.damageClass].toLowerCase()} damage`);
  for (const key of ["melee", "ranged", "magic", "summon"] as const) {
    if (key !== weapon.damageClass) push(setup.damage[key], `${key} damage`);
  }
  return parts.length ? parts.join(", ") : "+0%";
}

function bonusLabels(weapon: Weapon): { damage: string; crit: string | null; speed: string | null } {
  const name = CLASS_LABEL[weapon.damageClass];
  return {
    damage: `${name} damage`,
    crit: weapon.role === "whip" ? null : `${name} crit`,
    speed: weapon.timing === "melee" || weapon.timing === "whip" ? "Melee speed" : null,
  };
}

function matchingLoadout(setup: DpsInput, damageClass: DamageClass): "none" | "emblem" | "avenger" | "destroyer" | null {
  const keys = ["generic", "melee", "ranged", "magic", "summon"] as const;
  const same = (left: BonusPercents, right: BonusPercents) => keys.every((key) => left[key] === right[key]);
  if (same(setup.damage, EMPTY_BONUSES) && same(setup.crit, EMPTY_BONUSES)) return "none";
  if (same(setup.damage, { ...EMPTY_BONUSES, [damageClass]: 15 }) && same(setup.crit, EMPTY_BONUSES)) return "emblem";
  if (same(setup.damage, { ...EMPTY_BONUSES, generic: 12 }) && same(setup.crit, EMPTY_BONUSES)) return "avenger";
  if (same(setup.damage, { ...EMPTY_BONUSES, generic: 10 }) && same(setup.crit, { ...EMPTY_BONUSES, generic: 8 })) return "destroyer";
  return null;
}

function perAttack(breakdown: WeaponBreakdown): number {
  if (breakdown.attacksPerSecond <= 0) return breakdown.parts[0]?.expected ?? 0;
  return breakdown.parts.reduce((sum, part) => sum + (part.expected * part.perSecond) / breakdown.attacksPerSecond, 0);
}

function freshInput(): DpsInput {
  return { ...DEFAULT_INPUT, damage: { ...EMPTY_BONUSES }, crit: { ...EMPTY_BONUSES } };
}

function sanitize(saved: Partial<DpsInput> | undefined): DpsInput {
  const base = freshInput();
  if (!saved) return base;
  const weapon = weaponById(saved.weaponId ?? "") ?? weaponById("nights-edge");
  if (!weapon) return base;
  const modifierId = modifiersFor(weapon).some((entry) => entry.id === saved.modifierId) ? saved.modifierId ?? "none" : "none";
  const ammoId = weapon.ammo === "none"
    ? ""
    : AMMO.some((entry) => entry.id === saved.ammoId && entry.kind === weapon.ammo) ? saved.ammoId ?? "" : defaultAmmoId(weapon);
  const targetId = saved.targetId === "custom" || ENEMIES.some((enemy) => enemy.id === saved.targetId) ? saved.targetId ?? "blue-slime" : "blue-slime";
  const difficulty = DIFFICULTIES.includes(saved.difficulty as DpsInput["difficulty"]) ? saved.difficulty ?? "classic" : "classic";
  return {
    ...base,
    ...saved,
    weaponId: weapon.id,
    modifierId,
    ammoId,
    pairedId: typeof saved.pairedId === "string" ? saved.pairedId : "",
    targetId,
    difficulty,
    damage: { ...EMPTY_BONUSES, ...saved.damage },
    crit: { ...EMPTY_BONUSES, ...saved.crit },
    hitMode: saved.hitMode === "ideal" || saved.hitMode === "manual" ? saved.hitMode : "typical",
    manaMode: saved.manaMode === "real" ? "real" : "infinite",
  };
}

function readNumber(raw: string, min: number, max: number, fallback: number): number {
  if (raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function trimNum(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("en-US", { maximumFractionDigits: digits });
}

function rateText(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return `${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/s`;
}

function seconds(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (value < 60) return `${trimNum(value)} sec`;
  const minutes = Math.floor(value / 60);
  return `${minutes}m ${trimNum(value - minutes * 60, 0)}s`;
}

function rangeText(min: number, max: number): string {
  if (min === max) return trimNum(min, 0);
  return `${trimNum(min, 0)}–${trimNum(max, 0)}`;
}

function signedPercent(factor: number): string {
  const points = Math.round((factor - 1) * 100);
  if (points === 0) return "+0%";
  return `${points > 0 ? "+" : ""}${points}%`;
}

function factorText(value: number): string {
  return `×${trimNum(value, 2)}`;
}
