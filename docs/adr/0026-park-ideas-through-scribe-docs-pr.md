# 0026. Park an idea through the scribe's existing `docs-pr`, with a public-repo stop the user must clear

Date: 2026-12-19 · Status: Proposed · Feature: brainstorm-agent

## Context
**Park it** must commit only `docs/ideas/<slug>.md` on `sdlc/ideas/<slug>` and open a PR `Idea: <title>` with no `Part of #<epic>` line, through the scribe's existing `docs-pr` (D-1, AC-11). No new scribe operation, and the spark skill names no `gh` command (AC-11, tracker-agnostic intent of #58 and #62 AC-47). Before the PR the user must be told if the repo is public and confirm, or the brief stays local (D-3). Today `docs-pr` always writes `Part of #<epic>` and branches from wherever the checkout is. Only the scribe talks to the tracker, so only the scribe can learn the repo's visibility.

## Decision
Spark dispatches `sdlc-scribe` with `docs-pr` and these brief items:

| Item | Value |
|---|---|
| `BRANCH` | `sdlc/ideas/<slug>`, created from the default branch (reused and updated if it exists) |
| `FILES` | `docs/ideas/<slug>.md` only |
| `TITLE` | `Idea: <title>` |
| `EPIC` | `none`: the PR body is the one-line summary, with no `Part of` line |
| `PUBLIC` | `unconfirmed` on the first dispatch, `confirmed` after the user agrees |
| `RETURN TO` | the branch the user was on |

Three sentences are added to the `docs-pr` paragraph in `agents/sdlc-scribe.md`; the list of operation names stays the same:
1. "Leave out the `Part of #<epic>` line when the brief gives `EPIC: none`."
2. "If the brief says `PUBLIC: unconfirmed` and the repo is public, commit nothing and report `NOT DONE: repo is public, needs the user's confirmation`."
3. "If the brief gives `RETURN TO: <branch>`, switch the checkout back to that branch after committing and pushing, whether or not the push succeeds (a failed push is still reported as NOT DONE with the reason, after the switch back)."

Spark then asks **Commit it publicly** or **Keep it local**. Confirm re-dispatches with `PUBLIC: confirmed`. Keep local sets the brief back to `draft` (ADR 0025) and nothing is committed. A private repo gets one dispatch. The user merges the PR.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **`docs-pr` with `EPIC: none` and a `PUBLIC` precondition** (chosen) | Meets D-1 and AC-11. Visibility is checked where the tracker access already is. Spark stays free of `gh` | Up to 2 scribe dispatches (haiku) in a public repo. The scribe gains one conditional |
| Spark runs `gh repo view` itself | One dispatch | Breaks AC-11 ("no `gh` in the skill") and ties the skill to GitHub |
| Always ask "this may be public" without checking | No scribe change for visibility | The user isn't told the fact AC-11 asks for, and private-repo users get a needless prompt |
| New `idea-pr` operation | Clean separation | Rejected at G1 (D-1) |

## Consequences
- The scribe's checkout returns to the user's branch, so the committed brief is no longer in the working tree there. It reappears after the PR merges and the user pulls. Spark says so in one line. This also avoids an "untracked file would be overwritten" error on the next pull.
- A re-park after **Keep shaping** updates the same branch and PR (`docs-pr` already opens or updates).
- `docs-pr` callers that pass an epic see no change. The wiring and scribe tests check that the operation names are unchanged.
