import { phaseRows } from "./sources.mjs";

// AC-21(a): where each v0.3.0 page's text must still appear in the new build.
// A page maps to itself unless listed here. A list means "all that exist" (at least one
// must). T-8 moved the walkthrough: v0.3.0's /walkthrough/ is now the index plus the
// pages-showcase run page, and text must be found on the union of the two.
export const PAGE_MAP = {
  "/claude-sdlc-agents/walkthrough/": [
    "/claude-sdlc-agents/walkthrough/",
    "/claude-sdlc-agents/walkthrough/pages-showcase/",
  ],
};

// Pages allowed to have no text segments in the v0.3.0 baseline. Empty on purpose.
export const BASELINE_ZERO_TEXT_PAGES = [];

// Walkthrough data (plan D-1) is allowed text on these routes only (prefix match).
export const WALKTHROUGH_ROUTE_PREFIX = "/claude-sdlc-agents/walkthrough/";

// Doc pages (T-15, ADR 0013). On these routes the generated body ([data-source]) and the h1/title taken from
// it are source text, not copy; every other string must be in copy.yml or the baseline (AC-30(b)).
export const DOC_ROUTE_PREFIX = "/claude-sdlc-agents/docs/";

// The baseline is v0.3.0's own data file with ONLY these fields filled in from head (ADR 0012):
// they were empty at the tag and the run has since progressed (gate passed, artefact linked).
// T-15 (AC-28): an artefact `url` that v0.3.0 held as a GitHub blob URL of a document that is now a doc page
// may be its site route instead; test/doc-routes.mjs (blobToRoute) is the one place that mapping lives.
// Lists match by position. Every other leaf must be identical between v0.3.0 and head, so
// gate names, ids and artefact labels cannot drift. T-8 moved the file (BASELINE_HEAD_FILE) and
// allows exactly the keys it added (BASELINE_ADDED_KEYS); they are dropped before comparing.
export const BASELINE_FILL = {
  "_data/walkthrough.yml": { gates: ["passed"], artefacts: ["url"] },
};

// Where v0.3.0's "_data/walkthrough.yml" lives at head (ADR 0010), and the only keys added to it.
export const BASELINE_HEAD_FILE = { "_data/walkthrough.yml": "_data/walkthrough/pages-showcase.yml" };
export const BASELINE_ADDED_KEYS = { top: ["feature", "epic"], artefacts: ["gate"] };

// The ONE named exception to AC-21(a) (ADR 0028, which supersedes ADR 0012): "every v0.3.0 sentence is still on its page word for word".
// Maps an exact v0.3.0 sentence to its exact replacement. Reason: the home page's Agents line said "the five
// specialists"; the brainstorm-agent feature (epic #116) added a sixth agent, sdlc-researcher, so the count
// must not be hard-coded. Empty otherwise on purpose; keep it minimal. Each entry needs a reason here.
// The check (rewordedProblems in helpers.mjs) requires the replacement present AND the old sentence absent,
// so an entry cannot hide a deletion, and (b) allows the replacement only on pages whose baseline had the old one.
export const BASELINE_REWORDED = {
  "Agents: the five specialists and the model each runs on.": "Agents: the specialists and the model each runs on.",
  // ADR 0033 (skill-pages): the home Explore line moved from Phases to Skills; the replacement has no count.
  "Phases: what each stage does.": "Skills: what each skill does and how to run it.",
};

// ADR 0033: v0.3.0 labels that may be missing from the new build on any route, each with its reason.
// "Phases" was the menu label; the menu link is now "Skills". The check (copy.test) also asserts that no
// nav[aria-label=Main] link has the text "Phases", so a menu that was never renamed cannot hide behind this.
export const BASELINE_DROPPED_LABELS = {
  "Phases": "the menu label became Skills when /phases/ was replaced by /skills/ (ADR 0033)",
};

// ADR 0033: v0.3.0 routes that no longer exist. Computed from the README phase rows, never typed by hand.
// `to` is the page that now carries the text. `keep: "skill-body"` keeps only the sentences inside the v0.3.0
// <div class="skill-body"> (the SKILL.md text), which must still be on the skill page; `keep: "none"` keeps nothing.
// The page chrome (title, field labels and values, back link) is not required: every surviving page pins its own chrome.
export const BASELINE_RETIRED = {
  "/claude-sdlc-agents/phases/": { to: "/claude-sdlc-agents/skills/", keep: "none" },
  ...Object.fromEntries(phaseRows.map((p) => [`/claude-sdlc-agents/phases/${p.slug}/`, { to: `/claude-sdlc-agents/skills/${p.skill}/`, keep: "skill-body" }])),
};
