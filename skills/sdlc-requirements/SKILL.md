---
name: sdlc-requirements
description: This skill should be used for the requirements phase of an SDLC run, or on its own when the user asks to "write a spec", "gather requirements", "turn this idea into user stories" or "define acceptance criteria". It interviews the user, then has the architect agent write spec.md with testable acceptance criteria, ending at the G1 spec gate.
metadata:
  version: "0.1.0"
---

# Requirements phase

Goal: a `spec.md` precise enough that every acceptance criterion can later be proven by a test or a concrete check.

If invoked on its own (not from `/sdlc`), do steps 1–3 and skip logging, the epic and the gate; just show the spec.

## 1. Interview the user (do this yourself — no agent)

Read the repo's README and layout first so questions are informed. Then ask in **at most two rounds**, 3–5 questions per round, using multiple-choice questions where the likely answers can be listed:

- Who uses it and what problem does it solve for them?
- What does "done" look like — what can a user do afterwards that they can't now?
- What's explicitly out of scope for this run?
- Constraints: hosting, data sensitivity, auth, performance, deadlines, existing systems to integrate with.
- How will we know it works — any must-pass scenarios?

Skip anything already answered by the idea or the repo. Record answers verbatim as interview notes in `DOCS/interview.md`.

## 2. Dispatch the architect

Brief `sdlc-architect` (format: the sdlc skill's `references/briefs.md`) with:
- `PHASE: requirements`, `TASK: Write DOCS/spec.md from the interview notes.`
- `INPUTS`: `DOCS/interview.md`, README, any existing docs
- `TEMPLATES`: this skill's `references/spec-template.md`

## 3. Check the result before the gate

Reject and re-dispatch (with the reasons) if: any AC is vague ("fast", "user-friendly") without a measure; any user story has no AC; scope/out-of-scope is missing. If the architect returned OPEN QUESTIONS, ask the user them now and re-dispatch once with the answers.

## 4. Gate G1 — Spec approved

Follow the gate protocol in the sdlc skill. In the gate summary show: the number of user stories and ACs, the AC list itself (one line each), out-of-scope items, and assumptions. On approval, have the scribe open the docs PR (`docs-pr` operation) with `spec.md` and `interview.md` so the spec is reviewable in GitHub; the user merges it later at G2 together with the design.
