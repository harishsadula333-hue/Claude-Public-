// AskBase — build a knowledge-grounded AI chatbot from your documents,
// then publish it with a shareable public link.
import express from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import QRCode from 'qrcode';

import { config, rootDir } from './src/config.js';
import { one, all, run, newId, now, randomCode, tx } from './src/db.js';
import { requireUser, currentUser, signup, login, createSession, destroySession, httpError } from './src/auth.js';
import { extractFile, extractUrl, cleanText, SUPPORTED_EXTENSIONS } from './src/extract.js';
import { llmStatus, streamChat, generateProfile, friendlyError, isLlmError, profileCharLimit } from './src/llm.js';
import { buildRequest, publicBotView, parseList, PERSONA_KEYS } from './src/chat.js';
import { readySources } from './src/kb.js';

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? true : process.env.TRUST_PROXY);
app.use(express.json({ limit: '6mb' }));
app.use(cookieParser());
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const uploadsDir = path.join(config.dataDir, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 30 },
});

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const baseUrl = (req) => config.publicBaseUrl || `${req.protocol}://${req.get('host')}`;

// ---------------------------------------------------------------- helpers
function ownedBot(req) {
  const bot = one('SELECT * FROM bots WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!bot) throw httpError(404, 'Chatbot not found.');
  return bot;
}

function bumpKb(botId) {
  run('UPDATE bots SET kb_version = kb_version + 1, updated_at = ? WHERE id = ?', now(), botId);
}

function sourceView(s) {
  return {
    id: s.id, type: s.type, name: s.name, mime: s.mime, size: s.size, status: s.status,
    error: s.error, note: s.note, char_count: s.char_count, created_at: s.created_at,
  };
}

function botView(bot, req) {
  const stats = one(
    `SELECT
      (SELECT COUNT(*) FROM sources WHERE bot_id = $id) AS sources,
      (SELECT COUNT(*) FROM sources WHERE bot_id = $id AND status = 'ready') AS ready_sources,
      (SELECT COUNT(*) FROM sources WHERE bot_id = $id AND status = 'processing') AS processing_sources,
      (SELECT COALESCE(SUM(char_count),0) FROM sources WHERE bot_id = $id AND status = 'ready') AS chars,
      (SELECT COUNT(*) FROM conversations WHERE bot_id = $id AND channel = 'public') AS conversations,
      (SELECT COUNT(*) FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE c.bot_id = $id AND c.channel = 'public' AND m.role = 'user') AS questions,
      (SELECT COUNT(*) FROM leads WHERE bot_id = $id) AS leads,
      (SELECT COUNT(*) FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE c.bot_id = $id AND m.feedback = 1) AS thumbs_up,
      (SELECT COUNT(*) FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE c.bot_id = $id AND m.feedback = -1) AS thumbs_down`,
    { $id: bot.id },
  );
  return {
    id: bot.id,
    slug: bot.slug,
    name: bot.name,
    company_name: bot.company_name,
    tagline: bot.tagline,
    welcome_message: bot.welcome_message,
    persona: bot.persona,
    custom_instructions: bot.custom_instructions,
    contact_info: bot.contact_info,
    brand_color: bot.brand_color,
    avatar: bot.avatar,
    starter_questions: parseList(bot.starter_questions),
    topics: parseList(bot.topics),
    summary: bot.summary,
    leads_enabled: Boolean(bot.leads_enabled),
    status: bot.status,
    published: Boolean(bot.published),
    needs_rebuild: bot.status === 'built' && bot.built_kb_version !== bot.kb_version,
    built_at: bot.built_at,
    created_at: bot.created_at,
    updated_at: bot.updated_at,
    public_url: `${baseUrl(req)}/c/${bot.slug}`,
    stats,
  };
}

function slugify(name) {
  const base = String(name).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 40).replace(/^-|-$/g, '');
  return `${base || 'bot'}-${randomCode(5)}`;
}

// ---------------------------------------------------------------- background extraction queue
const queue = [];
let active = 0;
const MAX_ACTIVE = 3;

function enqueue(job) {
  queue.push(job);
  pump();
}
function pump() {
  while (active < MAX_ACTIVE && queue.length) {
    const job = queue.shift();
    active++;
    processSource(job).finally(() => {
      active--;
      pump();
    });
  }
}

async function processSource({ sourceId, filePath, filename }) {
  try {
    const buffer = await fs.promises.readFile(filePath);
    const { text, note } = await extractFile({ buffer, filename });
    const content = cleanText(text);
    if (!content) throw new Error('No readable text was found in this file.');
    const src = one('SELECT bot_id FROM sources WHERE id = ?', sourceId);
    if (!src) return; // deleted meanwhile
    run(`UPDATE sources SET status = 'ready', content = ?, char_count = ?, note = ?, error = '' WHERE id = ?`, content, content.length, note || '', sourceId);
    bumpKb(src.bot_id);
  } catch (err) {
    console.error(`[extract] ${filename}:`, err.message);
    const msg = isLlmError(err) ? friendlyError(err) : err.message && err.message.length < 220 ? err.message : 'Could not read this file.';
    run(`UPDATE sources SET status = 'error', error = ? WHERE id = ?`, msg, sourceId);
  }
}

// Resume anything interrupted by a restart.
for (const s of all(`SELECT id, name, mime FROM sources WHERE status = 'processing' AND type = 'file'`)) {
  const filePath = path.join(uploadsDir, s.id + path.extname(s.name).toLowerCase());
  if (fs.existsSync(filePath)) enqueue({ sourceId: s.id, filePath, filename: s.name });
  else run(`UPDATE sources SET status = 'error', error = 'Processing was interrupted. Please upload again.' WHERE id = ?`, s.id);
}

// ---------------------------------------------------------------- auth + status
app.get('/api/status', (req, res) => {
  res.json({ llm: llmStatus(), supported_extensions: SUPPORTED_EXTENSIONS, max_upload_mb: config.maxUploadMb, personas: PERSONA_KEYS });
});

app.post('/api/auth/signup', wrap(async (req, res) => {
  const user = signup(req.body || {});
  createSession(res, user.id);
  res.json({ user });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const user = login(req.body || {});
  createSession(res, user.id);
  res.json({ user });
}));

app.post('/api/auth/logout', (req, res) => {
  destroySession(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: currentUser(req) });
});

// ---------------------------------------------------------------- bots (owner)
app.get('/api/bots', requireUser, (req, res) => {
  const bots = all('SELECT * FROM bots WHERE user_id = ? ORDER BY updated_at DESC', req.user.id);
  res.json({ bots: bots.map((b) => botView(b, req)) });
});

app.post('/api/bots', requireUser, (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 60) || 'My Assistant';
  const id = newId();
  const t = now();
  run(
    `INSERT INTO bots (id, user_id, slug, name, company_name, avatar, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    id, req.user.id, slugify(req.body?.company_name || name), name, String(req.body?.company_name || '').trim().slice(0, 100), '', t, t,
  );
  res.json({ bot: botView(one('SELECT * FROM bots WHERE id = ?', id), req) });
});

app.get('/api/bots/:id', requireUser, (req, res) => {
  const bot = ownedBot(req);
  const sources = all('SELECT * FROM sources WHERE bot_id = ? ORDER BY created_at DESC', bot.id);
  res.json({ bot: botView(bot, req), sources: sources.map(sourceView) });
});

const EDITABLE = {
  name: (v) => String(v).trim().slice(0, 60) || 'Assistant',
  company_name: (v) => String(v).trim().slice(0, 100),
  tagline: (v) => String(v).trim().slice(0, 160),
  welcome_message: (v) => String(v).trim().slice(0, 600),
  persona: (v) => (PERSONA_KEYS.includes(v) ? v : 'professional'),
  custom_instructions: (v) => String(v).slice(0, 4000),
  contact_info: (v) => String(v).slice(0, 1000),
  brand_color: (v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : '#4f46e5'),
  avatar: (v) => String(v).trim().slice(0, 4),
  leads_enabled: (v) => (v ? 1 : 0),
  starter_questions: (v) => JSON.stringify((Array.isArray(v) ? v : []).map((q) => String(q).trim().slice(0, 140)).filter(Boolean).slice(0, 8)),
};

app.patch('/api/bots/:id', requireUser, (req, res) => {
  const bot = ownedBot(req);
  const sets = [];
  const vals = [];
  for (const [key, fn] of Object.entries(EDITABLE)) {
    if (req.body && key in req.body) {
      sets.push(`${key} = ?`);
      vals.push(fn(req.body[key]));
    }
  }
  if (sets.length) run(`UPDATE bots SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`, ...vals, now(), bot.id);
  res.json({ bot: botView(one('SELECT * FROM bots WHERE id = ?', bot.id), req) });
});

app.delete('/api/bots/:id', requireUser, (req, res) => {
  const bot = ownedBot(req);
  for (const s of all('SELECT id, name FROM sources WHERE bot_id = ?', bot.id)) removeUpload(s);
  run('DELETE FROM bots WHERE id = ?', bot.id);
  res.json({ ok: true });
});

function removeUpload(s) {
  const p = path.join(uploadsDir, s.id + path.extname(s.name).toLowerCase());
  fs.promises.unlink(p).catch(() => {});
}

function checkSourceLimit(botId, adding = 1) {
  const n = one('SELECT COUNT(*) AS n FROM sources WHERE bot_id = ?', botId).n;
  if (n + adding > config.maxSourcesPerBot) throw httpError(400, `A chatbot can have at most ${config.maxSourcesPerBot} sources.`);
}

// ---------------------------------------------------------------- knowledge sources
app.post('/api/bots/:id/sources/files', requireUser, upload.array('files', 30), wrap(async (req, res) => {
  const bot = ownedBot(req);
  const files = req.files || [];
  if (!files.length) throw httpError(400, 'Please choose at least one file.');
  checkSourceLimit(bot.id, files.length);
  const created = [];
  for (const f of files) {
    // multer gives latin1-decoded names; restore UTF-8.
    const filename = Buffer.from(f.originalname, 'latin1').toString('utf8').slice(0, 200);
    const ext = path.extname(filename).toLowerCase();
    const id = newId();
    const row = { id, bot_id: bot.id, type: 'file', name: filename, mime: f.mimetype || '', size: f.size };
    if (!SUPPORTED_EXTENSIONS.includes(ext)) {
      run(`INSERT INTO sources (id, bot_id, type, name, mime, size, status, error, created_at) VALUES (?, ?, 'file', ?, ?, ?, 'error', ?, ?)`,
        id, bot.id, filename, row.mime, row.size, `Unsupported file type "${ext || 'unknown'}".`, now());
    } else {
      const filePath = path.join(uploadsDir, id + ext);
      await fs.promises.writeFile(filePath, f.buffer);
      run(`INSERT INTO sources (id, bot_id, type, name, mime, size, status, created_at) VALUES (?, ?, 'file', ?, ?, ?, 'processing', ?)`,
        id, bot.id, filename, row.mime, row.size, now());
      enqueue({ sourceId: id, filePath, filename });
    }
    created.push(sourceView(one('SELECT * FROM sources WHERE id = ?', id)));
  }
  run('UPDATE bots SET updated_at = ? WHERE id = ?', now(), bot.id);
  res.json({ sources: created });
}));

app.post('/api/bots/:id/sources/text', requireUser, (req, res) => {
  const bot = ownedBot(req);
  checkSourceLimit(bot.id);
  const text = cleanText(req.body?.text);
  if (text.length < 2) throw httpError(400, 'Please paste some text.');
  if (text.length > 2_000_000) throw httpError(400, 'Text is too long (max 2 million characters).');
  const name = String(req.body?.title || '').trim().slice(0, 120) || `Note — ${text.slice(0, 40).replace(/\s+/g, ' ')}`;
  const id = newId();
  run(`INSERT INTO sources (id, bot_id, type, name, mime, size, status, content, char_count, created_at) VALUES (?, ?, 'text', ?, 'text/plain', ?, 'ready', ?, ?, ?)`,
    id, bot.id, name, Buffer.byteLength(text), text, text.length, now());
  bumpKb(bot.id);
  res.json({ source: sourceView(one('SELECT * FROM sources WHERE id = ?', id)) });
});

app.post('/api/bots/:id/sources/url', requireUser, wrap(async (req, res) => {
  const bot = ownedBot(req);
  checkSourceLimit(bot.id);
  const url = String(req.body?.url || '').trim();
  let result;
  try {
    result = await extractUrl(url);
  } catch (err) {
    throw httpError(400, err.name === 'TimeoutError' ? 'The page took too long to respond.' : err.message || 'Could not read that page.');
  }
  const content = cleanText(result.text);
  if (content.length < 20) throw httpError(400, 'No readable text was found on that page.');
  const id = newId();
  run(`INSERT INTO sources (id, bot_id, type, name, mime, size, status, content, char_count, note, created_at) VALUES (?, ?, 'url', ?, 'text/html', ?, 'ready', ?, ?, ?, ?)`,
    id, bot.id, result.title.slice(0, 200), Buffer.byteLength(content), content, content.length, url.slice(0, 500), now());
  bumpKb(bot.id);
  res.json({ source: sourceView(one('SELECT * FROM sources WHERE id = ?', id)) });
}));

app.get('/api/bots/:id/sources/:sid', requireUser, (req, res) => {
  const bot = ownedBot(req);
  const s = one('SELECT * FROM sources WHERE id = ? AND bot_id = ?', req.params.sid, bot.id);
  if (!s) throw httpError(404, 'Source not found.');
  res.json({ source: { ...sourceView(s), content: s.content } });
});

app.patch('/api/bots/:id/sources/:sid', requireUser, (req, res) => {
  const bot = ownedBot(req);
  const s = one('SELECT * FROM sources WHERE id = ? AND bot_id = ?', req.params.sid, bot.id);
  if (!s) throw httpError(404, 'Source not found.');
  if (s.status !== 'ready') throw httpError(400, 'This source is not ready yet.');
  const name = req.body?.name !== undefined ? String(req.body.name).trim().slice(0, 200) || s.name : s.name;
  const content = req.body?.content !== undefined ? cleanText(req.body.content) : s.content;
  if (!content) throw httpError(400, 'Content cannot be empty. Delete the source instead.');
  run('UPDATE sources SET name = ?, content = ?, char_count = ? WHERE id = ?', name, content, content.length, s.id);
  bumpKb(bot.id);
  res.json({ source: sourceView(one('SELECT * FROM sources WHERE id = ?', s.id)) });
});

app.delete('/api/bots/:id/sources/:sid', requireUser, (req, res) => {
  const bot = ownedBot(req);
  const s = one('SELECT * FROM sources WHERE id = ? AND bot_id = ?', req.params.sid, bot.id);
  if (!s) throw httpError(404, 'Source not found.');
  run('DELETE FROM sources WHERE id = ?', s.id);
  removeUpload(s);
  bumpKb(bot.id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- build + publish
app.post('/api/bots/:id/build', requireUser, wrap(async (req, res) => {
  const bot = ownedBot(req);
  const sources = readySources(bot.id);
  if (!sources.length) throw httpError(400, 'Add at least one knowledge source before building your chatbot.');
  const pending = one(`SELECT COUNT(*) AS n FROM sources WHERE bot_id = ? AND status = 'processing'`, bot.id).n;
  if (pending) throw httpError(400, 'Some files are still being processed. Please wait a moment.');

  // Give the profiler the whole knowledge base (bounded for very large ones).
  let kb = '';
  for (const s of sources) {
    const piece = `<document title="${s.name.replace(/"/g, "'")}">\n${s.content}\n</document>\n`;
    if (kb.length + piece.length > profileCharLimit) { kb += piece.slice(0, Math.max(0, profileCharLimit - kb.length)); break; }
    kb += piece;
  }
  let profile;
  try {
    profile = await generateProfile(kb);
  } catch (err) {
    console.error('[build]', err);
    throw httpError(502, err.message?.startsWith('The AI') ? err.message : friendlyError(err));
  }

  // Owner-entered identity fields are kept; empty ones are filled from the
  // documents. Summary, topics and suggested questions refresh on every build.
  const pick = (current, proposed) => (current ? current : proposed || '');
  const fresh = one('SELECT * FROM bots WHERE id = ?', bot.id);
  tx(() => {
    run(
      `UPDATE bots SET company_name = ?, tagline = ?, summary = ?, welcome_message = ?, starter_questions = ?, topics = ?,
        contact_info = ?, status = 'built', built_kb_version = ?, built_at = ?, updated_at = ? WHERE id = ?`,
      pick(fresh.company_name, String(profile.company_name || '').slice(0, 100)),
      pick(fresh.tagline, String(profile.tagline || '').slice(0, 160)),
      String(profile.summary || '').slice(0, 3000),
      pick(fresh.welcome_message, String(profile.welcome_message || '').slice(0, 600)),
      JSON.stringify((profile.starter_questions || []).slice(0, 6).map((q) => String(q).slice(0, 140))),
      JSON.stringify((profile.topics || []).slice(0, 12).map((t) => String(t).slice(0, 60))),
      pick(fresh.contact_info, String(profile.contact_info || '').slice(0, 1000)),
      fresh.kb_version, now(), now(), bot.id,
    );
  });
  res.json({ bot: botView(one('SELECT * FROM bots WHERE id = ?', bot.id), req) });
}));

app.post('/api/bots/:id/publish', requireUser, (req, res) => {
  const bot = ownedBot(req);
  const publish = req.body?.published !== false;
  if (publish && bot.status !== 'built') throw httpError(400, 'Build your chatbot before publishing it.');
  run('UPDATE bots SET published = ?, updated_at = ? WHERE id = ?', publish ? 1 : 0, now(), bot.id);
  res.json({ bot: botView(one('SELECT * FROM bots WHERE id = ?', bot.id), req) });
});

app.get('/api/bots/:id/qr.svg', requireUser, wrap(async (req, res) => {
  const bot = ownedBot(req);
  const svg = await QRCode.toString(`${baseUrl(req)}/c/${bot.slug}`, { type: 'svg', margin: 1, width: 240, color: { dark: '#111827', light: '#ffffff' } });
  res.type('image/svg+xml').send(svg);
}));

// ---------------------------------------------------------------- insights
app.get('/api/bots/:id/conversations', requireUser, (req, res) => {
  const bot = ownedBot(req);
  const rows = all(
    `SELECT id, channel, first_message, message_count, created_at, updated_at FROM conversations
     WHERE bot_id = ? AND message_count > 0 ORDER BY updated_at DESC LIMIT 200`, bot.id);
  res.json({ conversations: rows });
});

app.get('/api/bots/:id/conversations/:cid', requireUser, (req, res) => {
  const bot = ownedBot(req);
  const conv = one('SELECT * FROM conversations WHERE id = ? AND bot_id = ?', req.params.cid, bot.id);
  if (!conv) throw httpError(404, 'Conversation not found.');
  const messages = all('SELECT id, role, content, feedback, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at', conv.id);
  res.json({ conversation: conv, messages });
});

app.get('/api/bots/:id/leads', requireUser, (req, res) => {
  const bot = ownedBot(req);
  res.json({ leads: all('SELECT * FROM leads WHERE bot_id = ? ORDER BY created_at DESC', bot.id) });
});

app.get('/api/bots/:id/leads.csv', requireUser, (req, res) => {
  const bot = ownedBot(req);
  const rows = all('SELECT name, contact, message, created_at FROM leads WHERE bot_id = ? ORDER BY created_at DESC', bot.id);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = ['Name,Contact,Message,Date', ...rows.map((r) => [r.name, r.contact, r.message, new Date(r.created_at).toISOString()].map(esc).join(','))].join('\n');
  res.attachment(`${bot.slug}-leads.csv`).type('text/csv').send(csv);
});

app.delete('/api/bots/:id/leads/:lid', requireUser, (req, res) => {
  const bot = ownedBot(req);
  run('DELETE FROM leads WHERE id = ? AND bot_id = ?', req.params.lid, bot.id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- chat (shared by preview + public)
const rateBuckets = new Map();
function rateLimited(key, limit, windowMs) {
  const t = now();
  const arr = (rateBuckets.get(key) || []).filter((x) => t - x < windowMs);
  arr.push(t);
  rateBuckets.set(key, arr);
  return arr.length > limit;
}
setInterval(() => {
  const t = now();
  for (const [k, arr] of rateBuckets) if (!arr.some((x) => t - x < 3600_000)) rateBuckets.delete(k);
}, 600_000).unref();

async function handleChat(req, res, bot, channel) {
  const message = String(req.body?.message || '').trim();
  if (!message) throw httpError(400, 'Please type a message.');
  if (message.length > 4000) throw httpError(400, 'Message is too long (max 4000 characters).');
  const visitorId = String(req.body?.visitor_id || 'anon').slice(0, 64);

  let conv = req.body?.conversation_id
    ? one('SELECT * FROM conversations WHERE id = ? AND bot_id = ? AND visitor_id = ?', String(req.body.conversation_id), bot.id, visitorId)
    : null;
  if (!conv) {
    const id = newId();
    run('INSERT INTO conversations (id, bot_id, visitor_id, channel, first_message, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id, bot.id, visitorId, channel, message.slice(0, 300), now(), now());
    conv = one('SELECT * FROM conversations WHERE id = ?', id);
  }
  const history = all(
    `SELECT role, content FROM (SELECT role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT ?) ORDER BY created_at`,
    conv.id, config.historyTurns * 2,
  );
  const userMsgId = newId();
  run('INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)', userMsgId, conv.id, 'user', message, now());

  const { system, messages } = buildRequest(bot, history, message);
  const assistantId = newId();

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  send('meta', { conversation_id: conv.id, message_id: assistantId });

  const abort = new AbortController();
  res.on('close', () => { if (!res.writableEnded) abort.abort(); });
  const keepAlive = setInterval(() => res.write(': ping\n\n'), 15000);

  let reply = '';
  try {
    const result = await streamChat({
      system,
      messages,
      signal: abort.signal,
      onText: (delta) => { reply += delta; send('delta', { text: delta }); },
    });
    if (result.stopReason === 'refusal' || !result.text.trim()) {
      reply = "I'm sorry, I can't help with that request. Is there anything else about our services I can help you with?";
      send('replace', { text: reply });
    } else if (result.replaced) {
      reply = result.text;
      send('replace', { text: reply });
    }
    send('done', { message_id: assistantId });
  } catch (err) {
    if (!abort.signal.aborted) {
      console.error('[chat]', err?.message || err);
      send('error', { message: friendlyError(err) });
    }
  } finally {
    clearInterval(keepAlive);
    if (reply.trim()) {
      run('INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)', assistantId, conv.id, 'assistant', reply, now());
    }
    run('UPDATE conversations SET message_count = (SELECT COUNT(*) FROM messages WHERE conversation_id = ?), updated_at = ? WHERE id = ?', conv.id, now(), conv.id);
    res.end();
  }
}

app.post('/api/bots/:id/chat', requireUser, wrap(async (req, res) => {
  const bot = ownedBot(req);
  if (!readySources(bot.id).length) throw httpError(400, 'Add knowledge sources first so the assistant has something to answer from.');
  await handleChat(req, res, bot, 'preview');
}));

// ---------------------------------------------------------------- public endpoints
function publishedBot(slug) {
  const bot = one('SELECT * FROM bots WHERE slug = ? AND published = 1', String(slug));
  if (!bot) throw httpError(404, 'This chatbot is not available.');
  return bot;
}

app.get('/api/public/bots/:slug', (req, res) => {
  res.json({ bot: publicBotView(publishedBot(req.params.slug)) });
});

app.post('/api/public/bots/:slug/chat', wrap(async (req, res) => {
  const bot = publishedBot(req.params.slug);
  if (rateLimited(`chat:${req.ip}:${bot.id}`, 20, 60_000) || rateLimited(`chatH:${req.ip}`, 300, 3600_000)) {
    throw httpError(429, 'You are sending messages too quickly. Please wait a moment.');
  }
  await handleChat(req, res, bot, 'public');
}));

app.post('/api/public/bots/:slug/feedback', (req, res) => {
  const bot = publishedBot(req.params.slug);
  const value = Number(req.body?.value);
  if (![1, -1, 0].includes(value)) throw httpError(400, 'Invalid feedback.');
  run(
    `UPDATE messages SET feedback = ? WHERE id = ? AND role = 'assistant' AND conversation_id IN
      (SELECT id FROM conversations WHERE bot_id = ? AND visitor_id = ?)`,
    value || null, String(req.body?.message_id || ''), bot.id, String(req.body?.visitor_id || ''),
  );
  res.json({ ok: true });
});

app.post('/api/public/bots/:slug/leads', (req, res) => {
  const bot = publishedBot(req.params.slug);
  if (!bot.leads_enabled) throw httpError(400, 'Callback requests are turned off.');
  if (rateLimited(`lead:${req.ip}`, 5, 3600_000)) throw httpError(429, 'Too many requests. Please try again later.');
  const name = String(req.body?.name || '').trim().slice(0, 100);
  const contact = String(req.body?.contact || '').trim().slice(0, 150);
  const message = String(req.body?.message || '').trim().slice(0, 1000);
  if (!name) throw httpError(400, 'Please enter your name.');
  if (!/[\d@]/.test(contact) || contact.length < 5) throw httpError(400, 'Please enter a valid phone number or email.');
  let convId = null;
  if (req.body?.conversation_id) {
    const c = one('SELECT id FROM conversations WHERE id = ? AND bot_id = ?', String(req.body.conversation_id), bot.id);
    convId = c?.id || null;
  }
  run('INSERT INTO leads (id, bot_id, conversation_id, name, contact, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    newId(), bot.id, convId, name, contact, message, now());
  res.json({ ok: true });
});

// ---------------------------------------------------------------- static pages
const publicDir = path.join(rootDir, 'public');
const vendor = { 'marked.js': 'node_modules/marked/lib/marked.umd.js', 'purify.js': 'node_modules/dompurify/dist/purify.min.js' };
app.get('/vendor/:file', (req, res, next) => {
  const rel = vendor[req.params.file];
  if (!rel) return next();
  res.set('Cache-Control', 'public, max-age=86400').sendFile(path.join(rootDir, rel));
});
app.get('/c/:slug', (req, res) => res.sendFile(path.join(publicDir, 'chat.html')));
app.get('/widget.js', (req, res) => {
  res.type('application/javascript').set('Cache-Control', 'public, max-age=300').sendFile(path.join(publicDir, 'widget.js'));
});
app.use(express.static(publicDir, { extensions: ['html'] }));
app.get(['/app', '/app/*'], (req, res) => res.sendFile(path.join(publicDir, 'app.html')));

// ---------------------------------------------------------------- errors
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? `Each file must be under ${config.maxUploadMb} MB.` : err.message;
    return res.status(400).json({ error: msg });
  }
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  if (res.headersSent) return res.end();
  res.status(status).json({ error: status >= 500 && !err.status ? 'Unexpected server error.' : err.message });
});

app.listen(config.port, () => {
  const llm = llmStatus();
  console.log(`AskBase running at http://localhost:${config.port}`);
  if (llm.mock) console.log('AI engine: MOCK mode (LLM_MOCK=1)');
  else if (llm.available) console.log(`AI engine: ${llm.provider} · ${llm.model}`);
  else console.log(`WARNING: AI engine (${llm.provider}) is not configured — set an API key in .env. Chat, image reading and Build will not work.`);
});
