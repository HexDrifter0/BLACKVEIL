import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

function assertLoopbackScript(script, name) {
  assert.equal(typeof script, 'string', `${name} must be a command string`);
  assert.match(script, /(?:^|\s)--host\s+127\.0\.0\.1(?:\s|$)/);
  assert.doesNotMatch(script, /(?:^|\s)--host(?:=|\s)0\.0\.0\.0(?:\s|$)/);
}

test('Vite development server binds to IPv4 loopback', () => {
  assertLoopbackScript(packageJson.scripts.dev, 'dev');
});

test('Vite preview server binds to IPv4 loopback', () => {
  assertLoopbackScript(packageJson.scripts.preview, 'preview');
});
