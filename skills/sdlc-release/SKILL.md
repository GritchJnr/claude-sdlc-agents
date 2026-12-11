---
name: sdlc-release
description: This skill should be used for the release phase of an SDLC run, or on its own when the user asks to "prepare a release", "write release notes", "bump the version", "update the changelog" or "write a runbook". It prepares version, changelog, release notes, CI/CD changes and deployment checklist for the merged work, without deploying or publishing anything unasked.
metadata:
  version: "0.1.0"
---

# Release phase

Goal: everything needed to ship the merged work, prepared and reviewable. Nothing is deployed or published without the user saying so.

Precondition: all tickets merged.

## 1. Work out what's being released

Read how this repo versions and ships: tags (`git tag --sort=-v:refname | head`), `CHANGELOG.md`, package/project version fields, and CI/CD workflows (`.github/workflows/`, `azure-pipelines.yml`, etc.). Pick the next version with semver from the change type (feature → minor, fix only → patch, breaking → major) and state your reasoning.

## 2. Prepare (branch `sdlc/<feature>/release`)

- Dispatch `sdlc-scribe` with `changelog` (version, merged PR list) and `release-notes` into `DOCS/release-notes.md` (`publish: no`).
- Bump version fields in project files — the scribe can do this if it's a plain field edit; otherwise the implementer.
- If design.md called for pipeline, infrastructure or config changes not yet made, dispatch `sdlc-implementer` for them on the same branch with the relevant design section as `INPUTS`, then run `sdlc-review` on that PR.
- If design.md lists operational needs, dispatch `sdlc-architect` (`PHASE: release`) to write or update `docs/runbooks/<feature>.md` using the runbook outline in `references/release-checklist.md`, then have the scribe commit it to the release branch.

Open one PR "Release <version>: <feature title>". It goes through review and the G4 merge gate like any other PR.

## 3. After merge

Present the release checklist (from `references/release-checklist.md`, filled in). Ask whether to create the tag and GitHub release now (scribe `release-notes` with `publish: yes` and `gh release create`). Deployment stays with the user's pipeline or the user — never trigger a production deploy from here.

Then move to `sdlc-signoff`.
