import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';

test('instruction chains fit the context budget and point to existing references', () => {
  const root = resolve(import.meta.dirname, '..');
  const files = globSync('**/AGENTS.md', {
    cwd: root,
    exclude: ['**/node_modules/**', '.git/**', 'dist/**', 'output/**', 'outputs/**', 'artifacts/**', 'public/**'],
  });
  const sizes = new Map();
  for (const file of files) {
    const directory = dirname(resolve(root, file));
    const text = readFileSync(resolve(root, file), 'utf8');
    sizes.set(directory, Buffer.byteLength(text));
    for (const [, link] of text.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^https?:/.test(link)) continue;
      const [target, anchor] = link.split('#');
      const body = readFileSync(target ? resolve(directory, target) : resolve(root, file), 'utf8');
      if (!anchor) continue;
      const headings = [...body.matchAll(/^#+ (.+)$/gm)].map(([, title]) => title.trim().toLowerCase().replace(/\s+/g, '-'));
      assert.ok(headings.includes(decodeURIComponent(anchor)), `${file}: ${link}`);
    }
  }
  for (const directory of sizes.keys()) {
    let bytes = 0;
    for (let current = directory; current !== dirname(root); current = dirname(current)) bytes += sizes.get(current) ?? 0;
    assert.ok(bytes <= 32768, `${directory}: ${bytes} bytes`);
  }
});
