<!-- sdlc:requires {} -->
# Release checklist: <feature> v<version>

| Item | Status | Evidence |
|---|---|---|
| All ticket PRs merged | | milestone link |
| CI green on default branch | | run link |
| Version bumped | | file/commit |
| CHANGELOG updated | | commit |
| Release notes drafted | | `release-notes.md` |
| Migrations tested forward and back | n/a / | |
| Config/secrets in place for each environment | n/a / | |
| Feature flags set | n/a / | |
| Monitoring/alerts for new behaviour | n/a / | |
| Runbook written/updated | n/a / | `docs/runbooks/<feature>.md` |
| Rollback plan | | <steps> |

## Runbook outline (when needed)
- What it is and who owns it
- How to tell it's healthy (dashboards, logs, alerts)
- Common failures and fixes
- How to roll back
