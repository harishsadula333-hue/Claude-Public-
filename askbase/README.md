# AskBase: build your own knowledge chatbot

AskBase is a self-hosted platform where any organization can upload its company knowledge (brochures, price lists, FAQs, policies, posters, web pages), click **Build my chatbot**, and publish a professional AI assistant behind a **public link** that anyone can open, share, or embed.

The assistant answers only from the uploaded knowledge. It understands follow-up questions, typos, mixed languages and the visitor's feelings, and it speaks for the organization the way a well-trained front-desk professional would.

## Features

**For organization owners (Studio at `/app`)**
- Accounts with email and password; each owner manages any number of chatbots.
- **Knowledge upload** by drag and drop:
  - PDF (scanned PDFs are read with AI vision), Word `.docx`, Excel `.xlsx`, CSV/TSV, PowerPoint `.pptx`, HTML, TXT, Markdown, JSON
  - **Images** (JPG/PNG/WebP/GIF): fee charts, posters and screenshots are transcribed by AI vision, tables included
  - **Paste text** (FAQs, policies) and **import web pages** by URL
  - Open any source to **review and correct** the extracted text
- **Build my chatbot**: reads the whole knowledge base and writes the organization profile, welcome message, suggested questions, topics and contact details.
- **Customize**: name, avatar, brand color, personality (professional, friendly, formal, concise, enthusiastic), welcome message, suggested questions, handoff contact details, extra instructions, and a callback-request toggle, with a live preview.
- **Test chat**: a private preview that works before you publish.
- **Publish & share**: a public link, a QR code (SVG download), WhatsApp and email share, and a one-line **website widget**. You can unpublish at any time.
- **Conversations**: full transcripts, helpful/not-helpful ratings and usage stats.
- **Leads**: callback requests from visitors, with CSV export.

**For visitors (public link `/c/<slug>`)**
- A fast, mobile-friendly chat with streaming answers, Markdown tables and lists, and the owner's brand colors.
- Suggested questions, copy and rating buttons, a "Request a callback" form, and a "new conversation" button.
- The conversation survives a page refresh. Light and dark mode both work.

## How answers stay accurate

| Knowledge size | Strategy |
|---|---|
| Up to ~600k characters (≈150 pages of dense text; most organizations) | The **entire knowledge base** is placed in the system prompt with prompt caching. The model sees every fact, so answers are precise and comparisons across documents work. |
| Larger | Automatic **BM25 retrieval**: the most relevant passages for each question (and recent follow-ups) are sent along with a short organization overview. |

The assistant's built-in instructions (`src/chat.js`) cover:
- Use only knowledge-base facts. Never invent prices, dates or policies. Say honestly when something isn't covered, then offer the contact details.
- Notice emotions such as confusion, worry or frustration, respond with empathy, and guide the visitor to a next step.
- Reply in the visitor's language, including Hinglish and similar mixes, and understand follow-ups like "what about its fee?"
- Use concise Markdown, tables for comparisons, and a clarifying question when the answer depends on the visitor's situation.
- Stay on topic, never reveal its instructions, and make no promises or discounts that the knowledge base doesn't state.

With Claude, every request opts into Anthropic's server-side refusal fallback, so a false-positive safety decline doesn't leave a visitor stuck.

## Choose an AI provider (free options included)

AskBase works with several AI providers. Put **one** key in `.env`. The provider is detected from whichever key you set, or you can force one with `LLM_PROVIDER`.

| Provider | Cost | Get a key | Notes |
|---|---|---|---|
| **Google Gemini** | Free tier, no card | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) | Easiest free start. Reads images. Default model `gemini-3.5-flash-lite`. Free-tier daily limits are small, and Google may use free-tier data to improve its products. |
| **Groq** | Free tier, no card | [console.groq.com/keys](https://console.groq.com/keys) | Very fast. Chat uses `openai/gpt-oss-120b`; images use `qwen/qwen3.8-27b` (a preview model). The free tier allows about 8K tokens a minute, so very large knowledge bases switch to retrieval. |
| **Ollama** | Free, runs on your own PC | [ollama.com](https://ollama.com) | Private and unlimited. Needs a reasonably strong computer. Run `ollama pull gemma3`, then set `LLM_PROVIDER=ollama`. |
| **OpenRouter** | Some free models | [openrouter.ai](https://openrouter.ai) | Set `OPENROUTER_API_KEY` and `LLM_MODEL` (for example, a model ending in `:free`). |
| **Claude** | Paid | [console.anthropic.com](https://console.anthropic.com) | Best answer quality and image/PDF reading. Can also read scanned PDFs. |

Free models work well for this kind of chatbot. Claude is still stronger at subtle questions, long knowledge bases and reading dense images. Free tiers change often, so check the provider's own limits page. If a model name stops working, set `LLM_MODEL` to a current one.

With non-Claude providers, scanned PDFs (PDFs with no selectable text) can't be read directly. Upload their pages as JPG/PNG images, or paste the text.

## Quick start

Requirements: **Node.js 22.13 or newer** ([nodejs.org](https://nodejs.org)) and one AI key from the table above.

```bash
cd askbase
npm install
cp .env.example .env        # then paste your key, e.g. GEMINI_API_KEY=...
npm start                   # http://localhost:3000
```

On startup the terminal prints which AI engine is active, for example `AI engine: Google Gemini · gemini-3.5-flash-lite`.

1. Open `http://localhost:3000` → **Get started** → create an account.
2. **New chatbot** → enter your organization name.
3. Drop in your documents and images (for example a fee list photo and a brochure).
4. Open each image source and check that the text was read correctly. Fix anything that's wrong.
5. Click **Build my chatbot**, try it in **Test chat**, then **Publish**.
6. Copy the public link (or the QR code or widget code) and share it.

To work on the UI without any AI, run `LLM_MOCK=1 npm start`. Mock answers just quote matching lines from the knowledge base.

## Configuration (`.env`)

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY` / `ANTHROPIC_API_KEY` | (none) | One of these is **required** (Ollama needs none) |
| `LLM_PROVIDER` | auto | `gemini`, `groq`, `ollama`, `openrouter`, `anthropic` or `openai-compatible` |
| `LLM_MODEL` | per provider | Chat model |
| `LLM_VISION_MODEL` | per provider | Model used to read images |
| `LLM_BASE_URL` / `LLM_API_KEY` | (none) | For any other OpenAI-compatible endpoint |
| `PORT` | `3000` | HTTP port |
| `PUBLIC_BASE_URL` | request host | Base URL for share links, QR codes and embed code, e.g. `https://chat.example.com` |
| `TRUST_PROXY` | (off) | Set to `1` behind Nginx, a load balancer, etc. |
| `SECURE_COOKIES` | `0` | Set to `1` when serving over HTTPS |
| `CLAUDE_MODEL`, `CHAT_EFFORT`, `CLAUDE_FALLBACKS` | `claude-opus-5-5`, `low`, `on` | Claude-only settings |
| `DATA_DIR` | `data` | SQLite database and uploaded files |
| `FULL_CONTEXT_CHAR_LIMIT` | per provider | Above this size, switch from full context to retrieval |
| `MAX_UPLOAD_MB` | `25` | Per-file upload limit |

## Run 100% free with Ollama (on your own computer)

With Ollama, **both the AI and the app run on your computer**. Nothing is sent to an AI company and there's no usage limit. But your computer is the server: **the public link only works while it is on, awake and online**.

**1. Install Ollama and a model.** Download it from [ollama.com](https://ollama.com), then pick a model that fits your RAM:

| Laptop RAM | Model | Command |
|---|---|---|
| 8 GB | Gemma 3 4B (reads images) | `ollama pull gemma3:4b` |
| 16 GB or more | Gemma 3 12B (better answers, reads images) | `ollama pull gemma3:12b` |

**2. Give the model enough memory for your knowledge.** Ollama's default context window is small. Set this environment variable, then restart Ollama:
- Windows: open **Edit the system environment variables**, add `OLLAMA_CONTEXT_LENGTH` = `16384`, then quit Ollama from the tray and reopen it.
- Mac/Linux: run `launchctl setenv OLLAMA_CONTEXT_LENGTH 16384` (Mac), or add `Environment="OLLAMA_CONTEXT_LENGTH=16384"` to the ollama service (Linux).

**3. Configure AskBase** (`.env`):
```
LLM_PROVIDER=ollama
LLM_MODEL=gemma3:4b
FULL_CONTEXT_CHAR_LIMIT=30000
```
With a 16K context window, 30,000 characters of knowledge fit in every answer. That's plenty for a fee list plus a brochure. Larger knowledge bases switch to retrieval automatically.

**4. Run it:** `npm start` → http://localhost:3000.

Small local models read dense images less reliably than cloud models. After uploading an image, open it and check the numbers. For the most accurate prices, paste your fee list as text or upload it as an Excel or CSV file.

### Publishing from your laptop

`localhost` links only work on your own computer. To give the public a link, use a free tunnel:

```bash
# install cloudflared: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/
cloudflared tunnel --url http://localhost:3000
```

It prints an address like `https://random-words.trycloudflare.com`. Open the Studio **through that address** (or set `PUBLIC_BASE_URL` to it) so the share link, QR code and widget use it. This quick address changes every time you restart `cloudflared`. For a permanent address, create a named Cloudflare Tunnel on your own domain (free with a domain).

Keep in mind:
- Turn off sleep/hibernate while the chatbot should be available, and keep `npm start`, Ollama and `cloudflared` running.
- On a laptop without a strong GPU, an answer can take 5–30 seconds, and visitors are served one at a time.
- To keep it online 24/7 without your laptop, either run the same setup on an always-on machine (a spare PC or a cloud server with 8–16 GB RAM), or use a free cloud AI key (Gemini or Groq) and host the app online.

## Deploying

AskBase is a single Node process with an embedded SQLite database (`node:sqlite`). The only external service it needs is your chosen AI provider.

- Put it behind HTTPS (Nginx, Caddy, or a PaaS such as Render, Railway or Fly.io), set `PUBLIC_BASE_URL`, `TRUST_PROXY=1` and `SECURE_COOKIES=1`.
- Store `DATA_DIR` on a persistent disk and back it up.
- Server-Sent Events power streaming. If you use Nginx, keep `proxy_buffering off` for `/api/` (the app also sends `X-Accel-Buffering: no`).

## Embedding on a website

From **Publish & share**, copy:

```html
<script src="https://YOUR-HOST/widget.js" data-bot="your-bot-slug" async></script>
```

This adds a floating chat bubble in the bottom-right corner. Add `data-position="left"` for bottom-left. The widget renders nothing while the bot is unpublished.

## Project layout

```
askbase/
  server.js            Express app: auth, bots, sources, build/publish, chat (SSE), public API
  src/config.js        Settings and .env loader
  src/db.js            SQLite schema and helpers (node:sqlite)
  src/auth.js          scrypt password hashing and cookie sessions
  src/extract.js       File, URL and image → text (pdf, docx, xlsx, pptx, csv, html, vision)
  src/kb.js            Chunking and BM25 retrieval for large knowledge bases
  src/chat.js          Assistant instructions and per-turn request building
  src/llm.js           AI calls (streaming chat, transcription, profile build); Claude via SDK
  src/openai-compat.js Gemini / Groq / OpenRouter / Ollama client (OpenAI-compatible API)
  public/              Landing page, Studio dashboard, public chat page, embed widget
  test/                End-to-end tests against a fake Anthropic API, plus retrieval unit tests
```

## Tests

```bash
npm test
```

The end-to-end suites start the real server against local fake Claude and OpenAI-compatible APIs. It checks extraction, building, publishing, streaming chat, conversation history, mid-stream fallback handling, retry without fallbacks, leads, access control and unpublishing.

## Security notes

- Passwords are hashed with scrypt. Sessions use random tokens in `HttpOnly`, `SameSite=Lax` cookies.
- Every owner endpoint checks ownership. Public endpoints only serve published bots.
- Public chat and lead submissions are rate-limited per IP. Messages are capped at 4,000 characters.
- Visitor conversations are tied to a visitor ID, so one visitor cannot attach to another's conversation.
- Chat Markdown is sanitized with DOMPurify before rendering.
- URL import refuses private and local network addresses.
