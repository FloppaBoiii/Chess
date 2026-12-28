// Google sign-in box on the profile page. Load after pages.js, before lobby.js.
(() => {
  const page = window.PAGES['#profile'];
  const post = (path, body) => fetch(path, { method: 'POST', body: JSON.stringify(body || {}) });
  const social = v => { try { if (v === undefined) return localStorage.getItem('chessSocialId') || ''; v ? localStorage.setItem('chessSocialId', v) : localStorage.removeItem('chessSocialId'); } catch (e) {} return ''; };
  let gsi;
  const script = () => gsi ||= new Promise((done, fail) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.onload = done;
    s.onerror = () => { gsi = null; s.remove(); fail(); };
    document.head.append(s);
  });

  async function fill(el) {
    const say = t => { el.textContent = t; };
    try {
      const { clientId, user } = await (await fetch('/auth/me')).json();
      if (user) {
        el.innerHTML = '<p></p><button class="lb-menu">Sign out</button>';
        el.querySelector('p').textContent = 'Signed in with Google as ' + user.name;
        // Sign-out also forgets the friend list here, so the next person doesn't get it.
        el.querySelector('button').onclick = async () => { await post('/auth/logout'); social(null); location.reload(); };
        return;
      }
      if (!clientId) return say('Google sign-in isn’t set up yet.');
      await script();
      google.accounts.id.initialize({ client_id: clientId, callback: async ({ credential }) => {
        const res = await post('/auth/google', { credential, social: social() || crypto.randomUUID() });
        if (!res.ok) return say('Google sign-in failed. Reload and try again.');
        const { user } = await res.json();
        if (user.social) social(user.social);
        location.reload();
      } });
      el.textContent = '';
      google.accounts.id.renderButton(el, { theme: 'filled_black', shape: 'pill', text: 'signin_with', width: 260 });
    } catch (e) { say('Couldn’t reach sign-in. Check your connection and reopen this page.'); }
  }

  window.PAGES['#profile'] = box => {
    page(box);
    const el = document.createElement('div');
    el.id = 'acct-box'; el.textContent = 'Checking sign-in…';
    box.append(el);
    fill(el);
  };
})();
