import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'web/src/agent-run');

// This is an intentional retained subset, not the full upstream agent-run pin. Canonical
// re-vendoring and direct source comparison happen separately; this check detects local edits,
// an omitted listed file, and an extra file left beside the subset.
test('agent-run retained subset: every file and only the pinned files are present, unchanged', () => {
  const pin = path.join(dir, 'agent-run.sha256');
  const entries = fs.readFileSync(pin, 'utf8').split('\n')
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const match = /^([0-9a-f]{64})  ([A-Za-z0-9_.\/-]+)$/.exec(line);
      assert.ok(match, `a valid pin entry: ${line}`);
      return { hash: match[1], rel: match[2] };
    });
  assert.equal(new Set(entries.map((e) => e.rel)).size, entries.length, 'no file is pinned twice');
  for (const { hash, rel } of entries) {
    const file = path.join(dir, rel);
    const stat = fs.lstatSync(file);
    assert.ok(stat.isFile() && !stat.isSymbolicLink(), `${rel}: a regular file`);
    assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'), hash, rel);
  }
  const files = [];
  const walk = (relative = '') => {
    for (const entry of fs.readdirSync(path.join(dir, relative), { withFileTypes: true })) {
      const rel = path.posix.join(relative, entry.name);
      if (entry.isDirectory()) walk(rel);
      else if (rel !== 'agent-run.sha256' && rel !== 'README.md') files.push(rel);
    }
  };
  walk();
  assert.deepEqual(files.sort(), entries.map((e) => e.rel).sort(), 'no missing or unpinned retained implementation');
});
