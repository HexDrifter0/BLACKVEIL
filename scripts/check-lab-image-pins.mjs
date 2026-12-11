#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function isImmutableImageReference(reference) {
  return typeof reference === 'string'
    && /^[^\\s@]+@sha256:[a-f0-9]{64}$/i.test(reference.trim());
}

export function extractComposeImageReferences(source) {
  return [...source.matchAll(/^\\s*image:\\s*["']?([^\\s"'#]+)["']?\\s*(?:#.*)?$/gm)]
    .map((match) => match[1]);
}

export function extractDockerfileBaseImages(source) {
  return [...source.matchAll(/^\\s*FROM\\s+(?:--platform=\\S+\\s+)?([^\\s]+)(?:\\s+AS\\s+[^\\s]+)?\\s*$/gim)]
    .map((match) => match[1])
    .filter((reference) => reference.toLowerCase() !== 'scratch');
}

export function findMutableImageReferences({ compose, dockerfile }) {
  const references = [
    ...extractComposeImageReferences(compose).map((reference) => ({ source: 'docker-compose.yml', reference })),
    ...extractDockerfileBaseImages(dockerfile).map((reference) => ({ source: 'Dockerfile.kali', reference })),
  ];
  return references.filter(({ reference }) => !isImmutableImageReference(reference));
}

const invokedPath = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : null;

if (invokedPath === import.meta.url) {
  const compose = readFileSync(new URL('../labs/docker-compose.yml', import.meta.url), 'utf8');
  const dockerfile = readFileSync(new URL('../labs/Dockerfile.kali', import.meta.url), 'utf8');
  const mutable = findMutableImageReferences({ compose, dockerfile });
  if (mutable.length) {
    console.error('[lab-image-pins] FAIL: every external image must use an immutable sha256 digest.');
    for (const item of mutable) console.error(`- ${item.source}: ${item.reference}`);
    process.exitCode = 1;
  } else {
    console.log('[lab-image-pins] PASS: all external image references are digest-pinned.');
  }
}
