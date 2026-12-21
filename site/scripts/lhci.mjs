// Run Lighthouse CI over the built pages. Autodiscovery of staticDistDir misses
// pages, so list pages as URL paths and pass them as collect.url.
// Every page outside /docs/ is audited. Doc pages (ADR 0013) are sampled: for each doc
// kind (spec, design, plan, signoff, adr) the largest page by HTML bytes. They share one
// layout, CSS and JS, so the largest page of a kind is the worst case for Performance;
// docs.test runs the full axe rule set on every doc page for Accessibility.
// LHCI_SCOPE=key (set on pull requests) audits only the key pages (test/key-pages.json);
// pushes to main audit the full set above.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const siteDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(siteDir, "_site");
const sitePages = [];
const docPages = []; // { url, kind, size }
(function walk(d) {
  for (const n of readdirSync(d).sort()) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (n.endsWith(".html")) {
      const url = "/" + relative(dist, p).split("\\").join("/");
      const m = url.match(/^\/[^/]+\/docs\/(?:adr\/|sdlc\/[^/]+\/([a-z]+)\/)/);
      if (m) docPages.push({ url, kind: m[1] ?? "adr", size: statSync(p).size });
      else sitePages.push(url);
    }
  }
})(dist);
if (!sitePages.length && !docPages.length) { console.error("No pages in _site; run npm run build"); process.exit(1); }
const largest = new Map();
for (const d of docPages) if (!largest.has(d.kind) || d.size > largest.get(d.kind).size) largest.set(d.kind, d);
const sampled = [...largest.values()].map((d) => d.url).sort();
if (process.env.LHCI_SCOPE === "key") {
  const keys = JSON.parse(readFileSync(join(siteDir, "test", "key-pages.json"), "utf8")).map((k) => k.path + "index.html");
  const missing = keys.filter((k) => !sitePages.includes(k));
  if (missing.length) { console.error(`Key pages missing from _site: ${missing.join(", ")}`); process.exit(1); }
  console.log(`Lighthouse CI over ${keys.length} key pages (pull request scope)`);
  const r = spawnSync("npx", ["lhci", "autorun", ...keys.map((u) => `--collect.url=${u}`)], { cwd: siteDir, stdio: "inherit" });
  process.exit(r.status ?? 1);
}
const urls = [...sitePages, ...sampled];
console.log(`Lighthouse CI over ${urls.length} pages (${sitePages.length} site + ${sampled.length} of ${docPages.length} doc pages sampled)`);
for (const d of largest.values()) console.log(`  doc sample (${d.kind}): ${d.url} ${d.size} bytes`);
const args = ["lhci", "autorun", ...urls.map((u) => `--collect.url=${u}`)];
const r = spawnSync("npx", args, { cwd: siteDir, stdio: "inherit" });
process.exit(r.status ?? 1);
