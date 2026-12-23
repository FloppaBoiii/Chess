// Countdown on the player cards. The Worker keeps the real time; this only displays it.
(() => {
  let timer;
  window.showClock = (clock, owner) => {
    clearInterval(timer);
    const at = performance.now();
    const draw = () => {
      const cards = document.querySelectorAll('#players .pl');
      if (net !== owner || !clock.tc) {
        clearInterval(timer);
        cards.forEach(c => { delete c.dataset.clock; c.classList.remove('low'); });
        return;
      }
      const bottom = document.getElementById('board').classList.contains('flip') ? 'b' : 'w';
      cards.forEach(card => {
        const side = card.classList.contains('bot') ? bottom : bottom === 'w' ? 'b' : 'w';
        const ms = Math.max(0, clock[side] - (clock.run === side ? performance.now() - at : 0));
        const s = Math.ceil(ms / 1000);
        card.dataset.clock = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        card.classList.toggle('low', ms < 10000);
      });
    };
    timer = setInterval(draw, 200);
    draw();
  };
  // Clear the display as soon as the online game is left.
  const base = init;
  init = function () { base(); if (!net) window.showClock({ tc: 0 }, null); };
})();
