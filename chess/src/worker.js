import { DurableObject } from 'cloudflare:workers';
import '../site/rules.js';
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

export class Room extends DurableObject {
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
    if (new URL(request.url).pathname === '/match') return this.match();
    const token = new URL(request.url).searchParams.get('token');
    if (!token || token.length > 64) return new Response('Bad token', { status: 400 });
    const [client, server] = Object.values(new WebSocketPair());
    const seats = (await this.ctx.storage.get('seats')) || [];
    let i = seats.indexOf(token);
    if (i < 0 && seats.length < 2) {
      i = seats.push(token) - 1;
      await this.ctx.storage.put('seats', seats);
    }
    if (i < 0) {
      server.accept();
      server.send(JSON.stringify({ t: 'full' }));
      server.close(1000, 'full');
    } else {
      const color = 'wb'[i];
      for (const old of this.ctx.getWebSockets(color)) old.close(1000, 'replaced');
      this.ctx.acceptWebSocket(server, [color]);
      const moves = (await this.ctx.storage.get('moves')) || [];
      const end = await this.ctx.storage.get('end'), offer = await this.ctx.storage.get('offer');
      server.send(JSON.stringify({ t: 'state', color, moves, end, offer }));
      const away = (await this.ctx.storage.get('away')) || {};
      delete away[color];
      await this.ctx.storage.put('away', away);
      await this.schedule(away);
      await this.presence();
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    let msg;
    try { msg = JSON.parse(message); } catch { return; }
    if (!msg) return;
    const color = this.ctx.getTags(ws)[0];
    if (color === 'q') return;
    const moves = (await this.ctx.storage.get('moves')) || [];
    const end = await this.ctx.storage.get('end');
    if (msg.resign || msg.draw) return this.offer(ws, color, msg, moves, end);
    const uci = msg.uci;
    if (end || 'wb'[moves.length % 2] !== color || !isLegal(moves, uci)) {
      ws.send(JSON.stringify({ t: 'state', color, moves })); // resync
      return;
    }
    moves.push(uci);
    await this.ctx.storage.put('moves', moves);
    await this.ctx.storage.delete('offer');
    const list = [startPos()];
    for (const u of moves) list.push(mv(list.at(-1), 8 - u[1], FL.indexOf(u[0]), 8 - u[3], FL.indexOf(u[2]), u[4]?.toUpperCase()));
    const over = ending(list);
    if (over) await this.ctx.storage.put('end', over);
    for (const other of this.ctx.getWebSockets()) {
      if (other !== ws) other.send(JSON.stringify({ t: 'move', uci }));
    }
  }

  // Resignations and draw offers.
  async offer(ws, color, msg, moves, end) {
    if (end || !moves.length) return;
    const others = this.ctx.getWebSockets().filter(s => s !== ws);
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
    if (result) {
      await this.ctx.storage.put('end', result);
      for (const s of this.ctx.getWebSockets()) s.send(JSON.stringify({ t: 'end', end: result }));
    }
  }

  webSocketClose(ws) { return this.left(ws); }
  webSocketError(ws) { return this.left(ws); }

  // Once both players have joined, whoever disconnects has 15 seconds to return.
  async left(ws) {
    const color = this.ctx.getTags(ws)[0];
    if (color === 'q') return;
    const seats = (await this.ctx.storage.get('seats')) || [];
    if (color && seats.length === 2 && !(await this.ctx.storage.get('end')) && !this.online(ws).has(color)) {
      const away = (await this.ctx.storage.get('away')) || {};
      away[color] ??= Date.now() + 15000;
      await this.ctx.storage.put('away', away);
      await this.schedule(away);
    }
    await this.presence(ws);
  }

  async schedule(away) {
    const times = Object.values(away);
    if (times.length) await this.ctx.storage.setAlarm(Math.min(...times));
    else await this.ctx.storage.deleteAlarm();
  }

  async alarm() {
    const away = (await this.ctx.storage.get('away')) || {};
    const [first] = Object.entries(away).sort((a, b) => a[1] - b[1]);
    if (!first || (await this.ctx.storage.get('end'))) return;
    if (first[1] > Date.now()) return this.schedule(away);
    const end = { winner: first[0] === 'w' ? 'b' : 'w', reason: 'abandonment' };
    await this.ctx.storage.put('end', end);
    for (const s of this.ctx.getWebSockets()) if (s.readyState === 1) s.send(JSON.stringify({ t: 'end', end }));
  }

  live(gone) { return this.ctx.getWebSockets().filter(s => s !== gone && s.readyState === 1); }
  online(gone) { return new Set(this.live(gone).map(s => this.ctx.getTags(s)[0])); }

  async presence(gone) {
    const n = this.online(gone).size;
    const joined = ((await this.ctx.storage.get('seats')) || []).length === 2;
    const away = (await this.ctx.storage.get('away')) || {};
    for (const s of this.live(gone)) {
      const other = this.ctx.getTags(s)[0] === 'w' ? 'b' : 'w';
      s.send(JSON.stringify({ t: 'peers', n, joined, left: away[other] ? Math.max(0, away[other] - Date.now()) : null }));
    }
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/match') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
      return env.ROOMS.get(env.ROOMS.idFromName('matchmaking')).fetch(request);
    }
    const m = new URL(request.url).pathname.match(/^\/ws\/([0-9a-f]{8})$/);
    if (m) {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
      return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};
