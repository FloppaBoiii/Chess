// Google sign-in. The browser sends Google's signed ID token; we verify it here,
// then keep our own session in an HttpOnly cookie that page scripts can't read.
const DAYS = 30;
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const json = s => JSON.parse(new TextDecoder().decode(b64(s)));
export const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');

export async function verifyGoogle(token, clientId) {
  const [h, p, sig] = String(token).split('.');
  const head = json(h), claims = json(p);
  const { keys } = await (await fetch('https://www.googleapis.com/oauth2/v3/certs', { cf: { cacheTtl: 3600 } })).json();
  const jwk = keys.find(k => k.kid === head.kid);
  if (head.alg !== 'RS256' || !jwk) return null;
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const good = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(sig), new TextEncoder().encode(h + '.' + p));
  const ok = good && claims.aud === clientId && claims.exp * 1000 > Date.now()
    && ['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss);
  return ok ? claims : null;
}

const cookie = (value, age) => `session=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const reply = (data, set) => Response.json(data, { headers: { 'Cache-Control': 'no-store', ...(set && { 'Set-Cookie': set }) } });

export async function whoami(cookies, storage) {
  const token = cookies?.match(/(?:^|;\s*)session=([a-f0-9]{64})/)?.[1];
  const key = token && 's:' + await sha(token);
  const session = key && await storage.get(key);
  const account = session && session.exp > Date.now() ? await storage.get('a:' + session.sub) : null;
  return account ? { ...account, sub: session.sub, key } : null;
}

const pick = (v, ok, other) => ok(v) ? v : other;
const num = (v, max) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0;
const MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
// Profile data comes from the player's browser, so keep only well-formed values.
function clean(d, old = {}) {
  const games = new Map((old.games || []).map(g => [g.id, g]));
  for (const g of Array.isArray(d.games) ? d.games.slice(0, 30) : []) {
    if (!/^[a-z0-9-]{3,40}$/i.test(g?.id) || !['1-0', '0-1', '1/2-1/2'].includes(g.result)) continue;
    if (!Array.isArray(g.moves) || g.moves.length > 600 || !g.moves.every(m => MOVE.test(m))) continue;
    games.set(g.id, { id: g.id, result: g.result, moves: g.moves, san: (Array.isArray(g.san) ? g.san : []).slice(0, 600).map(s => String(s).slice(0, 10)),
      mode: pick(g.mode, m => ['cpu', '2p', 'online'].includes(m), '2p'), me: g.me === 'b' ? 'b' : 'w', cpu: g.cpu === 'w' ? 'w' : 'b',
      elo: num(g.elo, 4000), vsMe: !!g.vsMe, meElo: num(g.meElo, 4000), opp: String(g.opp || '').slice(0, 20), reason: String(g.reason || '').slice(0, 30),
      acc: Array.isArray(g.acc) ? g.acc.slice(0, 2).map(a => num(a, 100)) : null, started: num(g.started, 1e14) });
  }
  const newer = num(d.solved, 1e6) >= (old.solved || 0);
  const days = [...new Set([...(old.days || []), ...(Array.isArray(d.days) ? d.days : [])])].filter(x => /^\d{4}-\d\d-\d\d$/.test(x)).sort().slice(-400);
  return {
    games: [...games.values()].sort((a, b) => b.started - a.started).slice(0, 30), days,
    solved: newer ? num(d.solved, 1e6) : old.solved, rating: newer ? num(d.rating, 4000) : old.rating,
    log: newer ? (Array.isArray(d.log) ? d.log.slice(-60) : []).map(v => num(v, 4000)) : old.log,
    pic: typeof d.pic === 'string' && d.pic.length <= 20000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.pic) ? d.pic : '',
    pieces: d.pieces === '1' ? '1' : '2', board: pick(d.board, v => /^[a-z]{0,10}$/.test(v), ''),
    colors: pick(d.colors, c => Array.isArray(c) && c.length === 2 && c.every(x => /^#[0-9a-f]{6}$/i.test(x)), null)
  };
}

// Runs inside one shared Durable Object. Stores no email address.
export async function auth(request, storage, clientId, friendsOf) {
  const url = new URL(request.url), path = url.pathname;
  const me = await whoami(request.headers.get('Cookie'), storage);
  const key = me?.key;
  const view = u => u && { username: u.username || '', social: u.social };
  if (path === '/auth/me') return reply({ clientId, user: view(me) });
  if (path === '/auth/profile') {
    const name = String(url.searchParams.get('u')).toLowerCase(), sub = await storage.get('n:' + name);
    const owner = sub && await storage.get('a:' + sub);
    if (!owner) return new Response('No such player', { status: 404 });
    if (me?.sub !== sub) { owner.views = (owner.views || 0) + 1; await storage.put('a:' + sub, owner); }
    const data = (await storage.get('p:' + sub)) || clean({});
    // Friend lists are for signed-in players only.
    const friends = me ? await friendsOf(owner.social) : null;
    return reply({ username: owner.username, joined: owner.joined, views: owner.views || 0, friends, data });
  }
  // Only our own pages may sign in or out.
  if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin) return new Response('Forbidden', { status: 403 });
  if (path === '/auth/logout') {
    if (key) await storage.delete(key);
    return reply({}, cookie('', 0));
  }
  if (path === '/auth/username' || path === '/auth/save') {
    if (!me) return new Response('Sign in first', { status: 401 });
    let body;
    try { const text = await request.text(); if (text.length > 400000) throw 0; body = JSON.parse(text); } catch { return new Response('Bad request', { status: 400 }); }
    const account = await storage.get('a:' + me.sub);
    if (path === '/auth/save') {
      if (account.username) await storage.put('p:' + me.sub, clean(body || {}, await storage.get('p:' + me.sub)));
      return reply({});
    }
    const name = String(body?.username || '');
    if (account.username) return new Response('You already have a username', { status: 400 });
    if (!/^[A-Za-z0-9_-]{3,16}$/.test(name)) return new Response('Use 3 to 16 letters, numbers, _ or -', { status: 400 });
    const lower = name.toLowerCase();
    if (['guest', 'stockfish', 'admin'].includes(lower) || await storage.get('n:' + lower)) return new Response('That username is taken', { status: 409 });
    account.username = name;
    await storage.put('n:' + lower, me.sub);
    await storage.put('a:' + me.sub, account);
    return reply({ user: view(account) });
  }
  if (path !== '/auth/google' || !clientId) return new Response('Not found', { status: 404 });
  let body, claims;
  try { body = await request.json(); claims = await verifyGoogle(body.credential, clientId); } catch {}
  if (!claims) return new Response('Sign-in rejected', { status: 401 });
  const account = (await storage.get('a:' + claims.sub)) || {};
  account.joined ||= Date.now();
  // The first device to sign in brings its friend list; later devices receive it.
  account.social ||= /^[0-9a-f-]{36}$/.test(body.social) ? body.social : crypto.randomUUID();
  await storage.put('a:' + claims.sub, account);
  const fresh = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
  await storage.put('s:' + await sha(fresh), { sub: claims.sub, exp: Date.now() + DAYS * 864e5 });
  return reply({ user: view(account) }, cookie(fresh, DAYS * 86400));
}
