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

// The baseline is v0.3.0's own data file with ONLY these fields filled in from head (ADR 0012):
// they were empty at the tag and the run has since progressed (gate passed, artefact linked).
// Lists match by position. Every other leaf must be identical between v0.3.0 and head, so
// gate names, ids and artefact labels cannot drift. T-8 moved the file (BASELINE_HEAD_FILE) and
// allows exactly the keys it added (BASELINE_ADDED_KEYS); they are dropped before comparing.
export const BASELINE_FILL = {
  "_data/walkthrough.yml": { gates: ["passed"], artefacts: ["url"] },
};

// Where v0.3.0's "_data/walkthrough.yml" lives at head (ADR 0010), and the only keys added to it.
export const BASELINE_HEAD_FILE = { "_data/walkthrough.yml": "_data/walkthrough/pages-showcase.yml" };
export const BASELINE_ADDED_KEYS = { top: ["feature", "epic"], artefacts: ["gate"] };
