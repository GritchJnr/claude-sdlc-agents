// Shared helpers for the sdlc work-types tests (tracks, config, wiring, contracts).
import { cpSync, existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { repoRoot } from "./sources.mjs";

export const readJson = (...parts) => JSON.parse(readFileSync(join(repoRoot, ...parts), "utf8"));
export const clone = (v) => JSON.parse(JSON.stringify(v));

// Apply fixture ops to a copy of `doc`. path is an array of keys and indexes.
// ops: {op: "set"|"remove"|"push", path, value}
export function applyOps(doc, ops) {
  const out = clone(doc);
  for (const { op, path, value } of ops) {
    const parent = path.slice(0, -1).reduce((o, k) => o[k], out);
    const last = path[path.length - 1];
    if (op === "set") parent[last] = clone(value);
    else if (op === "remove") delete parent[last];
    else if (op === "push") parent[last].push(clone(value));
    else throw new Error(`unknown op ${op}`);
  }
  return out;
}

// A throwaway copy of the plugin files the wiring checks read.
export function copyPlugin() {
  const dir = mkdtempSync(join(tmpdir(), "sdlc-wiring-"));
  for (const d of ["agents", "skills", "config", "templates", ".github"]) {
    if (existsSync(join(repoRoot, d))) cpSync(join(repoRoot, d), join(dir, d), { recursive: true });
  }
  cpSync(join(repoRoot, "README.md"), join(dir, "README.md"));
  return dir;
}
