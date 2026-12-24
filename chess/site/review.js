// Game clock against the computer, and game review. Load after phone.js.
(() => {
  let left, last = Date.now();
  const reset = () => { const ms = (window.botTc || 0) * 1000; left = { w: ms, b: ms }; };
  reset();
  window.botLeft = side => left[side];
  const base = init;
  init = function () { document.getElementById('rv')?.remove(); base(); reset(); };
  setInterval(() => {
    const now = Date.now(), gone = now - last; last = now;
    if (!bot || net || !window.botTc || over || location.hash) return;
    const side = P[P.length - 1].turn;
    if (U.length) left[side] = Math.max(0, left[side] - gone);
    window.showClock({ tc: window.botTc, w: left.w, b: left.b, run: null }, null);
    if (!left[side]) window.finishGame({ winner: side === 'w' ? 'b' : 'w', reason: 'timeout' });
  }, 200);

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
      box.querySelector('.rv-move').textContent = at ? `${Math.ceil(at / 2)}${at % 2 ? '.' : '…'} ${sans[at - 1]}${notes[at - 1] ? ' · ' + notes[at - 1] : ''}` : 'Start position';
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
      eng.postMessage('go depth 12');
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
        const tag = u === found[n].best ? 'Best' : drop > 30 ? 'Blunder' : drop > 20 ? 'Mistake' : drop > 10 ? 'Inaccuracy' : 'Good';
        acc[c].push(u === found[n].best ? 100 : Math.max(0, Math.min(100, 103.17 * Math.exp(-.0435 * drop) - 3.17)));
        bad[c][tag] = (bad[c][tag] || 0) + 1;
        notes[n] = tag + (u === found[n].best ? '' : `, engine preferred ${found[n].best.slice(0, 2)} to ${found[n].best.slice(2, 4)}`);
        return `<button data-n="${n + 1}" class="${tag}">${n % 2 ? '' : (n / 2 + 1) + '. '}${sans[n]} <small>${tag}</small></button>`;
      }).join('');
      const line = (c, name) => `<p>${name}: <b>${acc[c].length ? Math.round(acc[c].reduce((a, b) => a + b) / acc[c].length) : 100}%</b> accuracy · ${bad[c].Inaccuracy || 0} inaccuracies, ${bad[c].Mistake || 0} mistakes, ${bad[c].Blunder || 0} blunders</p>`;
      out.innerHTML = line('w', 'White') + line('b', 'Black') + `<div class="rv-list">${list}</div>`;
      out.querySelectorAll('[data-n]').forEach(b => b.onclick = () => show(+b.dataset.n));
      show(at);
    }
    eng.postMessage('uci'); eng.postMessage('isready');
  };
})();
