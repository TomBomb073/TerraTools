import { memo } from "react";
import { Link } from "react-router-dom";
import { asset } from "../services/assets";
import type { ToolDefinition } from "../tools/types";
import { FloppyIcon } from "../tools/redFalcon/FloppyIcon";

const ribbonByToolId: Record<string, string> = {
  dps: "Beta",
};

function ToolIcon({ icon }: { icon: string }) {
  if (icon.startsWith("assets/")) return <img src={asset(icon)} alt="" />;
  return icon;
}

function ToolRibbon({ label }: { label: string }) {
  return <span className="tool-ribbon">{label}</span>;
}

export const ToolCard = memo(function ToolCard({ tool }: { tool: ToolDefinition }) {
  const lost = tool.id === "red-falcon";
  const ribbon = ribbonByToolId[tool.id];
  const className = ["tool-card", lost ? "is-lost" : "", ribbon ? "has-ribbon" : ""].filter(Boolean).join(" ");
  return (
    <Link className={className} to={tool.route}>
      <span className="tool-icon" aria-hidden="true">{lost ? <FloppyIcon /> : <ToolIcon icon={tool.icon} />}</span>
      <span className="tool-copy">
        <strong>{tool.name}</strong>
        <span>{tool.description}</span>
      </span>
      <em>{tool.category}</em>
      {ribbon ? <ToolRibbon label={ribbon} /> : null}
    </Link>
  );
});
