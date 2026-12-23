// Phone layout: top bar and bottom toolbar. They drive the existing buttons. Load last.
(() => {
  const $ = id => document.getElementById(id);
  const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const top = document.createElement('header'), bar = document.createElement('nav');
  top.id = 'm-top'; bar.id = 'm-bar';
  top.innerHTML = `<button id="m-back" aria-label="Back">${icon('M15 5l-7 7 7 7')}</button><b id="m-title"></b>
    <button id="m-set" aria-label="Settings">${icon('M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6')}</button>`;
  bar.innerHTML = `<button id="m-menu">${icon('M4 6h16M4 12h16M4 18h16')}<small>Menu</small></button>
    <button id="m-resign">${icon('M5 21V4h13l-3 4.5 3 4.5H5')}<small>Resign</small></button>
    <button id="m-draw"><span>½</span><small>Draw</small></button>
    <button id="m-undo">${icon('M9 7L4 12l5 5M4 12h10a6 6 0 016 6')}<small>Undo</small></button>
    <button id="m-new">${icon('M12 5v14M5 12h14')}<small>New</small></button>`;
  document.body.append(top, bar);

  const side = $('side');
  const tap = (id, run) => $(id).addEventListener('click', e => { e.stopPropagation(); run(); });
  tap('m-menu', () => side.classList.add('open'));
  tap('m-set', () => $('nv-set').click());
  tap('m-resign', () => $('resign').click());
  tap('m-draw', () => $('draw').click());
  tap('m-undo', () => $('undo').click());
  // A game in progress needs a second tap.
  let armed;
  const label = () => $('m-new').querySelector('small');
  const disarm = () => { clearTimeout(armed); armed = null; label().textContent = 'New'; };
  tap('m-new', () => {
    if (U.length && !over && !armed) { label().textContent = 'Confirm?'; armed = setTimeout(disarm, 3000); return; }
    disarm(); $('new').click();
  });
  tap('m-back', () => {
    if (setup) window.closeLobby();
    else if (net) location.hash = 'online';
    else if (bot) location.hash = 'bots';
    else side.classList.add('open');
  });
  // Tapping outside the menu closes it.
  document.addEventListener('click', e => { if (!side.contains(e.target)) side.classList.remove('open'); });

  const sync = () => {
    $('m-title').textContent = setup ? (location.hash === '#online' ? 'Play online' : 'Play bots')
      : net ? 'Online game' : bot ? 'Play against computer' : 'Play a friend';
  };
  new MutationObserver(() => $('m-resign').querySelector('small').textContent = $('resign').textContent)
    .observe($('resign'), { childList: true });
  const base = render;
  render = function () { base(); sync(); };
  sync();
})();
