// In-game chat and spectating (#watch). Load after social.js, before lobby.js.
(() => {
  const el = (tag, text = '') => { const e = document.createElement(tag); e.textContent = text; return e; };
  const chat = el('div');
  chat.id = 'chat'; chat.hidden = true;
  chat.innerHTML = '<div class="msgs" aria-live="polite"></div><div class="say"><input maxlength="200" placeholder="Say something" aria-label="Chat message"><button>Send</button></div>';
  document.getElementById('game').after(chat);
  const log = chat.querySelector('.msgs'), input = chat.querySelector('input');
  let unread = 0;
  const badge = () => window.chatBadge?.(unread);
  window.openChat = () => { document.body.append(chat); document.body.classList.add('chat-open'); unread = 0; badge(); log.scrollTop = log.scrollHeight; };
  const shut = el('button', '‹ Back to game');
  shut.className = 'shut';
  shut.type = 'button';
  const closeChat = () => { input.blur(); document.body.classList.remove('chat-open'); document.getElementById('game').after(chat); };
  shut.onclick = closeChat;
  chat.prepend(shut);
  const add = (line, mine) => {
    const p = el('p', line.text);
    if (line.from === mine) p.className = 'mine';
    log.append(p);
    log.scrollTop = log.scrollHeight;
  };
  window.addChat = (line, mine) => {
    add(line, mine);
    if (line.from !== mine && !document.body.classList.contains('chat-open') && matchMedia('(max-width:860px)').matches) { unread++; badge(); }
  };
  window.setChat = (lines = [], mine) => { log.replaceChildren(); lines.forEach(l => add(l, mine)); };
  const send = () => {
    if (!input.value.trim() || !net?.ready()) return;
    net.act({ chat: input.value });
    input.value = '';
  };
  chat.querySelector('button').onclick = send;
  input.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') send(); };
  const base = render;
  render = function () { base(); chat.hidden = setup || !net || net.watching || net.searching;
    if (chat.hidden) { if (document.body.classList.contains('chat-open')) closeChat(); if (unread) { unread = 0; badge(); } }
  };

  window.watchGame = watch;
  function watch(room, title) {
    window.closeLobby(); leaveOnline(); skipCine(); cancelDrag();
    let ws;
    const me = {
      color: '-', watching: true, tc: 0, ready: () => false, send() {}, act() {},
      status: () => 'Watching ' + title,
      close: () => ws.close()
    };
    const apply = u => play(8 - u[1], FL.indexOf(u[0]), 8 - u[3], FL.indexOf(u[2]), u[4]?.toUpperCase());
    const finish = e => {
      over = true; end = e;
      title += e.winner ? ': ' + (e.winner === 'w' ? 'White' : 'Black') + ' won' : ': draw';
      document.getElementById('status').textContent = me.status();
    };
    net = me; bot = false; init();
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/' + room + '?watch=1');
    ws.onmessage = e => {
      if (net !== me) return;
      const m = JSON.parse(e.data);
      if (m.clock) { me.tc = m.clock.tc; showClock(m.clock, me); }
      if (m.t === 'state') {
        const fx = cineOn;
        cineOn = false; init(); m.moves.forEach(apply); cineOn = fx;
        render();
        if (m.end) finish(m.end);
      } else if (m.t === 'move') { skipCine(); apply(m.uci); }
      else if (m.t === 'end') finish(m.end);
    };
    ws.onclose = () => { if (net === me && !over) note('Lost the live feed. Open Watch to rejoin.'); };
  }

  async function list(box) {
    box.innerHTML = '<h2>Watch live games</h2><button id="lv-re">Refresh</button><div id="lv">Loading…</div>';
    box.querySelector('#lv-re').onclick = () => list(box);
    const out = box.querySelector('#lv');
    try {
      const games = await (await fetch('/live')).json();
      out.replaceChildren(...games.map(g => {
        const b = el('button', g.w + ' vs ' + g.b + ', ' + Math.ceil((g.list?.length || 0) / 2) + ' moves');
        b.className = 'lb-menu';
        b.onclick = () => watch(g.room, g.w + ' vs ' + g.b);
        return b;
      }));
      if (!games.length) out.textContent = 'No games are being played right now.';
    } catch (e) { out.textContent = 'Couldn’t load games. Press Refresh to try again.'; }
  }
  window.PAGES['#watch'] = list;

  const nav = el('button');
  nav.className = 'nav'; nav.id = 'nv-watch';
  nav.innerHTML = '<span class="ic"></span>Watch';
  nav.onclick = () => { closeSide(); if (location.hash === '#watch') dispatchEvent(new Event('hashchange')); else location.hash = 'watch'; };
  const wrap = el('div'); wrap.append(nav); // own wrapper keeps the other menu icons in place
  document.querySelector('#side .side-bottom').before(wrap);
})();
