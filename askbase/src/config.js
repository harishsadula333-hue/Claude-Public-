import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const rootDir = path.resolve(here, '..');

// Minimal .env loader so the app runs with `npm start` and no extra packages.
const envFile = path.join(rootDir, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const int = (v, d) => (v === undefined || v === '' ? d : parseInt(v, 10));
const env = (k) => (process.env[k] || '').trim();

// AI providers. "anthropic" uses Claude through the official SDK; every other
// preset speaks the OpenAI-compatible chat API (free tiers / local models).
// Limits are sized for each provider's typical free-tier context and quotas.
export const PRESETS = {
  anthropic: { label: 'Claude (Anthropic)', model: 'claude-opus-5-5', keyEnv: 'ANTHROPIC_API_KEY', fullContext: 600_000, chunks: 14, history: 16, maxTokens: 4000 },
  gemini: {
    label: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-3.5-flash-lite', keyEnv: 'GEMINI_API_KEY', fullContext: 200_000, chunks: 14, history: 12, maxTokens: 2500,
  },
  groq: {
    label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-120b', visionModel: 'qwen/qwen3.8-27b',
    keyEnv: 'GROQ_API_KEY', fullContext: 12_000, chunks: 6, history: 6, maxTokens: 1500,
  },
  openrouter: {
    label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: '', keyEnv: 'OPENROUTER_API_KEY',
    fullContext: 60_000, chunks: 10, history: 10, maxTokens: 2500,
  },
  ollama: {
    label: 'Ollama (local)', baseUrl: 'http://localhost:11434/v1', model: 'gemma3', keyEnv: null, noKey: true,
    fullContext: 12_000, chunks: 6, history: 6, maxTokens: 1500,
  },
  'openai-compatible': { label: 'OpenAI-compatible', baseUrl: '', model: '', keyEnv: null, fullContext: 60_000, chunks: 10, history: 10, maxTokens: 2500 },
};

function detectProvider() {
  const chosen = env('LLM_PROVIDER').toLowerCase();
  if (chosen) {
    if (!PRESETS[chosen]) throw new Error(`Unknown LLM_PROVIDER "${chosen}". Use one of: ${Object.keys(PRESETS).join(', ')}`);
    return chosen;
  }
  if (env('ANTHROPIC_API_KEY') || env('ANTHROPIC_AUTH_TOKEN')) return 'anthropic';
  if (env('GEMINI_API_KEY')) return 'gemini';
  if (env('GROQ_API_KEY')) return 'groq';
  if (env('OPENROUTER_API_KEY')) return 'openrouter';
  return 'anthropic';
}

const providerName = detectProvider();
const preset = PRESETS[providerName];

export const provider = {
  name: providerName,
  label: preset.label,
  baseUrl: (env('LLM_BASE_URL') || preset.baseUrl || '').replace(/\/$/, ''),
  apiKey: env('LLM_API_KEY') || (preset.keyEnv ? env(preset.keyEnv) : ''),
  noKey: Boolean(preset.noKey),
  model: env('LLM_MODEL') || (providerName === 'anthropic' ? env('CLAUDE_MODEL') : '') || preset.model,
  visionModel: env('LLM_VISION_MODEL') || preset.visionModel || '',
  maxTokens: int(env('LLM_MAX_TOKENS'), preset.maxTokens),
};

export const config = {
  port: int(process.env.PORT, 3000),
  dataDir: path.resolve(rootDir, process.env.DATA_DIR || 'data'),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, ''),
  model: provider.model,
  // Effort for Claude chat replies (low | medium | high). Low keeps replies fast.
  chatEffort: process.env.CHAT_EFFORT || 'low',
  // Claude server-side refusal fallback (on by default; set to "off" to disable).
  fallbacks: (process.env.CLAUDE_FALLBACKS || 'on') !== 'off',
  mock: process.env.LLM_MOCK === '1',
  // Knowledge bases up to this many characters are given to the model in full
  // (best accuracy). Larger ones switch to retrieval of the best passages.
  fullContextCharLimit: int(process.env.FULL_CONTEXT_CHAR_LIMIT, preset.fullContext),
  retrievalChunks: int(process.env.RETRIEVAL_CHUNKS, preset.chunks),
  historyTurns: int(process.env.HISTORY_TURNS, preset.history),
  maxUploadMb: int(process.env.MAX_UPLOAD_MB, 25),
  maxSourcesPerBot: int(process.env.MAX_SOURCES_PER_BOT, 200),
  secureCookies: process.env.SECURE_COOKIES === '1',
};
