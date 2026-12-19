# 0024. Number epics sequentially, claim the number by creating its label, and scope tickets as `E<n>-T<m>`

Date: 2026-12-19 · Status: Proposed · Feature: epic-ticket-ids

## Context
Every run numbers its tickets from `T-1`, so this repo has several `T-1` issues and `T-n` names no single ticket. The user wants sequential epic IDs (`E-1`, `E-2`, …) in creation order, and ticket IDs `E<n>-T<m>` in titles, labels, state, branches and PRs (spec US-1, US-2). The plugin keeps no store of its own. GitHub issues and labels are its state (ADR 0014 keeps the script free of the network outside `backfill --apply`). Two runs can start epics at the same time (AC-3). Other repos already have unnumbered epics in flight (AC-2, AC-21).

## Decision
1. **The next number** is one more than the highest `n` in numbered epic titles (`E-<n>: `) and `epic:E-<n>` labels. Gaps are never filled. A label keeps its number reserved after its issue is deleted. `next-epic` computes it from a snapshot.
2. **Claiming the number.** The scribe creates `epic:E-<n>` without `--force` before it creates the issue. GitHub refuses a second label with the same name, so the label works as the lock. On a clash the scribe re-snapshots and retries, up to 3 times.
3. **Ticket IDs** are `E<n>-T<m>`, where `m` counts within the epic. The branch form is `e<n>-t<m>`.
4. **Legacy mode.** While any epic is unnumbered, `next-epic` refuses (AC-2). Unnumbered epics keep `T-<m>` until the backfill numbers them (AC-21).

## Options considered
| Option | Pros | Cons |
|---|---|---|
| **Max of titles and labels + 1, label-first claim** (chosen) | Sequential as asked. No extra store. The claim is atomic on GitHub. Deleted numbers stay reserved through the label | A retry loop in the scribe. Labels must not be deleted by hand |
| Use the issue number (`E-94`) | Unique without allocation, so no race | Not sequential, which the user rejected in Round 1. Long, sparse IDs |
| Count the `sdlc:epic` issues | Trivial | Reuses numbers after a delete. Breaks as soon as one epic is renamed or removed |
| Counter file committed in the repo | Visible in git | Needs a commit before the epic exists. Races between runs on different branches |
| Repository variable through the API | Central counter | Needs admin scope. Read-modify-write is not atomic. Adds a network write outside the backfill |

## Consequences
- The epic title loses the `Epic:` word, because the `E-` prefix carries it. The label `epic:E-<n>` lets the owner filter issues and PRs by epic.
- A repo with unnumbered epics must run the backfill once before it can start a new epic. Old runs keep working in legacy mode meanwhile.
- Repo overrides of `templates/plan.md` must switch their headings to `### E<n>-T<m>:`, or the guard (AC-5) fails them. This and the backfill-before-new-epic rule ship in the minor release 0.5.0 and are listed in its release notes' `## Upgrade notes` (AC-25).
- Epic #58 (pluggable trackers) will need an equivalent claim for non-GitHub trackers. This ADR covers GitHub only.
