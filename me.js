// "Play vs me": a bot built from FloppaBoii's Chess.com blitz and bullet games. Load before lobby.js.
(() => {
  const USER = 'FloppaBoii', KEY = 'meBot3', WANT = 600;
  const GAP = 100;       // skip games where the opponent is this much lower rated (trolling)
  const BOOK_PLIES = 40; // how deep your own moves are remembered
  const MAX_DROP = 120;  // raise for more mistakes, lower for fewer
  const MIN_RATING = 1300;
  // per level: how far below the best move it may go (100 = one pawn) and how long it thinks
  const LEVELS = { 1500: { drop: 220, ms: 120 }, 2000: { drop: 70, ms: 700 }, 2500: { drop: 35, ms: 1000 }, 3200: { drop: 12, ms: 2000 } };
  let data = null, loading = null, eng = null;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}

  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const keyOf = p => hash(p.turn + p.b.map(r => r.map(q => q || '.').join('')).join('') + ['wK','wQ','bK','bQ'].map(k => p.cast[k] ? 1 : 0).join(''));
  const phase = ply => ply < 20 ? 0 : ply < 60 ? 1 : 2;

  // "Nbd7", "exd5", "O-O" ... -> {fr,fc,tr,tc,pr,t}
  function parse(pos, s) {
    s = s.replace(/[+#!?]/g, '');
    const side = pos.turn;
    let t, tr, tc, pr, from = '';
    if (s[0] === 'O') { t = 'K'; tr = side === 'w' ? 7 : 0; tc = s === 'O-O' ? 6 : 2; from = 'e'; }
    else {
      const m = s.match(/^([KQRBN])?([a-h]?[1-8]?)x?([a-h])([1-8])(?:=([QRBN]))?$/);
      if (!m) return null;
      t = m[1] || 'P'; from = m[2]; tc = FL.indexOf(m[3]); tr = 8 - m[4]; pr = m[5];
    }
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      if (pos.b[r][c] !== side + t) continue;
      if ([...from].some(ch => ch >= 'a' ? FL[c] !== ch : 8 - r !== +ch)) continue;
      if (has(legal(pos, r, c), tr, tc)) return { fr: r, fc: c, tr, tc, pr, t };
    }
    return null;
  }
  const uci = m => FL[m.fc] + (8 - m.fr) + FL[m.tc] + (8 - m.tr) + (m.pr ? m.pr.toLowerCase() : '');

  function learn(out, g) {
    const white = g.white.username.toLowerCase() === USER.toLowerCase();
    const me = white ? 'w' : 'b';
    const moves = g.pgn.split(/\n\n/).slice(1).join(' ')
      .replace(/\{[^}]*\}/g, ' ').replace(/\d+\.+/g, ' ').replace(/(1-0|0-1|1\/2-1\/2|\*)\s*$/, '')
      .split(/\s+/).filter(Boolean);
    let pos = startPos();
    for (let ply = 0; ply < Math.min(moves.length, 80); ply++) {
      const m = parse(pos, moves[ply]);
      if (!m) break;
      const np = mv(pos, m.fr, m.fc, m.tr, m.tc, m.pr);
      if (pos.turn === me) {
        if (ply < BOOK_PLIES) { const e = out.book[keyOf(pos)] ||= {}, u = uci(m); e[u] = (e[u] || 0) + 1; }
        const h = out.habits[phase(ply)];
        h.n++; h[m.t]++; if (np.cap) h.cap++; if (/\+|#/.test(moves[ply])) h.chk++;
      }
      pos = np;
    }
    out.count++;
    out.rating += (white ? g.white : g.black).rating;
  }

  async function build(say) {
    const get = async url => { const r = await fetch(url); if (!r.ok) throw Error('Chess.com ' + r.status); return r.json(); };
    const { archives } = await get('https://api.chess.com/pub/player/' + USER.toLowerCase() + '/games/archives');
    const out = { built: Date.now(), count: 0, rating: 0, book: {},
      habits: [0, 1, 2].map(() => ({ n: 0, P: 0, N: 0, B: 0, R: 0, Q: 0, K: 0, cap: 0, chk: 0 })) };
    for (let i = archives.length - 1; i >= 0; i--) {
      const { games } = await get(archives[i]); // one month at a time, newest first
      for (const g of games.reverse()) {
        if (g.rules !== 'chess' || !['blitz', 'bullet'].includes(g.time_class) || !g.pgn || /\[SetUp "1"\]/.test(g.pgn)) continue;
        const white = g.white.username.toLowerCase() === USER.toLowerCase();
        const mine = white ? g.white : g.black, opp = white ? g.black : g.white;
        if (mine.rating < MIN_RATING) continue; // skip games from when you were weaker
        if (mine.rating - opp.rating >= GAP) continue;
        // Past the newest WANT games, only bullet games against stronger players still count.
        if (out.count >= WANT && !(g.time_class === 'bullet' && opp.rating - mine.rating >= GAP)) continue;
        learn(out, g);
        if (out.count % 20 === 0) { say('Learning your games… ' + out.count); await new Promise(r => setTimeout(r)); }
      }
    }
    if (!out.count) throw Error('no games found');
    out.rating = Math.round(out.rating / out.count);
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) {}
    return out;
  }

  // Loads the saved bot, refreshing it from Chess.com once a day.
  function ready(say = () => {}) {
    if (data && Date.now() - data.built < 864e5) return Promise.resolve(data);
    loading ||= build(say).then(d => data = d, e => { if (data) return data; throw e; }).finally(() => loading = null);
    return loading;
  }

  // Ask Stockfish for its 8 best moves with their scores.
  function candidates(ms) {
    return new Promise(done => {
      eng?.terminate();
      eng = window.sfWorker();
      const found = [];
      eng.onmessage = e => {
        const l = typeof e.data === 'string' ? e.data : '';
        const m = l.match(/ multipv (\d+) .*?score (cp|mate) (-?\d+).* pv (\S+)/);
        if (m) found[m[1] - 1] = { u: m[4], cp: m[2] === 'cp' ? +m[3] : (m[3] > 0 ? 10000 - m[3] * 10 : -10000 - m[3] * 10) };
        if (l.startsWith('bestmove')) { eng.terminate(); eng = null; done(found.filter(Boolean)); }
      };
      eng.postMessage('uci');
      eng.postMessage('setoption name MultiPV value 8');
      eng.postMessage('position startpos' + (U.length ? ' moves ' + U.join(' ') : ''));
      eng.postMessage('go movetime ' + ms);
    });
  }

  function weighted(list) {
    let x = Math.random() * list.reduce((a, b) => a + b[1], 0);
    for (const [u, w] of list) if ((x -= w) <= 0) return u;
    return list[0][0];
  }

  async function move() {
    const pos = cur(), gen = GEN, ply = U.length;
    const stale = () => gen !== GEN || cur() !== pos || over || window.paused || !bot || pos.turn !== cpu || !window.meBot;
    await ready();
    if (stale()) return;
    const elo = window.meElo || 1500, level = LEVELS[elo];
    let u;
    const known = data.book[keyOf(pos)];
    const seen = known ? Object.values(known).reduce((a, b) => a + b, 0) : 0;
    const trusted = known && (ply < 16 || seen > 1);
    // At 1500 it simply repeats your move. Stronger levels check it with Stockfish first.
    if (trusted && elo === 1500 && ply < 10) u = weighted(Object.entries(known));
    else {
      const list = await candidates(level.ms);
      if (stale() || !list.length) return;
      // At 1500, give a short forced mate an extra chance, more so when it starts with a sacrifice.
      if (elo === 1500 && list[0].cp >= 9960) {
        const u0 = list[0].u, np = mv(pos, 8 - u0[1], FL.indexOf(u0[0]), 8 - u0[3], FL.indexOf(u0[2]), u0[4]?.toUpperCase());
        const sacrifice = attacked(np.b, 8 - u0[3], FL.indexOf(u0[2]), np.turn);
        if (Math.random() < (sacrifice ? .75 : .6)) { play(8 - u0[1], FL.indexOf(u0[0]), 8 - u0[3], FL.indexOf(u0[2]), u0[4]?.toUpperCase()); return; }
      }
      const sound = list.filter(c => list[0].cp - c.cp <= level.drop);
      const mine = trusted ? sound.filter(c => known[c.u]).map(c => [c.u, known[c.u]]) : [];
      if (mine.length) u = weighted(mine);
      else {
      const h = data.habits[phase(ply)], n = h.n || 1;
      // Smaller number = sticks closer to the best move.
      const loose = elo === 1500 ? Math.max(60, Math.min(100, (2200 - data.rating) / 8)) : level.drop / 3;
      u = weighted(sound.map(c => {
        const fc = FL.indexOf(c.u[0]), fr = 8 - c.u[1], tc = FL.indexOf(c.u[2]), tr = 8 - c.u[3];
        const np = mv(pos, fr, fc, tr, tc, c.u[4]?.toUpperCase());
        let w = Math.exp((c.cp - list[0].cp) / loose) * (h[pos.b[fr][fc][1]] / n + .05);
        if (np.cap) w *= .5 + 2 * h.cap / n;
        if (inCheck(np.b, np.turn)) w *= .5 + 6 * h.chk / n;
        return [c.u, w + 1e-9];
      }));
      }
    }
    play(8 - u[1], FL.indexOf(u[0]), 8 - u[3], FL.indexOf(u[2]), u[4]?.toUpperCase());
  }

  const stockfishMove = botMove;
  botMove = function () {
    // Think for a human amount of time: longer in longer games, quicker when low on the clock.
    const tc = window.botTc || 0, pos = cur(), gen = GEN;
    let wait = (.3 + Math.random()) * (tc ? Math.min(5, Math.max(.8, tc / 120)) : .9) * 1000;
    if (U.length < 10) wait /= 2;
    if (tc && window.botLeft) wait = Math.min(wait, window.botLeft(cpu) / 30);
    clearTimeout(botT);
    botT = setTimeout(() => {
      if (gen !== GEN || cur() !== pos || over || window.paused) return;
      if (!window.meBot) return stockfishMove();
      move().catch(e => { console.error(e); alert('Your bot couldn’t load: ' + e.message); });
    }, wait);
  };

  window.meElo ||= 1500;
  window.meTag = elo => elo >= 3200 ? ['GM', 'gm'] : elo >= 2000 ? ['COACH', 'coach'] : ['BOT', 'ai'];

  window.mePic = elo => 'img/bot-floppa-' + (elo >= 3200 ? 'gm' : elo >= 2000 ? 'coach' : '1500') + '.jpg';

  window.ME = { ready, info: () => data, first: () => Object.entries(data?.book[keyOf(startPos())] || {}).sort((a, b) => b[1] - a[1])[0]?.[0] };
})();
