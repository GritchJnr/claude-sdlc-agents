// Run Lighthouse CI over every built page. Autodiscovery of staticDistDir misses
// pages, so list every _site/**/*.html as a URL path and pass them as collect.url.
import { readdirSync, statSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const siteDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(siteDir, "_site");
const urls = [];
(function walk(d) {
  for (const n of readdirSync(d).sort()) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (n.endsWith(".html")) urls.push("/" + relative(dist, p).split("\\").join("/"));
  }
})(dist);
if (!urls.length) { console.error("No pages in _site; run npm run build"); process.exit(1); }
console.log(`Lighthouse CI over ${urls.length} pages`);
const args = ["lhci", "autorun", ...urls.map((u) => `--collect.url=${u}`)];
const r = spawnSync("npx", args, { cwd: siteDir, stdio: "inherit" });
process.exit(r.status ?? 1);
