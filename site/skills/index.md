---
layout: default
title: Skills
width: wide
---
<h1>{{ site.data.copy.skills.title | escape }}</h1>

<p>{{ site.data.copy.skills.intro | escape }}</p>

<ul class="cards">
{% for skill in site.data.skills -%}
{% include skill-card.html skill=skill %}
{% endfor -%}
</ul>
