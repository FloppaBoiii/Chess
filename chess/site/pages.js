// Profile (#profile) and game history (#history) pages. Load before lobby.js.
(() => {
  const $ = id => document.getElementById(id);
  const KEY = 'chessName';
  const acct = $('nv-acct'), hist = $('nv-hist');

  window.myProfile = () => ({ name: saved, pic });
  const apply = name => {
    acct.querySelector('.who b').textContent = name || 'Guest';
    const av = acct.querySelector('.av');
    av.textContent = pic ? '' : (name || 'G')[0].toUpperCase();
    av.style.background = pic ? `url("${pic}") center/cover` : '';
    window.updateCards?.();
    window.net?.act?.({ profile: window.myProfile() });
  };
  const PIC = 'chessPic', WALL = 'chessWall';
  const read = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const store = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); return true; } catch (e) { return false; } };
  let pic = read(PIC);

  // Shrink a chosen image before keeping it. square: crop to a square avatar.
  async function shrink(file, max, square) {
    const img = new Image(), url = URL.createObjectURL(file);
    try { img.src = url; await img.decode(); } finally { URL.revokeObjectURL(url); }
    const sw = square ? Math.min(img.width, img.height) : img.width, sh = square ? sw : img.height;
    const k = square ? max / sw : Math.min(1, max / Math.max(sw, sh));
    const c = document.createElement('canvas');
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    c.getContext('2d').drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .82);
  }

  const wallStyle = document.head.appendChild(document.createElement('style'));
  const wallpaper = data => document.documentElement.style[data ? 'setProperty' : 'removeProperty']('--wall', data ? `url("${data}")` : '') + (wallStyle.textContent = data
    ? `html:root:root body{background:linear-gradient(rgba(5,10,5,.25),rgba(5,10,5,.45)),url("${data}") center/cover fixed!important}` : '');
  wallpaper(read(WALL));

  // The Settings window: replace the "coming soon" background choice.
  $('nv-set').addEventListener('click', () => setTimeout(() => {
    const label = [...$('mbody').querySelectorAll('label.look')].find(l => l.textContent.startsWith('Background'));
    if (!label) return;
    label.innerHTML = 'Background<input type="file" accept="image/*"><button type="button">Use theme default</button><small role="status"></small>';
    const [input, reset] = label.querySelectorAll('input,button'), msg = label.querySelector('small');
    input.onchange = async () => {
      if (!input.files[0]) return;
      try {
        const data = await shrink(input.files[0], 1600);
        wallpaper(data);
        msg.textContent = store(WALL, data) ? 'Saved.' : 'Too big to save: it lasts until you close the page.';
      } catch (e) { msg.textContent = 'That image could not be opened.'; }
    };
    reset.onclick = () => { wallpaper(''); store(WALL, ''); input.value = ''; msg.textContent = ''; };
  }));

  let saved = '';
  saved = read(KEY);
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
      <button class="lb-go">Save</button><label for="pf-pic">Profile picture</label><input id="pf-pic" type="file" accept="image/*">
      <button id="pf-nopic">Remove picture</button>
      <p id="pf-msg" role="status">Kept in this browser. Online opponents see your name and picture.</p>`;
    const input = $('pf-name');
    input.value = saved;
    const save = () => {
      saved = input.value.trim();
      apply(saved);
      try { localStorage.setItem(KEY, saved); $('pf-msg').textContent = 'Saved.'; }
      catch (e) { $('pf-msg').textContent = 'Your browser is blocking storage, so this lasts until you close the page.'; }
    };
    box.querySelector('.lb-go').onclick = save;
    const setPic = data => {
      pic = data;
      $('pf-msg').textContent = store(PIC, data) ? 'Saved.' : 'Your browser is blocking storage.';
      apply(saved);
    };
    $('pf-pic').onchange = async e => {
      if (!e.target.files[0]) return;
      try { setPic(await shrink(e.target.files[0], 96, true)); }
      catch (err) { $('pf-msg').textContent = 'That image could not be opened.'; }
    };
    $('pf-nopic').onclick = () => { $('pf-pic').value = ''; setPic(''); };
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
