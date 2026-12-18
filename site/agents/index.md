---
layout: default
title: Agents
width: wide
---
# Agents

Each agent is a Markdown file in the plugin with a model set in the plugin's config.

<ul class="cards">
{% for agent in site.data.agents -%}
{% include agent-card.html agent=agent %}
{% endfor -%}
</ul>
