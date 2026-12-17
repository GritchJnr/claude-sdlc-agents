---
layout: default
title: Quick start
permalink: /quick-start/
---
# Quick start

## Requirements

<pre><code>{% for r in site.data.readme.requirements %}{{ r | replace: '`', '' | escape }}
{% endfor %}</code></pre>

## Install from the marketplace

In Claude Code, run:

<pre><code>/plugin marketplace add GritchJnr/claude-sdlc-agents
/plugin install {{ site.data.marketplace.plugins[0].name | escape }}@{{ site.data.marketplace.name | escape }}</code></pre>

## Or clone and load it directly

<pre><code>git clone {{ site.repo_url | escape }}.git
claude --plugin-dir ./claude-sdlc-agents</code></pre>

## Your first commands

<pre><code>/sdlc start "idea"
/sdlc status
/sdlc resume</code></pre>

[broken anchor proof](/claude-sdlc-agents/agents/#no-such-anchor)
