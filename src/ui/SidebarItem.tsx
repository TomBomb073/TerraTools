import type { ReactNode } from "react";

export function SidebarItem({
  icon,
  label,
  selected,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className={selected ? "nav-item is-selected" : "nav-item"} onClick={onClick} aria-current={selected ? "page" : undefined}>
      <span className="nav-icon">{icon}</span>
      {label}
    </button>
  );
}
