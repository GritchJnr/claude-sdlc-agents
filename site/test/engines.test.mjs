import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEngines } from "./browser.mjs";

const ALL = ["chromium", "webkit", "firefox"];

test("default is all three engines", () => {
  assert.deepEqual(parseEngines({}, false), ALL);
  assert.deepEqual(parseEngines({}, true), ALL);
});

test("SITE_ENGINES narrows the set locally", () => {
  assert.deepEqual(parseEngines({ SITE_ENGINES: "chromium" }, false), ["chromium"]);
});

test("an empty parsed list throws", () => {
  assert.throws(() => parseEngines({ SITE_ENGINES: "," }, false), /no engines/i);
  assert.throws(() => parseEngines({ SITE_ENGINES: "  " }, false), /no engines/i);
});

test("unknown engine throws", () => {
  assert.throws(() => parseEngines({ SITE_ENGINES: "chromium,opera" }, false), /Unknown engine/);
});

test("in CI the set must be exactly chromium, webkit and firefox", () => {
  assert.throws(() => parseEngines({ SITE_ENGINES: "chromium" }, true), /CI/);
  assert.throws(() => parseEngines({ SITE_ENGINES: "," }, true));
  assert.deepEqual(parseEngines({ SITE_ENGINES: "firefox,chromium,webkit" }, true).sort(), [...ALL].sort());
});
