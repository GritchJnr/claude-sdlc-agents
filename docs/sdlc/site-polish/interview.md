# Interview notes: site-polish

Date: 2026-12-19. Interviewer: orchestrator. Answers from the repo owner, verbatim where quoted.

## The idea (owner's words)

> I want to make small visual improvements to the current site. Such as the agents on the home page are just text. Needs to be better laid out, potentially like the agents page or smaller versions. just tiles. The phases needs to be better as well on the home page. The pipeline page, I think it would be good to have pannable window of the diagram next to the setup requiremnts design (etc) tiles annd as you click on one it takes you to that part of the pipeline. Is it possible to make the nav at the top look better also.

## Context

- Follows the epic #34 run (site-visual-design). The owner confirmed "T-15 is done", so this is a new, separate run that branches from `main`.
- Today the home page (`site/index.md`) lists phases and agents as plain bulleted links. The agents page (`site/agents/index.md`) uses `agent-card.html` cards. The pipeline page (`site/pipeline.html`) shows the interactive steps (`_includes/pipeline.html`), then the static Mermaid SVG diagram, then a Gates table. The nav (`_includes/nav.html`) is a plain list of six links.

## Round 1

1. **Scope vs epic #34:** "T-15 is done". This is a new epic.
2. **Home page agents and phases:** "Compact tiles". Agents become small tiles with an icon, name and model badge, each linking to its agent page. Phases become numbered tiles in order with the gate chip, each linking to its phase page.
3. **Pipeline page on phones:** "Stack, diagram sticky on top". The diagram window sits above the tiles and stays in view. Tapping a tile pans the diagram. Drag/pinch to pan and zoom, plus +/−/reset buttons.
4. **Nav (multi-select):** "Brand + sticky bar, Clear active page, Mobile menu, Theme toggle in the bar". So:
   - site name or glyph on the left, links on the right, and the bar stays at the top while scrolling;
   - the current section is highlighted;
   - on narrow screens the links collapse into a menu button;
   - the light/dark toggle moves into the bar.

## Round 2

5. **Pipeline tiles:** "Yes, keep panels + pan". The existing interactive steps stay (each expands to show skill, agents and gate). Clicking one now also pans and zooms the diagram to that phase. On wide screens the diagram window sits next to the steps.
6. **Gates table:** "Highlight gates in diagram". Keep the table, and make each gate row pan and zoom the diagram to that gate and highlight it.
7. **Guardrails:** "ideally nothing gets worse. Why would anything get worse when making this change?" Orchestrator's reading: every existing CI check must stay green, specifically:
   - axe accessibility, Lighthouse budgets, links and screenshots;
   - the page still works with JS off;
   - keyboard use and reduced motion are respected.

   The risks to guard against:
   - pan/zoom JS can hide content without JS or trap the keyboard;
   - a sticky header can cover in-page anchor targets;
   - a mobile menu needs correct ARIA;
   - extra JS/CSS can lower Lighthouse performance scores.

## Out of scope (implied)

- Content changes beyond layout. Other pages are out unless the nav change touches them.

## Round 3

Answers to the six open questions in the draft spec. Each one confirms the spec's assumption.

8. **Brand vs Home link:** "Beside Home (Recommended)". The brand links to `/` and sits beside the "Home" link. All six nav links stay.
9. **Mouse wheel over the diagram window (desktop):** "Scroll page; Ctrl+wheel zooms (Recommended)".
10. **On load:** the diagram window shows the whole pipeline, with no pan and no highlight.
11. **Selecting a step:** it highlights its phase region in the diagram, as a gate row does for its gate.
12. **Active nav section on `/docs/` pages:** "Walkthrough (Recommended)".
13. **Phone diagram window height:** "Up to 40% of screen (Recommended)", with a 200px minimum.
