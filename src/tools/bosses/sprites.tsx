import { useState } from "react";
import { asset } from "../../services/assets";

export function BossSprite({ id, large = false }: { id: string; large?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (broken) return <span className={`boss-sprite is-missing${large ? " is-large" : ""}`} aria-hidden="true" />;
  return (
    <img
      className={`boss-sprite${large ? " is-large" : ""}`}
      alt=""
      draggable={false}
      src={asset(`assets/bosses/${id}.png`)}
      onError={() => setBroken(true)}
    />
  );
}

export function ItemSprite({ folder, id }: { folder: "summons" | "drops"; id: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return <span className="boss-item is-missing" aria-hidden="true" />;
  return <img className="boss-item" alt="" draggable={false} src={asset(`assets/bosses/${folder}/${id}.png`)} onError={() => setBroken(true)} />;
}
