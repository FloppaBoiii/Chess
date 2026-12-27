// Full Stockfish 18, shipped in six pieces (hosts cap file sizes). The lite engine plays while it downloads.
(() => {
  const LITE = 'engine/stockfish-18-lite-single.js';
  let full = null;
  window.sfWorker = () => new Worker(full || LITE);
  const flag = v => { try { if (v === undefined) return localStorage.getItem('sfTry'); v ? localStorage.setItem('sfTry', '1') : localStorage.removeItem('sfTry'); } catch (e) {} };
  // A leftover flag means the big engine crashed this device last time, so stay on lite.
  // Phones stay on lite, which saves a 113 MB download.
  if (flag() || navigator.connection?.saveData || matchMedia('(pointer: coarse)').matches) return;
  async function load() {
    const parts = [];
    for (let i = 0; i < 6; i++) {
      const r = await fetch('engine/sf-full.part' + i);
      if (!r.ok) return;
      parts.push(await r.blob());
    }
    const url = 'engine/stockfish-18-single.js#' + encodeURIComponent(URL.createObjectURL(new Blob(parts, { type: 'application/wasm' })));
    flag(true);
    const test = new Worker(url);
    test.onmessage = e => {
      if (e.data !== 'readyok') return;
      test.terminate(); flag(false); full = url; swap();
    };
    test.postMessage('uci'); test.postMessage('isready');
  }
  // Move the bot onto the full engine once it isn't thinking.
  function swap() {
    if (SF.state === 'idle') return;
    if (SF.busy || SF.waiting || SF.state === 'loading') return setTimeout(swap, 2000);
    SF.w?.terminate(); SF.state = 'idle'; sfLoad();
  }
  addEventListener('load', () => load().catch(() => {}));
})();
