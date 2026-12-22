<!-- sdlc:requires {} -->
# 0033. Let the v0.3.0 copy check retire the phase routes by name, and reword the home Phases line

Date: 2026-12-22 · Status: Proposed · Feature: skill-pages · Amends: [0028](0028-allow-named-rewordings-of-v030-baseline-sentences.md) (adds a named route-retirement list and one rewording)

## Context
ADR 0028 pins every v0.3.0 sentence to its page word for word. It allows exceptions only through `BASELINE_REWORDED` (old sentence → replacement), and each new entry needs an ADR. ADR 0031 removes `/phases/` and the eight `/phases/<slug>/` pages and renames the menu label Phases → Skills. So these v0.3.0 sentences lose their page:
- the phase page labels: `Skill`, `Agents, in order`, `Gate`, `All phases`;
- the phase titles and README cell values;
- the `/phases/` intro, `Each phase has a skill, the agents it dispatches and the gate where you decide.`, and its list items;
- the home line `Phases: what each stage does.`;
- the menu label `Phases` on every page.

`BASELINE_REWORDED` cannot cover the menu label. Its check is a substring match, and "Phases" still appears inside the `/pipeline/` diagram label ("Phases 1 to 5 each end at a human gate"), which is out of scope to change. The SKILL.md body text on the old phase pages is still on the new skill pages, and that text must stay pinned.

## Decision
All three additions live in `site/test/copy-page-map.mjs`, each with a code comment that gives its reason. Everything else in ADR 0028 still holds.

1. **`BASELINE_RETIRED`: a route list computed from the README phase rows (`sources.mjs`), never typed by hand.**
   - `/claude-sdlc-agents/phases/` → `/claude-sdlc-agents/skills/`, keep `none`.
   - Each `/claude-sdlc-agents/phases/<slug>/` → `/claude-sdlc-agents/skills/<skill>/`, keep `skill-body`.

   For a retired route, `buildBaseline` keeps only the sentences inside the v0.3.0 `<div class="skill-body">` (keep `skill-body`), or none at all (keep `none`). Part (a) then checks those sentences against the mapped skill page as usual. The page chrome (title, `dl` labels and values, back link, nav, footer) is not required on that route, because every surviving page already pins the same chrome. The README values are still shown on `/pipeline/`, and `pipeline.test` checks them there.
2. **`BASELINE_DROPPED_LABELS = { "Phases": "<reason>" }`.** On any route, the exact segment `Phases` may be missing from the new build. The check also asserts that no `nav[aria-label=Main]` link has the text `Phases`. A wrong drop therefore cannot hide a menu that was never renamed.
3. **`BASELINE_REWORDED` gains one entry:** `Phases: what each stage does.` → `Skills: what each skill does and how to run it.` The replacement lives in `site/index.md`, next to the 0028 Agents line, and has no count.
4. **Shape tests.** The 0028 test that says the shipped map holds exactly one entry becomes:
   - `BASELINE_REWORDED` has exactly these two keys;
   - `BASELINE_DROPPED_LABELS` has exactly `Phases`;
   - `BASELINE_RETIRED` has exactly one entry per README phase row plus `/phases/`.

   Any further entry must change these tests and needs an ADR.
5. **New strings.** All new visible strings go in `copy.yml`:
   - `skills.title` "Skills", which matches the nav label by value;
   - `skills.intro`, a sentence under the existing 20-word `intro` limit;
   - `skills.all` "All skills";
   - `skills.tldr` "TL;DR";
   - `pipeline.open_skill` "Open skill page", which replaces `pipeline.open_phase`.

   Generated source text is allowed only on its own route: the skill name in the `<h1>` and `<title>`, and the `[data-source]` body. On `/skills/` the allowed text is the skill names and README `Does` cells. On each skill page it is that skill's TL;DR (ADR 0032).

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Map each phase page to its skill page with no retirement rule | No new mechanism | The chrome sentences (`Agents, in order`, `All phases`, the phase title) fail part (a). Keeping them on skill pages breaks spec AC-6 (no extra fields) |
| Add every dropped chrome sentence to `BASELINE_REWORDED` | Uses the 0028 mechanism | There is no replacement for a dropped label. "Phases" fails the substring check because of the pipeline diagram label |
| Skip the baseline for `/phases/` routes entirely | Simple | The SKILL.md body text would lose its pin. A silent rendering change would then pass |
| **Named, computed retirement list plus one label drop and one rewording** (chosen) | Body text stays pinned. Each exception is exact, listed in one place and tested for its shape | Three lists in test code for reviewers to watch |

## Consequences
- The copy check still catches any change to the SKILL.md text rendered on skill pages, and any dropped sentence on surviving pages.
- A new README phase row automatically gets a retired-route entry, because the list is computed. That is harmless, because the baseline only holds v0.3.0 routes.
- The later Pipeline epic (renumbering, Inception) may change phase slugs. Retired routes are matched against the baseline routes, so an unmatched computed entry is ignored, not an error. The shape test checks entries against the baseline routes that exist.
