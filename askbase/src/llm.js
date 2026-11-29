// All AI calls live here: visitor chat (streamed), document/image
// transcription, and the "build" step that profiles a knowledge base.
// Claude goes through the Anthropic SDK; free/local providers (Gemini, Groq,
// OpenRouter, Ollama) go through the OpenAI-compatible client.
import Anthropic from '@anthropic-ai/sdk';
import { config, provider } from './config.js';
import { complete, systemText, parseJsonLoose, ProviderError } from './openai-compat.js';

const isClaude = provider.name === 'anthropic';

let client = null;
function getClient() {
  if (!client) client = new Anthropic({ maxRetries: 3 });
  return client;
}

export function llmStatus() {
  if (config.mock) return { available: true, mock: true, provider: 'mock', model: 'mock' };
  const hasCreds = isClaude
    ? Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN)
    : Boolean((provider.apiKey || provider.noKey) && provider.model && provider.baseUrl);
  return { available: hasCreds, mock: false, provider: provider.label, model: provider.model };
}

export class LlmUnavailableError extends Error {
  constructor() {
    super(isClaude
      ? 'The AI engine is not configured. Set an API key in .env (ANTHROPIC_API_KEY, or a free GEMINI_API_KEY / GROQ_API_KEY).'
      : `The AI engine (${provider.label}) is not configured. Check the API key and LLM_MODEL in .env.`);
  }
}

// Builds use the whole knowledge base on Claude; smaller-context providers get
// a bounded slice (enough to write the profile and suggested questions).
export const profileCharLimit = isClaude ? 1_500_000 : Math.max(config.fullContextCharLimit, 12_000);

function ensureAvailable() {
  if (!llmStatus().available) throw new LlmUnavailableError();
}

// Every request opts into server-side refusal fallback (beta), so a false-positive
// safety decline does not become a dead end for a visitor. If the configured
// model rejects the parameter, we retry once without it and stop sending it.
let fallbacksEnabled = config.fallbacks;

function finalText(message) {
  // After a fallback, only the text produced after the last switch point counts.
  const blocks = message.content;
  let startAt = 0;
  blocks.forEach((b, i) => { if (b.type === 'fallback') startAt = i + 1; });
  return blocks.slice(startAt).filter((b) => b.type === 'text').map((b) => b.text).join('');
}

async function runStream(extra, { onText, signal } = {}) {
  ensureAvailable();
  const attempt = async (withFallbacks) => {
    const params = { model: config.model, ...extra };
    if (withFallbacks) {
      params.betas = ['server-side-fallback-2026-07-01'];
      params.fallbacks = 'default';
    }
    const stream = getClient().beta.messages.stream(params, { signal });
    let streamed = '';
    stream.on('text', (delta) => {
      streamed += delta;
      onText?.(delta);
    });
    try {
      const message = await stream.finalMessage();
      return { message, streamed };
    } catch (err) {
      err.streamStarted = streamed.length > 0;
      throw err;
    }
  };
  if (fallbacksEnabled) {
    try {
      return await attempt(true);
    } catch (err) {
      if (!(err instanceof Anthropic.BadRequestError) || err.streamStarted) throw err;
      const result = await attempt(false);
      fallbacksEnabled = false;
      console.warn(`[llm] ${config.model} rejected the fallbacks parameter; continuing without it.`);
      return result;
    }
  }
  return attempt(false);
}

export function isLlmError(err) {
  return err instanceof LlmUnavailableError || err instanceof Anthropic.APIError || err instanceof ProviderError;
}

export function friendlyError(err) {
  if (err instanceof LlmUnavailableError) return err.message;
  if (err instanceof ProviderError) {
    console.error(`[llm] ${provider.label} error ${err.status}: ${err.message}`);
    if (err.status === 401 || err.status === 403) return 'The AI provider rejected the server API key.';
    if (err.status === 429) return 'The assistant is very busy right now (free-tier limit reached). Please try again in a minute.';
    if (err.status === 404) return 'The configured AI model was not found. Check LLM_MODEL in .env.';
    if (err.status === 400 || err.status === 413) return 'The request was too large or not accepted by the AI provider.';
    if (err.status === 0) return err.message;
    return 'The AI engine had a temporary problem. Please try again.';
  }
  if (err instanceof Anthropic.AuthenticationError) return 'The AI engine rejected the server API key.';
  if (err instanceof Anthropic.RateLimitError) return 'The assistant is very busy right now. Please try again in a moment.';
  if (err instanceof Anthropic.BadRequestError) return 'The request could not be processed.';
  if (err instanceof Anthropic.APIConnectionError) return 'Could not reach the AI engine. Please try again.';
  if (err instanceof Anthropic.APIError) return 'The AI engine had a temporary problem. Please try again.';
  return 'Something went wrong. Please try again.';
}

/**
 * Stream a chat reply. Calls onText(delta) for each text fragment.
 * Resolves to { text, stopReason, usage }.
 */
export async function streamChat({ system, messages, onText, signal }) {
  if (config.mock) return mockStream({ system, messages, onText });
  if (!isClaude) {
    ensureAvailable();
    const { text, finishReason } = await complete({ system: systemText(system), messages, onText, signal });
    return { text, stopReason: finishReason || 'end_turn', replaced: false, usage: {} };
  }
  const { message, streamed } = await runStream(
    {
      max_tokens: 4000,
      cache_control: { type: 'ephemeral' },
      output_config: { effort: config.chatEffort },
      system,
      messages,
    },
    { onText, signal },
  );
  if (message.stop_reason === 'refusal') return { text: '', stopReason: 'refusal', replaced: true, usage: message.usage };
  const text = finalText(message);
  return { text, stopReason: message.stop_reason, replaced: text !== streamed, usage: message.usage };
}

const TRANSCRIBE_PROMPT = `Transcribe ALL information in this file into clean Markdown so it can be used as a company knowledge base.
Rules:
- Keep every fact: names, prices, fees, durations, dates, phone numbers, emails, websites, addresses, and fine print. Copy numbers exactly as written.
- Reproduce tables as Markdown tables with every row and every column (add a header row if the original has one).
- Keep headings and lists. Describe logos, photos, or charts in one short line only if they carry information (e.g. "Logo: XYZ Technologies").
- Do not summarize, translate, interpret, or add commentary. Output only the transcription.`;

async function transcribe(contentBlock) {
  if (config.mock) return '(mock transcription) Sample content extracted from the uploaded file.';
  const { message } = await runStream({
    max_tokens: 32000,
    output_config: { effort: 'medium' },
    messages: [{ role: 'user', content: [contentBlock, { type: 'text', text: TRANSCRIBE_PROMPT }] }],
  });
  if (message.stop_reason === 'refusal') throw new Error('The AI engine declined to read this file.');
  return finalText(message).trim();
}

export async function transcribeImage(buffer, mediaType) {
  if (!config.mock && !isClaude) {
    ensureAvailable();
    const { text } = await complete({
      model: provider.visionModel || provider.model,
      maxTokens: Math.max(provider.maxTokens, 4000),
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: TRANSCRIBE_PROMPT },
          { type: 'image_url', image_url: { url: `data:${mediaType};base64,${buffer.toString('base64')}` } },
        ],
      }],
    });
    return text.trim();
  }
  return transcribe({ type: 'image', source: { type: 'base64', media_type: mediaType, data: buffer.toString('base64') } });
}

export function transcribePdf(buffer) {
  if (!config.mock && !isClaude) {
    throw new Error('This PDF is scanned (no selectable text). Upload its pages as JPG/PNG images, or paste the text instead.');
  }
  return transcribe({
    type: 'document',
    source: { type: 'base64', media_type: 'application/pdf', data: buffer.toString('base64') },
  });
}

const PROFILE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['company_name', 'tagline', 'summary', 'welcome_message', 'starter_questions', 'topics', 'contact_info'],
  properties: {
    company_name: { type: 'string', description: 'The organization name as written in the documents, or "" if unknown.' },
    tagline: { type: 'string', description: 'A short (max 12 words) description of what the organization offers.' },
    summary: { type: 'string', description: 'A 3-6 sentence factual overview of the organization and its offerings.' },
    welcome_message: {
      type: 'string',
      description: 'A warm, professional 1-2 sentence greeting the assistant shows first, mentioning what it can help with.',
    },
    starter_questions: {
      type: 'array',
      items: { type: 'string' },
      description: '4-6 short questions a real customer would likely ask, each answerable from the documents.',
    },
    topics: { type: 'array', items: { type: 'string' }, description: '5-12 key topics/offerings covered by the documents.' },
    contact_info: {
      type: 'string',
      description: 'Phone numbers, emails, website and address found in the documents, on one or a few lines; "" if none.',
    },
  },
};

/** Build step: read the knowledge base and propose a bot profile. */
export async function generateProfile(knowledgeText) {
  if (config.mock) {
    return {
      company_name: 'Demo Company',
      tagline: 'Helpful answers from your documents',
      summary: 'Mock summary of the uploaded knowledge base.',
      welcome_message: 'Hi there! How can I help you today?',
      starter_questions: ['What do you offer?', 'How much does it cost?', 'How can I contact you?', 'Where are you located?'],
      topics: ['Products', 'Pricing', 'Contact'],
      contact_info: '',
    };
  }
  const instructions =
    'You set up customer-facing assistants for organizations. Read the organization documents and produce the assistant profile. Use only facts from the documents. Write the welcome message and questions in the main language of the documents.';
  if (!isClaude) {
    ensureAvailable();
    const fields = Object.entries(PROFILE_SCHEMA.properties)
      .map(([k, v]) => `- "${k}" (${v.type === 'array' ? 'array of strings' : 'string'}): ${v.description}`)
      .join('\n');
    const { text } = await complete({
      system: `${instructions}\n\nRespond with ONLY a JSON object (no markdown) with exactly these keys:\n${fields}`,
      messages: [{ role: 'user', content: `<documents>\n${knowledgeText}\n</documents>\n\nProduce the assistant profile JSON for this organization.` }],
      maxTokens: Math.max(provider.maxTokens, 2000),
      json: true,
    });
    const p = parseJsonLoose(text);
    const str = (v) => (typeof v === 'string' ? v : '');
    const list = (v) => (Array.isArray(v) ? v.map(String) : []);
    return {
      company_name: str(p.company_name), tagline: str(p.tagline), summary: str(p.summary), welcome_message: str(p.welcome_message),
      starter_questions: list(p.starter_questions), topics: list(p.topics), contact_info: str(p.contact_info),
    };
  }
  const { message } = await runStream({
    max_tokens: 8000,
    output_config: {
      effort: 'medium',
      format: { type: 'json_schema', schema: PROFILE_SCHEMA },
    },
    system: instructions,
    messages: [
      {
        role: 'user',
        content: `<documents>\n${knowledgeText}\n</documents>\n\nProduce the assistant profile for this organization.`,
      },
    ],
  });
  if (message.stop_reason === 'refusal') throw new Error('The AI engine declined to process these documents.');
  return JSON.parse(finalText(message));
}

// ---------------------------------------------------------------------------
// Mock mode (LLM_MOCK=1): deterministic responses for local testing without an
// API key. Answers by quoting the most relevant knowledge lines.
async function mockStream({ system, messages, onText }) {
  const last = messages[messages.length - 1];
  const question = (typeof last.content === 'string' ? last.content : last.content.map((b) => b.text || '').join(' '))
    .replace(/<knowledge_excerpts>[\s\S]*?<\/knowledge_excerpts>/, '')
    .toLowerCase();
  const knowledge = system.slice(1).map((b) => b.text).join('\n') + '\n' + (typeof last.content === 'string' ? last.content : '');
  const words = question.match(/[\p{L}\p{N}]{3,}/gu) || [];
  const lines = knowledge.split('\n').filter((l) => l.trim().length > 3 && !l.startsWith('#') && !l.startsWith('<'));
  const scored = lines
    .map((l) => ({ l, s: words.reduce((acc, w) => acc + (l.toLowerCase().includes(w) ? 1 : 0), 0) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3);
  const reply = scored.length
    ? `Here is what I found:\n\n${scored.map((x) => `- ${x.l.trim()}`).join('\n')}`
    : "I'm sorry, I don't have that information. Please contact our team for help.";
  for (const piece of reply.match(/.{1,12}/gs)) {
    onText(piece);
    await new Promise((r) => setTimeout(r, 5));
  }
  return { text: reply, stopReason: 'end_turn', replaced: false, usage: {} };
}
