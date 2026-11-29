// Knowledge base: chunking + BM25 keyword retrieval for large knowledge bases.
// Small/medium knowledge bases are passed to the model in full (see chat.js).
import { all } from './db.js';

const STOPWORDS = new Set(
  ('a an and are as at be but by can do does for from has have how i in is it its me my of on or our so that the their them ' +
    'there they this to us was we what when where which who why will with you your about any could would should please tell ' +
    'want know need get give also just like').split(' '),
);

export function tokenize(text) {
  const words = String(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const out = [];
  for (let w of words) {
    if (STOPWORDS.has(w) || (w.length < 2 && !/\d/.test(w))) continue;
    if (w.length > 4 && w.endsWith('ies')) w = w.slice(0, -3) + 'y';
    else if (w.length > 4 && /(ches|shes|sses|xes|zes)$/.test(w)) w = w.slice(0, -2);
    else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) w = w.slice(0, -1);
    out.push(w);
  }
  return out;
}

/** Split text into ~maxChars chunks along headings and paragraph breaks. */
export function chunkText(text, maxChars = 1400) {
  const blocks = text.split(/\n(?=#{1,6} )|\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const chunks = [];
  let current = '';
  let heading = '';
  const push = () => {
    if (current.trim()) chunks.push(current.trim());
    current = '';
  };
  for (const block of blocks) {
    if (/^#{1,6} /.test(block)) heading = block.split('\n')[0];
    const pieces = block.length > maxChars ? splitLong(block, maxChars) : [block];
    for (const piece of pieces) {
      if (current.length + piece.length + 2 > maxChars) {
        push();
        if (heading && !piece.startsWith(heading)) current = heading + '\n';
      }
      current += (current && !current.endsWith('\n') ? '\n\n' : '') + piece;
    }
  }
  push();
  return chunks;
}

function splitLong(block, maxChars) {
  const lines = block.split('\n');
  const out = [];
  let cur = '';
  for (const line of lines) {
    if (line.length > maxChars) {
      if (cur) { out.push(cur); cur = ''; }
      for (let i = 0; i < line.length; i += maxChars) out.push(line.slice(i, i + maxChars));
      continue;
    }
    if (cur.length + line.length + 1 > maxChars) { out.push(cur); cur = ''; }
    cur += (cur ? '\n' : '') + line;
  }
  if (cur) out.push(cur);
  return out;
}

const indexCache = new Map(); // botId -> { version, index }

export function readySources(botId) {
  return all(
    `SELECT id, name, type, content, char_count FROM sources WHERE bot_id = ? AND status = 'ready' ORDER BY created_at`,
    botId,
  );
}

function buildIndex(sources) {
  const docs = [];
  for (const s of sources) {
    for (const text of chunkText(s.content)) {
      const tokens = tokenize(text + ' ' + s.name);
      const tf = new Map();
      for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
      docs.push({ source: s.name, text, tf, len: tokens.length });
    }
  }
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  const avgLen = docs.reduce((a, d) => a + d.len, 0) / Math.max(1, docs.length);
  return { docs, df, avgLen };
}

export function getIndex(bot) {
  const cached = indexCache.get(bot.id);
  if (cached && cached.version === bot.kb_version) return cached.index;
  const index = buildIndex(readySources(bot.id));
  indexCache.set(bot.id, { version: bot.kb_version, index });
  return index;
}

export function search(index, query, k = 14) {
  const q = [...new Set(tokenize(query))];
  if (!q.length || !index.docs.length) return [];
  const N = index.docs.length;
  const k1 = 1.4;
  const b = 0.75;
  const scored = index.docs.map((d, i) => {
    let score = 0;
    for (const t of q) {
      const f = d.tf.get(t);
      if (!f) continue;
      const n = index.df.get(t) || 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / index.avgLen)));
    }
    return { i, score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b2) => b2.score - a.score)
    .slice(0, k)
    .sort((a, b2) => a.i - b2.i) // keep document order for readability
    .map((s) => index.docs[s.i]);
}
