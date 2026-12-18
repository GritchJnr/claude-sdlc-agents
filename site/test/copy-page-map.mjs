// AC-21(a): where each v0.3.0 page's text must still appear in the new build.
// A page maps to itself unless listed here. A list means "all that exist" (at least one
// must). T-8 updates this one structure when the walkthrough moves.
export const PAGE_MAP = {
  "/claude-sdlc-agents/walkthrough/": [
    "/claude-sdlc-agents/walkthrough/",
    "/claude-sdlc-agents/walkthrough/pages-showcase/",
  ],
};

// Data files copied from the head checkout over the v0.3.0 tree before the baseline build.
// The baseline is v0.3.0 templates on current data (ADR 0012); the run walkthrough data
// changed after v0.3.0 (gates passed, artefacts linked), and that is data, not copy.
// T-8 updates this list when the walkthrough data moves. Missing files are skipped.
export const BASELINE_DATA_OVERLAY = ["_data/walkthrough.yml"];
