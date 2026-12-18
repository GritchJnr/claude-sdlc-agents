// AC-21(a): where each v0.3.0 page's text must still appear in the new build.
// A page maps to itself unless listed here. A list means "all that exist" (at least one
// must). T-8 updates this one structure when the walkthrough moves.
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

// NOTE for T-8: the "/walkthrough/" entry in PAGE_MAP above is an "at least one of" list.
// T-8 must turn it into the exact list of pages the walkthrough becomes.

// The baseline is v0.3.0's own data file with ONLY these fields filled in from head (ADR 0012):
// they were empty at the tag and the run has since progressed (gate passed, artefact linked).
// Lists match by position. Every other leaf must be identical between v0.3.0 and head, so
// gate names, ids and artefact labels cannot drift. T-8 widens this on purpose.
export const BASELINE_FILL = {
  "_data/walkthrough.yml": { gates: ["passed"], artefacts: ["url"] },
};
