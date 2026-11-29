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
  },
  // story chapter 1. D diner wall, c counter and b booth (low: they stop feet, not bullets or sight),
  // B where the boss starts, digits are places the boss script walks to (2 his booth, 3 in front of the fridge F).
  coney: {
    name: 'CONEY ISLAND',
    rows: [
      'DDDDDDDDDDDDDFDDD',
      'D.G.....B....3..D',
      'D...............D',
      'D.ccccccccccccc.D',
      'D...............D',
      'D...%.......%...D',
      'Dbb.....H.....bbD',
      'D......S......2.D',
      'Dbb...........bbD',
      'D...%.......%...D',
      'Dh.............hD',
      'DDDDDDDDDDDDDDDDD'
    ]
  },
  // story chapter 2: Dom's place on moving day. W house wall, C stacked boxes (full height, they stop bullets: Zach),
  // l the laptop on a box (low), marks 2 and 3 are where Alex stands to use each one. Two laptops (Zach).
  moving: {
    name: 'MOVING DAY',
    rows: [
      'WWWWWWWWWWWWWWWWWWWWW',
      'Wl2...W...h...W...3lW',
      'W.....W...B...W.....W',
      'W..CC.....C.....CC..W',
      'W.....W..CC...W.....W',
      'WWW.WWW.......WWW.WWW',
      'W.....C...G...C.....W',
      'W.CC.....CC......CC.W',
      'W........S..........W',
      'W.h..CC...C...CC..h.W',
      'WWWWWWWWWWWWWWWWWWWWW'
    ]
  },
  // story chapter 3: Dom's new house. Marks are Andrew's photo spots:
  // 2 kitchen, 3 living room, 4 bedroom, 5 bathroom, 6 basement. Stacked moving boxes (C) are still in the hall by the front door (O).
  // Zach: boxes and the washer must stop bullets, so they are full walls here (C, X), not low props.
  // Walls: K kitchen cabinets, F fridge, V the TV wall, E bedroom wallpaper, A bathroom tile, % bare basement concrete.
  // Furniture you can shoot over: k kitchen counter, u couch, e bed, n sink, t toilet, y bathtub.
  house: {
    name: 'DOM\u2019S NEW HOUSE',
    rows: [
      'KKFKKKKWWWVVVWWWEEEEEEE',
      'Kkk..MW....B...hWh..eeE',
      'K..2..W....3....W..4..E',
      'K.....W...uuu...W.....E',
      'K.....................E',
      'WWW.WWW...CC....WWW.WWW',
      'An.h..W.........W.....X',
      'A.....W....S....W.....X',
      'A..5..................%',
      'At..yyW..CC.....W..6..%',
      'AAAAAAW......CC.W.....%',
      'W.h...........G.W...h.%',
      'WWWWWWWWOWWWWWWW%%%%%%%'
    ]
  },
  // story chapter 5: the basement, as it looks in the game on the basement TV. The couch (uuu) faces the TV wall;
  // mark 2 is the spot behind it where Zach ducks to answer a text. You can shoot over the couch.
  basement: {
    name: 'THE BASEMENT',
    rows: [
      '%%%%%%%%%VVV%%%%%%%%%',
      '%h........B......M..%',
      '%...................%',
      '%..CC....uuu....CC..%',
      '%.........2.........%',
      '%...................%',
      '%%%%.%%.......%%.%%%%',
      '%.....%...H...%.....%',
      '%..G..%.......%..h..%',
      '%...................%',
      '%.h..XX...S...CC..a.%',
      '%...................%',
      '%%%%%%%%%%%%%%%%%%%%%'
    ]
  },
  // story chapter 4: the drive-thru lot. The building is top left: a pickup window (the ccc counter, shots pass over it)
  // and a side door on its right. U = menu board: full cover until a rocket goes off next to it, then it is gone.
  // Marks are Ivan's three posts, each a pair he walks between: 2-3 behind the window, 4-5 through the side door, 6-7 behind the boards.
  // Mark 8, top right, is where his laptop is: that is where he goes to play GTA 6.
  drivethru: {
    name: 'THE DRIVE-THRU',
    rows: [
      'DDDDDDDDDDDDD##########',
      'D....B......D.h.....8l#',
      'D.2.....3.4...5.......#',
      'DDDDcccDDDDDD.........#',
      '#.....................#',
      '#..U......M....6...7..#',
      '#......U.......UU.UU..#',
      '#..U..................#',
      '#.........UU......H...#',
      '#..h..U.........U...R.#',
      '#...........S.......r.#',
      '#.G..............h....#',
      '#######################'
    ]
  }
};
var WALLCODE = { '#': 1, '%': 2, 'T': 3, 'C': 4, 'P': 5, 'D': 6, 'F': 7, 'W': 8, 'K': 9, 'A': 10, 'E': 11, 'V': 12, 'O': 13, 'X': 14, 'U': 15 };
var BOARD = 15;   // menu board: the one wall a rocket can knock down
var LOW = 16, LOWCODE = { c: 16, b: 17, l: 18, m: 19, k: 20, u: 21, e: 22, n: 23, t: 24, y: 25, w: 26 };
var LOWKIND = { 16: 'counter', 17: 'booth', 18: 'laptop', 19: 'box', 20: 'kcounter', 21: 'couch', 22: 'bed', 23: 'sink', 24: 'toilet', 25: 'tub', 26: 'washer' };
var PICKCODE = { h: 'health', a: 'shells', r: 'rockets', G: 'shotgun', R: 'launcher', M: 'smg', N: 'sniper', Z: 'railgun' };

function loadMap(key) {
  var def = MAPS[key], rows = def.rows, h = rows.length, w = rows[0].length;
  var grid = new Uint8Array(w * h), spawns = [], picks = [], props = [], marks = {}, boss = null;
  for (var y = 0; y < h; y++) {
    if (rows[y].length !== w) throw new Error('map row ' + y + ' is ' + rows[y].length + ' wide, expected ' + w);
    for (var x = 0; x < w; x++) {
      var c = rows[y][x];
      if (WALLCODE[c]) grid[y * w + x] = WALLCODE[c];
      else if (LOWCODE[c]) { grid[y * w + x] = LOWCODE[c]; props.push({ kind: LOWKIND[LOWCODE[c]], x: x + 0.5, y: y + 0.5 }); }
      else if (c === 'H') picks.push({ kind: 'health', x: x + 0.5, y: y + 0.5, late: true });   // appears once, when the boss is at half health
      else if (c === 'B') boss = { x: x + 0.5, y: y + 0.5 };
      else if (c >= '1' && c <= '9') marks[c] = { x: x + 0.5, y: y + 0.5 };
      else if (c === 'S') spawns.push({ x: x + 0.5, y: y + 0.5 });
      else if (PICKCODE[c]) picks.push({ kind: PICKCODE[c], x: x + 0.5, y: y + 0.5 });
    }
  }
  if (boss && !marks['1']) marks['1'] = boss;   // mark 1 is the boss's home unless the map says otherwise
  return { key: key, name: def.name, w: w, h: h, grid: grid, spawns: spawns, picks: picks, props: props, marks: marks, boss: boss };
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
    tile = map.grid[mapY * map.w + mapX]; if (tile >= LOW) tile = 0;   // bullets and eyes pass over low things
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
  rocketSpeed: 9.5, rocketDirect: 85, rocketSplash: 70, rocketRadius: 1.7, boardBreak: 1.0,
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
  var story = STORY[opts.story] || null;
  if (story && story.gauntlet) { var g0 = story.gauntlet[0]; story = { map: story.map, boss: g0.boss, hp: g0.hp, guns: g0.guns, style: g0.style, skill: g0.skill, gauntlet: story.gauntlet }; }
  if (story) { o.mode = 'story'; o.story = opts.story; o.map = story.map; o.timeLimit = 1e9; o.difficulty = 'story:' + opts.story; DIFF[o.difficulty] = story.skill || DIFF.normal; }
  if (o.mode === 'gun') o.fragLimit = ORDER.length;
  var S = {
    opts: o, rnd: rng(o.seed), map: loadMap(o.map), t: 0, timeLeft: o.timeLimit,
    fighters: [], pickups: [], projectiles: [], fx: [], events: [],
    over: false, winner: -1, bounty: -1
  };
  // gun game: your gun comes from the ladder, so only the health boxes are live
  S.pickups = S.map.picks.map(function (p) { return { kind: p.kind, x: p.x, y: p.y, late: !!p.late, t: p.late || (o.mode === 'gun' && p.kind !== 'health') ? 1e9 : 0 }; });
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
  if (story) {
    // one player against one boss; nobody comes back
    var bi = 0; for (i = 0; i < o.roster.length; i++) if (o.roster[i].name === story.boss) bi = i;
    S.fighters = [makeFighter(0, o.playerChar, false, o.roster[o.playerChar]), makeFighter(1, bi, true, o.roster[bi])];
    var B = S.fighters[1]; B.boss = true; B.style = story.style || B.style;
    S.script = { room: -1, lastRoom: -1, framing: false, frameT: 0, got: {}, shots: 0, roll: [], trips: 0, plush: false, spotI: -1, searching: false, searchT: 0, found: 0, stamp: 0, state: 'fight', t: story.search ? story.search.first : story.photo ? story.photo.first : story.stations ? story.stations.stay : story.first || 0, station: 0, leg: 0, peekT: 0, stage: 0, texted: false, nextT: 0, hold: 0, path: null, pathT: 0, awayT: 0, hpStep: 0, snackN: 0, snackT: 0, since: 0, eating: false, paceDir: 1, paceT: 0 };
  }
  for (var j = 0; j < S.fighters.length; j++) respawn(S, S.fighters[j], true);
  if (story) {
    var P0 = S.fighters[0], B1 = S.fighters[1];
    P0.x = S.map.spawns[0].x; P0.y = S.map.spawns[0].y; B1.x = S.map.boss.x; B1.y = S.map.boss.y;
    P0.ang = Math.atan2(B1.y - P0.y, B1.x - P0.x); B1.ang = Math.atan2(P0.y - B1.y, P0.x - B1.x);
    B1.hp = B1.maxHp = story.hp; (story.guns || []).forEach(function (w) { B1.has[w] = true; if (WEAPONS[w].ammo) B1.ammo[WEAPONS[w].ammo] = 9999; });
  }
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
  if (mode === 'story') {   // the fight ends the moment either one goes down
    g.respawnT = 1e9; S.events.push({ type: 'frag', killer: byId, victim: g.id, weapon: weapon, pts: 1 });
    var gdef = STORY[S.opts.story];
    if (g.id === 1 && gdef.gauntlet && S.script.stage < gdef.gauntlet.length - 1) { S.script.nextT = gdef.gap || 1.5; return; }   // more of them to come
    endMatch(S, g.id === 0 ? 1 : 0); return;
  }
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
  if (f.boss && STORY[S.opts.story] && STORY[S.opts.story].cd) f.cd = STORY[S.opts.story].cd;   // a boss can be given a slower trigger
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
      // aim help is generous, so also insist on a clear line to the target itself: no hitting someone tucked behind a box or a corner
      if (d < bestD && los(S.map, f.x, f.y, g.x, g.y)) { bestD = d; hit = g; }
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
    var d = t - Math.sqrt(rr * rr - perp2); if (d < wall && los(S.map, f.x, f.y, g.x, g.y)) hits.push({ g: g, d: d });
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
  // menu boards next to the blast come down, whoever fired
  var bx0 = (pr.x - 1) | 0, by0 = (pr.y - 1) | 0;
  for (var by = by0; by <= by0 + 2; by++) for (var bx = bx0; bx <= bx0 + 2; bx++) {
    if (bx < 0 || by < 0 || bx >= S.map.w || by >= S.map.h || S.map.grid[by * S.map.w + bx] !== BOARD) continue;
    if (Math.hypot(bx + 0.5 - pr.x, by + 0.5 - pr.y) > T.boardBreak) continue;
    S.map.grid[by * S.map.w + bx] = 0; S.broken = (S.broken || 0) + 1;
    S.fx.push({ kind: 'boom', x: bx + 0.5, y: by + 0.5, z: 0.5, t: 0, life: 0.35 });
    S.events.push({ type: 'break', x: bx + 0.5, y: by + 0.5, by: pr.owner });
  }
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
  if (f.boss) return;
  if (S.opts.mode === 'gun' && p.kind !== 'health') return;
  if (p.kind === 'health') { if (f.hp < T.maxHp) { f.hp = Math.min(T.maxHp, f.hp + 30); took = true; } }
  else if (p.kind === 'shells') { if (f.ammo.shells < 40) { f.ammo.shells = Math.min(40, f.ammo.shells + 8); took = true; } }
  else if (p.kind === 'rockets') { if (f.ammo.rockets < 12) { f.ammo.rockets = Math.min(12, f.ammo.rockets + 3); took = true; } }
  else if (GUNBOX[p.kind]) {
    var B = GUNBOX[p.kind], am = WEAPONS[B.w].ammo;
    if (!f.has[B.w] || f.ammo[am] < AMMOMAX[am]) { var fresh = !f.has[B.w]; f.has[B.w] = true; f.ammo[am] = Math.min(AMMOMAX[am], f.ammo[am] + B.n); if (fresh && !(f.chargeT > 0)) f.weapon = B.w; took = true; }
  }
  if (took) { p.t = p.once ? 1e9 : GUNBOX[p.kind] ? GUNBOX[p.kind].back : T.pickupRespawn; S.events.push({ type: 'pickup', id: f.id, kind: p.kind }); }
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
    // He can see you but his feet are not going anywhere (pushing on a corner, strafing or backing into a wall, a box
    // he can see over): walk the real route toward you for a moment instead of grinding on the obstacle.
    b.chkT = (b.chkT || 0) + dt;
    if (b.chkT > 0.3) {
      if (b.wantMove && Math.hypot(f.x - (b.cx || 0), f.y - (b.cy || 0)) < 0.3 * T.speed * 0.25) { b.detourT = 1.2; b.strafeDir = -b.strafeDir; }
      b.chkT = 0; b.cx = f.x; b.cy = f.y;
    }
    b.wantMove = Math.abs(c.fwd) > 0.3 || c.strafe !== 0;
    if (b.detourT > 0) {
      b.detourT -= dt; b.dT = (b.dT || 0) - dt; b.wantMove = false;
      if (!b.dpath || b.dT <= 0) { b.dpath = findPath(S.map, f.x, f.y, tgt.x, tgt.y); b.dT = 0.3; }
      var dp = b.dpath;
      if (dp && dp.length > 1) {
        while (dp.length > 1 && Math.hypot(dp[0].x - f.x, dp[0].y - f.y) < 0.35) dp.shift();
        var rl = angDiff(Math.atan2(dp[0].y - f.y, dp[0].x - f.x), f.ang);
        c.fwd = Math.cos(rl); c.strafe = Math.sin(rl);
      }
    } else b.dpath = null;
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
// ---------------------------------------------------------------- story bosses
// Every boss so far is "fights from a home spot, and now and then walks off to another spot and stops fighting".
//   home: mark he holds; zone(f): is he inside his home area
//   spot: mark he walks to; hold: seconds he stays there once he arrives; face: which way he looks while there
//   every/first: timer trigger (seconds of fighting between trips)   or   hpAt: [0.75, 0.4] health triggers
//   rush: how much faster he moves on the way to his spot
var STORY = {
  dom: { map: 'coney', boss: 'DOM', hp: 700, guns: [], style: 'camper', skill: { turn: 3.8, react: 0.5, err: 0.15, speed: 0.9, dmg: 0.65 },
         home: '1', zone: function (f) { return f.y < 2.6; }, spot: '2', hold: 3.5, face: 0, first: 6, every: 8, rush: 2.3, line: 'BRB, babe is calling',
         // snack: at these health marks he walks to the fridge, eats for a moment and gets health back; hits do not stop him.
         // gap: never within this many seconds of a phone call, before or after
         pace: [3.5, 13.5],   // he keeps moving side to side behind the counter between these x positions
         snack: { at: [0.66, 0.33], spot: '3', face: -Math.PI / 2, hold: 1.5, heal: 0.15, gap: 4, line: 'I\u2019m hungry, let me get a quick snack' } },
  // chapter 2. Alex hunts you through the rooms. Every so often he runs to a laptop and checks listings: each search he
  // finishes rules out one house, and when none are left to rule out he has the address and you lose. Shooting him while
  // he looks hurts him but does not stop him: the only way out is to drop him before the third listing.
  // Once, on the trip right after his first listing, he checks the Pokemon Sitting Cuties plushy drop instead.
  // That one rules nothing out; it is a free opening.
  alex: { map: 'moving', boss: 'ALEX', hp: 500, guns: [], style: 'sniper', skill: { turn: 3.8, react: 0.55, err: 0.18, speed: 0.9, dmg: 0.5 },
          search: { spots: ['2', '3'], first: 4, every: 7, time: 5, need: 3, rush: 2.1, line: 'What\u2019s the address, bro?', plush: 4 } },
  // chapter 3. Andrew is photographing Dom's new house room by room. Every so often he heads for a room he has not got
  // yet, stops, and frames the shot for 2 s. Shooting him does not stop the picture. If you are standing in his frame when
  // the shutter goes, you photobomb it: the picture is of you and the room does not count. Five rooms in the album and you lose.
  andrew: { map: 'house', boss: 'ANDREW', hp: 450, guns: ['shotgun'], style: 'rusher', skill: { turn: 3.4, react: 0.65, err: 0.2, speed: 1.08, dmg: 0.32 },
            photo: { first: 3, every: 4, after: { bomb: 3 }, frame: 2, rush: 2.0, bombDist: 6, bombAng: 0.5, bombLine: 'Bro. Move.',
                     rooms: [{ mark: '2', name: 'Kitchen', face: 0.6 }, { mark: '3', name: 'Living room', face: Math.PI / 2 }, { mark: '4', name: 'Bedroom', face: 2.55 },
                             { mark: '5', name: 'Bathroom', face: 0 }, { mark: '6', name: 'Basement', face: -2.8 }] } },
  // chapter 4. Ivan has rockets and nothing else. He works three posts in turn: the pickup window, the side door and the
  // menu boards. At a post he walks back and forth between cover and a firing spot. Rockets that land next to a menu
  // board knock it down, so the cover in the lot (his and yours) runs out. Running between posts he does not shoot.
  ivan: { map: 'drivethru', boss: 'IVAN', hp: 600, guns: ['rocket'], style: 'camper', cd: 1.7, skill: { turn: 3.6, react: 0.6, err: 0.16, speed: 1.0, dmg: 0.5 },
          // gta (Zach): every so often he runs to his laptop and plays GTA 6 for a few seconds. He does not shoot, and hits do not stop him.
          gta: { first: 14, every: 15, hold: 1.25, rush: 1.9, spot: '8', face: 0, line: 'GTA6 is so much better bro' },
          stations: { stay: 10, rush: 1.9, hold: [0.5, 1.3], blind: 1.2, blindRange: 14, line: 'Dairy Queen?',
                      list: [{ a: '2', b: '3', name: 'pickup window' }, { a: '4', b: '5', name: 'side door' }, { a: '6', b: '7', name: 'menu boards' }] } },
  // chapter 5 (Zach's rewrite). You are Zach. Alex, Dom and Ivan come at you one after another in the basement, and your
  // health carries over. Half way through each fight that friend's text arrives: the client stops the game, shows it and
  // Zach's reply, then carries on. Words are Zach's.
  zach: { map: 'basement', reply: 'I\u2019m good bro.', gap: 2.3,
          gauntlet: [
            { boss: 'ALEX', hp: 220, guns: [], style: 'sniper', skill: { turn: 3.8, react: 0.55, err: 0.18, speed: 0.95, dmg: 0.45 },
              text: 'Bro, my cousin\u2019s friend saw you in the picture from Dom\u2019s. She asked if you were single. Want me to give her your number?' },
            { boss: 'DOM', hp: 260, guns: ['shotgun'], style: 'rusher', skill: { turn: 3.8, react: 0.55, err: 0.17, speed: 1.1, dmg: 0.3 },
              text: 'Babe\u2019s friend is upstairs. Come grab a plate, I\u2019ll introduce you.' },
            { boss: 'IVAN', hp: 300, guns: ['rocket', 'smg'], style: 'wildcard', skill: { turn: 3.8, react: 0.55, err: 0.16, speed: 1.4, dmg: 0.3 },
              text: 'That girl I told you about is coming to Dairy Queen at 8. You in?' }] }
};
// the next one in a chapter where several come one after another: he walks in at whichever end of the room is further from you
function nextBoss(S) {
  var def = STORY[S.opts.story], sc = S.script, g = def.gauntlet[++sc.stage], o = S.opts, pl = S.fighters[0], bi = 0, i;
  for (i = 0; i < o.roster.length; i++) if (o.roster[i].name === g.boss) bi = i;
  var B = makeFighter(1, bi, true, o.roster[bi]); S.fighters[1] = B; respawn(S, B, true);
  var a = S.map.boss, b = S.map.spawns[0], at = Math.hypot(a.x - pl.x, a.y - pl.y) >= Math.hypot(b.x - pl.x, b.y - pl.y) ? a : b;
  B.x = at.x; B.y = at.y; B.ang = Math.atan2(pl.y - B.y, pl.x - B.x); B.boss = true; B.style = g.style || B.style; B.protectT = 1;
  B.hp = B.maxHp = g.hp; (g.guns || []).forEach(function (w) { B.has[w] = true; if (WEAPONS[w].ammo) B.ammo[WEAPONS[w].ammo] = 9999; });
  DIFF[o.difficulty] = g.skill || DIFF.normal; sc.texted = false; sc.state = 'fight'; sc.path = null; sc.dropped = false;
  S.events.push({ type: 'next', id: 1, n: sc.stage + 1, of: def.gauntlet.length, name: B.name });
}
function walkTo(S, f, c, goal, dt, turnTo) {
  var sc = S.script; sc.pathT -= dt;
  if (!sc.path || sc.pathT <= 0 || sc.goal !== goal) { sc.path = findPath(S.map, f.x, f.y, goal.x, goal.y); sc.pathT = 0.4; sc.goal = goal; }
  var p = sc.path, wp = goal;
  if (p) { while (p.length > 1 && Math.hypot(p[0].x - f.x, p[0].y - f.y) < 0.4) p.shift(); wp = p.length > 1 ? (Math.hypot(p[0].x - f.x, p[0].y - f.y) > 0.4 ? p[0] : p[1]) : goal; }
  var d = Math.hypot(goal.x - f.x, goal.y - f.y); if (d < 0.3) { c.fwd = 0; c.strafe = 0; return true; }
  // not getting anywhere (clipping a corner at speed): aim for the middle of the tile he is in, then carry on
  sc.wT = (sc.wT || 0) + dt;
  if (sc.wT > 0.25) { sc.jam = Math.hypot(f.x - (sc.wx || 0), f.y - (sc.wy || 0)) < 0.12 ? 0.35 : 0; sc.wT = 0; sc.wx = f.x; sc.wy = f.y; }
  if (sc.jam > 0) { sc.jam -= dt; wp = { x: (f.x | 0) + 0.5, y: (f.y | 0) + 0.5 }; if (Math.hypot(wp.x - f.x, wp.y - f.y) < 0.08) sc.jam = 0; }
  var wa = Math.atan2(wp.y - f.y, wp.x - f.x), rel = angDiff(wa, f.ang);
  if (turnTo) c.turn = clamp(rel, -7 * dt, 7 * dt);
  c.fwd = Math.cos(rel); c.strafe = Math.sin(rel);
  return false;
}
function bossThink(S, f, dt) {
  var def = STORY[S.opts.story], sc = S.script, M = S.map.marks, c, pl = S.fighters[0];
  f.rush = 1;
  if (!sc.dropped && f.hp <= f.maxHp * 0.5) {   // half way: one health pack shows up in the middle of the room, once
    sc.dropped = true;
    for (var q = 0; q < S.pickups.length; q++) if (S.pickups[q].late) { S.pickups[q].t = 0; S.pickups[q].once = true; S.events.push({ type: 'drop', x: S.pickups[q].x, y: S.pickups[q].y }); }
  }
  if (sc.state === 'snack') {
    c = CTRL; c.fwd = 0; c.strafe = 0; c.turn = 0; c.fire = false; c.sw = null; f.bot.target = -1; f.bot.seeT = 0;
    sc.awayT += dt;
    if (!sc.eating) { if (walkTo(S, f, c, M[def.snack.spot], dt, true) || sc.awayT > 6) { sc.eating = true; sc.snackT = S.t; S.events.push({ type: 'eat', id: f.id }); } return c; }
    c.turn = clamp(angDiff(def.snack.face, f.ang), -6 * dt, 6 * dt);
    sc.hold -= dt; f.hp = Math.min(f.maxHp, f.hp + def.snack.heal * f.maxHp * dt / def.snack.hold);
    if (sc.hold <= 0) { sc.state = 'fight'; sc.since = 0; sc.t = Math.max(sc.t, def.snack.gap); sc.path = null; S.events.push({ type: 'say', id: f.id, text: '', away: 0 }); }
    return c;
  }
  var se = def.search;
  if (sc.state === 'search') {
    c = CTRL; c.fwd = 0; c.strafe = 0; c.turn = 0; c.fire = false; c.sw = null; f.bot.target = -1; f.bot.seeT = 0;
    var spot = M[se.spots[sc.spotI]]; sc.awayT += dt;
    if (!sc.searching) {
      f.rush = se.rush || 1;
      if (walkTo(S, f, c, spot, dt, true) || sc.awayT > 8) { sc.searching = true; sc.stamp = S.t; sc.searchT = 0; S.events.push({ type: 'search', id: f.id, plush: sc.plush ? 1 : 0, n: sc.found + 1 }); }
      return c;
    }
    // at the laptop: look at the screen, nothing else
    var lap = null, ld = 9; for (var k = 0; k < S.map.props.length; k++) { var pp = S.map.props[k], dd2 = Math.hypot(pp.x - spot.x, pp.y - spot.y); if (pp.kind === 'laptop' && dd2 < ld) { ld = dd2; lap = pp; } }
    if (lap) c.turn = clamp(angDiff(Math.atan2(lap.y - f.y, lap.x - f.x), f.ang), -7 * dt, 7 * dt);
    sc.searchT += dt;
    if (sc.plush) { if (sc.searchT >= se.plush) { sc.state = 'fight'; sc.t = se.every; sc.searching = false; sc.path = null; S.events.push({ type: 'found', id: f.id, cut: 0, plush: 1, left: se.need - sc.found }); } }
    else if (sc.searchT >= se.time) {
      sc.found++; sc.state = 'fight'; sc.t = se.every; sc.searching = false; sc.path = null;
      S.events.push({ type: 'found', id: f.id, cut: 0, left: se.need - sc.found });
      if (sc.found >= se.need) { S.reason = 'found'; endMatch(S, f.id); }
    }
    return c;
  }
  var ph = def.photo;
  if (sc.state === 'photo') {
    c = CTRL; c.fwd = 0; c.strafe = 0; c.turn = 0; c.fire = false; c.sw = null; f.bot.target = -1; f.bot.seeT = 0;
    var room = ph.rooms[sc.room]; sc.awayT += dt;
    if (!sc.framing) {
      f.rush = ph.rush || 1;
      if (walkTo(S, f, c, M[room.mark], dt, true) || sc.awayT > 10) { sc.framing = true; sc.stamp = S.t; sc.frameT = 0; S.events.push({ type: 'frame', id: f.id }); }
      return c;
    }
    c.turn = clamp(angDiff(room.face, f.ang), -8 * dt, 8 * dt);
    sc.frameT += dt;
    var res = null;
    if (sc.frameT >= ph.frame) {   // shooting him does not stop the picture (Zach); only being in it does
      var dxp = pl.x - f.x, dyp = pl.y - f.y, dp = Math.hypot(dxp, dyp);
      var inFrame = pl.alive && dp < ph.bombDist && Math.abs(angDiff(Math.atan2(dyp, dxp), f.ang)) < ph.bombAng && los(S.map, f.x, f.y, pl.x, pl.y);
      if (inFrame) { res = 'bomb'; sc.roll.push({ room: sc.room, bomb: true }); }
      else { res = 'ok'; sc.got[sc.room] = true; sc.shots++; sc.roll.push({ room: sc.room, bomb: false }); }
    }
    if (res) {
      sc.state = 'fight'; sc.framing = false; sc.path = null; sc.lastRoom = sc.room; sc.t = res === 'ok' ? ph.every : ph.after[res];
      S.events.push({ type: 'photo', id: f.id, res: res, room: sc.room, name: room.name, n: sc.shots, of: ph.rooms.length });
      if (res === 'bomb') S.events.push({ type: 'say', id: f.id, text: ph.bombLine });
      if (sc.shots >= ph.rooms.length) { S.reason = 'album'; endMatch(S, f.id); }
    }
    return c;
  }
  var gl = def.gauntlet;
  if (gl && !sc.texted && f.hp <= f.maxHp * 0.5) {   // half way through each of them, his text lands on your phone
    sc.texted = true; S.events.push({ type: 'text', id: f.id, from: gl[sc.stage | 0].boss, text: gl[sc.stage | 0].text, reply: def.reply, n: (sc.stage | 0) + 1 });
  }
  var stn = def.stations;
  if (stn) {
    var cur = stn.list[sc.station | 0], gt = def.gta;
    if (gt && sc.state === 'gta') {   // GTA 6 break: to the laptop, play, then back to whichever post he was on
      c = CTRL; c.fwd = 0; c.strafe = 0; c.turn = 0; c.fire = false; c.sw = null; f.bot.target = -1; f.bot.seeT = 0; sc.awayT += dt;
      if (!sc.gaming) {
        f.rush = gt.rush || 1;
        if (walkTo(S, f, c, M[gt.spot], dt, true) || sc.awayT > 10) { sc.gaming = true; sc.hold = gt.hold; S.events.push({ type: 'gta', id: f.id }); }
        return c;
      }
      c.turn = clamp(angDiff(gt.face, f.ang), -6 * dt, 6 * dt); sc.hold -= dt;
      if (sc.hold <= 0) { sc.gaming = false; sc.state = 'move'; sc.awayT = 0; sc.path = null; sc.gtaT = gt.every; S.events.push({ type: 'say', id: f.id, text: '', away: 0 }); }
      return c;
    }
    if (gt && sc.state === 'fight') {
      if (sc.gtaT == null) sc.gtaT = gt.first;
      sc.gtaT -= dt;
      if (sc.gtaT <= 0) {
        sc.state = 'gta'; sc.gaming = false; sc.awayT = 0; sc.path = null; sc.t = Math.max(sc.t, 3);   // and a few seconds back at his post afterwards before he rotates
        S.events.push({ type: 'say', id: f.id, text: gt.line, gta: 1 });
        c = CTRL; c.fwd = 0; c.strafe = 0; c.turn = 0; c.fire = false; c.sw = null; return c;
      }
    }
    if (sc.state === 'move') {   // running to his next post: not shooting, and out in the open
      c = CTRL; c.fwd = 0; c.strafe = 0; c.turn = 0; c.fire = false; c.sw = null; f.bot.target = -1; f.bot.seeT = 0;
      sc.awayT += dt; f.rush = stn.rush || 1;
      if (walkTo(S, f, c, M[cur.a], dt, true) || sc.awayT > 10) { sc.state = 'fight'; sc.t = stn.stay; sc.leg = 1; sc.peekT = 0; sc.path = null; S.events.push({ type: 'say', id: f.id, text: '', away: 0 }); }
      return c;
    }
    c = botThink(S, f, dt);   // aiming and the trigger are his own; where he stands is the post's
    if (f.weapon !== 'rocket') { c.fire = false; c.sw = 'rocket'; } else c.sw = null;   // rockets only, even up close
    // can't see you because a menu board is in the way (yours or his own): after a moment he shoots the board
    var bdx = pl.x - f.x, bdy = pl.y - f.y, bd = Math.hypot(bdx, bdy), hid = false;
    if (f.bot.target < 0 && pl.alive && bd < stn.blindRange) {
      var rr2 = { dist: 0, side: 0, tile: 0, mapX: 0, mapY: 0 };
      if (castRay(S.map, f.x, f.y, bdx / bd, bdy / bd, rr2) < bd && rr2.tile === BOARD) hid = true;
    }
    sc.blindT = hid ? (sc.blindT || 0) + dt : 0;
    if (hid && sc.blindT > stn.blind) {
      var ba = angDiff(Math.atan2(bdy, bdx), f.ang); c.turn = clamp(ba, -5 * dt, 5 * dt);
      if (Math.abs(ba) < 0.06 && f.weapon === 'rocket') c.fire = true;
    }
    if (sc.peekT > 0) { sc.peekT -= dt; c.fwd = 0; c.strafe = 0; }
    else if (walkTo(S, f, c, M[sc.leg ? cur.b : cur.a], dt, false)) { sc.leg = sc.leg ? 0 : 1; sc.peekT = stn.hold[0] + S.rnd() * (stn.hold[1] - stn.hold[0]); }
    sc.t -= dt;
    if (sc.t <= 0) {
      sc.station = ((sc.station | 0) + 1) % stn.list.length; sc.state = 'move'; sc.awayT = 0; sc.path = null;
      S.events.push({ type: 'say', id: f.id, text: stn.line, move: 1, name: stn.list[sc.station].name });
    }
    return c;
  }
  if (sc.state === 'fight' && !def.home) {   // a boss with no home spot just fights like anyone else
    c = botThink(S, f, dt);
    if (ph) {
      sc.t -= dt;
      if (sc.t <= 0) {   // off to a room he has not got yet, and not the one he just tried if there is a choice
        var open = []; for (var r = 0; r < ph.rooms.length; r++) if (!sc.got[r]) open.push(r);
        var pick = open.filter(function (r2) { return r2 !== sc.lastRoom; }); if (!pick.length) pick = open;
        sc.room = pick[(S.rnd() * pick.length) | 0]; sc.state = 'photo'; sc.framing = false; sc.awayT = 0; sc.path = null;
        S.events.push({ type: 'say', id: f.id, text: '', photo: 1 });
      }
    }
    if (se) { sc.t -= dt; if (sc.t <= 0) { sc.spotI = (sc.spotI + 1) % se.spots.length; sc.trips++; sc.plush = !!se.plush && sc.found === 1 && !sc.plushDone; if (sc.plush) sc.plushDone = true; sc.state = 'search'; sc.searching = false; sc.awayT = 0; sc.path = null; S.events.push({ type: 'say', id: f.id, text: sc.plush ? '' : se.line, search: 1, plush: sc.plush ? 1 : 0 }); } }
    return c;
  }
  if (sc.state === 'fight') {
    c = botThink(S, f, dt);
    var seeing = f.bot.target >= 0, inZone = def.zone(f);
    if (!seeing) {   // nobody in sight: go back behind the counter and watch the room
      c.fire = false; c.sw = null;
      if (walkTo(S, f, c, M[def.home], dt, true)) c.turn = clamp(angDiff(Math.atan2(pl.y - f.y, pl.x - f.x), f.ang), -4 * dt, 4 * dt);
    } else if (!inZone) walkTo(S, f, c, M[def.home], dt, false);   // keep shooting, but get back home
    if (inZone && def.pace) {   // never stands still back there
      sc.paceT -= dt;
      if (f.x < def.pace[0]) sc.paceDir = 1; else if (f.x > def.pace[1]) sc.paceDir = -1;
      else if (sc.paceT <= 0) { sc.paceDir = S.rnd() < 0.5 ? -1 : 1; }
      if (sc.paceT <= 0) sc.paceT = 0.8 + S.rnd() * 1.6;
      var rel = angDiff(sc.paceDir > 0 ? 0 : Math.PI, f.ang);
      c.fwd = Math.cos(rel) * 0.85; c.strafe = Math.sin(rel) * 0.85;
    }
    sc.since += dt;
    var go = false;
    if (def.every) { sc.t -= dt; if (sc.t <= 0) go = true; }
    if (def.hpAt && sc.hpStep < def.hpAt.length && f.hp <= f.maxHp * def.hpAt[sc.hpStep]) { sc.hpStep++; go = true; }
    var sn = def.snack;
    if (sn && !go && sc.since >= sn.gap && (!def.every || sc.t >= 1.5) && sc.snackN < sn.at.length && f.hp <= f.maxHp * sn.at[sc.snackN]) { sc.snackN++; sc.state = 'snack'; sc.eating = false; sc.awayT = 0; sc.path = null; sc.hold = sn.hold; sc.snackT = 1e9; S.events.push({ type: 'say', id: f.id, text: sn.line, snack: 1 }); return c; }
    if (go) { sc.state = 'away'; sc.hold = def.hold; sc.awayT = 0; sc.path = null; S.events.push({ type: 'say', id: f.id, text: def.line, away: 1 }); }
    return c;
  }
  // away: walks to his spot and stands there with his guard down
  c = CTRL; c.fwd = 0; c.strafe = 0; c.turn = 0; c.fire = false; c.sw = null;
  f.bot.target = -1; f.bot.seeT = 0; sc.awayT += dt; f.rush = def.rush || 1;
  if (walkTo(S, f, c, M[def.spot], dt, true) || sc.awayT > 9) {
    f.rush = 1; c.fwd = 0; c.strafe = 0; c.turn = clamp(angDiff(def.face, f.ang), -6 * dt, 6 * dt);
    sc.hold -= dt;
    if (sc.hold <= 0) { sc.state = 'fight'; sc.since = 0; sc.t = def.every || 0; sc.path = null; S.events.push({ type: 'say', id: f.id, text: '', away: 0 }); }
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
  if (S.script && S.script.nextT > 0) { S.script.nextT -= dt; if (S.script.nextT <= 0) nextBoss(S); }
  for (i = 0; i < S.fighters.length; i++) {
    f = S.fighters[i];
    if (f.painT > 0) f.painT -= dt;
    if (f.fireT > 0) f.fireT -= dt;
    if (f.protectT > 0) f.protectT -= dt;
    if (f.cd > 0) f.cd -= dt;
    if (!f.alive) { f.deadT += dt; f.respawnT -= dt; if (f.respawnT <= 0) respawn(S, f, false); continue; }
    var c = f.isBot ? (f.boss ? bossThink(S, f, dt) : botThink(S, f, dt)) : (f.input || input || CTRL0);
    // S.freeze (a text is on screen): nobody shoots, bots stand where they are, the player can still move and look
    if (S.freeze) c = f.isBot ? CTRL0 : { fwd: c.fwd, strafe: c.strafe, turn: c.turn, fire: false, sw: null };
    f.ang += c.turn || 0;
    if (f.ang > Math.PI) f.ang -= TAU; else if (f.ang < -Math.PI) f.ang += TAU;
    var fw = c.fwd || 0, st = c.strafe || 0, len = Math.hypot(fw, st);
    if (len > 1) { fw /= len; st /= len; }
    var sp = T.speed * (f.isBot ? DIFF[S.opts.difficulty].speed : 1) * (f.rush || 1);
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
      var sv = solid(S.map, pr.x, pr.y);
      if (sv && sv < LOW) { pr.x -= pr.dx * 0.12; pr.y -= pr.dy * 0.12; explode(S, pr, null); done = true; break; }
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
  STORY: STORY, newMatch: newMatch, step: step, moveFighter: moveFighter, MODES: MODES, GUNBOX: GUNBOX, AMMOMAX: AMMOMAX, ORDER: ORDER, newBot: newBot, makeFighter: makeFighter, respawn: respawn, standings: standings, cycleWeapon: cycleWeapon, hurt: hurt, blocked: blocked
};
})(typeof window !== 'undefined' ? window : globalThis);
