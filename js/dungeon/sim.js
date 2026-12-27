/* Feeding Mania 5 — Labyrinth simulation.
   The host runs all of this. A guest runs only stepLocal() for its own fish and mirrors the rest from snapshots. */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U, D = GS.Data, DG = GS.DGen;
  const DS = (GS.DSim = {});
  const PL = D.PLAYER_L, RL = D.RANK_L;
  const TAU = U.TAU;

  DS.RELICS = [
    { id: 'maw', name: 'Wide Maw', glyph: 'fang', color: '#ff6b6b', max: 3, desc: 'Bite reach +18%.' },
    { id: 'jet', name: 'Jet Bladder', glyph: 'arrow', color: '#4fc3f7', max: 3, desc: 'Dashes recharge 30% faster.' },
    { id: 'fins', name: 'Slipstream', glyph: 'wave', color: '#26c6da', max: 3, desc: 'Swim 7% faster.' },
    { id: 'scale', name: 'Heart Scale', glyph: 'heart', color: '#ff5c8a', max: 3, desc: '+1 maximum heart, and heal one now.' },
    { id: 'glutton', name: 'Bottomless', glyph: 'stomach', color: '#ffb74d', max: 3, desc: 'Chain timer lasts 35% longer.' },
    { id: 'second', name: 'Second Stomach', glyph: 'stomach', color: '#ff8a65', max: 3, desc: '20% chance a bite counts twice for growth.' },
    { id: 'filter', name: 'Filter Feeder', glyph: 'school', color: '#80deea', max: 2, desc: 'The smallest prey gives double growth.' },
    { id: 'vortex', name: 'Vortex Gills', glyph: 'spiral', color: '#9575cd', max: 2, desc: 'Small prey near your mouth gets pulled in.' },
    { id: 'slip', name: 'Slipskin', glyph: 'drop', color: '#81d4fa', max: 1, desc: 'You cannot be bitten while dashing.' },
    { id: 'spines', name: 'Spite Spines', glyph: 'spikes', color: '#ef5350', max: 1, desc: 'Whatever bites you is stunned, along with everything near it.' },
    { id: 'thunder', name: 'Thunder Gulp', glyph: 'bolt', color: '#ffd54f', max: 2, desc: 'Every 15th bite releases a stunning shockwave.' },
    { id: 'pearly', name: 'Pearl Diver', glyph: 'pearl', color: '#f8bbd0', max: 1, desc: 'Clams give double pearls.' },
    { id: 'lateral', name: 'Lateral Line', glyph: 'eye', color: '#b388ff', max: 2, desc: 'Predators notice you from 18% less far away.' },
    { id: 'study', name: 'Quick Study', glyph: 'clock', color: '#90caf9', max: 2, desc: 'Your special move recharges 25% faster.' },
    { id: 'feather', name: 'Featherweight', glyph: 'drop', color: '#b2ebf2', max: 1, desc: 'Squeeze through narrow gaps even one size bigger.' },
    { id: 'heavy', name: 'Lead Belly', glyph: 'coin', color: '#a1887f', max: 1, desc: 'Count as one size heavier for seals and heavy doors.' },
    { id: 'leech', name: 'Leech Tooth', glyph: 'heart', color: '#e57373', max: 2, desc: 'Every 30th bite heals a heart.' },
    { id: 'twin', name: 'Twin Tail', glyph: 'arrow', color: '#4dd0e1', max: 2, desc: '+1 dash.' },
    { id: 'lantern', name: 'Deep Lantern', glyph: 'star', color: '#fff59d', max: 1, desc: 'You light up far more of the dark.' },
    { id: 'magnet', name: 'Glitter Sense', glyph: 'magnet', color: '#ce93d8', max: 1, desc: 'Pearls and hearts drift toward you.' },
  ];
  DS.relic = (id) => DS.RELICS.find((r) => r.id === id);
  DS.NEED = [0, 10, 24, 44];
  DS.FLAG = { ko: 1, inv: 2, shield: 4, balloon: 8, charge: 16, hidden: 32, lure: 64, dash: 128, mouth: 256, stun: 512, busy: 1024, wind: 2048 };
  const CRUISE = [70, 60, 68, 74, 80, 96], FLEE = [200, 165, 205, 232, 255, 292], CHASE = [0, 0, 236, 252, 268, 290], SIGHT = [0, 0, 225, 265, 305, 370];

  /* ---------------------------------------------------------------- players */
  DS.newPlayer = function (id, name, heroId) {
    const hero = D.heroById(heroId);
    const P = {
      id, name, hero, heroId: hero.id, relics: {}, local: false, remote: false,
      x: 0, y: 0, vx: 0, vy: 0, dir: 1, flip: 1, pitch: 0, phase: 0,
      rank: 1, growth: 0, L: PL[1], drawL: PL[1], rad: PL[1] * 0.26,
      hp: 3, maxHp: 3, ko: false, reviveT: 0, inv: 0, stun: 0, shield: false, busy: false, choice: null, choiceT: 0,
      stam: hero.stats.dash, stamMax: hero.stats.dash, dashT: 0, ddx: 1, ddy: 0, mouthT: 0,
      abCd: 2, abMax: 1, balloonT: 0, chargeT: 0, lureT: 0, hiddenT: 0, windT: 0, abSeq: 0,
      chain: 0, chainT: 0, chainDur: 2.2, eats: 0, carry: 0, room: -1, hintT: 0, spongeT: 0, lastIn: 0,
      r(k) { return this.relics[k] || 0; },
    };
    return P;
  };
  DS.addRelic = function (P, id) {
    P.relics[id] = (P.relics[id] || 0) + 1;
    if (id === 'scale') { P.maxHp++; P.hp = Math.min(P.maxHp, P.hp + 1); }
    P.stamMax = P.hero.stats.dash + P.r('twin');
  };
  DS.effRank = (P) => P.rank + P.r('heavy');
  DS.maxSpeed = (P) => 335 * P.hero.stats.speed * (1 + 0.07 * P.r('fins')) * (P.balloonT > 0 ? 0.62 : 1) * (P.carry ? 0.8 : 1);
  DS.biteR = (P) => P.L * 0.22 * P.hero.stats.bite * (1 + 0.18 * P.r('maw')) * (P.dashT > 0 || P.chargeT > 0 ? 1.3 : 1);
  DS.need = (S, P) => S.need[Math.min(3, P.rank)];
  DS.apexReady = (S, P) => P.rank >= 4 && P.growth >= S.need[3];

  function doorPass(P, o) {
    if (o.kind === 'squeeze') return P.rank <= 2 + P.r('feather');
    if (o.kind === 'heavy') return DS.effRank(P) >= 3;
    return true;
  }
  DS.doorPass = doorPass;

  /* Movement for the fish this client controls. inp: {tx,ty | vx,vy, mouse:bool, dash:bool, ability:bool}.
     Returns flags for things the host must know about ({ab:true} when the special move fired). */
  DS.stepLocal = function (S, P, inp, dt) {
    const out = {};
    const sp = Math.hypot(P.vx, P.vy);
    P.phase += dt * (5 + sp * 0.035);
    P.L = PL[P.rank];
    P.drawL = U.damp(P.drawL, P.L * (P.balloonT > 0 ? 1.45 : 1), 7, dt);
    P.rad = P.L * 0.26;
    for (const k of ['inv', 'mouthT', 'balloonT', 'lureT', 'hiddenT', 'windT', 'abCd', 'hintT', 'spongeT']) if (P[k] > 0) P[k] = Math.max(0, P[k] - dt);
    if (P.stam < P.stamMax) P.stam = Math.min(P.stamMax, P.stam + (dt / 1.5) * (1 + 0.3 * P.r('jet')));
    if (P.ko) {
      P.vx *= Math.exp(-2 * dt);
      P.vy = U.damp(P.vy, -14, 1.5, dt);
      P.x += P.vx * dt;
      P.y += P.vy * dt;
      DG.collide(S.map, P, 14);
      return out;
    }
    if (P.busy) {
      P.vx *= Math.exp(-4 * dt);
      P.vy *= Math.exp(-4 * dt);
      return out;
    }
    const maxSp = DS.maxSpeed(P);
    let tx = 0, ty = 0;
    if (inp.mouse) {
      const dx = inp.tx - P.x, dy = inp.ty - P.y, d = Math.hypot(dx, dy);
      const want = Math.min(maxSp, d * 5.5);
      if (d > 5) { tx = (dx / d) * want; ty = (dy / d) * want; }
    } else { tx = (inp.vx || 0) * maxSp; ty = (inp.vy || 0) * maxSp; }

    if (P.stun > 0) {
      P.stun -= dt * (inp.dash ? 3 : 1);
      P.vx *= Math.exp(-2.5 * dt);
      P.vy *= Math.exp(-2.5 * dt);
    } else {
      if (inp.ability && P.abCd <= 0) {
        P.abMax = P.hero.stats.cd * Math.pow(0.75, P.r('study'));
        P.abCd = P.abMax;
        const ab = P.hero.ability.id;
        if (ab === 'wind') { P.stam = P.stamMax; P.windT = 4; }
        else if (ab === 'balloon') P.balloonT = 3;
        else if (ab === 'ink') P.hiddenT = 5;
        else if (ab === 'lure') P.lureT = 6;
        else if (ab === 'charge') { P.chargeT = 0.85; P.ddx = P.dir; P.ddy = 0; const d = Math.hypot(tx, ty); if (d > 20) { P.ddx = tx / d; P.ddy = ty / d; } }
        P.abSeq++;
        out.ab = true;
      }
      if (inp.dash && P.stam >= 1 && P.dashT <= 0 && P.chargeT <= 0 && !P.carry) {
        P.stam -= 1;
        P.dashT = 0.2;
        const d = Math.hypot(tx, ty);
        if (d > 20) { P.ddx = tx / d; P.ddy = ty / d; } else { P.ddx = P.dir; P.ddy = 0; }
        out.dash = true;
      }
      if (P.chargeT > 0) {
        P.chargeT -= dt;
        const d = Math.hypot(tx, ty);
        if (d > 20) {
          const a0 = Math.atan2(P.ddy, P.ddx), a = a0 + U.clamp(U.angDiff(a0, Math.atan2(ty, tx)), -2.4 * dt, 2.4 * dt);
          P.ddx = Math.cos(a);
          P.ddy = Math.sin(a);
        }
        P.vx = P.ddx * 860;
        P.vy = P.ddy * 860;
      } else if (P.dashT > 0) {
        P.dashT -= dt;
        const s = U.lerp(maxSp * 1.1, 840, U.clamp(P.dashT / 0.2, 0, 1));
        P.vx = P.ddx * s;
        P.vy = P.ddy * s;
      } else {
        P.vx = U.damp(P.vx, tx, 9, dt);
        P.vy = U.damp(P.vy, ty, 9, dt);
      }
    }
    const ox = P.x, oy = P.y;
    P.x += P.vx * dt;
    P.y += P.vy * dt;
    DG.collide(S.map, P, P.rad + 13);
    // gates and loose boulders
    for (const o of S.objs) {
      if (o.k === 'door') {
        if (doorPass(P, o)) continue;
        const r = P.rad + 8;
        if (o.hz) {
          if (Math.abs(P.y - o.y) < 90 && (ox - o.x) * (P.x - o.x) <= 0 || Math.abs(P.y - o.y) < 90 && Math.abs(P.x - o.x) < r) {
            const side = ox === o.x ? (P.vx > 0 ? -1 : 1) : Math.sign(ox - o.x);
            P.x = o.x + side * r;
            P.vx = side * Math.abs(P.vx) * 0.3;
            out.bump = o.kind;
          }
        } else if (Math.abs(P.x - o.x) < 90 && ((oy - o.y) * (P.y - o.y) <= 0 || Math.abs(P.y - o.y) < r)) {
          const side = oy === o.y ? (P.vy > 0 ? -1 : 1) : Math.sign(oy - o.y);
          P.y = o.y + side * r;
          P.vy = side * Math.abs(P.vy) * 0.3;
          out.bump = o.kind;
        }
      } else if (o.k === 'boulder') {
        const dx = P.x - o.x, dy = P.y - o.y, d = Math.hypot(dx, dy) || 1, min = o.r + P.rad;
        if (d < min) {
          // the fish is held back; the host pushes the boulder the other way
          P.x = o.x + (dx / d) * min;
          P.y = o.y + (dy / d) * min;
        }
      }
    }
    if (Math.abs(P.vx) > 14) P.dir = P.vx > 0 ? 1 : -1;
    P.flip = U.damp(P.flip, P.dir, 14, dt);
    P.pitch = U.damp(P.pitch, P.stun > 0 ? 0.5 : U.clamp(Math.atan2(P.vy, Math.abs(P.vx) + 40), -0.6, 0.6), 9, dt);
    return out;
  };

  /* ---------------------------------------------------------------- floor setup (host) */
  DS.create = function (run, players) {
    const map = DG.generate(run.seed, run.floor, players.length);
    const n = run.floor - 1;
    const S = {
      run, map, biome: map.biome, floor: run.floor, t: 0, players, fish: [], objs: map.objs, byId: new Map(),
      keys: 0, keysNeed: map.keysNeed, events: [], nextId: 1000, over: false, cleared: false, clearT: 0, bossDown: false, boss: null,
      need: DS.NEED.map((v) => Math.round(v * (1 + Math.min(0.9, 0.05 * n)))),
      diff: { speed: 0.88 + Math.min(0.5, 0.03 * n), sight: 1 + Math.min(0.5, 0.03 * n), alert: Math.max(0.3, 0.62 - 0.02 * n), score: 1 + 0.25 * n },
      host: true, foodK: 0.6 + 0.4 * players.length, trial: null, hitstop: 0,
    };
    for (const o of S.objs) { S.byId.set(o.id, o); if (o.k === 'cpearl') { o.hx = o.x; o.hy = o.y; } }
    // stock the shop
    const R = U.makeRng(map.shopSeed);
    const stock = R.shuffle(DS.RELICS.slice());
    for (const o of S.objs) if (o.k === 'shopitem') o.relic = stock[o.slot].id;
    // players enter small again
    players.forEach((P, i) => {
      const a = (i / Math.max(1, players.length)) * TAU;
      P.x = map.start.x + Math.cos(a) * 50 * (players.length > 1 ? 1 : 0);
      P.y = map.start.y + Math.sin(a) * 50 * (players.length > 1 ? 1 : 0);
      P.vx = P.vy = 0;
      P.rank = 1;
      P.growth = 0;
      P.carry = 0;
      P.inv = 3;
      P.stun = 0;
      P.busy = false;
      P.choice = null;
      P.stam = P.stamMax;
      if (P.ko) { P.ko = false; P.hp = 1; }
      P.tp = (P.tp || 0) + 1;
    });
    for (const r of map.rooms) {
      r.resp = 0;
      for (const g of r.pop) { g.alive = 0; g.wait = 0; for (let i = 0; i < g.n; i++) spawn(S, r, g, true); }
    }
    return S;
  };

  function spawn(S, room, g, initial) {
    const R = U.rng;
    const sp = D.SPECIES[g.sp];
    let pt = null;
    for (let i = 0; i < 12; i++) {
      const c = R.pick(room.inner);
      let ok = true;
      for (const P of S.players) if (U.dist2(c[0], c[1], P.x, P.y) < (sp.rank > 1 ? 420 * 420 : 220 * 220)) ok = false;
      if (ok || i === 11) { pt = c; if (ok) break; }
    }
    const big = g.boss ? 1.5 : g.elite ? 0.8 : g.brute ? 1.1 : 1;
    const sc = R.range(0.94, 1.07) * big;
    const baseL = RL[sp.rank] * sp.sz;
    const L = baseL * sc;
    const a = sp.art;
    const thick = a.custom ? 0.19 : U.clamp(a.h * 0.5 * Math.max(a.tb, a.bb), 0.07, 0.36);
    const rad = Math.max(7, L * thick * 0.95);
    const sm = S.diff.speed, rank = sp.rank;
    const f = {
      id: S.nextId++, sp, rank, g, room: room.i, x: pt[0], y: pt[1], vx: 0, vy: 0, dir: R.sign(), flip: 1, pitch: 0, phase: R() * 6,
      L, baseL, sc, rad, half: sp.eel ? L * 0.36 : L * Math.max(0, 0.36 - thick), mouthOff: L * (0.5 - (a.bill || 0) - 0.09), mouthR: U.clamp(L * 0.15, 8, rad * 1.25 + 6),
      st: 'cruise', stT: 0, wx: pt[0], wy: pt[1], wT: 0, tg: 0, mouthT: 0, stun: 0, fleeT: 0, lungeCd: 0, eatCd: 0, alive: true, born: initial ? 1 : 0, wig: R() * 10,
      rune: g.rune || 0, brute: !!g.brute, elite: !!g.elite, boss: !!g.boss, greedy: !!g.greedy, hp: g.boss ? 3 : 0, vuln: false, plateT: 0,
      cruise: CRUISE[rank] * R.range(0.85, 1.15), flee: FLEE[rank] * Math.min(sm, 1.2),
      chase: Math.min(318, CHASE[rank] * sm) * (g.elite ? 1.04 : 1) * (g.brute ? 0.92 : 1), sight: SIGHT[rank] * S.diff.sight * (g.elite || g.boss || g.brute ? 1.6 : 1),
    };
    f.flip = f.dir;
    f.lunge = Math.min(g.boss ? 640 : 540, f.chase * 1.7);
    f.lungeR = 120 + f.L * 0.5;
    S.fish.push(f);
    g.alive++;
    if (g.boss) S.boss = f;
    if (!initial) ev(S, { k: 'pop', x: f.x, y: f.y });
    return f;
  }

  function ev(S, e) {
    S.events.push(e);
  }
  DS.ev = ev;
  function addObj(S, o) {
    o.id = S.nextId++;
    o.a = o.a || 0;
    o.b = o.b || 0;
    o.c = o.c || 0;
    o.dyn = true;
    S.objs.push(o);
    S.byId.set(o.id, o);
    ev(S, { k: 'obj', o: { id: o.id, k: o.k, x: o.x, y: o.y, room: o.room, a: o.a, loot: o.loot } });
    return o;
  }

  /* ---------------------------------------------------------------- relations */
  function isFood(S, f, P) {
    if (f.boss) return f.vuln && DS.apexReady(S, P);
    if (f.elite) return false;
    return P.chargeT > 0 ? f.rank <= P.rank + 1 : f.rank <= P.rank;
  }
  DS.isFood = isFood;
  DS.isThreat = (S, f, P) => !isFood(S, f, P) && (f.rank > P.rank || f.boss || f.elite);
  function capDist(f, px, py) {
    const dx = U.clamp(px - f.x, -f.half, f.half);
    return Math.hypot(px - (f.x + dx), py - f.y);
  }

  function stunAround(S, x, y, r, dur) {
    for (const f of S.fish) if (f.alive && U.dist2(f.x, f.y, x, y) < (r + f.L * 0.4) * (r + f.L * 0.4)) {
      f.stun = Math.max(f.stun, dur * (f.boss || f.elite ? 0.5 : 1));
      if (f.st !== 'cruise') { f.st = 'tired'; f.stT = 1; }
    }
    ev(S, { k: 'shock', x, y, r });
  }

  /* host: a player's special move takes effect on the world */
  DS.ability = function (S, P) {
    const ab = P.hero.ability.id;
    ev(S, { k: 'ab', id: P.id, ab, x: P.x, y: P.y });
    if (ab === 'shock') stunAround(S, P.x, P.y, 330, 3);
    else if (ab === 'ink') {
      P.hiddenT = 5;
      for (const f of S.fish) if (f.tg === P.id && f.st !== 'cruise') { f.st = 'tired'; f.stT = 2; }
    } else if (ab === 'balloon') P.balloonT = 3;
    else if (ab === 'lure') P.lureT = 6;
    else if (ab === 'charge') { P.chargeT = 0.85; P.inv = Math.max(P.inv, 1); }
    else if (ab === 'wind') P.windT = 4;
  };

  /* ---------------------------------------------------------------- eating and getting bitten */
  function score(S, P, base, x, y, big) {
    const m = GS.World.chainMult(P.chain);
    const pts = Math.round((base * m * S.diff.score) / 5) * 5;
    S.run.score += pts;
    ev(S, { k: 'pts', x, y, n: pts, m, big: big ? 1 : 0 });
  }
  function grow(S, P, g) {
    if (P.rank >= 4 && P.growth >= S.need[3]) return;
    P.growth += g;
    while (P.rank < 4 && P.growth >= S.need[P.rank]) {
      P.growth -= S.need[P.rank];
      P.rank++;
      P.inv = Math.max(P.inv, 0.8);
      ev(S, { k: 'grow', id: P.id, rank: P.rank });
    }
    if (P.rank >= 4 && P.growth >= S.need[3]) {
      P.growth = S.need[3];
      if (S.boss && S.boss.alive) ev(S, { k: 'apex', id: P.id });
    }
  }
  function eat(S, P, f) {
    const R = U.rng;
    f.alive = false;
    f.g.alive--;
    P.mouthT = 0.24;
    P.eats++;
    P.chain++;
    P.chainDur = 2.2 * (1 + 0.35 * P.r('glutton'));
    P.chainT = P.chainDur;
    if (P.chain > S.run.maxChain) S.run.maxChain = P.chain;
    S.run.eaten++;
    score(S, P, D.RANK_SCORE[f.rank], f.x, f.y, f.rank >= 4);
    let g = D.RANK_GROW[f.rank] || 8;
    if (f.rank === 1 && P.r('filter')) g *= 1 + P.r('filter');
    if (P.r('second') && R() < 0.2 * P.r('second')) g *= 2;
    grow(S, P, g);
    ev(S, { k: 'eat', id: f.id, x: f.x, y: f.y, c: f.sp.art.c1, rank: f.rank, by: P.id, ch: P.chain });
    if (P.r('thunder') && P.eats % (P.r('thunder') >= 2 ? 10 : 15) === 0) stunAround(S, P.x, P.y, 280, 2.5);
    if (P.r('leech') && P.eats % (P.r('leech') >= 2 ? 20 : 30) === 0 && P.hp < P.maxHp) { P.hp++; ev(S, { k: 'heal', id: P.id }); }
    if (f.rank >= 3 && R() < 0.07) addObj(S, { k: 'heart', x: f.x, y: f.y, room: f.room });
    else if (f.rank >= 2 && R() < 0.1) addObj(S, { k: 'lpearl', x: f.x, y: f.y, room: f.room });
    const room = S.map.rooms[f.room];
    // rune feast: eat the marked fish in the idol's order
    if (f.rune && !room.solved) {
      const idol = S.objs.find((o) => o.k === 'idol' && o.room === room.i);
      if (idol) {
        if (idol.seq[idol.a] === f.rune) {
          idol.a++;
          ev(S, { k: 'rune', ok: 1, n: idol.a, x: idol.x, y: idol.y });
          if (idol.a >= idol.seq.length) solve(S, room);
        } else {
          idol.a = 0;
          idol.b++;
          ev(S, { k: 'rune', ok: 0, x: idol.x, y: idol.y });
          if (idol.b <= 2) spawn(S, room, { sp: S.biome.chain[2], n: 1, alive: 0, re: false }, false);
        }
      }
    }
    if (S.trial && S.trial.room === room.i) S.trial.bell.b++;
    if (f.brute) f.g.wait = 7;
  }

  function solve(S, room) {
    if (room.solved) return;
    room.solved = true;
    const key = S.objs.find((o) => o.k === 'key' && o.room === room.i && o.a === 0);
    if (key) key.a = 1;
    S.run.score += Math.round(300 * S.diff.score);
    ev(S, { k: 'solve', room: room.i, x: key ? key.x : room.cx, y: key ? key.y : room.cy });
  }
  DS.solve = solve;

  function dropCarry(S, P) {
    if (!P.carry) return;
    const o = S.byId.get(P.carry);
    P.carry = 0;
    if (o) { o.a = 0; o.b = 2; o.c = 10; }
  }
  function hurt(S, P, kx, ky, cause) {
    if (P.ko || P.inv > 0 || P.busy) return false;
    if (P.shield) {
      P.shield = false;
      P.inv = 1.4;
      ev(S, { k: 'shield', id: P.id });
      return false;
    }
    P.hp--;
    P.inv = 1.9;
    P.chain = 0;
    P.growth = Math.floor(P.growth * 0.7);
    dropCarry(S, P);
    S.run.hits++;
    ev(S, { k: 'hit', id: P.id, kx, ky, cause });
    if (P.r('spines')) stunAround(S, P.x, P.y, 300, 3);
    if (P.hp <= 0) {
      P.hp = 0;
      P.ko = true;
      P.reviveT = 0;
      ev(S, { k: 'ko', id: P.id });
      if (S.players.every((q) => q.ko)) { S.over = true; ev(S, { k: 'over' }); }
    }
    return true;
  }
  DS.hurt = hurt;

  /* ---------------------------------------------------------------- fish AI (room-bound) */
  function wander(S, f, dt, mult) {
    const room = S.map.rooms[f.room];
    f.wT -= dt;
    if (f.wT <= 0 || U.dist2(f.x, f.y, f.wx, f.wy) < 50 * 50) {
      const c = U.rng.pick(room.inner);
      f.wx = c[0];
      f.wy = c[1];
      f.wT = U.rng.range(3, 7);
    }
    const dx = f.wx - f.x, dy = f.wy - f.y, d = Math.hypot(dx, dy) || 1;
    f.dvx = (dx / d) * f.cruise * mult;
    f.dvy = (dy / d) * f.cruise * mult * 0.8 + Math.sin(S.t * 0.9 + f.wig) * 10;
  }
  function fishStep(S, f, dt) {
    const room = S.map.rooms[f.room], R = U.rng;
    f.born += dt;
    for (const k of ['mouthT', 'eatCd', 'lungeCd']) if (f[k] > 0) f[k] -= dt;
    if (f.stun > 0) {
      f.stun -= dt;
      f.vx *= Math.exp(-3 * dt);
      f.vy = U.damp(f.vy, 14, 2, dt);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      DG.collide(S.map, f, f.rad * 0.8);
      f.pitch = U.damp(f.pitch, 0.35, 3, dt);
      return;
    }
    let food = null, fd = 1e9, hunt = null, hd = 1e9, snap = null;
    for (const P of room.pl) {
      const d = Math.hypot(P.x - f.x, P.y - f.y);
      if (isFood(S, f, P)) { if (d < fd) { fd = d; food = P; } continue; }
      if (P.hiddenT > 0 || P.inv > 0) continue;
      const hunter = f.elite || f.brute || f.boss || f.rank === P.rank + 1 || (f.greedy && P.carry);
      const sight = f.sight * (1 - 0.18 * P.r('lateral')) * (f.greedy && P.carry ? 2.5 : 1);
      if (hunter) { if (d < sight && d < hd) { hd = d; hunt = P; } }
      else if (f.rank > P.rank && !snap) {
        const mx = f.x + f.dir * f.mouthOff;
        if (Math.hypot(P.x - mx, P.y - f.y) < f.mouthR + 84 && (P.x - f.x) * f.dir > 0) snap = P;
      }
    }
    f.dvx = 0;
    f.dvy = 0;
    let rate = 8.5 - Math.min(5, f.rank);
    const aware = 92 + f.L * 0.9;
    const hot = f.st === 'alert' || f.st === 'chase' || f.st === 'wind' || f.st === 'lunge';
    if (food && food.lureT > 0 && fd < 460) {
      f.st = 'cruise';
      f.dvx = ((food.x - f.x) / fd) * f.cruise * 2.2;
      f.dvy = ((food.y - f.y) / fd) * f.cruise * 2.2;
    } else if (food && fd < aware + (f.st === 'flee' ? 60 : 0) && food.hiddenT <= 0 && !(f.boss)) {
      f.st = 'flee';
      f.fleeT += dt;
      const k = f.fleeT > 2.3 ? 0.55 : 1, jx = Math.sin(S.t * 7 + f.wig) * 0.35;
      const ux = (f.x - food.x) / fd, uy = (f.y - food.y) / fd;
      f.dvx = (ux - uy * jx) * f.flee * k;
      f.dvy = (uy + ux * jx) * f.flee * k;
      rate = 11 - Math.min(5, f.rank);
    } else if (f.boss && f.vuln && food) {
      // the tide has turned: the boss runs, tiring in bursts
      f.st = 'flee';
      f.fleeT += dt;
      const k = f.fleeT % 4 > 2.8 ? 0.4 : 1;
      f.dvx = ((f.x - food.x) / fd) * 280 * k;
      f.dvy = ((f.y - food.y) / fd) * 280 * k;
    } else {
      if (f.st === 'flee') { f.st = 'cruise'; f.wT = 0; }
      f.fleeT = Math.max(0, f.fleeT - dt * 0.7);
      const tgt = hot ? S.players.find((p) => p.id === f.tg && !p.ko && p.hiddenT <= 0 && room.pl.indexOf(p) >= 0) : null;
      switch (f.st) {
        case 'alert':
          if (!tgt) { f.st = 'cruise'; break; }
          f.dir = tgt.x > f.x ? 1 : -1;
          f.stT -= dt;
          if (f.stT <= 0) { f.st = 'chase'; f.stT = R.range(2.6, 3.8) + (f.elite || f.boss ? 1.5 : 0); }
          break;
        case 'chase': {
          if (!tgt) { f.st = 'tired'; f.stT = 1.2; break; }
          const d = Math.hypot(tgt.x - f.x, tgt.y - f.y) || 1, lead = Math.min(0.35, d / 700);
          const ax = tgt.x + tgt.vx * lead - f.x, ay = tgt.y + tgt.vy * lead - f.y, ad = Math.hypot(ax, ay) || 1;
          f.dvx = (ax / ad) * f.chase;
          f.dvy = (ay / ad) * f.chase;
          f.stT -= dt;
          if (f.stT <= 0) { f.st = 'tired'; f.stT = R.range(1.3, 2); }
          else if (d < (f.boss ? 460 : f.lungeR) && f.lungeCd <= 0) { f.st = 'wind'; f.stT = f.boss ? 0.6 : 0.26; f.snap = false; f.mouthT = 1.1; f.lungeCd = f.boss ? 3 : 1.7; }
          break;
        }
        case 'wind': {
          if (!tgt) { f.st = 'tired'; f.stT = 1; break; }
          f.dir = tgt.x > f.x ? 1 : -1;
          f.dvx = -f.dir * 45;
          rate = 12;
          f.stT -= dt;
          if (f.stT <= 0) {
            const mx = f.x + f.dir * f.mouthOff * 0.5, ax = tgt.x - mx, ay = tgt.y - f.y, ad = Math.hypot(ax, ay) || 1;
            const spd = f.lunge * (f.snap ? 0.8 : 1);
            f.st = 'lunge';
            f.stT = f.boss ? 0.7 : f.snap ? 0.26 : 0.4;
            f.lvx = (ax / ad) * spd;
            f.lvy = (ay / ad) * spd;
            f.mouthT = 0.8;
          }
          break;
        }
        case 'lunge':
          f.dvx = f.lvx;
          f.dvy = f.lvy;
          rate = 14;
          f.stT -= dt;
          if (f.stT <= 0) { f.st = 'tired'; f.stT = R.range(1.2, 1.9); }
          break;
        case 'tired':
          wander(S, f, dt, 0.5);
          f.stT -= dt;
          if (f.stT <= 0) f.st = 'cruise';
          break;
        default:
          f.st = 'cruise';
          wander(S, f, dt, 1);
          if (hunt) {
            f.st = 'alert';
            f.stT = S.diff.alert;
            f.tg = hunt.id;
            ev(S, { k: 'alert', x: f.x, y: f.y });
          } else if (snap && f.lungeCd <= 0) {
            f.st = 'wind';
            f.stT = 0.3;
            f.snap = true;
            f.tg = snap.id;
            f.mouthT = 0.9;
            f.lungeCd = 2;
          }
      }
    }
    // suction from vortex gills
    for (const P of room.pl) {
      const vg = P.r('vortex');
      if (!vg || f.rank > Math.max(1, P.rank - 1) || !isFood(S, f, P)) continue;
      const mx = P.x + P.dir * P.L * 0.34, sx = mx - f.x, sy = P.y - f.y, sd = Math.hypot(sx, sy) || 1;
      if (sd < 80 + vg * 35) { f.x += (sx / sd) * 320 * dt; f.y += (sy / sd) * 320 * dt; }
    }
    // stay inside the cavern
    const ex = (f.x - room.cx) / room.rx, ey = (f.y - room.cy) / room.ry, e2 = ex * ex + ey * ey;
    if (e2 > 0.8) { f.dvx -= ex * 260 * (e2 - 0.8) * 4; f.dvy -= ey * 260 * (e2 - 0.8) * 4; }
    f.vx = U.damp(f.vx, f.dvx, rate, dt);
    f.vy = U.damp(f.vy, f.dvy, rate, dt);
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    DG.collide(S.map, f, Math.min(40, f.rad * 0.8));
    const spd = Math.hypot(f.vx, f.vy);
    f.phase += dt * (3.5 + spd * 0.04) * (26 / Math.max(26, f.L * 0.45) + 0.45);
    if (f.st !== 'alert' && f.st !== 'wind' && Math.abs(f.vx) > 10) f.dir = f.vx > 0 ? 1 : -1;
    f.flip = U.damp(f.flip, f.dir, 11, dt);
    f.pitch = U.damp(f.pitch, U.clamp(Math.atan2(f.vy, Math.abs(f.vx) + 30), -0.55, 0.55), 6, dt);
  }

  /* ---------------------------------------------------------------- objects and puzzles */
  DS.clamOpen = function (o, t) {
    const cyc = (t + o.ph) % o.period;
    if (cyc < 2.2) return 0;
    if (cyc < 2.8) return U.smooth((cyc - 2.2) / 0.6);
    if (cyc < o.period - 0.5) return 1;
    if (cyc < o.period - 0.35) return 1 - (cyc - (o.period - 0.5)) / 0.15;
    return 0;
  };
  DS.clamWarn = (o, t) => { const c = (t + o.ph) % o.period; return c > o.period - 1.5 && c < o.period - 0.5; };
  DS.jellyPos = (o, t) => ({ x: o.x + Math.sin(t * 0.31 + o.ph) * 70, y: o.y + Math.sin(t * 0.5 + o.ph * 2) * 60 });

  function offerRelics(S, P) {
    const pool = DS.RELICS.filter((r) => P.r(r.id) < r.max && !(r.id === 'scale' && P.maxHp >= 6));
    const out = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(U.rng() * pool.length), 1)[0].id);
    if (!out.length) return;
    P.choice = out;
    P.choiceT = 30;
    P.busy = true;
    P.inv = Math.max(P.inv, 1);
    ev(S, { k: 'choice', id: P.id, opts: out });
  }
  DS.pick = function (S, P, relicId) {
    if (!P.choice) return;
    if (P.choice.indexOf(relicId) < 0) relicId = P.choice[0];
    DS.addRelic(P, relicId);
    P.choice = null;
    P.busy = false;
    P.inv = Math.max(P.inv, 1.5);
    ev(S, { k: 'relic', id: P.id, r: relicId });
  };

  function objects(S, dt) {
    const run = S.run;
    const active = S.players.filter((p) => !p.ko && !p.busy);
    for (const P of S.players) {
      if (P.choice) { P.choiceT -= dt; if (P.choiceT <= 0) DS.pick(S, P, P.choice[0]); }
    }
    const plates = {};
    for (let oi = S.objs.length - 1; oi >= 0; oi--) {
      const o = S.objs[oi];
      const room = o.room >= 0 ? S.map.rooms[o.room] : null;
      switch (o.k) {
        case 'boulder': {
          for (const P of active) {
            const dx = o.x - P.x, dy = o.y - P.y, d = Math.hypot(dx, dy) || 1, min = o.r + P.rad + 3;
            if (d < min) {
              if (P.rank >= 2) {
                const push = Math.max(60, Math.hypot(P.vx, P.vy) * 0.8);
                o.vx = (o.vx || 0) + (dx / d) * push * dt * 9;
                o.vy = (o.vy || 0) + (dy / d) * push * dt * 9;
              } else if (P.hintT <= 0) { P.hintT = 4; ev(S, { k: 'say', id: P.id, s: 'Too small to budge it. Eat and grow.' }); }
            }
          }
          o.vx = (o.vx || 0) * Math.exp(-3.2 * dt);
          o.vy = (o.vy || 0) * Math.exp(-3.2 * dt);
          const sp = Math.hypot(o.vx, o.vy);
          if (sp > 150) { o.vx *= 150 / sp; o.vy *= 150 / sp; }
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          DG.collide(S.map, o, o.r);
          // boulders never leave their cavern
          const ex = (o.x - room.cx) / room.rx, ey = (o.y - room.cy) / room.ry, e2 = ex * ex + ey * ey;
          if (e2 > 0.9) { const k = Math.sqrt(0.9 / e2); o.x = room.cx + ex * k * room.rx; o.y = room.cy + ey * k * room.ry; o.vx *= 0.5; o.vy *= 0.5; }
          break;
        }
        case 'plate': {
          let down = false;
          if (o.heavy) {
            for (const f of S.fish) if (f.alive && f.room === o.room && f.rank >= 4 && U.dist2(f.x, f.y, o.x, o.y) < o.r * o.r) down = true;
            for (const P of active) if (DS.effRank(P) >= 4 && U.dist2(P.x, P.y, o.x, o.y) < o.r * o.r) down = true;
            if (!room.solved) {
              o.b = U.clamp(o.b + (down ? dt * 70 : -dt * 25), 0, 100);
              if (o.b >= 100) solve(S, room);
            }
          } else {
            for (const P of active) if (U.dist2(P.x, P.y, o.x, o.y) < (o.r + P.rad * 0.4) * (o.r + P.rad * 0.4)) down = true;
            for (const b of S.objs) if (b.k === 'boulder' && b.room === o.room && U.dist2(b.x, b.y, o.x, o.y) < o.r * o.r) down = true;
            const pl = plates[o.room] || (plates[o.room] = { n: 0, d: 0 });
            pl.n++;
            if (down) pl.d++;
          }
          if (room.solved) down = true;
          if (down !== !!o.a) { o.a = down ? 1 : 0; if (!room.solved) ev(S, { k: 'plate', x: o.x, y: o.y, on: o.a }); }
          break;
        }
        case 'key':
          if (o.a === 1) for (const P of active) if (U.dist2(P.x, P.y, o.x, o.y) < (30 + P.rad) * (30 + P.rad)) {
            o.a = 2;
            S.keys++;
            run.score += Math.round(500 * S.diff.score);
            ev(S, { k: 'key', id: P.id, x: o.x, y: o.y, n: S.keys });
            break;
          }
          break;
        case 'bell': {
          if (o.a === 0) {
            o.c = Math.max(0, o.c - dt * 10);
            if (o.c <= 0) for (const P of active) if (U.dist2(P.x + P.dir * P.L * 0.3, P.y, o.x, o.y) < (34 + P.rad) * (34 + P.rad)) {
              o.a = 1;
              o.b = 0;
              o.t = 30;
              o.tries = (o.tries || 0) + 1;
              S.trial = { room: o.room, bell: o, wave: 0 };
              ev(S, { k: 'trial', on: 1, x: o.x, y: o.y, need: o.need });
              break;
            }
          } else if (o.a === 1) {
            o.t -= dt;
            o.c = Math.max(0, Math.round(o.t * 10));
            const tr = S.trial;
            tr.wave -= dt;
            if (tr.wave <= 0) {
              tr.wave = 2.6;
              const ch = S.biome.chain;
              const g = room.trialG || (room.trialG = [{ sp: ch[0], n: 0, alive: 0, re: false }, { sp: ch[1], n: 0, alive: 0, re: false }, { sp: ch[2], n: 0, alive: 0, re: false }]);
              const cnt = Math.round(5 * S.foodK);
              for (let i = 0; i < cnt; i++) if (g[0].alive < 26) spawn(S, room, g[0], false);
              if (g[1].alive < 4) spawn(S, room, g[1], false);
              if (o.t < 22 && g[2].alive < Math.min(3, o.tries)) spawn(S, room, g[2], false);
            }
            if (o.b >= o.need) {
              o.a = 2;
              S.trial = null;
              solve(S, room);
              ev(S, { k: 'trial', on: 0, ok: 1, x: o.x, y: o.y });
            } else if (o.t <= 0 || !S.players.some((p) => !p.ko && p.room === o.room)) {
              o.a = 0;
              o.c = 50;
              S.trial = null;
              ev(S, { k: 'trial', on: 0, ok: 0, x: o.x, y: o.y });
            }
          }
          break;
        }
        case 'cpearl': {
          if (o.b === 3) break;
          if (o.a) {
            const P = S.players.find((p) => p.id === o.a);
            if (!P || P.ko || P.carry !== o.id) { o.a = 0; o.b = 2; o.c = 10; break; }
            o.x = P.x - P.dir * P.L * 0.1;
            o.y = P.y - P.L * 0.42;
            const sock = S.objs.find((s) => s.k === 'socket' && s.room === o.room);
            if (sock && U.dist2(P.x, P.y, sock.x, sock.y) < 62 * 62) {
              o.b = 3;
              o.a = 0;
              o.x = sock.x;
              o.y = sock.y - 8;
              P.carry = 0;
              room.solved = true;
              S.keys++;
              run.score += Math.round(800 * S.diff.score);
              ev(S, { k: 'key', id: P.id, x: sock.x, y: sock.y, n: S.keys });
            }
          } else {
            if (o.b === 2) { o.c -= dt; if (o.c <= 0) { o.b = 0; o.x = o.hx; o.y = o.hy; ev(S, { k: 'pop', x: o.x, y: o.y }); } }
            for (const P of active) if (!P.carry && P.inv <= 0.5 && U.dist2(P.x, P.y, o.x, o.y) < (26 + P.rad) * (26 + P.rad)) {
              o.a = P.id;
              o.b = 1;
              P.carry = o.id;
              ev(S, { k: 'carry', id: P.id });
              break;
            }
          }
          break;
        }
        case 'chest':
          if (o.b) break;
          o.c = Math.max(0, o.c - dt);
          if (o.c <= 0) for (const P of active) if (U.dist2(P.x + P.dir * P.L * 0.3, P.y, o.x, o.y) < (30 + P.rad) * (30 + P.rad)) {
            o.a++;
            o.c = 0.55;
            ev(S, { k: 'chestHit', x: o.x, y: o.y });
            if (o.a >= 3) {
              o.b = 1;
              ev(S, { k: 'chest', x: o.x, y: o.y });
              if (o.loot === 'key') { S.map.rooms[o.room].solved = true; S.keys++; run.score += Math.round(800 * S.diff.score); ev(S, { k: 'key', id: P.id, x: o.x, y: o.y, n: S.keys }); }
              else for (const q of S.players) if (!q.ko) offerRelics(S, q);
            }
            break;
          }
          break;
        case 'sponge':
          for (const P of active) if (P.spongeT <= 0 && U.dist2(P.x + P.dir * P.L * 0.3, P.y, o.x, o.y) < (26 + P.rad) * (26 + P.rad)) {
            P.spongeT = 1.6;
            if (P.rank > 1) { P.rank--; P.growth = 0; ev(S, { k: 'shrink', id: P.id, x: o.x, y: o.y }); }
          }
          break;
        case 'clam': {
          const open = DS.clamOpen(o, S.t), prev = o.prev || 0;
          o.prev = open;
          if (o.a === 0) { o.regen = (o.regen || 0) - dt; if (o.regen <= 0 && open === 0) o.a = U.rng() < 0.1 ? 2 : 1; }
          for (const P of active) {
            const px = o.x, py = o.y - 7, dd = Math.hypot(P.x - px, P.y - py);
            if (o.a && open > 0.6 && Math.min(dd, Math.hypot(P.x + P.dir * P.L * 0.34 - px, P.y - py)) < 22 + P.rad * 0.7) {
              const n = (o.a === 2 ? 5 : 1) * (P.r('pearly') ? 2 : 1);
              run.pearls += n;
              ev(S, { k: 'pearl', x: px, y: py, n, dark: o.a === 2 ? 1 : 0 });
              o.a = 0;
              o.regen = 14;
            }
            if (prev > 0.3 && open <= 0.3 && dd < 23 + P.rad * 0.3) hurt(S, P, 0, -380, 'clam');
          }
          break;
        }
        case 'jelly': {
          const p = DS.jellyPos(o, S.t);
          for (const P of active) if (P.inv <= 0 && P.stun <= 0 && P.balloonT <= 0 && Math.hypot(P.x - p.x, P.y - (p.y + o.r * 0.5)) < o.r * 1.15 + P.rad * 0.6) {
            P.inv = 0.6;
            ev(S, { k: 'stun', id: P.id, d: 1.2, kx: (P.x - p.x) * 4, ky: (P.y - p.y) * 4, s: 'ZAP!' });
          }
          break;
        }
        case 'heart':
        case 'lpearl': {
          o.t = (o.t || 0) + dt;
          o.y += Math.min(28, o.t * 30) * dt;
          DG.collide(S.map, Object.assign(o, { vx: 0, vy: 0 }), 8);
          let got = null;
          for (const P of active) {
            const d = Math.hypot(P.x - o.x, P.y - o.y) || 1;
            if (P.r('magnet') && d < 300) { o.x += ((P.x - o.x) / d) * 300 * dt; o.y += ((P.y - o.y) / d) * 300 * dt; }
            if (d < 20 + P.rad && o.t > 0.3 && !(o.k === 'heart' && P.hp >= P.maxHp)) { got = P; break; }
          }
          if (got) {
            if (o.k === 'heart') { got.hp++; ev(S, { k: 'heal', id: got.id }); }
            else { run.pearls++; ev(S, { k: 'pearl', x: o.x, y: o.y, n: 1 }); }
          }
          if (got || o.t > 25) { S.objs.splice(oi, 1); S.byId.delete(o.id); ev(S, { k: 'del', id: o.id }); }
          break;
        }
        case 'shopitem':
          if (o.a) break;
          o.c = Math.max(0, o.c - dt);
          for (const P of active) if (o.c <= 0 && U.dist2(P.x + P.dir * P.L * 0.3, P.y, o.x, o.y) < (26 + P.rad) * (26 + P.rad)) {
            o.c = 1.2;
            const def = DS.relic(o.relic);
            if (P.r(o.relic) >= def.max) ev(S, { k: 'say', id: P.id, s: 'You already carry all of that you can.' });
            else if (run.pearls < o.price) ev(S, { k: 'say', id: P.id, s: 'Not enough pearls (' + o.price + ').' });
            else {
              run.pearls -= o.price;
              o.a = 1;
              DS.addRelic(P, o.relic);
              ev(S, { k: 'relic', id: P.id, r: o.relic, x: o.x, y: o.y });
            }
          }
          break;
        case 'fountain':
          for (const P of active) if (!(o.a & (1 << P.slot)) && P.hp < P.maxHp && U.dist2(P.x, P.y, o.x, o.y) < 70 * 70) {
            o.a |= 1 << P.slot;
            P.hp = P.maxHp;
            ev(S, { k: 'heal', id: P.id, full: 1 });
          }
          break;
        case 'portal': {
          const open = S.keys >= S.keysNeed && (!S.map.boss || S.bossDown);
          if (open && !o.a) { o.a = 1; ev(S, { k: 'portal', x: o.x, y: o.y }); }
          if (o.a && !S.cleared) {
            const alive = S.players.filter((p) => !p.ko);
            const inside = alive.filter((p) => U.dist2(p.x, p.y, o.x, o.y) < 110 * 110).length;
            o.b = inside;
            o.c = alive.length;
            o.hold = inside && inside === alive.length ? (o.hold || 0) + dt : 0;
            if (o.hold > 0.8) { S.cleared = true; ev(S, { k: 'clear' }); }
          }
          break;
        }
      }
    }
    for (const k in plates) {
      const room = S.map.rooms[k];
      if (!room.solved && plates[k].d === plates[k].n) solve(S, room);
    }
  }

  /* ---------------------------------------------------------------- host tick */
  DS.update = function (S, dt) {
    const m = S.map;
    S.t += dt;
    for (const r of m.rooms) r.pl = [];
    for (const P of S.players) {
      if (P.remote) {
        // the owner moves it; the host only runs the clocks that matter for interactions
        for (const k of ['inv', 'mouthT', 'balloonT', 'lureT', 'hiddenT', 'windT', 'chargeT', 'hintT', 'spongeT', 'stun']) if (P[k] > 0) P[k] = Math.max(0, P[k] - dt);
        P.phase += dt * (5 + Math.hypot(P.vx, P.vy) * 0.035);
        P.L = PL[P.rank];
        P.rad = P.L * 0.26;
        P.drawL = U.damp(P.drawL, P.L * (P.balloonT > 0 ? 1.45 : 1), 7, dt);
        P.flip = U.damp(P.flip, P.dir, 14, dt);
      }
      if (P.chain > 0 && P.windT <= 0) { P.chainT -= dt; if (P.chainT <= 0) P.chain = 0; }
      P.room = DG.roomAt(m, P.x, P.y);
      if (P.room >= 0) {
        const r = m.rooms[P.room];
        const ex = (P.x - r.cx) / r.rx, ey = (P.y - r.cy) / r.ry;
        const inside = ex * ex + ey * ey < 1.25;
        if (inside && !r.seen) { r.seen = true; ev(S, { k: 'seen', room: r.i }); }
        if (inside && !P.ko && !P.busy) r.pl.push(P);
      }
      // revive a knocked-out teammate by staying close
      if (P.ko) {
        let near = false;
        for (const q of S.players) if (!q.ko && q !== P && U.dist2(q.x, q.y, P.x, P.y) < 85 * 85) near = true;
        P.reviveT = U.clamp(P.reviveT + (near ? dt : -dt * 0.5), 0, 2.4);
        if (P.reviveT >= 2.4) { P.ko = false; P.hp = 1; P.inv = 2.5; P.reviveT = 0; ev(S, { k: 'revive', id: P.id }); }
      }
    }
    const fish = S.fish;
    for (let i = 0; i < fish.length; i++) {
      const f = fish[i];
      if (!f.alive) continue;
      const room = m.rooms[f.room];
      // caverns nobody is near stand still
      let near = room.pl.length > 0;
      if (!near) for (const P of S.players) if (U.dist2(P.x, P.y, room.cx, room.cy) < 1500 * 1500) { near = true; break; }
      if (near) fishStep(S, f, dt);
    }
    // bites, both ways
    for (const P of S.players) {
      if (P.ko || P.busy || P.room < 0) continue;
      const mx = P.x + P.dir * P.L * 0.34 * Math.cos(P.pitch), my = P.y + P.L * 0.34 * Math.sin(P.pitch);
      const bite = DS.biteR(P) * (P.remote ? 1.25 : 1);
      for (let i = 0; i < fish.length; i++) {
        const f = fish[i];
        if (!f.alive || f.born < 0.25 || Math.abs(f.x - P.x) > 420 || Math.abs(f.y - P.y) > 420) continue;
        if (isFood(S, f, P)) {
          if (P.stun > 0) continue;
          const d = capDist(f, mx, my);
          if (d < bite + f.rad) {
            if (f.boss) bossBite(S, P, f);
            else eat(S, P, f);
          } else if (d < bite + f.rad + 46) P.mouthT = Math.max(P.mouthT, 0.08);
        } else if (f.stun <= 0 && f.st !== 'tired' && (f.rank > P.rank || f.boss || f.elite)) {
          if (P.balloonT > 0) {
            if (capDist(f, P.x, P.y) < f.rad + P.rad * 1.5) {
              const dx = f.x - P.x, dy = f.y - P.y, d = Math.hypot(dx, dy) || 1;
              f.vx = (dx / d) * 520;
              f.vy = (dy / d) * 520;
              f.st = 'tired';
              f.stT = 2;
              f.stun = 0.6;
            }
            continue;
          }
          const fx = f.x + f.dir * f.mouthOff, fy = f.y + Math.sin(f.pitch) * f.mouthOff * 0.6;
          if (Math.hypot(fx - P.x, fy - P.y) < f.mouthR + P.rad * 0.72) {
            if (P.inv > 0 || P.chargeT > 0 || (P.dashT > 0 && P.r('slip'))) continue;
            const dx = P.x - f.x, dy = P.y - f.y, d = Math.hypot(dx, dy) || 1;
            f.mouthT = 0.5;
            f.st = 'tired';
            f.stT = 2;
            hurt(S, P, (dx / d) * 520, (dy / d) * 520, 'bite');
          }
        }
      }
    }
    // respawn food so growth is always possible
    for (const r of m.rooms) {
      for (const g of r.pop) {
        if (g.wait > 0) { g.wait -= dt; if (g.wait <= 0 && g.alive < g.n) spawn(S, r, g, false); continue; }
        if (!g.re || g.alive >= g.n) continue;
        g.timer = (g.timer || 0) + dt * S.foodK;
        const every = D.SPECIES[g.sp].rank === 1 ? 2.4 : D.SPECIES[g.sp].rank === 2 ? 5 : 9;
        if (g.timer > every) { g.timer = 0; spawn(S, r, g, false); }
      }
    }
    objects(S, dt);
    let w = 0;
    for (let i = 0; i < fish.length; i++) if (fish[i].alive) fish[w++] = fish[i];
    fish.length = w;
    // the boss can only be bitten by a fish that has filled the whole chain
    if (S.boss && S.boss.alive) S.boss.vuln = S.players.some((p) => !p.ko && DS.apexReady(S, p));
  };

  function bossBite(S, P, f) {
    f.hp--;
    f.stun = 2.2;
    f.st = 'tired';
    f.stT = 3;
    const dx = f.x - P.x, dy = f.y - P.y, d = Math.hypot(dx, dy) || 1;
    f.vx = (dx / d) * 600;
    f.vy = (dy / d) * 600;
    S.run.score += Math.round(2000 * S.diff.score);
    ev(S, { k: 'bossHit', x: f.x, y: f.y, hp: f.hp, by: P.id });
    if (f.hp <= 0) {
      f.alive = false;
      f.g.alive--;
      S.bossDown = true;
      S.run.score += Math.round(5000 * S.diff.score);
      S.run.bosses++;
      ev(S, { k: 'bossDown', x: f.x, y: f.y, c: f.sp.art.c1 });
      const room = S.map.rooms[f.room];
      addObj(S, { k: 'chest', x: room.cx, y: room.cy, room: room.i, loot: 'relic' });
      for (let i = 0; i < 3; i++) addObj(S, { k: 'heart', x: f.x + (i - 1) * 50, y: f.y, room: room.i });
      return;
    }
    // it roars: everyone is knocked back down the chain and it gets meaner
    f.chase = Math.min(330, f.chase * 1.1);
    f.lunge = Math.min(700, f.lunge * 1.1);
    for (const q of S.players) { if (q.rank > 2) q.rank = 2; q.growth = 0; }
  }
})();
