// End-to-end tests for the free / OpenAI-compatible provider path (Gemini,
// Groq, OpenRouter, Ollama) against a fake chat-completions server.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_PORT = 4100 + Math.floor(Math.random() * 90);
const FAKE_PORT = APP_PORT + 100;
const B = `http://localhost:${APP_PORT}`;
const requests = [];
let fake;
let app;
let dataDir;
let cookie = '';
let fail429Once = false;

function stream(res, text) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  for (const piece of text.match(/.{1,7}/gs)) {
    res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: piece }, finish_reason: null }] })}\n\n`);
  }
  res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })}\n\n`);
  res.end('data: [DONE]\n\n');
}

before(async () => {
  fake = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const json = JSON.parse(body || '{}');
      requests.push({ url: req.url, headers: req.headers, body: json });
      if (fail429Once) {
        fail429Once = false;
        res.writeHead(429, { 'Content-Type': 'application/json', 'retry-after': '0' });
        return res.end(JSON.stringify({ error: { message: 'rate limited' } }));
      }
      const last = json.messages.at(-1).content;
      if (Array.isArray(last) && last.some((p) => p.type === 'image_url')) return stream(res, '| Course | Fee |\n|---|---|\n| Cloud | 20,000/- |');
      if (json.response_format) {
        return stream(res, '```json\n' + JSON.stringify({
          company_name: 'Acme Academy', tagline: 'Tech training', summary: 'Acme teaches software.',
          welcome_message: 'Hello! Ask me about Acme courses.', starter_questions: ['What courses do you offer?'],
          topics: ['Courses'], contact_info: '+1 555 0100',
        }) + '\n```');
      }
      stream(res, '<think>The user wants the fee. Look it up.</think>\n\nData Science costs **23,000/-**.');
    });
  });
  await new Promise((r) => fake.listen(FAKE_PORT, r));
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'askbase-oai-'));
  app = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], {
    cwd: root,
    env: {
      ...process.env, PORT: String(APP_PORT), DATA_DIR: dataDir, LLM_MOCK: '', ANTHROPIC_API_KEY: '',
      LLM_PROVIDER: 'groq', LLM_BASE_URL: `http://localhost:${FAKE_PORT}/v1`, GROQ_API_KEY: 'gsk-test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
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

async function api(p, { method = 'GET', body, form } = {}) {
  const headers = { cookie };
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(B + p, { method, headers, body: payload });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const type = res.headers.get('content-type') || '';
  return { status: res.status, data: type.includes('json') ? await res.json() : await res.text() };
}

const deltas = (sseText) => sseText.split('\n\n').filter((c) => c.startsWith('event: delta'))
  .map((c) => JSON.parse(/^data: (.*)$/m.exec(c)[1]).text).join('');

test('full flow works on a free OpenAI-compatible provider (Groq preset)', async () => {
  const status = await api('/api/status');
  assert.equal(status.data.llm.available, true);
  assert.equal(status.data.llm.provider, 'Groq');

  await api('/api/auth/signup', { method: 'POST', body: { name: 'O', email: 'o@test.dev', password: 'password123' } });
  const { data: { bot } } = await api('/api/bots', { method: 'POST', body: { name: 'Acme Bot' } });

  const form = new FormData();
  form.append('files', new Blob(['Course,Fee\nData Science,"23,000/-"\n']), 'fees.csv');
  form.append('files', new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')]), 'poster.png');
  await api(`/api/bots/${bot.id}/sources/files`, { method: 'POST', form });
  let sources;
  for (let i = 0; i < 50; i++) {
    sources = (await api(`/api/bots/${bot.id}`)).data.sources;
    if (!sources.some((s) => s.status === 'processing')) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  const poster = sources.find((s) => s.name === 'poster.png');
  assert.equal(poster.status, 'ready', poster.error);
  const visionReq = requests.find((r) => Array.isArray(r.body.messages.at(-1).content));
  assert.equal(visionReq.body.model, 'qwen/qwen3.8-27b', 'uses the vision model for images');
  assert.match(visionReq.body.messages[0].content[1].image_url.url, /^data:image\/png;base64,/);
  assert.equal(visionReq.headers.authorization, 'Bearer gsk-test');

  const built = await api(`/api/bots/${bot.id}/build`, { method: 'POST', body: {} });
  assert.equal(built.status, 200, JSON.stringify(built.data));
  assert.equal(built.data.bot.company_name, 'Acme Academy');
  assert.deepEqual(built.data.bot.starter_questions, ['What courses do you offer?']);
  await api(`/api/bots/${bot.id}/publish`, { method: 'POST', body: { published: true } });

  const chat = await api(`/api/public/bots/${bot.slug}/chat`, { method: 'POST', body: { message: 'data science fee?', visitor_id: 'v' } });
  assert.equal(deltas(chat.data), 'Data Science costs **23,000/-**.', 'reasoning in <think> tags is hidden');
  const req = requests.at(-1);
  assert.equal(req.url, '/v1/chat/completions');
  assert.equal(req.body.model, 'openai/gpt-oss-120b');
  assert.equal(req.body.stream, true);
  assert.equal(req.body.reasoning_effort, 'low');
  assert.equal(req.body.messages[0].role, 'system');
  assert.match(req.body.messages[0].content, /official virtual assistant of Acme Academy/);
  assert.match(req.body.messages[0].content, /Data Science; Fee: 23,000\/-/);
});

test('rate-limit (429) responses are retried automatically', async () => {
  const bots = (await api('/api/bots')).data.bots;
  fail429Once = true;
  const before = requests.length;
  const chat = await api(`/api/public/bots/${bots[0].slug}/chat`, { method: 'POST', body: { message: 'fee?', visitor_id: 'v2' } });
  assert.match(deltas(chat.data), /23,000/);
  assert.equal(requests.length - before, 2);
});
