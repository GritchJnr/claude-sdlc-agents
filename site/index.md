---
layout: default
title: Claude SDLC Agents
---
# Claude SDLC Agents

{{ site.data.plugin.description | escape }}

Plugin: `{{ site.data.plugin.name }}` · Version: {{ site.data.plugin.version }} · [Source on GitHub]({{ site.repo_url }})

## Explore

- [Pipeline and gates]({{ '/pipeline/' | relative_url }}): how an idea becomes shipped code, and where you decide.
- [Phases]({{ '/phases/' | relative_url }}): what each stage does.
- [Agents]({{ '/agents/' | relative_url }}): the five specialists and the model each runs on.
- [Example run walkthrough]({{ '/walkthrough/' | relative_url }}): the real run that built this site.
- [Quick start]({{ '/quick-start/' | relative_url }}): install it and run your first command.

## The phases

{% for phase in site.data.readme.phases -%}
- [Phase {{ phase.number }}: {{ phase.name }}]({{ '/phases/' | append: phase.slug | append: '/' | relative_url }})
{% endfor %}
