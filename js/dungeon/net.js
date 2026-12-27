/* Feeding Mania 5 — Labyrinth networking.
   One player hosts and runs the simulation; up to three friends join with a room code.
   Browsers connect directly to each other over WebRTC (PeerJS); the PeerJS broker is only used to find the host.
   Each client moves its own fish; the host decides everything else and streams snapshots. */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U, D = GS.Data, DS = GS.DSim, DG = GS.DGen;
  const RL = D.RANK_L;
  const Net = (GS.Net = { role: null, code: '', myId: 1, lobby: [], conns: new Map(), status: '', MAX: 4 });
  const ST = ['cruise', 'alert', 'chase', 'wind', 'lunge', 'tired', 'flee'];
  const SPID = Object.keys(D.SPECIES);
  const handlers = {};
  Net.on = (t, fn) => { handlers[t] = fn; };
  const emit = (t, a, b) => { if (handlers[t]) handlers[t](a, b); };
  const params = new URLSearchParams(location.search);
  Net.kind = params.get('net') === 'bc' ? 'bc' : 'peer';

  /* ------------------------------------------------------------ transports */
  /* BroadcastChannel: tabs of the same browser. Used for testing and couch setups. */
  function bcHost(code, onConn, onReady) {
    const ch = new BroadcastChannel('fm5-' + code);
    const conns = new Map();
    ch.onmessage = (e) => {
      const m = e.data;
      if (m.to !== 'host') return;
      let c = conns.get(m.from);
      if (m.open) {
        c = { id: m.from, send: (d) => ch.postMessage({ to: m.from, d }), close: () => { ch.postMessage({ to: m.from, bye: 1 }); conns.delete(m.from); } };
        conns.set(m.from, c);
        ch.postMessage({ to: m.from, ack: 1 });
        onConn(c);
      } else if (c && m.bye) { conns.delete(m.from); c.onclose && c.onclose(); }
      else if (c && c.ondata) c.ondata(m.d);
    };
    setTimeout(onReady, 0);
    return { close: () => { for (const c of conns.values()) c.close(); ch.close(); } };
  }
  function bcJoin(code, onOpen, onFail) {
    const ch = new BroadcastChannel('fm5-' + code);
    const me = 'g' + Math.random().toString(36).slice(2, 9);
    let open = false;
    const c = { id: 'host', send: (d) => ch.postMessage({ to: 'host', from: me, d }), close: () => { ch.postMessage({ to: 'host', from: me, bye: 1 }); ch.close(); } };
    ch.onmessage = (e) => {
      const m = e.data;
      if (m.to !== me) return;
      if (m.ack) { open = true; onOpen(c); }
      else if (m.bye) c.onclose && c.onclose();
      else if (c.ondata) c.ondata(m.d);
    };
    ch.postMessage({ to: 'host', from: me, open: 1 });
    setTimeout(() => { if (!open) { ch.close(); onFail('No game found with that code.'); } }, 2500);
    return c;
  }
  let peerLib = null;
  function loadPeer(cb, fail) {
    if (window.Peer) return cb();
    if (!peerLib) {
      peerLib = document.createElement('script');
      peerLib.src = 'assets/vendor/peerjs.min.js';
      document.head.appendChild(peerLib);
    }
    peerLib.addEventListener('load', cb);
    peerLib.addEventListener('error', () => fail('Could not load the networking library.'));
  }
  function peerOpts() {
    const o = { debug: 0 };
    const custom = params.get('peer'); // e.g. ?peer=localhost:9000 for a self-hosted broker
    if (custom) {
      const [h, p] = custom.split(':');
      o.host = h;
      o.port = +p || 9000;
      o.path = '/';
      o.secure = location.protocol === 'https:';
    }
    return o;
  }
  function wrap(conn) {
    const c = { id: conn.peer, send: (d) => { if (conn.open) conn.send(d); }, close: () => conn.close() };
    conn.on('data', (d) => c.ondata && c.ondata(d));
    conn.on('close', () => c.onclose && c.onclose());
    conn.on('error', () => c.onclose && c.onclose());
    return c;
  }
  function peerHost(code, onConn, onReady, onFail) {
    let peer = null;
    loadPeer(() => {
      peer = new window.Peer('fm5-' + code, peerOpts());
      peer.on('open', onReady);
      peer.on('connection', (conn) => conn.on('open', () => onConn(wrap(conn))));
      peer.on('error', (e) => onFail(e.type === 'unavailable-id' ? 'That room code is taken. Try again.' : 'Could not reach the matchmaking server (' + e.type + ').'));
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* ignore */ } });
    }, onFail);
    return { close: () => peer && peer.destroy() };
  }
  function peerJoin(code, onOpen, onFail) {
    const c = { close: () => {} };
    loadPeer(() => {
      const peer = new window.Peer(undefined, peerOpts());
      let done = false;
      peer.on('open', () => {
        const conn = peer.connect('fm5-' + code, { serialization: 'json' });
        const w = wrap(conn);
        c.send = w.send;
        c.close = () => peer.destroy();
        w.ondata = (d) => c.ondata && c.ondata(d);
        w.onclose = () => c.onclose && c.onclose();
        conn.on('open', () => { done = true; onOpen(c); });
        setTimeout(() => { if (!done) { peer.destroy(); onFail('Could not connect. Check the code, or the host\'s network may be blocking direct connections.'); } }, 12000);
      });
      peer.on('error', (e) => { if (!done) { done = true; onFail(e.type === 'peer-unavailable' ? 'No game found with that code.' : 'Connection failed (' + e.type + ').'); } });
    }, onFail);
    return c;
  }

  /* ------------------------------------------------------------ lobby */
  let hostT = null, guestC = null, nextId = 2;
  function makeCode() {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    let s = '';
    for (let i = 0; i < 5; i++) s += abc[Math.floor(Math.random() * abc.length)];
    return s;
  }
  function me() {
    const sv = GS.Save.data;
    return { name: (sv.name || 'Fish').slice(0, 14), hero: sv.hero };
  }
  Net.leave = function () {
    if (hostT) { Net.broadcast({ t: 'bye' }); hostT.close(); }
    if (guestC) guestC.close();
    hostT = guestC = null;
    Net.conns.clear();
    Net.role = null;
    Net.lobby = [];
    Net.code = '';
    Net.playing = false;
  };
  Net.host = function (done, fail) {
    Net.leave();
    const code = makeCode();
    Net.status = 'Opening room…';
    const onConn = (c) => {
      c.ondata = (m) => hostMsg(c, m);
      c.onclose = () => dropGuest(c);
    };
    const ready = () => {
      Net.role = 'host';
      Net.code = code;
      Net.myId = 1;
      nextId = 2;
      Net.lobby = [Object.assign({ id: 1, host: true }, me())];
      done();
    };
    hostT = Net.kind === 'bc' ? bcHost(code, onConn, ready) : peerHost(code, onConn, ready, (e) => { Net.leave(); fail(e); });
  };
  Net.join = function (code, done, fail) {
    Net.leave();
    code = code.toUpperCase().replace(/[^A-Z]/g, '');
    const open = (c) => {
      guestC = c;
      Net.lastHost = Date.now();
      Net.role = 'guest';
      Net.code = code;
      c.ondata = guestMsg;
      c.onclose = () => { if (Net.role === 'guest') { Net.leave(); emit('lost', 'The host left the game.'); } };
      Net.joinDone = done;
      Net.joinFail = fail;
      c.send(Object.assign({ t: 'hello' }, me()));
    };
    const f = (e) => { Net.leave(); fail(e); };
    if (Net.kind === 'bc') bcJoin(code, open, f);
    else peerJoin(code, open, f);
  };
  Net.broadcast = function (m) {
    for (const c of Net.conns.values()) c.send(m);
  };
  Net.sendHost = function (m) {
    if (guestC) guestC.send(m);
  };
  Net.sendTo = function (pid, m) {
    for (const c of Net.conns.values()) if (c.pid === pid) c.send(m);
  };
  function dropGuest(c) {
    if (!Net.conns.has(c.id)) return;
    Net.conns.delete(c.id);
    Net.lobby = Net.lobby.filter((p) => p.id !== c.pid);
    Net.broadcast({ t: 'lobby', players: Net.lobby });
    emit('left', c.pid);
    emit('lobby');
  }
  /* heartbeats: notice a closed tab or a dead connection even when the transport does not say so */
  setInterval(() => {
    const now = Date.now();
    if (Net.role === 'host') {
      Net.broadcast({ t: 'ping' });
      for (const c of Array.from(Net.conns.values())) if (now - (c.last || now) > 9000) { try { c.close(); } catch (e) { /* ignore */ } dropGuest(c); }
    } else if (Net.role === 'guest') {
      Net.sendHost({ t: 'pong' });
      if (Net.lastHost && now - Net.lastHost > 9000) { Net.leave(); emit('lost', 'Lost the connection to the host.'); }
    }
  }, 2000);
  window.addEventListener('pagehide', () => { if (Net.role) Net.leave(); });

  function hostMsg(c, m) {
    if (!m || !m.t) return;
    c.last = Date.now();
    if (m.t === 'pong') return;
    if (m.t === 'hello') {
      if (Net.playing) return c.send({ t: 'no', why: 'That game has already started.' });
      if (Net.lobby.length >= Net.MAX) return c.send({ t: 'no', why: 'That game is full.' });
      c.pid = nextId++;
      c.last = Date.now();
      Net.conns.set(c.id, c);
      Net.lobby.push({ id: c.pid, name: String(m.name || 'Fish').slice(0, 14), hero: D.heroById(m.hero).id });
      c.send({ t: 'welcome', id: c.pid, players: Net.lobby });
      Net.broadcast({ t: 'lobby', players: Net.lobby });
      emit('lobby');
      return;
    }
    if (!c.pid) return;
    emit('g:' + m.t, c.pid, m);
  }
  function guestMsg(m) {
    if (!m || !m.t) return;
    Net.lastHost = Date.now();
    if (m.t === 'ping') return;
    if (m.t === 'welcome') {
      Net.myId = m.id;
      Net.lobby = m.players;
      Net.joinDone && Net.joinDone();
      Net.joinDone = null;
    } else if (m.t === 'no') {
      const f = Net.joinFail;
      Net.leave();
      f && f(m.why);
    } else if (m.t === 'lobby') {
      Net.lobby = m.players;
      emit('lobby');
    } else if (m.t === 'bye') {
      Net.leave();
      emit('lost', 'The host ended the game.');
    } else emit('h:' + m.t, m);
  }

  /* ------------------------------------------------------------ snapshots */
  const F = DS.FLAG;
  function pFlags(P) {
    return (P.ko ? F.ko : 0) | (P.inv > 0 ? F.inv : 0) | (P.shield ? F.shield : 0) | (P.balloonT > 0 ? F.balloon : 0) | (P.chargeT > 0 ? F.charge : 0) | (P.hiddenT > 0 ? F.hidden : 0) |
      (P.lureT > 0 ? F.lure : 0) | (P.dashT > 0 ? F.dash : 0) | (P.mouthT > 0 ? F.mouth : 0) | (P.stun > 0 ? F.stun : 0) | (P.busy ? F.busy : 0) | (P.windT > 0 ? F.wind : 0);
  }
  let seq = 0, sendAcc = 0;
  const queues = new Map(); // events waiting per guest
  /* host: call every frame after the simulation step */
  Net.hostTick = function (S, dt, events) {
    if (Net.role !== 'host' || !Net.conns.size) return;
    for (const c of Net.conns.values()) {
      let q = queues.get(c.pid);
      if (!q) queues.set(c.pid, (q = []));
      for (const e of events) if (!(e.k === 'choice' && e.id !== c.pid)) q.push(e);
    }
    sendAcc += dt;
    if (sendAcc < 1 / 15) return;
    sendAcc = 0;
    seq++;
    const r1 = (v) => Math.round(v);
    const p = S.players.map((P) => [P.id, r1(P.x), r1(P.y), r1(P.vx), r1(P.vy), P.dir, P.rank, P.growth, P.hp, P.maxHp, pFlags(P), P.chain, P.carry, P.tp || 0, r1(P.reviveT * 10), r1(P.pitch * 100)]);
    const o = [];
    for (const ob of S.objs) if (ob.k !== 'sponge' && ob.k !== 'socket' && ob.k !== 'merchant' && ob.k !== 'jelly') o.push([ob.id, r1(ob.x), r1(ob.y), ob.a, ob.b, ob.c]);
    let seen = 0, solved = 0;
    for (const r of S.map.rooms) { if (r.seen) seen |= 1 << r.i; if (r.solved) solved |= 1 << r.i; }
    for (const c of Net.conns.values()) {
      const P = S.players.find((q) => q.id === c.pid);
      if (!P) continue;
      const f = [];
      for (const fi of S.fish) {
        if (Math.abs(fi.x - P.x) > 1500 || Math.abs(fi.y - P.y) > 1100) continue;
        const bits = (fi.dir > 0 ? 1 : 0) | (ST.indexOf(fi.st) << 1) | (fi.mouthT > 0 ? 16 : 0) | (fi.stun > 0 ? 32 : 0) | (fi.vuln ? 64 : 0) | (fi.boss ? 128 : 0) | (fi.elite ? 256 : 0) | (fi.brute ? 512 : 0) | (fi.born < 0.4 ? 1024 : 0);
        f.push([fi.id, SPID.indexOf(fi.sp.id), r1(fi.x), r1(fi.y), bits, r1(fi.sc * 100), fi.rune, fi.hp, fi.room]);
      }
      const q = queues.get(c.pid) || [];
      c.send({ t: 's', q: seq, tm: +S.t.toFixed(2), k: [S.keys, S.run.pearls, S.run.score, S.cleared ? 1 : 0, S.over ? 1 : 0, S.bossDown ? 1 : 0, seen, solved], p, f, o, e: q.splice(0) });
    }
  };

  /* guest: build the mirrored world for a floor */
  Net.makeView = function (msg, players) {
    const map = DG.generate(msg.seed, msg.floor, msg.n);
    const S = {
      run: { seed: msg.seed, floor: msg.floor, score: msg.score, pearls: msg.pearls, maxChain: 0, eaten: 0 }, map, biome: map.biome, floor: msg.floor, t: 0,
      players, fish: [], fishById: new Map(), objs: map.objs, byId: new Map(), keys: 0, keysNeed: map.keysNeed, events: [], host: false,
      need: msg.need, cleared: false, over: false, bossDown: false, boss: null, lastQ: 0,
    };
    for (const o of S.objs) { S.byId.set(o.id, o); if (o.k === 'shopitem') o.relic = msg.shop[o.slot]; }
    return S;
  };
  /* guest: apply one snapshot. Returns the events it carried. */
  Net.applySnap = function (S, m, myId) {
    const now = performance.now();
    if (m.q > S.lastQ) {
      S.lastQ = m.q;
      S.t = m.tm;
      S.keys = m.k[0];
      S.run.pearls = m.k[1];
      S.run.score = m.k[2];
      S.cleared = !!m.k[3];
      S.over = !!m.k[4];
      S.bossDown = !!m.k[5];
      for (const r of S.map.rooms) { r.seen = !!(m.k[6] & (1 << r.i)); r.solved = !!(m.k[7] & (1 << r.i)); }
      for (const a of m.p) {
        const P = S.players.find((q) => q.id === a[0]);
        if (!P) continue;
        const fl = a[10];
        P.rank = a[6];
        P.growth = a[7];
        P.hp = a[8];
        P.maxHp = a[9];
        P.ko = !!(fl & F.ko);
        P.shield = !!(fl & F.shield);
        P.busy = !!(fl & F.busy);
        P.chain = a[11];
        P.carry = a[12];
        P.reviveT = a[14] / 10;
        if (P.id === myId) {
          if (fl & F.inv) P.inv = Math.max(P.inv, 0.15);
          if ((a[13] || 0) !== (P.tp || 0)) { P.tp = a[13]; P.x = a[1]; P.y = a[2]; P.vx = P.vy = 0; }
        } else {
          P.tx = a[1];
          P.ty = a[2];
          P.vx = a[3];
          P.vy = a[4];
          P.dir = a[5];
          P.pitch = a[15] / 100;
          if (P.x === 0 && P.y === 0) { P.x = a[1]; P.y = a[2]; }
          P.inv = fl & F.inv ? 0.2 : 0;
          P.balloonT = fl & F.balloon ? 0.2 : 0;
          P.chargeT = fl & F.charge ? 0.2 : 0;
          P.hiddenT = fl & F.hidden ? 0.2 : 0;
          P.lureT = fl & F.lure ? 0.2 : 0;
          P.dashT = fl & F.dash ? 0.1 : 0;
          P.mouthT = fl & F.mouth ? 0.15 : 0;
          P.stun = fl & F.stun ? 0.2 : 0;
        }
      }
      for (const a of m.f) {
        let f = S.fishById.get(a[0]);
        if (!f) {
          const sp = D.SPECIES[SPID[a[1]]];
          const sc = a[5] / 100, baseL = RL[sp.rank] * sp.sz, L = baseL * sc, art = sp.art;
          const thick = art.custom ? 0.19 : U.clamp(art.h * 0.5 * Math.max(art.tb, art.bb), 0.07, 0.36);
          f = { id: a[0], sp, rank: sp.rank, x: a[2], y: a[3], vx: 0, vy: 0, dir: 1, flip: a[4] & 1 ? 1 : -1, pitch: 0, phase: Math.random() * 6, L, baseL, sc, rad: Math.max(7, L * thick * 0.95), half: sp.eel ? L * 0.36 : L * Math.max(0, 0.36 - thick), st: 'cruise', mouthT: 0, stun: 0, alive: true, born: a[4] & 1024 ? 0 : 1, wig: Math.random() * 10, rune: a[6], hp: a[7], room: a[8] };
          S.fishById.set(f.id, f);
          S.fish.push(f);
        }
        const b = a[4];
        f.tx = a[2];
        f.ty = a[3];
        f.dir = b & 1 ? 1 : -1;
        f.st = ST[(b >> 1) & 7];
        f.mouthT = b & 16 ? 0.2 : 0;
        f.stun = b & 32 ? 0.2 : 0;
        f.vuln = !!(b & 64);
        f.boss = !!(b & 128);
        f.elite = !!(b & 256);
        f.brute = !!(b & 512);
        f.hp = a[7];
        f.seenAt = now;
        if (f.boss) S.boss = f;
      }
      for (const a of m.o) {
        const o = S.byId.get(a[0]);
        if (!o) continue;
        if (o.k === 'boulder' || o.k === 'cpearl' || o.k === 'heart' || o.k === 'lpearl') { o.tx = a[1]; o.ty = a[2]; if (o.tx0 == null) { o.tx0 = 1; o.x = a[1]; o.y = a[2]; } }
        o.a = a[3];
        o.b = a[4];
        o.c = a[5];
      }
    }
    return m.e || [];
  };
  /* guest: glide mirrored things toward where the host last said they were */
  Net.smooth = function (S, dt, myId) {
    const now = performance.now();
    for (let i = S.fish.length - 1; i >= 0; i--) {
      const f = S.fish[i];
      if (!f.alive || now - f.seenAt > 700) { S.fish.splice(i, 1); S.fishById.delete(f.id); continue; }
      const ox = f.x, oy = f.y;
      f.x = U.damp(f.x, f.tx, 13, dt);
      f.y = U.damp(f.y, f.ty, 13, dt);
      f.vx = (f.x - ox) / dt;
      f.vy = (f.y - oy) / dt;
      f.born += dt;
      f.phase += dt * (3.5 + Math.hypot(f.vx, f.vy) * 0.04) * (26 / Math.max(26, f.L * 0.45) + 0.45);
      f.flip = U.damp(f.flip, f.dir, 11, dt);
      f.pitch = U.damp(f.pitch, f.stun > 0 ? 0.35 : U.clamp(Math.atan2(f.vy, Math.abs(f.vx) + 30), -0.55, 0.55), 6, dt);
    }
    for (const P of S.players) {
      if (P.id === myId) continue;
      P.x = U.damp(P.x, P.tx == null ? P.x : P.tx, 16, dt);
      P.y = U.damp(P.y, P.ty == null ? P.y : P.ty, 16, dt);
      P.phase += dt * (5 + Math.hypot(P.vx, P.vy) * 0.035);
      P.L = D.PLAYER_L[P.rank];
      P.rad = P.L * 0.26;
      P.drawL = U.damp(P.drawL, P.L * (P.balloonT > 0 ? 1.45 : 1), 7, dt);
      P.flip = U.damp(P.flip, P.dir, 14, dt);
    }
    for (const o of S.objs) if (o.tx != null) { o.x = U.damp(o.x, o.tx, 14, dt); o.y = U.damp(o.y, o.ty, 14, dt); }
  };
  /* guest: report where my fish is */
  let inAcc = 0;
  Net.guestTick = function (P, dt) {
    inAcc += dt;
    if (inAcc < 1 / 20) return;
    inAcc = 0;
    Net.sendHost({ t: 'i', x: Math.round(P.x), y: Math.round(P.y), vx: Math.round(P.vx), vy: Math.round(P.vy), d: P.dir, pi: +P.pitch.toFixed(2), f: (P.dashT > 0 ? 1 : 0) | (P.stun > 0 ? 2 : 0), ab: P.abSeq });
  };
  /* host: a guest reported in */
  Net.applyInput = function (S, P, m) {
    if (typeof m.x !== 'number' || typeof m.y !== 'number') return;
    // ignore wild jumps (a guest cannot teleport across the cave)
    if (P.lastIn && Math.hypot(m.x - P.x, m.y - P.y) > 900) { P.tp = (P.tp || 0) + 1; return; }
    P.lastIn = 1;
    P.x = m.x;
    P.y = m.y;
    P.vx = m.vx || 0;
    P.vy = m.vy || 0;
    P.dir = m.d < 0 ? -1 : 1;
    P.pitch = U.clamp(+m.pi || 0, -1, 1);
    P.dashT = m.f & 1 ? 0.12 : 0;
    P.stun = m.f & 2 ? Math.max(P.stun, 0.12) : 0;
    if (m.ab > (P.abSeen || 0)) { P.abSeen = m.ab; DS.ability(S, P); }
  };
})();
