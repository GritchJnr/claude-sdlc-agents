# Invalid tracks fixtures

Each `*.json` file here is a patch description, not a standalone tracks file. It holds an `ops` list
(`set`, `remove`, `push`) that `tracks.test.mjs` applies to a copy of the real `config/tracks.json`
with `applyOps`, then checks that validation fails at the stated path.
