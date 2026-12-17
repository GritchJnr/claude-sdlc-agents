import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { compareSets, summarise, renderSheet, summaryMarkdown, checkShots } from "../scripts/contact-sheet.mjs";
import { keyPages, SHOTS, THEMES, shotName } from "../scripts/screenshots.mjs";

// Minimal PNG encoder: solid colour, optional single different pixel at (0,0).
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};
function png(w, h, { dot = false } = {}) {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = () => { const r = Buffer.alloc(1 + w * 3, 200); r[0] = 0; return r; };
  const rows = Array.from({ length: h }, row);
  if (dot) { rows[0][1] = 0; rows[0][2] = 0; rows[0][3] = 0; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}

let root;
const put = (dir, name, buf) => { mkdirSync(join(root, dir), { recursive: true }); writeFileSync(join(root, dir, name), buf); };
before(() => { root = mkdtempSync(join(tmpdir(), "sheet-")); });
after(() => rmSync(root, { recursive: true, force: true }));

test("AC-17: identical not listed; one pixel or size difference listed; missing base is a new page", async () => {
  put("after", "same--chromium--390--dark.png", png(4, 4));
  put("before", "same--chromium--390--dark.png", png(4, 4));
  put("after", "pixel--chromium--390--dark.png", png(4, 4, { dot: true }));
  put("before", "pixel--chromium--390--dark.png", png(4, 4));
  put("after", "size--chromium--390--light.png", png(4, 5));
  put("before", "size--chromium--390--light.png", png(4, 4));
  put("after", "fresh--webkit--390--light.png", png(4, 4));
  const results = await compareSets(root);
  const status = Object.fromEntries(results.map((r) => [r.file.split("--")[0], r.status]));
  assert.deepEqual(status, { same: "same", pixel: "changed", size: "changed", fresh: "new" });
  const { changed, isNew } = summarise(results);
  assert.deepEqual([...changed.keys()].sort(), ["pixel", "size"]);
  assert.deepEqual([...isNew], ["fresh"]);
  const md = summaryMarkdown(results);
  assert.match(md, /\| pixel \| changed \|/);
  assert.match(md, /\| size \| changed \|/);
  assert.match(md, /\| fresh \| new page \|/);
  assert.doesNotMatch(md, /\| same \|/);
  const html = renderSheet(results);
  assert.doesNotMatch(html, /<script/i);
  assert.match(html, /src="before\/pixel--chromium--390--dark\.png"/);
  assert.match(html, /src="after\/fresh--webkit--390--light\.png"/);
  assert.doesNotMatch(html, /src="before\/fresh/);
});

test("AC-17: no changes reports 0 changed pages; no base dir is stated, not claimed as 0", async () => {
  const r = mkdtempSync(join(tmpdir(), "sheet-none-"));
  mkdirSync(join(r, "after"));
  writeFileSync(join(r, "after", "a--chromium--390--dark.png"), png(2, 2));
  const results = await compareSets(r);
  assert.match(summaryMarkdown(results), /No PR base/);
  assert.match(summaryMarkdown([{ file: "a--chromium--390--dark.png", status: "same" }]), /0 changed pages/);
  rmSync(r, { recursive: true, force: true });
});

test("AC-16: checkShots wants every slug x 3 engines/widths x 2 themes, non-empty, plus index.html", () => {
  const r = mkdtempSync(join(tmpdir(), "sheet-check-"));
  const names = keyPages.flatMap(({ slug }) => SHOTS.flatMap(({ engine, width }) => THEMES.map((t) => shotName(slug, engine, width, t))));
  assert.equal(names.length, keyPages.length * 6);
  mkdirSync(join(r, "after"));
  for (const n of names) writeFileSync(join(r, "after", n), png(1, 1));
  writeFileSync(join(r, "index.html"), "x");
  assert.deepEqual(checkShots(r), []);
  writeFileSync(join(r, "after", names[0]), "");
  assert.deepEqual(checkShots(r), [`after/${names[0]}: 0 bytes`]);
  writeFileSync(join(r, "after", names[0]), png(1, 1));
  rmSync(join(r, "after", names[1]));
  assert.deepEqual(checkShots(r), [`after/${names[1]}: missing`]);
  rmSync(r, { recursive: true, force: true });
});

test("AC-17: before/ is only required for pages present in the base", () => {
  const r = mkdtempSync(join(tmpdir(), "sheet-base-"));
  mkdirSync(join(r, "after")); mkdirSync(join(r, "before"));
  writeFileSync(join(r, "index.html"), "x");
  const [first, ...rest] = keyPages;
  for (const { slug } of keyPages) for (const { engine, width } of SHOTS) for (const t of THEMES) writeFileSync(join(r, "after", shotName(slug, engine, width, t)), png(1, 1));
  for (const { engine, width } of SHOTS) for (const t of THEMES) for (const { slug } of rest.slice(0, 1)) writeFileSync(join(r, "before", shotName(slug, engine, width, t)), png(1, 1));
  assert.deepEqual(checkShots(r), [], `${first.slug} absent from base is fine`);
  rmSync(join(r, "before", shotName(rest[0].slug, "webkit", 390, "dark")));
  assert.equal(checkShots(r).length, 1);
  rmSync(r, { recursive: true, force: true });
});

test("AC-17: summary names the artifact and download command in every branch", () => {
  const env = { GITHUB_RUN_ID: "12345" };
  const want = /Artifact: `site-screenshots` — download with `gh run download 12345 -n site-screenshots` and open `index\.html`/;
  assert.match(summaryMarkdown([{ file: "a--chromium--390--dark.png", status: "changed" }], env), want);
  assert.match(summaryMarkdown([{ file: "a--chromium--390--dark.png", status: "same" }], env), want);
  assert.match(summaryMarkdown([{ file: "a--chromium--390--dark.png", status: "none" }], env), want);
  assert.match(summaryMarkdown([{ file: "a--chromium--390--dark.png", status: "same" }], {}), /gh run download <run id> -n site-screenshots/);
});

test("AC-17: on a PR run (expectBase) an empty or home-less before/ fails; otherwise passes", () => {
  const r = mkdtempSync(join(tmpdir(), "sheet-expect-"));
  mkdirSync(join(r, "after"));
  writeFileSync(join(r, "index.html"), "x");
  for (const { slug } of keyPages) for (const { engine, width } of SHOTS) for (const t of THEMES) writeFileSync(join(r, "after", shotName(slug, engine, width, t)), png(1, 1));
  assert.deepEqual(checkShots(r, { expectBase: false }), []);
  assert.match(checkShots(r, { expectBase: true }).join("\n"), /before\/: no screenshots/);
  mkdirSync(join(r, "before"));
  assert.match(checkShots(r, { expectBase: true }).join("\n"), /before\/: no screenshots/);
  const other = keyPages.find((k) => k.slug !== "home");
  for (const { engine, width } of SHOTS) for (const t of THEMES) writeFileSync(join(r, "before", shotName(other.slug, engine, width, t)), png(1, 1));
  assert.match(checkShots(r, { expectBase: true }).join("\n"), /home is missing/);
  for (const { engine, width } of SHOTS) for (const t of THEMES) writeFileSync(join(r, "before", shotName("home", engine, width, t)), png(1, 1));
  assert.deepEqual(checkShots(r, { expectBase: true }), []);
  rmSync(r, { recursive: true, force: true });
});
