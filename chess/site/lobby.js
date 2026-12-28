// Setup pages: #bots and #online. Load last.
(() => {
  const $ = id => document.getElementById(id);
  const app = $('app');
  const box = document.createElement('section');
  box.id = 'lobby'; box.hidden = true;
  $('game').appendChild(box);
  const TIERS = [[1100,'Beginner'],[1500,'Intermediate'],[1900,'Advanced'],[2300,'Expert'],[2800,'Master'],[9999,'Grandmaster']];
  const TIMES = [['bullet','Bullet','1 min'],['blitz','Blitz','5 min'],['rapid','Rapid','10 min'],['inf','Unlimited','No clock']];
  const SECONDS = { bullet: 60, blitz: 300, rapid: 600, inf: 0 };
  let side = 'w', time = 'inf';

  const pick = (sel, key, val) => box.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', b.dataset[key] === val));

  let tab = 'sf';
  const ME_LEVELS = [1500, 2000, 2500, 3200];
  const BOTS = {
    sf: ['Stockfish', 'BOT', 'img/bot-stockfish.png?v=2', 'Free, open-source chess engine, trusted by grandmasters and chess platforms worldwide.'],
    me: ['FloppaBoii \u{1F1E9}\u{1F1FF}', 'GM', '', 'Plays like me: my openings and my habits, learned from my Chess.com blitz and bullet games.'],
  };

  function bots() {
    BOTS.me[2] = window.mePic(window.meElo);
    const [name, , pic, about] = BOTS[tab], sf = tab === 'sf';
    const [tag, cls] = sf ? ['BOT', 'ai'] : window.meTag(window.meElo);
    box.innerHTML = `<i class="lb-grip"></i><div class="lb-tabs">
        <button data-tab="sf">Stockfish</button><button data-tab="me">FloppaBoii</button></div>
      <div class="lb-bot"><img src="${pic}" alt=""><div><h3><span class="tag ${cls}">${tag}</span>${name}</h3><p>${about}</p></div></div>
      <div class="lb-card lb-opts">
        <div><label for="lb-range">Level: <b id="lb-elo"></b></label>
          <input type="range" id="lb-range" ${sf ? 'min="800" max="3200" step="50"' : 'min="0" max="3" step="1"'}></div>
        <label>Time control <select id="lb-tc"><option value="0">Unlimited</option><option value="60">1 min</option><option value="180">3 min</option><option value="300">5 min</option><option value="600">10 min</option><option value="1800">30 min</option></select></label>
        <label>Side <select id="lb-side"><option value="w">White</option><option value="b">Black</option><option value="r">Random</option></select></label>
        <label>Sound <input type="checkbox" data-t="snd"></label>
        <label>Effects <input type="checkbox" data-t="fx"></label>
      </div>
      <button class="lb-go">Play</button>`;
    const pc = matchMedia('(min-width:861px)').matches;
    if (pc) {
      const opts = box.querySelector('.lb-opts'), rows = [...opts.children];
      box.innerHTML = `<h2 class="pc-head"><img src="img/ui/knight.png" alt=""> Play Bots</h2>
        <div class="pc-sel"><img src="${pic}" alt=""><div><span class="tag ${cls}">${tag}</span><b>${name}</b> <span id="pc-elo"></span></div></div>
        <div class="pc-list">${Object.entries(BOTS).map(([k, v]) => `<button data-tab="${k}"><img src="${v[2]}" alt="">${k === 'sf' ? 'Stockfish' : 'FloppaBoii'}</button>`).join('')}</div>
        <div class="lb-opts pc-card"></div>
        <div class="pc-foot"><div class="pc-row"><details><summary>Options</summary></details>
          <button data-s="w" aria-label="Play White"><i class="pc wK"></i></button><button data-s="r" aria-label="Random color">?</button><button data-s="b" aria-label="Play Black"><i class="pc bK"></i></button></div>
          <button class="lb-go">Play</button></div>`;
      const card = box.querySelector('.pc-card');
      card.append(rows[0]);
      card.insertAdjacentHTML('beforeend', `<div class="pc-ticks">${(sf ? [800, 1400, 2000, 2600, 3200] : ME_LEVELS).map(n => `<span>${n}</span>`).join('')}</div>`);
      box.querySelector('details').append(rows[1], rows[3], rows[4]);
      box.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { side = b.dataset.s; pick('[data-s]', 's', side); });
      pick('[data-s]', 's', side);
    }
    window.lobbyBot = !sf; setTimeout(() => window.updateCards?.());
    box.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; bots(); });
    pick('[data-tab]', 'tab', tab);
    const r = $('lb-range');
    const show = () => {
      $('lb-elo').textContent = sf ? r.value : window.meElo;
      if ($('pc-elo')) $('pc-elo').textContent = sf ? r.value : window.meElo;
      r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%');
    };
    r.value = sf ? SF.elo : ME_LEVELS.indexOf(window.meElo); show();
    r.oninput = () => {
      if (sf) { $('elo').value = r.value; $('elo').dispatchEvent(new Event('input')); }
      else {
        window.meElo = ME_LEVELS[r.value];
        const [t, c] = window.meTag(window.meElo), el = box.querySelector('.lb-bot .tag, .pc-sel .tag');
        el.textContent = t; el.className = 'tag ' + c;
        BOTS.me[2] = window.mePic(window.meElo);
        box.querySelectorAll('.lb-bot img, .pc-sel img, [data-tab=me] img').forEach(i => i.src = BOTS.me[2]);
      }
      show();
    };
    $('lb-tc').value = window.botTc || 0;
    if ($('lb-side')) $('lb-side').value = side;
    if ($('lb-side')) $('lb-side').onchange = e => side = e.target.value;
    box.querySelectorAll('[data-t]').forEach(c => {
      const b = $(c.dataset.t);
      c.checked = /on$/.test(b.textContent);
      c.onchange = () => b.click();
    });
    const go = box.querySelector('.lb-go');
    go.onclick = async () => {
      if (!sf) {
        go.disabled = true; go.textContent = 'Loading your games…';
        try { await window.ME.ready(t => go.textContent = t); }
        catch (e) { go.disabled = false; go.textContent = 'Couldn’t load games. Tap to retry'; return; }
        if (!go.isConnected) return;
      }
      window.meBot = !sf;
      const mine = side === 'r' ? (Math.random() < .5 ? 'w' : 'b') : side;
      const tc = +$('lb-tc').value;
      close(); leaveOnline(); skipCine(); cancelDrag();
      window.botTc = tc;
      cpu = mine === 'w' ? 'b' : 'w'; bot = true;
      started = true; init(); next();
    };
  }

  // PC version: time controls always visible, same frame as the Play Bots panel.
  function onlinePc() {
    const icons = { bullet: 'bullet', blitz: 'blitz', rapid: 'rapid', inf: 'clock' };
    box.innerHTML = `<div class="on-pc">
      <h2 class="pc-head"><img src="img/ui/globe.png" alt=""> Play Online</h2>
      <div class="on-body"><h4>Time control</h4>
        <div class="on-times">${TIMES.map(t => `<button data-c="${t[0]}"><img src="img/ph/${icons[t[0]]}.png" alt=""><b>${t[2]}</b><i>${t[1]}</i></button>`).join('')}</div>
        <button class="lb-go"></button>
        <button class="on-row" id="lb-friend"><img src="img/ph/challenge.png" alt=""><span><b>Play a friend</b><i>Send a link or pick a friend</i></span></button>
        <button class="on-row" id="on-watch"><img src="img/ph/watch.png" alt=""><span><b>Watch live games</b><i>See who is playing now</i></span></button>
      </div>
      <p class="on-soon">Custom challenges and tournaments are coming soon.</p></div>`;
    const go = box.querySelector('.lb-go');
    const set = () => {
      const t = TIMES.find(x => x[0] === time);
      pick('[data-c]', 'c', time);
      go.textContent = t[0] === 'inf' ? 'Start unlimited game' : `Start ${t[2]} game`;
    };
    box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { time = b.dataset.c; set(); });
    go.onclick = () => { close(); cpu = 'b'; findMatch(SECONDS[time]); };
    $('lb-friend').onclick = () => window.social.menu(SECONDS[time]);
    $('on-watch').onclick = () => { location.hash = 'watch'; };
    set();
  }

  function online() {
    if (matchMedia('(min-width:861px)').matches) return onlinePc();
    box.innerHTML = `<h2>Play online</h2>
      <details class="lb-time"><summary></summary>${TIMES.map(t => `<button data-c="${t[0]}">${t[1]} <small>${t[2]}</small></button>`).join('')}</details>
      <button class="lb-go"></button>
      <button class="lb-menu" disabled>Custom challenge <small>soon</small></button>
      <button class="lb-menu" id="lb-friend">Play a friend</button>
      <button class="lb-menu" disabled>Tournaments <small>soon</small></button>`;
    const go = box.querySelector('.lb-go'), list = box.querySelector('.lb-time');
    const set = () => {
      const t = TIMES.find(x => x[0] === time);
      list.querySelector('summary').textContent = t[0] === 'inf' ? t[1] : `${t[1]} (${t[2]})`;
      pick('[data-c]', 'c', time);
      go.textContent = 'Start game';
    };
    box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { time = b.dataset.c; list.open = false; set(); });
    go.onclick = () => { close(); cpu = 'b'; findMatch(SECONDS[time]); };
    $('lb-friend').onclick = () => { window.social.menu(SECONDS[time]); };
    set();
  }

  function route() {
    const page = { '#bots': bots, '#online': online, ...window.PAGES }[location.hash.startsWith('#u/') ? '#u' : location.hash];
    app.classList.toggle('lobby', !!page);
    app.classList.toggle('bots', location.hash === '#bots');
    app.classList.toggle('hist', location.hash === '#history');
    box.hidden = !page;
    window.showHome?.(location.hash === '#home');
    setup = !!page;
    if (page) page(box);
    render();
    dispatchEvent(new Event('resize'));
  }
  function close() { history.replaceState(null, '', location.pathname + location.search); setup = false; window.transition(route); }
  const go = hash => () => {
    closeSide(); $('playmenu').classList.remove('open'); document.activeElement.blur();
    if (location.hash === hash) route(); else location.hash = hash;
  };
  $('nv-cpu').onclick = go('#bots');
  $('nv-online').onclick = go('#online');
  $('nv-2p').addEventListener('click', close);
  addEventListener('hashchange', () => window.transition(route));
  window.closeLobby = close;
  if (!location.hash && !net) history.replaceState(null, '', location.pathname + location.search + '#home');
  route();
})();
