import { ToolCatalog } from "../catalog/ToolCatalog";

const KINDS = [
  ["all", "All"],
  ["hammer", "Hammers"],
  ["hamaxe", "Hamaxes"],
  ["multi", "Multifunctional"],
] as const;

const POWER = [
  [0, "Any power"],
  [67, "67%+"],
  [80, "80%+"],
] as const;

export function HammersTool() {
  return (
    <ToolCatalog
      pageId="hammers"
      searchPlaceholder="Search hammers"
      powerKey="hammer"
      speedLabel="Hammering speed"
      maxPower={100}
      kinds={KINDS}
      powerStops={POWER}
      altarFilter
    />
  );
}
