# Interview notes: epic-ticket-ids

Epic: #94 · Date: 2026-12-19

## The idea (user's words)

> when creating tickets, I see we have T for task for the tasks but I would like an epic id if they are being created in Github like E-1 etc and then it could be E1-T1 so then we can track the tasks for the epics.

Not covered by any existing epic (#3, #34, #58, #62 checked). Epic #58 (Pluggable ticket trackers) is the nearest neighbour but is about which tracker is used, not the ID format.

## Round 1

**Where does the epic number come from?**
Sequential count per repo: E-1, E-2, E-3… in creation order, counted from existing `sdlc:epic` issues.

**Where should the new IDs show up?** (all selected)
- Issue titles: epic `E-5: …`, tickets `E5-T1: …`
- Docs and state: plan.md headings, the epic's Tickets table and the `sdlc-state` JSON keys use `E5-T1`
- Branches and PRs: branch `sdlc/<feature>/e5-t1-<slug>`, PR titles `E5-T1: …`
- Labels: an `epic:E-5` label on the epic and all its tickets, for filtering in GitHub

**Existing epics and their T-n tickets?**
Full backfill.

**Tickets tracked outside GitHub (epic #58)?**
GitHub only for now; #58 picks it up later for other trackers.

## Round 2

**Backfill: which existing artifacts are rewritten?** (all selected)
- Issue titles + labels: epics #3, #34, #58, #62 get E-1…E-4 titles; all their ticket issues (open and closed) renamed `En-Tm` and labelled `epic:E-n`
- Epic bodies and state: Tickets tables and `sdlc-state` JSON keys in old epics rewritten (T-5 → E4-T5) so in-flight #62 resumes on the new scheme
- Merged PR titles renamed too. Branch names can't change after merge, so they stay `t-n`
- Old docs: `T-n` → `En-Tn` in `docs/sdlc/*/plan.md`, `design.md`, `signoff.md` etc. of past runs

**How is the backfill run?**
A subcommand in `scripts/sdlc.mjs` that prints planned renames (dry run), then applies them with `--apply`. Repeatable and reviewable.

**Epic title format?**
`E-5: Epic-scoped ticket IDs`: drop the `Epic:` word, the E- prefix already says it.

**Numbering order for existing epics?**
By creation order: #3 = E-1, #34 = E-2, #58 = E-3, #62 = E-4, #94 (this epic) = E-5.

## Context noted by the orchestrator

- Ticket ID format today is defined in: `agents/sdlc-architect.md` (plan tickets `T-1`…), `agents/sdlc-scribe.md` (`create-epic`, `create-tickets` titles `T-<n>: …`, TICKET MAP), `agents/sdlc-implementer.md` (branch `sdlc/<feature>/t-<n>-<slug>`, PR title `T-<n>: …`), `agents/sdlc-reviewer.md`, `skills/sdlc/SKILL.md`, `skills/sdlc/references/state.md` (`tickets` keys), `skills/sdlc-plan`, `skills/sdlc-build`, `skills/sdlc-review`, `templates/plan.md`.
- `scripts/sdlc.mjs` already exists (config/tracks layering); the backfill subcommand would live there.
- The showcase site (`site/`) reads past run docs and walkthrough data; rewriting old docs may change what the site shows and must keep its tests passing.
- The owner verifies only in CI and on the deployed site (no local Ruby).

## Round 3: the architect's open questions on the first spec draft

**Rewrite T-n in `docs/adr/*.md`, `site/README.md` and `site/test` comments too?**
Yes, rewrite them too: every T-n reference in the repo moves to En-Tm.

**How does `backfill --apply` make the GitHub changes?**
The script runs `gh` itself; a new ADR amends ADR 0014 for this one subcommand.

**Should PRs also get the `epic:E-n` label?**
Yes, label PRs too, both new ticket PRs and backfilled ones.

## Round 4: the architect's open questions on the design (after G1)

**Epic #96 (Site polish, created after #94): include in the backfill?**
Include as E-6. It is backfilled with its tickets and docs, and paused until the backfill runs, like #62.

**AC-22 expected E4-T5 `building`, but T-5 has since merged. Reword?**
Yes: the check is "state as found at backfill time, with keys renamed and values unchanged".

**Repos overriding the plan template with `### T-` headings would fail the plan guard after upgrading. How does 0.5.0 handle it?**
Flag it in an "Upgrade notes" section of the release notes; keep the minor bump (0.5.0).

**Shared `state` command with #62's T-6: output `{state, epicId, legacy}`, with T-6 reading `.state`?**
Yes. Record it as a cross-run dependency; whichever builds first defines it and the other adapts.
