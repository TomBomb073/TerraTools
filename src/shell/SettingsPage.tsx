import { useNavigate } from "react-router-dom";
import { useSecrets } from "../services/secrets";
import { useSettings } from "../services/settings";
import { Button } from "../ui/Button";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Toggle } from "../ui/Toggle";
import { UpdatesPanel } from "./UpdatesPanel";

const appearance = [
  { id: "dark" as const, label: "Dark" },
  { id: "light" as const, label: "Light" },
];

export function SettingsPage() {
  const settings = useSettings();
  const secrets = useSecrets();
  const navigate = useNavigate();
  const appearanceLabel = appearance.find((item) => item.id === settings.mode)?.label ?? "Dark";
  return (
    <main className="settings-layout">
      <section className="panel settings-card">
        <h2 className="settings-column-title">App settings</h2>
        <UpdatesPanel />
        <div className="setting-block">
          <h2>Super secret settings</h2>
          <p className="lede">Turns beta and dev features on. They stay hidden until this is enabled.</p>
          <Toggle checked={secrets.enabled} onChange={secrets.setEnabled} label="Show extra & beta features" />
          {secrets.enabled && (
            <div className="secret-features">
              <h3>Secret Settings</h3>
              <p className="lede">Try beta, development, and secret features.</p>
              <Button variant="secondary" onClick={() => navigate("/feedback")}>Open feedback</Button>
            </div>
          )}
        </div>
      </section>
      <section className="panel settings-card">
        <h2 className="settings-column-title">Appearance</h2>
        <div className="setting-block">
          <h2>Theme</h2>
          {settings.families.length > 1 ? (
            <select
              aria-label="Theme"
              value={settings.theme}
              onChange={(event) => settings.setTheme(event.target.value)}
            >
              {settings.families.map((family) => (
                <option key={family.id} value={family.id}>{family.name}</option>
              ))}
            </select>
          ) : (
            <p className="theme-name">Default Dark</p>
          )}
        </div>
        <div className="setting-block">
          <h2>Appearance</h2>
          <p className="lede">Dark is the default. Light is the daytime version of the same theme.</p>
          <SegmentedControl
            label="Appearance"
            options={appearance.map((item) => item.label)}
            value={appearanceLabel}
            onChange={(next) => {
              const mode = appearance.find((item) => item.label === next);
              if (mode) settings.setMode(mode.id);
            }}
          />
        </div>
        <div className="setting-block">
          <h2>Interface scale</h2>
          <div className="row">
            <input
              type="range"
              min={80}
              max={150}
              step={5}
              value={settings.percent}
              onChange={(event) => settings.setPercent(Number(event.target.value))}
              aria-label="Interface scale"
            />
            <span className="scale-readout">{settings.percent}%</span>
            <Button variant="secondary" onClick={() => settings.setPercent(100)}>Reset</Button>
          </div>
        </div>
      </section>
    </main>
  );
}
