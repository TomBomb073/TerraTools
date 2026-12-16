import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { readJson, writeJson } from "./storage";

const SAVE = "secret-settings.json";

interface SecretsApi {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
}

const SecretsContext = createContext<SecretsApi | null>(null);

export function SecretsProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    void readJson<{ enabled?: boolean }>(SAVE, { enabled: false }).then((saved) => {
      if (!live) return;
      setEnabled(Boolean(saved?.enabled));
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => void writeJson(SAVE, { enabled }), 200);
    return () => window.clearTimeout(timer);
  }, [enabled, ready]);

  const api = useMemo(() => ({ enabled, setEnabled }), [enabled]);
  return <SecretsContext.Provider value={api}>{children}</SecretsContext.Provider>;
}

export function useSecrets(): SecretsApi {
  const value = useContext(SecretsContext);
  if (!value) throw new Error("Secret settings are unavailable");
  return value;
}
