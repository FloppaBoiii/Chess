// Puzzles from the Lichess puzzle database (CC0), with your own puzzle rating.
(() => {
  const KEY = 'puzzleState';
  let st = { r: 0, n: 0, streak: 0, seen: [], list: [], at: 0 }; // list: {id, s} with s 0 new, 1 solved, 2 missed
  try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const PER_ROW = 10;
  const rows = () => matchMedia('(max-width:860px)').matches ? 2 : 3;
  const trim = () => { while (st.list.length > PER_ROW * rows()) { st.list.splice(0, PER_ROW); st.at = Math.max(0, st.at - PER_ROW); } };
  let all, el, line, step, pz, item, wrong, loading, fx, token = 0;

  function fromFen(fen) {
    const [rows, turn, castle, ep] = fen.split(' ');
    const b = rows.split('/').map(row => [...row].flatMap(ch => +ch ? Array(+ch).fill(null) : [(ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase()]));
    return { b, turn, half: 0, ep: ep === '-' ? null : [8 - ep[1], FL.indexOf(ep[0])],
      cast: { wK: +castle.includes('K'), wQ: +castle.includes('Q'), bK: +castle.includes('k'), bQ: +castle.includes('q') } };
  }
  const coords = u => [8 - u[1], FL.indexOf(u[0]), 8 - u[3], FL.indexOf(u[2]), u[4]?.toUpperCase()];

  function sound(good) {
    const c = audio(); if (!c || !sndOn) return;
    (good ? [[660, 0], [880, .1], [1320, .2]] : [[220, 0], [150, .14]]).forEach(([f, at]) => {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
      o.type = good ? 'triangle' : 'sawtooth'; o.frequency.value = f;
      g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .18);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + .2);
    });
  }
  const say = t => el.querySelector('#pzs').textContent = t;
  const you = () => (cpu === 'w' ? 'Black' : 'White') + ' to play';

  function panel() {
    el.querySelector('#pzr').textContent = st.r;
    el.querySelector('#pzi').textContent = 'Puzzle ' + pz[3] + ' · streak ' + st.streak;
    el.querySelector('#pzt').textContent = you();
    const rows = el.querySelector('#pzg');
    rows.innerHTML = '';
    st.list.forEach((it, i) => {
      const b = document.createElement('button');
      b.className = 's' + it.s + (i === st.at ? ' on' : '');
      b.setAttribute('aria-label', 'Puzzle ' + (i + 1) + [', not solved yet', ', solved', ', missed'][it.s]);
      b.onclick = () => load(i);
      rows.appendChild(b);
    });
  }

  // Elo: beating a harder puzzle earns more. Only the first try on each puzzle counts.
  function score(win) {
    if (item.s) return;
    const k = st.n < 30 ? 80 : 32, expected = 1 / (1 + 10 ** ((pz[3] - st.r) / 400));
    st.r = Math.max(0, Math.round(st.r + k * ((win ? 1 : 0) - expected)));
    st.n++; st.streak = win ? st.streak + 1 : 0; item.s = win ? 1 : 2;
    st.log = [...(st.log || []), st.r].slice(-60);
    st.days = [...new Set([...(st.days || []), new Date().toLocaleDateString('en-CA')])].slice(-400);
    save(); panel();
  }

  // Adds a new gray box; after the last full row the oldest row leaves.
  function add() {
    const seen = new Set(st.seen), target = Math.max(st.r, all[0][3]);
    let pool = [];
    for (let gap = 100; !pool.length && gap <= 3200; gap *= 2) pool = all.filter(p => !seen.has(p[0]) && Math.abs(p[3] - target) <= gap);
    if (!pool.length) { st.seen = []; pool = all; }
    const p = pool[Math.random() * pool.length | 0];
    st.seen.push(p[0]); st.list.push({ id: p[0], s: 0 });
    trim();
    load(st.list.length - 1);
  }

  // Put a puzzle on the game board and play the opponent's last move.
  function load(i) {
    st.at = i; item = st.list[i]; pz = all.find(p => p[0] === item.id); save();
    const t = ++token, pos = fromFen(pz[1]);
    line = pz[2].split(' '); step = 0; wrong = false;
    skipCine(); cancelDrag();
    bot = true; cpu = pos.turn; window.meBot = false; window.botTc = 0;
    loading = true; init(); loading = false;
    P = [pos]; B.classList.toggle('flip', cpu === 'w'); render();
    panel(); say('Watch the last move…');
    botT = setTimeout(() => { if (t !== token) return; reply(); say('Find the best move.'); }, 600);
  }
  const reply = () => { const m = coords(line[step]); play(...m); };

  // Every move on the board passes through here while solving.
  const basePlay = play;
  play = function (fr, fc, tr, tc, pr) {
    if (!window.puzzling) return basePlay(fr, fc, tr, tc, pr);
    if (wrong || step >= line.length) return;
    const opp = cur().turn === cpu, want = coords(line[step]), t = token;
    basePlay(fr, fc, tr, tc, pr);
    const mate = over && end?.reason === 'checkmate';
    if (opp) { step++; return; }
    if (mate || U[U.length - 1] === line[step]) {
      step = mate ? line.length : step + 1;
      if (step < line.length) return say('Good move. Keep going.');
      const first = !item.s;
      score(true); sound(true); clearTimeout(botT); pre = null;
      say(item.s === 1 ? 'Solved!' : 'Solved, after a miss.');
      if (st.at === st.list.length - 1 && (first || item.s === 2)) setTimeout(() => { if (t === token) add(); }, 1200);
      return;
    }
    // Wrong: mark it red, then take the move back so you can try again.
    wrong = true; pre = null; score(false); sound(false); say('Not that one. Try again.');
    setTimeout(() => {
      if (t !== token) return;
      clearTimeout(botT); P.pop(); S.pop(); L.pop(); U.pop(); V = P.length - 1;
      over = false; end = null; sel = null; dests = []; wrong = false; render();
    }, 700);
  };

  const baseBot = botMove;
  botMove = function () {
    if (!window.puzzling) return baseBot();
    if (!wrong && step < line.length) reply();
  };

  function leave() {
    if (!window.puzzling) return;
    window.puzzling = false; token++; cineOn = fx;
    el.remove(); document.body.classList.remove('puzzling');
  }
  const baseInit = init;
  init = function () { if (!loading) leave(); baseInit(); }; // starting any game ends puzzle mode

  // Going to any other page ends puzzle mode, so its board and text don't stay behind.
  addEventListener('hashchange', () => { if (location.hash && window.puzzling) init(); });

  window.openPuzzles = async () => {
    closeSide();
    try { all ||= await (await fetch('puzzles.json')).json(); } catch (e) { return alert('Couldn’t load puzzles. Please try again.'); }
    leave(); leaveOnline();
    if (location.hash) { history.replaceState(null, '', location.pathname + location.search); dispatchEvent(new HashChangeEvent('hashchange')); }
    started = true; window.puzzling = true; fx = cineOn; cineOn = false;
    document.body.classList.add('puzzling');
    el = document.createElement('div'); el.id = 'pz';
    el.innerHTML = `<div class="pz-head"><b id="pzt"></b><span>Rating <b id="pzr"></b></span></div><div id="pzi"></div><p id="pzs" role="status"></p><div id="pzg"></div>
      <div class="pz-btns"><button id="pzh">Hint</button><button id="pzn">Skip</button><button id="pzx">Exit</button></div>`;
    document.getElementById('wrap').appendChild(el);
    // A hint or a skip counts as a miss, so the rating stays honest.
    el.querySelector('#pzh').onclick = () => { if (cur().turn === cpu || step >= line.length || wrong) return; score(false); const m = coords(line[step]); select(m[0], m[1]); render(); say('Move this piece.'); };
    el.querySelector('#pzn').onclick = () => { score(false); add(); };
    el.querySelector('#pzx').onclick = () => { leave(); init(); location.hash = 'bots'; };
    // Drop boxes whose puzzle no longer exists, then resume where you were.
    st.list = st.list.filter(it => all.some(p => p[0] === it.id));
    trim();
    if (st.list.length) load(Math.min(st.at, st.list.length - 1)); else add();
  };

  const nav = document.getElementById('nv-puz');
  nav.classList.remove('soon'); nav.querySelector('i')?.remove();
  nav.onclick = () => window.openPuzzles();
})();
