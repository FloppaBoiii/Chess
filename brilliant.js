// Aqua highlight and a chime for brilliant sacrifices (bot games, 2 players and puzzles).
(() => {
  const VAL = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 99 };
  let found = {}, gen = -1;

  function fen(p) {
    const rows = p.b.map(r => r.map(q => q ? (q[0] === 'w' ? q[1] : q[1].toLowerCase()) : '1').join('').replace(/1+/g, m => m.length)).join('/');
    const castle = (p.cast.wK ? 'K' : '') + (p.cast.wQ ? 'Q' : '') + (p.cast.bK ? 'k' : '') + (p.cast.bQ ? 'q' : '');
    return `${rows} ${p.turn} ${castle || '-'} ${p.ep ? FL[p.ep[1]] + (8 - p.ep[0]) : '-'} 0 1`;
  }

  // Score in pawns/100 for the side to move.
  const evaluate = pos => new Promise(done => {
    const w = window.sfWorker();
    let cp = null;
    w.onmessage = e => {
      const l = String(e.data), m = l.match(/score (cp|mate) (-?\d+)/);
      if (m) cp = m[1] === 'cp' ? +m[2] : +m[2] > 0 ? 10000 : -10000;
      if (l.startsWith('bestmove')) { w.terminate(); done(cp); }
    };
    w.postMessage('uci');
    w.postMessage('position fen ' + fen(pos));
    w.postMessage('go movetime 500');
  });

  // Does this move offer a piece the opponent can really take, for less than it is worth?
  function sacrifices(before, after, fr, fc, tr, tc) {
    const piece = before.b[fr][fc][1];
    if (piece === 'P' || piece === 'K') return false;
    const gained = VAL[before.b[tr][tc]?.[1]] || 0;
    if (VAL[piece] - gained < 2) return false;
    const takers = pos => {
      const list = [];
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++)
        if (pos.b[r][c]?.[0] === pos.turn && has(legal(pos, r, c), tr, tc)) list.push([r, c, VAL[pos.b[r][c][1]]]);
      return list.sort((a, b) => a[2] - b[2]);
    };
    const t = takers(after)[0];
    if (!t) return false;
    return t[2] < VAL[piece] || !takers(mv(after, t[0], t[1], tr, tc)).length;
  }

  function chime() {
    const c = audio(); if (!c || !sndOn) return;
    [784, 1047, 1319, 1568, 2093].forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .07;
      o.frequency.value = f;
      g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + .5);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + .5);
    });
  }

  const basePlay = play;
  play = function (fr, fc, tr, tc, pr) {
    const before = cur(), ply = P.length;
    basePlay(fr, fc, tr, tc, pr);
    // Never online: it would be engine help during a real game.
    if (net || P.length !== ply + 1 || (window.puzzling && before.turn === cpu)) return;
    const after = P[ply], game = GEN;
    if (!sacrifices(before, after, fr, fc, tr, tc)) return;
    (async () => {
      const was = await evaluate(before), now = -(await evaluate(after));
      // Brilliant: still good for you, about as good as the best move, and not already a won game.
      if (game !== GEN || P[ply] !== after || (was > 700 && now < 9000) || now < 0 || now < was - 50) return;
      if (gen !== game) { gen = game; found = {}; }
      found[ply] = { pos: after, from: [fr, fc], to: [tr, tc] };
      chime(); render();
    })();
  };

  const baseRender = render;
  render = function (...a) {
    baseRender(...a);
    const hit = gen === GEN && found[V];
    if (!hit || P[V] !== hit.pos) return;
    B.children[hit.from[0] * 8 + hit.from[1]]?.classList.add('brill');
    const to = B.children[hit.to[0] * 8 + hit.to[1]];
    to?.classList.add('brill');
    to?.insertAdjacentHTML('beforeend', '<em class="bang">!!</em>');
  };
})();
