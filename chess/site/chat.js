// Phone only: the FloppaBoii bot chats now and then about your moves and its own style.
(() => {
  const phone = matchMedia('(max-width:860px)');
  const box = document.createElement('div');
  box.id = 'say'; box.hidden = true; box.setAttribute('role', 'status');
  box.innerHTML = '<img alt=""><p></p>';
  document.body.appendChild(box);
  let seen = -1, gen = -1, spoke = -9, timer, used = new Set(), ended = false;

  const pick = list => {
    const fresh = list.filter(t => !used.has(t)), t = (fresh.length ? fresh : list)[Math.random() * (fresh.length || list.length) | 0];
    used.add(t); return t;
  };

  function show(text) {
    const card = document.querySelector('#players .top');
    if (!card) return;
    box.querySelector('img').src = window.mePic(window.meElo);
    box.querySelector('p').textContent = text;
    box.hidden = false;
    box.style.top = Math.max(60, card.getBoundingClientRect().top - box.offsetHeight - 6) + 'px';
    clearTimeout(timer); timer = setTimeout(() => box.hidden = true, 5000);
    spoke = U.length;
  }

  // Facts counted from the games the bot learned from.
  function trivia() {
    const d = window.ME.info();
    if (!d) return [];
    const sum = k => d.habits.reduce((a, h) => a + h[k], 0), n = sum('n') || 1, first = window.ME.first();
    const list = [`I learned from ${d.count} of my blitz and bullet games.`,
      `About ${Math.round(sum('cap') / n * 100)} of every 100 moves I make are captures.`,
      `I give check in about ${Math.round(sum('chk') / n * 100)} of every 100 moves.`,
      sum('N') > sum('B') ? 'I move my knights more than my bishops.' : 'I move my bishops more than my knights.'];
    if (first) list.push(`As White, my favourite first move is ${first.slice(0, 2)} to ${first.slice(2, 4)}.`);
    return list;
  }

  setInterval(() => {
    const active = phone.matches && bot && !net && window.meBot && !location.hash;
    if (!active) { box.hidden = true; return; }
    if (gen !== GEN || U.length < seen) { gen = GEN; seen = 0; spoke = -9; ended = false; used = new Set(); if (!U.length) show(pick(['Good luck. You’ll need it 😄', 'Salam! Let’s play.'])); }
    if (over && !ended) { ended = true; return show('GG! Rematch?'); }
    if (U.length === seen || over) return;
    seen = U.length;
    const now = P[P.length - 1], before = P[P.length - 2], u = U[U.length - 1];
    if (!before || now.turn !== cpu) return; // only react to your moves
    const r = 8 - u[3], c = FL.indexOf(u[2]), taken = before.b[r][c]?.[1], piece = now.b[r][c]?.[1];
    let big, small;
    if (taken === 'Q') big = ['My queen!! Okay, that hurt.', 'You took my queen? Rude.'];
    else if (inCheck(now.b, now.turn)) small = ['A check? Cute.', 'Okay, I see you.'];
    else if (taken && taken !== 'P') small = ['I wanted that piece.', 'Fair trade… maybe.'];
    else if (piece === 'K' && Math.abs(c - FL.indexOf(u[0])) === 2) small = ['Castling already? Playing it safe.'];
    if (big) return show(pick(big));
    if (U.length - spoke < 6) return; // stay quiet most of the time
    if (small && Math.random() < .5) return show(pick(small));
    const facts = trivia();
    if (facts.length && Math.random() < .25) show(pick(facts));
  }, 300);
})();
