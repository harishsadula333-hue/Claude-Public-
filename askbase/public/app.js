// AskBase Studio — owner dashboard (vanilla JS, no build step).
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const view = $('#view');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONS = {
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M20 16v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
  image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg>',
  text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/></svg>',
  rocket: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1Z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.9A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2Z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12M7 11l5 5 5-5M4 20h16"/></svg>',
};

// ------------------------------------------------------------------ utils
async function api(path, { method = 'GET', body, form } = {}) {
  const opts = { method, headers: {} };
  if (form) opts.body = form;
  else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/api/auth')) { state.user = null; route(); }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), type === 'error' ? 6000 : 3200);
}

function fmtNum(n) { return Number(n || 0).toLocaleString(); }
function fmtSize(b) { return b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`; }
function timeAgo(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(ts).toLocaleDateString();
}
function initials(name) {
  return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
}
function avatarHtml(bot, cls = '') {
  return `<span class="bot-avatar ${cls}" style="background:${esc(bot.brand_color)}">${esc(bot.avatar || initials(bot.name))}</span>`;
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied to clipboard', 'success'); }
  catch { prompt('Copy this:', text); }
}
function modal(html, { wide = false } = {}) {
  const bd = document.createElement('div');
  bd.className = 'modal-backdrop';
  bd.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  const close = () => { bd.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  bd.addEventListener('mousedown', (e) => { if (e.target === bd) close(); });
  document.addEventListener('keydown', onKey);
  $$('[data-close]', bd).forEach((b) => b.addEventListener('click', close));
  document.body.append(bd);
  setTimeout(() => $('input, textarea', bd)?.focus(), 30);
  return { el: bd, close };
}
function confirmDialog(title, text, okLabel = 'Delete') {
  return new Promise((resolve) => {
    const m = modal(`<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p>
      <div class="row" style="justify-content:flex-end;margin-top:20px"><button class="btn" data-close>Cancel</button><button class="btn primary" id="ok" style="background:var(--danger);border-color:var(--danger)">${esc(okLabel)}</button></div>`);
    m.el.querySelector('[data-close]').addEventListener('click', () => resolve(false));
    $('#ok', m.el).addEventListener('click', () => { m.close(); resolve(true); });
  });
}

// ------------------------------------------------------------------ state + routing
const state = { user: undefined, status: null, bot: null, sources: [], pollTimer: null };

function navigate(path) {
  history.pushState({}, '', path);
  route();
}
window.addEventListener('popstate', route);
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-nav]');
  if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); navigate(a.getAttribute('href')); }
});

async function route() {
  clearInterval(state.pollTimer);
  if (state.user === undefined) {
    const [{ user }, status] = await Promise.all([api('/api/auth/me'), api('/api/status')]);
    state.user = user;
    state.status = status;
  }
  $('#userbox').classList.toggle('hidden', !state.user);
  $('#username').textContent = state.user ? state.user.email : '';
  if (!state.user) return renderAuth();
  const m = location.pathname.match(/^\/app\/bots\/([\w-]+)(?:\/(\w+))?/);
  if (m) return renderBot(m[1], m[2] || 'knowledge');
  return renderHome();
}

$('#logout').addEventListener('click', async () => {
  await api('/api/auth/logout', { method: 'POST' });
  state.user = null;
  navigate('/app');
});

// ------------------------------------------------------------------ auth
function renderAuth(mode = new URLSearchParams(location.search).get('mode') === 'signup' ? 'signup' : 'login') {
  view.innerHTML = `
  <div class="auth-wrap">
    <div class="auth-side">
      <h1>Your organization's knowledge, <span class="grad">answering 24/7.</span></h1>
      <p class="muted">Upload brochures, price lists, FAQs, policies or web pages. AskBase builds a professional AI assistant that answers your customers from that knowledge — then share it with one link.</p>
      <ul class="checks">
        <li>${ICONS.check} PDFs, Word, Excel, PowerPoint, images, text & web pages</li>
        <li>${ICONS.check} Understands questions, follow-ups, feelings & many languages</li>
        <li>${ICONS.check} Publish a public link, QR code or website widget</li>
      </ul>
    </div>
    <div class="card pad auth-card">
      <div class="tabs-inline">
        <button class="${mode === 'login' ? 'active' : ''}" data-mode="login">Sign in</button>
        <button class="${mode === 'signup' ? 'active' : ''}" data-mode="signup">Create account</button>
      </div>
      <form id="authForm" class="stack">
        ${mode === 'signup' ? '<label class="field"><span>Your name</span><input type="text" name="name" autocomplete="name" required></label>' : ''}
        <label class="field"><span>Work email</span><input type="email" name="email" autocomplete="email" required></label>
        <label class="field"><span>Password</span><input type="password" name="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" minlength="${mode === 'signup' ? 8 : 1}" required>
          ${mode === 'signup' ? '<small>At least 8 characters.</small>' : ''}</label>
        <button class="btn primary lg" style="width:100%" type="submit">${mode === 'signup' ? 'Create account' : 'Sign in'}</button>
      </form>
    </div>
  </div>`;
  $$('[data-mode]').forEach((b) => b.addEventListener('click', () => renderAuth(b.dataset.mode)));
  $('#authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('button[type=submit]', e.target);
    btn.disabled = true;
    try {
      const { user } = await api(`/api/auth/${mode}`, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
      state.user = user;
      navigate('/app');
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
    }
  });
}

// ------------------------------------------------------------------ home
async function renderHome() {
  state.bot = null;
  view.innerHTML = '<div class="loading"><span class="spinner"></span></div>';
  const { bots } = await api('/api/bots');
  const llm = state.status.llm;
  view.innerHTML = `
    ${!llm.available ? `<div class="alert warn"><strong>AI engine not configured.</strong> Add an API key to the server's <code>.env</code> file (a free <code>GEMINI_API_KEY</code> or <code>GROQ_API_KEY</code> works, or <code>ANTHROPIC_API_KEY</code>), then restart.</div>` : ''}
    <div class="page-head">
      <div><h1>Your chatbots</h1><p class="muted">Each chatbot learns from its own knowledge base and gets its own public link.</p></div>
      <button class="btn primary" id="newBot">${ICONS.plus} New chatbot</button>
    </div>
    ${bots.length ? `<div class="bot-grid">${bots.map(botCard).join('')}</div>` : emptyHome()}
  `;
  $('#newBot').addEventListener('click', newBotDialog);
  $('#newBot2')?.addEventListener('click', newBotDialog);
}

function statusBadge(bot) {
  if (bot.published) return '<span class="badge live">Live</span>';
  if (bot.status === 'built') return '<span class="badge built">Ready to publish</span>';
  return '<span class="badge">Draft</span>';
}

function botCard(b) {
  return `<a class="card bot-card" href="/app/bots/${b.id}" data-nav>
    <div class="row">${avatarHtml(b)}<div style="min-width:0"><h3 class="ellipsis">${esc(b.name)}</h3><div class="muted small ellipsis">${esc(b.company_name || 'No organization name yet')}</div></div><span class="spacer"></span>${statusBadge(b)}</div>
    <div class="mini-stats">
      <div><strong>${fmtNum(b.stats.ready_sources)}</strong><span>sources</span></div>
      <div><strong>${fmtNum(b.stats.conversations)}</strong><span>chats</span></div>
      <div><strong>${fmtNum(b.stats.leads)}</strong><span>leads</span></div>
    </div>
    <div class="faint small">Updated ${timeAgo(b.updated_at)}</div>
  </a>`;
}

function emptyHome() {
  return `<div class="card pad empty-hero">
    <div class="steps3">
      <div><span class="step-n">1</span><h3>Upload your knowledge</h3><p class="muted">Brochures, fee lists, FAQs, policies, images of posters, or your website.</p></div>
      <div><span class="step-n">2</span><h3>Build your chatbot</h3><p class="muted">One click. AskBase reads everything and sets up a professional assistant.</p></div>
      <div><span class="step-n">3</span><h3>Publish & share</h3><p class="muted">Get a public link, QR code and website widget for your customers.</p></div>
    </div>
    <button class="btn primary lg" id="newBot2">${ICONS.sparkle} Create your first chatbot</button>
  </div>`;
}

function newBotDialog() {
  const m = modal(`<h2>New chatbot</h2><p class="muted">You can change everything later.</p>
    <form id="nb" class="stack">
      <label class="field"><span>Organization name</span><input type="text" name="company_name" placeholder="e.g. Acme Academy" maxlength="100"></label>
      <label class="field"><span>Assistant name</span><input type="text" name="name" placeholder="e.g. Acme Assistant" maxlength="60" required></label>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">Create</button></div>
    </form>`);
  const form = $('#nb', m.el);
  form.company_name.addEventListener('input', () => {
    if (!form.name.dataset.touched) form.name.value = form.company_name.value ? `${form.company_name.value.trim()} Assistant` : '';
  });
  form.name.addEventListener('input', () => { form.name.dataset.touched = '1'; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { bot } = await api('/api/bots', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
      m.close();
      navigate(`/app/bots/${bot.id}/knowledge`);
    } catch (err) { toast(err.message, 'error'); }
  });
}

// ------------------------------------------------------------------ bot workspace
const TABS = [
  ['knowledge', 'Knowledge'],
  ['customize', 'Customize'],
  ['test', 'Test chat'],
  ['share', 'Publish & share'],
  ['conversations', 'Conversations'],
  ['leads', 'Leads'],
];

async function loadBot(id) {
  const data = await api(`/api/bots/${id}`);
  state.bot = data.bot;
  state.sources = data.sources;
  return data;
}

async function renderBot(id, tab) {
  if (!state.bot || state.bot.id !== id) {
    view.innerHTML = '<div class="loading"><span class="spinner"></span></div>';
    try { await loadBot(id); } catch (err) { toast(err.message, 'error'); return navigate('/app'); }
  }
  const bot = state.bot;
  view.innerHTML = `
    <a href="/app" data-nav class="back-link">${ICONS.back} All chatbots</a>
    <div class="bot-head">
      ${avatarHtml(bot, 'lg')}
      <div style="min-width:0;flex:1">
        <div class="row wrap"><h1 class="ellipsis" style="margin:0">${esc(bot.name)}</h1>${statusBadge(bot)}</div>
        <div class="muted ellipsis">${esc(bot.company_name || 'Add knowledge, then build your chatbot')}</div>
      </div>
      <div class="row wrap head-actions" id="headActions"></div>
    </div>
    ${progressSteps(bot)}
    <nav class="tabs" role="tablist">${TABS.map(([k, label]) => `<a href="/app/bots/${bot.id}/${k}" data-nav class="${k === tab ? 'active' : ''}" role="tab">${label}${tabCount(k, bot)}</a>`).join('')}</nav>
    <section id="tab"></section>`;
  renderHeadActions();
  const renderers = { knowledge: tabKnowledge, customize: tabCustomize, test: tabTest, share: tabShare, conversations: tabConversations, leads: tabLeads };
  (renderers[tab] || tabKnowledge)();
}

function tabCount(k, bot) {
  if (k === 'knowledge' && bot.stats.sources) return ` <span class="count">${bot.stats.sources}</span>`;
  if (k === 'leads' && bot.stats.leads) return ` <span class="count">${bot.stats.leads}</span>`;
  return '';
}

function progressSteps(bot) {
  const s1 = bot.stats.ready_sources > 0;
  const s2 = bot.status === 'built';
  const s3 = bot.published;
  const step = (done, current, n, label) => `<div class="pstep ${done ? 'done' : current ? 'current' : ''}"><span>${done ? ICONS.check : n}</span>${label}</div>`;
  return `<div class="psteps">${step(s1, !s1, 1, 'Add knowledge')}<i></i>${step(s2 && !bot.needs_rebuild, s1 && (!s2 || bot.needs_rebuild), 2, bot.needs_rebuild ? 'Rebuild' : 'Build chatbot')}<i></i>${step(s3, s2 && !s3, 3, 'Publish & share')}</div>`;
}

function renderHeadActions() {
  const bot = state.bot;
  const box = $('#headActions');
  if (!box) return;
  const canBuild = bot.stats.ready_sources > 0 && !bot.stats.processing_sources;
  let html = '';
  if (bot.status !== 'built' || bot.needs_rebuild) {
    html += `<button class="btn primary" id="hBuild" ${canBuild ? '' : 'disabled'}>${ICONS.sparkle} ${bot.status === 'built' ? 'Rebuild chatbot' : 'Build my chatbot'}</button>`;
  } else if (!bot.published) {
    html += `<button class="btn success" id="hPublish">${ICONS.rocket} Publish</button>`;
  } else {
    html += `<a class="btn" href="${esc(bot.public_url)}" target="_blank" rel="noopener">${ICONS.external} Open public chat</a>
      <button class="btn primary" id="hCopy">${ICONS.copy} Copy link</button>`;
  }
  box.innerHTML = html;
  $('#hBuild')?.addEventListener('click', buildBot);
  $('#hPublish')?.addEventListener('click', () => setPublished(true));
  $('#hCopy')?.addEventListener('click', () => copyText(bot.public_url));
}

async function refreshBot({ rerender = true } = {}) {
  await loadBot(state.bot.id);
  if (rerender) route();
}

// ---------------------------------------------------------------- knowledge tab
function sourceIcon(s) {
  if (s.type === 'url') return ICONS.link;
  if (s.type === 'text') return ICONS.text;
  if (/^image\//.test(s.mime) || /\.(png|jpe?g|webp|gif)$/i.test(s.name)) return ICONS.image;
  return ICONS.file;
}

function tabKnowledge() {
  const bot = state.bot;
  const exts = state.status.supported_extensions;
  const totalChars = bot.stats.chars;
  $('#tab').innerHTML = `
    <div class="kb-layout">
      <div class="stack">
        <label class="dropzone" id="drop">
          <input type="file" id="fileInput" multiple accept="${exts.join(',')}" hidden>
          <div class="dz-icon">${ICONS.upload}</div>
          <div><strong>Drop files here</strong> or <span class="link">browse</span></div>
          <div class="muted small">PDF, Word, Excel, CSV, PowerPoint, images (posters, price lists, screenshots), text, Markdown, HTML · up to ${state.status.max_upload_mb} MB each</div>
        </label>
        <div class="kb-actions">
          <button class="btn" id="addText">${ICONS.text} Paste text / FAQ</button>
          <button class="btn" id="addUrl">${ICONS.link} Import a web page</button>
        </div>

        <div class="card">
          <div class="list-head"><h3 style="margin:0">Knowledge sources</h3><span class="muted small">${fmtNum(bot.stats.ready_sources)} ready · ~${fmtNum(Math.round(totalChars / 5.5))} words</span></div>
          <div id="sourceList">${state.sources.length ? state.sources.map(sourceRow).join('') : '<div class="empty-list muted">No knowledge yet. Upload documents about your organization — services, pricing, courses, timings, policies, contact details, FAQs.</div>'}</div>
        </div>
      </div>
      <aside class="stack">
        ${buildPanel()}
        <div class="card pad tips">
          <h3>Tips for a great chatbot</h3>
          <ul>
            <li>Include prices, durations, timings, locations and contact details.</li>
            <li>Add an FAQ with the questions customers ask most.</li>
            <li>Images are read by AI — open a source to check and correct the text.</li>
            <li>Add policies (refunds, admissions, delivery) so answers are precise.</li>
          </ul>
        </div>
      </aside>
    </div>`;

  const input = $('#fileInput');
  const drop = $('#drop');
  input.addEventListener('change', () => { uploadFiles([...input.files]); input.value = ''; });
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => uploadFiles([...e.dataTransfer.files]));
  $('#addText').addEventListener('click', addTextDialog);
  $('#addUrl').addEventListener('click', addUrlDialog);
  $('#buildBtn')?.addEventListener('click', buildBot);
  $('#gotoPublish')?.addEventListener('click', () => navigate(`/app/bots/${bot.id}/share`));
  bindSourceRows();
  if (state.sources.some((s) => s.status === 'processing')) startPolling();
}

function sourceRow(s) {
  let status;
  if (s.status === 'processing') status = `<span class="badge warn"><span class="spinner" style="width:11px;height:11px"></span> Reading…</span>`;
  else if (s.status === 'error') status = `<span class="badge error">Failed</span>`;
  else status = `<span class="badge live" style="padding-left:9px">Ready</span>`;
  const meta = s.status === 'error'
    ? `<span class="err">${esc(s.error)}</span>`
    : `${s.type === 'file' ? fmtSize(s.size) + ' · ' : ''}${s.char_count ? fmtNum(s.char_count) + ' characters' : 'Processing'}${s.note ? ' · ' + esc(s.type === 'url' ? s.note : s.note) : ''}`;
  return `<div class="source-row" data-id="${s.id}">
    <span class="src-icon">${sourceIcon(s)}</span>
    <div class="src-main"><div class="ellipsis src-name">${esc(s.name)}</div><div class="small muted ellipsis">${meta}</div></div>
    ${status}
    <div class="row" style="gap:2px">
      ${s.status === 'ready' ? `<button class="btn icon ghost" data-act="view" title="View & edit text">${ICONS.edit}</button>` : ''}
      <button class="btn icon ghost danger" data-act="del" title="Delete">${ICONS.trash}</button>
    </div>
  </div>`;
}

function bindSourceRows() {
  $$('.source-row').forEach((row) => {
    const id = row.dataset.id;
    row.querySelector('[data-act=del]')?.addEventListener('click', async () => {
      const s = state.sources.find((x) => x.id === id);
      if (!(await confirmDialog('Delete source?', `"${s?.name}" will be removed from the chatbot's knowledge.`))) return;
      try { await api(`/api/bots/${state.bot.id}/sources/${id}`, { method: 'DELETE' }); await refreshBot(); toast('Source deleted'); }
      catch (err) { toast(err.message, 'error'); }
    });
    row.querySelector('[data-act=view]')?.addEventListener('click', () => viewSource(id));
  });
}

function buildPanel() {
  const bot = state.bot;
  const processing = bot.stats.processing_sources;
  const ready = bot.stats.ready_sources;
  if (bot.status === 'built' && !bot.needs_rebuild) {
    return `<div class="card pad build-card done">
      <div class="build-icon">${ICONS.check}</div>
      <h3>Your chatbot is built</h3>
      <p class="muted small">It answers from ${fmtNum(ready)} source${ready === 1 ? '' : 's'}. ${bot.published ? 'It is live at your public link.' : 'Test it, then publish it to get your public link.'}</p>
      <div class="stack">
        ${bot.published ? `<button class="btn primary" style="width:100%" id="gotoPublish">${ICONS.link} Share link</button>` : `<button class="btn success" style="width:100%" id="gotoPublish">${ICONS.rocket} Publish & get link</button>`}
        <button class="btn ghost sm" style="width:100%" id="buildBtn">${ICONS.sparkle} Rebuild & refresh suggestions</button>
      </div>
    </div>`;
  }
  return `<div class="card pad build-card">
    <div class="build-icon">${ICONS.sparkle}</div>
    <h3>${bot.needs_rebuild ? 'Knowledge changed' : 'Build your own chatbot'}</h3>
    <p class="muted small">${bot.needs_rebuild ? 'Rebuild to refresh the welcome message and suggested questions. Answers already use the latest knowledge.' : 'AskBase reads all your sources, learns about your organization, and sets up a professional assistant with a welcome message and suggested questions.'}</p>
    <button class="btn primary lg" style="width:100%" id="buildBtn" ${ready && !processing ? '' : 'disabled'}>${ICONS.sparkle} ${bot.needs_rebuild ? 'Rebuild chatbot' : 'Build my chatbot'}</button>
    ${!ready ? '<p class="faint small" style="margin:10px 0 0;text-align:center">Add at least one source first.</p>' : processing ? '<p class="faint small" style="margin:10px 0 0;text-align:center">Waiting for files to finish processing…</p>' : ''}
  </div>`;
}

function startPolling() {
  clearInterval(state.pollTimer);
  state.pollTimer = setInterval(async () => {
    try {
      await loadBot(state.bot.id);
      if (!location.pathname.includes('/knowledge') && !/\/bots\/[\w-]+$/.test(location.pathname)) return;
      $('#sourceList').innerHTML = state.sources.map(sourceRow).join('');
      bindSourceRows();
      const aside = $('.kb-layout aside');
      if (aside) { aside.firstElementChild.outerHTML = buildPanel(); $('#buildBtn')?.addEventListener('click', buildBot); $('#gotoPublish')?.addEventListener('click', () => navigate(`/app/bots/${state.bot.id}/share`)); }
      renderHeadActions();
      if (!state.sources.some((s) => s.status === 'processing')) {
        clearInterval(state.pollTimer);
        const failed = state.sources.filter((s) => s.status === 'error').length;
        toast(failed ? 'Processing finished with some errors' : 'All files are ready', failed ? 'error' : 'success');
        route();
      }
    } catch { /* keep polling */ }
  }, 2000);
}

async function uploadFiles(files) {
  if (!files.length) return;
  const max = state.status.max_upload_mb * 1048576;
  const tooBig = files.filter((f) => f.size > max);
  if (tooBig.length) toast(`${tooBig.map((f) => f.name).join(', ')} ${tooBig.length > 1 ? 'are' : 'is'} larger than ${state.status.max_upload_mb} MB`, 'error');
  files = files.filter((f) => f.size <= max);
  if (!files.length) return;
  const form = new FormData();
  files.forEach((f) => form.append('files', f, f.name));
  const drop = $('#drop');
  drop.classList.add('busy');
  drop.querySelector('div:nth-child(3)').innerHTML = `<span class="spinner"></span> Uploading ${files.length} file${files.length > 1 ? 's' : ''}…`;
  try {
    await api(`/api/bots/${state.bot.id}/sources/files`, { method: 'POST', form });
    await refreshBot();
  } catch (err) {
    toast(err.message, 'error');
    route();
  }
}

function addTextDialog() {
  const m = modal(`<h2>Paste text</h2><p class="muted">Paste FAQs, policies, descriptions, price lists — anything your customers ask about.</p>
    <form id="tf" class="stack">
      <label class="field"><span>Title</span><input type="text" name="title" placeholder="e.g. Frequently asked questions" maxlength="120"></label>
      <label class="field"><span>Content</span><textarea name="text" rows="12" required placeholder="Q: What are your timings?&#10;A: We are open Monday to Saturday, 9 AM to 7 PM."></textarea></label>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">Add to knowledge</button></div>
    </form>`, { wide: true });
  $('#tf', m.el).addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api(`/api/bots/${state.bot.id}/sources/text`, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
      m.close(); toast('Text added', 'success'); await refreshBot();
    } catch (err) { toast(err.message, 'error'); }
  });
}

function addUrlDialog() {
  const m = modal(`<h2>Import a web page</h2><p class="muted">We'll read the page's text (about, services, pricing, FAQ pages work best). Add one page at a time.</p>
    <form id="uf" class="stack">
      <label class="field"><span>Page URL</span><input type="url" name="url" placeholder="https://www.example.com/about" required></label>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">Import</button></div>
    </form>`);
  $('#uf', m.el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('button[type=submit]', e.target);
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Reading page…';
    try {
      await api(`/api/bots/${state.bot.id}/sources/url`, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
      m.close(); toast('Page imported', 'success'); await refreshBot();
    } catch (err) { toast(err.message, 'error'); btn.disabled = false; btn.textContent = 'Import'; }
  });
}

async function viewSource(id) {
  const { source } = await api(`/api/bots/${state.bot.id}/sources/${id}`);
  const m = modal(`<h2 class="ellipsis">${esc(source.name)}</h2>
    <p class="muted small">This is the text your chatbot learns from${source.note ? ` (${esc(source.note)})` : ''}. Correct anything that was read wrongly, or add details.</p>
    <form id="sf" class="stack">
      <label class="field"><span>Title</span><input type="text" name="name" value="${esc(source.name)}"></label>
      <label class="field"><span>Content <span class="faint" id="cc"></span></span><textarea name="content" rows="18" class="mono-area">${esc(source.content)}</textarea></label>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn" data-close>Close</button><button class="btn primary" type="submit">Save changes</button></div>
    </form>`, { wide: true });
  const ta = $('textarea', m.el);
  const cc = () => { $('#cc', m.el).textContent = `· ${fmtNum(ta.value.length)} characters`; };
  ta.addEventListener('input', cc); cc();
  $('#sf', m.el).addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api(`/api/bots/${state.bot.id}/sources/${id}`, { method: 'PATCH', body: Object.fromEntries(new FormData(e.target)) });
      m.close(); toast('Saved', 'success'); await refreshBot();
    } catch (err) { toast(err.message, 'error'); }
  });
}

async function buildBot() {
  const bot = state.bot;
  const steps = ['Reading your knowledge sources', 'Understanding your organization', 'Writing a welcome message', 'Preparing suggested questions', 'Final checks'];
  const m = modal(`<div class="build-progress">
      <div class="orb">${ICONS.sparkle}</div>
      <h2>Building ${esc(bot.name)}</h2>
      <p class="muted">This usually takes 15–60 seconds.</p>
      <ol class="bsteps">${steps.map((s, i) => `<li data-i="${i}"><span class="dot"></span>${s}</li>`).join('')}</ol>
    </div>`);
  m.el.addEventListener('mousedown', (e) => e.stopPropagation(), true);
  let i = 0;
  const lis = $$('.bsteps li', m.el);
  const tick = () => { lis.forEach((li, j) => { li.className = j < i ? 'done' : j === i ? 'active' : ''; }); };
  tick();
  const timer = setInterval(() => { if (i < steps.length - 1) { i++; tick(); } }, 6000);
  try {
    await api(`/api/bots/${bot.id}/build`, { method: 'POST', body: {} });
    clearInterval(timer);
    i = steps.length; tick();
    await loadBot(bot.id);
    const b = state.bot;
    $('.build-progress', m.el).innerHTML = `
      <div class="orb success">${ICONS.check}</div>
      <h2>Your chatbot is ready!</h2>
      <p class="muted">${esc(b.company_name ? `${b.name} now knows about ${b.company_name}.` : `${b.name} is ready.`)} Try it out, then publish it to get your public link.</p>
      ${b.topics.length ? `<div class="chips">${b.topics.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
      <div class="row" style="justify-content:center;margin-top:18px;flex-wrap:wrap">
        <button class="btn" id="bTest">Test chat</button>
        <button class="btn success" id="bPub">${ICONS.rocket} Publish now</button>
      </div>`;
    $('#bTest', m.el).addEventListener('click', () => { m.close(); navigate(`/app/bots/${b.id}/test`); });
    $('#bPub', m.el).addEventListener('click', async () => { m.close(); await setPublished(true); });
  } catch (err) {
    clearInterval(timer);
    m.close();
    toast(err.message, 'error');
  }
}

async function setPublished(published) {
  try {
    await api(`/api/bots/${state.bot.id}/publish`, { method: 'POST', body: { published } });
    await loadBot(state.bot.id);
    toast(published ? 'Your chatbot is live! 🎉' : 'Chatbot unpublished', 'success');
    navigate(`/app/bots/${state.bot.id}/share`);
  } catch (err) { toast(err.message, 'error'); }
}

// ---------------------------------------------------------------- customize tab
function tabCustomize() {
  const b = state.bot;
  const personas = { professional: 'Professional & warm', friendly: 'Friendly & casual', formal: 'Formal', concise: 'Short & direct', enthusiastic: 'Enthusiastic' };
  $('#tab').innerHTML = `
  <form id="cf" class="cust-layout">
    <div class="stack">
      <div class="card pad stack">
        <h3>Identity</h3>
        <div class="grid2">
          <label class="field"><span>Assistant name</span><input type="text" name="name" value="${esc(b.name)}" maxlength="60" required></label>
          <label class="field"><span>Organization name</span><input type="text" name="company_name" value="${esc(b.company_name)}" maxlength="100"></label>
        </div>
        <label class="field"><span>Tagline</span><input type="text" name="tagline" value="${esc(b.tagline)}" maxlength="160" placeholder="Shown under the assistant name"></label>
        <div class="grid2">
          <label class="field"><span>Avatar</span><input type="text" name="avatar" value="${esc(b.avatar)}" maxlength="4" placeholder="${esc(initials(b.name))} (initials or an emoji)"></label>
          <label class="field"><span>Brand color</span><div class="row"><input type="color" name="brand_color" value="${esc(b.brand_color)}"><div class="swatches">${['#4f46e5', '#0ea5e9', '#0f9d63', '#e11d48', '#ea580c', '#7c3aed', '#111827'].map((c) => `<button type="button" class="sw" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div></div></label>
        </div>
      </div>
      <div class="card pad stack">
        <h3>Conversation</h3>
        <label class="field"><span>Personality</span><select name="persona">${state.status.personas.map((p) => `<option value="${p}" ${p === b.persona ? 'selected' : ''}>${personas[p] || p}</option>`).join('')}</select></label>
        <label class="field"><span>Welcome message</span><textarea name="welcome_message" rows="3" maxlength="600">${esc(b.welcome_message)}</textarea></label>
        <label class="field"><span>Suggested questions</span><textarea name="starter_questions" rows="5" placeholder="One question per line">${esc(b.starter_questions.join('\n'))}</textarea><small>Shown as tappable buttons when a chat starts. One per line, up to 8.</small></label>
      </div>
      <div class="card pad stack">
        <h3>Behavior</h3>
        <label class="field"><span>Contact details for handoff</span><textarea name="contact_info" rows="3" maxlength="1000" placeholder="Phone, WhatsApp, email, address, website">${esc(b.contact_info)}</textarea><small>Shared when the assistant can't answer or the visitor wants to talk to someone.</small></label>
        <label class="field"><span>Extra instructions</span><textarea name="custom_instructions" rows="5" maxlength="4000" placeholder="e.g. Always mention our free demo class. Encourage visitors to visit our campus. Don't discuss competitor institutes.">${esc(b.custom_instructions)}</textarea><small>Guidance on tone, what to emphasize, or what to avoid. Facts belong in Knowledge.</small></label>
        <label class="switch"><input type="checkbox" name="leads_enabled" ${b.leads_enabled ? 'checked' : ''}> "Request a callback" button (collect leads)</label>
      </div>
      <div class="save-bar"><button class="btn primary lg" type="submit">Save changes</button></div>
    </div>
    <aside>
      <div class="preview-sticky">
        <div class="faint small" style="margin-bottom:8px;font-weight:600">PREVIEW</div>
        <div class="card chat-preview" id="cprev"></div>
        ${b.summary ? `<div class="card pad" style="margin-top:14px"><h3>What your assistant learned</h3><p class="small muted" style="margin:0">${esc(b.summary)}</p></div>` : ''}
      </div>
    </aside>
  </form>`;
  const form = $('#cf');
  const renderPreview = () => {
    const fd = new FormData(form);
    const color = fd.get('brand_color');
    const qs = String(fd.get('starter_questions')).split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 4);
    $('#cprev').innerHTML = `
      <div class="cp-head" style="background:${esc(color)}"><span class="bot-avatar" style="background:rgba(255,255,255,.22)">${esc(fd.get('avatar') || initials(fd.get('name')))}</span><div><strong>${esc(fd.get('name'))}</strong><div class="small" style="opacity:.85">${esc(fd.get('tagline') || fd.get('company_name') || 'Online')}</div></div></div>
      <div class="cp-body"><div class="cp-bubble">${esc(fd.get('welcome_message') || 'Hi! How can I help you today?')}</div>
      <div class="cp-chips">${qs.map((q) => `<span style="border-color:${esc(color)};color:${esc(color)}">${esc(q)}</span>`).join('')}</div></div>`;
  };
  form.addEventListener('input', renderPreview);
  $$('.sw', form).forEach((s) => s.addEventListener('click', () => { form.brand_color.value = s.dataset.c; renderPreview(); }));
  renderPreview();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const body = Object.fromEntries(fd);
    body.leads_enabled = form.leads_enabled.checked;
    body.starter_questions = String(body.starter_questions).split('\n').map((s) => s.trim()).filter(Boolean);
    try {
      await api(`/api/bots/${b.id}`, { method: 'PATCH', body });
      await loadBot(b.id);
      toast('Saved', 'success');
      route();
    } catch (err) { toast(err.message, 'error'); }
  });
}

// ---------------------------------------------------------------- test tab
function tabTest() {
  const b = state.bot;
  if (!b.stats.ready_sources) {
    $('#tab').innerHTML = `<div class="card pad empty-list">Add knowledge first, then come back to test your chatbot.</div>`;
    return;
  }
  $('#tab').innerHTML = `
    <div class="test-layout">
      <div class="card test-frame"><iframe src="/c/${esc(b.slug)}?preview=${esc(b.id)}" title="Chat preview"></iframe></div>
      <aside class="stack">
        <div class="card pad">
          <h3>Test like a customer</h3>
          <p class="muted small">This private preview works before publishing. Try:</p>
          <ul class="small muted tight">
            <li>Specific facts: prices, durations, timings</li>
            <li>Comparisons: "Which is cheaper, X or Y?"</li>
            <li>Advice: "I'm a fresher, what should I learn?"</li>
            <li>Feelings: "I'm worried I'm too old to switch careers"</li>
            <li>Other languages or Hinglish</li>
            <li>Something not in your knowledge — it should say so honestly</li>
          </ul>
        </div>
        ${b.status !== 'built' ? `<div class="alert warn small" style="margin:0">Build your chatbot to generate a welcome message and suggested questions.</div>` : !b.published ? `<button class="btn success" id="tPub" style="width:100%">${ICONS.rocket} Looks good — publish</button>` : ''}
        <p class="faint small">Preview chats appear in Conversations, marked "Preview".</p>
      </aside>
    </div>`;
  $('#tPub')?.addEventListener('click', () => setPublished(true));
}

// ---------------------------------------------------------------- share tab
function tabShare() {
  const b = state.bot;
  if (b.status !== 'built') {
    $('#tab').innerHTML = `<div class="card pad empty-hero small-hero"><div class="build-icon">${ICONS.rocket}</div><h2>Build before you publish</h2><p class="muted">Add your knowledge and click <strong>Build my chatbot</strong>. Then you can publish it and get your public link.</p>
      <a class="btn primary" href="/app/bots/${b.id}/knowledge" data-nav>Go to Knowledge</a></div>`;
    return;
  }
  if (!b.published) {
    $('#tab').innerHTML = `<div class="card pad empty-hero small-hero"><div class="build-icon">${ICONS.rocket}</div><h2>Publish your chatbot</h2>
      <p class="muted">Publishing creates a public link anyone can open — no login needed. You can unpublish any time.</p>
      <div class="link-preview"><code>${esc(b.public_url)}</code></div>
      <button class="btn success lg" id="pub">${ICONS.rocket} Publish now</button></div>`;
    $('#pub').addEventListener('click', () => setPublished(true));
    return;
  }
  const embed = `<script src="${location.origin}/widget.js" data-bot="${b.slug}" async></script>`;
  const waText = encodeURIComponent(`Have a question? Chat with ${b.company_name || b.name}'s assistant: ${b.public_url}`);
  $('#tab').innerHTML = `
    <div class="share-layout">
      <div class="stack">
        <div class="card pad live-card">
          <div class="row"><span class="badge live">Live</span><span class="muted small">Anyone with the link can chat</span></div>
          <h2 style="margin-top:12px">Your public chatbot link</h2>
          <div class="copy-field"><input type="text" readonly value="${esc(b.public_url)}" id="pubUrl"><button class="btn primary" id="cp">${ICONS.copy} Copy</button></div>
          <div class="row wrap" style="margin-top:12px">
            <a class="btn" href="${esc(b.public_url)}" target="_blank" rel="noopener">${ICONS.external} Open</a>
            <a class="btn" href="https://wa.me/?text=${waText}" target="_blank" rel="noopener">Share on WhatsApp</a>
            <a class="btn" href="mailto:?subject=${encodeURIComponent(`Chat with ${b.name}`)}&body=${waText}">Share by email</a>
          </div>
        </div>
        <div class="card pad">
          <h3>Add to your website</h3>
          <p class="muted small">Paste this before <code>&lt;/body&gt;</code> to show a chat bubble on every page.</p>
          <pre class="code" id="embedCode">${esc(embed)}</pre>
          <button class="btn sm" id="cpEmbed">${ICONS.copy} Copy code</button>
        </div>
        <div class="card pad row wrap" style="justify-content:space-between">
          <div><h3 style="margin:0">Unpublish</h3><p class="muted small" style="margin:0">The link stops working until you publish again.</p></div>
          <button class="btn danger" id="unpub">Unpublish</button>
        </div>
      </div>
      <aside class="card pad qr-card">
        <h3>QR code</h3>
        <p class="muted small">Print it on posters, brochures or your front desk.</p>
        <img src="/api/bots/${b.id}/qr.svg" alt="QR code for the chatbot link" width="220" height="220">
        <a class="btn sm" href="/api/bots/${b.id}/qr.svg" download="${esc(b.slug)}-qr.svg">${ICONS.download} Download</a>
      </aside>
    </div>`;
  $('#cp').addEventListener('click', () => copyText(b.public_url));
  $('#cpEmbed').addEventListener('click', () => copyText(embed));
  $('#unpub').addEventListener('click', async () => {
    if (await confirmDialog('Unpublish chatbot?', 'Visitors will no longer be able to open your public link.', 'Unpublish')) setPublished(false);
  });
}

// ---------------------------------------------------------------- conversations tab
async function tabConversations() {
  const b = state.bot;
  $('#tab').innerHTML = '<div class="loading"><span class="spinner"></span></div>';
  const { conversations } = await api(`/api/bots/${b.id}/conversations`);
  const s = b.stats;
  const rated = s.thumbs_up + s.thumbs_down;
  $('#tab').innerHTML = `
    <div class="stat-row">
      <div class="card stat"><span>Public conversations</span><strong>${fmtNum(s.conversations)}</strong></div>
      <div class="card stat"><span>Questions asked</span><strong>${fmtNum(s.questions)}</strong></div>
      <div class="card stat"><span>Leads</span><strong>${fmtNum(s.leads)}</strong></div>
      <div class="card stat"><span>Helpful answers</span><strong>${rated ? Math.round((s.thumbs_up / rated) * 100) + '%' : '—'}</strong></div>
    </div>
    ${conversations.length ? `<div class="conv-layout">
      <div class="card conv-list">${conversations.map((c) => `<button class="conv-item" data-id="${c.id}">
        <div class="row"><span class="ellipsis" style="font-weight:600;flex:1">${esc(c.first_message || '(no message)')}</span>${c.channel === 'preview' ? '<span class="badge">Preview</span>' : ''}</div>
        <div class="faint small">${c.message_count} messages · ${timeAgo(c.updated_at)}</div></button>`).join('')}</div>
      <div class="card conv-view" id="convView"><div class="empty-list muted">Select a conversation to read it.</div></div>
    </div>` : '<div class="card pad empty-list muted">No conversations yet. Share your link to start getting questions.</div>'}`;
  $$('.conv-item').forEach((el) => el.addEventListener('click', async () => {
    $$('.conv-item').forEach((x) => x.classList.toggle('active', x === el));
    const { messages } = await api(`/api/bots/${b.id}/conversations/${el.dataset.id}`);
    $('#convView').innerHTML = `<div class="transcript">${messages.map((m) => `<div class="tmsg ${m.role}">
      <div class="tbubble">${m.role === 'assistant' ? renderMd(m.content) : esc(m.content).replace(/\n/g, '<br>')}</div>
      <div class="faint small">${m.role === 'assistant' ? esc(b.name) : 'Visitor'} · ${new Date(m.created_at).toLocaleString()}${m.feedback === 1 ? ' · 👍' : m.feedback === -1 ? ' · 👎' : ''}</div></div>`).join('')}</div>`;
    if (window.innerWidth < 860) $('#convView').scrollIntoView({ behavior: 'smooth' });
  }));
}

function renderMd(text) {
  if (window.marked && window.DOMPurify) return DOMPurify.sanitize(marked.parse(text, { breaks: true }));
  return esc(text).replace(/\n/g, '<br>');
}

// ---------------------------------------------------------------- leads tab
async function tabLeads() {
  const b = state.bot;
  $('#tab').innerHTML = '<div class="loading"><span class="spinner"></span></div>';
  const { leads } = await api(`/api/bots/${b.id}/leads`);
  $('#tab').innerHTML = `
    <div class="page-head" style="margin-bottom:14px"><div><h2 style="margin:0">Callback requests</h2><p class="muted small" style="margin:0">${b.leads_enabled ? 'Visitors can tap “Request a callback” in the chat.' : 'The callback button is turned off — enable it in Customize.'}</p></div>
      ${leads.length ? `<a class="btn" href="/api/bots/${b.id}/leads.csv">${ICONS.download} Export CSV</a>` : ''}</div>
    ${leads.length ? `<div class="card table-wrap"><table class="table"><thead><tr><th>Name</th><th>Contact</th><th>Message</th><th>Date</th><th></th></tr></thead><tbody>
      ${leads.map((l) => `<tr data-id="${l.id}"><td><strong>${esc(l.name)}</strong></td><td>${esc(l.contact)}</td><td class="muted">${esc(l.message) || '—'}</td><td class="faint small nowrap">${new Date(l.created_at).toLocaleString()}</td>
      <td><button class="btn icon ghost danger" title="Delete">${ICONS.trash}</button></td></tr>`).join('')}
    </tbody></table></div>` : '<div class="card pad empty-list muted">No callback requests yet.</div>'}`;
  $$('tr[data-id] button').forEach((btn) => btn.addEventListener('click', async () => {
    const id = btn.closest('tr').dataset.id;
    if (!(await confirmDialog('Delete lead?', 'This callback request will be permanently removed.'))) return;
    await api(`/api/bots/${b.id}/leads/${id}`, { method: 'DELETE' });
    await loadBot(b.id); route();
  }));
}

route().catch((err) => { view.innerHTML = `<div class="alert warn">${esc(err.message)}</div>`; });
