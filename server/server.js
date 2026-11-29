// Broziza FPS match server. Runs the same rules file as the game (src/sim.js) for every room.
// No dependencies: `node server/server.js`. Listens on $PORT (default 8787).
//   GET /        -> "ok" plus a count of rooms (also what wakes a sleeping free host)
//   WS  /ws      -> the game connection (JSON text messages)
'use strict';
const http = require('http'), crypto = require('crypto'), path = require('path');
const sim = require(path.join(__dirname, '..', 'src', 'sim.js')).sim;
const ROSTER = require(path.join(__dirname, '..', 'src', 'roster.json'));
const PORT = +process.env.PORT || 8787, TICK = 1 / 60, SNAP_EVERY = 3, MAX_ROOMS = 40, MAX_PLAYERS = 8;
const WEAPON_I = { pistol: 0, shotgun: 1, rocket: 2, smg: 3, sniper: 4, rail: 5 }, FX_I = { puff: 0, blood: 1, boom: 2, beam: 3 };
const IDLE_MS = +process.env.IDLE_MS || 120000;   // a connection that says nothing for this long is dropped
const rooms = new Map(), conns = new Set(); let nextConn = 1;

// ---------------------------------------------------------------- tiny WebSocket layer
function wsAccept(req, socket) {
  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket') { socket.destroy(); return null; }
  const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
  socket.setNoDelay(true);
  const c = { id: nextConn++, socket, open: true, buf: Buffer.alloc(0), frag: [], onmsg: null, onclose: null, room: null, seen: Date.now() };
  conns.add(c);
  function frame(op, payload) {
    if (!c.open) return;
    const n = payload.length; let h;
    if (n < 126) h = Buffer.from([0x80 | op, n]);
    else if (n < 65536) { h = Buffer.alloc(4); h[0] = 0x80 | op; h[1] = 126; h.writeUInt16BE(n, 2); }
    else { h = Buffer.alloc(10); h[0] = 0x80 | op; h[1] = 127; h.writeUInt32BE(0, 2); h.writeUInt32BE(n, 6); }
    try { socket.write(Buffer.concat([h, payload])); } catch (e) {}
  }
  c.send = obj => frame(1, Buffer.from(typeof obj === 'string' ? obj : JSON.stringify(obj)));
  c.close = () => { if (!c.open) return; frame(8, Buffer.alloc(0)); c.open = false; conns.delete(c); try { socket.end(); } catch (e) {} if (c.onclose) c.onclose(); };
  socket.on('data', d => {
    c.seen = Date.now(); c.buf = Buffer.concat([c.buf, d]);
    if (c.buf.length > 1 << 16) return c.close();
    for (;;) {
      if (c.buf.length < 2) return;
      const b0 = c.buf[0], b1 = c.buf[1], op = b0 & 15, masked = b1 & 128; let len = b1 & 127, off = 2;
      if (len === 126) { if (c.buf.length < 4) return; len = c.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (c.buf.length < 10) return; len = c.buf.readUInt32BE(6); off = 10; }
      if (!masked) return c.close();
      if (c.buf.length < off + 4 + len) return;
      const mask = c.buf.slice(off, off + 4), data = Buffer.from(c.buf.slice(off + 4, off + 4 + len));
      for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
      c.buf = c.buf.slice(off + 4 + len);
      if (op === 8) return c.close();
      if (op === 9) { frame(10, data); continue; }
      if (op === 10) continue;
      c.frag.push(data);
      if (b0 & 128) { const text = Buffer.concat(c.frag).toString(); c.frag = []; let m = null; try { m = JSON.parse(text); } catch (e) {} if (m && c.onmsg) { try { c.onmsg(m); } catch (e) { console.error('msg error', e); } } }
    }
  });
  const gone = () => { if (!c.open) return; c.open = false; conns.delete(c); if (c.onclose) c.onclose(); };
  socket.on('close', gone); socket.on('error', gone);
  return c;
}

// ---------------------------------------------------------------- rooms
const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v)) ? Math.max(lo, Math.min(hi, v)) : d;
function newCode() { for (let i = 0; i < 200; i++) { const c = String(1000 + Math.floor(Math.random() * 9000)); if (!rooms.has(c)) return c; } return null; }
function freeChar(room, want) {
  const taken = room.players.map(p => p.ch);
  if (Number.isInteger(want) && want >= 0 && want < ROSTER.length && taken.indexOf(want) < 0) return want;
  for (let i = 0; i < ROSTER.length; i++) if (!ROSTER[i].unlock && taken.indexOf(i) < 0) return i;
  for (let i = 0; i < ROSTER.length; i++) if (taken.indexOf(i) < 0) return i;
  return -1;
}
function lobbyMsg(room) { return { t: 'lobby', code: room.code, host: room.host, state: room.state, opts: room.opts, players: room.players.map(p => ({ id: p.c.id, ch: p.ch })) }; }
function tellAll(room, m) { const s = JSON.stringify(m); room.players.forEach(p => p.c.send(s)); }
function cleanOpts(o, cur) {
  o = o || {}; cur = cur || { fighters: 5, diff: 'normal', frags: 10, mode: 'dm' };
  return { fighters: num(o.fighters, 2, MAX_PLAYERS, cur.fighters) | 0, diff: sim.DIFF[o.diff] ? o.diff : cur.diff, frags: [5, 10, 15, 25].indexOf(o.frags) >= 0 ? o.frags : cur.frags, mode: sim.MODES[o.mode] ? o.mode : (cur.mode || 'dm') };
}
function leave(c) {
  const room = c.room; if (!room) return; c.room = null;
  const i = room.players.findIndex(p => p.c === c); if (i < 0) return;
  const p = room.players[i]; room.players.splice(i, 1);
  if (room.S && p.fid != null) { const f = room.S.fighters[p.fid]; if (f) { f.isBot = true; f.input = null; f.bot = sim.newBot(); } }   // a bot takes over their seat
  if (!room.players.length) { clearInterval(room.timer); rooms.delete(room.code); return; }
  if (room.host === c.id) room.host = room.players[0].c.id;
  tellAll(room, lobbyMsg(room));
}
function whoMsg(S) { return { t: 'who', fighters: S.fighters.map(f => ({ id: f.id, ch: f.ch, bot: f.isBot ? 1 : 0, x: f.x, y: f.y, ang: f.ang })) }; }
// someone walks into a match that is already running: they take over a bot's seat, or get a new one if there is room
function joinLive(room, p) {
  const S = room.S;
  let f = S.fighters.find(g => g.isBot && g.ch === p.ch);
  if (!f) f = S.fighters.filter(g => g.isBot).sort((a, b) => a.frags - b.frags)[0];
  if (f) { f.isBot = false; f.bot = null; f.input = null; f.ch = p.ch; f.name = ROSTER[p.ch].name; f.frags = 0; f.deaths = 0; f.respawnT = 0; f.level = 0; if (S.bounty === f.id) S.bounty = -1; }
  else if (S.fighters.length < MAX_PLAYERS) { f = sim.makeFighter(S.fighters.length, p.ch, false, ROSTER[p.ch]); S.fighters.push(f); }
  else return false;
  sim.respawn(S, f, false);
  p.fid = f.id; p.inp = { fwd: 0, strafe: 0, ang: f.ang, fire: false, sw: null };
  const who = whoMsg(S);
  room.players.forEach(q => { if (q !== p && q.fid != null) q.c.send(who); });
  p.c.send({ t: 'start', you: p.fid, map: S.map.key, fighters: who.fighters, pre: Math.max(0, room.pre), opts: { fragLimit: S.opts.fragLimit, difficulty: room.opts.diff, timeLimit: 300, mode: S.opts.mode } });
  return true;
}
function startMatch(room) {
  const humans = room.players.map(p => p.ch);
  const pool = ROSTER.map((d, i) => i).filter(i => !ROSTER[i].unlock || humans.indexOf(i) >= 0);
  const total = Math.max(room.opts.fighters, humans.length);
  const S = sim.newMatch({ seed: (Date.now() & 0xffffff) + 17, roster: ROSTER, pool, players: humans, bots: total - humans.length, difficulty: room.opts.diff, fragLimit: room.opts.frags, timeLimit: 300, mode: room.opts.mode });
  room.S = S; room.state = 'play'; room.pre = 3.2; room.tick = 0; room.last = Date.now(); room.acc = 0; room.evq = [];
  room.players.forEach((p, i) => { p.fid = i; p.inp = { fwd: 0, strafe: 0, ang: S.fighters[i].ang, fire: false, sw: null }; });
  const fighters = S.fighters.map(f => ({ id: f.id, ch: f.ch, bot: f.isBot ? 1 : 0, x: f.x, y: f.y, ang: f.ang }));
  room.players.forEach(p => p.c.send({ t: 'start', you: p.fid, map: S.map.key, fighters, pre: room.pre, opts: { fragLimit: S.opts.fragLimit, difficulty: room.opts.diff, timeLimit: 300, mode: S.opts.mode } }));
  clearInterval(room.timer); room.timer = setInterval(() => tickRoom(room), 1000 / 60);
}
const r3 = v => Math.round(v * 1000) / 1000, r2 = v => Math.round(v * 100) / 100;
function snapshot(room) {
  const S = room.S;
  const f = S.fighters.map(g => [r3(g.x), r3(g.y), r3(g.ang), g.hp, g.alive ? 1 : 0, WEAPON_I[g.weapon], g.frags, g.deaths, r2(Math.max(0, g.fireT)), r2(Math.max(0, g.painT)), r2(Math.max(0, g.protectT)), g.moving ? 1 : 0, g.ammo.shells, g.ammo.rockets, (g.has.shotgun ? 1 : 0) | (g.has.rocket ? 2 : 0) | (g.has.smg ? 4 : 0) | (g.has.sniper ? 8 : 0) | (g.has.rail ? 16 : 0), r2(Math.max(0, g.respawnT)), g.killedBy, r2(Math.max(0, g.cd)), g.isBot ? 1 : 0, g.ammo.rounds, g.ammo.slugs, g.ammo.cells, r2(Math.max(0, g.chargeT)), g.level | 0]);
  const fx = []; for (const e of S.fx) if (!e.sent) { e.sent = true; fx.push([FX_I[e.kind], r2(e.x), r2(e.y), r2(e.z)]); }
  let pk = 0; S.pickups.forEach((p, i) => { if (p.t > 0) pk |= 1 << i; });
  const m = { t: 'snap', k: room.tick, tl: r2(S.timeLeft), pre: r2(Math.max(0, room.pre)), f, pk, pr: S.projectiles.map(p => [r2(p.x), r2(p.y)]), fx, ev: room.evq, over: S.over ? 1 : 0, win: S.winner, b: S.bounty };
  room.evq = [];
  tellAll(room, m);
}
function tickRoom(room) {
  const S = room.S; if (!S) return;
  const now = Date.now(); room.acc += Math.min(0.25, (now - room.last) / 1000); room.last = now;
  while (room.acc >= TICK) {
    room.acc -= TICK; room.tick++;
    if (room.pre > 0) room.pre -= TICK;
    else if (!S.over) {
      for (const p of room.players) {
        const f = S.fighters[p.fid]; if (!f || f.isBot) continue;
        f.input = { fwd: p.inp.fwd, strafe: p.inp.strafe, turn: f.alive ? sim.angDiff(p.inp.ang, f.ang) : 0, fire: p.inp.fire, sw: p.inp.sw }; p.inp.sw = null;
      }
      sim.step(S, TICK);
      if (S.events.length) { for (const e of S.events) room.evq.push(e); S.events.length = 0; }
    }
    if (room.tick % SNAP_EVERY === 0) snapshot(room);
    if (S.over && !room.overAt) room.overAt = now;
  }
  if (room.overAt && now - room.overAt > 4000) { clearInterval(room.timer); room.timer = null; room.overAt = 0; room.S = null; room.state = 'lobby'; room.players.forEach(p => { p.fid = null; }); tellAll(room, lobbyMsg(room)); }
}
function onMsg(c, m) {
  const room = c.room;
  if (m.t === 'in') {
    if (!room || !room.S) return; const p = room.players.find(q => q.c === c); if (!p || p.fid == null) return;
    p.inp.fwd = num(m.f, -1, 1, 0); p.inp.strafe = num(m.s, -1, 1, 0); p.inp.ang = num(m.a, -7, 7, p.inp.ang); p.inp.fire = !!m.b;
    if (m.w === 'next' || sim.WEAPONS[m.w]) p.inp.sw = m.w;
  } else if (m.t === 'create') {
    if (room) leave(c);
    if (rooms.size >= MAX_ROOMS) return c.send({ t: 'err', msg: 'Server is full. Try again in a bit.' });
    const code = newCode(); if (!code) return c.send({ t: 'err', msg: 'Could not make a room.' });
    const r = { code, host: c.id, players: [], opts: cleanOpts(m.opts), state: 'lobby', S: null, timer: null };
    r.players.push({ c, ch: freeChar(r, m.ch), fid: null }); rooms.set(code, r); c.room = r;
    c.send({ t: 'you', id: c.id }); tellAll(r, lobbyMsg(r));
  } else if (m.t === 'join') {
    if (room) leave(c);
    const r = rooms.get(String(m.code || ''));
    if (!r) return c.send({ t: 'err', msg: 'No room with that code.' });
    if (r.players.length >= MAX_PLAYERS) return c.send({ t: 'err', msg: 'That room is full.' });
    const p = { c, ch: freeChar(r, m.ch), fid: null }; r.players.push(p); c.room = r;
    c.send({ t: 'you', id: c.id }); tellAll(r, lobbyMsg(r));
    if (r.state === 'play' && r.S && !r.S.over) joinLive(r, p);   // otherwise they wait in the lobby for the next match
  } else if (m.t === 'opts') { if (room && room.host === c.id && room.state === 'lobby') { room.opts = cleanOpts(m.opts, room.opts); tellAll(room, lobbyMsg(room)); } }
  else if (m.t === 'start') { if (room && room.host === c.id && room.state === 'lobby') startMatch(room); }
  else if (m.t === 'leave') leave(c);
  else if (m.t === 'ping') c.send({ t: 'pong', n: m.n });
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
  res.end('Broziza FPS match server: ok. rooms ' + rooms.size + '\n');
});
server.on('upgrade', (req, socket) => {
  const c = wsAccept(req, socket); if (!c) return;
  c.onmsg = m => onMsg(c, m); c.onclose = () => leave(c);
});
setInterval(() => { const now = Date.now(); for (const c of Array.from(conns)) if (now - c.seen > IDLE_MS) c.close(); }, Math.min(15000, IDLE_MS / 2)).unref();
server.listen(PORT, () => console.log('Broziza FPS match server on port ' + PORT));
module.exports = { server, rooms };
