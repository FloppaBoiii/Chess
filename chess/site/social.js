// Friends (#social): friend codes, requests, who is online, challenges. Load before lobby.js.
(() => {
  const $ = id => document.getElementById(id);
  const KEY = 'chessSocialId';
  let id = '';
  try { id = localStorage.getItem(KEY) || ''; } catch (e) {}
  let data = null, timer, shown = '', asked = '', dm = null;
  const chatting = () => dm && $('so-dm') && location.hash === '#social' ? dm.code : undefined;

  const el = (tag, text = '', cls = '') => {
    const e = document.createElement(tag);
    e.textContent = text; e.className = cls;
    return e;
  };
  const btn = (text, run) => { const b = el('button', text); b.onclick = run; return b; };
  const say = text => { const p = $('so-msg'); if (p) p.textContent = text; };

  async function sync(extra = {}) {
    if (!id) return;
    try {
      const res = await fetch('/social', { method: 'POST', body: JSON.stringify({ id, ...window.myProfile(), code: chatting(), with: chatting(), ...extra }) });
      if (!res.ok) throw new Error(res.status);
      data = await res.json();
    } catch (e) { say('Can’t reach the server. Trying again…'); return; }
    if (extra.action) say(data.message);
    draw();
    drawThread();
    $('nv-social').classList.toggle('unread', !!data.unread.length);
    challenge();
    dispatchEvent(new Event('social'));
    return data;
  }
  function start() {
    if (!id) {
      id = crypto.randomUUID();
      try { localStorage.setItem(KEY, id); } catch (e) {}
    }
    if (!timer) timer = setInterval(() => { if (!document.hidden) sync(); }, 8000);
    sync();
  }

  function challenge() {
    const inv = data.invite;
    if (!inv || inv.room === asked) return;
    asked = inv.room;
    const bar = $('so-invite');
    const done = () => { bar.hidden = true; sync({ action: 'dismiss' }); };
    bar.replaceChildren(el('span', inv.name + ' challenges you'),
      btn('Accept', () => { done(); window.rejoin(inv.room); }), btn('Decline', done));
    bar.hidden = false;
    setTimeout(() => bar.hidden = true, 60000);
  }

  function invite(friend) {
    window.closeLobby();
    leaveOnline();
    window.playFriend(0);
    const room = new URLSearchParams(location.search).get('room');
    sync({ action: 'invite', code: friend.code, room });
  }

  function openThread(f) {
    dm = f;
    const box = $('so-dm');
    box.hidden = false;
    box.innerHTML = '<h3></h3><div class="msgs"></div><div class="say"><input maxlength="300" placeholder="Message" aria-label="Message"><button>Send</button></div>';
    box.querySelector('h3').textContent = 'Chat with ' + f.name;
    const input = box.querySelector('input'), send = () => {
      const text = input.value.trim();
      if (text) { input.value = ''; sync({ action: 'msg', code: f.code, with: f.code, text }); }
    };
    box.querySelector('button').onclick = send;
    input.onkeydown = e => { if (e.key === 'Enter') send(); };
    sync();
    input.focus();
  }
  function drawThread() {
    const log = chatting() && data.thread && $('so-dm').querySelector('.msgs');
    if (!log || log.childElementCount && log.dataset.at == data.thread.at(-1)?.at) return;
    log.dataset.at = data.thread.at(-1)?.at;
    log.replaceChildren(...data.thread.map(l => el('p', l.text, l.from === data.code ? 'mine' : '')));
    log.scrollTop = log.scrollHeight;
  }
  setInterval(() => { if (chatting() && !document.hidden) sync(); }, 3000);

  function row(person, buttons) {
    const r = el('div', '', 'so-row'), pic = el('span', '', 'pa'), name = el('b', person.name);
    if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(person.pic)) { pic.classList.add('has'); pic.style.backgroundImage = `url("${person.pic}")`; }
    if ('online' in person) name.prepend(el('i', '', person.online ? 'dot' : 'dot off'));
    r.append(pic, name, ...buttons);
    return r;
  }

  function draw() {
    const list = $('so-list');
    if (!list || !data) return;
    $('so-code').textContent = data.code;
    const key = JSON.stringify([data.friends, data.requests, data.unread]);
    if (key === shown && list.childElementCount) return; // don't rebuild under the pointer
    shown = key;
    const rows = [];
    if (data.requests.length) rows.push(el('h3', 'Requests'), ...data.requests.map(p => row(p, [
      btn('Accept', () => sync({ action: 'accept', code: p.code })), btn('×', () => sync({ action: 'decline', code: p.code }))])));
    rows.push(el('h3', 'Friends'));
    if (!data.friends.length) rows.push(el('p', 'No friends yet. Swap codes with someone to start.'));
    for (const f of data.friends) {
      const play = btn('Play', () => invite(f));
      play.disabled = !f.online;
      let armed = false;
      const remove = btn('×', () => {
        if (armed) return sync({ action: 'remove', code: f.code });
        armed = true; remove.textContent = 'Remove?';
      });
      rows.push(row(f, [btn(data.unread.includes(f.code) ? 'Message (new)' : 'Message', () => openThread(f)), play, remove]));
    }
    list.replaceChildren(...rows);
  }

  window.social = { start, sync, invite, data: () => data };
  window.PAGES['#social'] = box => {
    box.innerHTML = `<h2>Friends</h2><p>Your friend code: <b id="so-code">…</b> <button id="so-copy">Copy</button></p>
      <div id="so-add"><input id="so-input" maxlength="8" placeholder="Friend’s code" aria-label="Friend’s code" autocomplete="off" autocapitalize="off"><button id="so-go">Add</button></div>
      <p id="so-msg" role="status"></p><div id="so-list"></div><div id="so-dm" hidden></div>`;
    $('so-copy').onclick = () => navigator.clipboard?.writeText($('so-code').textContent).then(() => say('Copied.'), () => say('Select the code and copy it.'));
    $('so-go').onclick = () => {
      const code = $('so-input').value.trim().toLowerCase();
      if (!/^[0-9a-f]{8}$/.test(code)) return say('A code is 8 letters and numbers.');
      $('so-input').value = '';
      sync({ action: 'add', code });
    };
    $('so-input').onkeydown = e => { if (e.key === 'Enter') $('so-go').click(); };
    shown = '';
    draw();
    start();
  };

  const bar = el('div'); bar.id = 'so-invite'; bar.hidden = true;
  document.body.appendChild(bar);

  const nav = $('nv-social');
  nav.classList.remove('soon');
  nav.querySelector('i')?.remove();
  nav.querySelector('.ic').textContent = '👥';
  $('nv-pgn').before(nav);
  nav.onclick = () => { closeSide(); location.hash = 'social'; };

  if (id) start(); // returning players receive challenges on every page
})();
