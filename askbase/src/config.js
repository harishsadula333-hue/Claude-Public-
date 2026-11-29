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

export const config = {
  port: int(process.env.PORT, 3000),
  dataDir: path.resolve(rootDir, process.env.DATA_DIR || 'data'),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, ''),
  model: process.env.CLAUDE_MODEL || 'claude-opus-5-5',
  // Effort for visitor chat replies (low | medium | high). Low keeps replies fast.
  chatEffort: process.env.CHAT_EFFORT || 'low',
  // Server-side refusal fallback (on by default; set to "off" to disable).
  fallbacks: (process.env.CLAUDE_FALLBACKS || 'on') !== 'off',
  mock: process.env.LLM_MOCK === '1',
  // Knowledge bases up to this many characters are given to the model in full
  // (best accuracy, prompt-cached). Larger ones switch to retrieval.
  fullContextCharLimit: int(process.env.FULL_CONTEXT_CHAR_LIMIT, 600_000),
  maxUploadMb: int(process.env.MAX_UPLOAD_MB, 25),
  maxSourcesPerBot: int(process.env.MAX_SOURCES_PER_BOT, 200),
  historyTurns: int(process.env.HISTORY_TURNS, 16),
  secureCookies: process.env.SECURE_COOKIES === '1',
};
