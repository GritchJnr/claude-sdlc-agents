---
layout: default
title: Phases
---
# Phases

Each phase has a skill, the agents it dispatches and the gate where you decide.

<ol>
{% for phase in site.data.readme.phases -%}
  <li><a href="{{ '/phases/' | append: phase.slug | append: '/' | relative_url }}">Phase {{ phase.number }}: {{ phase.name | escape }}</a> (skill <code>{{ phase.skill | escape }}</code>, gate: {{ phase.gate | escape }})</li>
{% endfor -%}
</ol>
