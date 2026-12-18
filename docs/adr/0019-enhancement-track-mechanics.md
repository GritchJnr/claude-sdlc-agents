# 0019. Run the Enhancement track with ACs on the epic, a conditional design step, a `[Unreleased]` changelog entry and a ticket-scoped sign-off

Date: 2026-12-18 · Status: Proposed · Feature: work-types-and-tracks

## Context
At G1 the user made UC3 Enhancement `available` in run 1 (AC-51 to AC-56). The track has no spec or plan gate, a design step only when ADR-worthy, a batched release and a light sign-off, and it still runs the full core loop. Some mechanics were left to design. The user accepted all five choices below on 2026-12-18:
- where the ACs live;
- how "batched" is recorded;
- how the verifier narrows its scope;
- what a contract breach does.

AC-47 keeps tracker writes in the scribe's existing operations. This repo has both a Keep a Changelog `CHANGELOG.md` and a README `## Changelog` bullet list that the site reads.

## Decision
1. **ACs.** After G0 the architect fills the `ticket-acs` template and returns the table. The scribe posts it on the epic with `comment-epic`, starting `Acceptance criteria:`. The epic is the run's single ticket (`tickets: {"T-1": {"issue": <epic>}}`). No `spec.md`, `plan.md` or ACs file is written. The implementer copies the table into the PR body, and the PR says `Part of #<epic>`, not `Closes`.
2. **Design check.** The `design-check` step evaluates `conditions.adr-worthy`. The architect answers each of the 4 questions yes or no, with a reason. Any `yes` runs `sdlc-design` (design.md, ADRs, G2). If all are `no`, the scribe posts `Design: skipped — not ADR-worthy` with the 4 answers.
3. **Batched release.** The PR adds its entry under `## [Unreleased]` in the repo's changelog file (`CHANGELOG.md` here). It makes no version bump or tag. The step posts `Release: batched with the next release`. The next `sdlc-release` on any track moves every `[Unreleased]` entry into the new version, and in this plugin also adds the README bullet.
4. **Light sign-off.** `sdlc-verifier` gets `SCOPE: ticket-acs` with the epic's AC comment as input. It verifies only those ACs and marks NFRs, design conformance, release and `## CI` as `n/a — light sign-off`. CI is still enforced at G4, and G5 still needs the user.
5. **Contract breach.** If design was skipped and the spec reviewer finds a new dependency, service, data store or public interface, it returns `VERDICT: reclassify`, and the run goes back to G0 (AC-15). If the user keeps `enhancement`, the run returns to `design-check` with the condition forced to `yes`. After G2 it resumes the loop at spec review.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **ACs on the epic** (chosen) | One place. Tracker-agnostic through `comment-epic`. No docs PR or gate | ACs aren't a file in git. The PR body copy is the in-repo record |
| `DOCS/acs.md` via a docs PR | Versioned in git | Adds a PR and merge, close to the spec gate UC3 avoids |
| **`CHANGELOG.md` `[Unreleased]`** (chosen) | The Keep a Changelog standard. The file already exists | None for this repo. Spec AC-54 was edited after G1 to match |
| README `## Unreleased` h2 | Matches the spec wording | Splits the README `## Changelog` section the site and readers rely on |
| A state flag for batched work | Easy to query | AC-54 rules out a new state field |

## Consequences
- All five items are decided (design.md Decisions, spec.md `## Changes after G1`). AC-52, AC-54 and AC-56 were edited to match.
- `sdlc-release` must handle an empty `[Unreleased]` section and keep the heading for the next batch.
- `sdlc-verifier` and `templates/signoff.md` document both scopes. `briefs.md` gains `SCOPE`.
- Work too large for one ticket is caught by the `size-over-limit` disqualifier at G0 and moved to Feature.
