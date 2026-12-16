# Interview notes — pages-showcase

Run: `claude-sdlc-agents--pages-showcase` · Epic: #3 · Date: 2026-12-16

## Idea (user's words)

> for the version of github I am working on, am I able to use pages to display it well? I am thinking it will be good thing to show potential employers putting the link to it on my CV

> start "GitHub Pages showcase site for the plugin"

## Context found before the interview

- Repo `GritchJnr/claude-sdlc-agents` on github.com, currently **private**, Pages not enabled.
- Free GitHub plans only publish Pages from public repos.

## Round 1

| Question | Answer |
|---|---|
| How should the site be hosted? | **Make this repo public.** Site at `gritchjnr.github.io/claude-sdlc-agents`. Scrub for internal/work references before going public. |
| What should the site be? | **Multi-page docs site.** Landing page plus docs pages per phase and agent. |
| Which content? | **Pipeline + gates diagram**, **Example run walkthrough**, **Install / quick start**. (Not chosen: About me / CV links.) |
| Where should the site source live? | **`site/` folder + GitHub Actions Pages deploy.** SDLC docs stay in `docs/sdlc/pages-showcase/`. |

## Round 2

| Question | Answer |
|---|---|
| Which run should the example walkthrough showcase? | **This run (epic #3).** Its spec, design, ticket PRs and reviews are the case study. |
| Which generator? | **Jekyll.** |
| Must-pass checks | **Works on mobile** (~400px, no horizontal scroll) · **No broken links** (internal and GitHub links, checked in CI) · **Lighthouse ≥ 90** (accessibility and performance) · **Content from repo source** (stays in sync with README/agent files, not a drifting copy). |
| Out of scope | **About me section** · **Analytics** · **Custom domain** · **Making the repo public** (the user flips visibility themselves after the scrub). |

## Audience

Potential employers reading the user's CV. The site has to explain the plugin quickly and prove it works with a real, linked run.

## Round 3 (open questions)

| Question | Answer |
|---|---|
| OQ-1: commit email for this repo | **`gritchjnr@gmail.com`.** The orchestrator set it repo-locally (`git config user.email gritchjnr@gmail.com`). |
| OQ-2: link-check this repo's github.com links while private? | "I can make it public before if need be" |
| OQ-3: extra employer/work terms for the scrub? | "what work references are you referring to? There should be none as I am working on my own accounts" (The orchestrator found the only work reference was the machine's global git email in `~/.gitconfig`, now overridden repo-locally; a case-insensitive history grep for the scrub patterns found 0 matches, excluding `docs/sdlc`.) |
| OQ-4: history rewrite if the scrub finds matches? | No decision needed. If the scrub finds a match, the report says so and the orchestrator brings it to the user; nothing is rewritten automatically. |
| OQ-5: delete old remote branches? | Done. The orchestrator deleted `add-architecture-diagram` and `remove-dashboard` (both already merged). |
