// Phone interface: tabs, Play sheet, account panel and tools. Load last.
(() => {
  const $ = id => document.getElementById(id);
  const ic = n => `<i class="ic" style="-webkit-mask-image:url(img/ph/${n}.png);mask-image:url(img/ph/${n}.png)"></i>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  const root = document.createElement('div'), nav = document.createElement('nav'), fab = document.createElement('button'), sheet = document.createElement('div');
  root.id = 'ph'; nav.id = 'ph-nav'; fab.id = 'ph-play'; sheet.id = 'ph-sheet'; sheet.hidden = true;
  
  document.body.append(root, fab, nav, sheet);
  // ic() is declared below, so the Play button is filled once it exists.
  const TABS = [['home', 'Home'], ['puzzles', 'Puzzles'], ['learn', 'Learn'], ['watch', 'Watch'], ['more', 'More']];
  nav.innerHTML = TABS.map(t => `<a href="#${t[0]}"><b>${ic(t[0])}${ic(t[0] + '-on')}</b>${t[1]}</a>`).join('') + '<s></s>';
  // Drag along the bar: the highlight follows your finger and the tab opens on release.
  const pill = nav.querySelector('s');
  const tabAt = x => { const r = nav.getBoundingClientRect(); return Math.max(0, Math.min(4, (x - r.left) / r.width * 5 | 0)); };
  const mark = i => { pill.style.transform = `translateX(${i * 100}%)`; nav.querySelectorAll('a').forEach((a, n) => a.classList.toggle('on', n === i)); };
  let held = null;
  nav.onpointerdown = e => { held = tabAt(e.clientX); nav.setPointerCapture(e.pointerId); mark(held); };
  nav.onpointermove = e => { if (held === null) return; nav.classList.add('drag'); mark(held = tabAt(e.clientX)); };
  nav.onpointerup = () => { if (held === null) return; const t = TABS[held][0]; held = null; nav.classList.remove('drag'); go(t); };
  nav.onpointercancel = () => { held = null; nav.classList.remove('drag'); route(true); };
  nav.ondragstart = e => e.preventDefault();
  nav.onclick = e => { e.preventDefault(); if (!e.detail) go(e.target.closest('a').hash.slice(1)); }; // keyboard
  const bones = (n, cls) => `<div class="bone ${cls}"></div>`.repeat(n);
  if (matchMedia('(max-width:860px)').matches) window.transition = change => change(); // no page slides on phones
  fab.innerHTML = ic('play') + 'Play';
  const ICONS = { 'Import PGN': 'pgn', 'Analysis board': 'analysis', 'Opening explorer': 'openings', 'Board editor': 'editor', 'Scan a board': 'scan', Clock: 'clock', Players: 'players', Friends: 'friends', Profile: 'profile', Inbox: 'inbox', 'Team updates': 'team', Settings: 'settings', About: 'about', 'Challenge a friend': 'challenge', Correspondence: 'corr', 'Arena tournaments': 'arena', 'Play against computer': 'computer', 'Over the board': 'otb' };
  const name = () => window.myProfile().name || 'Guest';
  const go = h => { sheet.hidden = true; location.hash = h; };
  const on = (box, sel, run) => box.querySelectorAll(sel).forEach(e => e.onclick = () => run(e));
  const row = (act, label, soon) => `<button class="ph-row" data-a="${act}"${soon ? ' disabled' : ''}><span>${ic(ICONS[label])}${label}</span><small>${soon ? 'Soon' : '›'}</small></button>`;
  const head = title => `<header><h1>${title}</h1><button class="ph-av" aria-label="Profile"${window.myProfile().pic ? ` style="background-image:url('${esc(window.myProfile().pic)}')"` : ''}>${window.myProfile().pic ? '' : esc(name()[0].toUpperCase())}</button></header>`;
  const soon = text => `<div class="ph-card ph-soon">${text}<br><small>Coming soon</small></div>`;
  const queue = tc => { sheet.hidden = true; window.closeLobby(); cpu = 'b'; findMatch(tc); };
  const local = () => { sheet.hidden = true; window.closeLobby(); leaveOnline(); skipCine(); bot = false; init(); };
  const load = moves => {
    local();
    const fx = cineOn; cineOn = false;
    for (const u of moves) play(8 - u[1], FL.indexOf(u[0]), 8 - u[3], FL.indexOf(u[2]), u[4]?.toUpperCase());
    cineOn = fx; render();
  };
  function home() {
    const h = new Date().getHours();
    const [sky, words] = h < 5 ? ['night', 'Good night'] : h < 12 ? ['morning', 'Good morning'] : h < 18 ? ['day', 'Good day'] : h < 22 ? ['evening', 'Good evening'] : ['night', 'Good night'];
    const hi = ic(sky) + ' ' + words;
    const data = window.social.data(), friends = data?.friends || [];
    const games = GameHistory.list().slice(0, 10);
    const ago = t => { const m = (Date.now() - t) / 60000 | 0; return m < 60 ? m + ' min ago' : m < 1440 ? (m / 60 | 0) + ' h ago' : (m / 1440 | 0) + ' d ago'; };
    root.innerHTML = head(`<span class="hi">${hi}, ${esc(name())}</span>`) +
      `<div class="ph-tiles">${[['Bullet', 'bullet', 60], ['Blitz', 'blitz', 300], ['Rapid', 'rapid', 600]].map(t => `<button data-tc="${t[2]}">${t[0]}<b>${ic(t[1])}</b>${t[2] / 60} min</button>`).join('')}</div>
      <h2>Friends<a href="#social">More ›</a></h2><div class="ph-scroll">${friends.map(f => `<button class="ph-friend" data-f="${f.code}">${esc(f.name)}<small>${f.online ? 'Online · tap to challenge' : 'Offline'}</small></button>`).join('') || (data ? '<a class="ph-friend" href="#social">Add a friend</a>' : bones(2, 'ph-friend'))}</div>
      <h2>Open tournaments</h2>${soon('Tournaments')}<h2>Blog</h2><div class="ph-card"><b>A new look</b><p>The main theme is now dark grey, with glass that picks up the colour behind it. Miss the green? Pick Forest in Settings, under Background. Friends and Profile are redesigned too.</p></div><div class="ph-card"><b>Classic pieces are here</b><p>Classic is now the default set. You can switch back any time in Settings, under Chess pieces. You can also pick your own board colours there.</p></div>
      <h2>Recent games<a href="#history">More ›</a></h2><div class="ph-card">${games.map((g, i) => {
        const r = g.result === '*' ? ['…', ''] : g.result[1] === '/' ? ['Draw', ''] : !g.me ? [g.result, ''] : (g.result === '1-0') === (g.me === 'w') ? ['Won', 'win'] : ['Lost', 'loss'];
        return `<button class="ph-row" data-g="${i}"><span>${esc(g.mode === 'cpu' ? (g.vsMe ? 'FloppaBoii ' + (g.meElo || 1500) : 'Stockfish ' + g.elo) : g.mode === '2p' ? '2 players' : g.opp || 'Online opponent')}<small>${ago(g.updated || g.started)}</small></span><em class="${r[1]}">${r[0]}</em></button>`;
      }).join('') || '<p>No games yet.</p>'}</div>`;
    on(root, '[data-tc]', e => queue(+e.dataset.tc));
    on(root, '[data-f]', e => { const f = friends.find(x => x.code === e.dataset.f); if (f.online) window.social.invite(f); else go('social'); });
    on(root, '[data-g]', e => GameHistory.open(games[e.dataset.g]));
  }

  async function watch() {
    root.innerHTML = head('Watch') + `<div class="ph-grid">${bones(4, 'board')}</div>`;
    const grid = root.querySelector('.ph-grid');
    let games;
    try { games = await (await fetch('/live')).json(); } catch (e) { grid.innerHTML = '<p>Couldn’t load games. Tap Watch to retry.</p>'; return; }
    if (location.hash !== '#watch') return;
    grid.innerHTML = games.map((g, i) => {
      let p = Rules.startPos();
      for (const u of g.list || []) p = Rules.mv(p, 8 - u[1], FL.indexOf(u[0]), 8 - u[3], FL.indexOf(u[2]), u[4]?.toUpperCase());
      return `<button data-i="${i}"><div class="mini">${p.b.flat().map((x, n) => `<i class="${((n >> 3) + n) % 2 ? 'd' : ''}"${x ? ` style="background-image:url(img/pieces/${x}.png)"` : ''}></i>`).join('')}</div>${esc(g.w)} vs ${esc(g.b)}</button>`;
    }).join('') || '<p>No games are being played right now.</p>';
    on(grid, '[data-i]', e => { const g = games[e.dataset.i]; window.watchGame(g.room, g.w + ' vs ' + g.b); });
  }

  function more() {
    root.innerHTML = head(ic('logo') + ' Chess') + '<h2>Tools</h2><div class="ph-card">' +
      row('pgn', 'Import PGN') + row('analysis', 'Analysis board') + row('openings', 'Opening explorer') + row('editor', 'Board editor') + row('scan', 'Scan a board', true) + row('clock', 'Clock') +
      '</div><h2>Community</h2><div class="ph-card">' + row('players', 'Players') + row('social', 'Friends') +
      `</div><h2>${esc(name())}</h2><div class="ph-card">` + row('profile', 'Profile') + row('social', 'Inbox') + row('team', 'Team updates', true) + row('set', 'Settings') + '</div>';
    on(root, '[data-a]', e => act(e.dataset.a));
  }
  function act(a) {
    if (a === 'set') { sheet.hidden = true; $('nv-set').click(); }
    else if (a === 'analysis') analyse();
    else go(a);
  }

  // Stockfish's opinion of the board, shown under it.
  let eng;
  const evalBar = document.createElement('div');
  evalBar.id = 'ph-eval'; evalBar.hidden = true;
  $('game').after(evalBar);
  let seen = '';
  function analyse(pos) {
    local();
    if (pos) { P = [pos]; render(); }
    evalBar.hidden = false; seen = '';
    if (!eng) {
      eng = window.sfWorker();
      eng.onmessage = e => {
        const m = String(e.data).match(/depth (\d+).*score (cp|mate) (-?\d+).* pv (\S+)/);
        if (!m) return;
        const v = m[3] * (cur().turn === 'w' ? 1 : -1);
        evalBar.textContent = (m[2] === 'mate' ? 'Mate in ' + Math.abs(v) : (v > 0 ? '+' : '') + (v / 100).toFixed(2)) + ' · best ' + m[4] + ' · depth ' + m[1];
      };
      eng.postMessage('uci');
    }
    think();
  }
  function think() {
    const p = cur();
    const fen = p.b.map(r => r.map(x => x ? (x[0] === 'w' ? x[1] : x[1].toLowerCase()) : '1').join('').replace(/1+/g, s => s.length)).join('/') +
      ' ' + p.turn + ' ' + (['wK', 'wQ', 'bK', 'bQ'].filter(k => p.cast[k]).map(k => k[0] === 'w' ? k[1] : k[1].toLowerCase()).join('') || '-') + ' - 0 1';
    if (fen === seen) return;
    seen = fen; evalBar.textContent = 'Thinking…';
    eng.postMessage('stop'); eng.postMessage('position fen ' + fen); eng.postMessage('go depth 16');
  }

  // Standard PGN moves, matched against the legal moves in each position.
  function parsePgn(text) {
    let p = Rules.startPos();
    const out = [];
    const tokens = text.replace(/\[[^\]]*\]|\{[^}]*\}|\([^)]*\)|\d+\.+|\$\d+/g, ' ').trim().split(/\s+/).filter(t => !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
    for (let t of tokens) {
      t = t.replace(/[+#?!x=]/g, '');
      const castle = /^[O0]-[O0](-[O0])?$/.test(t);
      const m = castle ? null : t.match(/^([KQRBN])?([a-h])?([1-8])?([a-h])([1-8])([QRBN])?$/);
      const found = [];
      if (castle || m) p.b.forEach((r, fr) => r.forEach((x, fc) => {
        if (!x || x[0] !== p.turn || x[1] !== (castle ? 'K' : m[1] || 'P') || (m?.[2] && FL[fc] !== m[2]) || (m?.[3] && 8 - fr != m[3])) return;
        for (const [tr, tc] of Rules.legal(p, fr, fc))
          if (castle ? tc - fc === (t.length > 3 ? -2 : 2) : tr === 8 - m[5] && FL[tc] === m[4]) found.push([fr, fc, tr, tc, m?.[6]]);
      }));
      if (found.length !== 1) return null;
      const [fr, fc, tr, tc, pr] = found[0];
      out.push(FL[fc] + (8 - fr) + FL[tc] + (8 - tr) + (pr || '').toLowerCase());
      p = Rules.mv(p, ...found[0]);
    }
    return out;
  }

  const TOOLS = {
    pgn() {
      root.innerHTML = head('Import PGN') + '<textarea rows="10" placeholder="Paste PGN here"></textarea><button class="ph-go">Open game</button><p role="status"></p>';
      root.querySelector('.ph-go').onclick = () => {
        const m = parsePgn(root.querySelector('textarea').value);
        if (m?.length) load(m); else root.querySelector('p').textContent = 'Couldn’t read those moves. Check the PGN and try again.';
      };
    },
    openings() {
      const O = [['Italian Game', '1.e4 e5 2.Nf3 Nc6 3.Bc4'], ['Ruy Lopez', '1.e4 e5 2.Nf3 Nc6 3.Bb5'], ['Sicilian Defence', '1.e4 c5'], ['French Defence', '1.e4 e6'], ['Caro-Kann', '1.e4 c6'], ['Queen’s Gambit', '1.d4 d5 2.c4'], ['King’s Indian', '1.d4 Nf6 2.c4 g6'], ['London System', '1.d4 d5 2.Bf4'], ['English Opening', '1.c4']];
      root.innerHTML = head('Opening explorer') + '<div class="ph-card">' + O.map((o, i) => `<button class="ph-row" data-o="${i}"><span>${o[0]}<small>${o[1]}</small></span><small>›</small></button>`).join('') + '</div>';
      on(root, '[data-o]', e => load(parsePgn(O[e.dataset.o][1])));
    },
    editor() {
      const pos = Rules.startPos();
      let brush = '';
      const PCS = ['', ...['w', 'b'].flatMap(c => [...'KQRBNP'].map(t => c + t))];
      const img = x => x ? ` style="background-image:url(img/pieces/${x}.png)"` : '';
      const draw = () => {
        root.innerHTML = head('Board editor') + `<div class="mini big">${pos.b.flat().map((x, n) => `<i data-s="${n}" class="${((n >> 3) + n) % 2 ? 'd' : ''}"${img(x)}></i>`).join('')}</div>
          <div class="ph-pal">${PCS.map(x => `<button data-p="${x}" class="${x === brush ? 'on' : ''}"${img(x)}>${x ? '' : '✕'}</button>`).join('')}</div>
          <button class="ph-go" data-e="turn">${pos.turn === 'w' ? 'White' : 'Black'} to move</button><button class="ph-go" data-e="clear">Clear board</button><button class="ph-go" data-e="go">Analyse</button><p role="status"></p>`;
        on(root, '[data-p]', e => { brush = e.dataset.p; draw(); });
        on(root, '[data-s]', e => { pos.b[e.dataset.s >> 3][e.dataset.s % 8] = brush || null; draw(); });
        on(root, '[data-e]', e => {
          const k = e.dataset.e;
          if (k === 'turn') pos.turn = pos.turn === 'w' ? 'b' : 'w';
          if (k === 'clear') pos.b.forEach(r => r.fill(null));
          if (k !== 'go') return draw();
          const all = pos.b.flat();
          if (['wK', 'bK'].some(x => all.filter(y => y === x).length !== 1)) return root.querySelector('p').textContent = 'Place exactly one king of each color.';
          for (const c of 'wb') for (const [s, f] of [['K', 7], ['Q', 0]]) { const r = c === 'w' ? 7 : 0; pos.cast[c + s] = +(pos.b[r][4] === c + 'K' && pos.b[r][f] === c + 'R'); }
          analyse(pos);
        });
      };
      draw();
    },
    clock() {
      const PRE = [[1, 0], [3, 2], [5, 0], [10, 5], [15, 10]];
      root.innerHTML = head('Clock') + `<div class="ph-pre">${PRE.map((p, i) => `<button data-p="${i}">${p[0]}+${p[1]}</button>`).join('')}</div><div class="ph-clock"><button></button><button></button></div><button class="ph-go">Pause</button><button class="ph-go">Reset</button>`;
      const b = root.querySelectorAll('.ph-clock button'), [hold, again] = root.querySelectorAll('.ph-go');
      let pick = 2, left, moves, run, paused, last;
      const show = () => {
        b.forEach((e, i) => {
          const s = Math.ceil(left[i] / 1000);
          e.innerHTML = `${left[i] ? (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0') : 'Time!'}<small>Moves: ${moves[i]}</small>`;
          e.classList.toggle('on', run === i); e.classList.toggle('low', left[i] < 20000);
        });
        hold.textContent = paused ? 'Resume' : 'Pause';
      };
      const tick = () => { if (run != null && !paused) left[run] = Math.max(0, left[run] - (Date.now() - last)); last = Date.now(); show(); };
      const reset = () => {
        left = [PRE[pick][0] * 60000, PRE[pick][0] * 60000]; moves = [0, 0]; run = null; paused = false;
        root.querySelectorAll('[data-p]').forEach(e => e.classList.toggle('on', +e.dataset.p === pick)); show();
      };
      b.forEach((e, i) => e.onclick = () => {
        tick();
        if (paused || left.includes(0) || (run != null && run !== i)) return;
        if (run === i) { left[i] += PRE[pick][1] * 1000; moves[i]++; }
        run = 1 - i; navigator.vibrate?.(15); show();
      });
      hold.onclick = () => { tick(); if (run != null) paused = !paused; show(); };
      again.onclick = reset;
      on(root, '[data-p]', e => { pick = +e.dataset.p; reset(); });
      reset();
      const t = setInterval(() => b[0].isConnected ? tick() : clearInterval(t), 100);
    },
    async players() {
      root.innerHTML = head('Players') + `<div class="ph-card">${bones(4, 'line')}</div>`;
      const box = root.querySelector('.ph-card');
      window.social.start();
      const d = await window.social.sync({ action: 'players' });
      box.innerHTML = d?.players?.map(p => `<button class="ph-row" data-c="${p.code}">${esc(p.name)}<small>Add friend</small></button>`).join('') || '<p>Nobody else is online right now.</p>';
      on(box, '[data-c]', e => { window.social.sync({ action: 'add', code: e.dataset.c }); e.querySelector('small').textContent = 'Request sent'; });
    }
  };

  function playSheet() {
    const pill = (label, opts) => `<label>${label}<select>${opts}</select></label>`;
    sheet.innerHTML = `<div><div class="ph-opts">${pill('Time control', '<option value="60">1+0</option><option value="300" selected>5+0</option><option value="600">10+0</option><option value="0">Unlimited</option>')}${pill('Variant', '<option>Standard</option>')}${pill('Game mode', '<option>Casual</option>')}${pill('Rating filter', '<option>Any</option>')}</div>
      <button class="ph-go">Create a game</button><div class="ph-card">${row('friend', 'Challenge a friend') + row('corr', 'Correspondence', true) + row('arena', 'Arena tournaments', true) + row('bots', 'Play against computer') + row('otb', 'Over the board')}</div></div>`;
    sheet.hidden = false;
    const tc = () => +sheet.querySelector('select').value;
    sheet.querySelector('.ph-go').onclick = () => queue(tc());
    on(sheet, '[data-a]', e => {
      const a = e.dataset.a;
      if (a === 'bots') { window.botTc = tc(); go('bots'); }
      else if (a === 'otb') local();
      else { const t = tc(); sheet.hidden = true; window.social.menu(t); }
    });
  }
  function account() {
    sheet.innerHTML = `<div class="full"><button class="ph-x">✕</button><h2>${esc(name())}</h2><div class="ph-card">${row('profile', 'Profile') + row('social', 'Inbox') + row('team', 'Team updates', true) + row('set', 'Settings')}</div><div class="ph-card">${row('about', 'About')}</div><p id="ph-ping">Ping …</p></div>`;
    sheet.hidden = false;
    sheet.querySelector('.ph-x').onclick = () => sheet.hidden = true;
    on(sheet, '[data-a]', e => {
      if (e.dataset.a === 'about') e.outerHTML = '<p>A free chess site. Engine: Stockfish 18 (GPLv3).</p>';
      else act(e.dataset.a);
    });
    const at = Date.now();
    fetch('/live').then(() => { const p = $('ph-ping'); if (p) p.textContent = 'Ping ' + (Date.now() - at) + ' ms'; }, () => {});
  }

  const PAGES = { home, watch, more, puzzles: () => setTimeout(() => window.openPuzzles()), learn: () => root.innerHTML = head('Learn') + soon('Lessons'), ...TOOLS };
  let page = null;
  function route(force) {
    const h = location.hash.slice(1), next = PAGES[h] ? h : '';
    if (next === page && !force) return;
    page = next;
    if (next) evalBar.hidden = true;
    const tab = TABS.some(t => t[0] === next);
    document.body.classList.toggle('ph-on', !!next);
    document.body.classList.toggle('ph-tab', tab);
    document.body.classList.toggle('ph-home', next === 'home');
    const at = TABS.findIndex(t => t[0] === next);
    if (at >= 0) mark(at);
    document.querySelectorAll('#side [id^=tab-]').forEach(b => b.classList.toggle('on', b.id === 'tab-' + next));
    if (next) { root.scrollTop = 0; PAGES[next](); }
  }
  root.addEventListener('click', e => { if (e.target.closest('.ph-av')) location.hash = 'profile'; });
  fab.onclick = playSheet;
  sheet.addEventListener('click', e => { e.stopPropagation(); if (e.target === sheet) sheet.hidden = true; });
  addEventListener('hashchange', () => { sheet.hidden = true; route(); });
  addEventListener('social', () => { if (page === 'home' && sheet.hidden) route(true); });
  const base = render;
  render = function () { base(); route(); if (!evalBar.hidden) { if (net || bot) evalBar.hidden = true; else think(); } };
  window.social.start();
  // PC: the five tabs live in the sidebar.
  const side = $('side'), group = document.createElement('div');
  group.innerHTML = TABS.slice(1).map(t => `<button class="nav" id="tab-${t[0]}"><span class="ic"></span>${t[1]}</button>`).join('');
  $('playmenu').after(group); // Play takes the top spot
  const brand = side.querySelector('.brand');
  brand.tabIndex = 0; brand.setAttribute('role', 'button'); brand.setAttribute('aria-label', 'Home');
  brand.onclick = () => { closeSide(); go('home'); };
  brand.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); brand.onclick(); } };
  group.querySelectorAll('button').forEach(b => b.onclick = () => { closeSide(); go(b.id.slice(4)); });
  side.addEventListener('click', e => { if (e.target.closest('#nv-2p, #nv-new') && location.hash) window.closeLobby(); }, true);
  route(true);
  const fit = () => document.documentElement.style.setProperty('--side', side.getBoundingClientRect().right + 'px');
  addEventListener('resize', fit); fit();
  route();
})();
