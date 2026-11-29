// Broziza FPS — rules. No DOM in this file, so it runs headless in Node for tests.
(function (root) {
'use strict';
var FF = (typeof module !== 'undefined' && module.exports) ? module.exports : (root.FF = root.FF || {});
var TAU = Math.PI * 2;

function rng(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function angDiff(a, b) { var d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }

// ---------------------------------------------------------------- map
// # brick  % concrete  T tech  C crate  P poster wall
// S spawn  h health  a shells  r rockets  G shotgun  R rocket launcher  M smg  N sniper rifle  Z railgun
var MAPS = {
  warehouse: {
    name: 'THE WAREHOUSE',
    rows: [
      '###########################',
      '#S....#.......h.......#..S#',
      '#.CC..#..%%%..R..%%%..#...#',
      '#.C......%...S.....%....C.#',
      '#....##..%..G...a..%..##..#',
      '#.a..#.................#.h#',
      '###.##..TT..#P#..TT..##.###',
      '#..M....T.........T.......#',
      '#.h...S......Z......S...a.#',
      '#.......T.........T....M..#',
      '###.##..TT..#P#..TT..##.###',
      '#.h..#.................#.a#',
      '#....##..%..r...G..%..##..#',
      '#.C......%...S.....%....C.#',
      '#.CC..#..%%%..N..%%%..#...#',
      '#S....#.......h.......#..S#',
      '###########################'
    ]
  }
};
var WALLCODE = { '#': 1, '%': 2, 'T': 3, 'C': 4, 'P': 5 };
var PICKCODE = { h: 'health', a: 'shells', r: 'rockets', G: 'shotgun', R: 'launcher', M: 'smg', N: 'sniper', Z: 'railgun' };

function loadMap(key) {
  var def = MAPS[key], rows = def.rows, h = rows.length, w = rows[0].length;
  var grid = new Uint8Array(w * h), spawns = [], picks = [];
  for (var y = 0; y < h; y++) {
    if (rows[y].length !== w) throw new Error('map row ' + y + ' is ' + rows[y].length + ' wide, expected ' + w);
    for (var x = 0; x < w; x++) {
      var c = rows[y][x];
      if (WALLCODE[c]) grid[y * w + x] = WALLCODE[c];
      else if (c === 'S') spawns.push({ x: x + 0.5, y: y + 0.5 });
      else if (PICKCODE[c]) picks.push({ kind: PICKCODE[c], x: x + 0.5, y: y + 0.5 });
    }
  }
  return { key: key, name: def.name, w: w, h: h, grid: grid, spawns: spawns, picks: picks };
}
function solid(map, x, y) {
  var ix = x | 0, iy = y | 0;
  if (ix < 0 || iy < 0 || ix >= map.w || iy >= map.h) return 1;
  return map.grid[iy * map.w + ix];
}

// DDA ray. Returns distance along (dx,dy) (unit vector) to the first wall.
function castRay(map, px, py, dx, dy, out) {
  var mapX = px | 0, mapY = py | 0;
  var ddx = dx === 0 ? 1e30 : Math.abs(1 / dx), ddy = dy === 0 ? 1e30 : Math.abs(1 / dy);
  var stepX, stepY, sx, sy, side = 0;
  if (dx < 0) { stepX = -1; sx = (px - mapX) * ddx; } else { stepX = 1; sx = (mapX + 1 - px) * ddx; }
  if (dy < 0) { stepY = -1; sy = (py - mapY) * ddy; } else { stepY = 1; sy = (mapY + 1 - py) * ddy; }
  var tile = 0, guard = 0;
  while (!tile && guard++ < 128) {
    if (sx < sy) { sx += ddx; mapX += stepX; side = 0; } else { sy += ddy; mapY += stepY; side = 1; }
    if (mapX < 0 || mapY < 0 || mapX >= map.w || mapY >= map.h) { tile = 1; break; }
    tile = map.grid[mapY * map.w + mapX];
  }
  var dist = side === 0 ? sx - ddx : sy - ddy;
  if (out) { out.dist = dist; out.side = side; out.tile = tile; out.mapX = mapX; out.mapY = mapY; }
  return dist;
}
function los(map, ax, ay, bx, by) {
  var dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1e-6) return true;
  return castRay(map, ax, ay, dx / d, dy / d) >= d - 0.01;
}
// BFS over floor tiles. Returns [{x,y}...] of tile centres from start to goal (inclusive), or null.
function findPath(map, sx, sy, gx, gy) {
  var w = map.w, h = map.h, s = (sy | 0) * w + (sx | 0), g = (gy | 0) * w + (gx | 0);
  if (map.grid[s] || map.grid[g]) return null;
  if (s === g) return [{ x: (gx | 0) + 0.5, y: (gy | 0) + 0.5 }];
  var prev = new Int32Array(w * h).fill(-1), q = new Int32Array(w * h), qh = 0, qt = 0;
  prev[s] = s; q[qt++] = s;
  var N = [1, -1, w, -w];
  while (qh < qt) {
    var c = q[qh++];
    if (c === g) break;
    for (var i = 0; i < 4; i++) {
      var n = c + N[i];
      if (n < 0 || n >= w * h || prev[n] !== -1 || map.grid[n]) continue;
      if ((i < 2) && ((n / w | 0) !== (c / w | 0))) continue;
      prev[n] = c; q[qt++] = n;
    }
  }
  if (prev[g] === -1) return null;
  var path = [], cur = g;
  while (cur !== s) { path.push({ x: (cur % w) + 0.5, y: (cur / w | 0) + 0.5 }); cur = prev[cur]; }
  path.push({ x: (s % w) + 0.5, y: (s / w | 0) + 0.5 });
  path.reverse();
  return path;
}

// ---------------------------------------------------------------- tuning
var WEAPONS = {
  pistol:  { name: 'PISTOL',  cd: 0.30, dmg: [11, 17], pellets: 1, spread: 0.012, ammo: null },
  shotgun: { name: 'SHOTGUN', cd: 0.85, dmg: [6, 10],  pellets: 7, spread: 0.085, ammo: 'shells' },
  rocket:  { name: 'ROCKETS', cd: 0.95, proj: true, ammo: 'rockets' },
  // smg: first 3 bullets tight, then the spread widens; resets after 0.25 s off the trigger
  smg:     { name: 'SMG',     cd: 0.10, dmg: [8, 8],   pellets: 1, spread: 0.008, bloom: 0.013, bloomMax: 0.095, ammo: 'rounds' },
  sniper:  { name: 'SNIPER',  cd: 1.40, dmg: [75, 75], pellets: 1, spread: 0, ammo: 'slugs' },
  // rail: one press starts a 0.7 s charge, then it fires by itself: 100 to the first fighter, 75 to each one behind, stops at a wall
  rail:    { name: 'RAILGUN', cd: 1.80, charge: 0.7, rail: true, dmg: [100, 75], ammo: 'cells' }
};
var ORDER = ['pistol', 'smg', 'shotgun', 'sniper', 'rocket', 'rail'];
var AMMOMAX = { shells: 40, rockets: 12, rounds: 120, slugs: 12, cells: 4 };
// weapon boxes: which gun, how much ammo comes with it, and how long the box takes to come back (the rarity)
var GUNBOX = {
  smg:      { w: 'smg',     n: 40, back: 16 },
  shotgun:  { w: 'shotgun', n: 8,  back: 16 },
  sniper:   { w: 'sniper',  n: 4,  back: 30 },
  launcher: { w: 'rocket',  n: 4,  back: 30 },
  railgun:  { w: 'rail',    n: 2,  back: 45 }
};
var MODES = { dm: 'DEATHMATCH', gun: 'GUN GAME', bounty: 'BOUNTY' };
// gun game: you carry exactly the gun for your rung of the ladder, with no ammo to worry about
function setLadder(f) {
  var w = ORDER[Math.min(f.level, ORDER.length - 1)];
  f.has = {}; f.has[w] = true; f.weapon = w; f.chargeT = 0; f.burst = 0;
  f.ammo = { shells: 999, rockets: 999, rounds: 999, slugs: 999, cells: 999 };
}
function noAmmo() { return { shells: 0, rockets: 0, rounds: 0, slugs: 0, cells: 0 }; }
var T = {
  radius: 0.25, hitRadius: 0.28, assistRadius: 0.40, speed: 3.5,
  respawn: 2.8, protect: 1.5, pickupRespawn: 16,
  rocketSpeed: 9.5, rocketDirect: 85, rocketSplash: 70, rocketRadius: 1.7,
  maxHp: 100
};
var DIFF = {
  easy:   { turn: 3.0, react: 0.65, err: 0.17,  speed: 0.80, dmg: 0.6 },
  normal: { turn: 4.6, react: 0.42, err: 0.10,  speed: 0.90, dmg: 0.8 },
  hard:   { turn: 5.6, react: 0.34, err: 0.08,  speed: 0.95, dmg: 0.88 }
};
// How each play style bends the bot. range = how far it likes to stand.
var STYLES = {
  rusher:   { range: -1.5, err: 1.15, strafe: 1.0, hunt: 1.0 },
  sniper:   { range: 3.0,  err: 0.65, strafe: 0.5, hunt: 0.5 },
  camper:   { range: 1.0,  err: 0.80, strafe: 0.3, hunt: 0.15 },
  wildcard: { range: 0.0,  err: 1.35, strafe: 1.6, hunt: 0.8 }
};

// ---------------------------------------------------------------- match
function newMatch(opts) {
  var o = {
    seed: opts.seed || 1, map: opts.map || 'warehouse',
    roster: opts.roster, playerChar: opts.playerChar | 0,
    bots: opts.bots == null ? 5 : opts.bots, difficulty: opts.difficulty || 'normal',
    fragLimit: opts.fragLimit || 10, timeLimit: opts.timeLimit || 240,
    allBots: !!opts.allBots,
    mode: MODES[opts.mode] ? opts.mode : 'dm'   // dm = deathmatch, gun = gun game, bounty
  };
  if (o.mode === 'gun') o.fragLimit = ORDER.length;
  var S = {
    opts: o, rnd: rng(o.seed), map: loadMap(o.map), t: 0, timeLeft: o.timeLimit,
    fighters: [], pickups: [], projectiles: [], fx: [], events: [],
    over: false, winner: -1, bounty: -1
  };
  // gun game: your gun comes from the ladder, so only the health boxes are live
  S.pickups = S.map.picks.map(function (p) { return { kind: p.kind, x: p.x, y: p.y, t: o.mode === 'gun' && p.kind !== 'health' ? 1e9 : 0 }; });
  // Player takes their chosen character; bots take the rest of the roster in order.
  // pool = roster indices allowed in this match (locked characters are left out); at most 8 fighters
  // online: opts.players lists the characters of the human players; they take the first seats
  var pool = opts.pool || o.roster.map(function (d, i) { return i; }), humans = opts.players || [o.playerChar], order = humans.slice();
  for (var i = 0; i < pool.length; i++) if (order.indexOf(pool[i]) < 0) order.push(pool[i]);
  var n = Math.min(order.length, o.bots + humans.length, 8);
  for (var k = 0; k < n; k++) {
    var f = makeFighter(k, order[k], o.allBots || k >= humans.length, o.roster[order[k]]);
    S.fighters.push(f);
  }
  for (var j = 0; j < S.fighters.length; j++) respawn(S, S.fighters[j], true);
  return S;
}
function makeFighter(id, ch, isBot, def) {
  return {
    id: id, ch: ch, name: def.name, style: STYLES[def.style] ? def.style : 'rusher', isBot: isBot,
    x: 0, y: 0, ang: 0, hp: T.maxHp, alive: true, frags: 0, deaths: 0,
    weapon: 'pistol', has: { pistol: true }, ammo: noAmmo(), burst: 0, offT: 0, chargeT: 0, level: 0,
    cd: 0, respawnT: 0, painT: 0, fireT: 0, protectT: 0, deadT: 0, walk: 0, moving: false,
    lastHitBy: -1, lastHitT: -9, killedBy: -1,
    bot: isBot ? newBot() : null
  };
}
function newBot() { return { target: -1, seeT: 0, strafeDir: 1, strafeT: 0, path: null, pathT: 0, goal: null, goalT: 0, aimErr: 0, aimT: 0, lastSeen: null, stuckT: 0, sx: 0, sy: 0 }; }
function respawn(S, f, first) {
  var sp = S.map.spawns, best = [], i, j;
  for (i = 0; i < sp.length; i++) {
    var md = 99;
    for (j = 0; j < S.fighters.length; j++) {
      var g = S.fighters[j];
      if (g === f || (!g.alive && !first)) continue;
      if (first && j >= f.id) continue;
      md = Math.min(md, Math.hypot(g.x - sp[i].x, g.y - sp[i].y));
    }
    best.push({ i: i, d: md + S.rnd() * 1.5 });
  }
  best.sort(function (a, b) { return b.d - a.d; });
  var s = sp[best[0].i];
  f.x = s.x; f.y = s.y;
  f.ang = Math.atan2(S.map.h / 2 - s.y, S.map.w / 2 - s.x);
  f.hp = T.maxHp; f.alive = true; f.weapon = 'pistol'; f.has = { pistol: true };
  f.ammo = noAmmo(); f.burst = 0; f.offT = 0; f.chargeT = 0; f.cd = 0.3; f.painT = 0; f.fireT = 0; f.deadT = 0;
  f.protectT = first ? 0 : T.protect; f.lastHitBy = -1; f.killedBy = -1;
  if (f.bot) { f.bot.target = -1; f.bot.path = null; f.bot.goal = null; f.bot.lastSeen = null; f.bot.seeT = 0; }
  if (S.opts.mode === 'gun') setLadder(f);
  if (!first) S.events.push({ type: 'respawn', id: f.id });
}

function moveFighter(map, f, vx, vy, dt) {
  var r = T.radius, nx = f.x + vx * dt, ny = f.y + vy * dt;
  if (!blocked(map, nx, f.y, r)) f.x = nx;
  if (!blocked(map, f.x, ny, r)) f.y = ny;
}
function blocked(map, x, y, r) {
  return solid(map, x - r, y - r) || solid(map, x + r, y - r) || solid(map, x - r, y + r) || solid(map, x + r, y + r);
}

function hurt(S, g, amount, byId, weapon) {
  if (!g.alive || g.protectT > 0 || S.over) return;
  amount = Math.max(1, Math.round(amount));
  g.hp -= amount; g.painT = 0.25; g.lastHitBy = byId; g.lastHitT = S.t;
  S.events.push({ type: 'hurt', id: g.id, by: byId, amount: amount });
  if (g.hp <= 0) kill(S, g, byId, weapon);
}
function kill(S, g, byId, weapon) {
  g.alive = false; g.hp = 0; g.deaths++; g.deadT = 0; g.respawnT = T.respawn; g.killedBy = byId;
  var k = S.fighters[byId], mode = S.opts.mode, pts = 1, won = false;
  if (k && k !== g) {
    if (mode === 'bounty') {
      // the bounty is worth 3 and passes to whoever collects it; while you hold it your own kills pay 2
      if (S.bounty === g.id) { pts = 3; S.bounty = k.id; S.events.push({ type: 'bounty', id: k.id, from: g.id }); }
      else if (S.bounty === k.id) pts = 2;
      else if (S.bounty < 0) { S.bounty = k.id; S.events.push({ type: 'bounty', id: k.id, from: -1 }); }
    }
    k.frags += pts;
    if (mode === 'gun') { k.level++; if (k.level >= ORDER.length) won = true; else if (k.alive) { setLadder(k); k.cd = Math.max(k.cd, 0.35); } }
    else if (k.frags >= S.opts.fragLimit) won = true;
  } else {
    g.frags--;
    if (mode === 'bounty' && S.bounty === g.id) { S.bounty = -1; S.events.push({ type: 'bounty', id: -1, from: g.id }); }
  }
  S.events.push({ type: 'frag', killer: byId, victim: g.id, weapon: weapon, pts: pts });
  for (var i = 0; i < S.fighters.length; i++) { var b = S.fighters[i].bot; if (b && b.target === g.id) { b.target = -1; b.seeT = 0; } }
  if (won) endMatch(S, k.id);
}
function endMatch(S, winner) {
  if (S.over) return;
  S.over = true;
  var st = standings(S);
  S.winner = winner != null ? winner : st[0].id;
  S.events.push({ type: 'over', winner: S.winner });
}
function standings(S) {
  var gun = S.opts.mode === 'gun';
  return S.fighters.slice().sort(function (a, b) { return (gun ? (b.level || 0) - (a.level || 0) : 0) || (b.frags - a.frags) || (a.deaths - b.deaths) || (a.id - b.id); });
}

function fire(S, f) {
  var W = WEAPONS[f.weapon];
  if (S.opts.mode === 'gun' && W.ammo) f.ammo[W.ammo] = 999;
  if (W.ammo && f.ammo[W.ammo] <= 0) { f.weapon = bestWeapon(f, 99); W = WEAPONS[f.weapon]; if (W.ammo && f.ammo[W.ammo] <= 0) return; }
  f.cd = W.cd; f.fireT = 0.12;
  if (W.ammo) f.ammo[W.ammo]--;
  S.events.push({ type: 'shot', id: f.id, weapon: f.weapon, x: f.x, y: f.y });
  var scale = f.isBot ? DIFF[S.opts.difficulty].dmg : 1;
  if (W.proj) {
    S.projectiles.push({ owner: f.id, x: f.x + Math.cos(f.ang) * 0.3, y: f.y + Math.sin(f.ang) * 0.3, dx: Math.cos(f.ang), dy: Math.sin(f.ang), t: 0, scale: scale });
    return;
  }
  var res = { dist: 0, side: 0, tile: 0, mapX: 0, mapY: 0 };
  var spread = W.spread;
  if (W.bloom) { if (f.burst >= 3) spread = Math.min(W.bloomMax, W.spread + (f.burst - 2) * W.bloom); f.burst++; }
  for (var p = 0; p < W.pellets; p++) {
    var a = f.ang + (S.rnd() * 2 - 1) * spread;
    var dx = Math.cos(a), dy = Math.sin(a);
    var wall = castRay(S.map, f.x, f.y, dx, dy, res), bestD = wall, hit = null;
    var rr = f.isBot ? T.hitRadius : T.assistRadius;
    for (var i = 0; i < S.fighters.length; i++) {
      var g = S.fighters[i];
      if (g === f || !g.alive) continue;
      var ox = g.x - f.x, oy = g.y - f.y, t = ox * dx + oy * dy;
      if (t <= 0) continue;
      var perp2 = ox * ox + oy * oy - t * t;
      if (perp2 > rr * rr) continue;
      var d = t - Math.sqrt(rr * rr - perp2);
      if (d < bestD) { bestD = d; hit = g; }
    }
    if (hit) {
      var dmg = (W.dmg[0] + S.rnd() * (W.dmg[1] - W.dmg[0])) * scale;
      S.fx.push({ kind: 'blood', x: hit.x - dx * 0.2, y: hit.y - dy * 0.2, z: 0.45 + S.rnd() * 0.25, t: 0, life: 0.3 });
      if (hit.protectT <= 0) S.events.push({ type: 'hit', by: f.id, target: hit.id });
      hurt(S, hit, dmg, f.id, f.weapon);
    } else {
      S.fx.push({ kind: 'puff', x: f.x + dx * (wall - 0.06), y: f.y + dy * (wall - 0.06), z: 0.4 + S.rnd() * 0.25, t: 0, life: 0.25 });
    }
  }
}
function fireRail(S, f) {
  var W = WEAPONS.rail;
  if (S.opts.mode === 'gun') f.ammo.cells = 999;
  if (f.ammo.cells <= 0) return;
  f.ammo.cells--; f.cd = W.cd; f.fireT = 0.14;
  S.events.push({ type: 'shot', id: f.id, weapon: 'rail', x: f.x, y: f.y });
  var scale = f.isBot ? DIFF[S.opts.difficulty].dmg : 1, dx = Math.cos(f.ang), dy = Math.sin(f.ang);
  var res = { dist: 0, side: 0, tile: 0, mapX: 0, mapY: 0 }, wall = castRay(S.map, f.x, f.y, dx, dy, res);
  var rr = f.isBot ? T.hitRadius : T.assistRadius, hits = [], i;
  for (i = 0; i < S.fighters.length; i++) {
    var g = S.fighters[i]; if (g === f || !g.alive) continue;
    var ox = g.x - f.x, oy = g.y - f.y, t = ox * dx + oy * dy; if (t <= 0) continue;
    var perp2 = ox * ox + oy * oy - t * t; if (perp2 > rr * rr) continue;
    var d = t - Math.sqrt(rr * rr - perp2); if (d < wall) hits.push({ g: g, d: d });
  }
  hits.sort(function (a, b) { return a.d - b.d; });
  for (i = 0; i < hits.length; i++) {
    var h = hits[i].g;
    S.fx.push({ kind: 'blood', x: h.x - dx * 0.2, y: h.y - dy * 0.2, z: 0.5, t: 0, life: 0.3 });
    if (h.protectT <= 0) S.events.push({ type: 'hit', by: f.id, target: h.id });
    hurt(S, h, W.dmg[i === 0 ? 0 : 1] * scale, f.id, 'rail');
    if (S.over) break;
  }
  for (var q = 0.7; q < wall - 0.1; q += 0.5) S.fx.push({ kind: 'beam', x: f.x + dx * q, y: f.y + dy * q, z: 0.42, t: 0, life: 0.4 });
  S.fx.push({ kind: 'puff', x: f.x + dx * (wall - 0.06), y: f.y + dy * (wall - 0.06), z: 0.42, t: 0, life: 0.25 });
}
function explode(S, pr, direct) {
  S.fx.push({ kind: 'boom', x: pr.x, y: pr.y, z: 0.5, t: 0, life: 0.45 });
  S.events.push({ type: 'boom', x: pr.x, y: pr.y });
  for (var i = 0; i < S.fighters.length; i++) {
    var g = S.fighters[i];
    if (!g.alive) continue;
    var d = Math.hypot(g.x - pr.x, g.y - pr.y), dmg = 0;
    if (g === direct) dmg = T.rocketDirect;
    else if (d < T.rocketRadius && los(S.map, pr.x, pr.y, g.x, g.y)) dmg = T.rocketSplash * (1 - d / T.rocketRadius);
    if (dmg <= 0) continue;
    if (g.id === pr.owner) dmg *= 0.5; else dmg *= pr.scale;
    if (g.id !== pr.owner && g.protectT <= 0) S.events.push({ type: 'hit', by: pr.owner, target: g.id });
    hurt(S, g, dmg, pr.owner, 'rocket');
  }
}
function bestWeapon(f, dist) {
  if (f.has.rail && f.ammo.cells > 0 && dist > 4) return 'rail';
  if (f.has.sniper && f.ammo.slugs > 0 && dist > 6) return 'sniper';
  if (f.has.rocket && f.ammo.rockets > 0 && dist > 2.6) return 'rocket';
  if (f.has.shotgun && f.ammo.shells > 0 && dist < 4) return 'shotgun';
  if (f.has.smg && f.ammo.rounds > 0) return 'smg';
  if (f.has.shotgun && f.ammo.shells > 0 && dist < 8) return 'shotgun';
  if (f.has.sniper && f.ammo.slugs > 0 && dist > 3) return 'sniper';
  return 'pistol';
}
function cycleWeapon(f) {
  var i = ORDER.indexOf(f.weapon);
  for (var k = 1; k <= ORDER.length; k++) {
    var w = ORDER[(i + k) % ORDER.length], W = WEAPONS[w];
    if (f.has[w] && (!W.ammo || f.ammo[W.ammo] > 0)) { return w; }
  }
  return f.weapon;
}
function takePickup(S, f, p) {
  var took = false;
  if (S.opts.mode === 'gun' && p.kind !== 'health') return;
  if (p.kind === 'health') { if (f.hp < T.maxHp) { f.hp = Math.min(T.maxHp, f.hp + 30); took = true; } }
  else if (p.kind === 'shells') { if (f.ammo.shells < 40) { f.ammo.shells = Math.min(40, f.ammo.shells + 8); took = true; } }
  else if (p.kind === 'rockets') { if (f.ammo.rockets < 12) { f.ammo.rockets = Math.min(12, f.ammo.rockets + 3); took = true; } }
  else if (GUNBOX[p.kind]) {
    var B = GUNBOX[p.kind], am = WEAPONS[B.w].ammo;
    if (!f.has[B.w] || f.ammo[am] < AMMOMAX[am]) { var fresh = !f.has[B.w]; f.has[B.w] = true; f.ammo[am] = Math.min(AMMOMAX[am], f.ammo[am] + B.n); if (fresh && !(f.chargeT > 0)) f.weapon = B.w; took = true; }
  }
  if (took) { p.t = GUNBOX[p.kind] ? GUNBOX[p.kind].back : T.pickupRespawn; S.events.push({ type: 'pickup', id: f.id, kind: p.kind }); }
}

// ---------------------------------------------------------------- bots
var CTRL = { fwd: 0, strafe: 0, turn: 0, fire: false, sw: null };
function botThink(S, f, dt) {
  var b = f.bot, P = DIFF[S.opts.difficulty], ST = STYLES[f.style], c = CTRL, i;
  c.fwd = 0; c.strafe = 0; c.turn = 0; c.fire = false; c.sw = null;

  // who can I see?
  var tgt = b.target >= 0 ? S.fighters[b.target] : null;
  if (tgt && (!tgt.alive || !los(S.map, f.x, f.y, tgt.x, tgt.y))) { tgt = null; }
  var bestD = tgt ? Math.hypot(tgt.x - f.x, tgt.y - f.y) : 99;
  for (i = 0; i < S.fighters.length; i++) {
    var g = S.fighters[i];
    if (g === f || !g.alive || g === tgt) continue;
    var d = Math.hypot(g.x - f.x, g.y - f.y);
    if (d > 15) continue;
    var grudge = (g.id === f.lastHitBy && S.t - f.lastHitT < 3) ? 3 : 0;
    if (d - grudge < bestD - (tgt ? 2 : 0) && los(S.map, f.x, f.y, g.x, g.y)) { tgt = g; bestD = d - grudge; }
  }
  if (tgt) {
    if (b.target !== tgt.id) { b.target = tgt.id; b.seeT = 0; }
    var dist = Math.hypot(tgt.x - f.x, tgt.y - f.y);
    b.lastSeen = { x: tgt.x, y: tgt.y }; b.seeT += dt; b.path = null; b.goal = null;
    b.aimT -= dt;
    if (b.aimT <= 0) { b.aimT = 0.35 + S.rnd() * 0.3; b.aimErr = (S.rnd() + S.rnd() - 1) * P.err * ST.err; }
    var want = Math.atan2(tgt.y - f.y, tgt.x - f.x) + b.aimErr;
    var dd = angDiff(want, f.ang);
    c.turn = clamp(dd, -P.turn * dt, P.turn * dt);
    var w = bestWeapon(f, dist);
    if (w !== f.weapon) c.sw = w;
    if (b.seeT > P.react && Math.abs(dd) < 0.14) c.fire = true;
    var pref = (f.weapon === 'shotgun' ? 2.6 : f.weapon === 'rocket' ? 5.5 : f.weapon === 'sniper' ? 8 : f.weapon === 'rail' ? 7 : 4.5) + ST.range;
    if (pref < 1.6) pref = 1.6;
    if (dist > pref + 0.8) c.fwd = 1; else if (dist < pref - 0.8) c.fwd = -0.8;
    b.strafeT -= dt;
    if (b.strafeT <= 0) { b.strafeT = (0.4 + S.rnd() * 1.0) / Math.max(0.3, ST.strafe); b.strafeDir = S.rnd() < 0.5 ? -1 : 1; if (S.rnd() > ST.strafe) b.strafeDir = 0; }
    c.strafe = b.strafeDir;
    return c;
  }
  b.target = -1; b.seeT = 0;

  // nobody in sight: go somewhere useful
  b.goalT -= dt;
  var here = Math.hypot((b.goal ? b.goal.x : 1e9) - f.x, (b.goal ? b.goal.y : 1e9) - f.y);
  if (!b.goal || here < 0.45 || b.goalT <= 0) {
    b.goal = pickGoal(S, f); b.goalT = 6 + S.rnd() * 4; b.pathT = 0;
  }
  b.pathT -= dt;
  if (b.pathT <= 0 || !b.path) { b.path = findPath(S.map, f.x, f.y, b.goal.x, b.goal.y); b.pathT = 0.6; if (!b.path) { b.goal = null; return c; } }
  // drop waypoints already reached
  while (b.path.length > 1 && Math.hypot(b.path[0].x - f.x, b.path[0].y - f.y) < 0.4) b.path.shift();
  var wp = b.path.length > 1 ? b.path[Math.min(1, b.path.length - 1)] : b.goal;
  if (b.path.length > 1 && Math.hypot(b.path[0].x - f.x, b.path[0].y - f.y) > 0.4) wp = b.path[0];
  var wa = Math.atan2(wp.y - f.y, wp.x - f.x), wd = angDiff(wa, f.ang);
  c.turn = clamp(wd, -P.turn * 1.4 * dt, P.turn * 1.4 * dt);
  c.fwd = Math.abs(wd) < 0.7 ? 1 : Math.abs(wd) < 1.4 ? 0.4 : 0;
  // unstick
  b.stuckT += dt;
  if (b.stuckT > 0.8) {
    if (Math.hypot(f.x - b.sx, f.y - b.sy) < 0.25) { b.goal = null; b.path = null; c.strafe = S.rnd() < 0.5 ? -1 : 1; }
    b.stuckT = 0; b.sx = f.x; b.sy = f.y;
  }
  return c;
}
function pickGoal(S, f) {
  var b = f.bot, ST = STYLES[f.style], best = null, bd = 1e9, i, p, d;
  var wantHealth = f.hp < 55;
  var wantGun = S.opts.mode !== 'gun' && (!f.has.shotgun || !f.has.rocket || !f.has.smg || !f.has.sniper || !f.has.rail || f.ammo.shells < 4);
  if (wantHealth || (wantGun && S.rnd() < 0.75)) {
    for (i = 0; i < S.pickups.length; i++) {
      p = S.pickups[i];
      if (p.t > 0) continue;
      var useful = wantHealth ? p.kind === 'health'
        : (GUNBOX[p.kind] && !f.has[GUNBOX[p.kind].w]) || (p.kind === 'shells' && f.has.shotgun) || (p.kind === 'rockets' && f.has.rocket);
      if (!useful) continue;
      d = Math.hypot(p.x - f.x, p.y - f.y) + S.rnd() * 3;
      if (d < bd) { bd = d; best = p; }
    }
    if (best) return { x: best.x, y: best.y };
  }
  if (b.lastSeen && S.rnd() < ST.hunt) { var ls = b.lastSeen; b.lastSeen = null; return { x: ls.x, y: ls.y }; }
  // campers hang around weapon spots; everyone else roams
  if (f.style === 'camper' && S.rnd() < 0.6) {
    var spots = S.pickups.filter(function (q) { return !!GUNBOX[q.kind]; });
    p = spots[(S.rnd() * spots.length) | 0];
    return { x: p.x, y: p.y };
  }
  var sp = S.map.spawns, pk = S.pickups, pool = sp.concat(pk);
  p = pool[(S.rnd() * pool.length) | 0];
  return { x: p.x, y: p.y };
}

// ---------------------------------------------------------------- step
// input (human only): { fwd, strafe, turn, fire, sw } — sw is 'next' or a weapon key.
function step(S, dt, input) {
  if (S.over) return;
  S.t += dt; S.timeLeft -= dt;
  var i, f;
  for (i = 0; i < S.fighters.length; i++) {
    f = S.fighters[i];
    if (f.painT > 0) f.painT -= dt;
    if (f.fireT > 0) f.fireT -= dt;
    if (f.protectT > 0) f.protectT -= dt;
    if (f.cd > 0) f.cd -= dt;
    if (!f.alive) { f.deadT += dt; f.respawnT -= dt; if (f.respawnT <= 0) respawn(S, f, false); continue; }
    var c = f.isBot ? botThink(S, f, dt) : (f.input || input || CTRL0);
    f.ang += c.turn || 0;
    if (f.ang > Math.PI) f.ang -= TAU; else if (f.ang < -Math.PI) f.ang += TAU;
    var fw = c.fwd || 0, st = c.strafe || 0, len = Math.hypot(fw, st);
    if (len > 1) { fw /= len; st /= len; }
    var sp = T.speed * (f.isBot ? DIFF[S.opts.difficulty].speed : 1);
    var cs = Math.cos(f.ang), sn = Math.sin(f.ang);
    var vx = (cs * fw - sn * st) * sp, vy = (sn * fw + cs * st) * sp;
    f.moving = len > 0.1;
    if (f.moving) { moveFighter(S.map, f, vx, vy, dt); f.walk += dt * 9 * Math.min(1, len); }
    if (c.sw && !(f.chargeT > 0) && S.opts.mode !== 'gun') { var nw = c.sw === 'next' ? cycleWeapon(f) : c.sw; if (nw !== f.weapon && f.has[nw]) { f.weapon = nw; f.cd = Math.max(f.cd, 0.25); f.burst = 0; } }
    if (c.fire) f.offT = 0; else { f.offT += dt; if (f.offT >= 0.25) f.burst = 0; }
    if (f.chargeT > 0) { f.chargeT -= dt; if (f.chargeT <= 0) { f.chargeT = 0; fireRail(S, f); } }
    else if (c.fire && f.cd <= 0) {
      if (WEAPONS[f.weapon].rail) {
        if (f.ammo.cells > 0) { f.chargeT = WEAPONS.rail.charge; S.events.push({ type: 'charge', id: f.id, x: f.x, y: f.y }); }
        else f.weapon = bestWeapon(f, 99);
      } else fire(S, f);
    }
    if (S.over) return;
  }
  // pickups
  for (i = 0; i < S.pickups.length; i++) {
    var p = S.pickups[i];
    if (p.t > 0) { p.t -= dt; continue; }
    for (var j = 0; j < S.fighters.length; j++) {
      f = S.fighters[j];
      if (f.alive && Math.abs(f.x - p.x) < 0.5 && Math.abs(f.y - p.y) < 0.5) { takePickup(S, f, p); if (p.t > 0) break; }
    }
  }
  // rockets
  for (i = S.projectiles.length - 1; i >= 0; i--) {
    var pr = S.projectiles[i], steps = 3, sdt = dt / steps, done = false;
    for (var s = 0; s < steps && !done; s++) {
      pr.x += pr.dx * T.rocketSpeed * sdt; pr.y += pr.dy * T.rocketSpeed * sdt; pr.t += sdt;
      if (solid(S.map, pr.x, pr.y)) { pr.x -= pr.dx * 0.12; pr.y -= pr.dy * 0.12; explode(S, pr, null); done = true; break; }
      for (var k = 0; k < S.fighters.length; k++) {
        var g = S.fighters[k];
        if (!g.alive || g.id === pr.owner) continue;
        if (Math.hypot(g.x - pr.x, g.y - pr.y) < 0.36) { explode(S, pr, g); done = true; break; }
      }
    }
    if (done || pr.t > 4) S.projectiles.splice(i, 1);
    if (S.over) return;
  }
  for (i = S.fx.length - 1; i >= 0; i--) { S.fx[i].t += dt; if (S.fx[i].t >= S.fx[i].life) S.fx.splice(i, 1); }
  if (S.timeLeft <= 0) { S.timeLeft = 0; endMatch(S); }
}
var CTRL0 = { fwd: 0, strafe: 0, turn: 0, fire: false, sw: null };

FF.sim = {
  rng: rng, clamp: clamp, angDiff: angDiff, MAPS: MAPS, loadMap: loadMap, solid: solid, castRay: castRay, los: los,
  findPath: findPath, WEAPONS: WEAPONS, ORDER: ORDER, T: T, DIFF: DIFF, STYLES: STYLES,
  newMatch: newMatch, step: step, moveFighter: moveFighter, MODES: MODES, GUNBOX: GUNBOX, AMMOMAX: AMMOMAX, ORDER: ORDER, newBot: newBot, makeFighter: makeFighter, respawn: respawn, standings: standings, cycleWeapon: cycleWeapon, hurt: hurt, blocked: blocked
};
})(typeof window !== 'undefined' ? window : globalThis);
