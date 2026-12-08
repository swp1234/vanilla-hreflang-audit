import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { auditHreflangDirectory } from '../index.js';

test('passes on reciprocal indexable siblings with x-default', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hl-ok-'));
  try {
    fs.mkdirSync(path.join(dir, 'en'));
    fs.mkdirSync(path.join(dir, 'ko'));
    const alts = [
      '<link rel="alternate" hreflang="en" href="https://example.com/en/guide.html">',
      '<link rel="alternate" hreflang="ko" href="https://example.com/ko/guide.html">',
      '<link rel="alternate" hreflang="x-default" href="https://example.com/en/guide.html">',
    ].join('');
    fs.writeFileSync(path.join(dir, 'en/guide.html'), alts);
    fs.writeFileSync(path.join(dir, 'ko/guide.html'), alts);
    const res = auditHreflangDirectory(dir, { origin: 'https://example.com' });
    assert.equal(res.ok, true);
    assert.equal(res.issues.length, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('flags hreflang->noindex, hreflang->404, missing x-default, and broken reciprocity', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hl-bad-'));
  try {
    fs.mkdirSync(path.join(dir, 'en'));
    fs.mkdirSync(path.join(dir, 'ko'));
    fs.mkdirSync(path.join(dir, 'fr'));
    fs.writeFileSync(
      path.join(dir, 'en/guide.html'),
      '<link rel="alternate" hreflang="en" href="https://example.com/en/guide.html">' +
      '<link rel="alternate" hreflang="ko" href="https://example.com/ko/guide.html">' +
      '<link rel="alternate" hreflang="fr" href="https://example.com/fr/guide.html">' +
      '<link rel="alternate" hreflang="ja" href="https://example.com/ja/guide.html">'
    );
    fs.writeFileSync(path.join(dir, 'ko/guide.html'), '<meta name="robots" content="noindex, follow">');
    fs.writeFileSync(path.join(dir, 'fr/guide.html'), '<link rel="alternate" hreflang="x-default" href="https://example.com/en/guide.html">');
    const res = auditHreflangDirectory(dir, { origin: 'https://example.com' });
    assert.equal(res.ok, false);
    const types = new Set(res.issues.map((i) => i.type));
    assert.ok(types.has('missing_x_default'));
    assert.ok(types.has('hreflang_noindex'));
    assert.ok(types.has('hreflang_404'));
    assert.ok(types.has('broken_reciprocity'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
