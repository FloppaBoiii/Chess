// "Allo salam": laugh track and red pulse for whoever leaves a piece for free. Load last.
(() => {
  let clip, mark;
  const load = () => {
    const c = audio();
    if (c) clip ||= fetch('audio/allo-salam.mp3').then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).catch(() => { clip = null; });
  };
  addEventListener('pointerdown', load, { once: true });
  // Material the side to move can win by capturing on (r, c), cheapest attacker first.
  const gain = (pos, r, c) => {
    let from, low = 1e3;
    pos.b.forEach((row, i) => row.forEach((p, j) => {
      const v = p && (VAL[p[1]] || 100);
      if (p && p[0] === pos.turn && v < low && legal(pos, i, j).some(m => m[0] === r && m[1] === c)) { from = [i, j]; low = v; }
    }));
    return from ? Math.max(0, VAL[pos.b[r][c][1]] - gain(mv(pos, ...from, r, c), r, c)) : 0;
  };
  async function laugh(sq, n) {
    if (cine) return setTimeout(laugh, 200, sq, n); // let the cutscene finish
    if (U.length !== n && !bot && !net) return;
    mark = { sq, until: Date.now() + 2500 };
    render();
    setTimeout(render, 2600);
    load();
    const c = audio(), buf = await clip;
    if (!c || !buf || !sndOn) return;
    const s = c.createBufferSource();
    s.buffer = buf; s.connect(c.destination); s.start();
  }
  const basePlay = play, baseRender = render, baseInit = init;
  play = function (...args) {
    const before = cur(), who = before.turn, [, , tr, tc] = args;
    const took = before.b[tr][tc] ? VAL[before.b[tr][tc][1]] : 0;
    basePlay(...args);
    // Only the player who blundered hears it (both on a shared screen).
    const me = mySide();
    if (over || (net && (net.watching || net.color !== who)) || (bot && !net && me !== who)) return;
    const n = U.length;
    setTimeout(() => {
      if (U.length < n || (!net && !bot && U.length !== n)) return; // undone, or a game being loaded
      const after = P[n];
      let worst = 2, sq = null;
      after.b.forEach((row, r) => row.forEach((p, c) => {
        if (!p || p[0] !== who || 'PK'.includes(p[1])) return;
        const lost = gain(after, r, c) - took;
        if (lost > worst) { worst = lost; sq = r * 8 + c; }
      }));
      if (sq !== null) laugh(sq, n);
    });
  };
  render = function () {
    baseRender();
    if (mark && Date.now() < mark.until && V === P.length - 1) B.children[mark.sq]?.classList.add('hung');
  };
  init = function () { mark = null; baseInit(); };
})();
