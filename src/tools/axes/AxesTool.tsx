import { ToolCatalog } from "../catalog/ToolCatalog";

const KINDS = [
  ["all", "All"],
  ["axe", "Axes"],
  ["chainsaw", "Chainsaws"],
  ["hamaxe", "Hamaxes"],
  ["multi", "Multifunctional"],
] as const;

const POWER = [
  [0, "Any power"],
  [70, "70%+"],
  [100, "100%+"],
  [150, "150%+"],
] as const;

export function AxesTool() {
  return (
    <ToolCatalog
      pageId="axes"
      searchPlaceholder="Search axes and chainsaws"
      powerKey="axe"
      speedLabel="Chopping speed"
      maxPower={175}
      kinds={KINDS}
      powerStops={POWER}
    />
  );
}
