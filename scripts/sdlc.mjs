#!/usr/bin/env node
// Deterministic procedures for the sdlc plugin (ADR 0014).
// Zero dependencies: only node: built-ins. Reads files, writes only stdout and
// stderr, spawns nothing and makes no network calls.
//
// Usage: node scripts/sdlc.mjs validate [--plugin <root>] [--tracks <file>] [--config <file>]
//        node scripts/sdlc.mjs templates --names a,b [--plugin <root>] [--repo <root>]
//        node scripts/sdlc.mjs guard --file <f> --as <name> [--plugin <root>]
//        node scripts/sdlc.mjs resolve [--plugin <root>] [--repo <root>]
//        node scripts/sdlc.mjs specialists --input <file> [--plugin <root>] [--repo <root>]
//        node scripts/sdlc.mjs triage --input <file> [--plugin <root>] [--repo <root>]
// Exit codes: 0 ok, 1 validation failure, 2 usage error (including a missing or unreadable input file).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve as resolvePath } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_PLUGIN_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

// ---------------------------------------------------------------------------
// JSON Schema subset (ADR 0015). Anything else in a schema is rejected by
// unsupportedKeywords(), so a schema edit cannot silently use a keyword that
// this validator ignores.
// ---------------------------------------------------------------------------
export const SUPPORTED_KEYWORDS = [
  "type", "required", "properties", "additionalProperties", "propertyNames", "enum", "const",
  "pattern", "items", "minItems", "uniqueItems", "$ref", "$defs", "if", "then",
];
export const ANNOTATION_KEYWORDS = ["$schema", "$id", "title", "description"];

// Keywords found in a schema (annotations excluded) that the subset does not support.
export function unsupportedKeywords(schema) {
  const found = [];
  const visit = (node, path) => {
    if (node === null || typeof node !== "object" || Array.isArray(node)) return;
    for (const key of Object.keys(node)) {
      if (!SUPPORTED_KEYWORDS.includes(key) && !ANNOTATION_KEYWORDS.includes(key)) found.push(`${path}${key}`);
    }
    for (const [k, v] of Object.entries(node.properties ?? {})) visit(v, `${path}properties.${k}.`);
    for (const [k, v] of Object.entries(node.$defs ?? {})) visit(v, `${path}$defs.${k}.`);
    if (node.items) visit(node.items, `${path}items.`);
    if (node.additionalProperties && typeof node.additionalProperties === "object") visit(node.additionalProperties, `${path}additionalProperties.`);
    if (node.propertyNames) visit(node.propertyNames, `${path}propertyNames.`);
    if (node.if) visit(node.if, `${path}if.`);
    if (node.then) visit(node.then, `${path}then.`);
  };
  visit(schema, "");
  return found;
}

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const typeOf = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v === "number" && Number.isInteger(v) ? "integer" : typeof v);
const typeMatches = (want, v) => (want === "number" ? typeof v === "number" : typeOf(v) === want);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Path rendering: "tracks[3].before[1].condition". The root is "$".
const key = (path, k) => (path === "$" ? k : `${path}.${k}`);
const idx = (path, i) => `${path === "$" ? "" : path}[${i}]`;

// Validate `data` against `schema`. Returns [{path, message}].
export function validateSchema(data, schema) {
  const errors = [];
  const resolveRef = (ref) => {
    if (!ref.startsWith("#/$defs/")) throw new Error(`unsupported $ref "${ref}"`);
    const target = schema.$defs?.[ref.slice("#/$defs/".length)];
    if (!target) throw new Error(`unresolved $ref "${ref}"`);
    return target;
  };
  const check = (node, s, path) => {
    if (s.$ref) check(node, resolveRef(s.$ref), path);
    if (s.type !== undefined && !typeMatches(s.type, node)) {
      errors.push({ path, message: `must be ${s.type}, got ${typeOf(node)}` });
      return;
    }
    if (s.const !== undefined && !same(node, s.const)) errors.push({ path, message: `must be ${JSON.stringify(s.const)}` });
    if (s.enum !== undefined && !s.enum.some((e) => same(e, node))) {
      errors.push({ path, message: `${JSON.stringify(node)} is not one of ${s.enum.map((e) => JSON.stringify(e)).join(", ")}` });
    }
    if (s.pattern !== undefined && typeof node === "string" && !new RegExp(s.pattern, "u").test(node)) {
      errors.push({ path, message: `${JSON.stringify(node)} does not match ${s.pattern}` });
    }
    if (Array.isArray(node)) {
      if (s.minItems !== undefined && node.length < s.minItems) errors.push({ path, message: `must have at least ${s.minItems} item(s)` });
      if (s.uniqueItems) {
        const seen = new Set();
        node.forEach((item, i) => {
          const k = JSON.stringify(item);
          if (seen.has(k)) errors.push({ path: idx(path, i), message: "duplicate item" });
          seen.add(k);
        });
      }
      if (s.items) node.forEach((item, i) => check(item, s.items, idx(path, i)));
    }
    if (isObject(node)) {
      for (const r of s.required ?? []) {
        if (!(r in node)) errors.push({ path, message: `missing required property "${r}"` });
      }
      if (s.propertyNames) {
        for (const k of Object.keys(node)) {
          const before = errors.length;
          check(k, s.propertyNames, key(path, k));
          // Name the property rather than repeating its value.
          for (let i = before; i < errors.length; i++) errors[i].message = `property name ${errors[i].message}`;
        }
      }
      const props = s.properties ?? {};
      for (const [k, v] of Object.entries(node)) {
        if (k in props) check(v, props[k], key(path, k));
        else if (s.additionalProperties === false) errors.push({ path: key(path, k), message: "unknown property" });
        else if (isObject(s.additionalProperties)) check(v, s.additionalProperties, key(path, k));
      }
    }
    if (s.if !== undefined && s.then !== undefined) {
      const probe = validateSchema(node, { ...s.if, $defs: schema.$defs });
      if (probe.length === 0) check(node, s.then, path);
    }
  };
  check(data, schema, "$");
  return errors;
}

// ---------------------------------------------------------------------------
// File helpers
// ---------------------------------------------------------------------------
export function loadJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

const fmt = (file, errs) => errs.map((e) => `${file}: ${e.path}: ${e.message}`);

function schemaFor(name, opts) {
  return opts.schema ?? loadJson(join(opts.pluginRoot ?? DEFAULT_PLUGIN_ROOT, "config", name));
}

// ---------------------------------------------------------------------------
// validateTracks: schema, then the semantic checks a schema cannot express.
// opts: { file, schema, pluginRoot, config }. Returns {ok, errors[]}.
// ---------------------------------------------------------------------------
export function validateTracks(tracks, opts = {}) {
  const file = opts.file ?? "config/tracks.json";
  const schemaErrors = validateSchema(tracks, schemaFor("tracks.schema.json", opts));
  if (schemaErrors.length) return { ok: false, errors: fmt(file, schemaErrors) };

  const errs = [];
  const bad = (path, message) => errs.push({ path, message });
  const types = tracks.types;
  const loopIds = new Set(tracks.loop.map((s) => s.id));

  const stepChecks = (step, path, where) => {
    if (step.condition !== undefined && !(step.condition in tracks.conditions)) {
      bad(`${path}.condition`, `"${step.condition}" is not defined in conditions`);
    }
    if (step.kind === "loop") {
      const extra = Object.keys(step).filter((k) => !["id", "label", "kind"].includes(k));
      if (where === "loop") bad(`${path}.kind`, `a step in loop cannot have kind "loop"`);
      if (extra.length) bad(path, `a loop step holds nothing else (found ${extra.join(", ")})`);
    }
    if (where !== "loop" && loopIds.has(step.id)) bad(`${path}.id`, `"${step.id}" repeats a core loop step`);
  };
  const uniqueIds = (steps, path) => {
    const seen = new Set();
    steps.forEach((s, i) => {
      if (seen.has(s.id)) bad(`${path}[${i}].id`, `duplicate step id "${s.id}"`);
      seen.add(s.id);
    });
  };

  tracks.loop.forEach((s, i) => stepChecks(s, `loop[${i}]`, "loop"));
  uniqueIds(tracks.loop, "loop");

  // Track ids are unique and contiguous UC1..UCn.
  const seenTracks = new Set();
  tracks.tracks.forEach((t, i) => {
    if (seenTracks.has(t.id)) bad(`tracks[${i}].id`, `duplicate track id "${t.id}"`);
    else if (t.id !== `UC${i + 1}`) bad(`tracks[${i}].id`, `"${t.id}" is out of order, expected "UC${i + 1}"`);
    seenTracks.add(t.id);
  });

  const owner = {};
  const served = new Set();
  tracks.tracks.forEach((t, i) => {
    const base = `tracks[${i}]`;
    t.types.forEach((id, j) => {
      if (!(id in types)) bad(`${base}.types[${j}]`, `"${id}" is not a defined type`);
      else if (owner[id]) bad(`${base}.types[${j}]`, `type "${id}" is already served by track ${owner[id]}`);
      else owner[id] = t.id;
      if (t.usesLoop) served.add(id);
    });
    if (t.status === "planned" && t.plannedRun === undefined) bad(`${base}.plannedRun`, "a planned track needs plannedRun");
    let loopSteps = 0;
    for (const where of ["before", "after"]) {
      t[where].forEach((s, j) => {
        stepChecks(s, `${base}.${where}[${j}]`, where);
        if (s.kind === "loop") loopSteps += 1;
      });
      uniqueIds(t[where], `${base}.${where}`);
    }
    if (loopSteps > 0 && !t.usesLoop) bad(`${base}.usesLoop`, "a track with a loop step must set usesLoop: true");
    if (loopSteps > 1) bad(base, "a track holds at most one loop step");
  });

  for (const [id, def] of Object.entries(types)) {
    if (def.shipsCode && !served.has(id)) bad(`types.${id}`, `type "${id}" ships code but no track with usesLoop: true serves it`);
  }

  tracks.triage.disqualifiers.forEach((d, i) => {
    const base = `triage.disqualifiers[${i}]`;
    if (d.kind === "words" && !d.words) bad(base, `a "words" disqualifier needs words`);
    if (d.kind === "fact" && !d.fact) bad(base, `a "fact" disqualifier needs fact`);
    if (d.kind !== "words" && d.words) bad(`${base}.words`, `only a "words" disqualifier takes words`);
    if (d.kind !== "fact" && d.fact) bad(`${base}.fact`, `only a "fact" disqualifier takes fact`);
  });
  const dq = new Set();
  tracks.triage.disqualifiers.forEach((d, i) => {
    if (dq.has(d.id)) bad(`triage.disqualifiers[${i}].id`, `duplicate disqualifier id "${d.id}"`);
    dq.add(d.id);
  });

  // Every specialist named in the loop has a specialists entry, once the config defines any.
  const specialistsCfg = opts.config?.specialists;
  if (specialistsCfg) {
    tracks.loop.forEach((s, i) => {
      if (s.id !== "specialists") return;
      (s.agents ?? []).forEach((a, j) => {
        if (!(a in specialistsCfg)) bad(`loop[${i}].agents[${j}]`, `"${a}" has no entry in config specialists`);
      });
    });
  }

  return { ok: errs.length === 0, errors: fmt(file, errs) };
}

// ---------------------------------------------------------------------------
// Globs (design "Globs"): `**`, `*`, `?`, `{a,b}` and backslash escapes, matched on `/` paths,
// anchored and case-sensitive. `**` becomes `(?:.*/)?` and `*` becomes `[^/]*`, with escaped
// literals, so no nested quantifiers and no ReDoS.
// ---------------------------------------------------------------------------
const escapeRe = (c) => c.replace(/[.*+?^${}()|[\]\\\/-]/g, "\\$&");

// ReDoS guard (design override rule 3): k `*` in one segment backtrack in O(n^k), so cap the runs.
export const MAX_STARS_PER_SEGMENT = 3;
export const MAX_PATH_LENGTH = 4096;
// Whole-segment `**` that are not next to each other each add a nested optional group, so they cost
// O(n^k) too. Consecutive ones collapse to one before compiling and count once.
export const MAX_DOUBLE_STARS_PER_GLOB = 3;
function checkStars(glob) {
  let doubles = 0;
  let prev;
  for (const seg of glob.split("/")) {
    if (seg === "**") {
      if (prev !== "**") doubles += 1;
      prev = seg;
      continue;
    }
    prev = seg;
    const runs = (seg.replace(/\\./g, "").match(/\*+/g) ?? []).length;
    if (runs > MAX_STARS_PER_SEGMENT) throw new Error(`"${glob}": more than ${MAX_STARS_PER_SEGMENT} "*" in one segment`);
  }
  if (doubles > MAX_DOUBLE_STARS_PER_GLOB) throw new Error(`"${glob}": more than ${MAX_DOUBLE_STARS_PER_GLOB} "**" segments in one glob`);
}

// Consecutive whole-segment `**` mean the same as one, and each would add a nested optional group,
// so a run of them backtracks exponentially. Collapse the run before compiling.
function collapseStarStars(glob) {
  const out = [];
  for (const seg of glob.split("/")) {
    if (seg === "**" && out[out.length - 1] === "**") continue;
    out.push(seg);
  }
  return out.join("/");
}

export function compileGlob(source) {
  checkStars(source);
  const glob = collapseStarStars(source);
  let i = 0;
  const parse = (inBrace) => {
    let out = "";
    while (i < glob.length) {
      const c = glob[i];
      if (inBrace && (c === "," || c === "}")) return out;
      if (c === "\\") {
        if (i + 1 >= glob.length) throw new Error(`"${glob}": trailing escape`);
        out += escapeRe(glob[i + 1]);
        i += 2;
      } else if (c === "*") {
        if (glob[i + 1] === "*") {
          const atStart = i === 0 || glob[i - 1] === "/";
          let j = i;
          while (glob[j] === "*") j += 1;
          if (atStart && glob[j] === "/") { out += "(?:.*/)?"; i = j + 1; }
          else if (atStart && j === glob.length) { out += ".*"; i = j; }
          else { out += "[^/]*"; i = j; }
        } else {
          out += "[^/]*";
          i += 1;
        }
      } else if (c === "?") {
        out += "[^/]";
        i += 1;
      } else if (c === "{") {
        i += 1;
        const alts = [];
        for (;;) {
          alts.push(parse(true));
          if (i >= glob.length) throw new Error(`"${glob}": unclosed "{"`);
          if (glob[i++] === "}") break;
        }
        out += `(?:${alts.join("|")})`;
      } else if (c === "}") {
        throw new Error(`"${glob}": unmatched "}"`);
      } else {
        out += escapeRe(c);
        i += 1;
      }
    }
    return out;
  };
  const body = parse(false);
  return new RegExp(`^${body}$`);
}

// ---------------------------------------------------------------------------
// validateConfig: config/sdlc.json against config/sdlc.schema.json.
// ---------------------------------------------------------------------------
const SECURITY_AGENT = "sdlc-security-reviewer";
const SECURITY_MANDATORY = ["hotfix", "security-fix"];

export function validateConfig(config, opts = {}) {
  const file = opts.file ?? "config/sdlc.json";
  const errs = validateSchema(config, schemaFor("sdlc.schema.json", opts));
  // Semantic checks, only on a config the schema accepts: globs compile, security keeps its mandatory types.
  if (errs.length === 0) {
    const bad = (path, message) => errs.push({ path, message });
    for (const [agent, def] of Object.entries(config.specialists)) {
      def.paths.forEach((g, i) => {
        try { compileGlob(g); } catch (e) { bad(`specialists.${agent}.paths[${i}]`, e.message); }
      });
    }
    const sec = config.specialists[SECURITY_AGENT];
    if (!sec) bad(`specialists.${SECURITY_AGENT}`, "is required");
    else {
      if (sec.paths.length === 0) bad(`specialists.${SECURITY_AGENT}.paths`, "must not be empty");
      for (const key of ["types", "mandatoryFor"]) {
        for (const id of SECURITY_MANDATORY) {
          if (!sec[key].includes(id)) bad(`specialists.${SECURITY_AGENT}.${key}`, `must include "${id}"`);
        }
      }
    }
  }
  return { ok: errs.length === 0, errors: fmt(file, errs) };
}

// ---------------------------------------------------------------------------
// Template catalogue (ADR 0016)
// ---------------------------------------------------------------------------
const TEMPLATE_NAME = /^[a-z][a-z0-9-]*$/;

function pluginTemplatePath(pluginRoot, name) {
  const file = TEMPLATE_NAME.test(name) ? join(pluginRoot, "templates", `${name}.md`) : undefined;
  if (!file || !existsSync(file)) throw new Error(`unknown template "${name}"`);
  return file;
}

// The declaration on line 1: <!-- sdlc:requires {json} -->. Returns the object, or undefined.
export function parseRequires(text) {
  const m = text.split(/\r?\n/)[0].match(/^<!-- sdlc:requires (\{.*\}) -->$/);
  if (!m) return undefined;
  try { return JSON.parse(m[1]); } catch { return undefined; }
}

// Checks text against a declaration. Fenced code is ignored. Headings match a trimmed
// line exactly, table headers match trimmed cells, prefixes match the start of a line.
export function checkHeadings(text, requires = {}) {
  const lines = [];
  let fence = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; continue; }
    if (!fence) lines.push(line);
  }
  const missing = [];
  for (const h of requires.headings ?? []) {
    if (!lines.some((l) => l.trim() === h)) missing.push(`heading "${h}"`);
  }
  for (const cols of requires.tables ?? []) {
    const found = lines.some((l) => {
      const t = l.trim();
      if (!t.startsWith("|")) return false;
      const cells = t.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      return cells.length === cols.length && cells.every((c, i) => c === cols[i]);
    });
    if (!found) missing.push(`table header "${cols.join(" | ")}"`);
  }
  for (const p of requires.prefixes ?? []) {
    if (!lines.some((l) => l.startsWith(p))) missing.push(`line starting "${p}"`);
  }
  return { ok: missing.length === 0, missing };
}

// Name to absolute path: the repo override .sdlc/templates/<name>.md when present, else the plugin file.
export function resolveTemplates(pluginRoot, repoRoot, names) {
  const out = {};
  for (const name of names) {
    const plugin = pluginTemplatePath(pluginRoot, name);
    const override = repoRoot ? join(repoRoot, ".sdlc", "templates", `${name}.md`) : undefined;
    out[name] = override && existsSync(override) ? override : plugin;
  }
  return out;
}


// ---------------------------------------------------------------------------
// Layering (ADR 0015): plugin config and tracks, overlaid by <repo>/.sdlc/.
// ---------------------------------------------------------------------------
// Objects merge key by key. Arrays and scalars in the override replace the default.
export function deepMerge(base, over) {
  if (!isObject(base) || !isObject(over)) return over;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = k in base ? deepMerge(base[k], v) : v;
  return out;
}

// Merge arrays of {id} objects: an override entry merges into the entry with the same id
// (its fields replace, arrays included), and an unknown id goes to `unknown`.
function mergeById(base, over) {
  const unknown = [];
  const out = base.map((x) => ({ ...x }));
  for (const o of over) {
    const i = out.findIndex((x) => x.id === o.id);
    if (i < 0) unknown.push(o);
    else out[i] = { ...out[i], ...o };
  }
  return { out, unknown };
}

// Gate steps (G0 to G5) of the plugin's track must survive any override: same id and gate, same
// agents, skill, kind and phase, same relative order among gated steps, and not made planned or conditional. Returns error strings.
export function gateErrors(was, now, file) {
  const flat = (t) => [...(t.before ?? []), ...(t.after ?? [])];
  const after = flat(now);
  const errors = [];
  let last = -1;
  for (const s of flat(was).filter((x) => x.gate)) {
    const i = after.findIndex((x) => x.id === s.id);
    const n = after[i];
    const changed = !n || n.gate !== s.gate || (n.planned === true && s.planned !== true) || (n.condition !== undefined && s.condition === undefined) || i < last;
    if (changed) errors.push(`${file}: tracks.${was.id}: step "${s.id}" carries gate ${s.gate} and cannot be removed or changed by a repo`);
    else {
      last = i;
      for (const f of ["agents", "skill", "kind", "phase", "template"]) {
        if (!same(n[f], s[f])) errors.push(`${file}: tracks.${was.id}: step "${s.id}" carries gate ${s.gate} and its ${f} cannot be changed by a repo`);
      }
    }
  }
  // The track's resolved templates must still hold every template a gated step names.
  for (const s of flat(now).filter((x) => x.gate && x.template)) {
    if (!(now.templates ?? []).includes(s.template)) {
      errors.push(`${file}: tracks.${was.id}.templates: must include "${s.template}" (used by gated step "${s.id}")`);
    }
  }
  return errors;
}

const hasLoopStep = (t) => [...(t.before ?? []), ...(t.after ?? [])].some((s) => s.kind === "loop");

// Reads an optional JSON layer file. Returns {value} or {error}; absent gives {}.
function readLayer(file, label) {
  if (!existsSync(file)) return {};
  try {
    return { value: loadJson(file) };
  } catch (e) {
    return { error: `${label}: $: cannot read as JSON (${e.message})` };
  }
}

function mergeTracks(base, over, file) {
  const errors = [];
  if (!isObject(over)) return { errors: [`${file}: $: must be an object`] };
  const merged = { ...base };
  for (const [k, v] of Object.entries(over)) {
    if (["types", "loop", "tracks", "conditions", "triage"].includes(k)) continue;
    merged[k] = deepMerge(base[k], v);
  }
  if (over.types !== undefined) {
    merged.types = { ...base.types };
    for (const [id, def] of Object.entries(over.types)) {
      if (!(id in base.types)) errors.push(`${file}: types.${id}: a repo cannot add a new type id`);
      else merged.types[id] = deepMerge(base.types[id], def);
    }
  }
  if (over.triage !== undefined) merged.triage = deepMerge(base.triage, over.triage);
  if (over.conditions !== undefined) merged.conditions = deepMerge(base.conditions, over.conditions);
  if (over.loop !== undefined) {
    errors.push(`${file}: loop: the core loop is owned by the plugin and cannot be overridden by a repo`);
  }
  if (over.tracks !== undefined) {
    const { out, unknown } = mergeById(base.tracks, over.tracks);
    for (const t of unknown) errors.push(`${file}: tracks[${t.id}]: a repo cannot add a new track id`);
    merged.tracks = out;
    for (const o of over.tracks) {
      const was = base.tracks.find((t) => t.id === o.id);
      const now = out.find((t) => t.id === o.id);
      if (!was) continue;
      if (was.status === "planned" && now.status === "available") {
        errors.push(`${file}: tracks[${o.id}].status: a planned track cannot be marked available`);
      }
      if (now.usesLoop !== was.usesLoop) {
        errors.push(`${file}: tracks[${o.id}].usesLoop: a repo cannot change whether a track uses the loop`);
      }
      errors.push(...gateErrors(was, now, file));
      const ships = was.types.some((id) => base.types[id]?.shipsCode);
      if (ships && hasLoopStep(was) && !hasLoopStep(now)) {
        errors.push(`${file}: tracks[${o.id}]: the loop step cannot be removed from a track that serves a code-shipping type`);
      }
    }
  }
  return { merged, errors };
}

function listMd(dir) {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".md")).sort();
}

// resolve: plugin layer + <repo>/.sdlc/ layer. Pure reads. Returns
// {config, tracks, templates, repoInstructions, warnings, errors}. A key whose layer failed keeps the plugin value.
export function resolve(pluginRoot, repoRoot) {
  const errors = [];
  const warnings = [];
  const sdlc = repoRoot ? join(repoRoot, ".sdlc") : undefined;

  let config = loadJson(join(pluginRoot, "config", "sdlc.json"));
  let tracks = loadJson(join(pluginRoot, "config", "tracks.json"));
  const pluginTracks = tracks;

  if (sdlc) {
    const c = readLayer(join(sdlc, "config.json"), ".sdlc/config.json");
    if (c.error) errors.push(c.error);
    else if (c.value !== undefined) {
      const merged = deepMerge(config, c.value);
      const v = validateConfig(merged, { file: ".sdlc/config.json", pluginRoot });
      if (v.ok) config = merged;
      else errors.push(...v.errors);
    }
    const t = readLayer(join(sdlc, "tracks.json"), ".sdlc/tracks.json");
    if (t.error) errors.push(t.error);
    else if (t.value !== undefined) {
      const m = mergeTracks(pluginTracks, t.value, ".sdlc/tracks.json");
      errors.push(...m.errors);
      if (!m.errors.length) {
        const v = validateTracks(m.merged, { file: ".sdlc/tracks.json", pluginRoot, config });
        if (v.ok) tracks = m.merged;
        else errors.push(...v.errors);
      }
    }
  }

  // Template catalogue: the plugin's names, with a guarded repo override where one exists.
  const templates = {};
  const names = listMd(join(pluginRoot, "templates")).map((f) => f.replace(/\.md$/, ""));
  for (const n of names) templates[n] = join(pluginRoot, "templates", `${n}.md`);
  if (sdlc) {
    for (const f of listMd(join(sdlc, "templates"))) {
      const n = f.replace(/\.md$/, "");
      const label = join(".sdlc", "templates", f);
      if (!names.includes(n)) {
        warnings.push(`${label}: no plugin template named "${n}", so this file is not used`);
        continue;
      }
      const requires = parseRequires(readFileSync(templates[n], "utf8"));
      const result = checkHeadings(readFileSync(join(sdlc, "templates", f), "utf8"), requires);
      if (result.ok) templates[n] = join(sdlc, "templates", f);
      else for (const m of result.missing) errors.push(`${label}: missing ${m} (required by templates/${n}.md)`);
    }
  }

  // Repo instructions for known agents; a file for an unknown agent is a warning.
  const repoInstructions = {};
  if (sdlc) {
    const known = listMd(join(pluginRoot, "agents")).map((f) => f.replace(/\.md$/, ""));
    for (const f of listMd(join(sdlc, "agents"))) {
      const n = f.replace(/\.md$/, "");
      if (known.includes(n)) repoInstructions[n] = join(sdlc, "agents", f);
      else warnings.push(`${join(".sdlc", "agents", f)}: no agent named "${n}", so this file is not used`);
    }
  }

  return { config, tracks, templates, repoInstructions, warnings, errors };
}

// Paths longer than MAX_PATH_LENGTH are refused before matching (ReDoS guard). Also used for triage estimatedPaths.
export function longPathErrors(file, key, list) {
  const out = [];
  list.forEach((p, i) => {
    if (p.length > MAX_PATH_LENGTH) out.push(`${file}: ${key}[${i}]: path longer than ${MAX_PATH_LENGTH} characters`);
  });
  return out;
}

// ---------------------------------------------------------------------------
// Specialist resolution (AC-28). set = (types containing the run's type) union (paths matching a
// changed file) union run.add, minus run.remove, minus prRemove. A specialist whose mandatoryFor
// contains the type is always in the set; removing it is refused. Output follows config order.
// ---------------------------------------------------------------------------
export function resolveSpecialists(resolved, input) {
  const cfg = resolved.config?.specialists ?? {};
  const type = input.type;
  const files = [...new Set((input.changedFiles ?? []).map((f) => f.replace(/^(\.\/)+/, "")))].sort();
  const add = input.run?.add ?? [];
  const remove = new Set([...(input.run?.remove ?? []), ...(input.prRemove ?? [])]);
  const set = [];
  const refused = [];
  for (const agent of add) {
    if (!(agent in cfg)) refused.push({ agent, reason: `"${agent}" has no entry in config specialists, so it cannot be added` });
  }
  for (const [agent, def] of Object.entries(cfg)) {
    const reasons = [];
    if (def.types.includes(type)) reasons.push(`type ${type}`);
    const globs = def.paths.map((g) => [g, compileGlob(g)]);
    for (const f of files) {
      const hit = globs.find(([, re]) => re.test(f));
      if (hit) reasons.push(`path ${f} matches ${hit[0]}`);
    }
    if (add.includes(agent)) reasons.push("added for this run");
    const mandatory = def.mandatoryFor.includes(type);
    if (mandatory) reasons.push(`mandatory for ${type}`);
    if (!reasons.length) continue;
    if (remove.has(agent)) {
      if (mandatory) refused.push({ agent, reason: `"${agent}" is mandatory for ${type} and cannot be removed` });
      else continue;
    }
    set.push({ agent, reasons });
  }
  return { set, refused };
}

// ---------------------------------------------------------------------------
// Triage (AC-8, AC-10 to AC-13). Pure and deterministic: only the resolved tracks and config and the
// input are read. Confidence is never a self-rating: it counts signals and disqualifiers.
// ---------------------------------------------------------------------------
export const SIZES = ["S", "M", "L", "XL"];
const FACTS = ["newDependency", "dataMigration", "authChange", "publicInterface"];
const wordHit = (text, word) => new RegExp(`(?<![A-Za-z0-9_])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9_])`, "i").test(text);

// Every explicit signal in the input, in source order: label, prefix, bot.
function collectSignals(tracks, input) {
  const { labelPrefix, prefixes, bots } = tracks.triage.signals;
  const found = [];
  for (const l of input.labels ?? []) {
    const id = l.startsWith(labelPrefix) ? l.slice(labelPrefix.length) : undefined;
    if (id !== undefined && id in tracks.types) found.push({ source: "label", value: l, type: id });
  }
  const m = (input.request ?? "").match(/^\s*([A-Za-z]+)(?:\([^)]*\))?!?:/);
  const prefix = m?.[1].toLowerCase();
  if (prefix !== undefined && Object.hasOwn(prefixes, prefix)) found.push({ source: "prefix", value: prefix, type: prefixes[prefix] });
  const bot = Object.keys(bots).find((b) => b.toLowerCase() === (input.author ?? "").toLowerCase());
  if (bot !== undefined) found.push({ source: "bot", value: bot, type: bots[bot] });
  return found;
}

export function triage(resolved, input) {
  const { tracks, config } = resolved;
  const modelType = input.modelType;
  const found = collectSignals(tracks, input);
  // Signals that name different types conflict, and a conflict counts as no signal.
  const signal = found.length > 0 && found.every((x) => x.type === found[0].type) ? found[0] : null;
  const type = modelType; // the signal's type when it agrees with the model is the same type
  const facts = input.facts ?? {};
  const files = [...new Set((input.estimatedPaths ?? []).map((p) => p.replace(/^(\.\/)+/, "")))].sort();

  const disqualifiers = [];
  for (const d of tracks.triage.disqualifiers) {
    let evidence;
    if (d.kind === "words") {
      const hit = d.words.filter((w) => wordHit(input.request ?? "", w));
      if (hit.length) evidence = `words: ${hit.map((w) => JSON.stringify(w)).join(", ")}`;
    } else if (d.kind === "fact") {
      if (facts[d.fact] === true) evidence = `${d.fact} is true`;
    } else if (d.kind === "size") {
      const max = tracks.types[type]?.maxSize;
      if (max && SIZES.indexOf(input.estimatedSize) > SIZES.indexOf(max)) evidence = `estimated size ${input.estimatedSize} is above ${type} maxSize ${max}`;
    } else if (d.kind === "specialist-paths") {
      const hits = [];
      for (const f of files) {
        for (const def of Object.values(config.specialists ?? {})) {
          const g = def.paths.find((p) => compileGlob(p).test(f));
          if (g) { hits.push(`path ${f} matches ${g}`); break; }
        }
      }
      if (hits.length) evidence = hits.join("; ");
    }
    if (evidence !== undefined) disqualifiers.push({ id: d.id, evidence });
  }

  const confidence = signal && signal.type === modelType && disqualifiers.length === 0 ? "high" : "low";
  const track = tracks.tracks.find((t) => t.types.includes(type));
  const trackStatus = track?.status ?? "planned";
  const autoAccept = config.triage?.autoAccept ?? [];
  const decision = confidence === "high" && autoAccept.includes(type) && trackStatus === "available" ? "auto-accept" : "ask";
  return {
    type,
    track: track?.id ?? null,
    trackStatus,
    plannedRun: track?.plannedRun ?? null,
    confidence,
    signal,
    model: modelType,
    disqualifiers,
    decision,
    fallbackTrack: trackStatus === "planned" ? "UC2" : null,
    specialists: resolveSpecialists(resolved, { type, changedFiles: files }).set,
  };
}

// ---------------------------------------------------------------------------
// Run state (AC-9, AC-46). Three additive keys in the `sdlc-state` block: type, track, specialists.
// A block without them is a v0.3.0 block and means feature / UC2 / no specialist changes. Every other
// key, known or not (ticket keys included), passes through untouched, and the input is never mutated.
// ---------------------------------------------------------------------------
export const STATE_DEFAULTS = Object.freeze({ type: "feature", track: "UC2" });

export function stateErrors(block, file) {
  if (!isObject(block)) return [`${file}: $: must be an object`];
  const errs = [];
  const strings = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");
  if (block.type !== undefined && typeof block.type !== "string") errs.push(`${file}: type: must be a string`);
  if (block.track !== undefined && typeof block.track !== "string") errs.push(`${file}: track: must be a string`);
  const sp = block.specialists;
  if (sp !== undefined) {
    if (!isObject(sp)) errs.push(`${file}: specialists: must be an object with add and remove arrays of strings`);
    else for (const k of ["add", "remove"]) if (sp[k] !== undefined && !strings(sp[k])) errs.push(`${file}: specialists.${k}: must be an array of strings`);
  }
  return errs;
}

export function normaliseState(block) {
  const out = { ...block };
  out.type ??= STATE_DEFAULTS.type;
  out.track ??= STATE_DEFAULTS.track;
  out.specialists = { ...(block.specialists ?? {}), add: [...(block.specialists?.add ?? [])], remove: [...(block.specialists?.remove ?? [])] };
  return out;
}

// Field checks for a triage input. Returns error strings `<file>: <field>: <message>`.
export function triageInputErrors(input, file, tracks) {
  if (!isObject(input)) return [`${file}: $: must be an object`];
  const errs = [];
  const bad = (field, message) => errs.push(`${file}: ${field}: ${message}`);
  const strings = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");
  if (typeof input.request !== "string") bad("request", "must be a string");
  if (input.labels !== undefined && !strings(input.labels)) bad("labels", "must be an array of strings");
  if (input.author !== undefined && typeof input.author !== "string") bad("author", "must be a string");
  if (typeof input.modelType !== "string") bad("modelType", "must be a string");
  else if (!(input.modelType in tracks.types)) bad("modelType", `"${input.modelType}" is not a defined type`);
  if (input.facts !== undefined) {
    if (!isObject(input.facts)) bad("facts", "must be an object");
    else for (const k of FACTS) if (input.facts[k] !== undefined && typeof input.facts[k] !== "boolean") bad(`facts.${k}`, "must be true or false");
  }
  if (!SIZES.includes(input.estimatedSize)) bad("estimatedSize", `must be one of ${SIZES.join(", ")}`);
  if (input.estimatedPaths !== undefined) {
    if (!strings(input.estimatedPaths)) bad("estimatedPaths", "must be an array of strings");
    else errs.push(...longPathErrors(file, "estimatedPaths", input.estimatedPaths));
  }
  return errs;
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------
const FLAGS = {
  validate: ["--plugin", "--tracks", "--config"],
  templates: ["--plugin", "--repo", "--names"],
  guard: ["--plugin", "--file", "--as"],
  resolve: ["--plugin", "--repo"],
  specialists: ["--plugin", "--repo", "--input"],
  triage: ["--plugin", "--repo", "--input"],
  state: ["--input"],
};
const USAGE = "usage: sdlc.mjs validate [--plugin <root>] [--tracks <file>] [--config <file>] | templates --names a,b [--plugin <root>] [--repo <root>] | guard --file <f> --as <name> [--plugin <root>] | resolve [--plugin <root>] [--repo <root>] | specialists --input <file> [--plugin <root>] [--repo <root>] | triage --input <file> [--plugin <root>] [--repo <root>] | state --input <file>";

const statSyncSafe = (p) => { try { return statSync(p); } catch { return undefined; } };

function parseArgs(argv) {
  const [command, ...rest] = argv;
  if (!command) return { usage: "no command given" };
  if (!(command in FLAGS)) return { usage: `unknown command "${command}"` };
  const flags = {};
  for (let i = 0; i < rest.length; i += 2) {
    const flag = rest[i];
    if (!FLAGS[command].includes(flag)) return { usage: `unknown option "${flag}" for ${command}` };
    if (rest[i + 1] === undefined || rest[i + 1].startsWith("--")) return { usage: `option ${flag} needs a value` };
    flags[flag.slice(2)] = rest[i + 1];
  }
  return { command, flags };
}

// A file that cannot be read at all is a usage error (exit 2). One that reads but is not JSON is a rule failure (exit 1).
const UNREADABLE = new Set(["ENOENT", "EACCES", "EISDIR", "EPERM", "ENOTDIR"]);
const unreadable = (file, e) => `${file}: $: ${e.code === "ENOENT" || e.code === "ENOTDIR" ? "file not found" : `cannot read file (${e.code})`}\n`;

function readOrReport(file, errors, usage) {
  try {
    return loadJson(file);
  } catch (e) {
    if (UNREADABLE.has(e.code)) usage.push(unreadable(file, e).trimEnd());
    else errors.push(`${file}: $: cannot read as JSON (${e.message})`);
    return undefined;
  }
}

export function runCli(argv) {
  const parsed = parseArgs(argv);
  if (parsed.usage) {
    return { code: 2, stdout: "", stderr: `${USAGE} (${parsed.usage})` };
  }
  const root = resolvePath(parsed.flags.plugin ?? DEFAULT_PLUGIN_ROOT);
  const missingDir = (flag, dir) => (statSyncSafe(dir)?.isDirectory() ? undefined : { code: 2, stdout: "", stderr: `${flag} ${dir}: not a directory\n` });
  const bad = missingDir("--plugin", root) ?? (parsed.flags.repo ? missingDir("--repo", resolvePath(parsed.flags.repo)) : undefined);
  if (bad) return bad;
  if (parsed.command === "resolve") {
    let r;
    try {
      r = resolve(root, parsed.flags.repo && resolvePath(parsed.flags.repo));
    } catch (e) {
      if (UNREADABLE.has(e.code)) return { code: 2, stdout: "", stderr: unreadable(e.path ?? root, e) };
      return { code: 1, stdout: "", stderr: `${e.message}\n` };
    }
    return {
      code: r.errors.length ? 1 : 0,
      stdout: `${JSON.stringify(r, null, 2)}\n`,
      stderr: [...r.errors.map((e) => `${e}\n`), ...r.warnings.map((w) => `warning: ${w}\n`)].join(""),
    };
  }
  if (parsed.command === "state") {
    const file = parsed.flags.input;
    if (!file) return { code: 2, stdout: "", stderr: `${USAGE} (state needs --input)` };
    const errors = [];
    const usage = [];
    const block = readOrReport(file, errors, usage);
    if (usage.length) return { code: 2, stdout: "", stderr: `${usage[0]}\n` };
    if (block !== undefined) errors.push(...stateErrors(block, file));
    if (errors.length) return { code: 1, stdout: "", stderr: errors.map((e) => `${e}\n`).join("") };
    return { code: 0, stdout: `${JSON.stringify(normaliseState(block), null, 2)}\n`, stderr: "" };
  }
  if (parsed.command === "specialists") {
    const file = parsed.flags.input;
    if (!file) return { code: 2, stdout: "", stderr: `${USAGE} (specialists needs --input)` };
    const errors = [];
    const usage = [];
    const input = readOrReport(file, errors, usage);
    if (usage.length) return { code: 2, stdout: "", stderr: `${usage[0]}\n` };
    if (input !== undefined) {
      const strings = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");
      if (!isObject(input)) errors.push(`${file}: $: must be an object`);
      else {
        if (typeof input.type !== "string") errors.push(`${file}: type: must be a string`);
        if (!strings(input.changedFiles)) errors.push(`${file}: changedFiles: must be an array of strings`);
        else errors.push(...longPathErrors(file, "changedFiles", input.changedFiles));
        for (const [k, v] of [["run.add", input.run?.add], ["run.remove", input.run?.remove], ["prRemove", input.prRemove]]) {
          if (v !== undefined && !strings(v)) errors.push(`${file}: ${k}: must be an array of strings`);
        }
        if (input.run !== undefined && !isObject(input.run)) errors.push(`${file}: run: must be an object`);
      }
    }
    if (errors.length) return { code: 1, stdout: "", stderr: errors.map((e) => `${e}\n`).join("") };
    let r;
    try {
      r = resolve(root, parsed.flags.repo && resolvePath(parsed.flags.repo));
    } catch (e) {
      if (UNREADABLE.has(e.code)) return { code: 2, stdout: "", stderr: unreadable(e.path ?? root, e) };
      return { code: 1, stdout: "", stderr: `${e.message}\n` };
    }
    if (r.errors.length) return { code: 1, stdout: "", stderr: r.errors.map((e) => `${e}\n`).join("") };
    return { code: 0, stdout: `${JSON.stringify(resolveSpecialists(r, input), null, 2)}\n`, stderr: "" };
  }
  if (parsed.command === "triage") {
    const file = parsed.flags.input;
    if (!file) return { code: 2, stdout: "", stderr: `${USAGE} (triage needs --input)` };
    const errors = [];
    const usage = [];
    const input = readOrReport(file, errors, usage);
    if (usage.length) return { code: 2, stdout: "", stderr: `${usage[0]}\n` };
    let r;
    try {
      r = resolve(root, parsed.flags.repo && resolvePath(parsed.flags.repo));
    } catch (e) {
      if (UNREADABLE.has(e.code)) return { code: 2, stdout: "", stderr: unreadable(e.path ?? root, e) };
      return { code: 1, stdout: "", stderr: `${e.message}\n` };
    }
    if (r.errors.length) return { code: 1, stdout: "", stderr: r.errors.map((e) => `${e}\n`).join("") };
    if (input !== undefined) errors.push(...triageInputErrors(input, file, r.tracks));
    if (errors.length) return { code: 1, stdout: "", stderr: errors.map((e) => `${e}\n`).join("") };
    return { code: 0, stdout: `${JSON.stringify(triage(r, input), null, 2)}\n`, stderr: "" };
  }
  if (parsed.command === "templates") {
    if (!parsed.flags.names) return { code: 2, stdout: "", stderr: `${USAGE} (templates needs --names)` };
    try {
      const map = resolveTemplates(root, parsed.flags.repo && resolvePath(parsed.flags.repo), parsed.flags.names.split(",").filter(Boolean));
      return { code: 0, stdout: `${JSON.stringify(map, null, 2)}\n`, stderr: "" };
    } catch (e) {
      return { code: 1, stdout: "", stderr: `${e.message}\n` };
    }
  }
  if (parsed.command === "guard") {
    if (!parsed.flags.file || !parsed.flags.as) return { code: 2, stdout: "", stderr: `${USAGE} (guard needs --file and --as)` };
    let requires;
    try {
      requires = parseRequires(readFileSync(pluginTemplatePath(root, parsed.flags.as), "utf8"));
    } catch (e) {
      return { code: 1, stdout: "", stderr: `${e.message}\n` };
    }
    if (!requires) return { code: 1, stdout: "", stderr: `templates/${parsed.flags.as}.md: line 1: no sdlc:requires declaration\n` };
    let text;
    try { text = readFileSync(parsed.flags.file, "utf8"); } catch (e) {
      return { code: 2, stdout: "", stderr: unreadable(parsed.flags.file, e) };
    }
    const result = checkHeadings(text, requires);
    return { code: result.ok ? 0 : 1, stdout: `${JSON.stringify(result, null, 2)}\n`, stderr: result.missing.map((m) => `${parsed.flags.file}: missing ${m} (required by templates/${parsed.flags.as}.md)\n`).join("") };
  }
  const tracksFile = parsed.flags.tracks ?? join(root, "config", "tracks.json");
  const configFile = parsed.flags.config ?? join(root, "config", "sdlc.json");
  const errors = [];
  const usage = [];
  const config = readOrReport(configFile, errors, usage);
  const tracks = readOrReport(tracksFile, errors, usage);
  if (usage.length) return { code: 2, stdout: "", stderr: usage.map((u) => `${u}\n`).join("") };
  if (config !== undefined) errors.push(...validateConfig(config, { file: configFile, pluginRoot: root }).errors);
  if (tracks !== undefined) errors.push(...validateTracks(tracks, { file: tracksFile, pluginRoot: root, config }).errors);
  const result = { ok: errors.length === 0, errors };
  return { code: result.ok ? 0 : 1, stdout: `${JSON.stringify(result, null, 2)}\n`, stderr: errors.map((e) => `${e}\n`).join("") };
}

if (process.argv[1] && resolvePath(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { code, stdout, stderr } = runCli(process.argv.slice(2));
  if (stdout) process.stdout.write(stdout);
  if (stderr) process.stderr.write(stderr.endsWith("\n") ? stderr : `${stderr}\n`);
  process.exitCode = code;
}
