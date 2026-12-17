---
layout: default
title: Agents
---
# Agents

Each agent is a Markdown file in the plugin with a model set in the plugin's config.

<ul>
{% for agent in site.data.agents -%}
  <li><a href="{{ '/agents/' | append: agent.slug | append: '/' | relative_url }}">{{ agent.name | escape }}</a> (model <code>{{ agent.model | escape }}</code>): {{ agent.summary | escape }}</li>
{% endfor -%}
</ul>
