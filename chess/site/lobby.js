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
  let side = 'w', time = 'inf', chosen = false;

  const pick = (sel, key, val) => box.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', b.dataset[key] === val));

  function bots() {
    box.innerHTML = `<h2>Play bots</h2>
      <div class="lb-bot"><span class="pa"></span><div><b id="lb-tier"></b> <span id="lb-elo"></span></div></div>
      <div class="lb-card"><label for="lb-range">Engine strength</label>
        <input type="range" id="lb-range" min="800" max="3200" step="50">
        <div class="lb-ticks">${[800,1200,1600,2000,2400,2800,3200].map(n => `<span>${n}</span>`).join('')}</div></div>
      <div class="lb-card"><label>Time control <select id="lb-tc"><option value="0">Unlimited</option><option value="60">1 min</option><option value="180">3 min</option><option value="300">5 min</option><option value="600">10 min</option><option value="1800">30 min</option></select></label></div>
      <div class="lb-row"><details><summary>Options</summary>
          <label><input type="checkbox" data-t="snd"> Sound</label><label><input type="checkbox" data-t="fx"> Effects</label></details>
        <button data-s="w" aria-label="Play White"><i class="pc wK"></i></button>
        <button data-s="r" aria-label="Random color">?</button>
        <button data-s="b" aria-label="Play Black"><i class="pc bK"></i></button></div>
      <button class="lb-go">Play</button>
      <button class="lb-menu" id="lb-me">Play vs FloppaBoii 🇩🇿</button>`;
    const r = $('lb-range');
    const show = () => {
      $('lb-tier').textContent = TIERS.find(t => +r.value < t[0])[1];
      $('lb-elo').textContent = r.value;
      r.style.setProperty('--p', (r.value - 800) / 24 + '%');
    };
    r.value = SF.elo; show();
    $('lb-tc').value = window.botTc || 0;
    const go = box.querySelector('.lb-go');
    const ready = () => { go.disabled = !chosen; go.textContent = chosen ? 'Play' : 'Select an Elo first'; };
    r.onpointerup = () => { chosen = true; ready(); };
    ready();
    r.oninput = () => { chosen = true; ready(); $('elo').value = r.value; $('elo').dispatchEvent(new Event('input')); show(); };
    box.querySelectorAll('[data-t]').forEach(c => {
      const b = $(c.dataset.t);
      c.checked = /on$/.test(b.textContent);
      c.onchange = () => b.click();
    });
    box.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { side = b.dataset.s; pick('[data-s]', 's', side); });
    pick('[data-s]', 's', side);
    const start = me => {
      window.meBot = me;
      const mine = side === 'r' ? (Math.random() < .5 ? 'w' : 'b') : side;
      close(); leaveOnline(); skipCine(); cancelDrag();
      window.botTc = +$('lb-tc').value;
      cpu = mine === 'w' ? 'b' : 'w'; bot = true;
      started = true; init(); next();
    };
    box.querySelector('.lb-go').onclick = () => start(false);
    $('lb-me').onclick = async () => {
      const btn = $('lb-me');
      btn.disabled = true; btn.textContent = 'Loading your games…';
      try {
        await window.ME.ready(t => btn.textContent = t);
        if (btn.isConnected) start(true);
      } catch (e) { btn.disabled = false; btn.textContent = 'Couldn’t load games. Tap to retry'; }
    };
  }

  function online() {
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
    const page = { '#bots': bots, '#online': online, ...window.PAGES }[location.hash];
    app.classList.toggle('lobby', !!page);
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
