import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot } from "./sources.mjs";

// T-4 (C15): each row of the skill generator contract fails the build loudly.
// Every case builds a throwaway copy of the sources; skill folders it adds are
// named sdlc-zz-*. `pre(dir)` edits the copy before the build. With `track`, the
// copy is committed first and `post(dir)` runs after that commit, so git status
// shows what a contributor would have to change under site/.
const T = { timeout: 300000 };
const TLDR = "site/_data/skill-tldr.yml";

function git(dir, ...args) {
  return spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: dir, encoding: "utf8" });
}
const read = (dir, rel) => readFileSync(join(dir, rel), "utf8");
const write = (dir, rel, text) => { mkdirSync(join(dir, rel, ".."), { recursive: true }); writeFileSync(join(dir, rel), text); };
const addSkill = (dir, name, fm = `name: ${name}\ndescription: A probe skill.`) =>
  write(dir, `skills/${name}/SKILL.md`, `---\n${fm}\n---\n\n# ${name}\n\nBody.\n`);
const addRow = (dir, name) =>
  write(dir, "README.md", read(dir, "README.md").replace("## Skills\n\n| Skill | Used by | Does |\n|---|---|---|\n",
    `## Skills\n\n| Skill | Used by | Does |\n|---|---|---|\n| \`${name}\` | probe | does a probe thing |\n`));
const addTldr = (dir, name) => write(dir, TLDR, read(dir, TLDR) + `${name}: A probe skill in one line.\n`);
const setTldr = (dir, fn) => write(dir, TLDR, fn(read(dir, TLDR)));

function build({ pre = () => {}, post, track = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sdlc-skills-"));
  try {
    for (const d of [".claude-plugin", "config", "skills", "agents"]) cpSync(join(repoRoot, d), join(dir, d), { recursive: true });
    cpSync(join(repoRoot, "README.md"), join(dir, "README.md"));
    mkdirSync(join(dir, "site"));
    for (const f of ["_config.yml", "Gemfile", "Gemfile.lock", "index.md"]) cpSync(join(repoRoot, "site", f), join(dir, "site", f));
    for (const d of ["_plugins", "_layouts", "_includes", "_data", "assets", "skills", "agents"]) {
      cpSync(join(repoRoot, "site", d), join(dir, "site", d), { recursive: true });
    }
    pre(dir);
    if (track) {
      git(dir, "init", "-q");
      git(dir, "add", "-A");
      git(dir, "commit", "-q", "-m", "base");
    }
    if (post) post(dir);
    const r = spawnSync("bundle", ["exec", "jekyll", "build", "--destination", "_site/claude-sdlc-agents"],
      { cwd: join(dir, "site"), encoding: "utf8", env: { ...process.env, BUNDLE_GEMFILE: join(repoRoot, "site", "Gemfile") } });
    const out = (r.stdout || "") + (r.stderr || "");
    // Read output eagerly: the copy is removed when this function returns.
    const out_dir = join(dir, "site", "_site", "claude-sdlc-agents");
    const pages = {};
    for (const p of ["skills/index.html"]) { try { pages[p] = readFileSync(join(out_dir, p), "utf8"); } catch { pages[p] = ""; } }
    const found = {};
    for (const p of ["skills/sdlc-zz-new/index.html", "skills/sdlc-zz-empty/index.html"]) found[p] = existsSync(join(out_dir, p));
    const page = (p) => pages[p];
    const exists = (p) => found[p];
    const status = track
      ? git(dir, "status", "--porcelain", "--", "site", ":!site/_site", ":!site/.jekyll-cache").stdout.trim()
      : "";
    return { status: r.status, out, page, exists, gitStatus: status };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function fails(opts, ...patterns) {
  const r = build(opts);
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /sdlc_sources:/);
  for (const p of patterns) assert.match(r.out, p);
}

// ---- AC-9, NFR-5: a new skill needs a folder, a README row and one TL;DR line ----
test("AC-9: a new skill adds one card and a page, and only the TL;DR file changes under site/", T, () => {
  const control = build();
  assert.equal(control.status, 0, control.out);
  const before = (control.page("skills/index.html").match(/class="card"/g) || []).length;
  const r = build({
    track: true,
    pre: (dir) => { addSkill(dir, "sdlc-zz-new"); addRow(dir, "sdlc-zz-new"); },
    post: (dir) => addTldr(dir, "sdlc-zz-new"),
  });
  assert.equal(r.status, 0, r.out);
  assert.equal((r.page("skills/index.html").match(/class="card"/g) || []).length, before + 1);
  assert.ok(r.exists("skills/sdlc-zz-new/index.html"));
  assert.equal(r.gitStatus, "M site/_data/skill-tldr.yml");
});

test("folders without SKILL.md and plain files in skills/ are ignored", T, () => {
  const r = build({ pre: (dir) => {
    mkdirSync(join(dir, "skills", "sdlc-zz-empty"));
    write(dir, "skills/notes.txt", "plain file\n");
  } });
  assert.equal(r.status, 0, r.out);
  assert.ok(!r.exists("skills/sdlc-zz-empty/index.html"));
});

// ---- AC-10: a bad SKILL.md names its file ----
test("AC-10: a SKILL.md with no front matter names skills/<name>/SKILL.md", T, () => {
  fails({ pre: (dir) => {
    write(dir, "skills/sdlc-zz-bad/SKILL.md", "# No front matter\n");
    addRow(dir, "sdlc-zz-bad"); addTldr(dir, "sdlc-zz-bad");
  } }, /skills\/sdlc-zz-bad\/SKILL\.md/);
});

test("AC-10: a SKILL.md with invalid YAML names skills/<name>/SKILL.md", T, () => {
  fails({ pre: (dir) => {
    addSkill(dir, "sdlc-zz-bad", "description: [unclosed\nname: x: y");
    addRow(dir, "sdlc-zz-bad"); addTldr(dir, "sdlc-zz-bad");
  } }, /skills\/sdlc-zz-bad\/SKILL\.md/);
});

test("AC-10: a SKILL.md with an empty description names skills/<name>/SKILL.md", T, () => {
  fails({ pre: (dir) => {
    addSkill(dir, "sdlc-zz-bad", 'name: sdlc-zz-bad\ndescription: ""');
    addRow(dir, "sdlc-zz-bad"); addTldr(dir, "sdlc-zz-bad");
  } }, /skills\/sdlc-zz-bad\/SKILL\.md/, /description/);
});

// ---- AC-11: bad folder names and route clashes name the directory ----
test("AC-11: a folder named 'Bad Name' fails, naming the directory", T, () => {
  fails({ pre: (dir) => { addSkill(dir, "Bad Name"); addRow(dir, "Bad Name"); addTldr(dir, "Bad Name"); } },
    /skills\/Bad Name/, /folder name must match/);
});

test("AC-11: a page already at /skills/<name>/ fails, naming the directory", T, () => {
  fails({ pre: (dir) => write(dir, "site/skills/sdlc-plan.md", "---\nlayout: default\ntitle: Clash\npermalink: /skills/sdlc-plan/\n---\nClash.\n") },
    /skills\/sdlc-plan/, /already taken/);
});

// ---- AC-23: the TL;DR file ----
test("AC-23: a skill with no TL;DR entry names the skill and _data/skill-tldr.yml", T, () => {
  fails({ pre: (dir) => setTldr(dir, (t) => t.replace(/^sdlc-plan:.*\n/m, "")) }, /_data\/skill-tldr\.yml/, /sdlc-plan/, /no entry/);
});

test("AC-23: a blank TL;DR entry names the skill and _data/skill-tldr.yml", T, () => {
  fails({ pre: (dir) => setTldr(dir, (t) => t.replace(/^sdlc-plan:.*$/m, 'sdlc-plan: "  "')) }, /_data\/skill-tldr\.yml/, /sdlc-plan/, /blank/);
});

test("AC-23: a non-string TL;DR entry names the skill and _data/skill-tldr.yml", T, () => {
  fails({ pre: (dir) => setTldr(dir, (t) => t.replace(/^sdlc-plan:.*$/m, "sdlc-plan: 42")) }, /_data\/skill-tldr\.yml/, /sdlc-plan/, /not a string/);
});

test("AC-23: an orphan TL;DR key names the key and _data/skill-tldr.yml", T, () => {
  fails({ pre: (dir) => addTldr(dir, "sdlc-zz-orphan") }, /_data\/skill-tldr\.yml/, /sdlc-zz-orphan/);
});

test("AC-23: a missing TL;DR file names _data/skill-tldr.yml", T, () => {
  fails({ pre: (dir) => rmSync(join(dir, TLDR)) }, /_data\/skill-tldr\.yml/, /missing/);
});

test("AC-23: a TL;DR file that is not a mapping names _data/skill-tldr.yml", T, () => {
  fails({ pre: (dir) => write(dir, TLDR, "- one\n- two\n") }, /_data\/skill-tldr\.yml/, /not a mapping/);
});

// ---- README join and phase rows ----
test("a skill folder with no README Skills row names README.md and the skill", T, () => {
  fails({ pre: (dir) => { addSkill(dir, "sdlc-zz-norow"); addTldr(dir, "sdlc-zz-norow"); } },
    /README\.md/, /table 'skills'/, /sdlc-zz-norow/);
});

test("a README Skills row with no folder names README.md and the skill", T, () => {
  fails({ pre: (dir) => addRow(dir, "sdlc-zz-nofolder") }, /README\.md/, /table 'skills'/, /sdlc-zz-nofolder/);
});

test("a README phase row naming a skill with no page names README.md, the phase and the skill", T, () => {
  fails({ pre: (dir) => write(dir, "README.md", read(dir, "README.md").replace("| 1 Requirements | `sdlc-requirements` |", "| 1 Requirements | `sdlc-zz-ghost` |")) },
    /README\.md/, /Requirements/, /sdlc-zz-ghost/);
});
