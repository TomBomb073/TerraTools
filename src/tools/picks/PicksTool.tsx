import { ToolCatalog } from "../catalog/ToolCatalog";

const KINDS = [
  ["all", "All"],
  ["pickaxe", "Pickaxes"],
  ["drill", "Drills"],
  ["multi", "Multifunctional"],
] as const;

const POWER = [
  [0, "Any power"],
  [50, "50%+"],
  [100, "100%+"],
  [150, "150%+"],
  [200, "200%+"],
] as const;

export function PicksTool() {
  return (
    <ToolCatalog
      pageId="picks"
      searchPlaceholder="Search pickaxes and drills"
      powerKey="pick"
      speedLabel="Mining speed"
      maxPower={230}
      kinds={KINDS}
      powerStops={POWER}
    />
  );
}
