import { invoke, isTauri } from "@tauri-apps/api/core";

const key = (name: string) => `terratools:${name}`;

export async function readText(name: string): Promise<string | null> {
  if (isTauri()) return invoke<string | null>("read_save", { name });
  return localStorage.getItem(key(name));
}

export async function writeText(name: string, contents: string): Promise<void> {
  if (isTauri()) {
    await invoke("write_save", { name, contents });
    return;
  }
  localStorage.setItem(key(name), contents);
}

export async function readJson<T>(name: string, fallback: T): Promise<T> {
  const text = await readText(name);
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

export async function writeJson(name: string, value: unknown): Promise<void> {
  await writeText(name, JSON.stringify(value, null, 2));
}
