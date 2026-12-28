// Game clock against the computer, and game review. Load after phone.js.
(() => {
  let left, last = Date.now();
  const reset = () => { const ms = (window.botTc || 0) * 1000; left = { w: ms, b: ms }; };
  reset();
  window.botLeft = side => left[side];
  const base = init;
  init = function () { document.getElementById('rv')?.remove(); base(); reset(); };
  function tick() {
    const now = Date.now(), gone = now - last; last = now;
    const live = bot && !net && window.botTc && !over && !location.hash;
    btn.hidden = !live;
    const mine = document.querySelector('#players .bot'); // your own card, next to your timer
    if (mine && btn.parentNode !== mine) mine.appendChild(btn);
    if (!live) { if (window.paused) pause(false); return; }
    const side = P[P.length - 1].turn;
    if (U.length && !cine && !window.paused) left[side] = Math.max(0, left[side] - gone);
    window.showClock({ tc: window.botTc, w: left.w, b: left.b, run: null }, null);
    if (!left[side]) window.finishGame({ winner: side === 'w' ? 'b' : 'w', reason: 'timeout' });
  }
  // Pause button for timed games against the bots.
  const btn = document.createElement('button'), veil = document.createElement('button');
  btn.id = 'pause'; btn.hidden = true; btn.textContent = '\u23F8'; btn.setAttribute('aria-label', 'Pause or resume');
  veil.id = 'veil'; veil.hidden = true; veil.textContent = 'Paused \u00B7 tap to resume';
  document.getElementById('game').appendChild(btn);
  document.getElementById('wrap').appendChild(veil);
  function pause(on) {
    window.paused = on; veil.hidden = !on; btn.textContent = on ? '\u25B6' : '\u23F8';
    if (on) { skipCine(); cancelDrag(); clearTimeout(botT); sfCancel(); } else next();
  }
  btn.onclick = () => { tick(); pause(!window.paused); };
  veil.onclick = () => pause(false);
  const move = play, go = next;
  play = function (...a) { tick(); move(...a); };       // charge thinking time before the move lands
  next = function () { if (!window.paused) go(); };
  setInterval(tick, 200);

  const SYM = { Brilliant: '!!', Best: '★', Good: '✓', Inaccuracy: '?!', Mistake: '?', Blunder: '??' };
  // Material the side to move can win by capturing on (r, c), cheapest attacker first.
  const gain = (pos, r, c) => {
    let from, low = 1e3;
    pos.b.forEach((row, i) => row.forEach((p, j) => {
      const v = p && (VAL[p[1]] || 100);
      if (p && p[0] === pos.turn && v < low && legal(pos, i, j).some(m => m[0] === r && m[1] === c)) { from = [i, j]; low = v; }
    }));
    return from ? Math.max(0, VAL[pos.b[r][c][1]] - gain(mv(pos, ...from, r, c), r, c)) : 0;
  };
  // A piece offered for at least two points more than it took.
  const sacrifice = (before, after, u) => {
    const r = 8 - u[3], c = FL.indexOf(u[2]);
    return !'PK'.includes(after.b[r][c][1]) && gain(after, r, c) - (before.b[r][c] ? VAL[before.b[r][c][1]] : 0) >= 2;
  };

  window.reviewGame = () => {
    document.getElementById('rv')?.remove();
    if (!U.length) return;
    const moves = U.slice(), sans = S.slice(), winner = end?.winner, box = document.createElement('div');
    box.id = 'rv';
    box.innerHTML = '<header><button class="rv-x">‹ Back to game</button><h1>Game review</h1></header><div class="rv-body"><section><div class="mini"></div><p class="rv-move"></p><div class="rv-step"><button data-d="-1" aria-label="Previous move">‹</button><button data-d="1" aria-label="Next move">›</button></div></section><section class="rv-out" role="status"></section></div>';
    document.body.append(box);
    location.hash = 'review';
    const positions = P.slice(), flipped = B.classList.contains('flip');
    let at = 0, notes = [];
    // The page has its own board, so you can step through while the engine works.
    const show = n => {
      at = Math.max(0, Math.min(moves.length, n));
      const u = moves[at - 1], cells = positions[at].b.flat().map((x, k) => {
        const sq = 'abcdefgh'[k % 8] + (8 - (k >> 3));
        const hit = u && (u.slice(0, 2) === sq || u.slice(2, 4) === sq);
        return `<i class="${((k >> 3) + k) % 2 ? 'd' : ''}${hit ? ' hit' : ''}"${x ? ` style="background-image:url(img/pieces/${x}.png)"` : ''}></i>`;
      });
      box.querySelector('.mini').innerHTML = (flipped ? cells.reverse() : cells).join('');
      box.querySelector('.rv-move').className = 'rv-move ' + (notes[at - 1]?.split(',')[0] || '');
      box.querySelector('.rv-move').textContent = at ? `${Math.ceil(at / 2)}${at % 2 ? '.' : '…'} ${sans[at - 1]}${notes[at - 1] ? ' ' + SYM[notes[at - 1].split(',')[0]] + ' · ' + notes[at - 1] : ''}` : 'Start position';
      box.querySelectorAll('[data-n]').forEach(b => b.classList.toggle('on', +b.dataset.n === at));
    };
    box.querySelectorAll('[data-d]').forEach(b => b.onclick = () => show(at + +b.dataset.d));
    const key = e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); e.stopImmediatePropagation(); show(at + (e.key === 'ArrowLeft' ? -1 : 1));
    };
    addEventListener('keydown', key, true);
    show(0);
    const out = box.querySelector('.rv-out'), eng = window.sfWorker(), found = [];
    let i = 0, cp = 0;
    const stop = () => {
      eng.terminate(); box.remove();
      removeEventListener('keydown', key, true); removeEventListener('hashchange', left_);
      if (location.hash === '#review') { history.replaceState(null, '', location.pathname + location.search); render(); }
    };
    const left_ = () => { if (location.hash !== '#review') stop(); };
    addEventListener('hashchange', left_);
    box.querySelector('.rv-x').onclick = stop;
    const ask = () => {
      if (!box.isConnected) return eng.terminate();
      out.textContent = `Analysing ${i} of ${moves.length}…`;
      eng.postMessage('position startpos moves ' + moves.slice(0, i).join(' '));
      eng.postMessage('go depth 14');
    };
    eng.onerror = () => out.textContent = 'The engine couldn’t start. Close this and try again.';
    eng.onmessage = e => {
      const l = String(e.data);
      if (l === 'readyok') return ask();
      const m = l.match(/score (cp|mate) (-?\d+)/);
      if (m) cp = m[1] === 'cp' ? +m[2] : +m[2] > 0 ? 10000 : -10000;
      if (!l.startsWith('bestmove')) return;
      let white = i % 2 ? -cp : cp;
      if (l.includes('(none)')) white = winner === 'w' ? 10000 : winner === 'b' ? -10000 : 0;
      found.push({ win: 100 / (1 + Math.exp(-.00368 * white)), best: l.split(' ')[1] });
      if (++i <= moves.length) return ask();
      eng.terminate(); report();
    };
    function report() {
      const acc = { w: [], b: [] }, bad = { w: {}, b: {} };
      const list = moves.map((u, n) => {
        const c = n % 2 ? 'b' : 'w';
        const drop = Math.max(0, (found[n].win - found[n + 1].win) * (c === 'w' ? 1 : -1));
        const sign = c === 'w' ? 1 : -1, mover = x => 50 + (x - 50) * sign;
        const brilliant = (u === found[n].best || drop <= 2) && mover(found[n].win) <= 95 && mover(found[n + 1].win) >= 45 && sacrifice(positions[n], positions[n + 1], u);
        const tag = brilliant ? 'Brilliant' : u === found[n].best ? 'Best' : drop > 30 ? 'Blunder' : drop > 20 ? 'Mistake' : drop > 10 ? 'Inaccuracy' : 'Good';
        acc[c].push(u === found[n].best ? 100 : Math.max(0, Math.min(100, 103.17 * Math.exp(-.0435 * drop) - 3.17)));
        bad[c][tag] = (bad[c][tag] || 0) + 1;
        notes[n] = tag + (u === found[n].best || brilliant ? '' : `, engine preferred ${found[n].best.slice(0, 2)} to ${found[n].best.slice(2, 4)}`);
        return (n % 2 ? '' : `<span>${n / 2 + 1}.</span>`) + `<button title="${tag}" data-n="${n + 1}" class="${tag}">${sans[n]} <b>${SYM[tag]}</b></button>`;
      }).join('');
      // Game accuracy the way Lichess does it: sharp moments weigh more, and the
      // harmonic mean stops a pile of easy moves from hiding the blunders.
      const wins = found.map(f => f.win), size = Math.max(2, Math.min(8, Math.floor(moves.length / 10)));
      const weights = moves.map((_, n) => {
        const from = Math.max(0, Math.min(n - size + 2, wins.length - size)), part = wins.slice(from, from + size);
        const avg = part.reduce((a, b) => a + b) / part.length;
        return Math.max(.5, Math.min(12, Math.sqrt(part.reduce((a, b) => a + (b - avg) ** 2, 0) / part.length)));
      });
      const mean = c => {
        let sum = 0, w = 0, inv = 0;
        acc[c].forEach((a, k) => { const x = weights[2 * k + (c === 'b')]; sum += a * x; w += x; inv += 1 / Math.max(10, a); }); // floor: one disaster must not sink the whole game
        return w ? Math.round((sum / w + acc[c].length / inv) / 2) : 100;
      };
      const line = (c, name) => `<p>${name}: <b>${mean(c)}%</b> accuracy · ${bad[c].Inaccuracy || 0} inaccuracies, ${bad[c].Mistake || 0} mistakes, ${bad[c].Blunder || 0} blunders</p>`;
      out.innerHTML = line('w', 'White') + line('b', 'Black') + `<p class="rv-key">${Object.keys(SYM).map(k => `<span class="${k}">${SYM[k]} ${k}</span>`).join(' ')}</p><div class="rv-list">${list}</div>`;
      out.querySelectorAll('[data-n]').forEach(b => b.onclick = () => show(+b.dataset.n));
      window.saveAccuracy?.(moves, [mean('w'), mean('b')]);
      show(at);
    }
    eng.postMessage('uci'); eng.postMessage('isready');
  };
})();
