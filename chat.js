// The FloppaBoii bot chats now and then. Its lines are in chat-lines.js.
(() => {
  const phone = matchMedia('(max-width:860px)');
  const box = document.createElement('div');
  box.id = 'say'; box.hidden = true; box.setAttribute('role', 'status');
  box.innerHTML = '<p></p>';
  document.body.appendChild(box);
  let seen = -1, gen = -1, spoke = -9, timer, used = new Set(), ended = false;

  function pick(list) {
    const fresh = list.filter(t => !used.has(t)), from = fresh.length ? fresh : list;
    const t = from[Math.random() * from.length | 0];
    used.add(t); return t;
  }
  const lines = () => window.CHAT_LINES[window.meElo >= 3200 ? 'gm' : 'low'];
  const coaching = () => window.meElo === 2000 || window.meElo === 2500;

  function show(text) {
    if (!text) return;
    box.querySelector('p').textContent = text;
    box.hidden = false;
    // Phone: above the bot's card. PC: over the top edge of the board.
    const at = document.querySelector(phone.matches ? '#players .top' : '#wrap').getBoundingClientRect();
    box.style.left = at.left + (phone.matches ? 12 : 8) + 'px';
    box.style.maxWidth = at.width - 24 + 'px';
    box.style.top = (phone.matches ? Math.max(60, at.top - box.offsetHeight - 6) : at.top + 8) + 'px';
    clearTimeout(timer); timer = setTimeout(() => box.hidden = true, 5000);
    spoke = U.length;
  }

  // Fill one trivia line with facts from the games the bot learned from.
  function trivia() {
    const d = window.ME.info();
    if (!d) return null;
    const sum = k => d.habits.reduce((a, h) => a + h[k], 0), n = sum('n') || 1, first = window.ME.first();
    const facts = {
      count: d.count, captures: Math.round(sum('cap') / n * 100), checks: Math.round(sum('chk') / n * 100),
      pieces: sum('N') > sum('B') ? 'knights more than my bishops' : 'bishops more than my knights',
      favourite: first && first.slice(0, 2) + ' to ' + first.slice(2, 4),
    };
    const usable = lines().trivia.filter(t => [...t.matchAll(/\{(\w+)\}/g)].every(m => facts[m[1]] !== undefined));
    return usable.length ? pick(usable).replace(/\{(\w+)\}/g, (_, k) => facts[k]) : null;
  }

  // Advice about the move you just made (2000 and 2500 only).
  function advice(now, r, c, piece, from) {
    const me = cpu === 'w' ? 'b' : 'w', home = me === 'w' ? 7 : 0, early = U.length < 16;
    if (piece !== 'P' && piece !== 'K' && attacked(now.b, r, c, cpu) && !attacked(now.b, r, c, me)) return ['hanging', true];
    if (piece === 'K' && Math.abs(c - from.c) === 2) return ['castled'];
    if (piece === 'Q' && U.length < 12) return ['earlyQueen'];
    if (piece === 'P' && early && (c === 0 || c === 7)) return ['edgePawn'];
    if (piece === 'P' && early && (c === 3 || c === 4) && Math.abs(r - home) >= 3) return ['centre'];
    if ((piece === 'N' || piece === 'B') && early && from.r === home) return ['develop'];
    if (U.length >= 20 && now.b[home][4] === me + 'K' && (now.cast[me + 'K'] || now.cast[me + 'Q'])) return ['noCastle'];
    return null;
  }

  setInterval(() => {
    const active = bot && !net && !window.puzzling && window.meBot && !location.hash;
    if (!active) { box.hidden = true; return; }
    if (gen !== GEN || U.length < seen) {
      gen = GEN; seen = 0; spoke = -9; ended = false; used = new Set();
      if (!U.length) show(pick(lines().start));
    }
    if (over && !ended) { ended = true; return show(pick(lines().end)); }
    if (U.length === seen || over) return;
    seen = U.length;
    const now = P[P.length - 1], before = P[P.length - 2], u = U[U.length - 1];
    if (!before || now.turn !== cpu) return; // only react to your moves
    const r = 8 - u[3], c = FL.indexOf(u[2]), from = { r: 8 - u[1], c: FL.indexOf(u[0]) };
    const taken = before.b[r][c]?.[1], piece = now.b[r][c]?.[1], l = lines();
    if (taken === 'Q') return show(pick(l.queenTaken));
    const tip = coaching() && advice(now, r, c, piece, from);
    if (tip && (tip[1] ? U.length - spoke >= 2 : U.length - spoke >= 6)) return show(pick(window.CHAT_LINES.coach[tip[0]]));
    if (U.length - spoke < 6) return; // stay quiet most of the time
    const small = inCheck(now.b, now.turn) ? l.check : taken && taken !== 'P' ? l.pieceTaken
      : piece === 'K' && Math.abs(c - from.c) === 2 ? l.castle : null;
    if (small && Math.random() < .5) return show(pick(small));
    if (Math.random() < .25) show(trivia());
  }, 300);
})();
