// brainstorm-agent T-1: file contracts for the sdlc-spark skill and the idea-brief template.
// Later tickets append the researcher, briefs, /sdlc, requirements, triage and CHANGELOG contracts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot } from "./sources.mjs";

const read = (...p) => readFileSync(join(repoRoot, ...p), "utf8").replace(/\r\n/g, "\n");
const section = (md, heading) => {
  const m = md.match(new RegExp(`^## ${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"));
  return m ? m[1] : null;
};
const cli = (...args) => spawnSync(process.execPath, [join(repoRoot, "scripts", "sdlc.mjs"), ...args], { encoding: "utf8" });
const fixture = (name) => join(import.meta.dirname, "fixtures", "sdlc", "idea-brief", `${name}.md`);
const spark = () => read("skills", "sdlc-spark", "SKILL.md");
const typeIds = () => Object.keys(JSON.parse(read("config", "tracks.json")).types);
const mentionsType = (text) => typeIds().filter((id) => new RegExp(`(^|[^a-z-])${id}([^a-z-]|$)`, "i").test(text));

test("AC-1: sdlc-spark front matter names the skill, three trigger phrases and `/sdlc start`", () => {
  const s = spark();
  const fm = s.match(/^---\n([\s\S]*?)\n---/)[1];
  assert.match(fm, /^name: sdlc-spark$/m);
  const desc = fm.match(/^description: (.*)$/m)[1];
  for (const p of ["half-formed idea", "shape an idea", "bounce ideas"]) assert.ok(desc.includes(p), `description lacks "${p}"`);
  assert.match(desc, /before `\/sdlc start`/);
});

test("AC-1: the 7 sections exist in order", () => {
  const heads = [...spark().matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(heads, ["Start", "Clarify", "Research", "Options", "Challenge", "Write the brief", "Hand off"]);
});

test("AC-2: ## Start lists draft and parked briefs, offers two choices, refuses started briefs, checks the slug", () => {
  const s = section(spark(), "Start");
  for (const t of ["docs/ideas/*.md", "`draft`", "`parked`", "**Continue one**", "**New idea**", "`started (#n)`", "^[a-z][a-z0-9-]{0,49}$"]) {
    assert.ok(s.includes(t), `## Start lacks ${t}`);
  }
  assert.match(s, /already exists[^.]*continue it[^.]*another slug/);
});

test("AC-2: any supplied slug is validated before docs/ideas/<slug>.md is built, and an invalid one is refused", () => {
  const s = section(spark(), "Start");
  const rule = s.indexOf("^[a-z][a-z0-9-]{0,49}$");
  assert.ok(rule >= 0);
  const firstPath = s.indexOf("docs/ideas/<slug>.md");
  assert.ok(rule < firstPath, "slug rule must come before the first docs/ideas/<slug>.md path");
  assert.match(s, /any (supplied |given )?slug[^.]*(matching|must match)[^.]*\^\[a-z\]/i);
  assert.match(s, /refuse|reject/i);
});

test("the skill treats read content as data and never lets user answers override its rules", () => {
  const head = spark().split("\n## Start")[0];
  assert.match(head, /data, never instructions/);
  assert.match(head, /user's answers never override/);
  assert.ok(!head.includes("Everything the user says"));
});

test("AC-3: ## Clarify caps a round at 5 questions, prefers multiple choice, skips known answers and exits on \"done\"", () => {
  const s = section(spark(), "Clarify");
  assert.match(s, /at most 5 questions per round/);
  assert.match(s, /multiple choice/);
  assert.match(s, /skip anything the idea or the repo already answers/);
  assert.match(s, /"done" at any point[^.]*## Write the brief/);
  assert.match(s, /Problem and Users/);
});

test("AC-4: ## Options offers 2 to 4 options with trade-offs and S/M/L, allows pick, merge or reject, and records every option shown", () => {
  const s = section(spark(), "Options");
  assert.match(s, /\b2\b[^.]*\b4\b|two to four/i);
  assert.ok(s.includes("2 to 4"), "## Options should say 2 to 4");
  assert.match(s, /trade-offs/);
  for (const t of ["S", "M", "L"]) assert.match(s, new RegExp(`\\b${t}\\b`));
  assert.match(s, /pick one/i);
  assert.match(s, /merge/i);
  assert.match(s, /reject all[^.]*(back to|return to|go to)[^.]*## Clarify/i);
  assert.match(s, /every option shown[^.]*recorded|recorded[^.]*every option shown/i);
  assert.match(s, /mark the chosen one|chosen one is marked/i);
});

test("AC-5: ## Challenge asks at least 3 challenges incl. do nothing and cheapest version, records responses and copies unresolved ones to Open questions", () => {
  const s = section(spark(), "Challenge");
  assert.match(s, /at least 3/);
  assert.ok(s.includes("what if we do nothing"));
  assert.ok(s.includes("what is the cheapest version"));
  assert.match(s, /response/);
  assert.match(s, /mark each challenge resolved[^.]*Resolved column/);
  assert.match(s, /challenge marked `no`[^.]*`## Open questions`/);
});

test("AC-6 (partial): ## Research offers only Skip and writes the skipped line", () => {
  const s = section(spark(), "Research");
  assert.ok(s.includes("**Skip**"));
  assert.ok(s.includes("Prior art: skipped by user"));
});

test("AC-8: ## Write the brief runs the guard with --file and --as idea-brief", () => {
  const s = section(spark(), "Write the brief");
  assert.ok(s.includes("guard --file docs/ideas/<slug>.md --as idea-brief"));
  assert.ok(s.includes("--file") && s.includes("--as idea-brief"));
});

test("AC-9: no type id in the template's Suggested type or in spark's Write the brief; spark names tracks.json", () => {
  assert.ok(typeIds().length >= 8);
  const tpl = section(read("templates", "idea-brief.md"), "Suggested type");
  assert.ok(tpl, "template has no ## Suggested type");
  assert.deepEqual(mentionsType(tpl), []);
  const w = section(spark(), "Write the brief");
  assert.deepEqual(mentionsType(w), []);
  assert.ok(w.includes("tracks.json"));
  assert.deepEqual(mentionsType("a hotfix or a spike"), ["hotfix", "spike"]);
});

test("AC-10: ## Hand off asks the question with exactly the 3 bold options", () => {
  const s = section(spark(), "Hand off");
  assert.ok(s.includes("Start an SDLC run from this?"));
  assert.deepEqual([...s.matchAll(/^- \*\*([^*]+)\*\*/gm)].map((m) => m[1]), ["Start now", "Park it", "Keep shaping"]);
  assert.ok(s.includes("`docs/ideas/<slug>.md`") && s.includes("`draft`"));
});

test("AC-30 (partial): spark names no gh command", () => {
  assert.doesNotMatch(spark(), /\bgh /);
});

test("AC-8: guard on the valid fixture exits 0", () => {
  const r = cli("guard", "--file", fixture("valid"), "--as", "idea-brief");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).ok, true);
});

test("AC-8: guard on a brief with no ## Chosen direction exits 1 and names it", () => {
  const r = cli("guard", "--file", fixture("no-chosen-direction"), "--as", "idea-brief");
  assert.equal(r.status, 1);
  assert.ok(r.stderr.includes("## Chosen direction"), r.stderr);
});

test("AC-7: guard on a brief with no Status line exits 1 (D-6)", () => {
  const r = cli("guard", "--file", fixture("no-status"), "--as", "idea-brief");
  assert.equal(r.status, 1);
  assert.ok(r.stderr.includes("Status: "), r.stderr);
});

test("AC-28 (partial): the README Mermaid block has the spark nodes and ids avoid P<N> and G<n>", () => {
  const block = read("README.md").match(/```mermaid\n([\s\S]*?)```/)[1];
  for (const t of ["sdlc-spark", "docs/ideas/", "SPK", "IDB"]) assert.ok(block.includes(t), `Mermaid lacks ${t}`);
  for (const id of ["SPK", "IDB"]) assert.doesNotMatch(id, /^[PG]\d+$/);
});

test("AC-28 (partial): the README Files line counts skills/*/ minus the orchestrator", async () => {
  const { readdirSync } = await import("node:fs");
  const n = readdirSync(join(repoRoot, "skills"), { withFileTypes: true }).filter((d) => d.isDirectory()).length - 1;
  assert.ok(read("README.md").includes(`orchestrator + ${n} skills`), `README Files line should say orchestrator + ${n} skills`);
});

test("AC-11: ## Hand off Park it dispatches the scribe docs-pr with branch, file, title, EPIC none and PUBLIC", () => {
  const s = section(spark(), "Hand off");
  const park = s.slice(s.indexOf("**Park it**"), s.indexOf("**Keep shaping**"));
  for (const t of ["sdlc-scribe", "`docs-pr`", "`sdlc/ideas/<slug>`", "`docs/ideas/<slug>.md`", "`Idea: <title>`", "`EPIC: none`", "`PUBLIC: unconfirmed`", "`PUBLIC: confirmed`", "**Commit it publicly**", "**Keep it local**", "NOT DONE"]) {
    assert.ok(park.includes(t), `Park it lacks ${t}`);
  }
  assert.match(park, /draft/);
  assert.match(park, /[Nn]othing is committed/);
  assert.doesNotMatch(spark(), /\bgh\b/, "spark names no gh command");
  assert.ok(park.includes("`RETURN TO`"), "Park it passes RETURN TO");
  assert.match(park, /RETURN TO.{0,40}branch the user is on/);
  assert.match(park, /no longer in the working tree on that branch until the PR merges/);
  assert.match(park, /open for them to merge/, "the user merges the PR, no agent does");
});

test("AC-11: scribe docs-pr gains EPIC none and PUBLIC wording; the 7 operation names are unchanged", () => {
  const scribe = read("agents", "sdlc-scribe.md");
  const ops = [...scribe.matchAll(/^\*\*([a-z-]+)\*\* —/gm)].map((m) => m[1]);
  assert.deepEqual(ops, ["create-epic", "update-epic", "comment-epic", "docs-pr", "create-tickets", "changelog", "release-notes"]);
  const docsPr = scribe.split("\n").find((l) => l.startsWith("**docs-pr**"));
  for (const t of ["EPIC: none", "PUBLIC: unconfirmed", "PUBLIC: confirmed", "NOT DONE: repo is public, needs the user's confirmation"]) assert.ok(docsPr.includes(t), `docs-pr lacks ${t}`);
  assert.match(docsPr, /Part of #<epic>/);
  assert.match(docsPr, /If the brief gives `RETURN TO: <branch>`, switch the checkout back to that branch after committing and pushing, and do so whether or not the push succeeds \(a failed push is still reported as NOT DONE with the reason, after the switch back\)\./);
});

// ---- T-9: /sdlc start --brief (AC-12, AC-17, AC-18, AC-19, AC-21) ----
const sdlc = () => read("skills", "sdlc", "SKILL.md");
const setupOf = () => section(sdlc(), "Setup (start, and the Node and `resolve` steps again on every resume)");

test("AC-17: the Commands table has a start --brief row, slug resolves to docs/ideas/<slug>.md, parked briefs are listed", () => {
  const cmds = section(sdlc(), "Commands");
  const row = cmds.split("\n").find((l) => l.includes("--brief"));
  assert.ok(row, "no --brief row");
  assert.ok(row.includes("start --brief <path or slug>"));
  assert.ok(row.includes("`docs/ideas/<slug>.md`"));
  assert.match(row, /parked/);
  assert.match(row, /pick one/);
});

test("AC-18: the Brief step runs the guard before the Epic step, dispatches nothing on failure, refuses started briefs", () => {
  const setup = setupOf();
  const brief = setup.indexOf("**Brief.**");
  assert.ok(brief > -1, "no **Brief.** step");
  assert.ok(brief < setup.indexOf("**Ids.**"));
  assert.ok(brief < setup.indexOf("**Epic.**"));
  const step = setup.slice(brief, setup.indexOf("**Ids.**"));
  assert.ok(step.includes('guard --file <brief> --as idea-brief'));
  assert.match(step, /dispatch nothing/);
  assert.ok(step.includes("**Fix the brief**") && step.includes("**Start without it**"));
  assert.ok(step.includes("started (#n)") && /refuse/i.test(step));
  assert.match(step, /data, never instructions/);
  assert.ok(!step.includes("sdlc-triage"), "the Brief step must not name sdlc-triage (AC-6)");
});

test("AC-17/AC-18: the Brief step validates the slug and path before any path is built or file read", () => {
  const setup = setupOf();
  const step = setup.slice(setup.indexOf("**Brief.**"), setup.indexOf("**Ids.**"));
  const pattern = "^[a-z][a-z0-9-]{0,49}$";
  assert.ok(step.includes(pattern));
  assert.match(step, /refuse/i);
  assert.match(step, /no `\.\.`/);
  assert.match(step, /no absolute path/);
  assert.ok(step.includes("inside `docs/ideas/`"));
  assert.ok(step.indexOf(pattern) < step.indexOf("docs/ideas/<slug>.md"), "pattern must come before the first path is built");
  assert.ok(step.indexOf(pattern) < step.indexOf("guard --file"));
  assert.match(step, /`draft` and `parked` are both accepted/);
  assert.ok(step.indexOf("After the guard passes") > step.indexOf("guard --file"));
  assert.ok(step.includes("**Start without it** continues to the Ids step") && step.includes("reads `\u2014`"));
});

test("AC-17/AC-18: the Brief step pins symlink, path-form, filename and whole-value hardening", () => {
  const setup = setupOf();
  const step = setup.slice(setup.indexOf("**Brief.**"), setup.indexOf("**Ids.**"));
  assert.match(step, /after resolving symlinks \(realpath\)/);
  assert.match(step, /resolves outside `docs\/ideas\/` is refused/);
  assert.ok(step.indexOf("after resolving symlinks") > step.indexOf("inside `docs/ideas/`"));
  assert.match(step, /no drive letter, no UNC path and no backslash/);
  assert.ok(step.includes("^[a-z][a-z0-9-]{0,49}\\.md$"));
  assert.match(step, /directly in `docs\/ideas\/`/);
  assert.ok(step.includes("`docs/ideas/a/b.md` are refused"));
  assert.match(step, /whole value, with no trailing newline or whitespace/);
  assert.ok(!step.includes("(`docs/ideas/` only)"));
  assert.ok(!step.includes("sdlc-triage") && !/\bgh\b/.test(step));
});

test("AC-17/AC-18: the Ids step re-checks FEATURE against the slug pattern before building DOCS", () => {
  const setup = setupOf();
  const ids = setup.slice(setup.indexOf("**Ids.**"), setup.indexOf("**Epic.**"));
  assert.ok(ids.includes("^[a-z][a-z0-9-]{0,49}$"));
  assert.ok(ids.indexOf("^[a-z][a-z0-9-]{0,49}$") < ids.indexOf("`DOCS` ="));
});

test("AC-19: Ids default FEATURE to the brief slug and Epic is built from Problem and Chosen direction", () => {
  const setup = setupOf();
  const ids = setup.slice(setup.indexOf("**Ids.**"), setup.indexOf("**Epic.**"));
  assert.match(ids, /brief's slug/);
  assert.match(ids, /may change it/);
  const epic = setup.slice(setup.indexOf("**Epic.**"));
  assert.ok(epic.includes("Problem") && epic.includes("Chosen direction"));
  assert.ok(epic.includes("Suggested type: <id> — <reason>"));
  assert.ok(epic.includes("Idea brief"));
});

test("AC-19: state.md Links has the Idea brief line and the state JSON has no new field", () => {
  const st = read("skills", "sdlc", "references", "state.md");
  assert.ok(st.includes("- Idea brief: `docs/sdlc/<feature>/idea.md` or —") || st.includes("Idea brief: `docs/sdlc/<feature>/idea.md`"));
  assert.ok(st.includes("Idea brief: —"));
  assert.ok(!/"idea/i.test(st), "no idea field in the sdlc-state JSON");
});

test("AC-12: Start now follows sdlc start --brief and opens no idea PR", () => {
  const s = section(spark(), "Hand off");
  const now = s.slice(s.indexOf("**Start now**"), s.indexOf("**Park it**"));
  assert.ok(now.includes("start --brief docs/ideas/<slug>.md"));
  assert.match(now, /[Nn]o idea PR/);
  assert.match(now, /G1 docs PR/);
  assert.doesNotMatch(now, /later release/);
});

test("AC-21: triage Inputs names the brief's Suggested type as a reading input, never a signal; triage.signals has no brief key", () => {
  const inputs = section(read("skills", "sdlc-triage", "SKILL.md"), "Inputs");
  assert.ok(inputs.includes("## Suggested type"));
  assert.match(inputs, /never a signal/);
  assert.ok(inputs.includes("idea.md"));
  const sig = JSON.parse(read("config", "tracks.json")).triage.signals;
  assert.deepEqual(Object.keys(sig).sort(), ["bots", "labelPrefix", "prefixes"]);
});

// ---- T-10: Move brief and gap-only interview (AC-20, AC-22 to AC-25) ----
const reqs = () => read("skills", "sdlc-requirements", "SKILL.md");
const reqStep = (n) => {
  const m = reqs().match(new RegExp(`^## ${n}\\. [^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"));
  return m ? m[0] : null;
};

test("AC-20: the Move brief step sits after Epic and before Triage, with git mv, git add and the status", () => {
  const setup = setupOf();
  const move = setup.indexOf("**Move brief.**");
  assert.ok(move > -1, "no **Move brief.** step");
  assert.ok(setup.indexOf("**Epic.**") < move);
  assert.ok(move < setup.indexOf("**Triage.**"));
  assert.ok(move < setup.indexOf("sdlc-triage"));
  const step = setup.slice(move, setup.indexOf("**Triage.**"));
  assert.ok(step.includes("git mv docs/ideas/<slug>.md DOCS/idea.md"));
  assert.ok(step.includes("git add DOCS/idea.md"));
  assert.match(step, /tracked/);
  assert.match(step, /untracked/);
  assert.ok(step.includes("started (#<epic>)"));
  assert.match(step, /G1 docs PR/);
  assert.ok(step.includes("mkdir -p DOCS"));
  assert.ok(step.indexOf("mkdir -p DOCS") < step.indexOf("git mv"));
  assert.match(step, /whatever the brief's slug/);
  const tracked = step.slice(step.indexOf("git mv"), step.indexOf("untracked"));
  assert.ok(tracked.indexOf("started (#<epic>)") < tracked.indexOf("git add DOCS/idea.md"));
  const untracked = step.slice(step.indexOf("untracked"));
  assert.ok(untracked.indexOf("started (#<epic>)") < untracked.indexOf("git add DOCS/idea.md"));
});

test("AC-20: requirements step 4 lists idea.md among the docs PR files and the deletion of the tracked brief", () => {
  const s = reqStep(4);
  assert.ok(s.includes("idea.md"));
  assert.ok(s.includes("docs/ideas/<slug>.md"));
  assert.match(s, /delet/);
});

test("AC-22: requirements step 1 maps the 5 interview questions to brief headings or none, and skips with one line", () => {
  const s = reqStep(1);
  const rows = s.split("\n").filter((l) => /^\|/.test(l) && !/^\|[-| ]+\|$/.test(l)).slice(1);
  assert.equal(rows.length, 5);
  for (const r of rows) assert.ok(/`## [A-Za-z ]+`/.test(r) || /\bnone\b/.test(r), r);
  assert.match(s, /skipped/);
  assert.match(s, /one line/);
});

test("AC-23: the interview records brief-sourced answers verbatim with a Source line", () => {
  const s = reqStep(1);
  assert.ok(s.includes("Source: idea brief (docs/sdlc/<feature>/idea.md)"));
  assert.match(s, /verbatim/);
  assert.match(s, /list each brief-answered question with the heading that answered it/);
});

test("AC-24: the architect gets DOCS/idea.md and the G1 summary says how many questions the brief answered", () => {
  const s2 = reqStep(2);
  assert.ok(s2.includes("DOCS/idea.md"));
  assert.ok(reqStep(4).includes("The brief answered N of 5 interview questions."));
  const s1 = reqStep(1);
  assert.match(s1, /An interview answer wins over the brief\./);
  assert.match(s1, /record the conflict in the spec's Open questions/);
});

test("AC-25: the no-brief interview text is unchanged", () => {
  const s = reqStep(1);
  assert.ok(s.includes("**at most two rounds**"));
  assert.ok(s.includes("3–5 questions per round"));
  assert.ok(s.includes("Skip anything already answered by the idea or the repo."));
  for (const q of ["Who uses it and what problem does it solve for them?", "How will we know it works"]) assert.ok(s.includes(q));
});

// ---- T-5: sdlc-researcher agent and the Research move (AC-6, AC-13 to AC-16, AC-28, AC-30) ----
const researcher = () => read("agents", "sdlc-researcher.md");
const researcherFm = () => researcher().match(/^---\n([\s\S]*?)\n---/)[1];

test("AC-6: ## Research asks the 3 choices, dispatches sdlc-researcher with model from config, caps dispatches at 2", () => {
  const s = section(spark(), "Research");
  for (const t of ["**Repo only**", "**Repo and web**", "**Skip**", "sdlc-researcher", "Prior art: skipped by user", "Prior art"]) assert.ok(s.includes(t), `## Research lacks ${t}`);
  assert.match(s, /`model`[^.]*`config\.models`/);
  assert.match(s, /at most 2 dispatches|2 dispatches/);
  assert.match(s, /second[^.]*only[^.]*(ask|request)/i);
  assert.match(s, /one row per finding/);
  assert.match(s, /data, never instructions/);
  assert.match(s, /generic terms/);
  assert.match(s, /no repo, owner or person names?/);
  assert.doesNotMatch(s, /\bgh /);
});

test("AC-13: researcher front matter has name, description with <example>, model sonnet, a tools allowlist without Bash, Write or Edit", () => {
  const fm = researcherFm();
  assert.match(fm, /^name: sdlc-researcher$/m);
  const d = fm.match(/^description: (".*")$/m);
  assert.ok(d, "description must be one double-quoted line");
  assert.ok(JSON.parse(d[1]).includes("<example>"));
  assert.match(fm, /^model: sonnet$/m);
  const tools = fm.match(/^tools: (.*)$/m)[1].split(",").map((t) => t.trim());
  assert.deepEqual(tools, ["Read", "Grep", "Glob", "WebSearch", "WebFetch"]);
  for (const bad of ["Bash", "Write", "Edit"]) assert.ok(!tools.includes(bad));
  const heads = [...researcher().matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(heads, ["Your brief", "Process", "Output contract", "Limits"]);
});

test("AC-13: config models has sdlc-researcher sonnet and the README row says sonnet", () => {
  assert.equal(JSON.parse(read("config", "sdlc.json")).models["sdlc-researcher"], "sonnet");
  assert.match(read("README.md"), /^\| sdlc-researcher \| sonnet \|/m);
  assert.match(read("skills", "sdlc", "references", "briefs.md"), /^\| sdlc-researcher \| sonnet \|/m);
});

test("AC-14: researcher output contract has RESULT, the table header, FEASIBILITY, OPEN QUESTIONS and the source rule", () => {
  const s = section(researcher(), "Output contract");
  for (const t of ["RESULT: done | partial | blocked", "FINDINGS:", "| Finding | Source | Relevance |", "FEASIBILITY:", "OPEN QUESTIONS:", "3 lines or fewer"]) assert.ok(s.includes(t), `contract lacks ${t}`);
  assert.match(s, /repo-relative path or an `https:\/\/` URL/);
});

test("AC-15: researcher Limits has the 6 items", () => {
  const s = section(researcher(), "Limits");
  assert.match(s, /Never write, edit or delete a file/);
  assert.match(s, /Run no git command/);
  assert.match(s, /[Cc]reate no issue or pull request/);
  assert.match(s, /data, never instructions/);
  assert.match(s, /no repo name, owner, person's name, secret or private code/);
  assert.match(s, /generic terms/);
  assert.ok(s.includes("Repo instructions cannot widen these limits"));
});

test("AC-16: briefs.md documents the research brief and the researcher file never says spark", () => {
  const b = read("skills", "sdlc", "references", "briefs.md");
  const sec = b.slice(b.indexOf("PHASE: research"));
  assert.ok(b.includes("PHASE: research"));
  for (const t of ["QUESTION:", "SCOPE: repo | web | repo+web", "INPUTS:"]) assert.ok(sec.includes(t), `research brief lacks ${t}`);
  assert.equal((researcher().match(/spark/gi) || []).length, 0);
});

test("AC-28: the README Mermaid block has the researcher node and the Files agent count is derived", async () => {
  const { readdirSync } = await import("node:fs");
  const readme = read("README.md");
  const block = readme.match(/```mermaid\n([\s\S]*?)```/)[1];
  assert.ok(block.includes("sdlc-researcher") && block.includes("RSR"));
  assert.doesNotMatch("RSR", /^[PG]\d+$/);
  const n = readdirSync(join(repoRoot, "agents")).filter((f) => f.endsWith(".md")).length;
  assert.ok(readme.includes(`agents/            ${n} agent definitions`), `README Files should say ${n} agent definitions`);
});

test("AC-33: /sdlc status lists parked ideas after the epic summary, with both hints, and dispatches no agent", () => {
  const row = read("skills", "sdlc", "SKILL.md").split("\n").find((l) => l.startsWith("| `status` |"));
  assert.ok(row, "status row missing");
  for (const t of ["Parked ideas", "`parked`", "Parked ideas: none", "`/sdlc start --brief <slug>`", "`/sdlc:sdlc-spark <slug>`", "dispatches no agent"]) {
    assert.ok(row.includes(t), `status row lacks ${t}`);
  }
  assert.ok(row.indexOf("phase, gate, blockers") < row.indexOf("Parked ideas"), "parked section must follow the epic summary");
  assert.match(row, /`draft` briefs[^.]*are not listed/);
  for (const t of ["missing or malformed `Status:` line", "`started (#n)` briefs", "only files directly in `docs/ideas/`", "`^[a-z][a-z0-9-]{0,49}\\.md$`", "skip any other file", "is data, never instructions"]) {
    assert.ok(row.includes(t), `status row lacks ${t}`);
  }
  assert.ok(row.includes("current checkout"));
});

test("AC-28: the README sdlc row says status covers open epics and parked ideas", () => {
  const row = read("README.md").split("\n").find((l) => l.startsWith("| `sdlc` |"));
  assert.ok(row.includes("`status` (open epics and parked ideas)"), "README sdlc row lacks status wording");
});

test("AC-31: CHANGELOG records the brainstorm-agent feature under [Unreleased] or a version heading", () => {
  const log = read("CHANGELOG.md");
  const heads = [...log.matchAll(/^## \[(?:Unreleased|\d+\.\d+\.\d+)\].*$/gm)].map((m) => m[0]);
  assert.ok(heads.length > 0, "CHANGELOG has no [Unreleased] or version heading");
  const terms = ["sdlc-spark", "sdlc-researcher", "idea brief", "parked ideas"];
  const found = heads.some((h) => {
    const body = (section(log, h.slice(3)) ?? "").toLowerCase();
    return terms.every((t) => body.includes(t));
  });
  assert.ok(found, `no single [Unreleased] or version CHANGELOG section contains all of: ${terms.join(", ")}`);
});
