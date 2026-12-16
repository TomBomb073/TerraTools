import { spawn } from "node:child_process";
import { delimiter, join } from "node:path";
import { homedir } from "node:os";

const cargoBin = join(homedir(), ".cargo", "bin");
const env = { ...process.env };
const pathKey = Object.keys(env).find((key) => key.toLowerCase() === "path") ?? "PATH";
const parts = (env[pathKey] ?? "").split(delimiter).filter(Boolean);
if (!parts.some((part) => part.toLowerCase() === cargoBin.toLowerCase())) {
  parts.unshift(cargoBin);
}
env[pathKey] = parts.join(delimiter);

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error("Missing command");
  process.exit(1);
}

const executable = command === "tauri" ? process.execPath : command;
const executableArgs =
  command === "tauri"
    ? [join(process.cwd(), "node_modules", "@tauri-apps", "cli", "tauri.js"), ...args]
    : args;

const child = spawn(executable, executableArgs, {
  stdio: "inherit",
  env,
  shell: false,
});
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
