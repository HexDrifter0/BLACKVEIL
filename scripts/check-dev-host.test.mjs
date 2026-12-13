import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('Vite development server binds to IPv4 loopback', () => {
  assert.match(packageJson.scripts.dev, /(?:^|\\s)--host\\s+127\\.0\\.0\\.1(?:\\s|$)/);
  assert.doesNotMatch(packageJson.scripts.dev, /(?:0\\.0\\.0\\.0|--host(?:=|\\s)0\\.0\\.0\\.0)/);
});

test('Vite preview server binds to IPv4 loopback', () => {
  assert.match(packageJson.scripts.preview, /(?:^|\\s)--host\\s+127\\.0\\.0\\.1(?:\\s|$)/);
  assert.doesNotMatch(packageJson.scripts.preview, /(?:0\\.0\\.0\\.0|--host(?:=|\\s)0\\.0\\.0\\.0)/);
});
