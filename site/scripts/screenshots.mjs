// Full-page PNGs of the key pages (ADR 0011).
// Usage: node scripts/screenshots.mjs --site <dir containing claude-sdlc-agents/> --out <dir>
import { mkdirSync, readFileSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, webkit, devices } from "playwright";
import { startServer } from "../test/helpers.mjs";

const here = dirname(fileURLToPath(import.meta.url));
export const keyPages = JSON.parse(readFileSync(join(here, "..", "test", "key-pages.json"), "utf8"));
export const THEME_KEY = "claude-sdlc-agents:theme";
export const THEMES = ["dark", "light"];
export const SHOTS = [
  { engine: "chromium", type: chromium, width: 390, context: {} },
  { engine: "chromium", type: chromium, width: 1440, context: {} },
  { engine: "webkit", type: webkit, width: 390, context: { ...devices["iPhone 13"] } },
];
export const shotName = (slug, engine, width, theme) => `${slug}--${engine}--${width}--${theme}.png`;

function arg(name) {
  const i = process.argv.indexOf(name);
  if (i < 0 || !process.argv[i + 1]) throw new Error(`Missing ${name} <path>`);
  return resolve(process.argv[i + 1]);
}

async function shootEngine(type, shots, origin, out) {
  const browser = await type.launch();
  let taken = 0;
  try {
    for (const { engine, width, context: profile } of shots) {
      for (const theme of THEMES) {
        const height = width === 390 ? 844 : 900;
        const context = await browser.newContext({
          ...profile,
          viewport: { width, height },
          colorScheme: theme,
          reducedMotion: "reduce",
        });
        // Force the theme through the stored key too, so base builds without theme.js still match.
        await context.addInitScript(([k, v]) => {
          try { window.localStorage.setItem(k, v); } catch { /* ignore */ }
        }, [THEME_KEY, theme]);
        const page = await context.newPage();
        for (const { slug, path } of keyPages) {
          const res = await page.goto(origin + path, { waitUntil: "load" });
          if (!res || res.status() !== 200) {
            console.log(`skip ${slug} (${res?.status()}): not in this build`);
            continue;
          }
          await page.evaluate(() => document.fonts?.ready);
          await page.screenshot({
            path: join(out, shotName(slug, engine, width, theme)),
            fullPage: true, animations: "disabled", caret: "hide",
          });
          taken++;
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  return taken;
}

async function main() {
  const site = arg("--site");
  const out = arg("--out");
  mkdirSync(out, { recursive: true });
  const { server, origin } = await startServer(site);
  try {
    const byType = new Map();
    for (const s of SHOTS) byType.set(s.type, [...(byType.get(s.type) ?? []), s]);
    const counts = await Promise.all([...byType].map(([type, shots]) => shootEngine(type, shots, origin, out)));
    console.log(`wrote ${counts.reduce((a, b) => a + b, 0)} screenshots to ${out}`);
  } finally {
    server.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
