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
      'D...%...4...%...D',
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
      'Wh.CC.....C.....CC.hW',
      'W.....W..CC...W.....W',
      'WWW.WWW...4...WWW.WWW',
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
  // The grocery store (hidden chapter). Shelves run north to south in five rows with aisles between; the coolers are the
  // whole back wall; three checkout counters at the front. tex: this map dresses the plain wall codes as store walls
  // (the numbers are places in the art's wall list): T C D K are four kinds of shelf, F the coolers, X the shop front.
  store: {
    name: 'THE GROCERY STORE',
    tex: { 1: 30, 3: 31, 4: 32, 6: 33, 9: 34, 11: 39, 7: 35, 8: 37, 10: 38, 14: 36 },   // T C D K E: condiments, bakery, snacks, dry goods, produce   // F W A: three pairs of cooler doors, so the back wall is not one door repeated
    rows: [
      '#FWAFWAFWAFWAFWAFWAFWA#',
      '#.....................#',
      '#..T...C...D...K...E..#',
      '#..T...C...D...K...E..#',
      '#..T...C...D...K...E..#',
      '#..T...C...D...K...E..#',
      '#..T...C...D...K...E..#',
      '#..T...C...D...K...E..#',
      '#..T...C...D...K...E..#',
      '#.....................#',
      '#.....................#',
      '#..cc.cc.cc...........#',
      '#....B................#',
      '#..........S..........#',
      '#XXXXXXXXXXXXXXXXXXXXX#'
    ]
  },
  house: {
    name: 'DOM\u2019S NEW HOUSE',
    rows: [
      'KKFKKKKWWWVVVWWWEEEEEEE',
      'Kkk..MW....B...hWh..eeE',
      'K..2..W....3....W..4..E',
      'K.....W...uuu...W.....E',
      'K.....................E',
      'WWW.WWW...CC....WWW.WWW',
      'An.h..W....7....W.....X',
      'A.....W....S....W.....X',
      'A..5..................%',
      'At..yyW..CC.....W..6.M%',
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
  // Mark 9 is out front, just below the side door: where he stands between parts while the crowd comes out.
  drivethru: {
    name: 'THE DRIVE-THRU',
    rows: [
      'DDDDDDDDDDDDD##########',
      'D....B......D.h.....8l#',
      'D.2.....3.4...5.......#',
      'DDDDcccDDDDDD.........#',
      '#.....................#',
      '#..U......M..9.6...7..#',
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
  return { key: key, name: def.name, w: w, h: h, grid: grid, spawns: spawns, picks: picks, props: props, marks: marks, boss: boss, tex: def.tex || null };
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
  // baby: story only (chapter 4, part 2). Two thrown at once, one from each hand. They bonk, land and sit there crying.
  baby:    { name: 'BABIES',  cd: 1.2, proj: 'baby', ammo: null },
  // bouquet: story only (chapter 5, part 2). One thrown at a time; it hurts if it hits you and bursts into rice either way.
  bouquet: { name: 'BOUQUETS', cd: 2.2, proj: 'bouquet', ammo: null },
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
  respawn: 2.8, protect: 1.5, pickupRespawn: 16, storyHealth: 13, storySniper: 85,
  babySpeed: 8, babyHit: 30, babyLife: 4, bouquetSpeed: 8.05, bouquetHit: 16, rocketSpeed: 9.5, rocketDirect: 85, rocketSplash: 70, rocketRadius: 1.7, boardBreak: 1.0,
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
    if (story.errand) {   // no fight: the other one is the cashier, the things are on the shelves, the clock is the store closing
      var E = story.errand, sc0 = S.script; B1.invuln = true; B1.npc = true; B1.ang = Math.PI / 2; P0.ang = -Math.PI / 2;
      sc0.errand = { list: E.start.slice(), got: {}, n: 0, addI: 0, lastSent: false, left: E.time, nopeT: 0, done: false };
      S.goods = {}; for (var gk in E.items) { var gi = E.items[gk], gp = { kind: 'g_' + gk, x: gi.x, y: gi.y, s: 0.36, z: 0.3, bob: true, key: gk }; S.goods[gk] = gp; S.map.props.push(gp); }
    }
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
  if (g.invuln) return;   // a boss between parts
  amount = Math.max(1, Math.round(amount));
  g.hp -= amount; g.painT = 0.25; g.lastHitBy = byId; g.lastHitT = S.t;
  S.events.push({ type: 'hurt', id: g.id, by: byId, amount: amount });
  var p2 = g.boss && g.hp <= 0 && S.script && !S.script.p2 && STORY[S.opts.story] && STORY[S.opts.story].phase2;
  if (p2) {   // not dead yet: off to the food
    var sc = S.script; g.hp = 1; g.invuln = true; sc.p2 = 'feast'; sc.state = 'feast'; sc.eating = false; sc.awayT = 0; sc.path = null; sc.searching = false;
    var fm = S.map.marks[p2.spot]; sc.food = { kind: p2.prop || p2.kind || 'food', x: fm.x, y: fm.y, s: p2.propSize || 1, cam: p2.cam, stand: !!p2.stand }; if (p2.prop !== false) S.map.props.push(sc.food); sc.feastAt = null; sc.feastRush = 0;
    S.events.push({ type: 'feast', id: g.id, kind: p2.kind }); S.events.push({ type: 'say', id: g.id, text: '', away: 0 });
    return;
  }
  if (g.hp <= 0) kill(S, g, byId, weapon);
}
function kill(S, g, byId, weapon) {
  g.alive = false; g.hp = 0; g.deaths++; g.deadT = 0; g.respawnT = T.respawn; g.killedBy = byId;
  var k = S.fighters[byId], mode = S.opts.mode, pts = 1, won = false;
  if (mode === 'story') {   // the fight ends the moment either one goes down
    g.respawnT = 1e9; S.events.push({ type: 'frag', killer: byId, victim: g.id, weapon: weapon, pts: 1 });
    var gdef = STORY[S.opts.story];
    if (g.id === 1 && gdef.gauntlet && S.script.stage < gdef.gauntlet.length - 1) { S.script.nextT = gdef.gap || 1.5; return; }   // more of them to come
    if (g.id > 0 && S.script.wed === 'run') { g.respawnT = gdef.wedding.down; S.events.push({ type: 'down', id: g.id, t: gdef.wedding.down }); return; }   // nobody dies at a wedding: he is back up in a few seconds
    if (g.id === 1 && gdef.wedding && !S.script.wed) { S.script.wed = 'wait'; S.script.wedT = gdef.gap || 1.5; return; }   // part 2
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
  if (f.boss && STORY[S.opts.story]) {   // a boss can be given his own trigger speed, and another for part 2
    var cdd = STORY[S.opts.story], cd2 = S.script && S.script.p2 === 'giant' && cdd.phase2 && cdd.phase2.def.cd;
    if (cd2 || cdd.cd) f.cd = cd2 || cdd.cd;
  }
  if (W.ammo) f.ammo[W.ammo]--;
  S.events.push({ type: 'shot', id: f.id, weapon: f.weapon, x: f.x, y: f.y });
  var scale = f.isBot ? DIFF[S.opts.difficulty].dmg : 1;
  var bdef = f.boss && STORY[S.opts.story], bl = bdef && ((S.script && S.script.p2 && bdef.phase2 && bdef.phase2.blast) || bdef.blast), blastPer = bl && W.pellets > 1 ? (bl[0] + Math.floor(S.rnd() * (bl[1] - bl[0] + 1))) / W.pellets : 0;   // a whole number from the range, shared out if (blastPer) f.carry = 0;
  if (W.proj) {
    if (W.proj === 'bouquet') { S.projectiles.push({ kind: 'bouquet', owner: f.id, x: f.x + Math.cos(f.ang) * 0.3, y: f.y + Math.sin(f.ang) * 0.3, dx: Math.cos(f.ang), dy: Math.sin(f.ang), t: 0, scale: scale }); return; }
    if (W.proj === 'baby') {   // one from each hand, side by side
      for (var hnd = -1; hnd <= 1; hnd += 2) S.projectiles.push({ kind: 'baby', owner: f.id, x: f.x + Math.cos(f.ang) * 0.3 - Math.sin(f.ang) * 0.2 * hnd, y: f.y + Math.sin(f.ang) * 0.3 + Math.cos(f.ang) * 0.2 * hnd, dx: Math.cos(f.ang), dy: Math.sin(f.ang), t: 0, scale: scale });
      return;
    }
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
    var rr0 = f.isBot ? T.hitRadius : T.assistRadius, rr;
    for (var i = 0; i < S.fighters.length; i++) {
      var g = S.fighters[i];
      if (g === f || !g.alive) continue;
      rr = rr0 * (g.size || 1);   // a giant is a bigger target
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
      if (f.weapon === 'sniper' && S.opts.mode === 'story' && !f.isBot) dmg = T.storySniper;   /* the player's sniper hits harder in story fights only */
      // a boss with a set blast: every pellet carries an equal share of this shot's total, fractions carried over, so a
      // full blast adds up to exactly what was rolled
      if (blastPer) { f.carry = (f.carry || 0) + blastPer; dmg = Math.floor(f.carry + 1e-9); f.carry -= dmg; if (dmg < 1) { S.events.push({ type: 'hit', by: f.id, target: hit.id }); continue; } }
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
  if (f.has.baby) return 'baby';
  if (f.has.bouquet) return 'bouquet';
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
    if (!f.has[B.w] || f.ammo[am] < AMMOMAX[am]) { var fresh = !f.has[B.w] || f.ammo[am] <= 0; /* fresh: new to you, or you had run it dry (Zach: swap to it then too) */ f.has[B.w] = true; f.ammo[am] = Math.min(AMMOMAX[am], f.ammo[am] + B.n); if (fresh && !(f.chargeT > 0)) f.weapon = B.w; took = true; }
  }
  // story fights are long and one-sided: health comes back quicker there (Zach)
  if (took) { p.t = p.once ? 1e9 : GUNBOX[p.kind] ? GUNBOX[p.kind].back : p.kind === 'health' && S.opts.mode === 'story' ? T.storyHealth : T.pickupRespawn; S.events.push({ type: 'pickup', id: f.id, kind: p.kind }); }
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
    if (S.script && S.script.wed && g.id !== 0) continue;   // the wedding party only has eyes for the groom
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
    var pref = (f.weapon === 'shotgun' ? 2.6 : f.weapon === 'rocket' ? 5.5 : f.weapon === 'baby' || f.weapon === 'bouquet' ? 5 : f.weapon === 'sniper' ? 8 : f.weapon === 'rail' ? 7 : 4.5) + ST.range;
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
  // The hidden chapter (Zach): not a shooter. Dom has to pick up groceries from a checklist in a store with aisles; the
  // items are on the shelves; the list keeps growing ("oh you forgot this", "oh I need this"). Zach's: that. Claude's:
  // every item, line, number, the clock, the cashier and the last-second toilet paper.
  // errand: start = what is on the list at the door; add = texts that put one more thing on it once you have picked up
  // `after` things; last = the one she remembers when you reach the till with everything; decoys can be looked at, never taken.
  groc: { map: 'store', boss: 'ALEX', hp: 100, guns: [], style: 'camper', skill: { turn: 3, react: 9, err: 0.5, speed: 0, dmg: 0 },
          errand: { time: 150, reach: 0.85, till: 1.5, textDelay: 2.6, tillClock: 0.5, textGap: 8, quiet: 5, hintAfter: 10, from: 'BABE',
            items: {
              mayo:    { name: 'MAYONNAISE', x: 4.14, y: 3.5 },
              eggs:    { name: 'EGGS', x: 9.5, y: 1.14 },
              milk:    { name: 'MILK', x: 13.5, y: 1.14 },
              bread:   { name: 'BREAD', x: 6.86, y: 6.5 },
              oat:     { name: 'OAT MILK (THE BARISTA ONE)', x: 17.5, y: 1.14 },
              chips:   { name: 'CHIPS', x: 12.14, y: 4.5, tempt: 'Just one bag.', excuse: 'CHIPS (FOR THE CAR)' },
              broc:    { name: 'BROCCOLI', x: 18.86, y: 4.5, veg: true, say: 'Yuck. I\u2019m not eating this shit.' },   // Zach's line, said out loud
              avo:     { name: 'AVOCADOS', x: 20.14, y: 7.5, veg: true },
              mayo2:   { name: 'BACKUP MAYONNAISE', x: 14.86, y: 2.5 },
              spin:    { name: 'SPINACH', x: 18.86, y: 7.5, veg: true },
              ice:     { name: 'ICE CREAM', x: 2.5, y: 1.14, tempt: 'It\u2019s a long drive home.', excuse: 'ICE CREAM (IT WAS MELTING)' },
              tp:      { name: 'TOILET PAPER', x: 20.14, y: 2.5 },
              mustard: { name: 'MUSTARD', x: 4.14, y: 5.5, decoy: 'That is mustard. She said mayonnaise.' },
              light:   { name: 'LIGHT MAYONNAISE', x: 4.14, y: 2.5, decoy: 'Light mayonnaise. She will know.' },
              almond:  { name: 'ALMOND MILK', x: 15.5, y: 1.14, decoy: 'That is almond. She said oat. The barista one.' },
              soy:     { name: 'SOY MILK', x: 11.5, y: 1.14, decoy: 'Soy. Not oat. Focus.' },
              kale:    { name: 'KALE', x: 20.14, y: 5.5, decoy: 'Nobody asked for kale. Thank God.' },
              oatmeal: { name: 'PLAIN OATMEAL', x: 8.14, y: 3.5, decoy: 'Not on the list. Put it back.' },
              cakes:   { name: 'RICE CAKES', x: 16.14, y: 6.5, decoy: 'Not on the list. Put it back.' } },
            start: ['mayo', 'eggs', 'milk', 'bread'],
            add: [{ after: 1, item: 'oat', text: 'Can you grab oat milk too? The barista one.' },
                  { after: 2, item: 'chips', text: 'Oh, and chips please!' },
                  { after: 3, item: 'broc', text: 'Get broccoli. It\u2019s for you. Doctor\u2019s orders.' },
                  { after: 5, item: 'avo', text: 'Also avocados. Ripe. But not too ripe.' },
                  { after: 6, item: 'mayo2', text: 'Maybe a second mayonnaise, just in case?' },
                  { after: 8, item: 'spin', text: 'And spinach, for your diet.' },
                  { after: 9, item: 'ice', text: 'Ice cream too! For movie night.' }],
            last: { item: 'tp', text: 'Wait. Did you get toilet paper? I don\u2019t want you using the towel again.' },
            // what goes through his head every time a vegetable lands in the cart (Zach asked for these; the lines are Claude's)
            veg: ['Careful, Heavy D. Your body does not know what this is.'],
            // Alex on the store speakers, every so often (Zach: he should be trash talking him while he shops)
            pa: { first: 9, every: 15, who: 'ALEX',
                  lines: ['Attention shoppers. Dom is in the candy aisle. Again.', 'Bro. It\u2019s four things.', 'Want me to call Babe for you?', 'Clean up in aisle three. It\u2019s Dom\u2019s dignity.',
                          'What\u2019s the address, bro? Of the bread?',
                          'The snacks are in aisle three. You knew that.'] },
            // snacks he cannot walk past (until she asks for them, when they stop being a temptation)
            tempt: { range: 1.55, time: 2.6, slow: 0.42 },
            loiter: { x0: 12, x1: 15, y0: 2, y1: 9, time: 5, again: 20, line: 'I\u2019m just looking.' },
            // the till. Zach: Alex will not ring him up without the address, and Dom loves a coupon. The lines are Claude's.
            tillPace: 2.3, tillBack: 'Bro. Come back. I\u2019m not done.',
            tillLines: [{ who: 'ALEX', text: 'Rewards card? What\u2019s the address, bro?' },
                        { who: 'DOM', text: 'You know my address. You helped me move.' },
                        { who: 'ALEX', text: 'I can\u2019t ring you up without the address, bro. Store policy.' },
                        { text: 'ALEX TYPES IT IN. WITH ONE FINGER.', t: 2.8 },
                        { who: 'ALEX', text: 'And here come the coupons. Every time.' },
                        { text: 'DOM HANDS OVER 14 COUPONS.', t: 2 },
                        { who: 'ALEX', text: 'This one expired in March, bro.' },
                        { who: 'ALEX', text: 'This one is for a different store.' },
                        { who: 'ALEX', text: 'This one is a picture of a coupon.' },
                        { who: 'ALEX', text: 'Buy one mayonnaise, get one free. Okay. That one\u2019s real. Respect.' },
                        { who: 'ALEX', text: 'You saved 40 cents. Your total is all of it.' }],
            cashier: 'No problem, bro.' } },
  dom: { map: 'coney', boss: 'DOM', hp: 665, guns: [], style: 'camper', skill: { turn: 3.8, react: 0.5, err: 0.15, speed: 0.9, dmg: 0.558 },   /* build 135 (Zach): every part 1 boss hits 10% softer; part 2 untouched */
         home: '1', zone: function (f) { return f.y < 2.6; }, spot: '2', hold: 3.5, face: 0, first: 6, every: 8, rush: 2.3, line: 'BRB, babe is calling',
         // snack: at these health marks he walks to the fridge, eats for a moment and gets health back; hits do not stop him.
         // gap: never within this many seconds of a phone call, before or after
         pace: [3.5, 13.5],   // he keeps moving side to side behind the counter between these x positions
         snack: { at: [0.66, 0.33], spot: '3', face: -Math.PI / 2, hold: 1.5, heal: 0.15, gap: 4, line: 'I\u2019m hungry, let me get a quick snack' },
         // part 2 (Zach): when his health runs out he is not done. He dashes to a stack of food in the middle of the room
         // (mark 4), chomps through it ("YUM YUM YUM") and comes out of it giant, with a full new health bar.
         // While he runs and eats nothing hurts him. Giant Dom has no counter to hide behind: he comes for you.
         // bites: when each chomp lands in Zach's recording (sounds/chomp.mp3, 3.1 s). He grows one step per bite, in time with it.
         phase2: { kind: 'food', prop: 'food', title: 'HEAVY D', spot: '4', rush: 2.6, eat: 3.1, bites: [0.43, 0.63, 0.81, 0.98, 1.17, 1.34, 1.51, 1.67, 1.85, 2.0, 2.17, 2.3, 2.45, 2.7], line: 'YUM YUM YUM', size: 1.8, hp: 600, guns: ['shotgun'], style: 'rusher',
                   // groceries (Zach): big Dom's break. Every so often he announces it, walks to the fridge behind the counter
                   // and stands there putting things away. He does not shoot the whole time, and hits do not stop him.
                   def: { skill: { turn: 3.4, react: 0.65, err: 0.22, speed: 0.8, dmg: 0.15 },
                          groceries: { first: 8, every: 12, hold: 2.0, rush: 1.5, far: 2.2, spot: '3', face: -Math.PI / 2, line: 'Hold on, I need to put the groceries in the fridge' } } } },
  // chapter 2. Alex hunts you through the rooms. Every so often he runs to a laptop and checks listings: each search he
  // finishes rules out one house, and when none are left to rule out he has the address and you lose. Shooting him while
  // he looks hurts him but does not stop him: the only way out is to drop him before the third listing.
  // Once, on the trip right after his first listing, he checks the Pokemon Sitting Cuties plushy drop instead.
  // That one rules nothing out; it is a free opening.
  alex: { map: 'moving', boss: 'ALEX', hp: 500, guns: [], style: 'sniper', skill: { turn: 3.8, react: 0.55, err: 0.18, speed: 0.9, dmg: 0.45 },
          search: { spots: ['2', '3'], first: 6, every: 10, time: 3.5, need: 3, rush: 2.1, line: 'What\u2019s the address, bro?', plush: 2.5 },
          // part 2 (Zach): his Sitting Cuties order comes in, and they sent far too many. A parcel lands in the middle of the
          // house (mark 4); he dashes to it and tears it open, plushies fly out all over the house, and he comes out of it
          // small and fast with a new health bar. The listings carry on from where they were; no more plushy checks.
          phase2: { kind: 'plush', prop: 'parcel', propSize: 0.6, spot: '4', wait: 1.4, rush: 1.9, arrive: 1.3, eat: 4.2, bites: [0.8, 1.07, 1.34, 1.61, 1.88, 2.15, 2.42, 2.69, 2.96, 3.23, 3.5, 3.77], scatter: 2,   // Zach: it went by too fast. A beat at the parcel first, twelve steps over 3.5 s, a beat at the end
                    title: 'TINY ALEX', size: 0.55, hp: 360, guns: [], style: 'rusher',
                    // Zach: tiny Alex's first pause after shrinking is this one, before any listing. He stops where he is, holds a
                    // plushy up over his head and says "CHAR CHAR". He does not shoot while he does it, and hits do not stop him.
                    // No spot: he does not walk anywhere. The listing checks carry on as well.
                    def: { skill: { turn: 4.4, react: 0.5, err: 0.2, speed: 1.45, dmg: 0.39 },   // dmg: 4 to 7 a pistol hit (was 0.5: 6 to 9). Zach: too tough
                           groceries: { kind: 'char', first: 5, every: 16, hold: 2.6, hold_up: 'plush0', line: 'CHARRR CHARR!!!' },   // hold: the length of Zach's clip (sounds/char.mp3)
                           search: { spots: ['2', '3'], first: 13, every: 10, time: 3.5, delay: 1.5, need: 3, rush: 2.1, line: 'What\u2019s the address, bro?', plush: 0 } } } },
  // chapter 3. Andrew is photographing Dom's new house room by room. Every so often he heads for a room he has not got
  // yet, stops, and frames the shot for 2 s. Shooting him does not stop the picture. If you are standing in his frame when
  // the shutter goes, you photobomb it: the picture is of you and the room does not count. Five rooms in the album and you lose.
  // blast (Zach): a full shotgun blast from him does 11 to 15 in total (was 12 to 17; he asked for both parts about 10% weaker,
  // health too: 405 and 342, were 450 and 380); cd: one blast every 0.9 s.
  andrew: { map: 'house', boss: 'ANDREW', hp: 405, guns: ['shotgun'], style: 'rusher', blast: [10, 13], cd: 0.9, skill: { turn: 3.4, react: 0.65, err: 0.2, speed: 1.08, dmg: 0.288 },
            photo: { first: 3, every: 5, after: { bomb: 4 }, frame: 2.6, rush: 2.0, bombDist: 6, bombAng: 0.5, bombLine: 'Bro. Move.',
                     rooms: [{ mark: '2', name: 'Kitchen', face: 0.6 }, { mark: '3', name: 'Living room', face: Math.PI / 2 }, { mark: '4', name: 'Bedroom', face: 2.55 },
                             { mark: '5', name: 'Bathroom', face: 0 }, { mark: '6', name: 'Basement', face: -2.8 }] },
            // part 2 (Zach picked Claude's suggestion): his phone is not cutting it. A camera bag lands in the hall (mark 7);
            // he gets out a big camera and tests the flash. From then on every picture fires it: if you are looking his way
            // when it goes off you are blinded for a moment. Standing in the frame still ruins the picture, so the trick is to
            // be in it with your back turned. Rooms already photographed stay photographed.
            // His break (Zach): he stops to book a trip to somewhere, on his phone, and does not shoot while he does.
            // shades (Zach): pixel sunglasses come down slowly onto his face while he changes, and stay on for part 2
            phase2: { kind: 'flash', prop: 'cambag', propSize: 0.6, spot: '7', rush: 2.4, eat: 3.4, bites: [0.5, 1.0, 1.5, 2.0], shades: 2.9, line: 'Hold on, I got my thumb in that one.',
                      title: 'FLASH ANDREW', size: 1, hp: 342, guns: ['shotgun'], style: 'rusher',
                      blast: [11, 15], def: { cd: 0.85, skill: { turn: 3.6, react: 0.6, err: 0.2, speed: 1.15, dmg: 0.32 },   // cd: back to the normal trigger in part 2 (Zach)
                             groceries: { kind: 'trip', first: 6, every: 14, max: 1, hold: 2.6, pre: 'Hold on, I\u2019m booking a trip to ',
                                          places: ['Toledo', 'a Buc-ee\u2019s in Tennessee', 'the Mall of America', 'the Wisconsin Dells', 'Frankenmuth', 'Hell, Michigan', 'Sandusky', 'Branson, Missouri',
                                                   'the world\u2019s largest ball of twine', 'a Cracker Barrel off I-75', 'Dollywood', 'Windsor', 'Fort Wayne', 'the Corn Palace', 'Cleveland', 'Reno'] },
                             photo: { first: 12, every: 25, after: { bomb: 25 }, frame: 2.6, rush: 2.0, bombDist: 6, bombAng: 0.5, bombLine: 'Bro. Move.',   // Zach: a picture every 24 s in part 2
                                      flash: { blind: 1.8, ang: 1.0, dist: 10 },
                                      rooms: [{ mark: '2', name: 'Kitchen', face: 0.6 }, { mark: '3', name: 'Living room', face: Math.PI / 2 }, { mark: '4', name: 'Bedroom', face: 2.55 },
                                              { mark: '5', name: 'Bathroom', face: 0 }, { mark: '6', name: 'Basement', face: -2.8 }] } } } },
  // chapter 4. Ivan has rockets and nothing else. He works three posts in turn: the pickup window, the side door and the
  // menu boards. At a post he walks back and forth between cover and a firing spot. Rockets that land next to a menu
  // board knock it down, so the cover in the lot (his and yours) runs out. Running between posts he does not shoot.
  ivan: { map: 'drivethru', boss: 'IVAN', hp: 600, guns: ['rocket'], style: 'camper', cd: 1.7, skill: { turn: 3.6, react: 0.6, err: 0.16, speed: 1.0, dmg: 0.45 },
          // gta (Zach): every so often he runs to his laptop and plays GTA 6 for a few seconds. He does not shoot, and hits do not stop him.
          gta: { first: 14, every: 15, hold: 1.25, rush: 1.9, spot: '8', face: 0, line: 'GTA6 is so much better bro' },
          stations: { stay: 10, rush: 1.9, hold: [0.5, 1.3], blind: 1.2, blindRange: 14, line: 'Dairy Queen?',
                      list: [{ a: '2', b: '3', name: 'pickup window' }, { a: '4', b: '5', name: 'side door' }, { a: '6', b: '7', name: 'menu boards' }] },
          // part 2 (Zach): he stands in front of Dairy Queen, a bunch of women walk out and surround him, he says "Bitches?!?",
          // two crying babies appear next to him, he picks them up and throws babies, two handed, for the rest of the fight.
          // Zach: it happens in front of a pixel Dairy Queen entrance, as a cutscene, then cuts back. So the sim only keeps
          // time and sends the beats (scene: true); the client draws the picture. He stays where he fell.
          // Timings, health and the title are Claude's.
          phase2: { kind: 'babes', prop: false, stand: true, scene: true, face: Math.PI / 2, cam: Math.PI / 2, spot: '9', rush: 2.2, eat: 8.4, bites: [], line: 'Bitches?!?', title: 'DADDY IVAN', size: 1, hp: 450, guns: ['baby'], style: 'rusher',
                    crowd: { n: 7, start: 0.9, gap: 0.32, walk: 1.2, lineAt: 4.3, babiesAt: 5.8, liftAt: 7.6, roam: { x: 13.5, y: 4.6, speed: 1.1 } },
                    def: { cd: 1.2, skill: { turn: 3.8, react: 0.55, err: 0.18, speed: 1.15, dmg: 0.5 } } } },
  // chapter 5 (Zach's rewrite). You are Zach. Alex, Dom and Ivan come at you one after another in the basement, and your
  // health carries over. Half way through each fight that friend's text arrives: the client stops the game, shows it and
  // Zach's reply, then carries on. Words are Zach's.
  zach: { map: 'basement', reply: 'I\u2019m good bro.', gap: 2.3,
          gauntlet: [
            { boss: 'ALEX', hp: 242, guns: [], style: 'sniper', skill: { turn: 3.8, react: 0.55, err: 0.18, speed: 0.95, dmg: 0.405 },
              text: 'Bro, my cousin\u2019s friend saw you in the picture from Dom\u2019s. She asked if you were single. Want me to give her your number?' },
            { boss: 'DOM', hp: 286, guns: ['shotgun'], style: 'rusher', skill: { turn: 3.8, react: 0.55, err: 0.17, speed: 1.1, dmg: 0.27 },
              text: 'Babe\u2019s friend is upstairs. Come grab a plate, I\u2019ll introduce you.' },
            { boss: 'IVAN', hp: 330, guns: ['rocket', 'smg'], style: 'wildcard', skill: { turn: 3.8, react: 0.55, err: 0.16, speed: 1.4, dmg: 0.27 },
              text: 'That girl I told you about is coming to Dairy Queen at 8. You in?' }],
          // part 2. Zach's: the cutscene, tuxedos after a poof, bouquets that hurt, last 45 s, four to escape (the three and the
          // bride). Claude's: every number here, the bride's rules, and that she heals you to full first.
          wedding: { scene: 14.2, musicAt: 1.0, poofAt: 1.2, walkAt: 2.6, walk: 8.6, lineAt: 11.2, time: 45, friends: ['ALEX', 'DOM', 'IVAN'], hp: 69, down: 5, line: 'Bro, she\u2019s here.',
                     skill: { turn: 3.4, react: 0.7, err: 0.22, speed: 1.02, dmg: 0.5 }, bride: { speed: 0.6, reach: 0.5 } } }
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
// Chapter 4 between parts (Zach): the beats of the Dairy Queen cutscene, on the clock. The client draws it.
function crowdScene(S, f, sc, P2, ate, dt) {
  var C = P2.crowd;
  if (sc.beat == null) { sc.beat = 0; sc.women = 0; }
  while (sc.women < C.n && ate >= C.start + sc.women * C.gap) { sc.women++; S.events.push({ type: 'bite', id: f.id, n: sc.women, kind: P2.kind }); }
  if (sc.beat === 0 && ate >= C.lineAt) { sc.beat = 1; S.events.push({ type: 'yum', id: f.id, text: P2.line, kind: P2.kind }); }
  if (sc.beat === 1 && ate >= C.babiesAt) { sc.beat = 2; S.events.push({ type: 'babies', id: f.id }); }
  if (sc.beat === 2 && ate >= C.liftAt) { sc.beat = 3; f.arms = 'baby'; S.events.push({ type: 'arms', id: f.id }); }
}
// thrown babies that have landed sit a few seconds, then are gone
function walkProps(S, dt) {
  var sc = S.script, i, w, P = S.map.props;
  if (S.walkers) for (i = 0; i < S.walkers.length; i++) {   // stroll to a spot with a clear straight line to it, stand a moment, pick another
    w = S.walkers[i]; if (w.wait > 0) { w.wait -= dt; continue; }
    if (!w.g) { for (var tr = 0; tr < 12 && !w.g; tr++) { var gx = 1.5 + S.rnd() * (S.map.w - 3), gy = 4.5 + S.rnd() * (S.map.h - 6); if (!solid(S.map, gx, gy) && los(S.map, w.x, w.y, gx, gy) && Math.hypot(gx - w.x, gy - w.y) > 2) w.g = { x: gx, y: gy }; } if (!w.g) { w.wait = 0.5; continue; } }
    var wd = Math.hypot(w.g.x - w.x, w.g.y - w.y), ws = STORY[S.opts.story].phase2.crowd.roam.speed * dt;
    if (wd <= ws) { w.x = w.g.x; w.y = w.g.y; w.g = null; w.wait = 0.6 + S.rnd() * 1.8; } else { w.x += (w.g.x - w.x) / wd * ws; w.y += (w.g.y - w.y) / wd * ws; }
  }
  if (S.kids) for (i = S.kids.length - 1; i >= 0; i--) { w = S.kids[i]; w.life -= dt; if (w.life <= 0) { var jx = P.indexOf(w); if (jx >= 0) P.splice(jx, 1); S.kids.splice(i, 1); } }
}
function rice(S, pr) { for (var i = 0; i < 4; i++) S.fx.push({ kind: 'puff', x: pr.x + (S.rnd() - 0.5) * 0.4, y: pr.y + (S.rnd() - 0.5) * 0.4, z: 0.25 + S.rnd() * 0.4, t: 0, life: 0.35 }); S.events.push({ type: 'rice', x: pr.x, y: pr.y }); }
// Chapter 5, part 2 (Zach picked it): the wedding. A cutscene (the client draws it: TV flickers, the bride comes down the
// stairs, Dom's line, the three line up, a poof, and they are in tuxedos), then you have to last until she leaves. The three
// throw bouquets that hurt; shoot one and he is down for a few seconds, nobody dies. The bride walks straight at you the
// whole time and cannot be stopped: if she reaches you, you are married and it is over.
function errand(S, dt) {
  var E = STORY[S.opts.story].errand, er = S.script.errand, pl = S.fighters[0], k, it, g;
  er.left -= dt; er.nopeT -= dt; er.talk = (er.talk || 0) - dt; er.dom = (er.dom || 0) - dt;   /* talk: Alex, a text or a remark is up; dom: one of Dom's own lines is up. A text and a Dom line may share the screen, never three things (Zach) */
  er.idle = (er.idle || 0) + dt;   // idle: how long since something last went in the cart
  if (er.paT == null) { er.paT = E.pa.first; er.paN = 0; }
  er.sinceMemo = (er.sinceMemo == null ? 99 : er.sinceMemo) + dt; er.sincePa = (er.sincePa == null ? 99 : er.sincePa) + dt;
  // Alex holds his line while one of her texts is up or about to land (Zach)
  er.paT -= dt; if (er.paT <= 0 && !er.pend && !er.tillI && !er.lastSent && er.dom <= 0 && er.talk <= 0 && er.sinceMemo >= E.quiet) { er.paT = E.pa.every; er.sincePa = 0; er.talk = 4.8; S.events.push({ type: 'pa', who: E.pa.who, text: E.pa.lines[er.paN++ % E.pa.lines.length] }); }
  if (er.left <= 0) { S.reason = 'closed'; S.events.push({ type: 'closed' }); endMatch(S, 1); return; }
  // Temptation (Zach picked it): near a snack that is not on the list he slows right down and thinks about it; hang about
  // and he takes it. It goes on the list in his own hand, with his excuse.
  var TP = E.tempt, near = null; er.slow = false;
  for (k in S.goods) { it = E.items[k]; if (!it.tempt || er.list.indexOf(k) >= 0) continue; if (Math.hypot(S.goods[k].x - pl.x, S.goods[k].y - pl.y) < TP.range) near = k; }
  if (near) {
    er.slow = true; if (er.temptK !== near) { er.temptK = near; er.temptT = 0; var quiet = er.talk <= 0 && er.dom <= 0; if (quiet) er.dom = 3; S.events.push({ type: 'tempt', item: near, name: E.items[near].name, text: quiet ? E.items[near].tempt : null }); }
    er.temptT += dt;
    if (er.temptT >= TP.time) { g = S.goods[near]; var tx = S.map.props.indexOf(g); if (tx >= 0) S.map.props.splice(tx, 1); delete S.goods[near];
      er.got[near] = true; er.snuck = er.snuck || {}; er.snuck[near] = true; er.list.push(near); er.temptK = null; er.slow = false; er.dom = 0; er.talk = Math.max(er.talk, 3); S.events.push({ type: 'snuck', item: near, name: E.items[near].name, note: E.items[near].excuse }); }
  } else er.temptK = null;
  // Loitering (Zach picked it): stand in the snack aisle with nothing to get there and he explains himself
  var Lz = E.loiter, inZ = pl.x >= Lz.x0 && pl.x < Lz.x1 && pl.y >= Lz.y0 && pl.y < Lz.y1, need = false;
  for (k in S.goods) if (er.list.indexOf(k) >= 0 && !er.got[k] && S.goods[k].x >= Lz.x0 - 1.2 && S.goods[k].x < Lz.x1 + 1.2 && S.goods[k].y >= Lz.y0 && S.goods[k].y < Lz.y1) need = true;
  er.loitCd = (er.loitCd || 0) - dt; er.loitT = inZ && !need ? (er.loitT || 0) + dt : 0;
  if (er.loitT >= Lz.time && er.loitCd <= 0 && er.talk <= 0 && er.dom <= 0) { er.dom = 3.4; er.loitCd = Lz.again; er.loitT = 0; S.events.push({ type: 'loiter', text: Lz.line }); }
  // near enough to a thing on a shelf: it goes in the cart if it is on the list, and gets a remark if it is not
  for (k in S.goods) {
    g = S.goods[k]; if (Math.hypot(g.x - pl.x, g.y - pl.y) > E.reach) continue; it = E.items[k];
    if (er.list.indexOf(k) >= 0 && !er.got[k]) {
      er.got[k] = true; er.n++; er.idle = 0; var ix = S.map.props.indexOf(g); if (ix >= 0) S.map.props.splice(ix, 1); delete S.goods[k];
      var th = null; if (it.say) th = it.say; else if (it.veg && (er.vegN | 0) < E.veg.length) { th = E.veg[er.vegN | 0]; er.vegN = (er.vegN | 0) + 1; }   // each vegetable thought once
      S.events.push({ type: 'grab', item: k, name: it.name, n: er.n });
      // his line comes the instant he picks it up and cuts off Alex or a remark; a text stays, with his line under it (Zach)
      if (th) { var txt = er.sinceMemo < 5; if (!txt) er.talk = 0; er.dom = 4; S.events.push({ type: 'think', text: th, said: !!it.say, cut: !txt }); }
    } else if (it.decoy && er.nopeT <= 0 && er.talk <= 0 && er.dom <= 0) { er.nopeT = 4; er.talk = 2.6; S.events.push({ type: 'nope', item: k, name: it.name, text: it.decoy }); }
    else if (!it.decoy && er.nopeT <= 0 && er.talk <= 0 && er.dom <= 0 && er.list.indexOf(k) < 0) { er.nopeT = 4; er.talk = 2.6; S.events.push({ type: 'nope', item: k, name: it.name, text: 'Not on the list. Yet.' }); }
  }
  // the list grows as you go
  // the list grows as you go: her text lands a moment after the thing that set it off
  // Zach: he was left standing with an empty list waiting for her. The next text is also set off when one thing or none is left
  // to get, and with nothing left it only waits for her last text to clear, not the full gap.
  var rem = 0; for (k = 0; k < er.list.length; k++) if (!er.got[er.list[k]]) rem++;
  if (!er.pend && er.addI < E.add.length && (er.n >= E.add[er.addI].after || rem <= 1)) { er.pend = E.add[er.addI++]; er.pendT = rem ? E.textDelay : E.textDelay / 2; }
  // her texts never land on top of each other (Zach): at least textGap apart, and not over Alex either
  if (er.pend && (er.pendT -= dt) <= 0 && er.talk <= 0 && er.sinceMemo >= (rem ? E.textGap : E.quiet) && (!rem || er.sincePa >= E.quiet)) { er.sinceMemo = 0; er.talk = 5; var ad = er.pend; er.pend = null; var had = !!(er.snuck && er.snuck[ad.item]);
    if (had) { er.snuck[ad.item] = false; er.n++; } else er.list.push(ad.item);   // he already took it for himself: now it is hers, and it counts
    S.events.push({ type: 'memo', from: E.from, text: ad.text, item: ad.item, name: E.items[ad.item].name, had: had }); }
  var all = !er.pend && er.addI >= E.add.length && er.list.every(function (q) { return er.got[q]; });
  er.done = all && er.lastSent; er.all = all;
  var b = S.fighters[1], atTill = Math.hypot(b.x - pl.x, b.y - pl.y) < E.till;
  if (all && atTill) {
    if (!er.lastSent) { if (er.talk > 0) return; er.lastSent = true; er.sinceMemo = 0; er.talk = 5; er.tillT = 5; er.list.push(E.last.item); S.events.push({ type: 'memo', from: E.from, text: E.last.text, item: E.last.item, name: E.items[E.last.item].name, last: true }); }
    else { er.left += dt * (1 - E.tillClock);   // the store clock runs at half speed while he rings you up (Zach), with nothing on screen saying so
      // the till takes as long as Alex wants it to (Zach picked it): one line at a time while the clock runs, and only while you stand there
      var TL = E.tillLines; er.tillI = er.tillI || 0; er.tillT = (er.tillT == null ? 0.4 : er.tillT) - dt; er.tillAway = false;
      if (er.tillT <= 0) {
        if (er.tillI >= TL.length) { S.events.push({ type: 'checkout', text: E.cashier, left: er.left }); endMatch(S, 0); return; }
        var ln = TL[er.tillI++]; er.tillT = ln.t || E.tillPace; S.events.push({ type: 'till', who: ln.who || null, text: ln.text, i: er.tillI, of: TL.length });
      }
    }
  } else if (er.tillI && er.tillI < E.tillLines.length + 1 && !er.tillAway) { er.tillAway = true; er.tillT = 1.2; S.events.push({ type: 'till', who: 'ALEX', text: E.tillBack, away: true }); }
}
function wedding(S, dt) {
  var sc = S.script, W = STORY[S.opts.story].wedding, pl = S.fighters[0], o = S.opts, i;
  sc.wedT -= dt;
  if (sc.wed === 'wait') {
    if (sc.wedT > 0) return;
    sc.wed = 'scene'; sc.wedT = W.scene; sc.poofed = false; S.projectiles.length = 0;
    var L = S.map.boss, list = [pl];
    for (i = 0; i < W.friends.length; i++) {
      var bi = 0; for (var r = 0; r < o.roster.length; r++) if (o.roster[r].name === W.friends[i]) bi = r;
      var B = makeFighter(i + 1, bi, true, o.roster[bi]); B.x = L.x + (i - 1) * 2.2; B.y = L.y + 0.2; B.ang = Math.PI / 2; B.hp = B.maxHp = W.hp; B.has = { bouquet: true }; B.weapon = 'bouquet'; B.wedGuest = true; B.cd = 1 + i * 0.6;
      list.push(B);
    }
    S.fighters = list; DIFF[o.difficulty] = W.skill;
    var sp = S.map.spawns[0]; pl.x = sp.x; pl.y = sp.y; pl.ang = -Math.PI / 2; pl.hp = Math.max(pl.hp, pl.maxHp || T.maxHp); pl.protectT = 0;
    S.events.push({ type: 'wedding' });
    return;
  }
  if (sc.wed === 'scene') {
    if (!sc.poofed && W.scene - sc.wedT >= W.poofAt) { sc.poofed = true; for (i = 1; i < S.fighters.length; i++) S.fighters[i].tux = true; S.events.push({ type: 'poof' }); }
    if (sc.wedT > 0) return;
    sc.wed = 'run'; sc.wedT = W.time; sc.bride = { kind: 'bride', x: S.map.boss.x, y: S.map.boss.y + 1.3, s: 0.6, path: null, pathT: 0 }; S.map.props.push(sc.bride);
    S.events.push({ type: 'run', t: W.time });
    return;
  }
  if (sc.wedT <= 0) { S.events.push({ type: 'leaves' }); endMatch(S, 0); return; }
  var br = sc.bride; br.pathT -= dt;
  if (!br.path || br.pathT <= 0) { br.path = findPath(S.map, br.x, br.y, pl.x, pl.y); br.pathT = 0.35; }
  var p = br.path, wp = pl;
  if (p) { while (p.length > 1 && Math.hypot(p[0].x - br.x, p[0].y - br.y) < 0.25) p.shift(); if (p.length > 1) wp = p[0]; }
  if (los(S.map, br.x, br.y, pl.x, pl.y) && Math.hypot(pl.x - br.x, pl.y - br.y) < 2.5) wp = pl;
  var d = Math.hypot(wp.x - br.x, wp.y - br.y), st = T.speed * W.bride.speed * dt;
  if (d > 0.001) { var nx = br.x + (wp.x - br.x) / d * Math.min(st, d), ny = br.y + (wp.y - br.y) / d * Math.min(st, d); if (!blocked(S.map, nx, br.y, 0.18)) br.x = nx; if (!blocked(S.map, br.x, ny, 0.18)) br.y = ny; }
  sc.brideD = Math.hypot(pl.x - br.x, pl.y - br.y);
  if (pl.alive && sc.brideD < W.bride.reach) { S.reason = 'married'; S.events.push({ type: 'caught' }); endMatch(S, 1); }
}
function landBaby(S, pr) {
  var k = { kind: 'baby', x: pr.x, y: pr.y, s: 0.3, life: T.babyLife }; (S.kids = S.kids || []).push(k); S.map.props.push(k);
  S.events.push({ type: 'bonk', x: pr.x, y: pr.y });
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
  if (f.npc) return CTRL0;   // the cashier just stands at the till
  var def = STORY[S.opts.story], sc = S.script, M = S.map.marks, c, pl = S.fighters[0];
  f.rush = 1;
  if (sc.state === 'feast') {   // between parts: dash to the food, eat it, grow
    var P2 = def.phase2, fd = sc.food;
    c = CTRL; c.fwd = 0; c.strafe = 0; c.turn = 0; c.fire = false; c.sw = null; f.bot.target = -1; f.bot.seeT = 0; sc.awayT += dt;
    if (!sc.eating && P2.scene) { sc.eating = true; sc.hold = P2.eat; sc.bite = 0; S.events.push({ type: 'yum', id: f.id, text: '', kind: P2.kind, start: 1 }); }
    if (!sc.eating) {
      // wait: a beat before he moves, so the line announcing it can be read (Zach)
      if (sc.awayT < (P2.wait || 0)) { c.turn = clamp(angDiff(Math.atan2(fd.y - f.y, fd.x - f.x), f.ang), -6 * dt, 6 * dt); return c; }
      // however far away he was, he is on camera within about a second and a half: the further, the faster he runs (Zach: he took too long to appear)
      if (!sc.feastRush) { var pth = findPath(S.map, f.x, f.y, fd.x, fd.y + (P2.stand ? 0 : 0.85)), plen = 0, qx = f.x, qy = f.y; if (pth) for (var pi = 0; pi < pth.length; pi++) { plen += Math.hypot(pth[pi].x - qx, pth[pi].y - qy); qx = pth[pi].x; qy = pth[pi].y; } else plen = Math.hypot(fd.x - f.x, fd.y - f.y) * 1.4;
        sc.feastRush = Math.max(P2.rush, plen / (T.speed * DIFF[S.opts.difficulty].speed * (P2.arrive || 1.5))); }
      f.rush = sc.feastRush;
      if (!sc.feastAt) sc.feastAt = { x: fd.x, y: fd.y + (P2.stand ? 0 : 0.85) };   // one object, so the path is kept between ticks
      if (walkTo(S, f, c, sc.feastAt, dt, true) || sc.awayT > 8 + (P2.wait || 0)) { sc.eating = true; sc.hold = P2.eat; sc.bite = 0; S.events.push({ type: 'yum', id: f.id, text: P2.crowd ? '' : P2.line || '', kind: P2.kind, start: 1 }); }
      return c;
    }
    if (!P2.scene) c.turn = clamp(angDiff(P2.stand ? P2.face : Math.atan2(fd.y - f.y, fd.x - f.x), f.ang), -6 * dt, 6 * dt);
    sc.hold -= dt;
    var ate = P2.eat - sc.hold;   // a step bigger on every chomp of the recording
    if (P2.crowd) crowdScene(S, f, sc, P2, ate, dt);
    if (P2.shades) { var was1 = f.shades >= 1; f.shades = Math.min(1, ate / P2.shades); if (f.shades >= 1 && !was1) S.events.push({ type: 'shades', id: f.id }); }
    while (sc.bite < P2.bites.length && ate >= P2.bites[sc.bite]) { sc.bite++; f.size = 1 + (P2.size - 1) * sc.bite / P2.bites.length; S.events.push({ type: 'bite', id: f.id, n: sc.bite, kind: P2.kind });
      for (var sk = 0; sk < (P2.scatter || 0); sk++) {   // plushies land on open floor all over the house
        for (var tries = 0; tries < 40; tries++) {
          var px = 1 + (S.rnd() * (S.map.w - 2) | 0), py = 1 + (S.rnd() * (S.map.h - 2) | 0);
          if (S.map.grid[py * S.map.w + px] || Math.hypot(px + 0.5 - sc.food.x, py + 0.5 - sc.food.y) < 3) continue;   // not in front of the camera
          sc.plushN = (sc.plushN | 0) + 1; S.map.props.push({ kind: 'plush' + (sc.plushN % 3), x: px + 0.2 + S.rnd() * 0.6, y: py + 0.2 + S.rnd() * 0.6, s: 0.4 }); break;
        }
      }
    }
    if (sc.hold <= 0) {
      var ix = S.map.props.indexOf(fd); if (ix >= 0) S.map.props.splice(ix, 1); sc.food = null;
      f.size = P2.size; f.maxHp = f.hp = P2.hp; f.invuln = false; f.style = P2.style || f.style; f.protectT = 0;
      (P2.guns || []).forEach(function (w) { f.has[w] = true; if (WEAPONS[w].ammo) f.ammo[WEAPONS[w].ammo] = 9999; });
      DIFF[S.opts.difficulty] = P2.def.skill; sc.p2 = 'giant'; sc.state = 'fight'; sc.eating = false; sc.dropped = false; sc.path = null;
      var hp0 = S.fighters[0]; if (hp0.alive && hp0.hp < T.maxHp) { hp0.hp = T.maxHp; S.events.push({ type: 'refill', id: 0 }); }   // Zach: every part 2 starts with the player back at full health
      if (P2.def.search) { sc.t = P2.def.search.first; sc.searching = false; }
      if (P2.def.photo) { sc.t = P2.def.photo.first; sc.framing = false; }
      if (P2.crowd && P2.crowd.roam) {   // Zach: the women are out in the lot for the rest of the fight, strolling about. Only to look at: shots and fighters pass them.
        S.walkers = []; for (var wk = 0; wk < P2.crowd.n; wk++) { var wm = { kind: 'woman' + (wk % 3), x: P2.crowd.roam.x + (wk - 3) * 0.45, y: P2.crowd.roam.y + (wk & 1) * 0.5, s: 0.33, wait: wk * 0.25 }; S.walkers.push(wm); S.map.props.push(wm); } }
      for (var q2 = 0; q2 < S.pickups.length; q2++) if (S.pickups[q2].late) S.pickups[q2].t = 1e9;
      S.events.push({ type: 'giant', id: f.id, kind: P2.kind, title: P2.title });
    }
    return c;
  }
  if (sc.p2 === 'giant') {   // part 2 plays by its own, much shorter, rules
    def = def.phase2.def; var gr = def.groceries;
    if (gr && sc.state === 'groceries') {
      c = CTRL; c.fwd = 0; c.strafe = 0; c.turn = 0; c.fire = false; c.sw = null; f.bot.target = -1; f.bot.seeT = 0; sc.awayT += dt;
      if (!sc.putting) {
        f.rush = sc.grRush || gr.rush || 1;
        if (!gr.spot || walkTo(S, f, c, M[gr.spot], dt, true) || sc.awayT > 10) { sc.putting = true; sc.hold = gr.hold; f.holding = gr.hold_up || null; S.events.push({ type: 'fridge', id: f.id, kind: gr.kind }); }
        return c;
      }
      c.turn = clamp(angDiff(gr.spot ? gr.face : Math.atan2(pl.y - f.y, pl.x - f.x), f.ang), -6 * dt, 6 * dt); sc.hold -= dt;   // with nowhere to go he turns to show you
      if (sc.hold <= 0) { sc.putting = false; f.holding = null; sc.state = 'fight'; sc.grT = gr.every; sc.path = null; S.events.push({ type: 'say', id: f.id, text: '', away: 0 }); }
      return c;
    }
    if (gr && sc.state === 'fight' && !(gr.max && (sc.grN | 0) >= gr.max)) {   // max: how many of these breaks he takes in all
      if (sc.grT == null) sc.grT = gr.first;
      sc.grT -= dt;
      if (sc.grT <= 0) {
        sc.state = 'groceries'; sc.putting = false; sc.awayT = 0; sc.path = null; sc.grN = (sc.grN | 0) + 1;
        // far: the further he is from where he is going when he sets off, the quicker he walks there, up to this (Zach)
        sc.grRush = gr.rush || 1; if (gr.far && gr.spot) { var gd = Math.hypot(M[gr.spot].x - f.x, M[gr.spot].y - f.y); sc.grRush += clamp((gd - 4) / 8, 0, 1) * (gr.far - sc.grRush); }
        S.events.push({ type: 'say', id: f.id, text: gr.places ? gr.pre + gr.places[(S.rnd() * gr.places.length) | 0] : gr.line, groc: 1, kind: gr.kind });
        c = CTRL; c.fwd = 0; c.strafe = 0; c.turn = 0; c.fire = false; c.sw = null; return c;
      }
    }
  }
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
      if (!sc.atLap) { if (walkTo(S, f, c, spot, dt, true) || sc.awayT > 8) { sc.atLap = true; sc.waitT = se.delay || 0; } else return c; }
      // delay: at the laptop but the check has not started yet (tiny Alex takes a moment to get up to the screen)
      sc.waitT -= dt; c.fwd = 0; c.strafe = 0;
      if (sc.waitT <= 0) { sc.atLap = false; sc.searching = true; sc.stamp = S.t; sc.searchT = 0; S.events.push({ type: 'search', id: f.id, plush: sc.plush ? 1 : 0, n: sc.found + 1 }); }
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
    if (res && ph.flash) {   // the big camera: looking his way when it goes off costs you your sight for a moment
      var back = Math.atan2(f.y - pl.y, f.x - pl.x), hitF = pl.alive && Math.hypot(f.x - pl.x, f.y - pl.y) < ph.flash.dist && Math.abs(angDiff(back, pl.ang)) < ph.flash.ang && los(S.map, f.x, f.y, pl.x, pl.y);
      if (hitF) pl.blindT = ph.flash.blind;
      S.events.push({ type: 'flash', id: f.id, hit: hitF ? 1 : 0, t: ph.flash.blind });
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
  if (S.script && S.script.wed) { wedding(S, dt); if (S.over) return; }
  if (S.script && S.script.errand) { errand(S, dt); if (S.over) return; }
  for (i = 0; i < S.fighters.length; i++) {
    f = S.fighters[i];
    if (f.blindT > 0) f.blindT -= dt;
    if (f.painT > 0) f.painT -= dt;
    if (f.fireT > 0) f.fireT -= dt;
    if (f.protectT > 0) f.protectT -= dt;
    if (f.cd > 0) f.cd -= dt;
    if (!f.alive) { f.deadT += dt; f.respawnT -= dt; if (f.respawnT <= 0) { if (S.script && S.script.wed === 'run' && f.id > 0) { f.alive = true; f.hp = f.maxHp; f.protectT = 1; f.cd = 1; S.events.push({ type: 'up', id: f.id }); } else respawn(S, f, false); } continue; }
    var c = f.isBot ? (f.boss ? bossThink(S, f, dt) : botThink(S, f, dt)) : (f.input || input || CTRL0);
    // S.freeze (a text is on screen): nobody shoots, bots stand where they are, the player can still move and look
    if (S.freeze) c = f.isBot ? CTRL0 : { fwd: c.fwd, strafe: c.strafe, turn: c.turn, fire: false, sw: null };
    if (S.script && S.script.wed === 'scene') c = CTRL0;   // the cutscene: nobody moves
    if (S.script && S.script.errand) { if (f.id === 0) { var slw = S.script.errand.slow ? STORY[S.opts.story].errand.tempt.slow : 1; if (c.fire || c.sw || slw < 1) c = { fwd: (c.fwd || 0) * slw, strafe: (c.strafe || 0) * slw, turn: c.turn, fire: false, sw: null }; } else c = CTRL0; }   // shopping: nobody has a gun, the cashier stays at the till
    if (!f.isBot && S.script && S.script.state === 'feast') c = CTRL0;   // the camera is on the boss while he changes: the player waits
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
  walkProps(S, dt);
  for (i = S.projectiles.length - 1; i >= 0; i--) {
    var pr = S.projectiles[i], steps = 3, sdt = dt / steps, done = false, pv = pr.kind === 'baby' ? T.babySpeed : pr.kind === 'bouquet' ? T.bouquetSpeed : T.rocketSpeed;
    for (var s = 0; s < steps && !done; s++) {
      pr.x += pr.dx * pv * sdt; pr.y += pr.dy * pv * sdt; pr.t += sdt;
      var sv = solid(S.map, pr.x, pr.y);
      if (sv && sv < LOW) { var bk = pr.kind ? 0.25 : 0.12; pr.x -= pr.dx * bk; pr.y -= pr.dy * bk; if (pr.kind === 'baby') landBaby(S, pr); else if (pr.kind === 'bouquet') rice(S, pr); else explode(S, pr, null); done = true; break; }
      for (var k = 0; k < S.fighters.length; k++) {
        var g = S.fighters[k];
        if (!g.alive || g.id === pr.owner) continue;
        if (Math.hypot(g.x - pr.x, g.y - pr.y) < 0.36) {
          if (pr.kind === 'bouquet') { if (g.id !== 0) continue; if (g.protectT <= 0) S.events.push({ type: 'hit', by: pr.owner, target: g.id }); hurt(S, g, T.bouquetHit * pr.scale, pr.owner, 'bouquet'); rice(S, pr); }
          else if (pr.kind === 'baby') { if (g.protectT <= 0) S.events.push({ type: 'hit', by: pr.owner, target: g.id }); hurt(S, g, T.babyHit * pr.scale, pr.owner, 'baby'); pr.x -= pr.dx * 0.3; pr.y -= pr.dy * 0.3; landBaby(S, pr); }
          else explode(S, pr, g);
          done = true; break; }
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
  STORY: STORY, newMatch: newMatch, step: step, fire: fire, moveFighter: moveFighter, MODES: MODES, GUNBOX: GUNBOX, AMMOMAX: AMMOMAX, ORDER: ORDER, newBot: newBot, makeFighter: makeFighter, respawn: respawn, standings: standings, cycleWeapon: cycleWeapon, hurt: hurt, blocked: blocked
};
})(typeof window !== 'undefined' ? window : globalThis);
