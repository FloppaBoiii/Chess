// Profile (#profile) and game history (#history) pages. Load before lobby.js.
(() => {
  const $ = id => document.getElementById(id);
  const KEY = 'chessName';
  const acct = $('nv-acct'), hist = $('nv-hist');

  const apply = name => {
    acct.querySelector('.who b').textContent = name || 'Guest';
    acct.querySelector('.av').textContent = (name || 'G')[0].toUpperCase();
  };
  let saved = '';
  try { saved = localStorage.getItem(KEY) || ''; } catch (e) {}
  apply(saved);
  acct.querySelector('.who small').textContent = 'Guest profile';

  hist.classList.remove('soon');
  hist.querySelector('i')?.remove();
  $('nv-pgn').before(hist);

  const go = hash => () => {
    closeSide();
    if (location.hash === hash) dispatchEvent(new Event('hashchange')); else location.hash = hash;
  };
  acct.onclick = go('#profile');
  hist.onclick = go('#history');

  function profile(box) {
    box.innerHTML = `<h2>Profile</h2><label for="pf-name">Username</label>
      <input id="pf-name" maxlength="16" autocomplete="off" placeholder="Guest">
      <button class="lb-go">Save</button><p id="pf-msg" role="status">Saved in this browser only.</p>`;
    const input = $('pf-name');
    input.value = saved;
    const save = () => {
      saved = input.value.trim();
      apply(saved);
      try { localStorage.setItem(KEY, saved); $('pf-msg').textContent = 'Saved.'; }
      catch (e) { $('pf-msg').textContent = 'Your browser is blocking storage, so this lasts until you close the page.'; }
    };
    box.querySelector('.lb-go').onclick = save;
    input.onkeydown = e => { if (e.key === 'Enter') save(); };
  }

  function history(box) {
    box.innerHTML = '<h2>Game history</h2><div id="ghist"></div>';
    const list = $('ghist'), games = GameHistory.list();
    if (!games.length) list.textContent = 'No saved games yet. Make a move and it will show up here.';
    for (const g of games) {
      const row = document.createElement('div'), view = document.createElement('button'), del = document.createElement('button');
      row.className = 'gh';
      view.className = 'gh-open'; view.innerHTML = GameHistory.label(g); view.onclick = () => GameHistory.open(g);
      del.textContent = '×'; del.setAttribute('aria-label', 'Delete this game');
      del.onclick = () => { GameHistory.remove(g.id); history(box); };
      row.append(view, del);
      list.appendChild(row);
    }
  }

  window.PAGES = { '#profile': profile, '#history': history };
})();
