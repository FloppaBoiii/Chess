// Phone layout: top bar, bottom bar and a "more" sheet. They drive the existing buttons. Load last.
(() => {
  const $ = id => document.getElementById(id);
  const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const top = document.createElement('header'), bar = document.createElement('nav'), sheet = document.createElement('div');
  top.id = 'm-top'; bar.id = 'm-bar'; sheet.id = 'm-sheet'; sheet.hidden = true;
  top.innerHTML = `<button id="m-exit" aria-label="Exit">${icon('M14 4H5v16h9M10 12h11M17 8l4 4-4 4')}</button><b id="m-title"></b>
    <button id="m-more" aria-label="More">${icon('M5 12h.01M12 12h.01M19 12h.01')}</button>`;
  bar.innerHTML = `<button id="m-menu" aria-label="Menu">${icon('M4 6h16M4 12h16M4 18h16')}</button>
    <div class="m-pill" id="m-acts"><button id="m-resign" aria-label="Resign">${icon('M5 21V4h13l-3 4.5 3 4.5H5')}</button>
      <button id="m-draw" aria-label="Offer draw">½</button></div>
    <div class="m-pill"><button id="m-prev" aria-label="Previous move">${icon('M15 5l-7 7 7 7')}</button>
      <button id="m-next" aria-label="Next move">${icon('M9 5l7 7-7 7')}</button></div>`;
  sheet.innerHTML = `<button data-do="back">Back to game</button><button data-do="chat">Live chat <i class="badge" hidden></i></button><button data-do="new">New game</button><button data-do="undo">Undo move</button>
    <button data-do="nv-set">Settings</button><button data-do="nv-pgn">Export PGN</button>
    <small>Engine: <a href="https://stockfishchess.org">Stockfish 18</a> via Stockfish.js, GPLv3</small>`;
  document.body.append(top, bar, sheet);

  const side = $('side'), arrows = $('nav').querySelectorAll('button');
  const tap = (id, run) => $(id).addEventListener('click', e => { e.stopPropagation(); run(e); });
  tap('m-menu', () => side.classList.add('open'));
  tap('m-more', () => sheet.hidden = !sheet.hidden);
  tap('m-draw', () => $('draw').click());
  tap('m-prev', () => arrows[1].click());
  tap('m-next', () => arrows[2].click());
  tap('m-resign', () => $('resign').click());
  new MutationObserver(() => $('m-resign').innerHTML = $('resign').textContent === 'Resign'
    ? icon('M5 21V4h13l-3 4.5 3 4.5H5') : 'Sure?').observe($('resign'), { childList: true });

  // Top left: the menu on setup pages, leave during a game.
  tap('m-exit', () => setup ? (location.hash = 'home') : window.leaveGame());
  sheet.addEventListener('click', e => {
    e.stopPropagation();
    const id = e.target.dataset.do;
    if (!id) return;
    sheet.hidden = true;
    if (id === 'chat') window.openChat(); else if (id === 'back') window.closeLobby(); else $(id)?.click();
  });
  // Tapping elsewhere closes the menu and the sheet.
  document.addEventListener('click', e => {
    sheet.hidden = true;
    if (!side.contains(e.target)) side.classList.remove('open');
  });

  const TITLES = { '#bots': 'Play bots', '#online': 'Play online', '#profile': 'Profile', '#history': 'Game history', '#social': 'Friends', '#watch': 'Watch' };
  const exitIcon = $('m-exit').innerHTML;
  const sync = () => {
    $('m-title').textContent = setup ? TITLES[location.hash] || ''
      : net ? 'Online · ' + (net.tc ? net.tc / 60 + ' min' : 'Unlimited') : window.puzzling ? 'Puzzles' : bot ? 'Computer · Unlimited' : 'Friend · Unlimited';
    $('m-exit').innerHTML = setup ? icon('M4 6h16M4 12h16M4 18h16') : exitIcon;
    $('m-exit').setAttribute('aria-label', setup ? 'Menu' : 'Exit');
    const show = (d, on) => sheet.querySelector(`[data-do="${d}"]`).hidden = !on;
    show('back', setup && U.length && !over); show('new', !setup); show('chat', !setup && !!net && !net.watching); show('undo', !setup && !net);
  };
  $('m-more').insertAdjacentHTML('beforeend', '<i class="badge" hidden></i>');
  window.chatBadge = n => document.querySelectorAll('.badge').forEach(b => { b.textContent = n; b.hidden = !n; });
  const base = render;
  render = function () { base(); sync(); };
  sync();
})();
