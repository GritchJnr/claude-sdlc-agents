---
layout: default
title: Claude SDLC Agents
---
# Claude SDLC Agents

{{ site.data.plugin.description | escape }}

Plugin: <code>{{ site.data.plugin.name | escape }}</code> · Version: {{ site.data.plugin.version | escape }} · [Source on GitHub]({{ site.repo_url }})

## Explore

- [Pipeline and gates]({{ '/pipeline/' | relative_url }}): how an idea becomes shipped code, and where you decide.
- [Phases]({{ '/phases/' | relative_url }}): what each stage does.
- [Agents]({{ '/agents/' | relative_url }}): the five specialists and the model each runs on.
- [Example run walkthrough]({{ '/walkthrough/' | relative_url }}): the real run that built this site.
- [Quick start]({{ '/quick-start/' | relative_url }}): install it and run your first command.

## The phases

{% for phase in site.data.readme.phases -%}
- <a href="{{ '/phases/' | append: phase.slug | append: '/' | relative_url }}">Phase {{ phase.number }}: {{ phase.name | escape }}</a>
{% endfor %}

## The agents

{% for agent in site.data.agents -%}
- <a href="{{ '/agents/' | append: agent.slug | append: '/' | relative_url }}">{{ agent.name | escape }}</a> (model <code>{{ agent.model | escape }}</code>)
{% endfor %}
