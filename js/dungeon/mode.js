/* Feeding Mania 5 — Labyrinth mode: run flow, feedback for everything the simulation reports, lobby and overlays */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U, D = GS.Data, FX = GS.FX, DS = GS.DSim, DG = GS.DGen, DR = GS.DRender, Net = GS.Net, Save = GS.Save, Au = GS.Audio, In = GS.Input, UI = GS.UI;
  const S_ = Au.sfx;
  const DN = (GS.Dungeon = { active: false, role: 'solo', S: null, me: null, run: null, players: [], phase: 'play', paused: false, ui: { scoreShown: 0, growShown: 0, banner: null, hint: null } });
  const G = () => GS.Game;
  const ZOOM = [1, 1.2, 1.1, 0.98, 0.88];
  const HINTS = {
    start: 'Eat, grow, find two tide pearls and reach the whirlpool. The map is top right.',
    rune: 'Rune feast: eat the glowing fish in the order shown above the idol.',
    plates: 'Twin seals: hold every seal down at once. A boulder can hold one for you.',
    brute: 'The heavy seal needs something big resting on it. That brute chasing you is big.',
    escort: 'Pearl run: carry the tide pearl to the altar. No dashing while you carry it.',
    trial: 'Feeding trial: bite the bell, then eat enough before it falls silent.',
    guard: 'Guardian\'s hoard: bite the chest three times. The guardian will mind.',
    treasure: 'Treasure nook: bite the chest three times for a relic.',
    shop: 'The hermit trades relics for pearls. Bite one to buy it.',
    rest: 'Healing spring: swim into it to restore your hearts, once per floor.',
    exit: 'The whirlpool opens with two tide pearls. Three are hidden on every floor.',
    arena: 'Fill your whole food chain, then bite the boss. Three bites end it.',
    feast: 'A feeding ground. Grow here before you take on the seals.',
  };
  let hintQ = [], endT = 0, lastRoom = -2, alertCd = 0, overlay = null;

  const banner = (text, sub, dur, color) => { DN.ui.banner = { text, sub, dur: dur || 2.4, t: 0, color }; };
  const hint = (text, dur) => { hintQ.push({ text, dur: dur || 4.5, t: 0 }); if (hintQ.length > 2) hintQ.shift(); };
  const player = (id) => DN.players.find((p) => p.id === id);
  const near = (x, y) => G().onScreen(x, y, 80);

  /* ------------------------------------------------------------------ everything the simulation reports */
  function onEvent(e) {
    const S = DN.S, me = DN.me, mine = e.id === me.id;
    const P = e.id ? player(e.id) : null;
    switch (e.k) {
      case 'eat': {
        if (!S.host) { const f = S.fishById.get(e.id); if (f) f.alive = false; }
        if (near(e.x, e.y)) { FX.chomp(e.x, e.y, e.c, e.rank); S_.chomp(e.rank, e.by === me.id ? e.ch - 1 : 0); }
        if (e.by === me.id) { me.mouthT = 0.24; for (const cw of D.CHAIN_WORDS) if (e.ch === cw[0]) { FX.text(me.x, me.y - me.L - 30, cw[1], { color: '#ffe45e', size: 34, life: 1.3 }); S_.word(D.CHAIN_WORDS.indexOf(cw)); } }
        break;
      }
      case 'pts':
        if (near(e.x, e.y)) FX.text(e.x, e.y - 14, '+' + U.fmt(e.n), { color: e.m >= 5 ? '#ff9a3c' : e.m >= 3 ? '#ffe45e' : '#ffffff', size: (e.big ? 28 : 17) + Math.min(12, e.m * 1.4), life: e.big ? 1.3 : 0.8 });
        break;
      case 'grow':
        if (!P) break;
        FX.ring(P.x, P.y, 20, 170, '#ffffff', 0.6, 7);
        FX.stars(P.x, P.y, 10, '#ffe45e');
        FX.text(P.x, P.y - P.L, 'BIGGER!', { color: '#7dffb0', size: 36, life: 1.3 });
        if (mine) { S_.grow(); const sp = D.SPECIES[S.biome.chain[e.rank - 1]]; hint('On the menu: ' + sp.name, 3); }
        break;
      case 'shrink':
        if (P) { FX.ring(P.x, P.y, 90, 20, '#e8b53a', 0.4, 5); FX.text(P.x, P.y - 40, 'Shrunk!', { color: '#ffe9a8', size: 26 }); }
        if (mine) S_.ripEnd();
        break;
      case 'apex':
        if (mine) { banner('THE TIDE TURNS', 'You are big enough. Bite it!', 2.6, '#ffe45e'); S_.apex(); FX.flash('#ffca28', 0.3, 0.5); }
        break;
      case 'hit':
        if (!P) break;
        FX.chomp(P.x, P.y, P.hero.art.c1, 3);
        FX.text(P.x, P.y - 34, e.cause === 'clam' ? 'SNAP!' : 'OUCH!', { color: '#ff6b6b', size: 30, life: 1 });
        if (mine) { me.vx = e.kx; me.vy = e.ky; me.dashT = 0; me.inv = Math.max(me.inv, 1.9); FX.shake(13); FX.flash('#ff2a2a', 0.3, 0.45); S_.death(); }
        else if (near(P.x, P.y)) S_.stun();
        break;
      case 'ko':
        if (P) FX.text(P.x, P.y - 60, mine ? 'KNOCKED OUT' : P.name + ' is down!', { color: '#ff8a8a', size: 30, life: 2 });
        if (!mine && DN.players.length > 1) hint('Stay next to a fallen friend to revive them.', 4);
        break;
      case 'revive':
        if (P) { FX.ring(P.x, P.y, 10, 120, '#7dffb0', 0.6, 6); FX.text(P.x, P.y - 50, 'Back in the fight!', { color: '#7dffb0', size: 26, life: 1.4 }); }
        S_.life();
        break;
      case 'shield':
        if (P) { FX.ring(P.x, P.y, 20, 130, '#9fb4ff', 0.4, 7); FX.text(P.x, P.y - 40, 'SHIELD!', { color: '#cfd9ff', size: 26 }); }
        S_.shield();
        break;
      case 'stun':
        if (mine) { me.stun = e.d; me.vx = e.kx; me.vy = e.ky; me.dashT = 0; S_.stun(); FX.shake(7); }
        if (P) { FX.sparks(P.x, P.y, 10, '#fff59a', 220); FX.text(P.x, P.y - P.L * 0.7, e.s || 'STUNNED!', { color: '#fff59a', size: 26, life: 1 }); }
        break;
      case 'heal':
        if (P) { FX.text(P.x, P.y - 40, e.full ? 'Fully healed' : '+1 heart', { color: '#ff8fb0', size: 24, life: 1.2 }); FX.stars(P.x, P.y, 6, '#ff8fb0'); }
        if (mine) S_.life();
        break;
      case 'shock':
        FX.ring(e.x, e.y, 20, e.r, '#fff59a', 0.5, 6);
        if (near(e.x, e.y)) S_.stun();
        break;
      case 'ab':
        if (P) {
          FX.text(P.x, P.y - P.L * 0.7, P.hero.ability.name + '!', { color: '#aef8ff', size: 24, life: 1 });
          if (e.ab === 'ink') for (let i = 0; i < 12; i++) FX.add({ type: 'dot', x: P.x + (Math.random() - 0.5) * 90, y: P.y + (Math.random() - 0.5) * 70, vx: 0, vy: -8, life: 2.5 + Math.random() * 2, size: 40 + Math.random() * 40, color: 'rgba(12,8,24,0.55)', grow: 0.6, drag: 1 });
          else FX.ring(P.x, P.y, 20, e.ab === 'lure' ? 420 : 130, '#aef8ff', 0.6, 4);
        }
        if (mine || near(e.x, e.y)) S_.power();
        break;
      case 'alert':
        if (alertCd <= 0 && near(e.x, e.y)) { S_.alert(); alertCd = 0.5; }
        break;
      case 'pop':
        if (near(e.x, e.y)) FX.bubbles(e.x, e.y, 6, 60, 3);
        break;
      case 'rune':
        if (e.ok) { S_.pearl(false); FX.ring(e.x, e.y - 60, 10, 60, '#7dffb0', 0.4, 4); }
        else { S_.deny(); FX.shake(5); FX.text(e.x, e.y - 100, 'Wrong order!', { color: '#ff8a8a', size: 28, life: 1.3 }); }
        break;
      case 'plate':
        if (near(e.x, e.y)) { if (e.on) S_.click(); else S_.hover(); }
        break;
      case 'solve':
        S_.zoneClear();
        FX.ring(e.x, e.y, 20, 260, '#5fe8ff', 0.8, 8);
        FX.stars(e.x, e.y, 16, '#9ff2ff');
        FX.text(e.x, e.y - 70, 'SEAL BROKEN', { color: '#9ff2ff', size: 34, life: 1.8 });
        break;
      case 'key':
        S_.pearl(true);
        FX.stars(e.x, e.y, 18, '#9ff2ff');
        FX.text(e.x, e.y - 50, 'TIDE PEARL ' + e.n + ' / ' + S.keysNeed, { color: '#9ff2ff', size: 30, life: 1.8 });
        if (e.n === S.keysNeed) banner('THE WAY DOWN IS OPEN', 'Find the whirlpool, or hunt for the third pearl', 3.2, '#9ff2ff');
        break;
      case 'trial':
        if (e.on) { banner('FEEDING TRIAL', 'Eat ' + e.need + ' before the bell falls silent', 2.6, '#ffd23f'); S_.riptide(); }
        else if (e.ok) FX.text(e.x, e.y - 90, 'Trial passed!', { color: '#7dffb0', size: 32, life: 1.6 });
        else { FX.text(e.x, e.y - 90, 'The bell falls silent...', { color: '#ffb3b3', size: 26, life: 1.8 }); S_.deny(); }
        break;
      case 'carry':
        if (mine) hint('Carry it to the altar. No dashing, and the hunters want it too.', 4);
        S_.pearl(false);
        break;
      case 'chestHit':
        if (near(e.x, e.y)) { S_.click(); FX.sparks(e.x, e.y - 10, 6, '#ffe45e', 160); }
        break;
      case 'chest':
        S_.power();
        FX.stars(e.x, e.y, 20, '#ffe45e');
        FX.ring(e.x, e.y, 10, 150, '#ffe45e', 0.5, 6);
        break;
      case 'choice':
        if (mine) showChoice(e.opts);
        break;
      case 'relic': {
        const def = DS.relic(e.r);
        if (P && !S.host) DS.addRelic(P, e.r);
        if (P && def) { FX.text(P.x, P.y - P.L - 20, def.name, { color: def.color, size: 26, life: 1.6 }); FX.stars(P.x, P.y, 8, def.color); }
        if (mine) { S_.buy(); closeOverlay('choice'); }
        break;
      }
      case 'pearl':
        if (near(e.x, e.y)) { S_.pearl(!!e.dark); FX.text(e.x, e.y - 16, '+' + e.n, { color: '#ffe9f3', size: 20, life: 0.9 }); FX.sparks(e.x, e.y, 6, '#ffffff', 150); }
        break;
      case 'say':
        if (mine) hint(e.s, 3);
        break;
      case 'obj':
        if (!S.host && !S.byId.has(e.o.id)) { const o = Object.assign({ b: 0, c: 0 }, e.o); S.objs.push(o); S.byId.set(o.id, o); }
        break;
      case 'del':
        if (!S.host) { const i = S.objs.findIndex((o) => o.id === e.id); if (i >= 0) S.objs.splice(i, 1); S.byId.delete(e.id); }
        break;
      case 'portal':
        S_.riptide();
        break;
      case 'bossHit':
        FX.shake(18);
        FX.flash('#ffffff', 0.45, 0.5);
        S_.chomp(5, 8);
        FX.stars(e.x, e.y, 20, '#ffca28');
        if (e.hp > 0) banner('CRUNCH!', e.hp + (e.hp === 1 ? ' bite' : ' bites') + ' to go. It roars: everyone shrinks!', 3, '#ffca28');
        break;
      case 'bossDown':
        FX.shake(24);
        FX.flash('#ffffff', 0.6, 0.8);
        FX.chomp(e.x, e.y, e.c, 6);
        for (let i = 0; i < 4; i++) FX.ring(e.x, e.y, 20, 200 + i * 120, '#ffca28', 0.7 + i * 0.15, 10);
        S_.zoneClear();
        banner('BOSS DEVOURED', 'Claim the chest, then take the whirlpool', 3.4, '#ffe45e');
        break;
      case 'clear':
        S_.zoneClear();
        break;
      case 'over':
        S_.gameover();
        break;
    }
  }

  /* ------------------------------------------------------------------ run flow */
  function myName() {
    const sv = Save.data;
    if (!sv.name) { sv.name = 'Fish' + Math.floor(10 + Math.random() * 90); Save.save(); }
    return sv.name;
  }
  function enterFloor() {
    const S = DN.S, me = DN.me;
    FX.clear();
    hintQ = [];
    DN.ui.hint = null;
    DN.phase = 'play';
    DN.paused = false;
    DN.active = true;
    endT = 0;
    lastRoom = -2;
    overlay = null;
    const g = G();
    g.state = 'laby';
    g.cam.x = me.x;
    g.cam.y = me.y;
    g.cam.zoom = ZOOM[1] * zf();
    DN.ui.growShown = 0;
    In.clear();
    UI.hideAll();
    UI.fade(false);
    document.body.classList.add('playing');
    Au.music.start(S.biome.music, S.map.seed + S.floor);
    Au.music.rip = false;
    Au.setMuffled(false);
    banner(S.map.boss ? 'FLOOR ' + S.floor + '  ·  THE LAIR' : 'FLOOR ' + S.floor, S.biome.name + (S.map.boss ? '. Something huge lives here.' : ''), 3, S.map.boss ? '#ffca28' : '#ffffff');
  }
  const zf = () => U.clamp(G().view.w / 1280, 0.86, 1.05);

  function startFloor() {
    const run = DN.run;
    U.reseed((run.seed + run.floor * 7919) >>> 0);
    const S = (DN.S = DS.create(run, DN.players));
    if (DN.role === 'host') {
      Net.playing = true;
      const shop = [];
      for (const o of S.objs) if (o.k === 'shopitem') shop[o.slot] = o.relic;
      Net.broadcast({
        t: 'floor', seed: run.seed, floor: run.floor, n: DN.players.length, score: run.score, pearls: run.pearls, need: S.need, shop,
        players: DN.players.map((P) => ({ id: P.id, name: P.name, hero: P.heroId, slot: P.slot, relics: P.relics, hp: P.hp, maxHp: P.maxHp, x: Math.round(P.x), y: Math.round(P.y), tp: P.tp })),
      });
    }
    enterFloor();
  }
  DN.begin = function () {
    Au.init();
    const lobby = DN.role === 'solo' ? [{ id: 1, name: myName(), hero: Save.data.hero }] : Net.lobby;
    const myId = DN.role === 'solo' ? 1 : Net.myId;
    DN.players = lobby.map((p, i) => {
      const P = DS.newPlayer(p.id, p.name, p.hero);
      P.slot = i;
      P.remote = p.id !== myId;
      P.local = !P.remote;
      return P;
    });
    DN.me = DN.players.find((p) => p.local);
    DN.run = { seed: (Math.random() * 2 ** 31) | 0, floor: 1, score: 0, pearls: 0, maxChain: 0, eaten: 0, hits: 0, bosses: 0, hinted: {}, t: 0 };
    DN.ui.scoreShown = 0;
    Save.data.stats.runs++;
    UI.fade(true, startFloor);
  };

  function summaryData() {
    const S = DN.S, run = DN.run;
    const bonus = Math.round(1000 * S.floor * S.diff.score / 50) * 50;
    const greedy = S.keys >= 3 ? 10 : 0;
    return { floor: S.floor, name: S.biome.name, bonus, pearls: 3 + S.floor + greedy, greedy, keys: S.keys, boss: S.map.boss, score: run.score + bonus };
  }
  function floorDone() {
    const run = DN.run, sum = summaryData();
    DN.phase = 'summary';
    run.score += sum.bonus;
    run.pearls += sum.pearls;
    for (const P of DN.players) { if (P.ko) { P.ko = false; P.hp = 1; } else P.hp = Math.min(P.maxHp, P.hp + 1); P.choice = null; P.busy = false; }
    sum.total = run.pearls;
    sum.score = run.score;
    if (DN.role === 'host') Net.broadcast({ t: 'sum', sum });
    showSummary(sum);
  }
  function nextFloor() {
    DN.run.floor++;
    UI.hideAll();
    UI.fade(true, startFloor);
  }
  function bank(info) {
    const sv = Save.data;
    Save.addPearls(info.pearls);
    Save.addScore('laby', { score: info.score, zone: info.floor, hero: sv.hero, date: U.todayKey(), n: info.n });
    sv.stats.labyBest = Math.max(sv.stats.labyBest || 0, info.floor);
    Save.flush();
  }
  function gameOver() {
    const run = DN.run;
    DN.phase = 'over';
    const info = { floor: run.floor, score: run.score, pearls: run.pearls + run.floor * 2, eaten: run.eaten, chain: run.maxChain, bosses: run.bosses, n: DN.players.length };
    if (DN.role === 'host') { Net.broadcast({ t: 'over', info }); Net.playing = false; }
    bank(info);
    showOver(info);
  }
  DN.stop = function (msg) {
    if (!DN.active && !Net.role) { UI.showMenu(); return; }
    const was = DN.active;
    DN.active = false;
    DN.S = null;
    Net.leave();
    overlay = null;
    document.body.classList.remove('playing');
    if (was) G().toMenu();
    else UI.showMenu();
    if (msg) UI.toast(msg, '', 'wave');
  };
  DN.togglePause = function () {
    if (!DN.active || DN.phase !== 'play') return;
    if (overlay === 'pause') { closeOverlay('pause'); return; }
    if (overlay) return;
    DN.paused = true;
    showPause();
  };

  /* ------------------------------------------------------------------ per-frame */
  DN.frame = function (dt, ctx) {
    const g = G(), S = DN.S, me = DN.me;
    In.poll();
    if (In.consumePause()) DN.togglePause();
    g.time += dt;
    if (!S || !me) return;
    const frozen = DN.phase !== 'play' || (DN.paused && DN.role === 'solo');
    if (alertCd > 0) alertCd -= dt;
    if (!frozen) {
      const inp = { dash: false, ability: false };
      if (overlay) In.clear();
      else {
        inp.dash = In.consumeDash();
        inp.ability = In.consumeAbility();
      }
      In.clear();
      if (S.bot) Object.assign(inp, DN.botThink(S, me));
      else if (In.mode === 'mouse') {
        if (In.hasPointer && !overlay) { const wp = g.screenToWorld(In.px, In.py); inp.mouse = true; inp.tx = wp.x; inp.ty = wp.y; }
      } else { inp.vx = In.vx; inp.vy = In.vy; }
      const out = DS.stepLocal(S, me, inp, dt);
      if (out.dash) { S_.dash(); FX.bubbles(me.x - me.ddx * me.L * 0.3, me.y, 7, 70, 3.5); }
      if (out.bump && me.hintT <= 0) { me.hintT = 3; hint(out.bump === 'squeeze' ? 'Too big to squeeze through. Find a shrinking sponge, or stay small.' : 'Too small to push this open. Eat and grow first.', 3.5); }
      if (S.host) {
        if (out.ab) DS.ability(S, me);
        DS.update(S, dt);
        const evs = S.events;
        S.events = [];
        for (const e of evs) onEvent(e);
        Net.hostTick(S, dt, evs);
        DN.run.t += dt;
      } else {
        S.t += dt;
        me.room = DG.roomAt(S.map, me.x, me.y);
        Net.smooth(S, dt, me.id);
        Net.guestTick(me, dt);
      }
      // a line about each new kind of room, once per run
      if (me.room !== lastRoom && me.room >= 0) {
        lastRoom = me.room;
        const r = S.map.rooms[me.room], seen = DN.run.hinted || (DN.run.hinted = {});
        if (!seen[r.type] && !r.solved && HINTS[r.type] && !(r.type === 'start' && S.floor > 1)) { seen[r.type] = 1; hint(HINTS[r.type], 5.5); }
      }
    }
    FX.update(dt);
    // camera
    const c = g.cam, v = g.view, m = S.map;
    c.zoom = U.damp(c.zoom, ZOOM[me.rank] * zf(), 2.2, dt);
    c.x = U.damp(c.x, me.x + me.vx * 0.2, 5, dt);
    c.y = U.damp(c.y, me.y + me.vy * 0.16, 5, dt);
    const hw = v.w / 2 / c.zoom, hh = v.h / 2 / c.zoom;
    c.x = m.W < hw * 2 ? m.W / 2 : U.clamp(c.x, hw, m.W - hw);
    c.y = m.H < hh * 2 ? m.H / 2 : U.clamp(c.y, hh, m.H - hh);
    // tweens and messages
    const ui = DN.ui;
    ui.scoreShown = S.run.score - ui.scoreShown < 3 ? S.run.score : U.damp(ui.scoreShown, S.run.score, 9, dt);
    ui.growShown = U.damp(ui.growShown, me.growth / Math.max(1, S.need[Math.min(3, me.rank)]), 8, dt);
    if (ui.banner) ui.banner.t += dt;
    if (ui.hint) { ui.hint.t += dt; if (ui.hint.t >= ui.hint.dur) ui.hint = null; }
    else if (hintQ.length) ui.hint = hintQ.shift();
    Au.music.tgt = U.clamp(0.25 + GS.World.chainMult(me.chain) * 0.07 + (S.boss && S.boss.alive ? 0.4 : 0) + (S.trial ? 0.3 : 0), 0, 1);
    Au.music.danger = 0;

    DR.draw(ctx, S, me, c, v, g.time);
    DR.hud(ctx, S, me, v, g.time, ui);

    if (S.host && DN.phase === 'play') {
      if (S.cleared || S.over) { endT += dt; if (endT > 1.5) (S.over ? gameOver : floorDone)(); }
    }
  };
  /* test autopilot: eat what it can, keep away from what it cannot */
  DN.botThink = function (S, me) {
    let ax = 0, ay = 0, best = null, bd = 1e9, dash = false;
    for (const f of S.fish) {
      if (!f.alive) continue;
      const dx = f.x - me.x, dy = f.y - me.y, d = Math.hypot(dx, dy) || 1;
      if (DS.isThreat(S, f, me)) { if (d < 300) { ax -= (dx / d) * (1 - d / 300) * 8; ay -= (dy / d) * (1 - d / 300) * 8; if (d < 110) dash = Math.random() < 0.2; } }
      else if (DS.isFood(S, f, me) && d < bd && f.room === me.room) { bd = d; best = f; }
    }
    if (best) { ax += ((best.x - me.x) / bd) * 2; ay += ((best.y - me.y) / bd) * 2; }
    const d = Math.hypot(ax, ay) || 1;
    return { vx: ax / d, vy: ay / d, dash };
  };

  /* ------------------------------------------------------------------ overlays */
  const el = (t, c, h) => UI.el(t, c, h), add = function () { return UI.add.apply(null, arguments); };
  function closeOverlay(kind) {
    if (overlay !== kind) return;
    overlay = null;
    DN.paused = false;
    UI.hideAll();
    In.clear();
  }
  function showChoice(opts) {
    const me = DN.me;
    overlay = 'choice';
    const w = el('div', 'page center');
    add(w, el('div', 'kicker', 'THE CHEST OPENS'), el('h2', 'solo', 'Choose a relic'));
    const row = el('div', 'mutcards');
    let picked = false;
    opts.forEach((id, i) => {
      const m = DS.relic(id), have = me.r(id);
      const c = el('button', 'mutcard');
      c.type = 'button';
      c.style.setProperty('--c', m.color);
      c.style.animationDelay = i * 90 + 'ms';
      add(c, UI.badge(m.glyph, m.color, 7), el('b', '', m.name), el('span', '', m.desc), el('em', '', have ? 'Level ' + (have + 1) + ' of ' + m.max : m.max > 1 ? 'Stacks to ' + m.max : 'Unique'));
      c.addEventListener('click', () => {
        if (picked) return;
        picked = true;
        c.classList.add('picked');
        if (DN.S.host) DS.pick(DN.S, me, id);
        else Net.sendHost({ t: 'pick', r: id });
      });
      row.appendChild(c);
    });
    add(w, row);
    if (DN.players.length > 1) add(w, el('div', 'sub', 'Everyone picks their own. The cave does not wait: you are safe in your bubble for now.'));
    UI.show(w, 'dim');
    if (DN.S.bot) setTimeout(() => row.firstChild.click(), 150);
  }
  function relicRow(P) {
    const row = el('div', 'mutrow');
    for (const id in P.relics) {
      const m = DS.relic(id);
      const d = el('div', 'mutchip');
      d.title = m.desc;
      add(d, UI.badge(m.glyph, m.color, 3.2), el('span', '', m.name + (P.relics[id] > 1 ? ' ×' + P.relics[id] : '')));
      row.appendChild(d);
    }
    return row.children.length ? row : null;
  }
  function showSummary(sum) {
    const g = G();
    g.feat('laby1');
    if (sum.boss) g.feat('labyboss');
    if (sum.floor >= 6) g.feat('laby6');
    if (sum.greedy) g.feat('labykeys');
    if (DN.players.length > 1) g.feat('coop');
    overlay = 'summary';
    DN.phase = 'summary';
    const w = el('div', 'page narrow center');
    add(w, el('div', 'kicker', 'FLOOR ' + sum.floor + ' CLEARED'), el('h2', 'solo', sum.boss ? 'The lair is yours' : sum.name));
    const p = el('div', 'panel tally');
    const rows = [['Floor bonus', '+' + U.fmt(sum.bonus)], ['Tide pearls found', sum.keys + (sum.greedy ? ' (all three!)' : '')], ['Pearls', '+' + sum.pearls + '  (' + sum.total + ' banked for the hermit)'], ['Score', U.fmt(sum.score)]];
    if (sum.boss) rows.splice(1, 1);
    rows.forEach((r) => p.appendChild(el('div', 'tally-row in', '<span>' + r[0] + '</span><b>' + r[1] + '</b>')));
    add(w, p, el('div', 'sub', 'Everyone heals one heart. Your size resets: every floor has a new food chain.'));
    if (DN.role === 'guest') add(w, el('div', 'hi', 'Waiting for the host to dive…'));
    else {
      let go = false;
      const b = UI.btn('Descend to floor ' + (sum.floor + 1), 'primary big', () => { if (!go) { go = true; nextFloor(); } });
      add(w, b);
      if (DN.S.bot) setTimeout(() => b.click(), 200);
    }
    const rr = relicRow(DN.me);
    if (rr) add(w, rr);
    UI.show(w, 'dim');
  }
  function showOver(info) {
    overlay = 'over';
    DN.phase = 'over';
    Au.setMuffled(true);
    const w = el('div', 'page narrow center');
    add(w, el('div', 'kicker', 'THE LABYRINTH'), el('h2', 'solo', 'Swallowed on floor ' + info.floor), el('div', 'bigscore', U.fmt(info.score)));
    const st = el('div', 'panel statgrid');
    const s = (k, v) => add(st, el('div', '', '<b>' + v + '</b><span>' + k + '</span>'));
    s('floor reached', info.floor);
    s('eaten', U.fmt(info.eaten));
    s('best chain', info.chain);
    s('bosses devoured', info.bosses);
    s('divers', info.n);
    s('pearls banked', info.pearls);
    add(w, st);
    const row = el('div', 'row');
    if (DN.role !== 'guest') add(row, UI.btn(DN.role === 'host' ? 'Dive again together' : 'Dive again', 'primary big', () => DN.begin()));
    else add(w, el('div', 'sub', 'The host can start another dive.'));
    add(row, UI.btn('Leave', 'big', () => DN.stop()));
    add(w, row);
    const rr = relicRow(DN.me);
    if (rr) add(w, rr);
    UI.show(w, 'dim');
  }
  function showPause() {
    overlay = 'pause';
    const w = el('div', 'page narrow center');
    add(w, el('h2', 'solo', DN.role === 'solo' ? 'Paused' : 'Menu'));
    if (DN.role !== 'solo') add(w, el('div', 'sub', 'The cave does not pause for a team. Room code: ' + Net.code));
    add(w, UI.btn('Resume', 'primary big', () => closeOverlay('pause')));
    const rr = relicRow(DN.me);
    if (rr) add(w, el('h3', '', 'Relics'), rr);
    let armed = false;
    const q = UI.btn('Leave the labyrinth', 'small ghost', () => {
      if (!armed) { armed = true; q.innerHTML = 'Really leave? Pearls so far are kept.'; return; }
      if (DN.run && DN.phase === 'play' && DN.role !== 'guest') Save.addPearls(DN.run.pearls);
      DN.stop();
    });
    add(w, q);
    UI.show(w, 'dim');
  }

  /* ------------------------------------------------------------------ hub and lobby */
  DN.hub = function (prefill) {
    const sv = Save.data;
    const w = el('div', 'page narrow');
    add(w, UI.header('The Labyrinth'));
    const intro = el('div', 'panel laby-intro');
    add(intro, el('p', '', 'Under the trench the caves go on forever. Every floor is a new maze of caverns: feeding grounds, sealed vaults, hungry guardians. Eat to grow, break the seals to win <b>tide pearls</b>, and take the whirlpool down. Relics you find stay with you until something eats you.'));
    add(intro, el('p', 'sub', 'One to four divers. Every third floor is a lair.' + (sv.stats.labyBest ? ' Your deepest: floor ' + sv.stats.labyBest + '.' : '')));
    add(w, intro);
    const nameRow = el('label', 'panel set-row', '<span>Your name</span>');
    const name = el('input', 'textin');
    name.type = 'text';
    name.maxLength = 14;
    name.value = myName();
    name.addEventListener('input', () => { sv.name = name.value.replace(/[<>&]/g, '').slice(0, 14) || 'Fish'; Save.save(); });
    nameRow.appendChild(name);
    add(w, nameRow);
    const modes = el('div', 'modes two');
    add(modes,
      UI.btn('<b>Dive alone</b><span>Just you and the dark.</span>', 'primary big', () => { DN.role = 'solo'; DN.begin(); }),
      UI.btn('<b>Host a dive</b><span>Get a room code for your friends.</span>', 'big', () => {
        status.textContent = 'Opening a room…';
        Net.host(() => { DN.role = 'host'; DN.lobby(); }, (e) => { status.textContent = e; });
      }));
    add(w, modes);
    const join = el('div', 'panel set-row', '<span>Join with a code</span>');
    const code = el('input', 'textin code');
    code.type = 'text';
    code.maxLength = 5;
    code.placeholder = 'ABCDE';
    code.value = prefill || '';
    const go = UI.btn('Join', 'small primary', () => {
      if (code.value.trim().length < 5) { status.textContent = 'Room codes are five letters.'; return; }
      status.textContent = 'Looking for that room…';
      Net.join(code.value, () => { DN.role = 'guest'; DN.lobby(); }, (e) => { status.textContent = e; });
    });
    const box = el('div', 'row');
    add(box, code, go);
    join.appendChild(box);
    const status = el('div', 'sub status', Net.kind === 'bc' ? 'Test transport: tabs of this browser only.' : 'Friends connect straight to the host\'s browser.');
    add(w, join, status);
    UI.show(w);
    if (prefill) go.click();
  };
  DN.lobby = function () {
    const w = el('div', 'page narrow center');
    const host = DN.role === 'host';
    add(w, el('div', 'kicker', 'ROOM CODE'), el('div', 'roomcode', Net.code));
    const link = location.origin + location.pathname + '?room=' + Net.code + (Net.kind === 'bc' ? '&net=bc' : '');
    const cp = UI.btn('Copy invite link', 'small', () => {
      const done = () => { cp.innerHTML = 'Copied!'; setTimeout(() => (cp.innerHTML = 'Copy invite link'), 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(link).then(done, done);
    });
    add(w, cp);
    const list = el('div', 'panel lobbylist');
    Net.lobby.forEach((p, i) => {
      const h = D.heroById(p.hero);
      const r = el('div', 'lobbyrow');
      add(r, UI.portrait(h.art, 'h' + h.id, 70, 44), el('div', '', '<b style="color:' + DR.PCOL[i % 4] + '">' + p.name + '</b><span>' + h.name + ' · ' + h.ability.name + (p.host ? ' · host' : '') + (p.id === Net.myId ? ' · you' : '') + '</span>'));
      list.appendChild(r);
    });
    for (let i = Net.lobby.length; i < Net.MAX; i++) list.appendChild(el('div', 'lobbyrow empty', '<span>waiting for a diver…</span>'));
    add(w, list);
    if (host) add(w, UI.btn('<b>Start the dive</b><span>' + Net.lobby.length + (Net.lobby.length === 1 ? ' diver' : ' divers') + '</span>', 'primary big', () => DN.begin()));
    else add(w, el('div', 'hi', 'Waiting for the host to start…'));
    add(w, UI.btn('Leave', 'small ghost', () => { Net.leave(); DN.hub(); }));
    UI.show(w);
    DN.inLobby = true;
  };

  /* ------------------------------------------------------------------ wiring */
  Net.on('lobby', () => { if (DN.inLobby && !DN.active) DN.lobby(); });
  Net.on('left', (pid) => {
    const P = player(pid);
    if (!DN.active || !P) return;
    UI.toast(P.name + ' left the dive', '', 'wave');
    if (P.carry && DN.S) { const o = DN.S.byId.get(P.carry); if (o) { o.a = 0; o.b = 2; o.c = 10; } }
    DN.players.splice(DN.players.indexOf(P), 1);
    if (DN.S && DN.S.players.every((q) => q.ko)) DN.S.over = true;
  });
  Net.on('lost', (why) => { DN.inLobby = false; if (DN.active) DN.stop(why); else { DN.hub(); UI.toast(why, '', 'wave'); } });
  Net.on('g:i', (pid, m) => { const P = player(pid); if (P && DN.S && DN.S.host && DN.phase === 'play') Net.applyInput(DN.S, P, m); });
  Net.on('g:pick', (pid, m) => { const P = player(pid); if (P && DN.S && DN.S.host) DS.pick(DN.S, P, String(m.r)); });
  Net.on('h:floor', (m) => {
    DN.role = 'guest';
    DN.inLobby = false;
    DN.players = m.players.map((p) => {
      const P = DS.newPlayer(p.id, p.name, p.hero);
      P.slot = p.slot;
      for (const k in p.relics) for (let i = 0; i < p.relics[k]; i++) DS.addRelic(P, k);
      P.hp = p.hp;
      P.maxHp = p.maxHp;
      P.x = p.x;
      P.y = p.y;
      P.tp = p.tp;
      P.inv = 3;
      P.local = p.id === Net.myId;
      return P;
    });
    DN.me = DN.players.find((p) => p.local);
    const hinted = (DN.run && m.floor > 1 && DN.run.hinted) || {};
    if (m.floor === 1) DN.ui.scoreShown = 0;
    DN.S = Net.makeView(m, DN.players);
    DN.run = DN.S.run;
    DN.run.hinted = hinted;
    UI.fade(true, enterFloor);
  });
  Net.on('h:s', (m) => {
    if (!DN.S || DN.S.host || DN.phase !== 'play' || !DN.active) return;
    for (const e of Net.applySnap(DN.S, m, DN.me.id)) onEvent(e);
  });
  Net.on('h:sum', (m) => { if (DN.active) showSummary(m.sum); });
  Net.on('h:over', (m) => { if (DN.active) { bank(m.info); showOver(m.info); } });

  DN.init = function () {
    const room = new URLSearchParams(location.search).get('room');
    if (room) setTimeout(() => DN.hub(room.toUpperCase().slice(0, 5)), 300);
  };
})();
