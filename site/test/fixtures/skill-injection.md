---
name: sdlc-zz-inject
description: "Hostile fixture. Never shown."
metadata:
  secret: front-matter-marker
---

# Design

Opening <b>bold</b> & <script>alert(1)</script> text with {{ 7 | plus: 1 }} and {% raw %}.

<img src=x onerror="alert(2)">

[rel](references/state.md) [up](../sdlc/SKILL.md) [js](javascript:alert(3)) [abs](https://example.com/a) [anchor](#top)

```
<script>in-code</script> {{ code }}
```

## Attribute lists

Block paragraph
{: onclick="alert(2)"}

An *em*{: onmouseover="alert(3)"} span.

[x](http://a.example/){: onclick="y"} link.

{: #evil style="color:red"}
Styled paragraph.

{:ref: onclick="x"}

Term using ref
: Definition text

{::nomarkdown}<script>nm()</script>{:/nomarkdown}

Entity [ent](&#106;avascript:alert(4)) link.

[r]: javascript:alert(5)

Ref style [r] link.

Code span `{: onclick="keep"}` stays.
```
{: onclick="fenced"}
```
