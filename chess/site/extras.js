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
