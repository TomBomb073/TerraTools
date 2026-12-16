import { useEffect, useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { asset } from "../services/assets";
import { useSecrets } from "../services/secrets";
import { categories as filterCategories, isToolVisible, tools } from "../tools/registry";
import { IconBolt, IconBook, IconHome, IconNote, IconSecret, IconSettings, IconSword, IconTools, IconTracker } from "../ui/icons";
import { SearchInput } from "../ui/SearchInput";
import { SidebarItem } from "../ui/SidebarItem";

export interface HubState {
  query: string;
  setQuery: (value: string) => void;
  category: string;
  setCategory: (value: string) => void;
}

const categoryIcon: Record<string, typeof IconBolt> = {
  Automation: IconBolt,
  Reference: IconBook,
  Tracker: IconTracker,
  "Calculator / Combat": IconSword,
  Secret: IconSecret,
};

export function Shell() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const secrets = useSecrets();
  const onHome = pathname === "/";
  const onSettings = pathname === "/settings";
  const onFeedback = pathname === "/feedback";
  const tool = tools.find((item) => item.route === pathname);
  const secretTool = Boolean(tool && !isToolVisible(tool, secrets.enabled));
  const title = onHome ? "Home" : onSettings ? "Settings" : onFeedback ? "Feedback" : secretTool ? "TerraTools" : tool?.name ?? "TerraTools";
  const subtitle = onHome ? "Your Terraria tool hub" : onSettings ? "Appearance and display" : onFeedback || secretTool ? "" : tool?.category ?? "";
  const hub = useMemo<HubState>(() => ({ query, setQuery, category, setCategory }), [query, category]);
  const sections = filterCategories.filter((item) => item !== "All" && tools.some((entry) => entry.category === item && isToolVisible(entry, secrets.enabled)));

  useEffect(() => {
    if (category === "All") return;
    const any = tools.some((entry) => entry.category === category && isToolVisible(entry, secrets.enabled));
    if (!any) setCategory("All");
  }, [secrets.enabled, category]);

  function openCategory(next: string) {
    setCategory(next);
    navigate("/");
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-logo" alt="" src={asset("assets/logo.png")} />
          <span>
            <strong>TerraTools</strong>
            <small>Terraria tool hub</small>
          </span>
        </div>
        <SidebarItem icon={<IconHome />} label="Home" selected={onHome && category === "All"} onClick={() => openCategory("All")} />
        <div className="nav-label">Tools</div>
        {sections.map((item) => {
          const Icon = categoryIcon[item] ?? IconTools;
          return (
            <SidebarItem
              key={item}
              icon={<Icon />}
              label={item}
              selected={onHome && category === item}
              onClick={() => openCategory(item)}
            />
          );
        })}
        <div className="sidebar-foot">
          {secrets.enabled && (
            <SidebarItem icon={<IconNote />} label="Feedback" selected={onFeedback} onClick={() => navigate("/feedback")} />
          )}
          <SidebarItem icon={<IconSettings />} label="Settings" selected={onSettings} onClick={() => navigate("/settings")} />
        </div>
      </aside>
      <div className="workspace">
        <header className="workspace-bar">
          <div>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <span className="spacer" />
          {onHome && <SearchInput value={query} onChange={setQuery} placeholder="Search tools" />}
        </header>
        <div className="workspace-body">
          <Outlet context={hub} />
        </div>
      </div>
    </div>
  );
}
