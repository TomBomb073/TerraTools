import { useCallback, useEffect, useState } from "react";
import { readJson, writeJson } from "../../services/storage";
import { BackButton } from "../../ui/BackButton";
import { Button } from "../../ui/Button";
import { Input } from "../../ui/Input";
import { Modal } from "../../ui/Modal";
import { PageHeader } from "../../ui/PageHeader";
import { CharacterSheet } from "./CharacterSheet";
import { type Used, addOne, removeOne } from "./progress";
import { UpgradeTracker } from "./UpgradeTracker";

interface Character {
  id: string;
  name: string;
  used: Used;
}

interface Roster {
  selected: string | null;
  characters: Character[];
}

export function ConsumablesTool() {
  const [roster, setRoster] = useState<Roster>({ selected: null, characters: [] });
  const [draft, setDraft] = useState("");
  const [naming, setNaming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [hideUsed, setHideUsed] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void readJson<Roster>("consumables.json", { selected: null, characters: [] }).then((saved) => {
      const characters = Array.isArray(saved.characters) ? saved.characters.filter((item) => item && item.id && item.name) : [];
      const selected = characters.some((item) => item.id === saved.selected) ? saved.selected : characters[0]?.id ?? null;
      setRoster({ selected, characters: characters.map((item) => ({ ...item, used: item.used ?? {} })) });
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => void writeJson("consumables.json", roster), 200);
    return () => window.clearTimeout(timer);
  }, [roster, ready]);

  const character = roster.characters.find((item) => item.id === roster.selected) ?? null;
  const used = character?.used ?? {};

  const changeUsed = useCallback((itemId: string, mode: "add" | "remove") => {
    setRoster((current) => {
      const active = current.characters.find((item) => item.id === current.selected);
      if (!active) return current;
      const next = mode === "add" ? addOne(active.used, itemId) : removeOne(active.used, itemId);
      return {
        ...current,
        characters: current.characters.map((item) => (item.id === active.id ? { ...item, used: next } : item)),
      };
    });
  }, []);
  const addUpgrade = useCallback((itemId: string) => changeUsed(itemId, "add"), [changeUsed]);
  const removeUpgrade = useCallback((itemId: string) => changeUsed(itemId, "remove"), [changeUsed]);

  function openCreate() {
    setDraft("");
    setNaming(true);
  }

  function addCharacter() {
    const name = draft.trim();
    if (!name) return;
    const created = { id: crypto.randomUUID().slice(0, 8), name, used: {} };
    setRoster((current) => ({ selected: created.id, characters: [...current.characters, created] }));
    setDraft("");
    setNaming(false);
  }

  function deleteCharacter() {
    if (!character) return;
    setRoster((current) => {
      const characters = current.characters.filter((item) => item.id !== character.id);
      return { selected: characters[0]?.id ?? null, characters };
    });
    setConfirmingDelete(false);
  }

  return (
    <main className="page consumables">
      <PageHeader
        title="Consumables"
        subtitle="Track permanent character upgrades and progression"
        leading={<BackButton />}
        actions={
          <div className="character-toolbar">
            <label className="character-field">
              Character
              <select
                value={character?.id ?? ""}
                onChange={(event) => setRoster((current) => ({ ...current, selected: event.target.value || null }))}
              >
                {roster.characters.length === 0 && <option value="">No character</option>}
                {roster.characters.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <Button onClick={openCreate}>New Character</Button>
            <Button variant="danger" disabled={!character} onClick={() => setConfirmingDelete(true)}>Delete</Button>
          </div>
        }
      />
      <div className="sheet-layout">
        <CharacterSheet name={character?.name ?? null} used={used} onCreate={openCreate} />
        <UpgradeTracker
          used={used}
          hasCharacter={Boolean(character)}
          hideUsed={hideUsed}
          onHideUsed={setHideUsed}
          onAdd={addUpgrade}
          onRemove={removeUpgrade}
        />
      </div>
      <Modal title="New character" open={naming} onClose={() => setNaming(false)}>
        <p className="dialog-copy">Name the character whose permanent upgrades you want to track.</p>
        <Input
          autoFocus
          value={draft}
          placeholder="Character name"
          aria-label="Character name"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && addCharacter()}
        />
        <div className="row">
          <Button variant="secondary" onClick={() => setNaming(false)}>Cancel</Button>
          <Button disabled={!draft.trim()} onClick={addCharacter}>Create</Button>
        </div>
      </Modal>
      <Modal title="Delete character" open={confirmingDelete} onClose={() => setConfirmingDelete(false)}>
        <p className="dialog-copy">
          Delete <strong>{character?.name}</strong>? This removes their tracked upgrades from TerraTools. The character in Terraria is left as it is.
        </p>
        <div className="row">
          <Button variant="secondary" onClick={() => setConfirmingDelete(false)}>Cancel</Button>
          <Button variant="danger" onClick={deleteCharacter}>Delete {character?.name}</Button>
        </div>
      </Modal>
    </main>
  );
}
