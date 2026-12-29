import { DurableObject } from 'cloudflare:workers';
import '../site/rules.js';
import { auth, whoami, sha } from './auth.js';
const { FL, startPos, mv, legal, ending } = globalThis.Rules;

function isLegal(moves, uci) {
  if (typeof uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return false;
  const parse = u => [8 - u[1], FL.indexOf(u[0]), 8 - u[3], FL.indexOf(u[2]), u[4]?.toUpperCase()];
  let pos = startPos();
  for (const u of moves) pos = mv(pos, ...parse(u));
  const [fr, fc, tr, tc, pr] = parse(uci), p = pos.b[fr][fc];
  if (!p || p[0] !== pos.turn) return false;
  if (!!pr !== (p[1] === 'P' && (tr === 0 || tr === 7))) return false;
  return legal(pos, fr, fc).some(m => m[0] === tr && m[1] === tc);
}

const TIMES = [0, 60, 300, 600]; // seconds; 0 = no clock
const timeControl = url => TIMES.find(t => t === Number(url.searchParams.get('tc'))) || 0;

const goodPic = p => typeof p === 'string' && p.length <= 20000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p);

export class Room extends DurableObject {
  // Friends. One shared instance. The secret id stays in the player's browser;
  // the public friend code is derived from it, so nobody can pose as someone else.
  async social(request) {
    let m;
    try { m = await request.json(); } catch { return new Response('Bad request', { status: 400 }); }
    if (typeof m?.id !== 'string' || m.id.length < 20 || m.id.length > 64) return new Response('Bad id', { status: 400 });
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m.id));
    const code = [...new Uint8Array(hash).slice(0, 4)].map(b => b.toString(16).padStart(2, '0')).join('');
    const get = async c => (await this.ctx.storage.get('u:' + c)) || null;
    const put = (c, u) => this.ctx.storage.put('u:' + c, u);
    const me = (await get(code)) || { friends: [], requests: [], invite: null };
    me.name = me.user = m.user; // set by the server from the session
    me.pic = goodPic(m.pic) ? m.pic : '';
    me.seen = Date.now();
    // Drop friends and requests left over from before sign-in was required.
    const real = async list => (await Promise.all(list.map(async c => (await get(c))?.user ? c : null))).filter(Boolean);
    me.friends = await real(me.friends);
    me.requests = await real(me.requests);

    const other = typeof m.code === 'string' && /^[0-9a-f]{8}$/.test(m.code) && m.code !== code ? m.code : null;
    const them = other ? await get(other) : null;
    const without = (list, c) => list.filter(x => x !== c);
    const befriend = () => {
      me.requests = without(me.requests, other);
      them.requests = without(them.requests, code);
      if (!me.friends.includes(other)) me.friends.push(other);
      if (!them.friends.includes(code)) them.friends.push(code);
    };
    let message = '';
    me.unread ||= [];
    const friend = c => me.friends.includes(c);
    const key = c => 'dm:' + [code, c].sort().join(':');
    let thread = null;
    if (them && friend(other)) {
      let log = (await this.ctx.storage.get(key(other))) || [];
      const text = String(m.text || '').trim().slice(0, 300);
      if (m.action === 'msg' && text) {
        log = [...log, { from: code, text, at: Date.now() }].slice(-50);
        await this.ctx.storage.put(key(other), log);
        them.unread = [...new Set([...(them.unread || []), code])];
      }
      if (m.with === other) { thread = log; me.unread = me.unread.filter(c => c !== other); }
    }
    if (m.action === 'add') {
      if (!them) message = 'No player has that code.';
      else if (me.friends.includes(other)) message = 'You’re already friends.';
      else if (me.friends.length >= 50 || them.friends.length >= 50) message = 'A friend list is full.';
      else if (me.requests.includes(other)) { befriend(); message = 'You’re now friends.'; }
      else {
        if (!them.requests.includes(code) && them.requests.length < 30) them.requests.push(code);
        message = 'Request sent.';
      }
    } else if (m.action === 'accept' && them && me.requests.includes(other)) befriend();
    else if (m.action === 'decline') me.requests = without(me.requests, other);
    else if (m.action === 'remove' && them) {
      me.friends = without(me.friends, other);
      them.friends = without(them.friends, code);
    } else if (m.action === 'invite' && them && me.friends.includes(other) && /^[0-9a-f]{8}$/.test(m.room)) {
      them.invite = { from: code, room: m.room, at: Date.now() };
    } else if (m.action === 'dismiss') me.invite = null;

    await put(code, me);
    if (them) await put(other, them);

    const card = async c => {
      const u = await get(c);
      return { code: c, user: u?.user || '', name: u?.name || 'Guest', pic: u?.pic || '', online: Date.now() - (u?.seen || 0) < 25000 };
    };
    const inv = me.invite && Date.now() - me.invite.at < 60000 ? me.invite : null;
    return Response.json({
      players: m.action === 'players' ? [...await this.ctx.storage.list({ prefix: 'u:' })].filter(([k, u]) => k !== 'u:' + code && Date.now() - u.seen < 25000).slice(0, 50).map(([k, u]) => ({ code: k.slice(2), name: u.name })) : undefined,
      code, message, thread, unread: me.unread,
      friends: await Promise.all(me.friends.map(card)),
      requests: await Promise.all(me.requests.map(card)),
      invite: inv && { room: inv.room, name: (await card(inv.from)).name }
    });
  }

  async account(cookies) {
    const u = await whoami(cookies, this.ctx.storage);
    return u?.username ? { username: u.username, social: u.social } : null;
  }
  async friendsOf(id) {
    const me = await this.ctx.storage.get('u:' + (await sha(id)).slice(0, 8));
    const all = await Promise.all((me?.friends || []).map(c => this.ctx.storage.get('u:' + c)));
    return all.filter(u => u?.user).map(u => ({ username: u.user, pic: u.pic || '', online: Date.now() - u.seen < 25000 }));
  }

  // Live games list, kept by the shared 'social' instance.
  async liveReport(room, info) {
    if (info) await this.ctx.storage.put('live:' + room, info);
    else await this.ctx.storage.delete('live:' + room);
  }
  async liveList() {
    const all = await this.ctx.storage.list({ prefix: 'live:' });
    return [...all].filter(([, g]) => Date.now() - g.at < 3600000).slice(0, 50).map(([k, g]) => ({ room: k.slice(5), ...g }));
  }
  async publish() {
    const s = this.ctx.storage, room = await s.get('id');
    if (!room || ((await s.get('seats')) || []).length < 2) return;
    const info = (await s.get('end')) ? null : {
      w: (await s.get('profile:w'))?.name || 'Guest', b: (await s.get('profile:b'))?.name || 'Guest',
      list: (await s.get('moves')) || [], at: Date.now() };
    await this.env.ROOMS.get(this.env.ROOMS.idFromName('social')).liveReport(room, info);
  }

  // Random pairing: one shared instance holds whoever is waiting.
  match() {
    const [client, server] = Object.values(new WebSocketPair());
    const waiting = this.ctx.getWebSockets('q').find(s => s.readyState === 1);
    this.ctx.acceptWebSocket(server, ['q']);
    if (waiting) {
      const room = crypto.randomUUID().slice(0, 8);
      for (const s of [waiting, server]) { s.send(JSON.stringify({ t: 'match', room })); s.close(1000, 'matched'); }
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async fetch(request) {
    if (new URL(request.url).pathname.startsWith('/auth/')) {
      const social = this.env.ROOMS.get(this.env.ROOMS.idFromName('social'));
      return auth(request, this.ctx.storage, this.env.GOOGLE_CLIENT_ID || '', id => social.friendsOf(id));
    }
    if (new URL(request.url).pathname === '/social') return this.social(request);
    if (new URL(request.url).pathname === '/match') return this.match();
    const url = new URL(request.url);
    if (url.searchParams.has('watch')) return this.watch();
    await this.ctx.storage.put('id', url.pathname.slice(4));
    const token = url.searchParams.get('token');
    if (!token || token.length > 64) return new Response('Bad token', { status: 400 });
    const [client, server] = Object.values(new WebSocketPair());
    const seats = (await this.ctx.storage.get('seats')) || [];
    let i = seats.indexOf(token);
    if (i < 0 && seats.length < 2) {
      i = seats.push(token) - 1;
      await this.ctx.storage.put('seats', seats);
      if (i === 0) { // the creator picks the time control
        const tc = timeControl(new URL(request.url));
        await this.ctx.storage.put('clock', { tc, w: tc * 1000, b: tc * 1000, since: null });
        await this.ctx.storage.put('flip', url.searchParams.get('color') === 'b');
      }
    }
    if (i < 0) {
      server.accept();
      server.send(JSON.stringify({ t: 'full' }));
      server.close(1000, 'full');
    } else {
      const color = ((await this.ctx.storage.get('flip')) ? 'bw' : 'wb')[i];
      // Signed-in players show their username; everyone else gets a * on the end.
      const account = await this.env.ROOMS.get(this.env.ROOMS.idFromName('accounts')).account(request.headers.get('Cookie'));
      await this.ctx.storage.put('user:' + color, account?.username || '');
      await this.ctx.storage.put('profile:' + color, { pic: '', ...(await this.ctx.storage.get('profile:' + color)), name: account?.username || (await this.ctx.storage.get('profile:' + color))?.name || 'Guest*' });
      for (const old of this.ctx.getWebSockets(color)) old.close(1000, 'replaced');
      this.ctx.acceptWebSocket(server, [color]);
      const moves = (await this.ctx.storage.get('moves')) || [];
      const end = await this.ctx.storage.get('end'), offer = await this.ctx.storage.get('offer');
      server.send(JSON.stringify({ t: 'state', color, moves, end, offer, clock: await this.clock(), chat: (await this.ctx.storage.get('chat')) || [] }));
      const away = (await this.ctx.storage.get('away')) || {};
      delete away[color];
      await this.ctx.storage.put('away', away);
      await this.schedule(away);
      await this.presence();
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async watch() {
    const [client, server] = Object.values(new WebSocketPair());
    const s = this.ctx.storage;
    if (((await s.get('seats')) || []).length < 2) {
      server.accept();
      server.close(1000, 'gone');
    } else {
      this.ctx.acceptWebSocket(server, ['s']);
      server.send(JSON.stringify({ t: 'state', moves: (await s.get('moves')) || [], end: await s.get('end'), clock: await this.clock() }));
      await this.presence();
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    let msg;
    try { msg = JSON.parse(message); } catch { return; }
    if (!msg) return;
    const color = this.ctx.getTags(ws)[0];
    if (color === 'q' || color === 's') return;
    if (msg.chat) { // players only: spectators never see or send it
      const text = String(msg.chat).trim().slice(0, 200), log = (await this.ctx.storage.get('chat')) || [];
      if (!text || Date.now() - (log.findLast(l => l.from === color)?.at || 0) < 500) return;
      const line = { from: color, text, at: Date.now() };
      await this.ctx.storage.put('chat', [...log, line].slice(-50));
      for (const s of this.live()) if (this.ctx.getTags(s)[0] !== 's') s.send(JSON.stringify({ t: 'chat', ...line }));
      return;
    }
    if (msg.profile) { // name and picture shown to the other player
      const pic = msg.profile.pic, user = await this.ctx.storage.get('user:' + color);
      const name = user || (String(msg.profile.name || '').replace(/\*/g, '').slice(0, 16) || 'Guest') + '*';
      const ok = typeof pic === 'string' && pic.length <= 20000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(pic);
      await this.ctx.storage.put('profile:' + color, { name, pic: ok ? pic : '' });
      return this.presence();
    }
    const moves = (await this.ctx.storage.get('moves')) || [];
    let end = await this.ctx.storage.get('end');
    if (!end && (await this.flagged())) return this.finish(await this.flagged());
    if (msg.resign || msg.draw) return this.offer(ws, color, msg, moves, end);
    const uci = msg.uci;
    if (end || 'wb'[moves.length % 2] !== color || !isLegal(moves, uci)) {
      ws.send(JSON.stringify({ t: 'state', color, moves })); // resync
      return;
    }
    // Clocks start once White has made the first move.
    const c = await this.ctx.storage.get('clock');
    if (c?.tc) {
      if (c.since) c[color] -= Date.now() - c.since;
      c.since = Date.now();
      await this.ctx.storage.put('clock', c);
    }
    moves.push(uci);
    await this.ctx.storage.put('moves', moves);
    await this.ctx.storage.delete('offer');
    const list = [startPos()];
    for (const u of moves) list.push(mv(list.at(-1), 8 - u[1], FL.indexOf(u[0]), 8 - u[3], FL.indexOf(u[2]), u[4]?.toUpperCase()));
    const over = ending(list);
    for (const other of this.ctx.getWebSockets()) {
      if (other !== ws) other.send(JSON.stringify({ t: 'move', uci }));
    }
    if (over) return this.finish(over);
    await this.publish();
    await this.schedule((await this.ctx.storage.get('away')) || {});
    this.broadcast({ t: 'clock', clock: await this.clock() });
  }

  // Resignations and draw offers.
  async offer(ws, color, msg, moves, end) {
    if (end || !moves.length) return;
    const others = this.ctx.getWebSockets().filter(s => s !== ws && this.ctx.getTags(s)[0] !== 's');
    const offer = await this.ctx.storage.get('offer');
    const theirs = offer && offer !== color;
    let result;
    if (msg.resign) result = { winner: color === 'w' ? 'b' : 'w', reason: 'resignation' };
    else if (theirs && (msg.draw === 'accept' || msg.draw === 'offer')) result = { winner: null, reason: 'agreement' };
    else if (msg.draw === 'offer') {
      await this.ctx.storage.put('offer', color);
      for (const s of others) s.send(JSON.stringify({ t: 'offer' }));
    } else if (msg.draw === 'decline' && theirs) {
      await this.ctx.storage.delete('offer');
      for (const s of others) s.send(JSON.stringify({ t: 'declined' }));
    }
    if (result) await this.finish(result);
  }

  webSocketClose(ws) { return this.left(ws); }
  webSocketError(ws) { return this.left(ws); }

  // Once both players have joined, whoever disconnects has 15 seconds to return.
  async left(ws) {
    const color = this.ctx.getTags(ws)[0];
    if (color === 'q' || color === 's') return;
    const seats = (await this.ctx.storage.get('seats')) || [];
    if (color && seats.length === 2 && !(await this.ctx.storage.get('end')) && !this.online(ws).has(color)) {
      const away = (await this.ctx.storage.get('away')) || {};
      away[color] ??= Date.now() + 15000;
      await this.ctx.storage.put('away', away);
      await this.schedule(away);
    }
    await this.presence(ws);
  }

  broadcast(msg) {
    for (const s of this.live()) s.send(JSON.stringify(msg));
  }

  // Time left for both sides right now, and whose clock is running.
  async clock() {
    const c = await this.ctx.storage.get('clock');
    if (!c?.tc) return { tc: 0 };
    const moves = (await this.ctx.storage.get('moves')) || [];
    const run = c.since ? 'wb'[moves.length % 2] : null;
    const left = { w: c.w, b: c.b };
    if (run) left[run] = Math.max(0, left[run] - (Date.now() - c.since));
    return { tc: c.tc, ...left, run };
  }

  async flagged() {
    const c = await this.clock();
    return c.run && c[c.run] <= 0 ? { winner: c.run === 'w' ? 'b' : 'w', reason: 'timeout' } : null;
  }

  async finish(end) {
    const c = await this.clock();
    if (c.tc) await this.ctx.storage.put('clock', { tc: c.tc, w: c.w, b: c.b, since: null });
    await this.ctx.storage.put('end', end);
    await this.ctx.storage.deleteAlarm();
    this.broadcast({ t: 'clock', clock: await this.clock() });
    this.broadcast({ t: 'end', end });
    await this.publish();
  }

  // One alarm covers both the 15-second rule and a flag falling.
  async schedule(away) {
    const times = Object.values(away);
    const c = await this.clock();
    if (c.run) times.push(Date.now() + c[c.run]);
    if (times.length && !(await this.ctx.storage.get('end'))) await this.ctx.storage.setAlarm(Math.min(...times));
    else await this.ctx.storage.deleteAlarm();
  }

  async alarm() {
    if (await this.ctx.storage.get('end')) return;
    const away = (await this.ctx.storage.get('away')) || {};
    const timeout = await this.flagged();
    if (timeout) return this.finish(timeout);
    const [first] = Object.entries(away).sort((a, b) => a[1] - b[1]);
    if (first && first[1] <= Date.now()) return this.finish({ winner: first[0] === 'w' ? 'b' : 'w', reason: 'abandonment' });
    await this.schedule(away);
  }

  live(gone) { return this.ctx.getWebSockets().filter(s => s !== gone && s.readyState === 1); }
  online(gone) { return new Set(this.live(gone).map(s => this.ctx.getTags(s)[0]).filter(t => t !== 's')); }

  async presence(gone) {
    const n = this.online(gone).size;
    const joined = ((await this.ctx.storage.get('seats')) || []).length === 2;
    const away = (await this.ctx.storage.get('away')) || {};
    const players = { w: await this.ctx.storage.get('profile:w'), b: await this.ctx.storage.get('profile:b') };
    for (const s of this.live(gone)) {
      const other = this.ctx.getTags(s)[0] === 'w' ? 'b' : 'w';
      s.send(JSON.stringify({ t: 'peers', n, joined, players, on: [...this.online(gone)], left: away[other] ? Math.max(0, away[other] - Date.now()) : null }));
    }
    await this.publish();
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname.startsWith('/auth/')) {
      return env.ROOMS.get(env.ROOMS.idFromName('accounts')).fetch(request);
    }
    if (new URL(request.url).pathname === '/live') {
      return Response.json(await env.ROOMS.get(env.ROOMS.idFromName('social')).liveList());
    }
    if (new URL(request.url).pathname === '/social') {
      if (request.method !== 'POST') return new Response('POST only', { status: 405 });
      // Friends need an account. The identity comes from the session, never from the page.
      const account = await env.ROOMS.get(env.ROOMS.idFromName('accounts')).account(request.headers.get('Cookie'));
      if (!account || request.headers.get('Origin') !== new URL(request.url).origin) return new Response('Sign in first', { status: 401 });
      let body;
      try { body = await request.json(); } catch { return new Response('Bad request', { status: 400 }); }
      return env.ROOMS.get(env.ROOMS.idFromName('social')).fetch(new Request(request.url, { method: 'POST', body: JSON.stringify({ ...body, id: account.social, user: account.username }) }));
    }
    if (new URL(request.url).pathname === '/match') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
      const queue = 'matchmaking-' + timeControl(new URL(request.url));
      return env.ROOMS.get(env.ROOMS.idFromName(queue)).fetch(request);
    }
    const m = new URL(request.url).pathname.match(/^\/ws\/([0-9a-f]{8})$/);
    if (m) {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
      return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};
