// Accounts and profile pages. Load after pages.js and social.js, before lobby.js.
(() => {
  const editor = window.PAGES['#profile'], friendsPage = window.PAGES['#social'];
  const A = window.account = { user: null, clientId: '' };
  const post = (path, body) => fetch(path, { method: 'POST', body: JSON.stringify(body || {}) });
  const read = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const jpg = p => /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p) ? p : '';
  const avatar = (pic, name, cls = '') => jpg(pic) ? `<img class="pr-av ${cls}" src="${pic}" alt="${esc(name)}">` : `<span class="pr-av ${cls}">${esc(name[0].toUpperCase())}</span>`;

  // What this browser knows about you, in the shape the server stores.
  function local() {
    let pz = {}, colors = null;
    try { pz = JSON.parse(read('puzzleState')) || {}; } catch (e) {}
    try { colors = JSON.parse(read('boardCustom')); } catch (e) {}
    const games = GameHistory.list().filter(g => g.result !== '*').slice(0, 30);
    const days = [...(pz.days || []), ...games.map(g => new Date(g.started).toLocaleDateString('en-CA'))];
    return { games, days, rating: pz.r || 0, solved: pz.n || 0, log: pz.log || [], pic: window.myProfile().pic,
      pieces: document.documentElement.dataset.set, board: document.documentElement.dataset.board || '', colors };
  }
  let sent = '';
  function publish() {
    if (!A.user?.username) return;
    const body = JSON.stringify(local());
    if (body !== sent) fetch('/auth/save', { method: 'POST', body }).then(r => { if (r.ok) sent = body; }).catch(() => {});
  }
  setInterval(publish, 20000);

  function streak(days) {
    const set = new Set(days), d = new Date(), key = () => d.toLocaleDateString('en-CA');
    if (!set.has(key())) d.setDate(d.getDate() - 1); // today can still be played
    let n = 0;
    while (set.has(key())) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function spark(log = []) {
    if (log.length < 2) return '';
    const lo = Math.min(...log), span = Math.max(...log) - lo || 1;
    const pts = log.map((v, i) => `${i / (log.length - 1) * 200},${40 - (v - lo) / span * 34}`).join(' ');
    return `<svg viewBox="0 0 200 44" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
  }

  function render(box, p, mine) {
    const d = p.data, name = p.username, board = d.board === 'custom' && d.colors;
    const friendGrid = !A.user ? '<p>Sign in to see friends.</p>' : !p.friends?.length ? '<p>No friends yet.</p>'
      : `<div class="pr-friends">${p.friends.map(f => `<a href="#u/${esc(f.username)}" title="${esc(f.username)}">${avatar(f.pic, f.username, f.online ? 'on' : '')}</a>`).join('')}</div>`;
    box.innerHTML = `<div class="pr">
      <section class="pr-card pr-head">${avatar(d.pic, name, 'big')}<div><h2>${esc(name)}</h2>
        <p>${p.joined ? `<b>${new Date(p.joined).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}</b> Joined` : 'Guest, not signed in'}
        ${p.friends ? ` · <b>${p.friends.length}</b> Friends` : ''}${p.joined ? ` · <b>${p.views}</b> Views` : ''}</p></div>
        ${mine ? '<button class="pr-edit">Edit profile</button>' : ''}</section>
      <div class="pr-editor" hidden></div>
      <nav class="pr-tabs">${['Overview', 'Games', ...(A.user ? ['Friends'] : [])].map((t, i) => `<button aria-pressed="${!i}">${t}</button>`).join('')}</nav>
      <div class="pr-cols"><div>
        <section class="pr-card pr-rating"><img src="img/ui/crown.png" alt=""><span>Puzzles<b>${d.rating || 0}</b></span>${spark(d.log)}</section>
        <section class="pr-card pr-games"><h3>Game history <i>(${d.games.length})</i></h3><div class="pr-scroll"><table>
          <tr><th>Players</th><th>Result</th><th>Accuracy</th><th>Moves</th><th>Date</th><th></th></tr></table></div>
          ${d.games.length ? '' : '<p>No finished games yet.</p>'}</section>
      </div><aside>
        <section class="pr-card pr-streak"><b>${streak(d.days)} Day Streak</b></section>
        <section class="pr-card pr-theme"><span>${mine ? 'Your theme' : 'Theme'}</span><div data-set="${d.pieces}">${['wQ', 'wB', 'bP', 'wK', 'wN', 'bR'].map((k, i) =>
          `<i class="sq ${(i + (i > 2)) % 2 ? 'd' : 'l'}"${board ? ` style="background:${d.colors[(i + (i > 2)) % 2]}"` : ''}><i class="pc ${k}"></i></i>`).join('')}</div></section>
        <section class="pr-card pr-fr"><h3>Friends ${p.friends ? `<i>${p.friends.length}</i>` : ''}</h3>${friendGrid}
          ${mine && A.user ? '<a class="pr-manage" href="#social">Add or message friends</a>' : ''}</section>
      </aside></div></div>`;
    const table = box.querySelector('table');
    for (const g of d.games) {
      const them = g.mode === '2p' ? 'Friend' : g.mode === 'online' ? g.opp || 'Opponent' : g.vsMe ? 'FloppaBoii bot' : `Stockfish ${g.elo}`;
      const white = g.mode === '2p' || g.me !== 'b' ? [name, them] : [them, name];
      const [w, b] = g.result === '1-0' ? [1, 0] : g.result === '0-1' ? [0, 1] : ['½', '½'];
      const tr = table.insertRow();
      tr.innerHTML = `<td>□ ${esc(white[0])}<br>■ ${esc(white[1])}</td><td>${w}<br>${b}</td><td>${g.acc ? g.acc.join('<br>') : '–'}</td>
        <td>${Math.ceil(g.moves.length / 2)}</td><td>${new Date(g.started).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</td><td><button>Review</button></td>`;
      tr.querySelector('button').onclick = () => GameHistory.open(g);
    }
    const tabs = box.querySelectorAll('.pr-tabs button');
    tabs.forEach(t => t.onclick = () => {
      box.querySelector('.pr').dataset.tab = t.textContent;
      tabs.forEach(x => x.setAttribute('aria-pressed', x === t));
    });
    if (mine) box.querySelector('.pr-edit').onclick = () => {
      const el = box.querySelector('.pr-editor');
      if (!el.hidden) return window.PAGES['#profile'](box);
      el.hidden = false;
      editor(el);
      if (A.user) el.querySelector('#pf-name').closest('.pr-editor').classList.add('signed');
      el.insertAdjacentHTML('beforeend', '<div id="acct-box"></div>');
      signIn(el.querySelector('#acct-box'));
    };
    if (mine && !A.user) signIn(box.querySelector('.pr-head').appendChild(document.createElement('div')));
  }

  async function show(box, username, mine) {
    box.innerHTML = '<div class="pr"><p>Loading…</p></div>';
    const hash = location.hash;
    try {
      const res = await fetch('/auth/profile?u=' + encodeURIComponent(username));
      if (location.hash !== hash) return;
      if (res.status === 404) return box.innerHTML = '<div class="pr"><p>No player with that name.</p></div>';
      const p = await res.json();
      render(box, p, mine);
    } catch (e) { box.innerHTML = '<div class="pr"><p>Couldn’t load this profile. Check your connection.</p></div>'; }
  }
  window.PAGES['#profile'] = async box => {
    await ready;
    if (location.hash !== '#profile') return;
    if (!A.user?.username) return render(box, { username: window.myProfile().name, data: local() }, true);
    publish();
    show(box, A.user.username, true);
  };
  window.PAGES['#u'] = async box => {
    await ready;
    const name = location.hash.slice(3);
    show(box, name, name.toLowerCase() === A.user?.username.toLowerCase());
  };
  window.PAGES['#social'] = async box => {
    await ready;
    if (location.hash !== '#social') return;
    if (A.user) return friendsPage(box);
    box.innerHTML = '<h2>Friends</h2><p>Sign in with Google to add friends and chat. You can still play a friend by sending a link.</p><button class="lb-go">Sign in</button><button class="lb-menu">Send a link to play</button>';
    box.querySelector('.lb-go').onclick = () => { location.hash = 'profile'; };
    box.querySelector('.lb-menu').onclick = () => window.social.invite(null);
  };

  let gsi;
  const script = () => gsi ||= new Promise((done, fail) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.onload = done;
    s.onerror = () => { gsi = null; s.remove(); fail(); };
    document.head.append(s);
  });
  const signOut = async () => {
    await post('/auth/logout');
    try { localStorage.removeItem('chessSocialId'); } catch (e) {}
    location.reload();
  };
  async function signIn(el) {
    if (A.user) {
      el.innerHTML = '<button class="lb-menu">Sign out</button>';
      el.firstChild.onclick = signOut;
      return;
    }
    if (!A.clientId) return el.textContent = 'Google sign-in isn’t available right now.';
    try {
      await script();
      google.accounts.id.initialize({ client_id: A.clientId, callback: async ({ credential }) => {
        const res = await post('/auth/google', { credential, social: read('chessSocialId') });
        if (!res.ok) return el.textContent = 'Google sign-in failed. Reload and try again.';
        location.reload();
      } });
      google.accounts.id.renderButton(el, { theme: 'filled_black', shape: 'pill', text: 'signin_with', width: 250 });
    } catch (e) { el.textContent = 'Couldn’t reach Google. Reload to try again.'; }
  }

  // First sign-in: a username is required before anything else.
  function chooseName() {
    const m = document.createElement('div');
    m.className = 'mdl ch pr-pick';
    m.innerHTML = '<div class="card"><h2>Choose your username</h2><p>3 to 16 letters, numbers, _ or -. It can’t be changed later.</p><input maxlength="16" autocomplete="off" aria-label="Username"><p role="status"></p><button class="go">Confirm</button><button>Sign out</button></div>';
    const [ok, out] = m.querySelectorAll('button'), input = m.querySelector('input'), msg = m.querySelector('[role=status]');
    m.onclick = m.onkeydown = e => e.stopPropagation();
    ok.onclick = async () => {
      const res = await post('/auth/username', { username: input.value.trim() });
      if (res.ok) return location.reload();
      msg.textContent = await res.text();
    };
    out.onclick = signOut;
    document.body.append(m);
    input.focus();
  }

  // The profile covers the area beside the sidebar, whatever its width.
  const side = () => document.documentElement.style.setProperty('--prl', (document.getElementById('main')?.getBoundingClientRect().left || 0) + 'px');
  addEventListener('resize', side); addEventListener('hashchange', side); side();

  const ready = fetch('/auth/me').then(r => r.json()).then(({ clientId, user }) => {
    A.clientId = clientId; A.user = user;
    if (user && !user.username) return chooseName();
    const nameNow = window.myProfile().name;
    document.querySelector('#nv-acct .who b').textContent = nameNow;
    if (!window.myProfile().pic) document.querySelector('#nv-acct .av').textContent = nameNow[0].toUpperCase();
    document.querySelector('#nv-acct .who small').textContent = user ? 'Signed in' : 'Guest profile';
    window.updateCards?.();
    if (user) { window.social.start(); publish(); }
  }).catch(() => {});
})();
