# Scrub report: pages-showcase

Run: `claude-sdlc-agents--pages-showcase` · Epic: #3 · Covers AC-17 to AC-20

The patterns are read from the local, git-ignored file `.sdlc/scrub-patterns.txt`. They are never written into the repo, issues or PRs. The commands are S1–S4 from `design.md` (Security → Pre-public scrub), and they are run exactly as written.

## Before going public (2026-12-16)

The repo was made public on 2026-12-16 at about 10:53 UTC. These checks ran just before that:

| Check | When (UTC) | Result |
|---|---|---|
| S1: history grep, all refs | 2026-12-16 ~10:53 | 0 matches |
| S2: author/committer email allow-list | 2026-12-16 (architect pre-check during design) | 0 violations |
| S3: `.code-review-graph` never tracked | 2026-12-16 (architect pre-check during design) | 0 commits |
| S4: issue/PR titles, bodies, comments, reviews | 2026-12-16 ~10:53 | 0 matches |

Note: one earlier docs commit (`12e895a`, on the closed PR #4) quoted the pattern list. It was amended away before going public, so it is unreachable from any branch. GitHub still serves it by SHA and from PR #4's timeline. The user accepted this when choosing to close PR #4 and open #5.

## Recorded run (ORCH-1)

Repo at `main` @ `056929f`, run at 2026-12-16T11:08:42Z.

| Check | AC | Command | Count | Matches |
|---|---|---|---|---|
| S1 | AC-18 | `git rev-list --all \| xargs git grep -I -n -i -E -f "$P" -- .` | 0 | — |
| S2 | AC-19a | `git log --all --format='%ae%n%ce' \| sort -u \| grep -v -i -E '(@users\.noreply\.github\.com\|^noreply@github\.com\|^noreply@anthropic\.com\|^gritchjnr@gmail\.com)$'` | 0 | — |
| S3 | AC-19b | `git log --all --oneline -- .code-review-graph` | 0 | — |
| S4 | AC-20 | `{ gh issue list --state all --limit 1000 --json number,title,body,comments; gh pr list --state all --limit 1000 --json number,title,body,comments,reviews; gh api --paginate repos/GritchJnr/claude-sdlc-agents/pulls/comments; } \| grep -o -i -E -f "$P"` | 0 | — |

`P=.sdlc/scrub-patterns.txt`

**ready to make public: yes**

## Re-run at sign-off

_To be added by the verifier (AC-17)._
