/* Feeding Mania 5 — Labyrinth: deterministic floor generator.
   Host and guests run this with the same seed and get the same caves, rooms and objects. */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U, D = GS.Data;
  const DG = (GS.DGen = { T: 48, CW: 23, CH: 15 });
  const PUZZLES = ['rune', 'plates', 'brute', 'escort', 'trial', 'guard'];
  DG.ROOM_NAMES = {
    start: 'Entry pool', exit: 'The way down', feast: 'Feeding ground', treasure: 'Treasure nook', shop: 'Hermit\'s stall', rest: 'Healing spring',
    rune: 'Rune feast', plates: 'Twin seals', brute: 'The heavy seal', escort: 'Pearl run', trial: 'Feeding trial', guard: 'Guardian\'s hoard', arena: 'The lair',
  };

  DG.generate = function (seed, floor, nPlayers) {
    const R = U.makeRng((seed ^ Math.imul(floor, 0x9e3779b1)) >>> 0);
    const T = DG.T, CW = DG.CW, CH = DG.CH;
    const boss = floor % 3 === 0;
    const biome = D.BIOMES[(floor - 1) % D.BIOMES.length];
    const GC = boss ? 3 : 4, GR = boss ? 1 : 3;
    const tw = GC * CW, th = GR * CH;
    const tiles = new Uint8Array(tw * th).fill(1);
    const cellRoom = new Int8Array(GC * GR).fill(-1);
    const rooms = [], edges = [];
    const addRoom = (gx, gy) => {
      const r = { i: rooms.length, gx, gy, links: [], type: 'feast', cx: (gx * CW + CW / 2) * T, cy: (gy * CH + CH / 2) * T, rx: 0, ry: 0, inner: [], pop: [], seen: false, solved: false };
      cellRoom[gy * GC + gx] = r.i;
      rooms.push(r);
      return r;
    };
    const link = (a, b) => {
      a.links.push(b.i);
      b.links.push(a.i);
      edges.push([a.i, b.i]);
    };

    // ---- layout: grow a tree of rooms over the grid
    if (boss) {
      const a = addRoom(0, 0), b = addRoom(1, 0), c = addRoom(2, 0);
      link(a, b);
      link(b, c);
      a.type = 'start';
      b.type = 'arena';
      c.type = 'exit';
    } else {
      addRoom(R.int(0, GC - 1), R.int(0, GR - 1));
      let guard = 0;
      while (rooms.length < 8 && guard++ < 500) {
        const r = R.pick(rooms);
        const dirs = R.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]);
        for (const d of dirs) {
          const gx = r.gx + d[0], gy = r.gy + d[1];
          if (gx < 0 || gy < 0 || gx >= GC || gy >= GR || cellRoom[gy * GC + gx] >= 0) continue;
          // prefer a branching cave over a single long tube
          if (r.links.length >= 3) continue;
          link(r, addRoom(gx, gy));
          break;
        }
      }
      // roles
      const dist = new Array(rooms.length).fill(-1);
      dist[0] = 0;
      const q = [0];
      while (q.length) {
        const i = q.shift();
        for (const j of rooms[i].links) if (dist[j] < 0) { dist[j] = dist[i] + 1; q.push(j); }
      }
      rooms[0].type = 'start';
      const leaves = rooms.filter((r) => r.i !== 0 && r.links.length === 1).sort((a, b) => dist[b.i] - dist[a.i]);
      const far = rooms.slice(1).sort((a, b) => dist[b.i] - dist[a.i]);
      const exit = leaves[0] || far[0];
      exit.type = 'exit';
      let treasure = leaves.find((r) => r !== exit);
      if (treasure) treasure.gated = true;
      else treasure = far.find((r) => r !== exit);
      treasure.type = 'treasure';
      const rest = R.shuffle(rooms.filter((r) => r.type === 'feast'));
      const puz = R.shuffle(PUZZLES.slice()).slice(0, 3);
      rest.forEach((r, k) => {
        if (k < 3) { r.type = puz[k]; r.key = true; }
        else if (k === 3) r.type = 'feast';
        else if (k === 4) r.type = floor % 2 === 0 ? 'shop' : 'rest';
      });
      // a couple of loops so the cave is not a pure tree (never through the treasure nook)
      let extra = 0;
      for (const a of rooms) for (const d of [[1, 0], [0, 1]]) {
        const gx = a.gx + d[0], gy = a.gy + d[1];
        if (gx >= GC || gy >= GR) continue;
        const bi = cellRoom[gy * GC + gx];
        if (bi < 0 || a.links.indexOf(bi) >= 0) continue;
        const b = rooms[bi];
        if (a.gated || b.gated || extra >= 2 || R() > 0.3) continue;
        link(a, b);
        extra++;
      }
    }

    // ---- carve caverns
    for (const r of rooms) {
      const big = r.type === 'arena';
      r.rx = (big ? 10 : R.range(7.6, 9.4)) * T;
      r.ry = (big ? 6.5 : R.range(4.9, 6.1)) * T;
      const p1 = R() * 6, p2 = R() * 6;
      const ox = r.gx * CW, oy = r.gy * CH;
      for (let ty = oy + 1; ty < oy + CH - 1; ty++) for (let tx = ox + 1; tx < ox + CW - 1; tx++) {
        const dx = ((tx + 0.5) * T - r.cx) / r.rx, dy = ((ty + 0.5) * T - r.cy) / r.ry;
        const a = Math.atan2(dy, dx);
        const n = 1 + 0.1 * Math.sin(a * 3 + p1) + 0.07 * Math.sin(a * 5 + p2);
        if (dx * dx + dy * dy < n * n) tiles[ty * tw + tx] = 0;
      }
    }
    // ---- tunnels and doors
    const objs = [];
    const obj = (o) => {
      o.id = objs.length + 1;
      o.a = o.a || 0;
      o.b = o.b || 0;
      o.c = o.c || 0;
      objs.push(o);
      return o;
    };
    for (const e of edges) {
      const a = rooms[e[0]], b = rooms[e[1]];
      const hz = a.gy === b.gy;
      if (hz) {
        const ty = a.gy * CH + 7, x0 = Math.min(a.gx, b.gx) * CW + 11, x1 = Math.max(a.gx, b.gx) * CW + 11;
        for (let tx = x0; tx <= x1; tx++) for (let k = -1; k <= 1; k++) tiles[(ty + k) * tw + tx] = 0;
      } else {
        const tx = a.gx * CW + 11, y0 = Math.min(a.gy, b.gy) * CH + 7, y1 = Math.max(a.gy, b.gy) * CH + 7;
        for (let ty = y0; ty <= y1; ty++) for (let k = -1; k <= 1; k++) tiles[ty * tw + tx + k] = 0;
      }
      const gate = a.gated || b.gated;
      if (gate) {
        const x = hz ? Math.max(a.gx, b.gx) * CW * T : a.cx, y = hz ? a.cy : Math.max(a.gy, b.gy) * CH * T;
        const kind = R() < 0.5 ? 'squeeze' : 'heavy';
        obj({ k: 'door', x, y, hz, kind, room: -1 });
        if (kind === 'squeeze') {
          // a shrinking sponge waits on the outer side of every squeeze
          const out = a.gated ? b : a, inn = a.gated ? a : b;
          const ux = Math.sign(inn.cx - out.cx), uy = Math.sign(inn.cy - out.cy);
          obj({ k: 'sponge', x: x - ux * 250 + uy * 0, y: y - uy * 190 + (hz ? -40 : 0), room: out.i });
        }
      }
    }
    // inner points: open tiles with open neighbours, used for spawning and wandering
    for (const r of rooms) {
      const ox = r.gx * CW, oy = r.gy * CH;
      for (let ty = oy + 2; ty < oy + CH - 2; ty++) for (let tx = ox + 2; tx < ox + CW - 2; tx++) {
        let ok = true;
        for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) if (tiles[(ty + j) * tw + tx + i]) { ok = false; break; }
        const dx = ((tx + 0.5) * T - r.cx) / r.rx, dy = ((ty + 0.5) * T - r.cy) / r.ry;
        if (ok && dx * dx + dy * dy < 0.78) r.inner.push([(tx + 0.5) * T, (ty + 0.5) * T]);
      }
    }

    // ---- room contents
    const ch = biome.chain;
    const at = (r, ax, ay) => ({ x: r.cx + ax * r.rx * 0.66, y: r.cy + ay * r.ry * 0.62 });
    const pop = (r, rank, n, o) => r.pop.push(Object.assign({ sp: ch[rank - 1], n, re: true }, o || {}));
    const clam = (r, ax) => {
      // sit the clam on the cave floor under this point
      const p = at(r, ax, 0);
      let ty = Math.floor(p.y / T);
      const tx = Math.floor(p.x / T);
      while (ty < th - 1 && !tiles[(ty + 1) * tw + tx]) ty++;
      obj({ k: 'clam', x: (tx + 0.5) * T, y: (ty + 1) * T - 14, room: r.i, a: R() < 0.1 ? 2 : 1, ph: R() * 7, period: R.range(6, 7.5) });
    };
    const jelly = (r) => {
      if (!biome.haz.jelly) return;
      const p = at(r, R.range(-0.6, 0.6), R.range(-0.5, 0.5));
      obj({ k: 'jelly', x: p.x, y: p.y, room: r.i, ph: R() * 9, r: R.range(20, 27), col: biome.dark > 0.3 ? '#7ff6ff' : '#ff8ad0' });
    };
    const hiddenKey = (r, ax, ay) => obj(Object.assign({ k: 'key', room: r.i }, at(r, ax, ay)));
    const hard = Math.min(1, (floor - 1) / 8);
    for (const r of rooms) {
      switch (r.type) {
        case 'start':
          pop(r, 1, 11);
          break;
        case 'feast':
          pop(r, 1, 10);
          pop(r, 2, 6);
          pop(r, 3, 4);
          pop(r, 4, 2);
          clam(r, -0.5);
          clam(r, 0.5);
          jelly(r);
          break;
        case 'rune': {
          const len = floor >= 4 ? 5 : 4;
          const seq = [];
          for (let i = 0; i < len; i++) seq.push(R.int(1, 3));
          obj(Object.assign({ k: 'idol', room: r.i, seq }, at(r, 0, -0.45)));
          for (let k = 1; k <= 3; k++) pop(r, 1, 4, { rune: k });
          hiddenKey(r, 0, 0.25);
          break;
        }
        case 'plates': {
          const three = floor >= 4;
          obj(Object.assign({ k: 'plate', room: r.i, r: 50 }, at(r, -0.72, 0.05)));
          obj(Object.assign({ k: 'plate', room: r.i, r: 50 }, at(r, 0.72, 0.05)));
          obj(Object.assign({ k: 'boulder', room: r.i, r: 28 }, at(r, 0, 0.55)));
          if (three) {
            obj(Object.assign({ k: 'plate', room: r.i, r: 50 }, at(r, 0, -0.7)));
            obj(Object.assign({ k: 'boulder', room: r.i, r: 28 }, at(r, 0.25, 0.3)));
          }
          pop(r, 1, 6);
          pop(r, 2, 3);
          pop(r, 3, 1 + (hard > 0.4 ? 1 : 0), { re: false });
          hiddenKey(r, 0, -0.25);
          break;
        }
        case 'brute':
          obj(Object.assign({ k: 'plate', room: r.i, r: 64, heavy: true }, at(r, 0, 0.15)));
          pop(r, 4, 1, { brute: true });
          pop(r, 1, 7);
          pop(r, 2, 2);
          hiddenKey(r, 0, -0.65);
          break;
        case 'escort': {
          const side = R.sign();
          obj(Object.assign({ k: 'cpearl', room: r.i }, at(r, -0.8 * side, 0)));
          obj(Object.assign({ k: 'socket', room: r.i }, at(r, 0.8 * side, 0)));
          pop(r, 3, 2, { re: false, greedy: true });
          pop(r, 4, 1, { re: false, greedy: true });
          pop(r, 1, 6);
          break;
        }
        case 'trial':
          obj(Object.assign({ k: 'bell', room: r.i, need: Math.round((12 + floor * 2) * Math.pow(nPlayers, 0.7)) }, at(r, 0, 0)));
          pop(r, 1, 3);
          hiddenKey(r, 0, -0.55);
          break;
        case 'guard': {
          const side = R.sign();
          obj(Object.assign({ k: 'chest', room: r.i, loot: 'key' }, at(r, 0.72 * side, 0)));
          pop(r, 5, 1, { elite: true, re: false });
          pop(r, 1, 7);
          pop(r, 2, 3);
          break;
        }
        case 'treasure':
          obj(Object.assign({ k: 'chest', room: r.i, loot: 'relic' }, at(r, 0, 0)));
          clam(r, -0.55);
          clam(r, 0.55);
          pop(r, 1, 4);
          if (!r.gated) pop(r, 3, 2, { re: false });
          break;
        case 'shop':
          for (let k = -1; k <= 1; k++) obj(Object.assign({ k: 'shopitem', room: r.i, slot: k + 1, price: 10 + floor * 3 + R.int(0, 8) }, at(r, k * 0.5, 0.3)));
          obj(Object.assign({ k: 'merchant', room: r.i }, at(r, 0, -0.45)));
          pop(r, 1, 4);
          break;
        case 'rest':
          obj(Object.assign({ k: 'fountain', room: r.i }, at(r, 0, 0)));
          pop(r, 1, 5);
          break;
        case 'exit':
          obj(Object.assign({ k: 'portal', room: r.i }, at(r, 0, 0)));
          pop(r, 2, 3);
          pop(r, 3, 2);
          jelly(r);
          break;
        case 'arena':
          pop(r, 5, 1, { boss: true, re: false });
          pop(r, 1, 12);
          pop(r, 2, 7);
          pop(r, 3, 5);
          pop(r, 4, 2);
          break;
      }
    }
    const start = rooms.find((r) => r.type === 'start');
    return {
      T, CW, CH, GC, GR, tw, th, W: tw * T, H: th * T, tiles, cellRoom, rooms, objs, seed, floor, boss, biome,
      keysNeed: boss ? 0 : 2, start: { x: start.cx, y: start.cy },
      shopSeed: R.int(1, 1e9),
    };
  };

  DG.solid = function (m, x, y) {
    const tx = Math.floor(x / m.T), ty = Math.floor(y / m.T);
    return tx < 0 || ty < 0 || tx >= m.tw || ty >= m.th || m.tiles[ty * m.tw + tx] === 1;
  };
  DG.roomAt = function (m, x, y) {
    const gx = Math.floor(x / (m.CW * m.T)), gy = Math.floor(y / (m.CH * m.T));
    if (gx < 0 || gy < 0 || gx >= m.GC || gy >= m.GR) return -1;
    return m.cellRoom[gy * m.GC + gx];
  };
  /* Push a circle out of the cave walls. Returns true if it touched rock. */
  DG.collide = function (m, e, r) {
    const T = m.T;
    let hit = false;
    for (let pass = 0; pass < 2; pass++) {
      const x0 = Math.floor((e.x - r) / T), x1 = Math.floor((e.x + r) / T), y0 = Math.floor((e.y - r) / T), y1 = Math.floor((e.y + r) / T);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (tx >= 0 && ty >= 0 && tx < m.tw && ty < m.th && !m.tiles[ty * m.tw + tx]) continue;
        const nx = U.clamp(e.x, tx * T, tx * T + T), ny = U.clamp(e.y, ty * T, ty * T + T);
        let dx = e.x - nx, dy = e.y - ny;
        const d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 < 0.0001) {
          // centre is inside the tile: leave by the shortest side
          const l = e.x - tx * T, rr = tx * T + T - e.x, u = e.y - ty * T, dn = ty * T + T - e.y;
          const mn = Math.min(l, rr, u, dn);
          if (mn === l) e.x = tx * T - r;
          else if (mn === rr) e.x = tx * T + T + r;
          else if (mn === u) e.y = ty * T - r;
          else e.y = ty * T + T + r;
          continue;
        }
        const d = Math.sqrt(d2);
        dx /= d;
        dy /= d;
        e.x = nx + dx * r;
        e.y = ny + dy * r;
        const vn = e.vx * dx + e.vy * dy;
        if (vn < 0) {
          e.vx -= vn * dx;
          e.vy -= vn * dy;
        }
      }
    }
    return hit;
  };
})();
