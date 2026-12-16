import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useSecrets } from "../services/secrets";
import { BackButton } from "../ui/BackButton";
import { Button } from "../ui/Button";
import { PageHeader } from "../ui/PageHeader";

export function SecretsGate({ children }: { children: ReactNode }) {
  const secrets = useSecrets();
  const navigate = useNavigate();
  if (secrets.enabled) return children;
  return (
    <main className="page">
      <PageHeader
        title="Secret"
        subtitle="Super secret settings are off."
        leading={<BackButton to="/settings" />}
      />
      <section className="panel settings-card">
        <p className="lede">Turn on super secret settings to open beta and dev features.</p>
        <Button variant="secondary" onClick={() => navigate("/settings")}>Open settings</Button>
      </section>
    </main>
  );
}
