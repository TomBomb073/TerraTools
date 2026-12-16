export type ToolCategory = "Automation" | "Reference" | "Tracker" | "Calculator / Combat" | "Secret";

export interface ToolDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  route: string;
  category: ToolCategory;
  /** Hidden until Super secret settings are on. The tool keeps its own category. */
  requiresSecrets?: boolean;
}
