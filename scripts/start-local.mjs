import "dotenv/config";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { prepareNetwork, requestedIp } from "./prepare-network.mjs";

if (!existsSync("dist/client/index.html"))
  throw new Error("Run npm run build first");
if (!process.env.DATABASE_URL)
  throw new Error("Configure DATABASE_URL in .env first");
const port = Number(process.env.PORT ?? 3001);
const args = process.argv.slice(2);
if (args.length && args[0] !== "--lan")
  throw new Error("Use npm run local:lan for automatic hotspot/Wi-Fi setup");
const lanIp = args[0] === "--lan" ? requestedIp(args.slice(1)) : undefined;
try {
  if (
    (
      await fetch(`http://127.0.0.1:${port}/api/health`, {
        signal: AbortSignal.timeout(1500),
      })
    ).ok
  )
    throw new Error(`Coffee Backoffice is already running on port ${port}`);
} catch (error) {
  if (error.message?.includes("already running")) throw error;
}
// Explicit LAN mode only: do not overwrite a configured online URL during normal startup.
if (args[0] === "--lan") await prepareNetwork({ ip: lanIp, port });
const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill();
  process.exitCode = code;
}
function start(executable, args) {
  const child = spawn(executable, args, { stdio: "inherit", env: process.env });
  children.push(child);
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code) => {
    if (!stopping) stop(code ?? 1);
  });
  return child;
}
start(process.execPath, ["dist/server.js"]);
console.log(`Open http://localhost:${port} — Ctrl+C stops local services`);
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
