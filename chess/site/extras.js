// Piece icons in the move list + filled slider. Load after your own script.
(() => {
  const moves = document.getElementById('moves');
  const paint = () => moves && moves.querySelectorAll('.mc').forEach(c => {
    if (c.querySelector('.fig')) return;
    const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT), nodes = [];
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(t => {
      if (!/[KQRBN]/.test(t.data)) return;
      t.replaceWith(...t.data.split(/([KQRBN])/).filter(Boolean).map(p => {
        if (!/^[KQRBN]$/.test(p)) return p;
        const s = document.createElement('span');
        s.className = 'fig ' + p; s.textContent = p;
        return s;
      }));
    });
  });
  if (moves) new MutationObserver(paint).observe(moves, {childList: true, subtree: true});
  paint();

  const r = document.querySelector('#side input[type=range]');
  if (!r) return;
  const fill = () => {
    const min = +r.min || 0, max = +r.max || 100;
    r.style.setProperty('--p', (r.value - min) / (max - min) * 100 + '%');
  };
  r.addEventListener('input', fill);
  addEventListener('load', fill);
  fill();
})();

// Sidebar: icons only by default; the choice is remembered.
(() => {
  const app = document.getElementById('app'), btn = document.getElementById('collapse');
  if (!app || !btn) return;
  try { if (localStorage.getItem('sidebar') === 'open') app.classList.remove('mini'); } catch (e) {}
  btn.addEventListener('click', () => {
    const mini = app.classList.toggle('mini');
    try { localStorage.setItem('sidebar', mini ? 'mini' : 'open'); } catch (e) {}
    dispatchEvent(new Event('resize'));
  });
  document.querySelectorAll('#side .nav').forEach(n => {
    const c = n.cloneNode(true);
    c.querySelectorAll('.ic,.av,i,small').forEach(x => x.remove());
    n.title = c.textContent.trim();
  });
})();

// Player cards beside the board.
(() => {
  const game = document.getElementById('game');
  if (!game) return;
  const box = document.getElementById('players');
  if (!box) return;
  const $ = s => document.querySelector(s);
  const set = (p, name, sub) => {
    box.querySelector(`.${p} b`).textContent = name;
    box.querySelector(`.${p} small`).textContent = sub;
  };
  const picture = (p, pic) => {
    const el = box.querySelector(`.${p} .pa`), ok = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(pic || '');
    el.classList.toggle('has', ok);
    el.style.backgroundImage = ok ? `url("${pic}")` : '';
  };
  const update = () => {
    const me = $('#nv-acct .who b')?.textContent || 'Guest';
    const flipped = $('#board')?.classList.contains('flip');
    const mine = flipped ? 'Black' : 'White', theirs = flipped ? 'White' : 'Black';
    const online = $('#nv-online.on'), two = $('#nv-2p.on'), opp = (online && net?.opp) || {};
    // Dot: green while connected. Off-line games are always green.
    const off = (p, v) => box.querySelector('.' + p).classList.toggle('off', v);
    off('bot', !!online && !net?.on?.length);
    off('top', !!online && !net?.on?.includes(net.color === 'w' ? 'b' : 'w'));
    if (net?.watching) {
      for (const [p, c] of [['top', flipped ? 'w' : 'b'], ['bot', flipped ? 'b' : 'w']]) {
        const o = net.players?.[c];
        set(p, o?.name || 'Guest', c === 'w' ? 'White' : 'Black'); picture(p, o?.pic); off(p, !net.on?.includes(c));
      }
      return;
    }
    picture('top', opp.pic); picture('bot', two && !online ? '' : window.myProfile?.().pic);
    if (online) { set('top', opp.name || 'Opponent', theirs); set('bot', me, mine); }
    else if ($('#nv-2p.on')) { set('top', theirs, 'Friend'); set('bot', mine, 'Friend'); }
    else { set('top', window.meBot ? 'FloppaBoii 🇩🇿' : 'Stockfish', window.meBot ? 'Elo ' + window.meElo : 'Elo ' + ($('#eloV')?.textContent || '')); set('bot', me, 'You'); }
    // Bot picture and tag.
    const isBot = !online && !$('#nv-2p.on'), pa = box.querySelector('.top .pa');
    if (isBot) {
      const [text, cls] = window.meBot ? window.meTag(window.meElo) : ['BOT', 'ai'], t = document.createElement('span');
      t.className = 'tag ' + cls; t.textContent = text; box.querySelector('.top b').prepend(t);
    }
    if (isBot) { pa.classList.add('has'); pa.style.backgroundImage = `url("img/bot-${window.meBot ? 'floppa' : 'stockfish'}.jpg")`; }
  };
  window.updateCards = update;
  const watch = new MutationObserver(update);
  ['#side', '#board'].forEach(s => $(s) && watch.observe($(s), {subtree: s === '#side', childList: s === '#side', characterData: s === '#side', attributes: true, attributeFilter: ['class']}));
  update();
})();

// Play flyout: hover works through CSS; this adds tap support.
(() => {
  const menu = document.getElementById('playmenu');
  if (!menu) return;
  document.getElementById('nv-play').addEventListener('click', () => menu.classList.toggle('open'));
  document.addEventListener('click', e => { if (!menu.contains(e.target)) menu.classList.remove('open'); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { menu.classList.remove('open'); if (menu.contains(document.activeElement)) document.activeElement.blur(); }
  });
})();

// Appearance options, added to the Settings window.
(() => {
  const root = document.documentElement;
  let look = 'default';
  try { look = localStorage.getItem('look') || look; } catch (e) {}
  root.dataset.look = look;
  const set = document.getElementById('nv-set'), body = document.getElementById('mbody');
  if (!set || !body) return;
  set.addEventListener('click', () => setTimeout(() => {
    if (body.querySelector('#look')) return;
    body.insertAdjacentHTML('beforeend',
      '<label class="look">Theme<select id="look"><option value="default">Default (forest)</option><option value="dark">Dark</option><option value="light">Light</option></select></label>' +
      '<label class="look">Chess pieces<select id="pset"><option value="1">Current set</option><option value="2">Classic</option></select></label>' +
      '<label class="look">Background<select><option>Theme default</option><option disabled>Import image (soon)</option></select></label>');
    const ps = body.querySelector('#pset');
    ps.value = root.dataset.set;
    ps.onchange = () => {
      root.dataset.set = ps.value;
      try { localStorage.setItem('pieceSet', ps.value); } catch (e) {}
      loadPieces();
    };
    const sel = body.querySelector('#look');
    sel.value = root.dataset.look;
    sel.addEventListener('change', () => {
      root.dataset.look = sel.value;
      try { localStorage.setItem('look', sel.value); } catch (e) {}
    });
  }));
})();
