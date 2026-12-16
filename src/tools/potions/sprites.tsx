import { asset } from "../../services/assets";

export function ItemSprite({ id }: { id: string }) {
  return <img alt="" draggable={false} src={asset(`assets/potions/${id}.png`)} />;
}
