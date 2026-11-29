import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'askbase-kb-'));
const { chunkText, tokenize, search } = await import('../src/kb.js');

test('tokenize normalizes plurals and drops stopwords', () => {
  assert.deepEqual(tokenize('What are the fees for courses?'), ['fee', 'course']);
  assert.deepEqual(tokenize('batches classes status'), ['batch', 'class', 'status']);
});

test('chunkText keeps chunks under the limit and carries headings', () => {
  const text = '# Courses\n\n' + Array.from({ length: 40 }, (_, i) => `Course ${i}: details about course number ${i}.`).join('\n\n');
  const chunks = chunkText(text, 300);
  assert.ok(chunks.length > 3);
  for (const c of chunks) assert.ok(c.length <= 320, `chunk too long: ${c.length}`);
  assert.ok(chunks.slice(1).every((c) => c.startsWith('# Courses')));
});

test('BM25 search ranks the relevant chunk first', () => {
  const docs = [
    { source: 'a', text: 'Refund policy: full refund within 7 days.' },
    { source: 'b', text: 'Data Science course fee is 23,000 for 75 days.' },
    { source: 'c', text: 'Our office is open Monday to Saturday.' },
  ].map((d) => {
    const tokens = tokenize(d.text);
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    return { ...d, tf, len: tokens.length };
  });
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  const index = { docs, df, avgLen: docs.reduce((a, d) => a + d.len, 0) / docs.length };
  const hits = search(index, 'how much is the data science fee', 1);
  assert.equal(hits[0].source, 'b');
});
