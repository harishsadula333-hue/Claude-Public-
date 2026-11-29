// Public chat interface for a published AskBase chatbot.
(function () {
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const slug = decodeURIComponent(location.pathname.split('/').filter(Boolean)[1] || '');
  const previewId = params.get('preview');
  const isEmbed = params.get('embed') === '1';
  const els = {
    messages: $('#messages'), input: $('#input'), send: $('#send'), form: $('#composer'),
    quick: $('#quickActions'), name: $('#hName'), sub: $('#hSub'), avatar: $('#hAvatar'),
  };

  const ICON = {
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v11H3V10ZM7 10l4-8a3 3 0 0 1 3 3v4h5.5a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18.1 21H7"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 14V3h4v11ZM17 14l-4 8a3 3 0 0 1-3-3v-4H4.5a2 2 0 0 1-2-2.3l1.4-8A2 2 0 0 1 5.9 3H17"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/></svg>',
  };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };
  const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

  let visitorId = store.get('askbase:visitor');
  if (!visitorId) { visitorId = rid(); store.set('askbase:visitor', visitorId); }
  const convKey = `askbase:conv:${previewId ? 'preview:' + previewId : slug}`;

  let bot = null;
  let convo = store.get(convKey) || { conversation_id: null, messages: [] };
  let busy = false;

  if (window.DOMPurify) {
    DOMPurify.addHook('afterSanitizeAttributes', (node) => {
      if (node.tagName === 'A') { node.setAttribute('target', '_blank'); node.setAttribute('rel', 'noopener noreferrer'); }
    });
  }
  function md(text) {
    if (window.marked && window.DOMPurify) return DOMPurify.sanitize(marked.parse(text, { breaks: true, gfm: true }));
    return esc(text).replace(/\n/g, '<br>');
  }

  function initials(name) {
    return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
  }
  function inkFor(hex) {
    const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || '');
    if (!m) return '#fff';
    const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? '#111827' : '#ffffff';
  }

  // ------------------------------------------------------------ setup
  async function init() {
    if (isEmbed) {
      document.body.classList.add('embed');
      $('#closeEmbed').classList.remove('hidden');
      $('#closeEmbed').addEventListener('click', () => parent.postMessage({ type: 'askbase:close' }, '*'));
    }
    try {
      if (previewId) {
        const res = await fetch(`/api/bots/${encodeURIComponent(previewId)}`);
        if (!res.ok) throw new Error();
        const { bot: b } = await res.json();
        bot = { ...b, leads_enabled: b.leads_enabled };
        $('#previewBanner').classList.remove('hidden');
      } else {
        const res = await fetch(`/api/public/bots/${encodeURIComponent(slug)}`);
        if (!res.ok) throw new Error();
        bot = (await res.json()).bot;
      }
    } catch {
      $('#app').classList.add('hidden');
      $('#unavailable').classList.remove('hidden');
      document.title = 'Chatbot unavailable';
      return;
    }
    applyBranding();
    renderAll();
    if (!('ontouchstart' in window)) els.input.focus({ preventScroll: true });
  }

  function applyBranding() {
    const color = bot.brand_color || '#4f46e5';
    document.documentElement.style.setProperty('--brand', color);
    document.documentElement.style.setProperty('--brand-ink', inkFor(color));
    els.name.textContent = bot.name;
    els.sub.textContent = bot.tagline || bot.company_name || 'Online';
    els.avatar.textContent = bot.avatar || initials(bot.name);
    document.title = `${bot.name}${bot.company_name ? ' · ' + bot.company_name : ''}`;
    let meta = document.querySelector('meta[name=theme-color]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.append(meta); }
    meta.content = color;
    els.quick.innerHTML = bot.leads_enabled
      ? `<button type="button" class="qa-btn" id="leadBtn">${ICON.phone} Request a callback</button>`
      : '';
    $('#leadBtn')?.addEventListener('click', openLeadForm);
  }

  // ------------------------------------------------------------ rendering
  function welcomeText() {
    return bot.welcome_message || `Hi! I'm ${bot.name}. How can I help you today?`;
  }

  function renderAll() {
    els.messages.innerHTML = '';
    addBotBubble({ content: welcomeText(), welcome: true });
    for (const m of convo.messages) {
      if (m.role === 'user') addUserBubble(m.content);
      else addBotBubble(m);
    }
    if (!convo.messages.length && bot.starter_questions?.length) renderStarters();
    scrollDown(true);
  }

  function renderStarters() {
    const wrap = document.createElement('div');
    wrap.className = 'starters';
    wrap.id = 'starters';
    for (const q of bot.starter_questions) {
      const b = document.createElement('button');
      b.className = 'starter';
      b.type = 'button';
      b.textContent = q;
      b.addEventListener('click', () => send(q));
      wrap.append(b);
    }
    els.messages.append(wrap);
  }

  function addUserBubble(text) {
    const row = document.createElement('div');
    row.className = 'msg user';
    row.innerHTML = `<div class="bubble"></div>`;
    row.querySelector('.bubble').textContent = text;
    els.messages.append(row);
    return row;
  }

  function addBotBubble(m) {
    const row = document.createElement('div');
    row.className = `msg bot${m.error ? ' error' : ''}`;
    row.innerHTML = `<span class="mini-avatar">${esc(bot.avatar || initials(bot.name))}</span><div class="bot-col"><div class="bubble"></div></div>`;
    const bubble = row.querySelector('.bubble');
    if (m.typing) bubble.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
    else bubble.innerHTML = md(m.content);
    if (!m.welcome && !m.typing && !m.error && m.content) addTools(row, m);
    els.messages.append(row);
    return row;
  }

  function addTools(row, m) {
    const col = row.querySelector('.bot-col');
    col.querySelector('.msg-tools')?.remove();
    const tools = document.createElement('div');
    tools.className = `msg-tools${m.feedback ? ' voted' : ''}`;
    tools.innerHTML = `
      <button class="tool" data-a="copy" title="Copy">${ICON.copy}</button>
      ${m.id ? `<button class="tool ${m.feedback === 1 ? 'active' : ''}" data-a="up" title="Helpful">${ICON.up}</button>
      <button class="tool ${m.feedback === -1 ? 'active' : ''}" data-a="down" title="Not helpful">${ICON.down}</button>` : ''}`;
    tools.addEventListener('click', async (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const a = btn.dataset.a;
      if (a === 'copy') {
        try { await navigator.clipboard.writeText(m.content); btn.innerHTML = ICON.check; setTimeout(() => { btn.innerHTML = ICON.copy; }, 1500); } catch { /* ignore */ }
        return;
      }
      const value = a === 'up' ? 1 : -1;
      m.feedback = m.feedback === value ? 0 : value;
      tools.querySelector('[data-a=up]').classList.toggle('active', m.feedback === 1);
      tools.querySelector('[data-a=down]').classList.toggle('active', m.feedback === -1);
      tools.classList.toggle('voted', Boolean(m.feedback));
      save();
      if (!previewId) {
        fetch(`/api/public/bots/${encodeURIComponent(slug)}/feedback`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message_id: m.id, value: m.feedback, visitor_id: visitorId }),
        }).catch(() => {});
      }
    });
    col.append(tools);
  }

  function scrollDown(force) {
    const el = els.messages;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
    if (force || nearBottom) el.scrollTop = el.scrollHeight;
  }

  function save() {
    convo.messages = convo.messages.slice(-60);
    store.set(convKey, convo);
  }

  // ------------------------------------------------------------ sending
  async function send(text) {
    text = String(text || '').trim();
    if (!text || busy) return;
    busy = true;
    updateSend();
    document.getElementById('starters')?.remove();
    els.input.value = '';
    autosize();
    addUserBubble(text);
    convo.messages.push({ role: 'user', content: text });
    save();
    const row = addBotBubble({ typing: true });
    const bubble = row.querySelector('.bubble');
    scrollDown(true);

    const m = { role: 'assistant', content: '', id: null, feedback: 0 };
    let raf = 0;
    const paint = () => { raf = 0; bubble.innerHTML = md(m.content); scrollDown(); };
    let errorMsg = null;

    try {
      const url = previewId ? `/api/bots/${encodeURIComponent(previewId)}/chat` : `/api/public/bots/${encodeURIComponent(slug)}/chat`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, conversation_id: convo.conversation_id, visitor_id: visitorId }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Something went wrong. Please try again.');
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buf.indexOf('\n\n')) !== -1) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const ev = /^event: (.+)$/m.exec(chunk)?.[1];
          const dataLine = /^data: (.*)$/m.exec(chunk)?.[1];
          if (!ev || !dataLine) continue;
          const data = JSON.parse(dataLine);
          if (ev === 'meta') { convo.conversation_id = data.conversation_id; m.id = data.message_id; }
          else if (ev === 'delta') { m.content += data.text; if (!raf) raf = requestAnimationFrame(paint); }
          else if (ev === 'replace') { m.content = data.text; if (!raf) raf = requestAnimationFrame(paint); }
          else if (ev === 'error') { errorMsg = data.message; }
        }
      }
    } catch (err) {
      errorMsg = err.message || 'Connection problem. Please try again.';
    }
    if (raf) cancelAnimationFrame(raf);

    if (m.content.trim()) {
      bubble.innerHTML = md(m.content);
      convo.messages.push(m);
      addTools(row, m);
      if (errorMsg) showError('The reply was interrupted. You can ask again.');
    } else {
      row.remove();
      showError(errorMsg || 'No reply was received. Please try again.');
    }
    save();
    busy = false;
    updateSend();
    scrollDown();
    if (!('ontouchstart' in window)) els.input.focus({ preventScroll: true });
  }

  function showError(text) {
    addBotBubble({ content: text, error: true });
    scrollDown(true);
  }

  function updateSend() {
    els.send.disabled = busy || !els.input.value.trim();
  }
  function autosize() {
    els.input.style.height = 'auto';
    els.input.style.height = Math.min(els.input.scrollHeight, 160) + 'px';
  }

  els.input.addEventListener('input', () => { autosize(); updateSend(); });
  els.input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !('ontouchstart' in window && window.innerWidth < 700)) {
      e.preventDefault();
      send(els.input.value);
    }
  });
  els.form.addEventListener('submit', (e) => { e.preventDefault(); send(els.input.value); });
  $('#newChat').addEventListener('click', () => {
    if (busy) return;
    convo = { conversation_id: null, messages: [] };
    store.del(convKey);
    renderAll();
  });

  // ------------------------------------------------------------ lead form
  function openLeadForm() {
    const bd = document.createElement('div');
    bd.className = 'sheet-backdrop';
    bd.innerHTML = `<form class="sheet" novalidate>
      <h2>Request a callback</h2>
      <p>Leave your details and the ${esc(bot.company_name || 'team')} team will contact you.</p>
      <label>Your name<input name="name" autocomplete="name" required maxlength="100"></label>
      <label>Phone or email<input name="contact" autocomplete="tel" required maxlength="150" inputmode="email"></label>
      <label>What would you like to discuss? <span style="font-weight:400;color:var(--faint)">(optional)</span><textarea name="message" rows="3" maxlength="1000"></textarea></label>
      <div class="err" style="color:#c03030;font-size:13px;min-height:18px;margin-bottom:6px"></div>
      <div class="actions"><button type="button" data-x>Cancel</button><button class="primary" type="submit">Send request</button></div>
    </form>`;
    const close = () => bd.remove();
    bd.addEventListener('mousedown', (e) => { if (e.target === bd) close(); });
    bd.querySelector('[data-x]').addEventListener('click', close);
    const form = bd.querySelector('form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const err = form.querySelector('.err');
      if (!data.name.trim()) { err.textContent = 'Please enter your name.'; return; }
      if (!/[\d@]/.test(data.contact) || data.contact.trim().length < 5) { err.textContent = 'Please enter a valid phone number or email.'; return; }
      const btn = form.querySelector('.primary');
      btn.disabled = true;
      try {
        if (previewId) await new Promise((r) => setTimeout(r, 400));
        else {
          const res = await fetch(`/api/public/bots/${encodeURIComponent(slug)}/leads`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...data, conversation_id: convo.conversation_id }),
          });
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not send. Please try again.');
        }
        form.innerHTML = `<div class="done"><div class="big">✅</div><h2>Thank you, ${esc(data.name.split(' ')[0])}!</h2>
          <p>${previewId ? 'Preview mode: this request was not saved.' : 'Your request has been sent. Our team will reach out to you soon.'}</p>
          <div class="actions"><button type="button" class="primary" data-x>Back to chat</button></div></div>`;
        form.querySelector('[data-x]').addEventListener('click', close);
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false;
      }
    });
    document.body.append(bd);
    setTimeout(() => form.name.focus(), 50);
  }

  init();
})();
