---
layout: default
title: Claude SDLC Agents
width: wide
---
{% include hero.html %}

## Explore

- [Pipeline and gates]({{ '/pipeline/' | relative_url }}): how an idea becomes shipped code, and where you decide.
- [Skills]({{ '/skills/' | relative_url }}): what each skill does and how to run it.
- [Agents]({{ '/agents/' | relative_url }}): the specialists and the model each runs on.
- [Example run walkthrough]({{ '/walkthrough/' | relative_url }}): the real run that built this site.
- [Quick start]({{ '/quick-start/' | relative_url }}): install it and run your first command.
{: .tiles}

## The phases

{% for phase in site.data.readme.phases -%}
- <a href="{{ '/skills/' | append: phase.skill | append: '/' | relative_url }}">Phase {{ phase.number }}: {{ phase.name | escape }}</a>
{% endfor %}

## The agents

{% for agent in site.data.agents -%}
- <a href="{{ '/agents/' | append: agent.slug | append: '/' | relative_url }}">{{ agent.name | escape }}</a> (model <code>{{ agent.model | escape }}</code>)
{% endfor %}
