import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractComposeImageReferences,
  extractDockerfileBaseImages,
  findMutableImageReferences,
  isImmutableImageReference,
} from './check-lab-image-pins.mjs';

const digest = 'a'.repeat(64);

test('accepts a complete immutable OCI digest reference', () => {
  assert.equal(isImmutableImageReference(`registry.example/tool@sha256:${digest}`), true);
});

test('rejects mutable tags, untagged references and abbreviated digests', () => {
  for (const reference of [
    'bkimminich/juice-shop:latest',
    'ghcr.io/zaproxy/zaproxy:stable',
    'webgoat/webgoat:v2026.5',
    'kalilinux/kali-rolling',
    'registry.example/tool@sha256:abcd',
  ]) assert.equal(isImmutableImageReference(reference), false, reference);
});

test('extracts Compose image references without consuming comments', () => {
  assert.deepEqual(
    extractComposeImageReferences('services:\n  app:\n    image: example/app:latest # mutable\n'),
    ['example/app:latest'],
  );
});

test('extracts Dockerfile FROM references and ignores scratch', () => {
  assert.deepEqual(
    extractDockerfileBaseImages('FROM scratch\nFROM --platform=linux/amd64 example/base:rolling AS base\n'),
    ['example/base:rolling'],
  );
});

test('reports mutable references across Compose and Dockerfile inputs', () => {
  const findings = findMutableImageReferences({
    compose: 'image: example/app:latest\nimage: example/db@sha256:' + digest + '\n',
    dockerfile: 'FROM example/base:rolling\n',
  });
  assert.deepEqual(findings, [
    { source: 'docker-compose.yml', reference: 'example/app:latest' },
    { source: 'Dockerfile.kali', reference: 'example/base:rolling' },
  ]);
});
