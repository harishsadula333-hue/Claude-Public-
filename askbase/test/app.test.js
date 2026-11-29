// End-to-end tests: runs the real server against a fake Anthropic API so the
// production Claude code path (streaming, request shape, fallback retry) is exercised.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_PORT = 3900 + Math.floor(Math.random() * 90);
const FAKE_PORT = APP_PORT + 100;
const B = `http://localhost:${APP_PORT}`;
const requests = [];
let rejectFallbacks = false;
let fake;
let app;
let dataDir;
let cookie = '';

function sse(res, text, { fallbackSplit } = {}) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
  ev('message_start', { message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 0 } } });
  let idx = 0;
  if (fallbackSplit) {
    ev('content_block_start', { index: idx, content_block: { type: 'text', text: '' } });
    ev('content_block_delta', { index: idx, delta: { type: 'text_delta', text: 'PARTIAL-DECLINED ' } });
    ev('content_block_stop', { index: idx });
    idx++;
    ev('content_block_start', { index: idx, content_block: { type: 'fallback', from: { model: 'claude-opus-5-5' }, to: { model: 'claude-opus-5' } } });
    ev('content_block_stop', { index: idx });
    idx++;
  }
  ev('content_block_start', { index: idx, content_block: { type: 'text', text: '' } });
  for (const piece of text.match(/.{1,8}/gs)) ev('content_block_delta', { index: idx, delta: { type: 'text_delta', text: piece } });
  ev('content_block_stop', { index: idx });
  ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 20 } });
  ev('message_stop', {});
  res.end();
}

function startFake() {
  return new Promise((resolve) => {
    fake = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const json = JSON.parse(body || '{}');
        requests.push({ url: req.url, headers: req.headers, body: json });
        if (rejectFallbacks && json.fallbacks) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'fallbacks not supported' } }));
        }
        if (json.output_config?.format) {
          return sse(res, JSON.stringify({
            company_name: 'Acme Academy', tagline: 'Practical tech training', summary: 'Acme Academy teaches software courses.',
            welcome_message: 'Welcome to Acme Academy! Ask me about courses and fees.',
            starter_questions: ['What courses do you offer?', 'What is the fee for Data Science?'],
            topics: ['Courses', 'Fees'], contact_info: '+1 555 0100',
          }));
        }
        const lastUser = json.messages[json.messages.length - 1].content;
        if (String(lastUser).includes('trigger-fallback')) return sse(res, 'Answer from fallback model.', { fallbackSplit: true });
        if (Array.isArray(lastUser) && lastUser[0].type === 'image') return sse(res, '| Course | Fee |\n|---|---|\n| Cloud | 20,000/- |');
        sse(res, 'Data Science costs **23,000/-** for 75 days.');
      });
    });
    fake.listen(FAKE_PORT, resolve);
  });
}

async function api(p, { method = 'GET', body, form } = {}) {
  const headers = { cookie };
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(B + p, { method, headers, body: payload });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : await res.text();
  return { status: res.status, data };
}

function parseSse(text) {
  return text.split('\n\n').filter(Boolean).map((chunk) => ({
    event: /^event: (.+)$/m.exec(chunk)?.[1],
    data: JSON.parse(/^data: (.*)$/m.exec(chunk)?.[1] || 'null'),
  })).filter((e) => e.event);
}

async function waitReady(botId) {
  for (let i = 0; i < 50; i++) {
    const { data } = await api(`/api/bots/${botId}`);
    if (!data.sources.some((s) => s.status === 'processing')) return data;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('sources did not finish processing');
}

before(async () => {
  await startFake();
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'askbase-test-'));
  app = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], {
    cwd: root,
    env: { ...process.env, LLM_PROVIDER: 'anthropic', PORT: String(APP_PORT), DATA_DIR: dataDir, ANTHROPIC_API_KEY: 'test-key', ANTHROPIC_BASE_URL: `http://localhost:${FAKE_PORT}`, LLM_MOCK: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  app.stderr.on('data', (d) => process.stderr.write(d));
  await new Promise((resolve, reject) => {
    app.stdout.on('data', (d) => { if (String(d).includes('running')) resolve(); });
    app.on('exit', (code) => reject(new Error(`server exited ${code}`)));
  });
});

after(() => {
  app?.kill();
  fake?.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

let botId;
let slug;

test('owner can sign up and create a chatbot', async () => {
  const r = await api('/api/auth/signup', { method: 'POST', body: { name: 'Owner', email: 'owner@test.dev', password: 'password123' } });
  assert.equal(r.status, 200);
  const dup = await api('/api/auth/signup', { method: 'POST', body: { name: 'X', email: 'owner@test.dev', password: 'password123' } });
  assert.equal(dup.status, 409);
  const b = await api('/api/bots', { method: 'POST', body: { name: 'Acme Assistant', company_name: 'Acme Academy' } });
  assert.equal(b.status, 200);
  botId = b.data.bot.id;
  slug = b.data.bot.slug;
  assert.match(slug, /^acme-academy-/);
});

test('uploads are extracted (csv, html, image via vision) and unsupported files fail clearly', async () => {
  const form = new FormData();
  form.append('files', new Blob(['Course,Duration,Fee\nData Science,75 Days,"23,000/-"\n']), 'fees.csv');
  form.append('files', new Blob(['<h1>About</h1><p>We teach tech.</p><script>x()</script>']), 'about.html');
  form.append('files', new Blob([fs.readFileSync(path.join(root, 'public/favicon.svg'))]), 'logo.svg');
  // 1x1 PNG
  form.append('files', new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')]), 'poster.png');
  const r = await api(`/api/bots/${botId}/sources/files`, { method: 'POST', form });
  assert.equal(r.status, 200);
  assert.equal(r.data.sources.length, 4);
  const data = await waitReady(botId);
  const by = Object.fromEntries(data.sources.map((s) => [s.name, s]));
  assert.equal(by['fees.csv'].status, 'ready');
  assert.equal(by['about.html'].status, 'ready');
  assert.equal(by['poster.png'].status, 'ready');
  assert.equal(by['logo.svg'].status, 'error');
  const csv = await api(`/api/bots/${botId}/sources/${by['fees.csv'].id}`);
  assert.match(csv.data.source.content, /Course: Data Science; Duration: 75 Days; Fee: 23,000\/-/);
  const html = await api(`/api/bots/${botId}/sources/${by['about.html'].id}`);
  assert.doesNotMatch(html.data.source.content, /x\(\)/);
  const img = await api(`/api/bots/${botId}/sources/${by['poster.png'].id}`);
  assert.match(img.data.source.content, /Cloud \| 20,000/);
  const visionReq = requests.find((q) => Array.isArray(q.body.messages?.[0]?.content) && q.body.messages[0].content[0].type === 'image');
  assert.ok(visionReq, 'image was sent to the vision model');
});

test('pasted text can be added and edited', async () => {
  const r = await api(`/api/bots/${botId}/sources/text`, { method: 'POST', body: { title: 'FAQ', text: 'Q: Placement?\nA: Yes, full placement support.' } });
  assert.equal(r.status, 200);
  const e = await api(`/api/bots/${botId}/sources/${r.data.source.id}`, { method: 'PATCH', body: { content: 'Q: Placement?\nA: Yes, 100% placement assistance.' } });
  assert.equal(e.data.source.char_count, 'Q: Placement?\nA: Yes, 100% placement assistance.'.length);
});

test('publishing requires a build; build fills the profile', async () => {
  const p = await api(`/api/bots/${botId}/publish`, { method: 'POST', body: {} });
  assert.equal(p.status, 400);
  const b = await api(`/api/bots/${botId}/build`, { method: 'POST', body: {} });
  assert.equal(b.status, 200, JSON.stringify(b.data));
  assert.equal(b.data.bot.status, 'built');
  assert.equal(b.data.bot.company_name, 'Acme Academy');
  assert.deepEqual(b.data.bot.starter_questions, ['What courses do you offer?', 'What is the fee for Data Science?']);
  assert.equal(b.data.bot.contact_info, '+1 555 0100');
  const buildReq = requests.findLast((q) => q.body.output_config?.format);
  assert.equal(buildReq.body.output_config.format.type, 'json_schema');
  assert.match(buildReq.body.messages[0].content, /Data Science/);
  const pub = await api(`/api/bots/${botId}/publish`, { method: 'POST', body: { published: true } });
  assert.equal(pub.data.bot.published, true);
});

test('public chat streams a grounded answer with the knowledge base in a cached system prompt', async () => {
  const info = await api(`/api/public/bots/${slug}`);
  assert.equal(info.status, 200);
  assert.equal(info.data.bot.welcome_message, 'Welcome to Acme Academy! Ask me about courses and fees.');
  const r = await api(`/api/public/bots/${slug}/chat`, { method: 'POST', body: { message: 'fee for data science?', visitor_id: 'v-1' } });
  const events = parseSse(r.data);
  const text = events.filter((e) => e.event === 'delta').map((e) => e.data.text).join('');
  assert.equal(text, 'Data Science costs **23,000/-** for 75 days.');
  assert.ok(events.find((e) => e.event === 'done'));
  const meta = events.find((e) => e.event === 'meta').data;

  const req = requests.findLast((q) => q.body.messages && !q.body.output_config?.format && typeof q.body.messages[0].content === 'string');
  assert.equal(req.body.model, 'claude-opus-5-5');
  assert.equal(req.body.fallbacks, 'default');
  assert.match(req.headers['anthropic-beta'], /server-side-fallback-2026-07-01/);
  assert.deepEqual(req.body.cache_control, { type: 'ephemeral' });
  assert.equal(req.body.output_config.effort, 'low');
  assert.match(req.body.system[0].text, /official virtual assistant of Acme Academy/);
  assert.match(req.body.system[1].text, /<knowledge_base>[\s\S]*23,000\/-/);
  assert.deepEqual(req.body.system[1].cache_control, { type: 'ephemeral' });

  // Follow-up includes history from the server-side conversation record.
  await api(`/api/public/bots/${slug}/chat`, { method: 'POST', body: { message: 'and the duration?', visitor_id: 'v-1', conversation_id: meta.conversation_id } });
  const req2 = requests.at(-1);
  assert.deepEqual(req2.body.messages.map((m) => m.role), ['user', 'assistant', 'user']);
  assert.equal(req2.body.messages[0].content, 'fee for data science?');

  // Another visitor cannot attach to that conversation.
  await api(`/api/public/bots/${slug}/chat`, { method: 'POST', body: { message: 'hi', visitor_id: 'intruder', conversation_id: meta.conversation_id } });
  assert.equal(requests.at(-1).body.messages.length, 1);

  const fb = await api(`/api/public/bots/${slug}/feedback`, { method: 'POST', body: { message_id: meta.message_id, value: 1, visitor_id: 'v-1' } });
  assert.equal(fb.status, 200);
  const bot = await api(`/api/bots/${botId}`);
  assert.equal(bot.data.bot.stats.thumbs_up, 1);
});

test('a mid-stream fallback replaces the declined partial text', async () => {
  const r = await api(`/api/public/bots/${slug}/chat`, { method: 'POST', body: { message: 'trigger-fallback', visitor_id: 'v-2' } });
  const events = parseSse(r.data);
  const replace = events.find((e) => e.event === 'replace');
  assert.equal(replace.data.text, 'Answer from fallback model.');
  const conv = (await api(`/api/bots/${botId}/conversations`)).data.conversations.find((c) => c.first_message === 'trigger-fallback');
  const msgs = (await api(`/api/bots/${botId}/conversations/${conv.id}`)).data.messages;
  assert.equal(msgs.at(-1).content, 'Answer from fallback model.');
});

test('if the model rejects fallbacks, the request is retried without them', async () => {
  rejectFallbacks = true;
  const r = await api(`/api/public/bots/${slug}/chat`, { method: 'POST', body: { message: 'fee?', visitor_id: 'v-3' } });
  const text = parseSse(r.data).filter((e) => e.event === 'delta').map((e) => e.data.text).join('');
  assert.match(text, /23,000/);
  assert.equal(requests.at(-1).body.fallbacks, undefined);
  rejectFallbacks = false;
});

test('leads are collected and exported; private data stays private', async () => {
  const bad = await api(`/api/public/bots/${slug}/leads`, { method: 'POST', body: { name: 'A', contact: 'nope' } });
  assert.equal(bad.status, 400);
  const ok = await api(`/api/public/bots/${slug}/leads`, { method: 'POST', body: { name: 'Ravi', contact: '+91 90000 00000', message: 'Call me' } });
  assert.equal(ok.status, 200);
  const csv = await api(`/api/bots/${botId}/leads.csv`);
  assert.match(csv.data, /"Ravi","\+91 90000 00000","Call me"/);

  const saved = cookie;
  cookie = '';
  assert.equal((await api(`/api/bots/${botId}`)).status, 401);
  await api('/api/auth/signup', { method: 'POST', body: { name: 'Other', email: 'other@test.dev', password: 'password123' } });
  assert.equal((await api(`/api/bots/${botId}`)).status, 404, 'another owner cannot read this bot');
  assert.equal((await api(`/api/bots/${botId}/leads`)).status, 404);
  cookie = saved;
});

test('unpublished chatbots are not reachable publicly', async () => {
  await api(`/api/bots/${botId}/publish`, { method: 'POST', body: { published: false } });
  assert.equal((await api(`/api/public/bots/${slug}`)).status, 404);
  assert.equal((await api(`/api/public/bots/${slug}/chat`, { method: 'POST', body: { message: 'hi', visitor_id: 'x' } })).status, 404);
  // Owner preview still works while unpublished.
  const r = await api(`/api/bots/${botId}/chat`, { method: 'POST', body: { message: 'fee?', visitor_id: 'owner' } });
  assert.equal(r.status, 200);
});
