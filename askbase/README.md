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

Every request opts into Anthropic's server-side refusal fallback, so a false-positive safety decline doesn't leave a visitor stuck.

## Quick start

Requirements: **Node.js 22.13 or newer** and an Anthropic API key.

```bash
cd askbase
npm install
cp .env.example .env        # then put your key in ANTHROPIC_API_KEY
npm start                   # http://localhost:3000
```

1. Open `http://localhost:3000` → **Get started** → create an account.
2. **New chatbot** → enter your organization name.
3. Drop in your documents and images (for example a fee list photo and a brochure).
4. Click **Build my chatbot**, try it in **Test chat**, then **Publish**.
5. Copy the public link (or the QR code or widget code) and share it.

To work on the UI without an API key, run `LLM_MOCK=1 npm start`. Mock answers just quote matching lines from the knowledge base.

## Configuration (`.env`)

| Variable | Default | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | (none) | **Required.** Powers chat, image/PDF reading and Build. |
| `PORT` | `3000` | HTTP port |
| `PUBLIC_BASE_URL` | request host | Base URL for share links, QR codes and embed code, e.g. `https://chat.example.com` |
| `TRUST_PROXY` | (off) | Set to `1` behind Nginx, a load balancer, etc. |
| `SECURE_COOKIES` | `0` | Set to `1` when serving over HTTPS |
| `CLAUDE_MODEL` | `claude-opus-5-5` | Model for all AI calls |
| `CHAT_EFFORT` | `low` | Reply effort: `low` is fastest; `medium` or `high` for more deliberate answers |
| `CLAUDE_FALLBACKS` | `on` | Server-side refusal fallback (`off` to disable) |
| `DATA_DIR` | `data` | SQLite database and uploaded files |
| `FULL_CONTEXT_CHAR_LIMIT` | `600000` | Above this size, switch from full context to retrieval |
| `MAX_UPLOAD_MB` | `25` | Per-file upload limit |

## Deploying

AskBase is a single Node process with an embedded SQLite database (`node:sqlite`), with no external services besides the Anthropic API.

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
  src/llm.js           Claude API calls (streaming chat, transcription, profile build)
  public/              Landing page, Studio dashboard, public chat page, embed widget
  test/                End-to-end tests against a fake Anthropic API, plus retrieval unit tests
```

## Tests

```bash
npm test
```

The end-to-end suite starts the real server against a local fake Anthropic API. It checks extraction, building, publishing, streaming chat, conversation history, mid-stream fallback handling, retry without fallbacks, leads, access control and unpublishing.

## Security notes

- Passwords are hashed with scrypt. Sessions use random tokens in `HttpOnly`, `SameSite=Lax` cookies.
- Every owner endpoint checks ownership. Public endpoints only serve published bots.
- Public chat and lead submissions are rate-limited per IP. Messages are capped at 4,000 characters.
- Visitor conversations are tied to a visitor ID, so one visitor cannot attach to another's conversation.
- Chat Markdown is sanitized with DOMPurify before rendering.
- URL import refuses private and local network addresses.
