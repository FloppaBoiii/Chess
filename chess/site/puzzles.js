// Puzzles from the Lichess puzzle database (CC0), with your own puzzle rating.
(() => {
  const KEY = 'puzzleState';
  let st = { r: 0, n: 0, streak: 0, seen: [], cur: null, scored: false };
  try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  let all, el, pos, line, step, flip, sel, pz, busy, token = 0;

  function fromFen(fen) {
    const [rows, turn, castle, ep] = fen.split(' ');
    const b = rows.split('/').map(row => [...row].flatMap(ch => +ch ? Array(+ch).fill(null) : [(ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase()]));
    return { b, turn, half: 0, ep: ep === '-' ? null : [8 - ep[1], FL.indexOf(ep[0])],
      cast: { wK: +castle.includes('K'), wQ: +castle.includes('Q'), bK: +castle.includes('k'), bQ: +castle.includes('q') } };
  }
  const coords = u => [8 - u[1], FL.indexOf(u[0]), 8 - u[3], FL.indexOf(u[2]), u[4]?.toUpperCase()];

  // Elo: beating a harder puzzle earns more. Ratings move faster for the first 30.
  function score(win) {
    if (st.scored) return;
    const before = st.r, k = st.n < 30 ? 80 : 32;
    const expected = 1 / (1 + 10 ** ((pz[3] - st.r) / 400));
    st.r = Math.max(0, Math.round(st.r + k * ((win ? 1 : 0) - expected)));
    st.n++; st.streak = win ? st.streak + 1 : 0; st.scored = true;
    save();
    const d = st.r - before;
    el.querySelector('#pzr').textContent = st.r + (d ? (d > 0 ? ' +' : ' ') + d : '');
  }
  const say = t => el.querySelector('#pzs').textContent = t;

  function draw(last) {
    const board = el.querySelector('#pzb'), targets = sel ? legal(pos, ...sel) : [];
    board.innerHTML = '';
    for (let i = 0; i < 64; i++) {
      const r = flip ? 7 - (i >> 3) : i >> 3, c = flip ? 7 - i % 8 : i % 8, q = document.createElement('button');
      q.className = ((r + c) % 2 ? 'd' : 'l') + (sel && sel[0] === r && sel[1] === c || last && (last[0] === r && last[1] === c || last[2] === r && last[3] === c) ? ' hi' : '') + (sel && has(targets, r, c) ? ' to' : '');
      q.setAttribute('aria-label', FL[c] + (8 - r));
      if (pos.b[r][c]) q.innerHTML = `<i class="pc ${pos.b[r][c]}"></i>`;
      q.onclick = () => tap(r, c);
      board.appendChild(q);
    }
  }
  const apply = m => { pos = mv(pos, ...m); sel = null; draw(m); };

  function tap(r, c) {
    if (busy || step >= line.length) return;
    if (pos.b[r][c]?.[0] === pos.turn) { sel = [r, c]; return draw(); }
    if (!sel || !has(legal(pos, ...sel), r, c)) return;
    const want = coords(line[step]), [fr, fc] = sel;
    const pr = pos.b[fr][fc][1] === 'P' && (r === 0 || r === 7) ? want[4] || 'Q' : undefined;
    const np = mv(pos, fr, fc, r, c, pr);
    const mate = inCheck(np.b, np.turn) && !hasMoves(np);
    if (!mate && !(fr === want[0] && fc === want[1] && r === want[2] && c === want[3])) {
      score(false); sel = null; draw(); return say('Not that one. Try again.');
    }
    apply([fr, fc, r, c, pr]);
    step = mate ? line.length : step + 1;
    if (step >= line.length) { score(true); st.cur = null; save(); say('Solved! 🎉'); return; }
    say('Good move…'); busy = true;
    const t = token;
    setTimeout(() => { if (t !== token) return; apply(coords(line[step++])); busy = false; say('Keep going.'); }, 500);
  }

  function next(skip) {
    if (skip && st.cur) { score(false); st.cur = null; }
    pz = all.find(p => p[0] === st.cur);
    if (!pz) {
      const seen = new Set(st.seen), target = Math.max(st.r, all[0][3]);
      let pool = [];
      for (let gap = 100; !pool.length && gap <= 3200; gap *= 2) pool = all.filter(p => !seen.has(p[0]) && Math.abs(p[3] - target) <= gap);
      if (!pool.length) { st.seen = []; pool = all; }
      pz = pool[Math.random() * pool.length | 0];
      st.cur = pz[0]; st.scored = false; st.seen.push(pz[0]); save();
    }
    token++; line = pz[2].split(' '); pos = fromFen(pz[1]); flip = pos.turn === 'w'; step = 1; sel = null; busy = true;
    draw(); el.querySelector('#pzr').textContent = st.r;
    el.querySelector('#pzi').textContent = 'Puzzle rating ' + pz[3] + ' · streak ' + st.streak;
    say((flip ? 'Black' : 'White') + ' to play. Find the best move.');
    const t = token;
    setTimeout(() => { if (t !== token) return; apply(coords(line[0])); busy = false; }, 600);
  }

  window.openPuzzles = async () => {
    el?.remove();
    el = document.createElement('div'); el.id = 'pz';
    el.innerHTML = `<header><span>Your rating <b id="pzr">${st.r}</b></span><button id="pzx">Close</button></header><div id="pzi"></div><div id="pzb"></div><p id="pzs" role="status">Loading puzzles…</p><div class="row"><button id="pzh">Hint</button><button id="pzn">Next puzzle</button></div>`;
    document.body.appendChild(el);
    el.querySelector('#pzx').onclick = () => { token++; el.remove(); };
    try { all ||= await (await fetch('puzzles.json')).json(); } catch (e) { return say('Couldn’t load puzzles. Close and try again.'); }
    el.querySelector('#pzn').onclick = () => next(!!st.cur);
    // A hint counts as a miss, so the rating stays honest.
    el.querySelector('#pzh').onclick = () => { if (busy || step >= line.length) return; score(false); const m = coords(line[step]); sel = [m[0], m[1]]; draw(); say('Move this piece.'); };
    next(false);
  };

  const nav = document.getElementById('nv-puz');
  nav.classList.remove('soon'); nav.querySelector('i')?.remove();
  nav.onclick = () => { closeSide(); window.openPuzzles(); };
})();
