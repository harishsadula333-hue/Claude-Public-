// Streaming client for OpenAI-compatible chat APIs: Google Gemini, Groq,
// OpenRouter, Ollama (local) and similar. Uses fetch only — no extra packages.
import { provider } from './config.js';

export class ProviderError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function endpoint() {
  if (!provider.baseUrl) throw new ProviderError(0, 'LLM_BASE_URL is not set for this provider.');
  return `${provider.baseUrl}/chat/completions`;
}

// Provider-specific request tweaks that make free models faster.
function extras(model) {
  if (provider.name === 'groq' && /gpt-oss/.test(model)) return { reasoning_effort: 'low' };
  return {};
}

// Hides <think>…</think> reasoning that some open models (Qwen, DeepSeek)
// put at the start of their visible answer.
function thinkFilter(emit) {
  let state = 'start';
  let buf = '';
  return {
    push(text) {
      if (state === 'pass') return emit(text);
      buf += text;
      if (state === 'start') {
        const trimmed = buf.trimStart();
        if (trimmed.startsWith('<think>')) state = 'thinking';
        else if ('<think>'.startsWith(trimmed)) return; // could still become <think>
        else { state = 'pass'; const out = buf; buf = ''; return emit(out); }
      }
      if (state === 'thinking') {
        const end = buf.indexOf('</think>');
        if (end === -1) return;
        const rest = buf.slice(end + 8).replace(/^\s+/, '');
        buf = '';
        state = 'pass';
        if (rest) emit(rest);
      }
    },
    flush() {
      if (state === 'start' && buf) emit(buf);
    },
  };
}

/**
 * One chat completion. Streams text to onText when given; returns the full text.
 * @param {{system?: string, messages: object[], model?: string, maxTokens?: number, json?: boolean, onText?: Function, signal?: AbortSignal}} opts
 */
export async function complete({ system, messages, model = provider.model, maxTokens = provider.maxTokens, json = false, onText, signal }) {
  if (!model) throw new ProviderError(0, 'LLM_MODEL is not set. Choose a model for your provider in .env.');
  const body = {
    model,
    messages: system ? [{ role: 'system', content: system }, ...messages] : messages,
    max_tokens: maxTokens,
    stream: true,
    ...extras(model),
  };
  if (json) body.response_format = { type: 'json_object' };

  const send = (b) => fetch(endpoint(), {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      ...(provider.apiKey ? { Authorization: `Bearer ${provider.apiKey}` } : {}),
      ...(provider.name === 'openrouter' ? { 'X-Title': 'AskBase' } : {}),
    },
    body: JSON.stringify(b),
  });

  let res = await sendWithRetry(send, body);
  if (res.status === 400 && (body.response_format || Object.keys(extras(model)).length)) {
    // Some models reject optional parameters: retry with a plain request.
    const plain = { ...body };
    delete plain.response_format;
    delete plain.reasoning_effort;
    res = await sendWithRetry(send, plain);
  }
  if (!res.ok) throw await toError(res);

  let text = '';
  const filter = thinkFilter((t) => { text += t; onText?.(t); });
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let finish = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') continue;
      let chunk;
      try { chunk = JSON.parse(data); } catch { continue; }
      if (chunk.error) throw new ProviderError(chunk.error.code || 500, chunk.error.message || 'Provider error');
      const choice = chunk.choices?.[0];
      const delta = choice?.delta?.content;
      if (typeof delta === 'string' && delta) filter.push(delta);
      if (choice?.finish_reason) finish = choice.finish_reason;
    }
  }
  filter.flush();
  return { text, finishReason: finish };
}

async function sendWithRetry(send, body) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await send(body);
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      if (attempt >= 2) throw new ProviderError(0, `Could not reach the AI provider: ${err.message}`);
      await sleep(800 * (attempt + 1));
      continue;
    }
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      const wait = Math.min(Number(res.headers.get('retry-after')) * 1000 || 1500 * (attempt + 1), 8000);
      await res.body?.cancel().catch(() => {});
      await sleep(wait);
      continue;
    }
    return res;
  }
}

async function toError(res) {
  let message = `HTTP ${res.status}`;
  try {
    const data = await res.json();
    const e = Array.isArray(data) ? data[0]?.error : data.error;
    message = (typeof e === 'string' ? e : e?.message) || message;
  } catch { /* not json */ }
  return new ProviderError(res.status, message);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Converts Claude-style system blocks to a single string. */
export function systemText(system) {
  return Array.isArray(system) ? system.map((b) => b.text).join('\n\n') : system || '';
}

/** Extracts a JSON object from model text (tolerates code fences / prose). */
export function parseJsonLoose(text) {
  const cleaned = text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  try { return JSON.parse(cleaned); } catch { /* fall through */ }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
  throw new Error('The AI returned an invalid profile. Please try Build again.');
}
