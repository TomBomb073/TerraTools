import { memo } from "react";
import { Link } from "react-router-dom";
import type { ToolDefinition } from "../tools/types";
import { FloppyIcon } from "../tools/redFalcon/FloppyIcon";

export const ToolCard = memo(function ToolCard({ tool }: { tool: ToolDefinition }) {
  const lost = tool.id === "red-falcon";
  return (
    <Link className={lost ? "tool-card is-lost" : "tool-card"} to={tool.route}>
      <span className="tool-icon" aria-hidden="true">{lost ? <FloppyIcon /> : tool.icon}</span>
      <span className="tool-copy">
        <strong>{tool.name}</strong>
        <span>{tool.description}</span>
      </span>
      <em>{tool.category}</em>
    </Link>
  );
});
