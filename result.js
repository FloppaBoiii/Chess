// Move and checkmate sounds, and the game-over card. Load last.
(() => {
  const wrap = document.getElementById('wrap');
  const card = document.createElement('div');
  card.id = 'result'; card.hidden = true;
  wrap.appendChild(card);
  let timer;

  function tone(freq, at, len, type = 'triangle', vol = .25) {
    const c = audio(); if (!c || !sndOn) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + len);
  }
  const hide = () => { clearTimeout(timer); card.hidden = true; };

  const esc = s => s.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';'); // names come from other players
  function show() {
    if (!over || window.puzzling) return;
    if (cine) { timer = setTimeout(show, 200); return; } // let the cutscene finish
    const { winner, reason } = end, mate = reason === 'checkmate';
    const watching = !!net?.watching, me = watching ? null : mySide(), name = net ? esc(net.opp?.name || 'your opponent') : bot ? (window.meBot ? 'FloppaBoii' : 'Stockfish') : 'your friend';
    const color = winner === 'w' ? 'White' : 'Black';
    const title = !winner ? 'It’s a draw' : !me ? (watching && esc(net.players?.[winner]?.name || '') || color) + ' wins!' : winner === me ? 'You beat ' + name + '!' : 'You lost to ' + name;
    const line = !winner ? 'Nobody takes this one. Go again?' : me && winner !== me ? 'Tough one. Ready for another try?' : 'Nice game. Ready for another?';
    card.innerHTML = `<div class="rs"><button class="rs-x" aria-label="Close">&times;</button>
      <h2>${winner && (!me || winner === me) ? '🏆 ' : ''}${title}</h2><small>By ${reason}</small>
      <div class="rs-say"><span class="pa"></span><p>${line}</p></div>
      <div class="rs-btns"><button class="rs-new">${watching ? 'More games' : bot && !net ? 'New bot' : 'New game'}</button>
      <button class="rs-re"${watching ? ' hidden' : ''}${net ? ' disabled' : ''}>${net ? 'Rematch (soon)' : 'Rematch'}</button><button class="rs-rev">Game review</button></div></div>`;
    card.hidden = false;
    card.querySelector('.rs-x').onclick = hide;
    card.querySelector('.rs-rev').onclick = () => { hide(); window.reviewGame(); };
    card.querySelector('.rs-re').onclick = () => { skipCine(); init(); next(); };
    card.querySelector('.rs-new').onclick = () => {
      hide();
      if (watching) { leaveOnline(); init(); location.hash = 'watch'; }
      else if (net) location.hash = 'online';
      else if (bot) { started = false; init(); location.hash = 'bots'; }
      else init();
    };
    (winner ? [523, 392, 262] : [392, 392]).forEach((f, i) => tone(f, i * .18, .45, 'square', .12));
  }

  window.showResult = show;

  // Resignation or agreed draw.
  window.finishGame = e => {
    if (over) return;
    skipCine(); cancelPromo(); cancelDrag(); clearTimeout(botT); sfCancel();
    end = e; over = true; pre = sel = null; dests = [];
    render(); window.GameHistory?.save(); show();
  };

  const basePlay = play, baseInit = init;
  play = function (...args) {
    const capture = !!cur().b[args[2]][args[3]];
    basePlay(...args);
    if (net && net.color === '-') return; // replaying an online game on reconnect
    tone(capture ? 140 : 230, 0, capture ? .14 : .07);
    if (over) timer = setTimeout(show, 400);
  };
  init = function () { hide(); baseInit(); };
  document.getElementById('undo').addEventListener('click', hide);
})();
