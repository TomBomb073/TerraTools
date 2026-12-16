export type ToolCategory = "Automation" | "Reference" | "Tracker" | "Calculator / Combat" | "Secret";

export interface ToolDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  route: string;
  category: ToolCategory;
}
