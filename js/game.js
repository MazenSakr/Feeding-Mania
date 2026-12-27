/* Feeding Mania 5 — game flow: runs, zones, camera, feats, main loop */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U, D = GS.Data, Art = GS.Art, FX = GS.FX, W = GS.World, R = GS.Render, Save = GS.Save, Au = GS.Audio, In = GS.Input;
  const G = (GS.Game = {
    state: 'boot', // menu | play | pause | clear | mutate | descend | over
    view: { w: 1280, h: 720, scale: 1, safe: 0 },
    cam: { x: 0, y: 0, zoom: 1 },
    time: 0, run: null, zone: null, scoreShown: 0, growShown: 0, bannerS: null, hintS: null, cssW: 1280,
    fps: 60,
  });
  let canvas, ctx, last = 0, deadT = 0, hintQ = [];
  const ZOOM = [0.9, 1.22, 1.1, 0.98, 0.88, 0.8];

  /* ---------- layout ---------- */
  G.resize = function () {
    const cw = window.innerWidth, ch = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const asp = U.clamp(cw / ch, 0.48, 2.5);
    const area = 1280 * 720;
    const vw = Math.sqrt(area * asp), vh = Math.sqrt(area / asp);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';
    G.view.w = vw;
    G.view.h = vw * (ch / cw);
    G.view.scale = canvas.width / vw;
    G.cssW = cw;
    Art.setRes(G.view.scale * 1.22);
    document.documentElement.style.setProperty('--u', Math.min(cw / 100, ch / 62) + 'px');
  };
  G.screenToWorld = function (px, py) {
    const v = G.view, c = G.cam, k = v.w / G.cssW;
    return { x: (px * k - v.w / 2) / c.zoom + c.x, y: (py * k - v.h / 2) / c.zoom + c.y };
  };
  G.worldToScreen = function (wx, wy) {
    const v = G.view, c = G.cam;
    return { x: (wx - c.x) * c.zoom + v.w / 2, y: (wy - c.y) * c.zoom + v.h / 2 };
  };
  G.onScreen = function (wx, wy, m) {
    const v = G.view, c = G.cam;
    return Math.abs(wx - c.x) < v.w / 2 / c.zoom + m && Math.abs(wy - c.y) < v.h / 2 / c.zoom + m;
  };

  /* ---------- messages ---------- */
  G.banner = function (text, dur, sp, sub, color) {
    G.bannerS = { text, dur: dur || 2.2, t: 0, sp: sp || null, sub: sub || null, color };
  };
  G.hint = function (id, text, dur, always) {
    const sv = Save.data;
    if (!always) {
      if (sv.opts.hints === false || sv.tutorial[id]) return;
      sv.tutorial[id] = 1;
      Save.save();
    }
    hintQ.push({ text, dur: dur || 4, t: 0 });
  };
  G.feat = function (id) {
    const sv = Save.data;
    if (sv.feats[id]) return;
    const f = D.FEATS.find((x) => x.id === id);
    if (!f) return;
    sv.feats[id] = Date.now();
    Save.addPearls(f.pearls);
    if (G.run) G.run.feats.push(id);
    GS.UI.toast('Feat: ' + f.name, '+' + f.pearls + ' pearls', 'star');
    Au.sfx.buy();
  };
  function statFeats() {
    const st = Save.data.stats;
    for (const f of D.FEATS) if (f.stat && st[f.stat] >= f.n) G.feat(f.id);
    if (Save.data.unlocked.length >= D.HEROES.length) G.feat('allfish');
  }
  G.statFeats = statFeats;
  G.onEat = function (f, chain) {
    const sv = Save.data;
    G.feat('first');
    if (chain === 25) G.feat('chain25');
    if (chain === 60) G.feat('chain60');
    if (chain === 120) G.feat('chain120');
    if (chain > sv.stats.bestChain) sv.stats.bestChain = chain;
    if (sv.stats.eaten % 50 === 0) statFeats();
    if (sv.codex[f.sp.id] === 1) {
      let all = true;
      for (const b of D.BIOMES) for (const id of b.chain) if (!sv.codex[id]) all = false;
      if (all) G.feat('codex');
      Save.save();
    }
    const run = G.run;
    if (run && run.zoneNum === 1 && run.mode !== 'rush') {
      if (run.stats.eaten === 1) G.hint('eat', 'Tasty! Eat anything smaller than you to grow.', 4);
      if (chain === 4) G.hint('chain', 'Bite fast to build a chain. The chain multiplies your points!', 4.5);
    }
  };

  /* ---------- runs ---------- */
  function makeRun(mode, heroId, startZone) {
    const today = U.todayKey();
    let seed = (Math.random() * 2 ** 31) | 0;
    if (mode === 'daily') seed = U.hashStr('gulpstream-' + today);
    U.reseed(seed);
    const run = {
      mode, hero: D.heroById(heroId), seed, date: today, zoneNum: startZone, startZone, picked: 0,
      biomeOffset: mode === 'daily' ? seed % 8 : mode === 'rush' ? U.rng.int(0, 7) : 0,
      score: 0, lives: 3 + Save.upLevel('life'), pearls: 0, muts: {}, mutOrder: [], rerolls: Save.upLevel('reroll'),
      stats: { eaten: 0, maxChain: 0, riptides: 0, apex: 0, deaths: 0, time: 0, zones: 0 },
      feats: [], timeLeft: 150, nextLife: 100000, lifeStep: 100000,
      m(id) {
        return this.muts[id] || 0;
      },
    };
    // Old Blood grants one free mutation; starting deeper grants one per zone skipped
    let free = (mode !== 'rush' && Save.upLevel('head') ? 1 : 0) + (startZone - 1);
    while (free-- > 0) {
      const pool = D.MUTATIONS.filter((m) => m.id !== 'heart' && (run.muts[m.id] || 0) < m.max);
      if (!pool.length) break;
      addMutation(run, U.rng.pick(pool).id, true);
    }
    return run;
  }
  function addMutation(run, id, free) {
    run.muts[id] = (run.muts[id] || 0) + 1;
    run.mutOrder.push(id);
    if (id === 'heart') {
      run.lives++;
      if (!free) Au.sfx.life();
    }
    if (free) return;
    if (id !== 'heart') run.picked++;
    if (run.picked >= 8) G.feat('mut8');
  }
  /* Deepest zone reached in Dive mode: any zone up to it can be chosen as a starting point. */
  G.unlockedZone = function () {
    const sv = Save.data;
    let z = sv.stats.diveZone || 1;
    for (const e of sv.scores.dive) if (e.zone > z) z = e.zone;
    return z;
  };
  G.mutationChoices = function () {
    const run = G.run;
    const pool = D.MUTATIONS.filter((m) => (run.muts[m.id] || 0) < m.max && !(m.id === 'heart' && run.lives >= 6));
    const out = [];
    while (out.length < 3 && pool.length) {
      const m = U.rng.weighted(pool, (x) => x.weight || 1);
      out.push(m);
      pool.splice(pool.indexOf(m), 1);
    }
    return out;
  };

  G.newRun = function (mode, bot, fromZone) {
    Au.init();
    fromZone = mode === 'dive' ? U.clamp(Math.floor(fromZone || 1), 1, G.unlockedZone()) : 1;
    const run = makeRun(mode, Save.data.hero, fromZone);
    G.run = run;
    run.bot = !!bot;
    Save.data.stats.runs++;
    Save.save();
    GS.UI.hideAll();
    GS.UI.fade(true, () => {
      startZone();
      GS.UI.zoneCard(G.zone, beginPlay);
    });
  };
  function beginPlay() {
    GS.UI.fade(false);
    if (G.state === 'descend') G.state = 'play';
    In.clear();
    last = performance.now();
  }

  function startZone() {
    const run = G.run;
    FX.clear();
    hintQ = [];
    G.hintS = null;
    G.bannerS = null;
    const Z = (G.zone = W.create(run, { bot: run.bot }));
    const P = Z.player;
    G.cam.x = P.x;
    G.cam.y = P.y;
    G.cam.zoom = ZOOM[1] * zoomFactor();
    G.growShown = 0;
    G.state = 'descend'; // the world holds still until the zone card is dismissed
    deadT = 0;
    In.clear();
    Au.music.start(Z.biome.music, Z.seed);
    Au.setMuffled(false);
    document.body.classList.add('playing');
    const sv = Save.data;
    for (const id of Z.biome.chain) sv.seen[id] = 1;
    if (run.zoneNum > sv.stats.bestZone) sv.stats.bestZone = run.zoneNum;
    if (run.mode === 'dive' && run.zoneNum > (sv.stats.diveZone || 1)) {
      sv.stats.diveZone = run.zoneNum;
      Save.save();
    }
    if (run.zoneNum === 1 && run.mode !== 'rush') {
      const m = In.mode;
      G.hint('move', m === 'touch' ? 'Drag anywhere to swim.' : m === 'keys' ? 'Swim with WASD or the arrow keys.' : 'Your fish follows the mouse. Swim into smaller fish to eat them.', 5);
      G.hint('dash', m === 'touch' ? 'Tap DASH for a burst of speed.' : 'Click (or press Space) to dash.', 4.5);
      G.hint('glow', 'A red glow means that fish is bigger than you. Stay clear of its mouth!', 5);
      G.hint('abil', (m === 'touch' ? 'Tap the star button' : 'Press E or right-click') + ' for ' + run.hero.name + '\'s special move: ' + run.hero.ability.name + '.', 5);
      G.hint('rip', 'Every bite fills the wave meter below. Fill it for a RIPTIDE.', 5);
    }
    const hz = Z.biome.haz;
    if (hz.clams) G.hint('hz-clam', 'A clam swallows whatever is inside when it snaps shut. Grab the pearl while it is wide open, and leave when it rattles.', 5.5);
    if (hz.hooks) G.hint('hz-hook', 'That worm is on a hook. It is never a free lunch.', 4.5);
    if (hz.mines) G.hint('hz-mine', 'Mines blow up anything nearby. Lure something big into one!', 4.5);
    if (hz.vents) G.hint('hz-vent', 'Vents bubble before they erupt. Do not hover over them.', 4.5);
    if (hz.icicles) G.hint('hz-ice', 'Icicles drop from the ceiling. Watch for the red line.', 4.5);
    if (hz.puffer) G.hint('hz-puff', 'A puffed-up Spikepuff stings. Wait until it deflates, then bite.', 4.5);
    if (Z.biome.dark > 0.6) G.hint('hz-dark', 'In the dark, glowing things are food... mostly.', 4.5);
  }
  function zoomFactor() {
    return U.clamp(G.view.w / 1280, 0.86, 1.05);
  }

  /* zone finished -> tally -> mutation -> next */
  function zoneSummary() {
    const Z = G.zone, run = G.run;
    const sm = Z.diff.scoreMul;
    const lines = [];
    const clear = Math.round(1000 * Z.num);
    lines.push(['Zone cleared', clear]);
    if (Z.apexEaten) lines.push(['Apex eaten: ' + Z.apexFish.sp.name, Math.round(2500 * sm * (1 + 0.5 * run.m('instinct')))]);
    const tb = Math.max(0, Math.round((170 - Z.t) * 20 * sm / 10) * 10);
    if (tb > 0) lines.push(['Speed bonus (' + U.fmtTime(Z.t) + ')', tb]);
    if (Z.stats.deaths === 0) lines.push(['No lives lost', Math.round(1500 * sm)]);
    let total = 0;
    for (const l of lines) total += l[1];
    const pearls = 3 + Math.min(12, Z.num) + (Z.apexEaten ? 5 : 0);
    return { lines, total, pearls, zone: Z.num, name: Z.biome.name, time: Z.t, eaten: Z.stats.eaten, chain: Z.player.bestChain };
  }
  function onZoneCleared() {
    const Z = G.zone, run = G.run;
    const sum = zoneSummary();
    run.score += sum.total;
    run.pearls += sum.pearls;
    run.stats.zones++;
    run.stats.time += Z.t;
    Save.data.stats.zones++;
    G.feat('zone1');
    if (Z.stats.deaths === 0 && Z.stats.stuns === 0) G.feat('clean');
    if (Z.t < 90) G.feat('speed');
    if (run.stats.zones >= 4) G.feat('zone4');
    if (run.stats.zones >= 8) G.feat('zone8');
    if (run.stats.zones >= 16) G.feat('zone16');
    Save.save();
    if (run.mode === 'rush') {
      run.timeLeft += 20;
      run.zoneNum++;
      GS.UI.fade(true, () => {
        startZone();
        G.banner('+20 SECONDS', 2, null, G.zone.biome.name, '#7dffb0');
        beginPlay();
      });
      G.state = 'descend';
      return;
    }
    G.state = 'clear';
    Au.music.tgt = 0.15;
    GS.UI.showClear(sum, () => {
      G.state = 'mutate';
      GS.UI.showMutations(G.mutationChoices(), (m) => {
        if (m) addMutation(run, m.id);
        G.nextZone();
      });
    });
  }
  G.nextZone = function () {
    const run = G.run;
    run.zoneNum++;
    G.state = 'descend';
    GS.UI.hideAll();
    GS.UI.fade(true, () => {
      startZone();
      GS.UI.zoneCard(G.zone, beginPlay);
    });
  };

  function gameOver(reason) {
    const run = G.run, Z = G.zone, sv = Save.data;
    if (!run || run.over) return;
    run.over = true;
    G.state = 'over';
    run.stats.time += Z.t;
    const bonus = Math.floor(run.score / 4000);
    const pearls = run.pearls + bonus;
    Save.addPearls(pearls);
    sv.stats.deaths += run.stats.deaths;
    sv.stats.time += run.stats.time;
    if (run.score > sv.stats.bestScore) sv.stats.bestScore = run.score;
    const hb = sv.heroBest[run.hero.id] || (sv.heroBest[run.hero.id] = { score: 0, zone: 0 });
    hb.score = Math.max(hb.score, run.score);
    hb.zone = Math.max(hb.zone, run.zoneNum);
    const entry = { score: run.score, zone: run.zoneNum, start: run.startZone, hero: run.hero.id, date: run.date, chain: run.stats.maxChain };
    const prevDaily = sv.scores.daily[run.date];
    const place = Save.addScore(run.mode, entry);
    if (run.mode === 'daily') G.feat('daily');
    if (run.mode === 'rush' && run.score >= 20000) G.feat('rush20');
    if (run.score >= 100000) G.feat('score100k');
    if (run.score >= 1000000) G.feat('score1m');
    statFeats();
    Save.flush();
    Au.sfx.gameover();
    Au.music.tgt = 0.1;
    Au.setMuffled(true);
    document.body.classList.remove('playing');
    GS.UI.showGameOver({
      run, reason, pearls, bonus, place,
      dailyBest: run.mode === 'daily' && (!prevDaily || prevDaily.score < run.score),
    });
  }
  G.quitRun = function () {
    const run = G.run;
    if (run && !run.over) {
      run.over = true;
      Save.addPearls(run.pearls);
      Save.flush();
    }
    G.toMenu();
  };
  G.toMenu = function () {
    GS.UI.fade(true, () => {
      G.run = null;
      makeAttract();
      G.state = 'menu';
      document.body.classList.remove('playing');
      Au.setMuffled(false);
      GS.UI.showMenu();
      GS.UI.fade(false);
    });
  };
  function makeAttract() {
    FX.clear();
    U.reseed((Math.random() * 1e9) | 0);
    const fake = { zoneNum: U.rng.pick([1, 1, 2, 3, 7]), seed: (Math.random() * 1e9) | 0, biomeOffset: 0, hero: D.HEROES[0], m: () => 0 };
    G.zone = W.create(fake, { attract: true });
    G.cam.x = G.zone.W / 2;
    G.cam.y = G.zone.H * 0.5;
    G.cam.zoom = 0.95 * zoomFactor();
    Au.music.start(D.BIOMES[0].music, 7);
    Au.music.tgt = 0.2;
    Au.music.rip = false;
    Au.music.danger = 0;
  }

  G.pause = function () {
    if (G.state !== 'play') return;
    G.state = 'pause';
    Au.setMuffled(true);
    GS.UI.showPause();
  };
  G.resume = function () {
    if (G.state !== 'pause') return;
    G.state = 'play';
    Au.setMuffled(false);
    GS.UI.hideAll();
    In.clear();
    last = performance.now();
  };

  /* ---------- per-frame ---------- */
  function updateCam(dt) {
    const Z = G.zone, P = Z.player, c = G.cam, v = G.view;
    if (!P) {
      c.x = Z.W / 2 + Math.sin(G.time * 0.07) * (Z.W / 2 - v.w / 2 / c.zoom - 20);
      c.y = Z.H * 0.52 + Math.sin(G.time * 0.05 + 1) * Z.H * 0.12;
    } else {
      const tz = ZOOM[Z.rank] * zoomFactor();
      c.zoom = U.damp(c.zoom, tz, 2.2, dt);
      if (P.dead <= 0) {
        c.x = U.damp(c.x, P.x + P.vx * 0.2, 5, dt);
        c.y = U.damp(c.y, P.y + P.vy * 0.16, 5, dt);
      }
    }
    const hw = v.w / 2 / c.zoom, hh = v.h / 2 / c.zoom;
    c.x = Z.W < hw * 2 ? Z.W / 2 : U.clamp(c.x, hw, Z.W - hw);
    const topPad = Z.biome.surface === 'water' ? 90 : Z.biome.surface === 'ice' ? 30 : 0;
    c.y = Z.H + topPad < hh * 2 ? (Z.H - topPad) / 2 : U.clamp(c.y, hh - topPad, Z.H - hh);
  }

  function update(dt) {
    const Z = G.zone;
    if (!Z) return;
    In.poll();
    if (In.consumePause()) {
      if (G.state === 'play') G.pause();
      else if (G.state === 'pause') G.resume();
    }
    G.time += dt;
    if (G.state === 'pause') return;
    const run = G.run;

    if (G.state === 'menu' || G.state === 'over' || G.state === 'clear' || G.state === 'mutate') {
      // the world keeps drifting behind menus
      const slow = G.state === 'menu' ? 1 : 0.25;
      if (G.state === 'menu') W.update(Z, dt * slow);
      FX.update(dt * slow);
      updateCam(dt);
      return;
    }
    if (G.state !== 'play' && G.state !== 'descend') return;

    let wdt = dt;
    if (Z.hitstop > 0) {
      Z.hitstop -= dt;
      wdt = dt * 0.06;
    }
    if (Z.phase === 'cleared') wdt *= Z.clearT < 0.9 ? 0.3 : 1;
    if (G.state === 'play') W.update(Z, wdt);
    FX.update(wdt);
    updateCam(dt);

    const P = Z.player;
    G.scoreShown = run.score - G.scoreShown < 3 ? run.score : U.damp(G.scoreShown, run.score, 9, dt);
    G.growShown = U.damp(G.growShown, Z.phase === 'grow' ? U.clamp(Z.growth / Z.need[Z.rank], 0, 1) : 1, 8, dt);
    if (G.growShown > 0.99 && Z.growth === 0) G.growShown = 0;

    if (G.bannerS) G.bannerS.t += dt;
    if (G.hintS) {
      G.hintS.t += dt;
      if (G.hintS.t >= G.hintS.dur) G.hintS = null;
    } else if (hintQ.length && Z.t > 1.2 && G.state === 'play') G.hintS = hintQ.shift();

    // music follows the action
    const M = Au.music;
    M.rip = P.ripT > 0;
    M.danger = Z.danger || 0;
    M.tgt = U.clamp(0.22 + W.chainMult(P.chain) * 0.07 + (P.ripT > 0 ? 0.4 : 0) + (Z.phase === 'apex' ? 0.35 : 0), 0, 1);

    // extra lives
    if (run.mode !== 'rush' && run.score >= run.nextLife) {
      run.lifeStep = Math.round(run.lifeStep * 1.8);
      run.nextLife += run.lifeStep;
      run.lives++;
      Au.sfx.life();
      FX.text(G.view.w / 2, G.view.h * 0.42, 'EXTRA LIFE!', { color: '#ff8fb0', size: 40, life: 1.8, screen: true });
    }
    if (G.state !== 'play') return;
    if (run.mode === 'rush') {
      run.timeLeft -= dt;
      if (run.timeLeft <= 10 && Math.floor(run.timeLeft) !== Math.floor(run.timeLeft + dt) && run.timeLeft > 0) Au.sfx.tick();
      if (run.timeLeft <= 0) {
        run.timeLeft = 0;
        gameOver('time');
        return;
      }
    }
    if (Z.phase === 'cleared' && Z.clearT > 1.7) onZoneCleared();
    else if (Z.phase === 'dead') {
      deadT += dt;
      if (deadT > 1.7) gameOver('eaten');
    }
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    let dt = (ts - last) / 1000;
    last = ts;
    if (!(dt > 0)) return;
    if (dt > 0.25) dt = 0.016; // tab was hidden
    dt = Math.min(dt, 1 / 30);
    G.fps = U.lerp(G.fps, 1 / dt, 0.05);
    if (GS.Dungeon.active) {
      try {
        GS.Dungeon.frame(dt, ctx);
      } catch (e) {
        if (!G.err) {
          G.err = e;
          console.error(e);
        }
      }
      return;
    }
    try {
      update(dt);
      if (G.zone) {
        R.drawWorld(ctx, G);
        if (G.run && (G.state === 'play' || G.state === 'pause' || G.state === 'descend')) R.drawHUD(ctx, G);
      }
    } catch (e) {
      if (!G.err) {
        G.err = e;
        console.error(e);
      }
    }
  }
  /* deterministic stepping for automated tests */
  G.step = function (n, dt) {
    for (let i = 0; i < n; i++) update(dt || 1 / 60);
  };

  G.init = function () {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    Save.load();
    Au.vol.music = Save.data.opts.music;
    Au.vol.sfx = Save.data.opts.sfx;
    G.resize();
    window.addEventListener('resize', () => {
      G.resize();
    });
    In.attach(canvas);
    In.pressPauseOnBlur = () => {
      if (G.state === 'play' && !(G.run && G.run.bot)) G.pause();
    };
    G.stepDungeon = (n, dt) => { for (let i = 0; i < n; i++) GS.Dungeon.frame(dt || 1 / 60, ctx); };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && G.state === 'play' && !(G.run && G.run.bot)) G.pause();
    });
    makeAttract();
    G.state = 'menu';
    GS.UI.init();
    GS.UI.showMenu();
    GS.Dungeon.init();
    last = performance.now();
    requestAnimationFrame(frame);
  };

  window.addEventListener('DOMContentLoaded', () => {
    const go = () => G.init();
    if (document.fonts && document.fonts.load) {
      Promise.race([Promise.all([document.fonts.load('700 20px Fredoka'), document.fonts.load('600 20px Fredoka')]), new Promise((r) => setTimeout(r, 1500))]).then(go, go);
    } else go();
  });
})();
