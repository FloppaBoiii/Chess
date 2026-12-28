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

// Runs inside one shared Durable Object. Stores no email address.
export async function auth(request, storage, clientId) {
  const url = new URL(request.url), path = url.pathname;
  const token = request.headers.get('Cookie')?.match(/(?:^|;\s*)session=([a-f0-9]{64})/)?.[1];
  const key = token && 's:' + await sha(token);
  const session = key && await storage.get(key);
  const user = session && session.exp > Date.now() ? await storage.get('a:' + session.sub) : null;
  if (path === '/auth/me') return reply({ clientId, user });
  // Only our own pages may sign in or out.
  if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin) return new Response('Forbidden', { status: 403 });
  if (path === '/auth/logout') {
    if (key) await storage.delete(key);
    return reply({}, cookie('', 0));
  }
  if (path !== '/auth/google' || !clientId) return new Response('Not found', { status: 404 });
  let body, claims;
  try { body = await request.json(); claims = await verifyGoogle(body.credential, clientId); } catch {}
  if (!claims) return new Response('Sign-in rejected', { status: 401 });
  const account = (await storage.get('a:' + claims.sub)) || { name: String(claims.given_name || 'Player').slice(0, 16) };
  // The first device to sign in brings its friend list; later devices receive it.
  if (!account.social && /^[0-9a-f-]{36}$/.test(body.social)) account.social = body.social;
  await storage.put('a:' + claims.sub, account);
  const fresh = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join('');
  await storage.put('s:' + await sha(fresh), { sub: claims.sub, exp: Date.now() + DAYS * 864e5 });
  return reply({ user: account }, cookie(fresh, DAYS * 86400));
}
