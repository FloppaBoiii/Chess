// Saves every game in this browser (localStorage). Load after app.js.
(() => {
  const KEY = 'chessGames', MAX = 500;
  let id = null, started = 0; // the game on the board; set on its first move

  const list = () => {
    try {
      const a = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  };

  const write = games => {
    games = games.slice(0, MAX);
    while (true) {
      try { localStorage.setItem(KEY, JSON.stringify(games)); return true; }
      catch (e) {
        if (games.length <= 1) return false; // storage blocked or full
        games.pop();                         // drop the oldest and retry
      }
    }
  };

  const remove = gameId => write(list().filter(g => g.id !== gameId));

  function save() {
    if (window.puzzling) return;
    if (net?.watching) return; // spectated games aren't yours
    if (!U.length) { // every move was undone
      if (id) remove(id);
      return;
    }
    const room = net && new URLSearchParams(location.search).get('room');
    if (room) { // one entry per online game, even after a reconnect
      id = 'net-' + room;
      started = list().find(g => g.id === id)?.started || started || Date.now();
    }
    if (!id) {
      started = Date.now();
      id = started.toString(36) + Math.random().toString(36).slice(2, 7);
    }
    let result = '*', reason = null; // '*' = unfinished
    if (end) {
      result = end.winner ? (end.winner === 'w' ? '1-0' : '0-1') : '1/2-1/2';
      reason = end.reason;
    }
    const game = {
      id, started, updated: Date.now(),
      mode: net ? 'online' : bot ? 'cpu' : '2p',
      opp: net?.opp?.name || list().find(g => g.id === id)?.opp, me: bot && !net ? (cpu === 'w' ? 'b' : 'w') : mySide(),
      elo: bot ? SF.elo : null,
      vsMe: bot && !!window.meBot,
      meElo: window.meElo,
      cpu: bot ? cpu : null,
      moves: U.slice(), // e.g. "e2e4", "e7e8q" (for replaying)
      san: S.slice(),   // e.g. "e4", "Nf3" (for displaying)
      result, reason
    };
    write([game, ...list().filter(g => g.id !== id)]);
  }

  // app.js calls these by name, so wrapping them catches every move and new game.
  const basePlay = play, baseInit = init;
  play = function (...args) { basePlay(...args); save(); };
  init = function () { id = null; baseInit(); };
  document.getElementById('undo').addEventListener('click', save);

  // Resignations, draws and timeouts end a game without a move, so save then too.
  const baseRender = render;
  let finished = null;
  render = function (...a) { baseRender(...a); if (over && id && finished !== id) { finished = id; save(); } };

  // Game review hands its result back so the history list can show it.
  window.saveAccuracy = (moves, acc) => {
    const games = list(), line = moves.join(' ');
    games.forEach(g => { if (g.moves.join(' ') === line) g.acc = acc; });
    try { localStorage.setItem('chessGames', JSON.stringify(games)); } catch (e) {}
  };

  // A "Review game" button while you replay a game from history.
  const review = document.createElement('button');
  review.id = 'rvb'; review.hidden = true; review.textContent = 'Game review';
  review.onclick = () => window.reviewGame();
  document.body.appendChild(review);
  let replay = null;
  const freshGame = init;
  init = function () { replay = null; freshGame(); };
  const openGame = open;
  open = function (g) { openGame(g); replay = g.result === '*' ? null : GEN; }; // unfinished games can still be resigned
  // Replays and spectating have no resign or draw; replays get one Game review button there instead.
  setInterval(() => {
    const replaying = replay === GEN && !location.hash;
    document.body.classList.toggle('replay', replaying);
    document.body.classList.toggle('watching', !!net?.watching);
    review.hidden = !replaying || !U.length;
    const phone = matchMedia('(max-width:860px)').matches;
    const host = phone ? document.getElementById('m-acts') : document.getElementById('resign')?.parentNode;
    if (host && review.parentNode !== host) host.appendChild(review);
  }, 300);

  // For the history page
  window.GameHistory = {
    save,
    list,                                    // newest first
    get: gameId => list().find(g => g.id === gameId) || null,
    remove,
    clear: () => { id = null; write([]); }
  };

  // ----- Game history button -----
  // Put a saved game back on the board.
  function open(g) {
    closeModal(); leaveOnline(); skipCine(); cancelDrag();
    bot = g.mode === 'cpu'; window.meBot = !!g.vsMe; window.meElo = g.meElo || 1500; started = true; window.botTc = 0; window.closeLobby?.();
    if (bot) { SF.elo = g.elo; cpu = g.cpu || 'b'; }
    init(); // clean board
    for (const m of g.moves) {
      const fc = FL.indexOf(m[0]), fr = 8 - m[1], tc = FL.indexOf(m[2]), tr = 8 - m[3];
      P.push(mv(cur(), fr, fc, tr, tc, m[4] && m[4].toUpperCase()));
      L.push([[fr, fc], [tr, tc]]);
    }
    U = g.moves.slice(); S = g.san.slice();
    over = g.result !== '*';
    end = over ? { winner: { '1-0': 'w', '0-1': 'b' }[g.result] || null, reason: g.reason } : null;
    // Unfinished games continue where they stopped. Finished ones replay from the
    // start, and keep id = null so that Undo can't overwrite the original.
    if (!over) { id = g.id; started = g.started; }
    V = over ? 0 : P.length - 1;
    render();
    if (!over) next(); // lets the computer move if it is its turn
  }

  const label = g => {
    const who = g.mode === 'cpu' ? g.vsMe ? 'vs FloppaBoii bot (' + (g.meElo || 1500) + ')' : 'vs Computer (' + (g.elo >= 3200 ? 'Max' : g.elo) + ')' : g.mode === 'online' ? 'Online' + (g.opp ? ' vs ' + g.opp.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';') : '') : '2 players';
    let res = { '1-0': 'White won', '0-1': 'Black won', '1/2-1/2': 'Draw', '*': 'Unfinished' }[g.result];
    if (g.mode !== '2p' && g.me && (g.result === '1-0' || g.result === '0-1')) res = (g.result === '1-0') === (g.me === 'w') ? 'You won' : 'You lost';
    if (g.reason) res += ' (' + String(g.reason).replace(/[<>&]/g, '') + ')';
    const n = Math.ceil(g.moves.length / 2);
    return '<b>' + res + '</b> · ' + who + '<br><small>' + new Date(g.started).toLocaleString() +
      ' · ' + n + (n === 1 ? ' move' : ' moves') + '</small>';
  };

  Object.assign(window.GameHistory, { open, label });
})();
