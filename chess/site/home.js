// Homepage (#home), the Leave button and page transitions. Load after pages.js, before lobby.js.
(() => {
  const $ = id => document.getElementById(id);
  const home = document.createElement('main');
  home.id = 'home'; home.hidden = true;
  document.body.appendChild(home);
  const leave = document.createElement('button');
  leave.id = 'leave'; leave.textContent = 'Leave ›';
  document.body.appendChild(leave);

  // Slides or fades between pages where the browser can; switches instantly elsewhere.
  let leaving = false;
  window.transition = change => {
    const root = document.documentElement;
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
    root.dataset.nav = leaving ? 'leave' : 'go';
    leaving = false;
    document.startViewTransition(change).finished.finally(() => delete root.dataset.nav);
  };

  let armed;
  window.leaveGame = () => {
    if (net) {
      if (net.ready() && !over && !armed) { // leaving a live game needs a second tap
        note('Tap leave again. You have 15s to get back.');
        armed = setTimeout(() => armed = null, 3000);
        return;
      }
      clearTimeout(armed); armed = null;
      leaving = true; leaveOnline(); skipCine(); init();
    } else { leaving = true; skipCine(); }
    location.hash = 'home';
  };
  leave.onclick = window.leaveGame;

  let timer;
  const button = (label, run, cls = '') => {
    const b = document.createElement('button');
    b.textContent = label; b.className = cls; b.onclick = run;
    return b;
  };
  function draw() {
    if (home.hidden) return clearInterval(timer);
    const box = home.querySelector('#resume');
    const online = window.savedGame();
    const local = GameHistory.list().find(g => g.result === '*' && g.mode !== 'online');
    const items = [];
    if (online) items.push(['online' + online.room, 'Return to online game' + (online.joined ? ' · ' + Math.ceil(online.ms / 1000) + 's' : ''), () => window.rejoin(online.room)]);
    if (local) items.push([local.id, local.mode === 'cpu' ? 'Resume game vs computer' : 'Resume 2-player game', () => GameHistory.open(local)]);
    const key = items.map(i => i[0]).join();
    if (box.dataset.key !== key) { // rebuild only when the list changes, so taps aren't lost
      box.dataset.key = key;
      box.replaceChildren(...items.map(i => button(i[1], i[2], 'resume')));
    } else items.forEach((i, n) => box.children[n].textContent = i[1]);
  }
  window.showHome = on => {
    home.hidden = !on;
    document.body.classList.toggle('at-home', on);
    clearInterval(timer);
    if (!on) return;
    home.innerHTML = '<h1>Chess</h1><div id="resume"></div><div id="home-menu"></div><p>Welcome. More is coming to this page.</p>';
    const go = hash => () => location.hash = hash;
    home.querySelector('#home-menu').append(
      button('Play bots', go('bots')), button('Play online', go('online')),
      button('2 players, one screen', () => { window.closeLobby(); leaveOnline(); bot = false; skipCine(); init(); }),
      button('Friends', go('social')), button('Watch live', go('watch')), button('Game history', go('history')), button('Profile', go('profile')));
    draw();
    timer = setInterval(draw, 500);
  };

  // The knight logo at the top of the side menu goes home.
  const logo = document.querySelector('#side .brand');
  logo.setAttribute('role', 'button');
  logo.setAttribute('aria-label', 'Home');
  logo.tabIndex = 0;
  logo.onclick = () => { closeSide(); if (net) window.leaveGame(); else { leaving = true; location.hash = 'home'; } };
  logo.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); logo.click(); } };
  window.PAGES['#home'] = () => {};
})();
