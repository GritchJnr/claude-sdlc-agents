import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

const siteDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(siteDir, "_site", "claude-sdlc-agents");

test("index.html is built under the base URL path", () => {
  assert.ok(existsSync(join(out, "index.html")));
});

test("stylesheet href starts with the base URL and the file exists", () => {
  const html = readFileSync(join(out, "index.html"), "utf8");
  const tag = [...html.matchAll(/<link\b[^>]*>/gi)].map((x) => x[0]).find((t) => /\brel="stylesheet"/i.test(t));
  const m = tag && tag.match(/\bhref="([^"]+)"/i);
  assert.ok(m, "no stylesheet link found");
  assert.ok(m[1].startsWith("/claude-sdlc-agents/"), `href was ${m[1]}`);
  const file = join(siteDir, "_site", m[1].split("?")[0]);
  assert.ok(existsSync(file), `missing ${file}`);
});

import { listPages as _listPages, read as _read } from "./helpers.mjs";
test("every built page has exactly one <h1>", () => {
  for (const { file, route } of _listPages()) {
    const n = (_read(file).match(/<h1[\s>]/gi) || []).length;
    assert.equal(n, 1, `${route} has ${n} <h1> elements`);
  }
});
