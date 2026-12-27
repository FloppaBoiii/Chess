// Resign and draw offers. Load after result.js.
(() => {
  const $ = id => document.getElementById(id);
  const resign = $('resign'), draw = $('draw'), box = $('note');
  let timer, armed;

  window.note = (text, buttons = []) => {
    clearTimeout(timer);
    box.textContent = text;
    for (const [label, run] of buttons) {
      const b = document.createElement('button');
      b.textContent = label; b.onclick = () => { box.textContent = ''; run(); };
      box.appendChild(b);
    }
    if (!buttons.length) timer = setTimeout(() => box.textContent = '', 3500);
  };
  const playing = () => !over && !setup && U.length && (net ? net.ready() : !bot || started);
  const agreed = () => finishGame({ winner: null, reason: 'agreement' });
  window.askDraw = () => note('Your opponent offers a draw.', [
    ['Accept', () => net?.act({ draw: 'accept' })], ['Decline', () => net?.act({ draw: 'decline' })]]);

  const disarm = () => { armed = false; resign.textContent = 'Resign'; };
  resign.onclick = () => {
    if (!playing()) return note('No game to resign yet.');
    if (!armed) { armed = true; resign.textContent = 'Confirm?'; setTimeout(disarm, 3000); return; }
    disarm();
    if (net) return net.act({ resign: true });
    const loser = mySide() || cur().turn;
    finishGame({ winner: loser === 'w' ? 'b' : 'w', reason: 'resignation' });
  };

  draw.onclick = () => {
    if (!playing()) return note('No game to draw yet.');
    if (net) { net.act({ draw: 'offer' }); return note('Draw offer sent.'); }
    if (!bot) return note('Draw offered. Does the other player accept?', [['Accept', agreed], ['Decline', () => note('Draw offer declined')]]);
    // The computer accepts a long game in which it isn't ahead on material.
    const score = cur().b.flat().reduce((n, p) => p ? n + (p[0] === cpu ? 1 : -1) * VAL[p[1]] : n, 0);
    if (U.length >= 40 && score <= 0) agreed(); else note('Stockfish declines the draw.');
  };

  const baseInit = init;
  init = function () { box.textContent = ''; disarm(); baseInit(); };
})();
