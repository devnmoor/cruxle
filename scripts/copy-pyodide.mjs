// Copies the Pyodide runtime from node_modules into public/pyodide so the app
// self-hosts Python (no third-party CDN at runtime). public/pyodide is gitignored.
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "pyodide");
const dest = join(root, "public", "pyodide");
if (!existsSync(src)) {
  console.warn("[copy-pyodide] pyodide not installed yet; skipping");
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
const keep = /\.(mjs|js|wasm|zip|json)$/;
let n = 0;
for (const f of readdirSync(src)) {
  if (keep.test(f) && f !== "package.json") {
    cpSync(join(src, f), join(dest, f));
    n++;
  }
}
console.log(`[copy-pyodide] copied ${n} files to public/pyodide`);
