// The tests' own reader for README.md and plugin.json. Deliberately written
// differently from the Ruby generator (whole-file regexes, no shared code) so
// the tests do not just repeat the generator's logic.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const readme = readFileSync(join(repoRoot, "README.md"), "utf8");
export const plugin = JSON.parse(
  readFileSync(join(repoRoot, ".claude-plugin", "plugin.json"), "utf8"));

const rowsAfter = (headerRegex) => {
  const m = readme.match(new RegExp(headerRegex.source + "[^\\n]*\\n\\|[-| ]+\\|\\n((?:\\|[^\\n]*\\n?)+)"));
  if (!m) throw new Error(`table ${headerRegex} not found in README.md`);
  return m[1].trim().split("\n").map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));
};

// [{ number, name, slug }] from the README phase table.
export const phases = rowsAfter(/\|\s*Phase\s*\|\s*Skill\s*\|/).map(([cell]) => {
  const [, number, name] = cell.match(/^(\d+)\s+(.*)$/);
  const slug = `${number}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  return { number: Number(number), name, slug };
});

// Full phase rows, cell for cell (backticks dropped from the skill cell, as the site shows it as <code>).
export const phaseRows = rowsAfter(/\|\s*Phase\s*\|\s*Skill\s*\|/).map(([cell, skill, agents, gate], i) => ({
  ...phases[i], skill: skill.replace(/`/g, ""), agents, gate,
}));

// Gate ids from the README Gates table, in order ("G0".."G5").
export const gateIds = rowsAfter(/\|\s*Gate\s*\|\s*When\s*\|/).map(([cell]) => cell.match(/^(G\d+)\b/)[1]);

// README "## Skills" table: [{ name, does }], sorted by name. `does` has backticks dropped and whitespace collapsed.
export const skillRows = rowsAfter(/\|\s*Skill\s*\|\s*Used by\s*\|/)
  .map(([skill, , does]) => ({ name: skill.replace(/`/g, "").trim(), does: does.replace(/`/g, "").replace(/\s+/g, " ").trim() }))
  .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
