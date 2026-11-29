// AskBase website widget: <script src="https://YOUR-HOST/widget.js" data-bot="SLUG" async></script>
(function () {
  var script = document.currentScript || document.querySelector('script[data-bot][src*="widget.js"]');
  if (!script || window.__askbaseWidget) return;
  window.__askbaseWidget = true;
  var slug = script.getAttribute('data-bot');
  var origin = new URL(script.src).origin;
  var position = script.getAttribute('data-position') === 'left' ? 'left' : 'right';
  if (!slug) return;

  fetch(origin + '/api/public/bots/' + encodeURIComponent(slug))
    .then(function (r) { if (!r.ok) throw new Error('unavailable'); return r.json(); })
    .then(function (data) { mount(data.bot); })
    .catch(function () { /* bot not published: render nothing */ });

  function mount(bot) {
    var color = /^#[0-9a-f]{6}$/i.test(bot.brand_color) ? bot.brand_color : '#4f46e5';
    var css = document.createElement('style');
    css.textContent =
      '.askb-btn{position:fixed;bottom:20px;' + position + ':20px;width:60px;height:60px;border-radius:50%;border:0;cursor:pointer;z-index:2147483646;' +
      'background:' + color + ';color:#fff;box-shadow:0 8px 28px rgba(0,0,0,.25);display:grid;place-items:center;transition:transform .2s}' +
      '.askb-btn:hover{transform:scale(1.06)}.askb-btn svg{width:28px;height:28px}' +
      '.askb-frame{position:fixed;bottom:92px;' + position + ':20px;width:400px;height:min(640px,calc(100vh - 120px));border:0;border-radius:18px;' +
      'box-shadow:0 20px 60px rgba(0,0,0,.28);z-index:2147483647;background:#fff;opacity:0;transform:translateY(12px);pointer-events:none;transition:opacity .2s,transform .2s}' +
      '.askb-frame.open{opacity:1;transform:none;pointer-events:auto}' +
      '.askb-tip{position:fixed;bottom:34px;' + position + ':92px;background:#fff;color:#111;font:600 14px system-ui,sans-serif;padding:9px 14px;border-radius:12px;' +
      'box-shadow:0 6px 24px rgba(0,0,0,.18);z-index:2147483646;max-width:240px;cursor:pointer}' +
      '@media (max-width:520px){.askb-frame{width:100%;height:100%;bottom:0;' + position + ':0;border-radius:0}}';
    document.head.appendChild(css);

    var btn = document.createElement('button');
    btn.className = 'askb-btn';
    btn.setAttribute('aria-label', 'Chat with ' + bot.name);
    var chatIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l.9-4.6A8 8 0 1 1 21 12Z"/></svg>';
    var closeIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
    btn.innerHTML = chatIcon;

    var frame = null;
    var tip = document.createElement('div');
    tip.className = 'askb-tip';
    tip.textContent = '👋 Questions? Chat with ' + bot.name;
    var open = false;

    function toggle(state) {
      open = typeof state === 'boolean' ? state : !open;
      if (!frame) {
        frame = document.createElement('iframe');
        frame.className = 'askb-frame';
        frame.title = bot.name;
        frame.allow = 'clipboard-write';
        frame.src = origin + '/c/' + encodeURIComponent(slug) + '?embed=1';
        document.body.appendChild(frame);
        frame.getBoundingClientRect();
      }
      frame.classList.toggle('open', open);
      btn.innerHTML = open ? closeIcon : chatIcon;
      if (tip.parentNode) tip.parentNode.removeChild(tip);
    }
    btn.addEventListener('click', toggle);
    tip.addEventListener('click', function () { toggle(true); });
    window.addEventListener('message', function (e) {
      if (e.origin === origin && e.data && e.data.type === 'askbase:close') toggle(false);
    });
    document.body.appendChild(btn);
    setTimeout(function () { if (!open) document.body.appendChild(tip); }, 2500);
  }
})();
