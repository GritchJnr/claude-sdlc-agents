# Interview notes: brainstorm agent (sdlc-spark)

Epic: #116 · Date: 2026-12-19 · Type: enhancement

## The idea, in the user's words

> enhancement: brainsotrming agent or an agent to work together on to boucne ideas off which then can start feeding into the process of SDLC. If you havent got quite the full fledged idea on what you want to do or what you want to create, this agent you can call open and it helps you build out the idea to then start actually building it with the sdlc.

## Round 1

| Question | Answer |
|---|---|
| Entry point: new skill + agent, a `/sdlc brainstorm` command, or an agent only? | A skill ("I think a skill would work"). It should not be called "brainstorm": the user asked for name suggestions. |
| What should it produce? | An idea brief file (problem, users, options considered, chosen direction, open questions) that `/sdlc start` reads to shorten the requirements interview. |
| Which brainstorming moves? | All four: question and clarify; generate options and trade-offs; challenge / devil's advocate; research prior art (repo and web). |
| Handoff into the SDLC? | Offer to start: at the end it asks "start an SDLC run from this?" and on yes runs `/sdlc start` with the brief. The user can also park the idea and start later. |

## Round 2

| Question | Answer |
|---|---|
| Name (options offered: sdlc-shape, sdlc-discover, sdlc-spark, sdlc-sounding-board) | **`sdlc-spark`**, invoked as `/sdlc:sdlc-spark`. |
| Where the brief lives; can ideas be parked? | `docs/ideas/<slug>.md`, committed through a small PR so a parked idea can be picked up on any device. When a run starts, `/sdlc start` moves it into `docs/sdlc/<feature>/`. |
| What happens to the requirements interview when a brief is given? | Only fill the gaps: the interview asks only what the brief leaves unanswered, and may be skipped entirely. The brief goes to the architect as an input next to `interview.md`. |
| Who does the prior-art and feasibility research? | A new `sdlc-researcher` agent (sonnet, from config), dispatched by the skill to scan the repo and the web and return findings. It can be reused later by the Spike work type. |

## Context the orchestrator noted

- Epic #62 (work types and tracks) is mid-build: it adds the `enhancement` and `spike` types, a G0 triage gate, a wiring test that checks every agent and skill is used by a track, and a model-per-agent config. The new skill and agent must fit that layout (`skills/`, `agents/`, `config/sdlc.json`) and must not break the wiring test once it lands.
- The repo rule (memory, "diagrams stay in sync") says pipeline changes update the site diagrams and README in the same PR, with derived-count tests.
- Verification runs only in CI and on the deployed site; there is no local Ruby.
