import { asset } from "../../services/assets";

const FALLBACK: Record<string, string> = {
  "golden-fishing-rod": "assets/hooks/fish.png",
  "hotline-fishing-hook": "assets/hooks/fish.png",
  "fish-hook": "assets/hooks/fish.png",
  "fishing-potion": "assets/potions/fishing.png",
  "sonar-potion": "assets/potions/sonar.png",
  "crate-potion": "assets/potions/crate.png",
};

export function AnglerIcon({ id, label }: { id: string; label: string }) {
  const src = asset(`assets/angler/${id}.png`);
  const fallback = FALLBACK[id] ? asset(FALLBACK[id]) : null;
  return (
    <span className="angler-icon" title={label}>
      <img
        alt=""
        draggable={false}
        src={src}
        onError={(event) => {
          const image = event.currentTarget;
          if (fallback && image.src !== new URL(fallback, window.location.href).href) {
            image.src = fallback;
            return;
          }
          image.style.display = "none";
          image.parentElement?.classList.add("is-glyph");
        }}
      />
      <span aria-hidden="true">{label.slice(0, 2)}</span>
    </span>
  );
}