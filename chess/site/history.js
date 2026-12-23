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
    if (!U.length) { // every move was undone
      if (id) remove(id);
      return;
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
      mode: bot ? 'cpu' : '2p',
      elo: bot ? SF.elo : null,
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
    bot = g.mode === 'cpu'; started = true; window.closeLobby?.();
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
    const who = g.mode === 'cpu' ? 'vs Computer (' + (g.elo >= 3200 ? 'Max' : g.elo) + ')' : '2 players';
    const res = { '1-0': 'White won', '0-1': 'Black won', '1/2-1/2': 'Draw', '*': 'Unfinished' }[g.result];
    const n = Math.ceil(g.moves.length / 2);
    return '<b>' + res + '</b> · ' + who + '<br><small>' + new Date(g.started).toLocaleString() +
      ' · ' + n + (n === 1 ? ' move' : ' moves') + '</small>';
  };

  function show() {
    closeSide();
    openModal('<h2>Game history</h2><div id="ghist"></div>');
    const box = document.getElementById('ghist'), games = list();
    if (!games.length) { box.textContent = 'No saved games yet. Make a move and it will show up here.'; return; }
    for (const g of games) {
      const row = document.createElement('div'), view = document.createElement('button'), del = document.createElement('button');
      row.className = 'gh';
      view.className = 'gh-open'; view.innerHTML = label(g); view.onclick = () => open(g);
      del.textContent = 'Delete'; del.setAttribute('aria-label', 'Delete this game');
      del.onclick = () => { if (g.id === id) id = null; remove(g.id); show(); };
      row.append(view, del);
      box.appendChild(row);
    }
  }

  const css = document.createElement('style');
  css.textContent = '#ghist{max-height:60vh;overflow:auto}.gh{display:flex;gap:6px;margin:6px 0}.gh-open{flex:1;text-align:left}';
  document.head.appendChild(css);
  const btn = document.getElementById('nv-hist');
  btn.classList.remove('soon');
  btn.querySelector('i')?.remove(); // the "Soon" tag
  btn.onclick = show;
})();
