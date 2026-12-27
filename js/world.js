/* Feeding Mania 5 — simulation: the player, fish AI, the food chain, hazards and power-ups */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U, D = GS.Data, FX = GS.FX, BG = GS.BG;
  const S = GS.Audio.sfx;
  const W = (GS.World = {});
  const RL = D.RANK_L, PL = D.PLAYER_L;
  const TAU = U.TAU;

  const CRUISE = [70, 60, 68, 74, 80, 96];
  const FLEE = [200, 165, 205, 232, 255, 292];
  const CHASE = [0, 0, 236, 252, 268, 290];
  const SIGHT = [0, 0, 225, 265, 305, 370];
  const POP = [
    [8, 8, 7, 4, 1],
    [18, 4, 2, 1, 0],
    [12, 9, 3, 2, 1],
    [8, 9, 8, 3, 1],
    [6, 7, 8, 6, 1],
    [6, 7, 7, 5, 1],
  ];
  const CHAIN_STEPS = [0, 4, 9, 15, 22, 30, 40, 52, 66, 82, 100, 120];
  W.chainMult = function (chain) {
    let m = 1;
    for (let i = 1; i < CHAIN_STEPS.length; i++) if (chain >= CHAIN_STEPS[i]) m = i + 1;
    return m;
  };
  W.chainNext = function (chain) {
    for (let i = 1; i < CHAIN_STEPS.length; i++) if (chain < CHAIN_STEPS[i]) return [CHAIN_STEPS[i - 1], CHAIN_STEPS[i]];
    return null;
  };

  const rng = () => U.rng;
  const game = () => GS.Game;

  /* ------------------------------------------------------------------ */
  W.create = function (run, opts) {
    opts = opts || {};
    const R = rng();
    const num = run.zoneNum;
    const biome = D.BIOMES[(num - 1 + (run.biomeOffset || 0)) % D.BIOMES.length];
    const view = game().view;
    const n = num - 1;
    const Z = {
      run, num, biome, loop: Math.floor(n / D.BIOMES.length),
      seed: ((run.seed || 1) + num * 7919) >>> 0,
      W: Math.max(1800, Math.ceil(view.w / 0.8 + 160)),
      H: Math.max(1080, Math.ceil(view.h / 0.8 + 140)),
      t: 0, phase: 'grow', rank: 1, growth: 0,
      fish: [], jellies: [], mines: [], clams: [], hooks: [], bubbles: [], vents: [], icicles: [], inks: [], pearls: [], buddies: [],
      slackT: 0, tideT: 0, goldT: 0, doubleT: 0,
      apexT: 0, apexMax: 0, apexFish: null, apexEaten: false, clearT: 0,
      spawnT: 0, bubbleT: R.range(9, 15), hookT: R.range(6, 12), icicleT: R.range(5, 9), mineT: 0,
      hitstop: 0, alertCd: 0,
      stats: { deaths: 0, stuns: 0, eaten: 0, pearls: 0 },
      attract: !!opts.attract, bot: !!opts.bot,
      player: null,
    };
    Z.top = biome.surface === 'water' ? BG.SURF_Y + 30 : biome.surface === 'ice' ? 82 : 30;
    Z.floor = Z.H - 96;
    Z.diff = {
      speed: 0.86 + Math.min(0.56, 0.035 * n),
      sight: 1 + Math.min(0.6, 0.035 * n),
      alert: Math.max(0.26, 0.62 - 0.02 * n),
      threats: 1 + Math.min(0.7, 0.045 * n),
      grow: 1 + Math.min(1.1, 0.06 * n),
      scoreMul: 1 + 0.25 * n,
    };
    Z.need = [0, 18, 40, 76, 130].map((v) => Math.round(v * Z.diff.grow));
    Z.area = (Z.W * Z.H) / (1800 * 1080);
    BG.build(Z);

    const hz = biome.haz;
    const hazMul = 1 + Math.min(1, Z.loop * 0.35);
    for (let i = 0; i < Math.round((hz.jelly || 0) * hazMul * Z.area); i++) addJelly(Z);
    for (let i = 0; i < Math.round((hz.mines || 0) * hazMul * Z.area); i++) addMine(Z);
    const nClams = (hz.clams || 0) + GS.Save.upLevel('clams');
    for (let i = 0; i < nClams; i++) {
      Z.clams.push({ x: ((i + R.range(0.2, 0.8)) / nClams) * (Z.W - 200) + 100, s: 27, ph: R() * 7, period: R.range(6, 7.5), pearl: R() < 0.07 ? 2 : 1, regen: 0, open: 0, prev: 0 });
    }
    Z.clams.forEach((c) => (c.y = Z.duneY(c.x) + 6));
    const nVents = Math.round((hz.vents || 0) * Math.min(1.6, hazMul) * (Z.W / 2200));
    for (let i = 0; i < nVents; i++) {
      Z.vents.push({ x: ((i + R.range(0.25, 0.75)) / nVents) * (Z.W - 300) + 150, t: R.range(0, 6), period: R.range(7, 10), st: 'idle', hit: false });
    }

    if (!Z.attract) {
      Z.player = makePlayer(Z);
      for (let i = 0; i < run.m('remora'); i++) Z.buddies.push({ x: Z.player.x - 40, y: Z.player.y + 30, vx: 0, vy: 0, dir: 1, flip: 1, phase: i * 2, cd: 1, k: i });
      if (run.m('scales')) Z.player.shield = true;
    } else Z.rank = 0;
    // pre-populate
    for (let i = 0; i < 60; i++) spawnTick(Z, true);
    return Z;
  };

  function makePlayer(Z) {
    const hero = Z.run.hero;
    return {
      x: Z.W / 2, y: Z.H * 0.48, vx: 0, vy: 0, dir: 1, flip: 1, pitch: 0,
      L: PL[1], drawL: PL[1] * 0.6, rad: PL[1] * 0.26, phase: 0,
      stamMax: hero.stats.dash, stam: hero.stats.dash, dashT: 0, ddx: 1, ddy: 0,
      mouthT: 0, inv: 2.4, stun: 0, shield: false, shieldRegen: 0, dead: 0,
      hook: null, struggle: 0, abCd: 2, abMax: 1, balloonT: 0, chargeT: 0, lureT: 0, hiddenT: 0, windT: 0, inInk: false,
      chain: 0, chainT: 0, chainDur: 2.2, rip: 0, ripT: 0, ripDur: 7, ripCount: 0, eats: 0, lastEat: -9, growPulse: 0,
      bestChain: 0,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Spawning                                                            */
  function makeFish(Z, spId, x, y, dir) {
    const R = rng();
    const sp = D.SPECIES[spId];
    const rank = sp.rank;
    const sizeRank = rank || (spId === 'remora' ? 1 : 3);
    const sc = R.range(0.94, 1.07);
    const baseL = RL[sizeRank] * sp.sz * (spId === 'spikepuff' ? 0.8 : 1);
    const L = baseL * sc;
    const a = sp.art;
    const thick = a.custom ? 0.19 : U.clamp(a.h * 0.5 * Math.max(a.tb, a.bb), 0.07, 0.36);
    const rad = Math.max(7, L * thick * 0.95);
    let sm = Z.diff.speed;
    const f = {
      sp, rank, x, y, vx: dir * 40, vy: 0, dir, flip: dir, pitch: 0,
      L, baseL, sc, rad,
      half: sp.eel ? L * 0.36 : L * Math.max(0, 0.36 - thick),
      mouthOff: L * (0.5 - (a.bill || 0) - 0.09),
      mouthR: U.clamp(L * 0.15, 8, rad * 1.25 + 6),
      phase: R() * 6, st: 'cruise', stT: 0, homeY: y, turnT: R.range(2, 7), life: R.range(26, 55),
      cruise: CRUISE[rank] * R.range(0.85, 1.15) * (sp.fast ? 1.35 : 1) * (sp.slow ? 0.75 : 1),
      flee: FLEE[rank] * (sp.fast ? 1.15 : 1) * Math.min(sm, 1.25),
      chase: Math.min(322, CHASE[rank] * sm * (sp.fast ? 1.1 : 1) * (sp.slow ? 0.8 : 1)),
      sight: SIGHT[rank] * Z.diff.sight * (1 - 0.18 * Z.run.m('lateral')),
      mouthT: 0, stun: 0, fleeT: 0, alive: true, born: 0, wig: R() * 10, leader: null, ox: 0, oy: 0,
      lvx: 0, lvy: 0, hooked: null, puffT: 0, puffCd: 0, inkCd: 0, eatCd: 0, lungeCd: 0,
    };
    f.lunge = Math.min(560, f.chase * (sp.slow ? 2.2 : 1.7));
    f.lungeR = 120 + f.L * 0.5;
    Z.fish.push(f);
    return f;
  }
  W.makeFish = makeFish;

  function edgeSpot(Z, L) {
    const R = rng();
    const dir = R.sign();
    return { x: dir > 0 ? -L : Z.W + L, y: R.range(Z.top + 60, Z.floor - 60), dir };
  }
  function freeSpot(Z, minD) {
    const R = rng();
    const P = Z.player;
    for (let i = 0; i < 12; i++) {
      const x = R.range(60, Z.W - 60), y = R.range(Z.top + 50, Z.floor - 50);
      if (!P || U.dist2(x, y, P.x, P.y) > minD * minD) return { x, y, dir: R.sign() };
    }
    return edgeSpot(Z, 100);
  }
  function spawnSpecies(Z, spId, initial) {
    const R = rng();
    const sp = D.SPECIES[spId];
    const s = initial ? freeSpot(Z, sp.rank > 1 ? 520 : 240) : edgeSpot(Z, RL[sp.rank || 3] * sp.sz);
    const lead = makeFish(Z, spId, s.x, s.y, s.dir);
    if (initial) lead.born = 1;
    let n = 1;
    if (sp.school) {
      const cnt = R.int(3, 6);
      for (let i = 0; i < cnt; i++) {
        const f = makeFish(Z, spId, s.x - s.dir * R.range(10, 90), s.y + R.range(-50, 50), s.dir);
        f.leader = lead;
        f.ox = -R.range(14, 100);
        f.oy = R.range(-55, 55);
        if (initial) f.born = 1;
        n++;
      }
    }
    return n;
  }
  function spawnTick(Z, initial) {
    const counts = [0, 0, 0, 0, 0, 0];
    let squid = 0, puff = 0;
    for (const f of Z.fish) {
      if (!f.alive) continue;
      if (f.sp.hazard) {
        if (f.sp.id === 'inksquid') squid++;
        else if (f.sp.id === 'spikepuff') puff++;
      } else counts[f.rank]++;
    }
    const pr = Z.rank;
    const tgt = POP[pr];
    let best = 0, bestDef = 0;
    for (let r = 1; r <= 5; r++) {
      let want = tgt[r - 1] * Z.area;
      if (r > pr && pr > 0) want *= Z.diff.threats;
      if (r === 5) {
        want = pr >= 2 || Z.attract ? 1 + (Z.loop >= 2 && pr < 5 ? 1 : 0) : Z.num > 3 && Z.t > 30 ? 1 : 0;
        if (Z.phase === 'apex') want = Z.apexFish && Z.apexFish.alive ? counts[5] : 1;
      }
      want = Math.round(want);
      const def = (want - counts[r]) / Math.max(1, want);
      if (want > counts[r] && def > bestDef) {
        bestDef = def;
        best = r;
      }
    }
    if (best) {
      spawnSpecies(Z, Z.biome.chain[best - 1], initial);
      return;
    }
    const hz = Z.biome.haz;
    if (squid < (hz.squid || 0)) spawnSpecies(Z, 'inksquid', initial);
    else if (puff < (hz.puffer || 0)) spawnSpecies(Z, 'spikepuff', initial);
  }

  function addJelly(Z) {
    const R = rng();
    const cols = Z.biome.dark > 0.3 ? ['#7ff6ff', '#c8a0ff', '#74ffd6'] : ['#ff8ad0', '#ffb3e6', '#c6a0ff'];
    Z.jellies.push({ x: R.range(100, Z.W - 100), baseY: R.range(Z.top + 160, Z.floor - 200), y: 0, r: R.range(20, 30), ph: R() * 9, drift: R.range(-12, 12), col: R.pick(cols), cd: 0, alive: true });
  }
  function addMine(Z) {
    const R = rng();
    const P = Z.player;
    let x = 0, y = 0;
    for (let i = 0; i < 10; i++) {
      x = R.range(140, Z.W - 140);
      y = R.range(Z.H * 0.36, Z.floor - 140);
      if (!P || U.dist2(x, y, P.x, P.y) > 300 * 300) break;
    }
    Z.mines.push({ x, y, r: 21, fuse: 0, alive: true, born: 0 });
  }

  /* ------------------------------------------------------------------ */
  /* Relations                                                           */
  function edible(Z, f) {
    const P = Z.player;
    if (!P) return false;
    if (f.sp.hazard) {
      if (f.sp.id === 'inksquid') return Z.rank >= 3;
      if (f.sp.id === 'spikepuff') return Z.rank >= 2 && f.puffT <= 0;
      return false;
    }
    if (Z.phase === 'apex' || Z.phase === 'cleared') return true;
    if (P.chargeT > 0) return f.rank <= Z.rank + 1 && f.rank < 5;
    return f.rank <= Z.rank;
  }
  function threat(Z, f) {
    return !!Z.player && !f.sp.hazard && Z.phase === 'grow' && f.rank > Z.rank;
  }
  const HOT = { alert: 1, chase: 1, wind: 1, lunge: 1 };
  W.hot = (f) => HOT[f.st] === 1;
  W.edible = edible;
  W.threat = threat;

  function capDist(f, px, py) {
    // distance from a point to the fish body (a horizontal capsule)
    const dx = U.clamp(px - f.x, -f.half, f.half);
    return Math.hypot(px - (f.x + dx), py - f.y);
  }

  /* ------------------------------------------------------------------ */
  /* Player                                                              */
  function playerMaxSpeed(Z, P) {
    const run = Z.run;
    return 335 * run.hero.stats.speed * (1 + 0.07 * run.m('fins')) * (P.ripT > 0 ? 1.18 : 1) * (P.balloonT > 0 ? 0.62 : 1);
  }
  W.playerMaxSpeed = playerMaxSpeed;

  function updatePlayer(Z, P, dt) {
    const run = Z.run, In = GS.Input;
    const sp = Math.hypot(P.vx, P.vy);
    P.phase += dt * (5 + sp * 0.035);
    P.drawL = U.damp(P.drawL, P.L * (P.balloonT > 0 ? 1.45 : 1), 7, dt);
    P.rad = P.L * 0.26;
    if (P.growPulse > 0) P.growPulse -= dt;
    if (P.dead > 0) {
      P.dead -= dt;
      if (P.dead <= 0 && Z.phase !== 'dead') respawn(Z, P);
      In.consumeDash();
      In.consumeAbility();
      return;
    }
    for (const k of ['inv', 'mouthT', 'balloonT', 'lureT', 'hiddenT', 'windT', 'abCd']) if (P[k] > 0) P[k] = Math.max(0, P[k] - dt);
    if (P.stam < P.stamMax) P.stam = Math.min(P.stamMax, P.stam + (dt / 1.5) * (1 + 0.3 * run.m('jet')));
    if (!P.shield && run.m('scales') >= 2) {
      P.shieldRegen += dt;
      if (P.shieldRegen >= 40) {
        P.shieldRegen = 0;
        P.shield = true;
        S.power();
      }
    }
    if (P.chain > 0 && P.windT <= 0 && P.ripT <= 0 && Z.phase !== 'cleared') {
      P.chainT -= dt;
      if (P.chainT <= 0) P.chain = 0;
    }
    if (P.ripT > 0) {
      P.ripT -= dt;
      if (P.ripT <= 0) {
        P.rip = 0;
        S.ripEnd();
      }
    } else if (Z.t - P.lastEat > 1.8) P.rip = Math.max(0, P.rip - dt * 0.04);

    // --- hooked: dragged up the line until you break it
    if (P.hook) {
      const h = P.hook;
      P.struggle = Math.max(0, P.struggle - dt * 0.22);
      while (In.consumeDash()) {
        P.struggle += 0.3;
        FX.bubbles(P.x, P.y, 5, 90, 3);
        FX.shake(4);
        S.reel();
      }
      In.consumeAbility();
      P.x = h.x + Math.sin(Z.t * 22) * 5 * (0.3 + P.struggle);
      P.y = h.y + 12 + P.L * 0.3;
      P.vx = P.vy = 0;
      P.pitch = -1.1;
      if (P.struggle >= 1) {
        P.hook = null;
        h.catch = null;
        h.bait = false;
        h.st = 'up';
        P.inv = 1.2;
        P.pitch = 0;
        const pts = Math.round(500 * Z.diff.scoreMul);
        run.score += pts;
        FX.text(P.x, P.y - 40, 'LINE SNAPPED! +' + U.fmt(pts), { color: '#ffe45e', size: 30, life: 1.4 });
        FX.sparks(P.x, P.y - 20, 14, '#ffffff', 260);
        S.snap();
        game().feat('hook');
      }
      return;
    }

    // --- stunned: mash dash to wriggle out sooner
    if (P.stun > 0) {
      P.stun -= dt;
      while (In.consumeDash()) P.stun -= 0.16;
      In.consumeAbility();
      P.vx *= Math.exp(-2.5 * dt);
      P.vy = U.damp(P.vy, 30, 2, dt);
      P.x += P.vx * dt;
      P.y += P.vy * dt;
      P.pitch = U.damp(P.pitch, 0.5, 4, dt);
      clampPlayer(Z, P);
      return;
    }

    // --- steering
    const maxSp = playerMaxSpeed(Z, P);
    let tx = 0, ty = 0;
    if (Z.bot) {
      const b = W.botThink(Z);
      tx = b.x * maxSp;
      ty = b.y * maxSp;
      if (b.dash) In.pressDash();
      if (b.ability) In.pressAbility();
    } else if (In.mode === 'mouse') {
      if (In.hasPointer) {
        const wp = game().screenToWorld(In.px, In.py);
        const dx = wp.x - P.x, dy = wp.y - P.y, d = Math.hypot(dx, dy);
        const want = Math.min(maxSp, d * 5.5);
        if (d > 5) {
          tx = (dx / d) * want;
          ty = (dy / d) * want;
        }
      }
    } else {
      tx = In.vx * maxSp;
      ty = In.vy * maxSp;
    }

    if (In.consumeAbility() && P.abCd <= 0) useAbility(Z, P);

    if (In.consumeDash() && P.stam >= 1 && P.dashT <= 0 && P.chargeT <= 0) {
      P.stam -= 1;
      P.dashT = 0.2;
      const d = Math.hypot(tx, ty);
      if (d > 20) {
        P.ddx = tx / d;
        P.ddy = ty / d;
      } else {
        P.ddx = P.dir;
        P.ddy = 0;
      }
      S.dash();
      FX.bubbles(P.x - P.ddx * P.L * 0.3, P.y, 7, 70, 3.5);
    }
    if (P.chargeT > 0) {
      P.chargeT -= dt;
      const d = Math.hypot(tx, ty);
      if (d > 20) {
        // gentle steering while charging
        const a0 = Math.atan2(P.ddy, P.ddx), a1 = Math.atan2(ty, tx);
        const a = a0 + U.clamp(U.angDiff(a0, a1), -2.4 * dt, 2.4 * dt);
        P.ddx = Math.cos(a);
        P.ddy = Math.sin(a);
      }
      P.vx = P.ddx * 880;
      P.vy = P.ddy * 880;
      P.mouthT = 0.2;
      if (Math.random() < 0.7) FX.bubbles(P.x - P.ddx * P.L * 0.4, P.y - P.ddy * P.L * 0.4, 1, 30, 4);
    } else if (P.dashT > 0) {
      P.dashT -= dt;
      const s = U.lerp(maxSp * 1.1, 860, U.clamp(P.dashT / 0.2, 0, 1));
      P.vx = P.ddx * s;
      P.vy = P.ddy * s;
    } else {
      P.vx = U.damp(P.vx, tx, 9, dt);
      P.vy = U.damp(P.vy, ty, 9, dt);
    }
    P.x += P.vx * dt;
    P.y += P.vy * dt;
    clampPlayer(Z, P);
    if (Math.abs(P.vx) > 14) P.dir = P.vx > 0 ? 1 : -1;
    P.flip = U.damp(P.flip, P.dir, 14, dt);
    P.pitch = U.damp(P.pitch, U.clamp(Math.atan2(P.vy, Math.abs(P.vx) + 40), -0.6, 0.6), 9, dt);
    if (sp > 250 && Math.random() < dt * 9) FX.add({ type: 'bubble', x: P.x - P.dir * P.L * 0.4, y: P.y, vx: 0, vy: -10, life: 0.6, size: 2 + Math.random() * 2, grav: -60, drag: 1 });
  }
  function clampPlayer(Z, P) {
    const m = P.rad;
    if (P.x < m + 6) { P.x = m + 6; P.vx = Math.max(0, P.vx); }
    if (P.x > Z.W - m - 6) { P.x = Z.W - m - 6; P.vx = Math.min(0, P.vx); }
    if (P.y < Z.top + m * 0.5) { P.y = Z.top + m * 0.5; P.vy = Math.max(0, P.vy); }
    // the player can swim right down to the sand, wherever the dunes put it
    const yMax = Z.duneY(P.x) - 3 - m * 0.4;
    if (P.y > yMax) { P.y = yMax; P.vy = Math.min(0, P.vy); }
  }

  function useAbility(Z, P) {
    const run = Z.run, ab = run.hero.ability;
    P.abMax = run.hero.stats.cd * Math.pow(0.75, run.m('study'));
    P.abCd = P.abMax;
    FX.text(P.x, P.y - P.L * 0.7, ab.name + '!', { color: '#aef8ff', size: 26, life: 1 });
    S.power();
    switch (ab.id) {
      case 'wind':
        P.stam = P.stamMax;
        P.windT = 4;
        FX.ring(P.x, P.y, 20, 120, '#aef8ff', 0.5, 5);
        break;
      case 'balloon':
        P.balloonT = 3;
        FX.ring(P.x, P.y, 20, 150, '#ffe45e', 0.4, 6);
        break;
      case 'shock':
        stunAround(Z, P.x, P.y, 330, 3);
        FX.flash('#fff59a', 0.25, 0.3);
        S.stun();
        break;
      case 'ink':
        Z.inks.push({ x: P.x, y: P.y, r: 30, max: 190, t: 0, life: 5.5 });
        P.hiddenT = 5;
        for (const f of Z.fish) if (HOT[f.st]) { f.st = 'tired'; f.stT = 2; }
        S.ink();
        break;
      case 'lure':
        P.lureT = 6;
        FX.ring(P.x, P.y, 20, 420, '#aef8ff', 0.8, 4);
        break;
      case 'charge':
        P.chargeT = 0.85;
        P.inv = Math.max(P.inv, 1.0);
        S.dash();
        break;
    }
  }
  function stunAround(Z, x, y, r, dur) {
    for (const f of Z.fish) {
      if (!f.alive) continue;
      if (U.dist2(f.x, f.y, x, y) < (r + f.L * 0.4) * (r + f.L * 0.4)) {
        f.stun = Math.max(f.stun, dur * (f.rank === 5 ? 0.6 : 1));
        if (f.st !== 'cruise') { f.st = 'tired'; f.stT = 1; }
      }
    }
    FX.ring(x, y, 20, r, '#fff59a', 0.5, 6);
    FX.ring(x, y, 10, r * 0.7, '#ffffff', 0.4, 3);
  }
  W.stunAround = stunAround;

  function respawn(Z, P) {
    const R = rng();
    // choose the candidate spot furthest from anything that bites
    let bx = Z.W / 2, by = Z.H / 2, best = -1;
    for (let i = 0; i < 10; i++) {
      const x = U.clamp(P.x + R.range(-500, 500), 150, Z.W - 150), y = R.range(Z.top + 120, Z.floor - 140);
      let near = 1e9;
      for (const f of Z.fish) if (f.alive && threat(Z, f)) near = Math.min(near, U.dist2(x, y, f.x, f.y));
      for (const m of Z.mines) near = Math.min(near, U.dist2(x, y, m.x, m.y) * 2);
      if (near > best) { best = near; bx = x; by = y; }
    }
    P.x = bx;
    P.y = by;
    P.vx = P.vy = 0;
    P.inv = 2.8 + (Z.run.m('spines') ? 2 : 0);
    P.stam = P.stamMax;
    P.stun = 0;
    P.drawL = P.L * 0.4;
    for (const f of Z.fish) if (threat(Z, f) && HOT[f.st]) { f.st = 'tired'; f.stT = 2.2; }
    FX.ring(bx, by, 10, 90, '#ffffff', 0.5, 5);
    FX.bubbles(bx, by, 12, 100, 4);
    S.pop();
  }

  function killPlayer(Z, cause) {
    const P = Z.player, run = Z.run;
    if (P.dead > 0) return;
    (Z.deathLog || (Z.deathLog = [])).push({ t: +Z.t.toFixed(1), cause, by: Z.lastBiter ? Z.lastBiter.sp.id + ':' + Z.lastBiter.wasSt : '' });
    P.dead = 1.5;
    P.hook = null;
    P.chain = 0;
    P.ripT = 0;
    P.rip = Math.max(0, P.rip - 0.35);
    P.balloonT = P.chargeT = P.lureT = 0;
    Z.growth = Math.floor(Z.growth * 0.6);
    Z.stats.deaths++;
    run.stats.deaths++;
    S.death();
    FX.bubbles(P.x, P.y, 26, 220, 5);
    FX.chomp(P.x, P.y, run.hero.art.c1, 3);
    FX.shake(16);
    FX.flash('#ff2a2a', 0.35, 0.5);
    Z.hitstop = 0.12;
    const word = cause === 'hook' ? 'CAUGHT!' : cause === 'boom' ? 'BOOM!' : cause === 'clam' ? 'SWALLOWED!' : 'CHOMPED!';
    FX.text(P.x, P.y - 30, word, { color: '#ff6b6b', size: 38, life: 1.3 });
    if (run.m('spines')) {
      for (const f of Z.fish) f.stun = Math.max(f.stun, 4);
      FX.ring(P.x, P.y, 20, 700, '#ef5350', 0.7, 8);
    }
    if (run.mode === 'rush') {
      run.timeLeft = Math.max(0, run.timeLeft - 8);
      FX.text(P.x, P.y - 70, '−8 SECONDS', { color: '#ffb3b3', size: 24, life: 1.3 });
    } else {
      run.lives--;
      if (run.lives <= 0) {
        Z.phase = 'dead';
        P.dead = 99;
      }
    }
  }
  W.killPlayer = killPlayer;

  function stunPlayer(Z, dur, kx, ky, word) {
    const P = Z.player;
    if (P.inv > 0 || P.dead > 0 || P.balloonT > 0 || P.chargeT > 0 || P.stun > 0) return false;
    P.stun = dur;
    P.vx = kx || 0;
    P.vy = ky || 0;
    P.dashT = 0;
    Z.stats.stuns++;
    S.stun();
    FX.shake(7);
    FX.sparks(P.x, P.y, 10, '#fff59a', 220);
    FX.text(P.x, P.y - P.L * 0.7, word || 'STUNNED!', { color: '#fff59a', size: 26, life: 1 });
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Eating                                                              */
  function addScore(Z, base, x, y, mult, big) {
    const run = Z.run;
    const P = Z.player;
    let pts = base * mult * Z.diff.scoreMul;
    if (P.ripT > 0) pts *= 2;
    if (Z.doubleT > 0) pts *= 2;
    pts = Math.round(pts / 5) * 5;
    run.score += pts;
    const col = mult >= 8 ? '#ff7ad9' : mult >= 5 ? '#ff9a3c' : mult >= 3 ? '#ffe45e' : '#ffffff';
    FX.text(x, y - 14, '+' + U.fmt(pts), { color: col, size: (big ? 30 : 17) + Math.min(14, mult * 1.4), life: big ? 1.4 : 0.8 });
    return pts;
  }

  function eat(Z, f, viaBuddy) {
    const P = Z.player, run = Z.run, R = rng();
    f.alive = false;
    const hz = f.sp.hazard;
    const rank = hz ? 2 : f.rank;
    P.mouthT = 0.24;
    P.eats++;
    P.lastEat = Z.t;
    P.chain++;
    if (P.chain > P.bestChain) P.bestChain = P.chain;
    if (P.chain > run.stats.maxChain) run.stats.maxChain = P.chain;
    P.chainDur = 2.2 * (1 + 0.35 * run.m('glutton'));
    P.chainT = P.chainDur;
    const mult = W.chainMult(P.chain);
    let base = hz ? (f.sp.id === 'inksquid' ? 80 : 60) : D.RANK_SCORE[rank];
    if (!hz && f.rank === Math.min(4, Z.rank) && run.m('bounty')) base *= 1 + 0.5 * run.m('bounty');
    const apexKill = f.rank === 5 && !hz;
    if (apexKill) base *= 1 + 0.5 * run.m('instinct');
    addScore(Z, base, f.x, f.y, mult, apexKill);

    // growth
    if (Z.phase === 'grow') {
      let g = hz ? (f.sp.id === 'inksquid' ? 4 : 3) : D.RANK_GROW[rank];
      if (!hz && rank === 1 && run.m('filter')) g *= 1 + run.m('filter');
      if (run.m('second') && R() < 0.2 * run.m('second')) g *= 2;
      Z.growth += g;
      checkGrowth(Z);
    }
    // riptide
    if (P.ripT <= 0) {
      P.rip += 0.02 + 0.008 * rank;
      if (P.rip >= 1 && Z.phase !== 'cleared') startRiptide(Z);
    } else P.ripT = Math.min(P.ripDur, P.ripT + 0.18);

    S.chomp(apexKill ? 5 : rank, P.chain - 1);
    FX.chomp(f.x, f.y, f.sp.art.c1, apexKill ? 6 : rank);
    if (rank >= 3) {
      Z.hitstop = Math.max(Z.hitstop, 0.02 * rank);
      FX.shake(1.5 * rank);
    }
    Z.stats.eaten++;
    run.stats.eaten++;
    const sv = GS.Save.data;
    sv.stats.eaten++;
    if (!hz || f.sp.id !== 'remora') sv.codex[f.sp.id] = (sv.codex[f.sp.id] || 0) + 1;
    game().onEat(f, P.chain);

    for (const cw of D.CHAIN_WORDS) {
      if (P.chain === cw[0]) {
        FX.text(P.x, P.y - P.L - 30, cw[1], { color: '#ffe45e', size: 34 + Math.min(20, cw[0] * 0.2), life: 1.3 });
        S.word(D.CHAIN_WORDS.indexOf(cw));
        FX.stars(P.x, P.y, 8, '#ffe45e');
      }
    }
    if (Z.goldT > 0 && R() < 0.8) dropPearl(Z, f.x, f.y, false);
    const tg = run.m('thunder');
    if (tg && P.eats % (tg >= 2 ? 12 : 20) === 0) {
      stunAround(Z, P.x, P.y, 280, 2.5);
      S.stun();
    }
    if (apexKill) {
      run.stats.apex++;
      sv.stats.apex++;
      game().feat('apex1');
      FX.stars(f.x, f.y, 24, '#ffca28');
      FX.shake(18);
      FX.flash('#ffffff', 0.5, 0.6);
      Z.hitstop = 0.25;
      if (Z.phase === 'apex') finishZone(Z, true);
    }
  }
  W.eat = eat;

  function checkGrowth(Z) {
    const P = Z.player;
    while (Z.rank < 4 && Z.growth >= Z.need[Z.rank]) {
      Z.growth -= Z.need[Z.rank];
      Z.rank++;
      P.L = PL[Z.rank];
      P.growPulse = 0.8;
      P.inv = Math.max(P.inv, 1);
      S.grow();
      FX.ring(P.x, P.y, 20, 170, '#ffffff', 0.6, 7);
      FX.ring(P.x, P.y, 10, 110, '#ffe45e', 0.5, 5);
      FX.stars(P.x, P.y, 10, '#ffe45e');
      FX.text(P.x, P.y - P.L, 'BIGGER!', { color: '#7dffb0', size: 40, life: 1.4 });
      const sp = D.SPECIES[Z.biome.chain[Z.rank - 1]];
      game().banner('On the menu: ' + sp.name, 2.4, sp);
      for (const f of Z.fish) if (f.rank <= Z.rank && HOT[f.st]) f.st = 'cruise';
    }
    if (Z.rank === 4 && Z.growth >= Z.need[4] && Z.phase === 'grow') beginApex(Z);
  }

  function startRiptide(Z) {
    const P = Z.player;
    P.ripDur = 7 * (1 + 0.3 * Z.run.m('storm'));
    P.ripT = P.ripDur;
    P.rip = 1;
    P.ripCount++;
    Z.run.stats.riptides++;
    if (Z.run.stats.riptides >= 5) game().feat('rip5');
    S.riptide();
    FX.flash('#7df9ff', 0.3, 0.5);
    FX.ring(P.x, P.y, 20, 320, '#7df9ff', 0.7, 8);
    FX.text(P.x, P.y - P.L - 40, 'RIPTIDE!', { color: '#7df9ff', size: 48, life: 1.6 });
    FX.shake(8);
  }

  function beginApex(Z) {
    const P = Z.player, run = Z.run;
    Z.phase = 'apex';
    Z.rank = 5;
    Z.growth = 0;
    P.L = PL[5];
    P.growPulse = 1;
    P.inv = Math.max(P.inv, 1.5);
    Z.apexMax = Z.apexT = 20 + 8 * run.m('instinct');
    let ap = null;
    for (const f of Z.fish) if (f.alive && f.rank === 5 && !f.sp.hazard) { if (!ap || U.dist2(f.x, f.y, P.x, P.y) < U.dist2(ap.x, ap.y, P.x, P.y)) ap = f; }
    if (!ap) {
      const id = Z.biome.chain[4];
      const side = P.x < Z.W / 2 ? 1 : -1;
      ap = makeFish(Z, id, U.clamp(P.x + side * 700, 100, Z.W - 100), U.clamp(P.y, Z.top + 100, Z.floor - 100), -side);
    }
    ap.stun = 0;
    ap.life = 999;
    Z.apexFish = ap;
    for (const f of Z.fish) { f.st = 'cruise'; f.stT = 0; }
    for (const h of Z.hooks) if (h.catch !== 'player') h.st = 'up';
    S.apex();
    FX.flash('#ffca28', 0.4, 0.6);
    FX.shake(12);
    FX.ring(P.x, P.y, 30, 500, '#ffca28', 0.9, 10);
    game().banner('THE TIDE TURNS', 3, ap.sp, 'Hunt the ' + ap.sp.name + '!');
  }

  function finishZone(Z, apexEaten) {
    if (Z.phase === 'cleared') return;
    Z.phase = 'cleared';
    Z.apexEaten = apexEaten;
    Z.clearT = 0;
    const P = Z.player;
    P.inv = 99;
    P.ripT = 0;
    if (!apexEaten) FX.text(P.x, P.y - P.L, 'It got away...', { color: '#ffffff', size: 30, life: 1.6 });
    S.zoneClear();
  }
  W.finishZone = finishZone;

  function dropPearl(Z, x, y, dark) {
    Z.pearls.push({ x, y, vx: (Math.random() - 0.5) * 120, vy: -90 - Math.random() * 60, t: 0, dark: !!dark });
  }
  function takePearl(Z, n, x, y, dark, fromClam) {
    const run = Z.run;
    if (fromClam && run.m('pearly')) n *= 2;
    run.pearls += n;
    Z.stats.pearls += n;
    run.score += Math.round(50 * n * Z.diff.scoreMul);
    S.pearl(dark);
    FX.text(x, y - 16, '+' + n + (n > 1 ? ' pearls' : ' pearl'), { color: dark ? '#c9b3ff' : '#ffe9f3', size: 20 + (dark ? 8 : 0), life: 1 });
    FX.sparks(x, y, dark ? 14 : 7, dark ? '#c9b3ff' : '#ffffff', 160);
    if (dark) game().feat('black');
  }

  /* ------------------------------------------------------------------ */
  /* Fish AI                                                             */
  function cruise(Z, f, dt, mult) {
    const R = rng();
    f.turnT -= dt;
    f.life -= dt;
    if (f.turnT <= 0) {
      f.turnT = R.range(3, 8);
      f.homeY = U.clamp(f.homeY + R.range(-200, 200), Z.top + 50, Z.floor - 40);
      if (R() < 0.18 && f.life > 0) f.dir = -f.dir;
    }
    if (f.leader) {
      if (!f.leader.alive || f.leader.st === 'flee') f.leader = null;
      else {
        const l = f.leader;
        const txx = l.x + f.ox * l.dir, tyy = l.y + f.oy;
        f.dvx = U.clamp((txx - f.x) * 1.8, -f.cruise * 2, f.cruise * 2) + l.vx * 0.6;
        f.dvy = U.clamp((tyy - f.y) * 1.8, -f.cruise * 1.5, f.cruise * 1.5) + l.vy * 0.6;
        return;
      }
    }
    if (f.life > 0) {
      if (f.x < 70 && f.dir < 0) f.dir = 1;
      else if (f.x > Z.W - 70 && f.dir > 0) f.dir = -1;
    } else if (f.x < -f.L * 1.4 || f.x > Z.W + f.L * 1.4) f.alive = false;
    f.dvx = f.dir * f.cruise * mult;
    f.dvy = U.clamp((f.homeY - f.y) * 0.45, -40, 40) + Math.sin(Z.t * 0.9 + f.wig) * 12;
  }

  function wallPush(Z, f, k) {
    const m = 130;
    if (f.x < m) f.dvx += (m - f.x) * k;
    if (f.x > Z.W - m) f.dvx -= (f.x - (Z.W - m)) * k;
    if (f.y < Z.top + m * 0.6) f.dvy += (Z.top + m * 0.6 - f.y) * k;
    if (f.y > Z.floor - m * 0.5) f.dvy -= (f.y - (Z.floor - m * 0.5)) * k;
  }

  function updateFish(Z, f, dt) {
    const P = Z.player, R = rng();
    f.born += dt;
    if (f.mouthT > 0) f.mouthT -= dt;
    if (f.eatCd > 0) f.eatCd -= dt;
    if (f.lungeCd > 0) f.lungeCd -= dt;
    if (f.hooked) {
      const h = f.hooked;
      f.x = h.x;
      f.y = h.y + 10 + f.L * 0.3;
      f.pitch = -1.2;
      f.phase += dt * 30;
      return;
    }
    if (f.stun > 0) {
      f.stun -= dt;
      f.vx *= Math.exp(-3 * dt);
      f.vy = U.damp(f.vy, 16, 2, dt);
      f.x += f.vx * dt;
      f.y = Math.min(Z.floor - f.rad * 0.5, f.y + f.vy * dt);
      f.pitch = U.damp(f.pitch, 0.35, 3, dt);
      f.phase += dt * 1.5;
      return;
    }
    const pAlive = P && P.dead <= 0;
    let dx = 0, dy = 0, d = 1e9;
    if (pAlive) {
      dx = P.x - f.x;
      dy = P.y - f.y;
      d = Math.hypot(dx, dy) || 1;
    }
    const visible = pAlive && P.hiddenT <= 0 && P.inv <= 0 && !P.inInk && !P.hook;
    const isThreat = threat(Z, f);
    const isFood = pAlive && edible(Z, f);
    f.dvx = 0;
    f.dvy = 0;
    let rate = 8.5 - (f.rank || 2);

    if (f.sp.hazard) hazardFish(Z, f, dt, d, dx, dy, pAlive);

    if (isThreat) {
      switch (f.st) {
        case 'alert':
          f.dvx = (dx / d) * 30;
          f.dvy = (dy / d) * 30;
          f.dir = dx > 0 ? 1 : -1;
          f.stT -= dt;
          if (!visible) f.st = 'cruise';
          else if (f.stT <= 0) {
            f.st = 'chase';
            f.stT = R.range(2.4, 3.6) + Math.min(1.5, Z.num * 0.08);
          }
          break;
        case 'chase': {
          const lead = Math.min(0.35, d / 700);
          const ax = P ? P.x + P.vx * lead - f.x : 0, ay = P ? P.y + P.vy * lead - f.y : 0;
          const ad = Math.hypot(ax, ay) || 1;
          f.dvx = (ax / ad) * f.chase;
          f.dvy = (ay / ad) * f.chase;
          f.stT -= dt;
          if (!visible || f.stT <= 0 || d > f.sight * 2.1) {
            f.st = 'tired';
            f.stT = R.range(1.3, 2);
          } else if (d < f.lungeR && f.lungeCd <= 0) {
            // rear back for a beat before striking: the tell that lets you dodge
            f.st = 'wind';
            f.stT = 0.26;
            f.snap = false;
            f.mouthT = 0.9;
            f.lungeCd = 1.7;
          }
          break;
        }
        case 'wind': {
          f.dir = dx > 0 ? 1 : -1;
          f.dvx = -f.dir * 45;
          f.dvy = 0;
          rate = 12;
          f.stT -= dt;
          if (!visible) {
            f.st = 'tired';
            f.stT = 1;
          } else if (f.stT <= 0) {
            const mx = f.x + f.dir * f.mouthOff * 0.5;
            const ax = P.x - mx, ay = P.y - f.y, ad = Math.hypot(ax, ay) || 1;
            const sp = f.lunge * (f.snap ? 0.8 : 1);
            f.st = 'lunge';
            f.stT = f.snap ? 0.26 : 0.4;
            f.lvx = (ax / ad) * sp;
            f.lvy = (ay / ad) * sp;
            f.mouthT = 0.6;
          }
          break;
        }
        case 'lunge':
          f.dvx = f.lvx;
          f.dvy = f.lvy;
          rate = 14;
          f.stT -= dt;
          if (f.stT <= 0) {
            f.st = 'tired';
            f.stT = R.range(1.2, 1.9);
          }
          break;
        case 'tired':
          cruise(Z, f, dt, 0.55);
          f.stT -= dt;
          if (f.stT <= 0) f.st = 'cruise';
          break;
        default: {
          f.st = 'cruise';
          cruise(Z, f, dt, 1);
          // Fish one size up (and the apex) hunt you. Anything bigger ignores you
          // unless you drift in front of its mouth, then it snaps.
          const hunter = f.rank === 5 || f.rank - Z.rank === 1;
          if (!hunter) {
            const mx = f.x + f.dir * f.mouthOff;
            const md = visible ? Math.hypot(P.x - mx, P.y - f.y) : 1e9;
            if (md < f.mouthR + 84 && (P.x - f.x) * f.dir > 0 && f.lungeCd <= 0) {
              f.st = 'wind';
              f.stT = 0.3;
              f.snap = true;
              f.mouthT = 0.9;
              f.lungeCd = 2;
              if (Z.alertCd <= 0) {
                S.alert();
                Z.alertCd = 0.5;
              }
            }
          } else if (visible && d < f.sight && (d < f.sight * 0.5 || dx * f.dir > 0)) {
            f.st = 'alert';
            f.stT = Z.diff.alert * (f.sp.slow ? 1.5 : 1);
            f.leader = null;
            if (Z.alertCd <= 0 && game().onScreen(f.x, f.y, 60)) {
              S.alert();
              Z.alertCd = 0.5;
            }
          }
        }
      }
      if (f.st !== 'cruise' && f.st !== 'tired') {
        // predators never leave the arena mid-hunt
        if (f.x < 20) f.dvx = Math.max(f.dvx, 40);
        if (f.x > Z.W - 20) f.dvx = Math.min(f.dvx, -40);
      }
    } else if (!f.sp.hazard || f.st === 'cruise' || f.st === 'flee') {
      if (f.st !== 'cruise' && f.st !== 'flee') f.st = 'cruise';
      const apexRun = Z.phase === 'apex' && f === Z.apexFish;
      const panic = Z.phase === 'apex' ? 1.5 : 1;
      const aware = (92 + f.L * 0.9) * panic * (P && P.dashT > 0 ? 0.75 : 1);
      if (isFood && P.lureT > 0 && d < 470 && !apexRun) {
        f.st = 'cruise';
        f.dvx = (dx / d) * f.cruise * 2.2;
        f.dvy = (dy / d) * f.cruise * 2.2;
        f.leader = null;
      } else if (apexRun && pAlive) {
        // the apex runs for its life, tiring in bursts so it can be caught
        f.st = 'flee';
        f.fleeT += dt;
        const cyc = f.fleeT % 4.4;
        const sp = cyc > 3.1 ? 0.42 : 1;
        const base = Math.min(playerMaxSpeed(Z, P) * 0.93, 310);
        f.dvx = (-dx / d) * base * sp;
        f.dvy = (-dy / d) * base * sp;
        // slide along walls instead of pinning itself in a corner immediately
        const mx = 200;
        if (f.x < mx || f.x > Z.W - mx) f.dvy += (f.y < Z.H / 2 ? 1 : -1) * base * 0.8 * (dy > 0 ? -1 : 1) * (Math.abs(dy) > 60 ? 1 : 0.3);
        if (f.y < Z.top + mx || f.y > Z.floor - mx) f.dvx += (dx > 0 ? -1 : 1) * base * 0.5;
        wallPush(Z, f, 5);
      } else if (isFood && d < aware + (f.st === 'flee' ? 60 : 0) && P.hiddenT <= 0) {
        if (f.st !== 'flee') {
          f.st = 'flee';
          f.wig = R() * 10;
        }
        f.leader = null;
        f.fleeT += dt;
        const tiredK = f.fleeT > 2.3 ? 0.55 : 1;
        const jx = Math.sin(Z.t * 7 + f.wig) * 0.35;
        f.dvx = (-dx / d - (dy / d) * jx) * f.flee * tiredK;
        f.dvy = (-dy / d + (dx / d) * jx) * f.flee * tiredK;
        wallPush(Z, f, 3.5);
        rate = 11 - f.rank;
      } else {
        if (f.st === 'flee') {
          f.st = 'cruise';
          f.homeY = f.y;
          f.dir = f.vx > 0 ? 1 : -1;
        }
        f.fleeT = Math.max(0, f.fleeT - dt * 0.7);
        if (f.fleeT > 3.6) f.fleeT = 0;
        cruise(Z, f, dt, 1);
      }
    }

    // suction: riptide, tidepull, vortex gills
    let pulled = false;
    if (isFood && pAlive && !(Z.phase === 'apex' && f === Z.apexFish)) {
      const mx = P.x + P.dir * P.L * 0.34, my = P.y;
      const sx = mx - f.x, sy = my - f.y, sd = Math.hypot(sx, sy) || 1;
      let pull = 0;
      if (P.ripT > 0 && sd < 270 && (sx * P.dir < 60)) pull = Math.max(pull, 520 * (1 - sd / 320));
      if (Z.tideT > 0 && sd < 430) pull = Math.max(pull, 260);
      const vg = Z.run.m('vortex');
      if (vg && f.rank <= Math.max(1, Z.rank - 1) && sd < 80 + vg * 35) pull = Math.max(pull, 330);
      if (pull > 0) {
        f.x += (sx / sd) * pull * dt;
        f.y += (sy / sd) * pull * dt;
        pulled = true;
      }
    }

    const sm = Z.slackT > 0 ? 0.5 : 1;
    f.vx = U.damp(f.vx, f.dvx * sm, rate, dt);
    f.vy = U.damp(f.vy, f.dvy * sm, rate, dt);
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    const yMin = Z.top + f.rad, yMax = Z.floor - f.rad * 0.5;
    if (f.y < yMin) { f.y = yMin; if (f.vy < 0) f.vy = 0; f.homeY = Math.max(f.homeY, yMin + 40); }
    if (f.y > yMax) { f.y = yMax; if (f.vy > 0) f.vy = 0; f.homeY = Math.min(f.homeY, yMax - 40); }
    if (f.st === 'flee' || pulled) f.x = U.clamp(f.x, 8, Z.W - 8);
    const spd = Math.hypot(f.vx, f.vy);
    f.phase += dt * (3.5 + spd * 0.04) * (26 / Math.max(26, f.L * 0.45) + 0.45);
    if (f.st !== 'alert' && Math.abs(f.vx) > 10) f.dir = f.vx > 0 ? 1 : -1;
    f.flip = U.damp(f.flip, f.dir, 11, dt);
    f.pitch = U.damp(f.pitch, U.clamp(Math.atan2(f.vy, Math.abs(f.vx) + 30), -0.55, 0.55), 6, dt);
  }

  function hazardFish(Z, f, dt, d, dx, dy, pAlive) {
    const P = Z.player;
    if (f.inkCd > 0) f.inkCd -= dt;
    if (f.puffCd > 0) f.puffCd -= dt;
    if (f.sp.id === 'inksquid') {
      if (pAlive && d < 150 && f.inkCd <= 0 && P.inv <= 0) {
        f.inkCd = 9;
        Z.inks.push({ x: f.x, y: f.y, r: 30, max: 215, t: 0, life: 6 });
        S.ink();
        f.st = 'jet';
        f.stT = 0.9;
        f.lvx = (-dx / d) * 420;
        f.lvy = (-dy / d) * 420;
      }
      if (f.st === 'jet') {
        f.dvx = f.lvx;
        f.dvy = f.lvy;
        f.stT -= dt;
        if (f.stT <= 0) f.st = 'cruise';
      }
    } else if (f.sp.id === 'spikepuff') {
      if (f.puffT > 0) {
        f.puffT -= dt;
        if (f.puffT <= 0) f.puffCd = 3.2;
        f.st = 'puff';
        f.dvx = 0;
        f.dvy = -8;
      } else {
        if (f.st === 'puff') f.st = 'cruise';
        if (pAlive && d < 135 && f.puffCd <= 0 && P.inv <= 0) {
          f.puffT = 2.6;
          S.pop();
          FX.ring(f.x, f.y, 10, 60, '#ffffff', 0.3, 3);
        }
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Hazards & pickups                                                   */
  function clamOpen(c, t) {
    const cyc = (t + c.ph) % c.period;
    if (cyc < 2.2) return 0;
    if (cyc < 2.8) return U.smooth((cyc - 2.2) / 0.6);
    if (cyc < c.period - 0.5) return 1;
    if (cyc < c.period - 0.35) return 1 - (cyc - (c.period - 0.5)) / 0.15;
    return 0;
  }
  W.clamWarn = (c, t) => {
    const cyc = (t + c.ph) % c.period;
    return cyc > c.period - 1.5 && cyc < c.period - 0.5;
  };

  function explode(Z, m) {
    const P = Z.player, run = Z.run;
    m.alive = false;
    Z.mineT = 22;
    S.boom();
    FX.shake(20);
    FX.flash('#ffd9a0', 0.4, 0.5);
    FX.ring(m.x, m.y, 20, 230, '#ffb347', 0.5, 12);
    FX.ring(m.x, m.y, 10, 170, '#ffffff', 0.35, 7);
    FX.sparks(m.x, m.y, 26, '#ffb347', 520);
    FX.bubbles(m.x, m.y, 30, 320, 6);
    for (let i = 0; i < 10; i++) FX.add({ type: 'dot', x: m.x + (Math.random() - 0.5) * 80, y: m.y + (Math.random() - 0.5) * 80, vx: 0, vy: -20, life: 0.6 + Math.random() * 0.4, size: 22 + Math.random() * 26, color: 'rgba(60,50,45,0.5)', grow: 1.2, drag: 1 });
    let kills = 0;
    for (const f of Z.fish) {
      if (!f.alive) continue;
      if (U.dist2(f.x, f.y, m.x, m.y) < (195 + f.rad) * (195 + f.rad)) {
        if (f.rank === 5 && !f.sp.hazard) {
          f.stun = 3.5; // the apex is merely dazed
          continue;
        }
        f.alive = false;
        kills++;
        FX.chomp(f.x, f.y, f.sp.art.c1, 2);
        if (P && !f.sp.hazard) run.score += Math.round(D.RANK_SCORE[f.rank] * 2 * Z.diff.scoreMul);
      }
    }
    if (P && kills > 0) {
      FX.text(m.x, m.y - 50, kills + ' caught in the blast!', { color: '#ffb347', size: 26, life: 1.4 });
      if (kills >= 3) game().feat('mine3');
    }
    if (P && P.dead <= 0 && U.dist2(P.x, P.y, m.x, m.y) < 165 * 165 && P.inv <= 0 && P.balloonT <= 0) {
      if (P.shield) {
        P.shield = false;
        P.inv = 1.5;
        S.shield();
        FX.text(P.x, P.y - 40, 'SHIELD!', { color: '#9fb4ff', size: 28 });
      } else killPlayer(Z, 'boom');
    }
    for (const o of Z.mines) if (o.alive && o.fuse <= 0 && U.dist2(o.x, o.y, m.x, m.y) < 230 * 230) o.fuse = 0.35;
  }

  function applyPower(Z, b) {
    const P = Z.player, run = Z.run, R = rng();
    const def = D.powerById(b.type);
    S.pop();
    S.power();
    FX.ring(b.x, b.y, 10, 80, def.color, 0.4, 5);
    FX.sparks(b.x, b.y, 12, def.color, 240);
    FX.text(b.x, b.y - 34, def.name + '!', { color: '#ffffff', size: 28, life: 1.3 });
    switch (b.type) {
      case 'aegis': P.shield = true; break;
      case 'tide': Z.tideT = def.dur; break;
      case 'slack': Z.slackT = def.dur; break;
      case 'gold': Z.goldT = def.dur; break;
      case 'double': Z.doubleT = def.dur; break;
      case 'life': run.lives++; S.life(); break;
      case 'clap':
        for (const f of Z.fish) if (game().onScreen(f.x, f.y, 200)) f.stun = Math.max(f.stun, f.rank === 5 ? 2.5 : 4);
        FX.flash('#fff59a', 0.4, 0.4);
        FX.shake(10);
        S.stun();
        break;
      case 'bait': {
        const id = Z.biome.chain[0];
        const a0 = R() * TAU;
        for (let i = 0; i < 16; i++) {
          const a = a0 + (i / 16) * TAU, rr = R.range(230, 330);
          const f = makeFish(Z, id, U.clamp(P.x + Math.cos(a) * rr, 30, Z.W - 30), U.clamp(P.y + Math.sin(a) * rr * 0.7, Z.top + 30, Z.floor - 30), R.sign());
          f.life = 30;
        }
        break;
      }
    }
  }

  function updateHazards(Z, dt, wdt) {
    const P = Z.player, R = rng(), run = Z.run;
    const pOK = P && P.dead <= 0;
    const mouthX = pOK ? P.x + P.dir * P.L * 0.34 : 0;
    const biteR = pOK ? P.L * 0.22 * run.hero.stats.bite * (1 + 0.18 * run.m('maw')) : 0;

    // jellies
    for (const j of Z.jellies) {
      if (j.cd > 0) j.cd -= dt;
      j.x += j.drift * wdt;
      if (j.x < 40) j.drift = Math.abs(j.drift);
      if (j.x > Z.W - 40) j.drift = -Math.abs(j.drift);
      j.y = j.baseY + Math.sin(Z.t * 0.5 + j.ph) * 70 - Math.max(0, Math.sin(Z.t * 2.4 + j.ph)) * 6;
      if (pOK && j.cd <= 0) {
        const dd = Math.hypot(P.x - j.x, P.y - (j.y + j.r * 0.5));
        if (dd < j.r * 1.15 + P.rad * 0.6) {
          if (run.m('iron')) {
            j.cd = 14;
            j.baseY = R.range(Z.top + 160, Z.floor - 200);
            const far = j.x < Z.W / 2 ? Z.W - 80 : 80;
            FX.chomp(j.x, j.y, j.col, 2);
            j.x = far;
            P.mouthT = 0.24;
            Z.growth += Z.phase === 'grow' ? 3 : 0;
            addScore(Z, 40, P.x, P.y, W.chainMult(P.chain), false);
            S.chomp(2, P.chain);
            P.chain++;
            P.chainT = P.chainDur;
            game().feat('jelly');
            checkGrowth(Z);
          } else if (stunPlayer(Z, 1.25, (P.x - j.x) * 4, (P.y - j.y) * 4, 'ZAP!')) j.cd = 1.5;
        }
      }
    }
    // mines
    for (const m of Z.mines) {
      if (!m.alive) continue;
      m.born += dt;
      if (m.fuse > 0) {
        m.fuse -= dt;
        if (m.fuse <= 0) explode(Z, m);
        continue;
      }
      let trig = pOK && U.dist2(P.x, P.y, m.x, m.y) < (m.r + P.rad * 0.8) * (m.r + P.rad * 0.8);
      if (!trig && m.born > 1) {
        for (const f of Z.fish) {
          if (f.alive && f.rank >= 3 && Math.abs(f.x - m.x) < 120 && capDist(f, m.x, m.y) < m.r + f.rad * 0.7) { trig = true; break; }
        }
      }
      if (trig) {
        m.fuse = 0.8;
        S.fuse();
        if (game().onScreen(m.x, m.y, 0)) FX.text(m.x, m.y - 40, '!!', { color: '#ff5a3c', size: 34, life: 0.7 });
      }
    }
    if (Z.mineT > 0 && Z.biome.haz.mines) {
      Z.mineT -= dt;
      if (Z.mineT <= 0) {
        Z.mines = Z.mines.filter((m) => m.alive);
        addMine(Z);
      }
    }
    // clams
    for (const c of Z.clams) {
      c.prev = c.open;
      c.open = clamOpen(c, Z.t);
      if (c.pearl === 0) {
        c.regen -= dt;
        if (c.regen <= 0 && c.open === 0) c.pearl = R() < 0.07 ? 2 : 1;
      }
      if (!pOK) continue;
      const px = c.x, py = c.y - c.s * 0.25;
      const dd = Math.hypot(P.x - px, P.y - py);
      if (c.pearl && c.open > 0.6 && Math.min(dd, Math.hypot(mouthX - px, P.y - py)) < c.s * 0.6 + P.rad * 0.7 + 6) {
        takePearl(Z, c.pearl === 2 ? 5 : 1, px, py, c.pearl === 2, true);
        c.pearl = 0;
        c.regen = 11;
      }
      // a clam that snaps shut swallows whatever is inside it
      if (c.prev > 0.3 && c.open <= 0.3 && dd < c.s * 0.85 + P.rad * 0.3 && Z.phase === 'grow' && P.inv <= 0 && P.balloonT <= 0 && P.chargeT <= 0) {
        S.snap();
        if (P.shield) {
          P.shield = false;
          P.shieldRegen = 0;
          P.inv = 1.6;
          P.vy = -420;
          S.shield();
          FX.ring(P.x, P.y, 20, 130, '#9fb4ff', 0.4, 7);
          FX.text(P.x, P.y - 40, 'SHIELD!', { color: '#cfd9ff', size: 28 });
        } else killPlayer(Z, 'clam');
      }
    }
    // hooks
    if (Z.biome.haz.hooks && Z.phase === 'grow' && !Z.attract) {
      Z.hookT -= dt;
      if (Z.hookT <= 0 && Z.hooks.length < 2) {
        Z.hookT = R.range(11, 17) / Z.biome.haz.hooks / (1 + Z.loop * 0.3);
        const hx = P ? U.clamp(P.x + R.range(-520, 520), 100, Z.W - 100) : R.range(100, Z.W - 100);
        Z.hooks.push({ x: hx, y: Z.top - 60, ty: R.range(Z.H * 0.28, Z.H * 0.68), st: 'down', t: 0, bait: true, catch: null });
      }
    }
    for (let i = Z.hooks.length - 1; i >= 0; i--) {
      const h = Z.hooks[i];
      h.t += dt;
      if (h.st === 'down') {
        h.y += 170 * dt;
        if (h.y >= h.ty) { h.st = 'wait'; h.t = 0; }
      } else if (h.st === 'wait') {
        h.y = h.ty + Math.sin(h.t * 2) * 6;
        if (h.t > 9) h.st = 'up';
      } else {
        const sp = h.catch === 'player' ? Math.max(70, 150 - Z.rank * 14) : 260;
        h.y -= sp * dt;
        if (h.y < Z.top - 30) {
          if (h.catch === 'player' && P.hook === h) {
            S.splash();
            killPlayer(Z, 'hook');
          } else if (h.catch && h.catch !== 'player') {
            h.catch.alive = false;
            if (game().onScreen(h.x, Z.top, 100)) S.splash();
            FX.bubbles(h.x, Z.top, 10, 80, 4);
          }
          Z.hooks.splice(i, 1);
          continue;
        }
      }
      if (h.bait && !h.catch && h.st !== 'up') {
        const bx = h.x, by = h.y + 12;
        if (pOK && P.inv <= 0 && P.chargeT <= 0 && P.balloonT <= 0 && Math.hypot(mouthX - bx, P.y - by) < biteR + 13) {
          h.catch = 'player';
          h.st = 'up';
          P.hook = h;
          P.struggle = 0;
          P.dashT = 0;
          S.reel();
          FX.shake(8);
          FX.text(P.x, P.y - 50, 'HOOKED!', { color: '#ff9a3c', size: 34, life: 1.2 });
          game().hint('hook', GS.Input.mode === 'touch' ? 'Tap DASH fast to snap the line!' : 'Mash click / space to snap the line!', 3);
        } else {
          for (const f of Z.fish) {
            if (f.alive && (f.rank === 2 || f.rank === 3) && !f.hooked && f.stun <= 0 && Math.hypot(f.x + f.dir * f.mouthOff - bx, f.y - by) < f.mouthR + 8) {
              f.hooked = h;
              h.catch = f;
              h.st = 'up';
              if (game().onScreen(f.x, f.y, 0)) S.reel();
              break;
            }
          }
        }
      }
    }
    // vents
    for (const v of Z.vents) {
      v.t += dt;
      const vy = Z.duneY(v.x);
      if (v.st === 'idle') {
        if (Math.random() < dt * 2) FX.add({ type: 'bubble', x: v.x + (Math.random() - 0.5) * 24, y: vy, vx: 0, vy: -40, life: 1.2, size: 2 + Math.random() * 2, grav: -50, drag: 0.5 });
        if (v.t > v.period) { v.st = 'warn'; v.t = 0; if (game().onScreen(v.x, vy - 200, 100)) S.fuse(); }
      } else if (v.st === 'warn') {
        if (Math.random() < dt * 40) FX.add({ type: 'bubble', x: v.x + (Math.random() - 0.5) * 50, y: vy, vx: 0, vy: -160, life: 0.8, size: 3 + Math.random() * 3, grav: -200, drag: 0.5 });
        if (v.t > 1.1) { v.st = 'erupt'; v.t = 0; v.hit = false; if (game().onScreen(v.x, vy - 200, 200)) { S.vent(); FX.shake(5); } }
      } else {
        const top = vy - 620;
        for (let k = 0; k < 3; k++) {
          FX.add({ type: 'dot', x: v.x + (Math.random() - 0.5) * 70, y: vy - Math.random() * 80, vx: (Math.random() - 0.5) * 60, vy: -520 - Math.random() * 300, life: 0.9, size: 8 + Math.random() * 14, color: Math.random() < 0.4 ? 'rgba(255,170,90,0.5)' : 'rgba(255,240,220,0.28)', grow: 1.6, drag: 0.6, minY: top });
        }
        for (const f of Z.fish) if (f.alive && Math.abs(f.x - v.x) < 60 && f.y > top) { f.vy -= 2200 * dt; f.stun = Math.max(f.stun, 0.5); }
        if (pOK && Math.abs(P.x - v.x) < 58 && P.y > top) {
          P.vy -= 2600 * dt;
          if (!v.hit && stunPlayer(Z, 0.8, P.vx * 0.3, -520, 'SCALDED!')) v.hit = true;
        }
        if (v.t > 1.6) { v.st = 'idle'; v.t = 0; }
      }
    }
    // icicles
    if (Z.biome.haz.icicles && P && !Z.attract) {
      Z.icicleT -= dt;
      if (Z.icicleT <= 0) {
        Z.icicleT = R.range(4.5, 8) / (1 + Z.loop * 0.4);
        Z.icicles.push({ x: U.clamp(P.x + P.vx * 0.8 + R.range(-240, 240), 60, Z.W - 60), y: 78, vy: 0, st: 'shake', t: 0, len: R.range(46, 72) });
        if (game().onScreen(P.x, Z.top, 400)) S.crack();
      }
    }
    for (let i = Z.icicles.length - 1; i >= 0; i--) {
      const ic = Z.icicles[i];
      ic.t += dt;
      if (ic.st === 'shake') {
        if (Math.random() < dt * 14) FX.add({ type: 'dot', x: ic.x + (Math.random() - 0.5) * 20, y: ic.y + 10, vx: 0, vy: 40, life: 0.6, size: 1.6, color: '#ffffff', grav: 200 });
        if (ic.t > 1.05) ic.st = 'fall';
      } else {
        ic.vy += 1500 * dt;
        ic.y += ic.vy * dt;
        const tipY = ic.y + ic.len;
        if (pOK && Math.abs(P.x - ic.x) < 14 + P.rad && P.y > ic.y - P.rad && P.y < tipY + P.rad) {
          if (stunPlayer(Z, 1.4, 0, 260, 'BONK!')) ic.y = 1e9;
        }
        for (const f of Z.fish) if (f.alive && Math.abs(f.x - ic.x) < 12 + f.rad + f.half && f.y > ic.y && f.y < tipY + f.rad) f.stun = Math.max(f.stun, 2);
        if (tipY >= Z.floor + 30 || ic.y > 1e8) {
          if (ic.y < 1e8) {
            FX.sparks(ic.x, Z.floor + 20, 12, '#dff6ff', 260);
            if (game().onScreen(ic.x, Z.floor, 100)) S.crack();
          }
          Z.icicles.splice(i, 1);
        }
      }
    }
    // ink clouds
    if (P) P.inInk = false;
    for (let i = Z.inks.length - 1; i >= 0; i--) {
      const k = Z.inks[i];
      k.t += dt;
      k.r = U.damp(k.r, k.max, 3, dt);
      if (pOK && U.dist2(P.x, P.y, k.x, k.y) < k.r * k.r * 0.8) P.inInk = true;
      if (k.t >= k.life) Z.inks.splice(i, 1);
    }
    // power bubbles
    if (P && !Z.attract && Z.phase === 'grow') {
      Z.bubbleT -= dt * (1 + 0.4 * run.m('lucky'));
      if (Z.bubbleT <= 0 && Z.bubbles.length < 2) {
        Z.bubbleT = R.range(13, 20);
        const opts = D.POWERUPS.filter((p) => !(p.id === 'life' && (run.mode === 'rush' || run.lives >= 6)) && !(p.id === 'aegis' && P.shield));
        const def = R.weighted(opts, (p) => p.w);
        Z.bubbles.push({ x: U.clamp(P.x + R.range(-600, 600), 80, Z.W - 80), y: Z.floor + 10, type: def.id, t: 0, ph: R() * 9 });
      }
    }
    for (let i = Z.bubbles.length - 1; i >= 0; i--) {
      const b = Z.bubbles[i];
      b.t += dt;
      b.y -= 46 * dt;
      b.x += Math.sin(b.t * 1.4 + b.ph) * 22 * dt;
      if (pOK) {
        const dd = Math.hypot(P.x - b.x, P.y - b.y);
        if (run.m('glitter') && dd < 300) { b.x += ((P.x - b.x) / dd) * 150 * dt; b.y += ((P.y - b.y) / dd) * 150 * dt; }
        if (dd < 28 + P.rad) {
          applyPower(Z, b);
          Z.bubbles.splice(i, 1);
          continue;
        }
      }
      if (b.y < Z.top - 10) {
        FX.bubbles(b.x, b.y, 6, 50, 3);
        Z.bubbles.splice(i, 1);
      }
    }
    // loose pearls
    for (let i = Z.pearls.length - 1; i >= 0; i--) {
      const p = Z.pearls[i];
      p.t += dt;
      p.vx *= Math.exp(-2 * dt);
      p.vy = U.damp(p.vy, 45, 2, dt);
      p.x += p.vx * dt;
      p.y = Math.min(Z.floor + 8, p.y + p.vy * dt);
      if (pOK) {
        const dd = Math.hypot(P.x - p.x, P.y - p.y) || 1;
        const reach = run.m('glitter') ? 300 : Z.tideT > 0 ? 260 : 90;
        if (dd < reach && p.t > 0.25) { p.x += ((P.x - p.x) / dd) * 420 * dt; p.y += ((P.y - p.y) / dd) * 420 * dt; }
        if (dd < 20 + P.rad && p.t > 0.2) {
          takePearl(Z, 1, p.x, p.y, p.dark, false);
          Z.pearls.splice(i, 1);
          continue;
        }
      }
      if (p.t > 13) Z.pearls.splice(i, 1);
    }
    // remora buddies
    for (const b of Z.buddies) {
      b.phase += dt * 12;
      if (b.cd > 0) b.cd -= dt;
      let tx = P.x - P.dir * (P.L * 0.5 + 18) , ty = P.y + (b.k ? -1 : 1) * (P.L * 0.3 + 14);
      let sp = 460;
      if (pOK && b.cd <= 0) {
        let best = null, bd = 250 * 250;
        for (const f of Z.fish) {
          if (!f.alive || f.sp.hazard || f.rank !== 1 || f.born < 0.4) continue;
          const d2 = U.dist2(f.x, f.y, P.x, P.y);
          if (d2 < bd) { bd = d2; best = f; }
        }
        if (best) {
          tx = best.x;
          ty = best.y;
          sp = 520;
          if (U.dist2(best.x, best.y, b.x, b.y) < 22 * 22) {
            eat(Z, best, true);
            b.cd = 1.3;
          }
        }
      }
      const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy) || 1;
      const want = Math.min(sp, d * 6);
      b.vx = U.damp(b.vx, (dx / d) * want, 8, dt);
      b.vy = U.damp(b.vy, (dy / d) * want, 8, dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Math.abs(b.vx) > 20) b.dir = b.vx > 0 ? 1 : -1;
      b.flip = U.damp(b.flip, b.dir, 12, dt);
    }
  }

  /* ------------------------------------------------------------------ */
  W.update = function (Z, dt) {
    const P = Z.player, run = Z.run;
    Z.t += dt;
    if (Z.alertCd > 0) Z.alertCd -= dt;
    for (const k of ['slackT', 'tideT', 'goldT', 'doubleT']) if (Z[k] > 0) Z[k] = Math.max(0, Z[k] - dt);
    if (P) updatePlayer(Z, P, dt);
    Z.spawnT -= dt;
    if (Z.spawnT <= 0) {
      Z.spawnT = Z.phase === 'apex' ? 0.9 : 0.4;
      if (Z.phase !== 'cleared') spawnTick(Z, false);
    }
    const fish = Z.fish;
    for (let i = 0; i < fish.length; i++) if (fish[i].alive) updateFish(Z, fish[i], dt);

    const pOK = P && P.dead <= 0 && !P.hook;
    if (pOK) {
      const hero = run.hero;
      const mx = P.x + P.dir * P.L * 0.34 * Math.cos(P.pitch), my = P.y + P.L * 0.34 * Math.sin(P.pitch);
      const biteR = P.L * 0.22 * hero.stats.bite * (1 + 0.18 * run.m('maw')) * (P.dashT > 0 || P.chargeT > 0 ? 1.3 : 1);
      const canBite = P.stun <= 0;
      let danger = 0;
      for (let i = 0; i < fish.length; i++) {
        const f = fish[i];
        if (!f.alive || f.born < 0.25 || f.hooked) continue;
        if (Math.abs(f.x - P.x) > 420 || Math.abs(f.y - P.y) > 420) continue;
        if (edible(Z, f)) {
          if (canBite && capDist(f, mx, my) < biteR + f.rad) eat(Z, f, false);
          else if (canBite && capDist(f, mx, my) < biteR + f.rad + 46) P.mouthT = Math.max(P.mouthT, 0.08);
        } else if (f.sp.hazard) {
          if (f.sp.id === 'spikepuff' && f.puffT > 0 && U.dist2(f.x, f.y, P.x, P.y) < (f.rad * 1.75 + P.rad) * (f.rad * 1.75 + P.rad)) {
            const dx = P.x - f.x, dy = P.y - f.y, d = Math.hypot(dx, dy) || 1;
            stunPlayer(Z, 1.0, (dx / d) * 420, (dy / d) * 420, 'OUCH!');
          }
        } else if (threat(Z, f) && f.stun <= 0 && f.st !== 'tired') {
          if (HOT[f.st]) danger = 1;
          const fx = f.x + f.dir * f.mouthOff, fy = f.y + Math.sin(f.pitch) * f.mouthOff * 0.6;
          const dd = Math.hypot(fx - P.x, fy - P.y);
          if (P.balloonT > 0) {
            if (capDist(f, P.x, P.y) < f.rad + P.rad * 1.5) {
              const dx = f.x - P.x, dy = f.y - P.y, d = Math.hypot(dx, dy) || 1;
              f.vx = (dx / d) * 520;
              f.vy = (dy / d) * 520;
              f.st = 'tired';
              f.stT = 2;
              f.stun = 0.6;
              FX.ring(P.x, P.y, 20, 90, '#ffe45e', 0.25, 4);
              S.pop();
            }
          } else if (dd < f.mouthR + P.rad * 0.72) {
            if (P.inv > 0 || P.chargeT > 0 || (P.dashT > 0 && run.m('slip'))) continue;
            f.mouthT = 0.5;
            if (P.shield) {
              P.shield = false;
              P.shieldRegen = 0;
              P.inv = 1.6;
              const dx = f.x - P.x, dy = f.y - P.y, d = Math.hypot(dx, dy) || 1;
              f.vx = (dx / d) * 480;
              f.vy = (dy / d) * 480;
              f.st = 'tired';
              f.stT = 2.4;
              f.stun = 0.8;
              S.shield();
              FX.ring(P.x, P.y, 20, 130, '#9fb4ff', 0.4, 7);
              FX.sparks(P.x, P.y, 16, '#cfd9ff', 300);
              FX.text(P.x, P.y - 40, 'SHIELD!', { color: '#cfd9ff', size: 28 });
              FX.shake(8);
            } else {
              f.wasSt = f.st;
              Z.lastBiter = f;
              f.st = 'tired';
              f.stT = 2.2;
              killPlayer(Z, 'bite');
              break;
            }
          } else if (dd < f.mouthR + P.rad + 70) f.mouthT = Math.max(f.mouthT, 0.12);
        }
      }
      Z.danger = U.damp(Z.danger || 0, danger, 3, dt);
    } else Z.danger = U.damp(Z.danger || 0, 0, 3, dt);

    // big fish snack on little fish (pure ambience, and a little competition)
    Z.snackI = ((Z.snackI || 0) + 1) % 4;
    if (Z.snackI === 0) {
      for (let i = 0; i < fish.length; i++) {
        const b = fish[i];
        if (!b.alive || b.rank < 3 || b.sp.hazard || b.stun > 0 || b.eatCd > 0 || b.st === 'flee') continue;
        const bx = b.x + b.dir * b.mouthOff, by = b.y;
        for (let j = 0; j < fish.length; j++) {
          const s = fish[j];
          if (!s.alive || s.sp.hazard || s.rank > b.rank - 2 || s.born < 1) continue;
          if (Math.abs(s.x - bx) < b.mouthR + s.rad && Math.abs(s.y - by) < b.mouthR + s.rad) {
            s.alive = false;
            b.mouthT = 0.35;
            b.eatCd = 2.5;
            if (game().onScreen(s.x, s.y, 0)) FX.bubbles(s.x, s.y, 4, 50, 3);
            break;
          }
        }
      }
    }

    updateHazards(Z, dt, dt * (Z.slackT > 0 ? 0.5 : 1));

    if (Z.phase === 'apex') {
      Z.apexT -= dt;
      if (Z.apexFish && !Z.apexFish.alive && !Z.apexEaten) {
        // the apex died some other way (e.g. hauled off): bring a new one
        Z.apexFish = null;
        for (const f of fish) if (f.alive && f.rank === 5 && !f.sp.hazard) Z.apexFish = f;
        if (!Z.apexFish) {
          const s = edgeSpot(Z, 200);
          Z.apexFish = makeFish(Z, Z.biome.chain[4], s.x, s.y, s.dir);
        }
      }
      if (Z.apexT <= 0 && P.dead <= 0) finishZone(Z, false);
    } else if (Z.phase === 'cleared') Z.clearT += dt;

    // compact
    let w = 0;
    for (let i = 0; i < fish.length; i++) if (fish[i].alive) fish[w++] = fish[i];
    fish.length = w;
  };

  /* ------------------------------------------------------------------ */
  /* A simple autopilot, used for automated testing and the attract loop. */
  W.botThink = function (Z) {
    const P = Z.player;
    let ax = 0, ay = 0, dash = false, ability = false;
    let best = null, bs = -1e9, nearThreat = 1e9, chased = false;
    const threats = [];
    for (const f of Z.fish) {
      if (!f.alive || !threat(Z, f) || f.stun > 0) continue;
      const hot = !!HOT[f.st];
      const hunter = f.rank === 5 || f.rank - Z.rank === 1;
      const mx = f.x + f.dir * f.mouthOff * (hot ? 0.3 : 1), my = f.y;
      const R = (hot ? 300 : hunter ? f.sight * 0.8 : 150) + f.mouthR;
      threats.push({ x: mx, y: my, R });
      const dx = mx - P.x, dy = my - P.y, d = Math.hypot(dx, dy) || 1;
      if (d < R) {
        const k = (1 - d / R) * (hot ? 10 : 6);
        ax -= (dx / d) * k;
        ay -= (dy / d) * k;
        if (hot) chased = true;
      }
      nearThreat = Math.min(nearThreat, d - f.mouthR);
    }
    for (const f of Z.fish) {
      if (!f.alive || !edible(Z, f) || f.born < 0.3) continue;
      const dx = f.x - P.x, dy = f.y - P.y, d = Math.hypot(dx, dy) || 1;
      const isApex = Z.phase === 'apex' && f === Z.apexFish;
      let sc = (f.sp.hazard ? 2 : D.RANK_GROW[f.rank] || 8) * 70 - d * (isApex ? 0.05 : 1) + (isApex ? 900 : 0);
      for (const t of threats) if (U.dist2(f.x, f.y, t.x, t.y) < t.R * t.R) sc -= 500;
      if (sc > bs) { bs = sc; best = f; }
    }
    const avoid = (x, y, R, k) => {
      const dx = x - P.x, dy = y - P.y, d = Math.hypot(dx, dy) || 1;
      if (d < R) { ax -= (dx / d) * k * (1 - d / R); ay -= (dy / d) * k * (1 - d / R); }
    };
    for (const m of Z.mines) if (m.alive) avoid(m.x, m.y, 170, 8);
    for (const c of Z.clams) if (c.open > 0.05) avoid(c.x, c.y - 8, 80, 8);
    for (const j of Z.jellies) if (!Z.run.m('iron')) avoid(j.x, j.y + j.r, 120, 6);
    for (const h of Z.hooks) if (h.bait) avoid(h.x, h.y + 12, 100, 7);
    for (const v of Z.vents) if (v.st !== 'idle' && P.y > Z.floor - 640) avoid(v.x, P.y, 110, 8);
    for (const ic of Z.icicles) avoid(ic.x, P.y, 60, 8);
    for (const f of Z.fish) if (f.sp.id === 'spikepuff' && f.puffT > 0) avoid(f.x, f.y, 120, 6);
    if (P.hook || P.stun > 0) dash = Math.random() < 0.3;
    if (best) {
      const dx = best.x + best.vx * 0.15 - P.x, dy = best.y + best.vy * 0.15 - P.y, d = Math.hypot(dx, dy) || 1;
      const k = chased ? 0.6 : 2;
      ax += (dx / d) * k;
      ay += (dy / d) * k;
      if (d < 150 && d > 60 && !chased && Math.random() < 0.06) dash = true;
    }
    // keep off the walls when fleeing
    if (P.x < 150) ax += 1.5; if (P.x > Z.W - 150) ax -= 1.5;
    if (P.y < Z.top + 120) ay += 1.5; if (P.y > Z.floor - 120) ay -= 1.5;
    if (chased && nearThreat < 130 && Math.random() < 0.3) dash = true;
    if (chased && nearThreat < 90 && P.abCd <= 0) ability = true;
    const d = Math.hypot(ax, ay);
    if (d < 0.01) return { x: 0, y: 0, dash, ability };
    return { x: ax / d, y: ay / d, dash, ability };
  };
})();
