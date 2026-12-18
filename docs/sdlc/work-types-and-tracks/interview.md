# Interview: Work types and tracks

Run: `claude-sdlc-agents--work-types-and-tracks` · Date: 2026-12-18 · Run 1 of 3 (see "Programme" below)

## Origin

The user asked: "I want to evaluate SDLC patterns that are in the real world. What is missing from this plugin compared to real world examples?" A gap analysis against industry practice (DORA, SRE, DevSecOps, trunk-based delivery, ITIL change types, Kanban classes of service, SAFe enablers) and other agent SDLC tools (spec-kit, Kiro, BMAD) found 14 gaps. The user then steered the work.

## User's words (verbatim, condensed from the conversation)

- "I think maybe there needs to be a check in there for the type of ticket as I'm guessing there should be types."
- "I think the flow often comes down to the implementer that builds the code, then we have a code review process etc." (endorsed the two-stage review: spec compliance, then quality, then specialists)
- "I think use cases need to be established and then we can see how each of them work and decide on how some gaps are fixed using that method."
- "Some aren't going to effect the use cases and are just good practice which I like. I think maybe they need to be separated."
- "There should be the ability to add a technology roadmap if you are looking at building out a solution and technology ADRs need to be crafted for this. They need to be followed. Templates for the files if needed."
- "Understanding the flow of work is big to this. Looking at industry standard practices is going to be big as well. A lot of what I am talking about might not be used every turn but I would like it to have the tools."
- "How are you going to handle templates? Same as types? Is there going to be a config for each of the agents?"
- "Documentation. How is this going to be handled? And what about brownfield stuff?"
- "I think the Tech ADRs need to be enforced as much as they can. Need to be making sure everything is enforced according to ADR."
- "We need to make sure, as it's built, it's added to the pipeline. I would also like to add a job to add a use cases page and show each use case in diagram format."
- "The specialist reviewer I think needs to just be different agent. Security, performance, accessibility or data. Why would we have a single one that loads the context every time?"

## Decisions from the interview

| # | Question | Answer |
|---|---|---|
| 1 | Pluggable trackers (#58) vs this run | **(c)** This run defines types tracker-agnostically; #58 adds per-tracker type mapping later. |
| 2 | G0 triage | **(b)** Always ask the user, but auto-accept Chore and Enhancement when classification is high-confidence and the repo has opted in via config. User asked how confidence is gauged — see "Triage confidence" below (proposed; confirm at G1). |
| 3 | Specialist triggers | **(b)** Automatic from type and file patterns; the user can add or remove specialists at G0 and G4. |
| 4 | Missing ADR compliance table at design time (rules CI can't check) | **Block the run.** |
| 5 | Programme split | Accepted as proposed (below). |
| — | Specialist reviewers | **Separate agents**, not one parameterised agent (focused context, own tools, own model, parallel and independent verdicts). |
| — | Tech ADR enforcement | Enforce at every step, as far as possible (run 2). |
| — | Interview location | `docs/sdlc/work-types-and-tracks/interview.md` (this file). |

## Work types (proposed, accepted)

| Type | What it is |
|---|---|
| Solution | Multi-feature build-out with a technology roadmap (run 2 delivers its track) |
| Feature | New user-facing capability (today's full flow) |
| Enhancement | Change to an existing feature |
| Bug | Wrong behaviour, not urgent |
| Hotfix | Production problem that needs fixing now |
| Security fix | Vulnerability / CVE, handled privately |
| Spike | Time-boxed research; output is knowledge, not shipped code |
| Chore | No behaviour change: dependency upgrades, refactors, tech debt, CI |

Every type that ships code uses the same core loop: implementer → spec review → quality review → specialist reviews by risk → CI green → G4 user merges. Types differ in what happens before the loop (how work is defined) and after it (how it is released and checked). A ticket can be reclassified mid-run.

## Triage confidence (proposed — confirm at G1)

Confidence is not the model's self-reported certainty. It is a rule-based check that the orchestrator runs at G0, from an overridable rules template:

1. **Explicit signal** — e.g. a tracker label/type, a `chore:`/`fix:` prefix, or a bot author such as Dependabot.
2. **Model classification** — the orchestrator's own reading of the request and the code it would touch.
3. **Disqualifiers** — any of these forces "ask": production/outage/urgent wording, security/CVE, new dependency, schema or data migration, auth, public API or interface change, estimated size above the type's limit, or files that trigger a specialist reviewer.

High confidence = explicit signal and model agree, and no disqualifier. Only then, and only for types listed in `triage.autoAccept` in config, is G0 skipped. The classification and its reasons are always recorded on the issue/epic.

Safety net: each type has a **contract** (e.g. Chore = no behaviour change). The reviewer checks the PR against it; a breach sends the work back to G0 for reclassification.

## Configuration and templates (proposed, accepted)

Same layering for everything: plugin default, overridable per repo.

| Layer | Plugin default | Repo override |
|---|---|---|
| Config (models, limits, agent settings, specialist triggers) | `config/sdlc.json` | `.sdlc/config.json` |
| Work types and tracks | `config/tracks.json` | `.sdlc/tracks.json` |
| Templates | `templates/<name>.md` (one catalogue, by name) | `.sdlc/templates/<name>.md` |
| Extra agent instructions | — | `.sdlc/agents/<name>.md` (appended to the brief) |

- Tracks name their templates; the orchestrator resolves override → default and passes the path in the brief's `TEMPLATES` field.
- Template overrides cannot drop sections other agents parse (e.g. the spec's AC table); a test checks required headings.
- Agent definitions are not forked per repo, so plugin upgrades reach every repo. Checklists move into templates so they are overridable.

## Agents (this run)

- Split today's `sdlc-reviewer` into `sdlc-spec-reviewer` and `sdlc-quality-reviewer`.
- New specialists: `sdlc-security-reviewer`, `sdlc-performance-reviewer`, `sdlc-accessibility-reviewer`, `sdlc-data-reviewer`, each with its own tools and checklist and triggers in config.
- New `sdlc-tech-writer` for user/product docs (the haiku scribe stays mechanical).

## Documentation (proposed, accepted)

| Kind | Where | Written by |
|---|---|---|
| Run docs | `docs/sdlc/<feature>/` | architect, verifier |
| Architecture docs | `docs/architecture/` | `sdlc-strategist` (run 2) |
| User / product docs | repo's existing docs | `sdlc-tech-writer` |
| Ops docs | `docs/runbooks/`, `docs/postmortems/` | architect / operate (run 3) |

Definition of Done for every type: the PR states its documentation impact; the reviewer checks it.

## Built into the pipeline as it is built

1. Every new agent or skill is added to `tracks.json` and the README tables in the same PR. A CI test fails if an agent or skill is not used by any track.
2. The site reads the repo's own files, so new pieces appear automatically.
3. **Use cases page** on the site, generated from `tracks.json`: one Mermaid diagram per use case (build-time SVG, ADR 0002), with an available / planned badge. It reads the same file the orchestrator reads, so it cannot drift. Depends on epic #34 (site visual design) finishing first.

## Guardrails for every flow (good practice, this run)

- G4 and the verifier check `gh pr checks` — CI must be green.
- Setup checks branch protection / CODEOWNERS and warns if off.

## Programme

| Run | Contents |
|---|---|
| **1 Work types and tracks (this run)** | Types, `tracks.json`, triage (G0), config/template/agent layering, spec and quality reviewers, four specialist agents, tech writer, documentation step in Definition of Done, CI check at G4, branch protection check, wiring test, use cases page |
| 2 Architecture governance | Strategist, roadmap, tech radar, principles, tech ADRs with rules, `sdlc-adr-reviewer` (every code PR), `adr-check` CI job, waivers, `sdlc-adopt` (brownfield onboarding, retrospective ADRs, ratchet baseline), design impact analysis |
| 3 Operational tracks | Bug, hotfix + postmortem, security fix, spike + investigator, chore, operate phase, change requests, retro and metrics |

Remaining good-practice items (automated scanning, retro metrics, principles/consistency check, merge-conflict handling, cost budget) are picked up as tickets in runs 2 and 3.

## Use cases (for reference; runs 2–3 implement the non-Feature tracks)

| Use case | Before the loop | After the loop |
|---|---|---|
| UC1 New solution | Vision → roadmap → tech ADRs → features in roadmap order | Roadmap updated |
| UC2 Feature | Spec → design → plan | Release → operate → sign-off → retro |
| UC3 Enhancement | ACs on ticket; design only if ADR-worthy | Batched release |
| UC4 Bug | Reproduce → failing test → root cause | Patch release → confirm fix |
| UC5 Hotfix | Minimal ticket, expedited | Release now → operate → postmortem → follow-ups |
| UC6 Security fix | Private branch/advisory; security reviewer mandatory | Coordinated disclosure |
| UC7 Spike | Question + time-box, throwaway branch | Findings → ADR or tickets |
| UC8 Chore | Proof of no behaviour change | Batched release |
| UC9 Change request | Mid-run scope change → back to spec/design/plan with impact | Re-approval |
| UC10 Adopt existing repo | Map codebase, retrospective ADRs, principles, baseline | Repo ready for other use cases |

## Constraints

- Plugin is Markdown agents/skills + JSON config; site is Jekyll + Node tests in `site/`, CI in `.github/workflows/site.yml`.
- Must stay compatible with in-flight epics #34 (site visual design, in build) and #58 (pluggable trackers, in requirements).
- Agents never merge, approve or pass gates.

## G1 answers (2026-12-18)

The user approved spec.md at G1 with these answers to its six open questions.

| # | Question | Answer |
|---|---|---|
| 1 | Triage confidence rules (AC-10 to AC-13) | Confirmed as written. |
| 2 | #58 clash over the `sdlc-state` block | #58 treats the state block as a superset: it validates the keys it knows and allows additive ones. This run keeps `type`, `track` and `specialists` in the state block. |
| 3 | Enhancement in run 1? | Yes, UC3 is `available` in run 1. Track: G0 → ACs written on the ticket (no spec gate) → design step only when ADR-worthy (new dependency, service, data store or public interface; otherwise skipped and recorded) → core loop → docs step → release batched with the next release → light sign-off (verifier checks the ticket's ACs only). |
| 4 | Nav link for `/use-cases/` | No nav link. Linked from `/pipeline/` and the landing page only. |
| 5 | Default specialist triggers; hotfix and security | Default globs accepted. Hotfix always triggers the security reviewer and it cannot be removed: security `types` and `mandatoryFor` both include `hotfix` and `security-fix`. |
| 6 | Order against #34 | The reviewer split and the use cases page tickets are blocked until epic #34's T-12 and T-13 merge. |
