// NFR-7, AC-38, AC-39, AC-40: every agent, skill and template is used by a track,
// every reference resolves, and the README tables and CI paths match the files.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { repoRoot } from "./sources.mjs";
import { copyPlugin, readJson } from "./sdlc.mjs";

const names = (dir, filter) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter(filter).map((d) => d.name) : []);
const section = (md, heading) => {
  const m = md.match(new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"));
  return m ? m[1] : "";
};
const tableRows = (text) => text.split("\n").filter((l) => l.startsWith("|")).slice(2)
  .map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));

// Skills that no track step needs to name: the orchestrator is run directly. AC-27 pins this list.
const ORPHAN_SKILL_EXEMPT = ["sdlc"];

// All checks over a plugin root. Returns a list of problems, empty when wired.
function wiringProblems(root) {
  const problems = [];
  const tracks = JSON.parse(readFileSync(join(root, "config", "tracks.json"), "utf8"));
  const config = JSON.parse(readFileSync(join(root, "config", "sdlc.json"), "utf8"));
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const agents = names(join(root, "agents"), (d) => d.isFile() && d.name.endsWith(".md")).map((n) => n.replace(/\.md$/, "")).sort();
  const skills = names(join(root, "skills"), (d) => d.isDirectory()).sort();
  const templates = names(join(root, "templates"), (d) => d.isFile() && d.name.endsWith(".md")).map((n) => n.replace(/\.md$/, "")).sort();

  // Every step, remembering whether it is "live": in the loop or an available track, and not planned.
  const steps = [];
  for (const s of tracks.loop) steps.push({ s, where: `loop.${s.id}`, live: !s.planned });
  for (const t of tracks.tracks) {
    for (const part of ["before", "after"]) {
      for (const s of t[part]) steps.push({ s, where: `${t.id}.${part}.${s.id}`, live: t.status === "available" && !s.planned });
    }
  }

  // AC-38: nothing orphaned.
  const usedAgents = new Set(steps.flatMap(({ s }) => s.agents ?? []));
  const usedSkills = new Set(steps.map(({ s }) => s.skill).filter(Boolean));
  for (const a of agents) if (!usedAgents.has(a)) problems.push(`orphan agent: ${a}`);
  for (const k of skills) if (!ORPHAN_SKILL_EXEMPT.includes(k) && !usedSkills.has(k)) problems.push(`orphan skill: ${k}`);

  // NFR-7: every template is used by an available track or a live step.
  const usedTemplates = new Set([
    ...steps.map(({ s }) => s.template).filter(Boolean),
    ...tracks.tracks.filter((t) => t.status === "available").flatMap((t) => t.templates),
  ]);
  for (const tpl of templates) if (!usedTemplates.has(tpl)) problems.push(`orphan template: ${tpl}`);

  // AC-39: live references resolve.
  for (const { s, where, live } of steps) {
    if (!live) continue;
    for (const a of s.agents ?? []) if (!agents.includes(a)) problems.push(`${where}: agent "${a}" has no agents/${a}.md`);
    if (s.skill && !skills.includes(s.skill)) problems.push(`${where}: skill "${s.skill}" has no skills/${s.skill}/SKILL.md`);
    if (s.template && !templates.includes(s.template)) problems.push(`${where}: template "${s.template}" has no templates/${s.template}.md`);
  }
  for (const t of tracks.tracks.filter((x) => x.status === "available")) {
    for (const tpl of t.templates) if (!templates.includes(tpl)) problems.push(`${t.id}: template "${tpl}" has no templates/${tpl}.md`);
  }
  for (const k of skills) if (!existsSync(join(root, "skills", k, "SKILL.md"))) problems.push(`skills/${k} has no SKILL.md`);
  for (const tpl of templates) {
    const first = readFileSync(join(root, "templates", `${tpl}.md`), "utf8").split("\n")[0];
    if (!/^<!-- sdlc:requires \{.*\} -->$/.test(first)) problems.push(`templates/${tpl}.md: no sdlc:requires declaration on line 1`);
  }

  // AC-40: README tables.
  const agentRows = tableRows(section(readme, "Agents and models"));
  const rowAgents = agentRows.map((r) => r[0]).sort();
  if (JSON.stringify(rowAgents) !== JSON.stringify(agents)) problems.push(`README Agents rows [${rowAgents}] differ from agents/*.md [${agents}]`);
  for (const [name, model] of agentRows) {
    if (!model.startsWith(config.models[name] ?? "\0")) problems.push(`README model for ${name} is "${model}", config says "${config.models[name]}"`);
  }
  const skillRows = tableRows(section(readme, "Skills")).map((r) => r[0].replace(/`/g, "")).sort();
  if (JSON.stringify(skillRows) !== JSON.stringify(skills)) problems.push(`README Skills rows [${skillRows}] differ from skills/*/ [${skills}]`);

  // AC-28: README Files counts match the files on disk (skills count excludes the orchestrator).
  const files = section(readme, "Files");
  const agentCount = files.match(/^agents\/\s+(\d+) agent definitions/m);
  const skillCount = files.match(/^skills\/\s+orchestrator \+ (\d+) skills/m);
  if (!agentCount) problems.push("README Files has no 'agents/ <N> agent definitions' line");
  else if (Number(agentCount[1]) !== agents.length) problems.push(`README Files agent count is ${agentCount[1]}, agents/*.md has ${agents.length}`);
  if (!skillCount) problems.push("README Files has no 'skills/ orchestrator + <N> skills' line");
  else if (Number(skillCount[1]) !== skills.length - ORPHAN_SKILL_EXEMPT.length) problems.push(`README Files skill count is ${skillCount[1]}, skills/*/ has ${skills.length - ORPHAN_SKILL_EXEMPT.length} besides the orchestrator`);
  return problems;
}

test("AC-38, AC-39, AC-40: the real repo is fully wired", () => {
  assert.deepEqual(wiringProblems(repoRoot), []);
});

test("AC-38: an orphan agent fails, and the message names it", () => {
  const dir = copyPlugin();
  try {
    writeFileSync(join(dir, "agents", "sdlc-zz-orphan.md"), "---\nname: sdlc-zz-orphan\n---\nProbe.\n");
    const problems = wiringProblems(dir);
    assert.ok(problems.includes("orphan agent: sdlc-zz-orphan"), JSON.stringify(problems));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("AC-38: an orphan skill fails, and the message names it", () => {
  const dir = copyPlugin();
  try {
    mkdirSync(join(dir, "skills", "sdlc-zz-orphan"));
    writeFileSync(join(dir, "skills", "sdlc-zz-orphan", "SKILL.md"), "---\nname: sdlc-zz-orphan\n---\n");
    assert.ok(wiringProblems(dir).includes("orphan skill: sdlc-zz-orphan"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("NFR-7: an orphan template fails, and the message names it", () => {
  const dir = copyPlugin();
  try {
    writeFileSync(join(dir, "templates", "zz-orphan.md"), "<!-- sdlc:requires {} -->\n");
    assert.ok(wiringProblems(dir).includes("orphan template: zz-orphan"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("AC-39: a missing agent on an available track fails, and on a planned step passes", () => {
  const edit = (planned) => {
    const dir = copyPlugin();
    const file = join(dir, "config", "tracks.json");
    const t = JSON.parse(readFileSync(file, "utf8"));
    const step = t.tracks[1].before.find((s) => s.id === "requirements");
    step.agents = [...step.agents, "sdlc-zz-missing"];
    if (planned) step.planned = true;
    writeFileSync(file, JSON.stringify(t));
    return dir;
  };
  const bad = edit(false);
  const good = edit(true);
  try {
    assert.ok(wiringProblems(bad).some((p) => p.includes('agent "sdlc-zz-missing"')));
    assert.deepEqual(wiringProblems(good), []);
  } finally { for (const d of [bad, good]) rmSync(d, { recursive: true, force: true }); }
});

test("AC-39: a missing skill and a missing template on an available track fail", () => {
  const dir = copyPlugin();
  try {
    const file = join(dir, "config", "tracks.json");
    const t = JSON.parse(readFileSync(file, "utf8"));
    // UC2 before[0] is the idea step, so before[2] is triage: any live step with a skill works here.
    t.tracks[1].before[2].skill = "sdlc-zz-missing";
    t.tracks[1].templates = ["zz-missing"];
    writeFileSync(file, JSON.stringify(t));
    const problems = wiringProblems(dir);
    assert.ok(problems.some((p) => p.includes('skill "sdlc-zz-missing"')));
    assert.ok(problems.some((p) => p.includes('template "zz-missing"')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("AC-40: a README agent row with the wrong model, and a missing skill row, fail", () => {
  const dir = copyPlugin();
  try {
    const file = join(dir, "README.md");
    let text = readFileSync(file, "utf8");
    text = text.replace(/^\| sdlc-scribe \| haiku/m, "| sdlc-scribe | opus").replace(/^\| `sdlc-build` .*\n/m, "");
    writeFileSync(file, text);
    const problems = wiringProblems(dir);
    assert.ok(problems.some((p) => p.includes("README model for sdlc-scribe")));
    assert.ok(problems.some((p) => p.includes("README Skills rows")));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("AC-27: the orphan-skill exemption is exactly the orchestrator", () => {
  assert.deepEqual(ORPHAN_SKILL_EXEMPT, ["sdlc"]);
});

test("AC-28: an extra agent or skill in a copy fails the README Files count", () => {
  const dir = copyPlugin();
  try {
    assert.deepEqual(wiringProblems(dir).filter((p) => p.startsWith("README Files")), []);
    writeFileSync(join(dir, "agents", "sdlc-zz-probe.md"), "---\nname: sdlc-zz-probe\n---\nProbe.\n");
    assert.ok(wiringProblems(dir).some((p) => p.startsWith("README Files agent count")));
    mkdirSync(join(dir, "skills", "sdlc-zz-probe"));
    writeFileSync(join(dir, "skills", "sdlc-zz-probe", "SKILL.md"), "---\nname: sdlc-zz-probe\n---\n");
    assert.ok(wiringProblems(dir).some((p) => p.startsWith("README Files skill count")));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("AC-28: a Files count line that cannot be parsed fails", () => {
  const dir = copyPlugin();
  try {
    const file = join(dir, "README.md");
    writeFileSync(file, readFileSync(file, "utf8").replace(/^agents\/ .*$/m, "agents/            five agent definitions"));
    assert.ok(wiringProblems(dir).some((p) => p.startsWith("README Files has no 'agents/")));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("AC-40: site.yml runs on template, script, doc, agent, skill, config and README changes", () => {
  const yml = readFileSync(join(repoRoot, ".github", "workflows", "site.yml"), "utf8");
  const block = yml.match(/pull_request:\n\s+paths:\n((?:\s+- .*\n)+)/)[1];
  const paths = [...block.matchAll(/- "([^"]+)"/g)].map((m) => m[1]);
  for (const p of ["templates/**", "scripts/**", "docs/**", "agents/**", "skills/**", "config/**", "README.md", "site/**"]) {
    assert.ok(paths.includes(p), `site.yml paths lacks ${p}: ${paths}`);
  }
});

test("config models and agents/*.md name the same agents", () => {
  const config = readJson("config", "sdlc.json");
  const agents = names(join(repoRoot, "agents"), (d) => d.name.endsWith(".md")).map((n) => n.replace(/\.md$/, ""));
  assert.deepEqual(Object.keys(config.models).sort(), agents.sort());
});
