// Before/after contact sheet and changed-pages table (ADR 0011).
// Usage: node scripts/contact-sheet.mjs <shots dir with after/ and optional before/> [--expect-base]
// --expect-base (PR runs): fail if before/ has no PNGs or lacks the home page.
// Writes <shots>/index.html (static, no JS), appends a table to $GITHUB_STEP_SUMMARY,
// and exits 1 if an expected screenshot is missing or empty.
import { readdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, statSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { keyPages, SHOTS, THEMES, shotName } from "./screenshots.mjs";

const pngs = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".png")).sort() : []);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const splitName = (f) => { const [slug, engine, width, theme] = f.replace(/\.png$/, "").split("--"); return { slug, engine, width, theme }; };

// status per file: "same" | "changed" | "new" (no base image) | "none" (no base at all)
export async function compareSets(shots) {
  const after = pngs(join(shots, "after"));
  const hasBefore = existsSync(join(shots, "before"));
  const browser = await chromium.launch();
  const results = [];
  try {
    const page = await browser.newPage();
    await page.setContent("<!doctype html><title>diff</title>");
    for (const f of after) {
      const b = join(shots, "before", f);
      if (!hasBefore) { results.push({ file: f, status: "none" }); continue; }
      if (!existsSync(b)) { results.push({ file: f, status: "new" }); continue; }
      const same = await page.evaluate(async ([a, c]) => {
        const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("decode")); i.src = src; });
        const [x, y] = await Promise.all([load(a), load(c)]);
        if (x.naturalWidth !== y.naturalWidth || x.naturalHeight !== y.naturalHeight) return false;
        const data = (i) => {
          const cv = document.createElement("canvas");
          cv.width = i.naturalWidth; cv.height = i.naturalHeight;
          const cx = cv.getContext("2d"); cx.drawImage(i, 0, 0);
          return cx.getImageData(0, 0, cv.width, cv.height).data;
        };
        const p = data(x), q = data(y);
        for (let k = 0; k < p.length; k++) if (p[k] !== q[k]) return false;
        return true;
      }, ["data:image/png;base64," + readFileSync(join(shots, "after", f)).toString("base64"),
          "data:image/png;base64," + readFileSync(b).toString("base64")]);
      results.push({ file: f, status: same ? "same" : "changed" });
    }
  } finally {
    await browser.close();
  }
  return results;
}

// Pages (slugs) with at least one changed image, and pages that are new.
export function summarise(results) {
  const changed = new Map(), isNew = new Set();
  for (const { file, status } of results) {
    const { slug, engine, width, theme } = splitName(file);
    if (status === "changed") changed.set(slug, [...(changed.get(slug) ?? []), `${engine} ${width} ${theme}`]);
    if (status === "new") isNew.add(slug);
  }
  return { changed, isNew };
}

export function renderSheet(results) {
  const slugs = [...new Set(results.map((r) => splitName(r.file).slug))];
  const label = { same: "unchanged", changed: "CHANGED", new: "new page", none: "" };
  const sections = slugs.map((slug) => {
    const items = results.filter((r) => splitName(r.file).slug === slug).map(({ file, status }) => {
      const { engine, width, theme } = splitName(file);
      const before = status === "changed" || status === "same"
        ? `<figure><figcaption>before</figcaption><img loading="lazy" src="before/${esc(file)}" alt="before: ${esc(file)}"></figure>` : "";
      return `<div class="shot ${status}"><h3>${esc(engine)} ${esc(width)} ${esc(theme)} <span>${label[status]}</span></h3><div class="pair">${before}<figure><figcaption>after</figcaption><img loading="lazy" src="after/${esc(file)}" alt="after: ${esc(file)}"></figure></div></div>`;
    }).join("\n");
    const bad = results.some((r) => splitName(r.file).slug === slug && r.status === "changed");
    return `<section><h2>${esc(slug)}${bad ? " (changed)" : ""}</h2>\n${items}</section>`;
  }).join("\n");
  const { changed, isNew } = summarise(results);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Site screenshots</title>
<style>body{font:16px/1.4 system-ui,sans-serif;margin:1rem;background:#fff;color:#111}.pair{display:flex;gap:1rem;align-items:flex-start;overflow-x:auto}figure{margin:0}img{max-width:100%;height:auto;border:1px solid #888}.changed h3{color:#b00}h3 span{font-weight:400;font-size:.8em}</style></head>
<body><h1>Site screenshots</h1>
<p>${changed.size} changed page(s), ${isNew.size} new page(s), ${slugs.length} page(s) total.</p>
${sections}
</body></html>
`;
}

export function summaryMarkdown(results, env = process.env) {
  const id = env.GITHUB_RUN_ID || "<run id>";
  const artifact = `\nArtifact: \`site-screenshots\` — download with \`gh run download ${id} -n site-screenshots\` and open \`index.html\`\n`;
  const { changed, isNew } = summarise(results);
  if (results.length && results.every((r) => r.status === "none")) return "### Changed pages\n\nNo PR base to compare against (not a pull request run).\n" + artifact;
  const rows = [...changed].map(([slug, what]) => `| ${slug} | changed | ${what.join(", ")} |`)
    .concat([...isNew].map((slug) => `| ${slug} | new page | |`));
  if (!rows.length) return "### Changed pages\n\n0 changed pages.\n" + artifact;
  return `### Changed pages\n\n| Page | Status | Images |\n|---|---|---|\n${rows.join("\n")}\n` + artifact;
}

// Missing or empty expected files. `before` is only checked for pages present in the base.
export function checkShots(shots, { expectBase = false } = {}) {
  const problems = [];
  const hasBefore = existsSync(join(shots, "before"));
  if (expectBase) {
    const before = pngs(join(shots, "before"));
    if (!before.length) problems.push("before/: no screenshots (base build produced none)");
    else if (!before.some((f) => f.startsWith("home--"))) problems.push("before/: home is missing (base build incomplete)");
  }
  const expected = (slug) => SHOTS.flatMap(({ engine, width }) => THEMES.map((t) => shotName(slug, engine, width, t)));
  const bad = (dir, f) => {
    const p = join(shots, dir, f);
    if (!existsSync(p)) problems.push(`${dir}/${f}: missing`);
    else if (statSync(p).size === 0) problems.push(`${dir}/${f}: 0 bytes`);
  };
  for (const { slug } of keyPages) {
    for (const f of expected(slug)) bad("after", f);
    if (hasBefore && pngs(join(shots, "before")).some((f) => f.startsWith(slug + "--"))) {
      for (const f of expected(slug)) bad("before", f);
    }
  }
  if (!existsSync(join(shots, "index.html"))) problems.push("index.html: missing");
  return problems;
}

async function main() {
  const args = process.argv.slice(2);
  const expectBase = args.includes("--expect-base");
  const dir = args.find((a) => !a.startsWith("--"));
  const shots = resolve(dir ?? "");
  if (!dir) throw new Error("Usage: contact-sheet.mjs <shots dir>");
  const results = await compareSets(shots);
  writeFileSync(join(shots, "index.html"), renderSheet(results));
  const md = summaryMarkdown(results);
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  const problems = checkShots(shots, { expectBase });
  if (problems.length) {
    console.error(`Screenshot check failed:\n${problems.join("\n")}`);
    process.exit(1);
  }
  console.log(`Screenshot check passed (${results.length} images).`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
