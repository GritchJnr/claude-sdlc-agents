import { test } from "node:test";
import assert from "node:assert/strict";
import { ALLOWED_SCRIPT_TAGS, stripAllowedScripts, baseUrl } from "./helpers.mjs";

const live = (html) => /<script/i.test(stripAllowedScripts(html));
const A = `${baseUrl}/assets/js`;

test("AC-22 guard: the layout's own two tags are allowed", () => {
  assert.equal(live(`<head>${ALLOWED_SCRIPT_TAGS.join("\n")}</head>`), false);
});

for (const [name, tag] of [
  ["a different file under assets/js", `<script src="${A}/evil.js"></script>`],
  ["theme.js with onerror", `<script src="${A}/theme.js" onerror="x()"></script>`],
  ["an allowed src with an inline body", `<script src="${A}/theme.js">alert(1)</script>`],
  ["onload before src", `<script onload="x()" src="${A}/site.js" defer></script>`],
  ["an extra data- attribute", `<script src="${A}/site.js" data-x="1" defer></script>`],
  ["an inline script", `<script>alert(1)</script>`],
  ["an upper-case tag", `<SCRIPT src="${A}/evil.js"></SCRIPT>`],
]) {
  test(`AC-22 guard: rejects ${name}`, () => {
    assert.equal(live(tag), true);
    assert.equal(live(`${ALLOWED_SCRIPT_TAGS[0]}${tag}`), true);
  });
}
