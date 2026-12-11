---
name: sdlc-signoff
description: This skill should be used for the final phase of an SDLC run, or on its own when the user asks "is this feature done?", "verify the acceptance criteria", "prepare sign-off" or "check it meets the spec". The verifier agent builds an evidence report against every acceptance criterion, and the run only closes when the user gives explicit final sign-off at G5.
metadata:
  version: "0.1.0"
---

# Sign-off phase

Goal: the user can say "done" knowing exactly which acceptance criteria are proven and how.

## 1. Verify

Dispatch `sdlc-verifier` (fresh run, model from config) with:
- `INPUTS`: `DOCS/spec.md`, `DOCS/plan.md`, the epic's ticket map, the release PR/tag
- `TEMPLATES`: this skill's `references/signoff-template.md`

## 2. Handle gaps

- `not-ready`: show the open items. For each, offer: a follow-up ticket now (back through build → review → G4), accept the gap with a reason recorded in signoff.md, or stop. Re-verify only the affected ACs afterwards.
- `ready-for-signoff`: continue.

Have the scribe commit `signoff.md` with a small docs PR (the user merges it as part of sign-off).

## 3. Gate G5 — Final sign-off

Present: the AC evidence table (one line per AC), test result on the default branch, release/version, accepted gaps, and follow-ups. Ask explicitly: **"Sign off <feature> as done?"** with options Sign off / Not yet.

Only an explicit sign-off from the user counts — never infer it from silence, a merged PR, or a passing verifier.

## 4. Close

On sign-off: the scribe posts "✅ Signed off by <user> on <date>" on the epic, ticks G5, closes the milestone and the epic. Log the run `done` (and `deactivate` in local mode). Wrap up in three lines: what shipped, version, follow-ups.
