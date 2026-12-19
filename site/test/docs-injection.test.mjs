import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDocsCopy, writeCopy } from "./docs-build.mjs";
import { stripAllowedScripts } from "./helpers.mjs";
import { docBody } from "./doc-routes.mjs";

// AC-26: a doc is untrusted text. In a temp copy, a probe ADR with hostile content builds, and
// everything hostile comes out inert. The probe lives only in the temp copy, never in docs/.
const ROUTE = "docs/adr/9998-probe-injection";
const probe = `# 9998. Probe <b>bold</b> & {{ site.title }} title

Opening <b>bold</b> & <script>alert(1)</script> text with {{ site.title }} and {% raw %} tags.

<img src=x onerror="alert(2)">

[js](javascript:alert(3)) [rel](../sdlc/site-visual-design/spec.md#ac-26) [gone](../sdlc/site-visual-design/interview.md) [abs](https://github.com/GritchJnr/claude-sdlc-agents/pull/63) [ext](https://example.com/a)

Block paragraph
{: onclick="alert(4)"}

Pairing: a + \` · lone\`; then \`<script>alert(9)</script>\` and \`<svg onload=alert(10)>\` end.

\` <script>alert(11)</script> \`y\` end

## Heading {: onclick="alert(5)"}

\`\`\`mermaid
graph TD
  A[<script>x</script>] --> B
\`\`\`

\`\`\`
<script>in-code</script> {{ code }}
\`\`\`
`;

test("AC-26: hostile doc content comes out inert; a mermaid fence is an escaped code block", { timeout: 300000 }, () => {
  const r = buildDocsCopy((dir) => writeCopy(dir, "docs/adr/9998-probe-injection.md", probe), [ROUTE, "docs/sdlc/site-visual-design/spec"]);
  assert.equal(r.status, 0, r.out);
  const html = r.page(ROUTE);
  assert.ok(html.length > 0, "the probe ADR got a page");
  assert.equal(stripAllowedScripts(html).match(/<script\b/gi), null, "no live script");
  assert.doesNotMatch(html, /<[^>]+\son[a-z]+\s*=/i, "no inline handler");
  assert.doesNotMatch(html, /\shref="javascript:/i);
  assert.doesNotMatch(html, /<img\b/i);
  assert.doesNotMatch(html, /<b>bold<\/b>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  // A lone backtick between spaces is plain text to kramdown, so the spans after it pair differently; nothing may go live.
  assert.doesNotMatch(docBody(html).inner, /<svg\b/i);
  assert.match(html, /&lt;script&gt;alert\(9\)&lt;\/script&gt;/);
  // A lone backtick at the start of a line, followed by a space, is plain text to kramdown, not a code-span opener.
  assert.match(html, /&lt;script&gt;alert\(11\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>alert\(11\)/);
  assert.match(html, /\{\{ site\.title \}\}/, "Liquid is shown, not run");
  assert.doesNotMatch(html, /<title>[^<]*SDLC[^<]*<\/title>/, "{{ site.title }} in the title was not evaluated");
  assert.match(html, /\{: onclick=(&quot;|")alert\(4\)(&quot;|")\}/, "an attribute list is shown as text");
  // Links: relative doc link -> site route with its fragment; interview.md -> GitHub with the cue; absolute GitHub link has the cue.
  assert.match(html, /href="\/claude-sdlc-agents\/docs\/sdlc\/site-visual-design\/spec\/#ac-26"/);
  assert.match(html, /href="https:\/\/github\.com\/GritchJnr\/claude-sdlc-agents\/blob\/main\/docs\/sdlc\/site-visual-design\/interview\.md">gone<span class="ext">/);
  assert.match(html, /pull\/63">abs<span class="ext">/);
  assert.match(html, /href="https:\/\/example\.com\/a">ext<\/a>/, "other hosts get no cue");
  // Mermaid: shown as code, never rendered.
  assert.match(html, /<pre[^>]*><code class="language-mermaid">/);
  assert.doesNotMatch(html.slice(html.indexOf("doc-body")), /<svg\b/i);
  assert.match(html, /A\[&lt;script&gt;x&lt;\/script&gt;\] --&gt; B/);
});
