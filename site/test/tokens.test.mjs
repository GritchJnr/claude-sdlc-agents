import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { siteDir } from "./helpers.mjs";

// AC-1 / NFR-7 (ADR 0006): colours live only in three token blocks at the top of site.css.
const css = readFileSync(join(siteDir, "assets/css/site.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// Brace-matched top-level rules: [{ prelude, body }]. Nested at-rule bodies stay in `body`.
function rules(src) {
  const out = [];
  let depth = 0, start = 0, prelude = "", bodyStart = 0;
  for (let i = 0; i < src.length; i++) {
    if (src[i] === "{") {
      if (depth === 0) { prelude = src.slice(start, i).trim(); bodyStart = i + 1; }
      depth++;
    } else if (src[i] === "}") {
      depth--;
      if (depth === 0) { out.push({ prelude, body: src.slice(bodyStart, i) }); start = i + 1; }
    }
  }
  assert.equal(depth, 0, "unbalanced braces");
  return out;
}
const top = rules(css);
const [b1, b2, b3] = top;
const decls = (body) => body.split(";").map((d) => d.trim()).filter(Boolean)
  .map((d) => [d.slice(0, d.indexOf(":")).trim(), d.slice(d.indexOf(":") + 1).trim()]);

test("three token blocks come first, in the ADR 0006 order", () => {
  assert.equal(b1.prelude, ":root");
  assert.equal(b2.prelude, "@media (prefers-color-scheme: light)");
  assert.equal(b3.prelude, ':root[data-theme="light"]');
  const inner = rules(b2.body);
  assert.equal(inner.length, 1);
  assert.equal(inner[0].prelude, ':root:not([data-theme="dark"])');
});

test("light blocks 2 and 3 are identical and hold only --color-* and color-scheme", () => {
  const d2 = decls(rules(b2.body)[0].body);
  const d3 = decls(b3.body);
  assert.deepEqual(d2, d3);
  assert.ok(d2.length > 10);
  for (const [k] of d2) assert.ok(/^--color-/.test(k) || k === "color-scheme", `unexpected ${k}`);
  assert.deepEqual(d2.find(([k]) => k === "color-scheme"), ["color-scheme", "light"]);
});

test("block 1 defines the full colour set (dark) plus font, size, space, radius and layout tokens", () => {
  const names = decls(b1.body).map(([k]) => k);
  const need = [
    "bg", "surface", "raised", "fg", "fg-muted", "border", "control", "accent", "accent-strong",
    "accent-subtle", "on-accent", "accent-hover", "focus", "success", "pending", "glow", "code-fg",
  ].map((n) => `--color-${n}`);
  need.push("--font-sans", "--font-mono", "--step--1", "--step-0", "--step-1", "--step-2", "--step-3", "--step-4",
    ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `--space-${n}`),
    "--radius-1", "--radius-2", "--radius-3", "--radius-pill", "--measure", "--container", "--shadow-card");
  for (const n of need) assert.ok(names.includes(n), `block 1 lacks ${n}`);
  assert.deepEqual(decls(b1.body).find(([k]) => k === "color-scheme"), ["color-scheme", "dark"]);
  const light = decls(b3.body).map(([k]) => k);
  for (const n of need.filter((x) => x.startsWith("--color-"))) assert.ok(light.includes(n), `light lacks ${n}`);
});

test("no web fonts (AC-3): no @font-face and no url() in site.css", () => {
  assert.ok(!/@font-face/.test(css));
  assert.ok(!/url\(/.test(css));
});

const rest = top.slice(3);
const colourLiteral = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\b(?:oklch|oklab|lab|lch|hwb)\(/;
const colourProps = /^(?:color|background(?:-color|-image)?|border(?:-(?:top|right|bottom|left|block|inline)(?:-[a-z]+)?)?(?:-color)?|outline(?:-color)?|fill|stroke|box-shadow|text-decoration-color|caret-color|accent-color)$/;

function flatDecls(r) {
  const out = [];
  for (const { prelude, body } of r) {
    if (prelude.startsWith("@")) out.push(...flatDecls(rules(body)));
    else out.push(...decls(body));
  }
  return out;
}

test("AC-1: no colour literal outside the three token blocks", () => {
  const restCss = top.slice(3).map((r) => `${r.prelude}{${r.body}}`).join("\n");
  assert.ok(!colourLiteral.test(restCss), `colour literal found: ${restCss.match(colourLiteral)}`);
  // named colours in colour properties (transparent, currentColor, inherit, none are allowed)
  for (const [k, v] of flatDecls(rest)) {
    if (!colourProps.test(k)) continue;
    const bad = v.replace(/var\([^)]*\)/g, "").match(/\b(?:white|black|red|green|blue|gray|grey|silver|navy|teal|orange|purple|yellow)\b/i);
    assert.ok(!bad, `${k}: ${v}`);
  }
});

test("AC-1: every colour-bearing declaration outside the blocks uses var()", () => {
  const offenders = flatDecls(rest).filter(([k, v]) => colourProps.test(k)
    && !/^(?:none|0|inherit|transparent|currentColor|initial)$/i.test(v)
    && !/var\(/.test(v)
    && !/^(?:\d+px\s+solid|\d+px|0)$/.test(v));
  assert.deepEqual(offenders, []);
});
