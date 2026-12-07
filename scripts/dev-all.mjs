#!/usr/bin/env node
// Menjalankan backend Laravel dan frontend Vite sekaligus dengan satu perintah: `npm run dev:all`.
// Asumsi struktur folder: Getdone-Backend berdampingan dengan Getdone-Frontend.
// Lokasi backend dapat diganti lewat variabel lingkungan GETDONE_BACKEND_DIR.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backendDir = path.resolve(process.env.GETDONE_BACKEND_DIR || path.join(frontendDir, "..", "Getdone-Backend"));
const apiPort = process.env.GETDONE_API_PORT || "4000";
const isWindows = process.platform === "win32";

function stop(message) {
  console.error(`\n[dev:all] ${message}\n`);
  process.exit(1);
}

if (!existsSync(path.join(backendDir, "artisan"))) {
  stop(`Folder backend tidak ditemukan di "${backendDir}".\nLetakkan Getdone-Backend berdampingan dengan Getdone-Frontend, atau atur GETDONE_BACKEND_DIR.`);
}
if (!existsSync(path.join(backendDir, "vendor"))) {
  stop(`Dependensi backend belum terpasang. Jalankan "composer install" di folder ${backendDir}.`);
}
if (!existsSync(path.join(backendDir, ".env"))) {
  stop(`Berkas .env backend belum ada di ${backendDir}. Minta berkas .env dari tim (jangan di-commit).`);
}
if (!existsSync(path.join(frontendDir, "node_modules"))) {
  stop('Dependensi frontend belum terpasang. Jalankan "npm install" di folder Getdone-Frontend.');
}

const COLORS = { api: "\x1b[34m", web: "\x1b[32m" };
const RESET = "\x1b[0m";

function prefixLines(name, stream, target) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop();
    for (const line of lines) target.write(`${COLORS[name]}[${name}]${RESET} ${line}\n`);
  });
  stream.on("end", () => {
    if (buffer) target.write(`${COLORS[name]}[${name}]${RESET} ${buffer}\n`);
  });
}

const children = [];
let shuttingDown = false;

function killTree(child) {
  if (!child.pid || child.exitCode !== null) return;
  if (isWindows) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else {
    try { process.kill(-child.pid, "SIGTERM"); } catch { child.kill("SIGTERM"); }
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  children.forEach(killTree);
  setTimeout(() => process.exit(code), 300);
}

function run(name, command, cwd) {
  const child = spawn(command, { cwd, shell: true, detached: !isWindows, env: process.env });
  prefixLines(name, child.stdout, process.stdout);
  prefixLines(name, child.stderr, process.stderr);
  child.on("exit", (code) => {
    if (shuttingDown) return;
    console.error(`\n[dev:all] Proses ${name} berhenti (kode ${code ?? "?"}). Menghentikan proses lainnya...`);
    shutdown(code || 1);
  });
  children.push(child);
}

console.log(`[dev:all] Backend : http://127.0.0.1:${apiPort}  (${backendDir})`);
console.log("[dev:all] Frontend: http://localhost:5173");
console.log("[dev:all] Tekan Ctrl+C sekali untuk menghentikan keduanya.\n");

run("api", `php artisan serve --port=${apiPort}`, backendDir);
run("web", "npm run dev", frontendDir);

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
