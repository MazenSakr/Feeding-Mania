/* Feeding Mania 5 — Labyrinth renderer: caves, puzzle objects, creatures, darkness, HUD and minimap */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U, D = GS.Data, Art = GS.Art, FX = GS.FX, BG = GS.BG, DS = GS.DSim, DG = GS.DGen;
  const TAU = U.TAU;
  const DR = (GS.DRender = {});
  const txt = (c, s, x, y, size, col, al, st, w) => GS.Render.txt(c, s, x, y, size, col, al, st, w);
  DR.PCOL = ['#ffe45e', '#7df9ff', '#ff8ad0', '#7dffb0'];
  DR.RUNE = [null, { c: '#ff5a5a', g: 'drop' }, { c: '#4fc3f7', g: 'star' }, { c: '#ffd23f', g: 'bolt' }];

  const glowC = new Map();
  function glow(ctx, color, x, y, r, a) {
    let g = glowC.get(color);
    if (!g) {
      g = U.makeCanvas(96, 96);
      const c = g.getContext('2d');
      const gr = c.createRadialGradient(48, 48, 0, 48, 48, 48);
      gr.addColorStop(0, U.rgba(color, 0.9));
      gr.addColorStop(0.3, U.rgba(color, 0.4));
      gr.addColorStop(1, U.rgba(color, 0));
      c.fillStyle = gr;
      c.fillRect(0, 0, 96, 96);
      glowC.set(color, g);
    }
    ctx.globalAlpha = U.clamp(a, 0, 1);
    ctx.drawImage(g, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  const badgeC = new Map();
  function badge(name, color) {
    const k = name + color;
    let b = badgeC.get(k);
    if (!b) badgeC.set(k, (b = Art.badge(name, color, 72)));
    return b;
  }

  /* ---------------------------------------------------------------- cave walls, drawn in cached chunks */
  const CT = 10; // tiles per chunk side
  let chunks = new Map(), chunkMap = null;
  function chunkFor(S, cx, cy) {
    const m = S.map;
    if (chunkMap !== m) { chunks = new Map(); chunkMap = m; }
    const key = cx + ',' + cy;
    let cv = chunks.get(key);
    if (cv) return cv;
    const T = m.T, res = U.clamp(Art.res * 0.8, 1, 1.6);
    cv = U.makeCanvas(CT * T * res, CT * T * res);
    const c = cv.getContext('2d');
    c.scale(res, res);
    c.translate(-cx * CT * T, -cy * CT * T);
    const pal = m.biome.pal;
    const body = U.mix(pal.bot, '#05060f', 0.45), rim = U.mix(pal.sand2, pal.mid2, 0.45), rim2 = U.shade(rim, 0.25);
    const sol = (tx, ty) => tx < 0 || ty < 0 || tx >= m.tw || ty >= m.th || m.tiles[ty * m.tw + tx] === 1;
    const x0 = cx * CT - 2, x1 = cx * CT + CT + 2, y0 = cy * CT - 2, y1 = cy * CT + CT + 2;
    const edge = [];
    for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) {
      if (!sol(tx, ty)) continue;
      if (!sol(tx + 1, ty) || !sol(tx - 1, ty) || !sol(tx, ty + 1) || !sol(tx, ty - 1) || !sol(tx + 1, ty + 1) || !sol(tx - 1, ty - 1) || !sol(tx + 1, ty - 1) || !sol(tx - 1, ty + 1)) edge.push([tx, ty]);
    }
    c.fillStyle = rim2;
    for (const e of edge) { c.beginPath(); c.arc((e[0] + 0.5) * T, (e[1] + 0.5) * T, T * 0.76, 0, TAU); c.fill(); }
    c.fillStyle = rim;
    for (const e of edge) { c.beginPath(); c.arc((e[0] + 0.5) * T, (e[1] + 0.5) * T, T * 0.7, 0, TAU); c.fill(); }
    c.fillStyle = body;
    for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) if (sol(tx, ty)) c.fillRect(tx * T - 0.5, ty * T - 0.5, T + 1, T + 1);
    for (const e of edge) { c.beginPath(); c.arc((e[0] + 0.5) * T, (e[1] + 0.5) * T, T * 0.57, 0, TAU); c.fill(); }
    // texture and growth, seeded per tile so neighbouring chunks agree
    for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) {
      if (!sol(tx, ty)) continue;
      const r = U.makeRng((ty * 7919 + tx * 104729 + m.seed) >>> 0);
      for (let i = 0; i < 3; i++) {
        c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.16)';
        c.beginPath();
        c.ellipse((tx + r()) * T, (ty + r()) * T, r.range(3, 12), r.range(2, 7), r() * 3, 0, TAU);
        c.fill();
      }
      const px = (tx + 0.5) * T;
      if (!sol(tx, ty - 1) && r() < 0.5) {
        const y = ty * T - T * 0.2, d = m.biome.decor;
        const k = r();
        if (d === 'reef') (k < 0.3 ? BG.paint.fan(c, px, y, r.range(18, 30), r.pick(['#ff6fae', '#ff9a3c', '#b56bff']), r) : k < 0.6 ? BG.paint.branch(c, px, y, r.range(9, 14), -Math.PI / 2, 2, r.pick(['#ffd23f', '#3ad1c7', '#ff5a5a']), 4, r) : BG.paint.anemone(c, px, y, r.range(8, 13), r.pick(['#ff6fae', '#7fd8ff']), r));
        else if (d === 'spires' || d === 'abyss' || d === 'vents') (k < 0.6 ? BG.paint.glowPlant(c, px, y, r.range(16, 30), r.pick(['#8feaff', '#b79cff', '#74ffd6', '#ff6ad5']), r) : BG.paint.rock(c, px, y, r.range(20, 40), r.range(8, 16), rim, r));
        else if (d === 'ice') BG.paint.iceBlock(c, px, y, r.range(20, 40), r.range(14, 30), r, '#a8d8f0');
        else (k < 0.7 ? BG.paint.grass(c, px, y, r.range(14, 30), d === 'kelp' ? '#5fae4a' : '#5fbf6a', r, 5) : BG.paint.rock(c, px, y, r.range(20, 40), r.range(8, 16), rim, r));
      } else if (!sol(tx, ty + 1) && r() < 0.35) {
        const y = (ty + 1) * T + T * 0.2, h = r.range(10, 30), w = r.range(5, 11);
        c.fillStyle = rim;
        c.beginPath();
        c.moveTo(px - w, y - 4);
        c.lineTo(px + w, y - 4);
        c.lineTo(px + r.range(-3, 3), y + h);
        c.closePath();
        c.fill();
      }
    }
    if (chunks.size > 40) chunks.delete(chunks.keys().next().value);
    chunks.set(key, cv);
    return cv;
  }

  /* ---------------------------------------------------------------- puzzle objects */
  function ring(ctx, x, y, r, col, lw, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function drawObj(ctx, S, o, t, me) {
    switch (o.k) {
      case 'plate': {
        const on = !!o.a, col = on ? '#ffe45e' : o.heavy ? '#ff9a3c' : '#7df9ff';
        glow(ctx, col, o.x, o.y, o.r * 1.6, on ? 0.55 : 0.25 + 0.08 * Math.sin(t * 3));
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.scale(1, 0.42);
        ctx.fillStyle = on ? 'rgba(255,228,94,0.35)' : 'rgba(10,30,60,0.55)';
        ctx.beginPath();
        ctx.arc(0, 0, o.r, 0, TAU);
        ctx.fill();
        ring(ctx, 0, 0, o.r, col, 5);
        ring(ctx, 0, 0, o.r * 0.66, col, 2.5, 0.7);
        ctx.rotate(t * 0.5);
        for (let i = 0; i < 6; i++) { ctx.rotate(TAU / 6); ctx.fillStyle = col; ctx.fillRect(o.r * 0.74, -3, o.r * 0.18, 6); }
        ctx.restore();
        Art.glyph(ctx, o.heavy ? 'coin' : 'fish', o.x, o.y - 2, o.heavy ? 13 : 11, on ? '#fff' : col);
        if (o.heavy && o.b > 0 && o.b < 100) {
          ctx.strokeStyle = '#ffe45e';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(o.x, o.y - 40, 15, -Math.PI / 2, -Math.PI / 2 + TAU * (o.b / 100));
          ctx.stroke();
        }
        break;
      }
      case 'boulder': {
        const g = ctx.createRadialGradient(o.x - o.r * 0.35, o.y - o.r * 0.4, o.r * 0.1, o.x, o.y, o.r);
        g.addColorStop(0, '#b9c2cc');
        g.addColorStop(1, '#4a5360');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#232a33';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(30,36,44,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(o.x - o.r * 0.5, o.y - o.r * 0.1);
        ctx.lineTo(o.x - o.r * 0.1, o.y + o.r * 0.15);
        ctx.lineTo(o.x + o.r * 0.1, o.y + o.r * 0.55);
        ctx.moveTo(o.x - o.r * 0.1, o.y + o.r * 0.15);
        ctx.lineTo(o.x + o.r * 0.45, o.y - o.r * 0.05);
        ctx.stroke();
        break;
      }
      case 'door': {
        const ok = me && DS.doorPass(me, o), col = ok ? '#7dffb0' : '#ff6b6b';
        ctx.save();
        ctx.translate(o.x, o.y);
        if (!o.hz) ctx.rotate(Math.PI / 2);
        if (o.kind === 'squeeze') {
          // two jaws of rock with a slit between them
          ctx.fillStyle = '#3a4252';
          ctx.strokeStyle = '#161b24';
          ctx.lineWidth = 3;
          for (const s of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(-26, s * 84);
            ctx.lineTo(26, s * 84);
            ctx.lineTo(16, s * 30);
            ctx.lineTo(0, s * 15);
            ctx.lineTo(-16, s * 30);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        } else {
          const g = ctx.createLinearGradient(-16, 0, 16, 0);
          g.addColorStop(0, '#8d7a5a');
          g.addColorStop(1, '#4a3f2e');
          ctx.fillStyle = g;
          ctx.strokeStyle = '#211b12';
          ctx.lineWidth = 3;
          ctx.globalAlpha = ok ? 0.55 : 1;
          ctx.beginPath();
          ctx.roundRect(-16, -80, 32, 160, 8);
          ctx.fill();
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#211b12';
          for (const yy of [-52, 0, 52]) ctx.fillRect(-16, yy - 3, 32, 6);
        }
        ctx.restore();
        glow(ctx, col, o.x, o.y, 44, 0.35);
        ctx.fillStyle = 'rgba(6,24,48,0.85)';
        ctx.beginPath();
        ctx.arc(o.x, o.y, 19, 0, TAU);
        ctx.fill();
        ring(ctx, o.x, o.y, 19, col, 3);
        Art.glyph(ctx, 'fish', o.x, o.y, o.kind === 'squeeze' ? 7 : 13, col);
        break;
      }
      case 'idol': {
        ctx.fillStyle = '#4d5670';
        ctx.strokeStyle = '#1b2030';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(o.x - 34, o.y - 30, 68, 74, 18);
        ctx.fill();
        ctx.stroke();
        const done = o.a >= o.seq.length;
        ctx.fillStyle = done ? '#7dffb0' : '#ffe45e';
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(o.x - 13, o.y - 6, 6, 0, TAU);
        ctx.arc(o.x + 13, o.y - 6, 6, 0, TAU);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#1b2030';
        ctx.beginPath();
        ctx.arc(o.x, o.y + 18, 13, 0.15, Math.PI - 0.15);
        ctx.stroke();
        const n = o.seq.length;
        for (let i = 0; i < n; i++) {
          const rx = o.x + (i - (n - 1) / 2) * 40, ry = o.y - 62, R = DR.RUNE[o.seq[i]];
          const lit = i < o.a, next = i === o.a;
          if (next) glow(ctx, R.c, rx, ry, 34, 0.6 + 0.3 * Math.sin(t * 6));
          ctx.fillStyle = lit ? R.c : 'rgba(6,24,48,0.85)';
          ctx.beginPath();
          ctx.arc(rx, ry, 16, 0, TAU);
          ctx.fill();
          ring(ctx, rx, ry, 16, R.c, next ? 4 : 2.5);
          Art.glyph(ctx, R.g, rx, ry, 9, lit ? '#fff' : R.c);
        }
        break;
      }
      case 'bell': {
        const run = o.a === 1, sw = run ? Math.sin(t * 18) * 0.2 : Math.sin(t * 1.5) * 0.05;
        if (o.a !== 2) glow(ctx, '#ffd23f', o.x, o.y, 60, run ? 0.6 : 0.3);
        ctx.save();
        ctx.translate(o.x, o.y - 26);
        ctx.rotate(sw);
        ctx.fillStyle = o.a === 2 ? '#7d8a66' : o.c > 0 && !run ? '#8a7a4a' : '#ffc928';
        ctx.strokeStyle = '#6a4a00';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.bezierCurveTo(-24, 6, -22, 40, -30, 50);
        ctx.lineTo(30, 50);
        ctx.bezierCurveTo(22, 40, 24, 6, 6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 56, 7, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        if (run) {
          txt(ctx, o.b + ' / ' + o.need, o.x, o.y - 62, 26, '#ffffff', 'center');
          txt(ctx, (o.c / 10).toFixed(1) + 's', o.x, o.y + 50, 20, o.c < 80 ? '#ff8a8a' : '#ffe9a8', 'center');
        } else if (o.a === 0 && o.c <= 0) txt(ctx, 'bite to begin', o.x, o.y + 48, 14, 'rgba(255,255,255,0.85)', 'center', null, 600);
        break;
      }
      case 'socket':
        ctx.fillStyle = '#4d5670';
        ctx.strokeStyle = '#1b2030';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(o.x - 34, o.y + 40);
        ctx.lineTo(o.x - 22, o.y + 6);
        ctx.lineTo(o.x + 22, o.y + 6);
        ctx.lineTo(o.x + 34, o.y + 40);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        glow(ctx, '#5fe8ff', o.x, o.y - 8, 46, 0.4 + 0.15 * Math.sin(t * 3));
        ring(ctx, o.x, o.y - 8, 17, '#5fe8ff', 3, 0.9);
        break;
      case 'cpearl':
      case 'key': {
        if (o.k === 'key' && o.a !== 1) break;
        const bob = o.k === 'key' ? Math.sin(t * 2.4) * 5 : 0, r = 15;
        glow(ctx, '#5fe8ff', o.x, o.y + bob, 52, 0.7);
        const g = ctx.createRadialGradient(o.x - 5, o.y + bob - 5, 2, o.x, o.y + bob, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.5, '#9ff2ff');
        g.addColorStop(1, '#1f9fc8');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(o.x, o.y + bob, r, 0, TAU);
        ctx.fill();
        Art.glyph(ctx, 'spiral', o.x, o.y + bob, 7, 'rgba(6,60,90,0.8)');
        break;
      }
      case 'chest': {
        const open = !!o.b, shake = o.c > 0.3 ? Math.sin(t * 60) * 3 : 0;
        if (!open) glow(ctx, o.loot === 'key' ? '#5fe8ff' : '#ffd23f', o.x, o.y, 58, 0.35 + 0.12 * Math.sin(t * 3));
        ctx.save();
        ctx.translate(o.x + shake, o.y);
        ctx.fillStyle = '#7a4f26';
        ctx.strokeStyle = '#2e1a08';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-30, -6, 60, 34, 5);
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.translate(-30, -6);
        ctx.rotate(open ? -1.1 : 0);
        ctx.fillStyle = '#93602e';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(30, -34, 60, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(-5, -8, 10, 14);
        if (open) glow(ctx, '#fff2a8', 0, -14, 40, 0.5);
        ctx.restore();
        if (!open && o.a > 0) for (let i = 0; i < 3; i++) { ctx.fillStyle = i < o.a ? '#ffe45e' : 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(o.x - 14 + i * 14, o.y - 44, 4.5, 0, TAU); ctx.fill(); }
        break;
      }
      case 'sponge': {
        ctx.fillStyle = '#e8b53a';
        ctx.strokeStyle = '#7a5a10';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU, r = 26 + Math.sin(a * 5 + o.x) * 4; ctx.lineTo(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r * 0.9); }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#9a7416';
        for (const [dx, dy] of [[-9, -6], [8, -9], [0, 6], [-12, 8], [12, 6]]) { ctx.beginPath(); ctx.arc(o.x + dx, o.y + dy, 3.5, 0, TAU); ctx.fill(); }
        txt(ctx, 'bite to shrink', o.x, o.y + 44, 13, 'rgba(255,255,255,0.85)', 'center', null, 600);
        break;
      }
      case 'clam': {
        const wob = DS.clamWarn(o, S.t) ? Math.sin(t * 40) * 2 : 0;
        Art.drawClam(ctx, o.x + wob, o.y, 26, DS.clamOpen(o, S.t), o.a, t);
        break;
      }
      case 'jelly': {
        const p = DS.jellyPos(o, S.t);
        Art.drawJelly(ctx, p.x, p.y, o.r, t + o.ph, o.col, 0.9);
        break;
      }
      case 'heart':
        glow(ctx, '#ff5c8a', o.x, o.y, 30, 0.5);
        Art.glyph(ctx, 'heart', o.x, o.y + Math.sin(t * 4 + o.x) * 3, 11, '#ff5c8a');
        break;
      case 'lpearl':
        Art.drawPearl(ctx, o.x, o.y, 7, false);
        break;
      case 'shopitem': {
        ctx.fillStyle = '#4d5670';
        ctx.beginPath();
        ctx.roundRect(o.x - 26, o.y + 18, 52, 14, 5);
        ctx.fill();
        if (o.a) { txt(ctx, 'sold', o.x, o.y, 15, 'rgba(255,255,255,0.5)', 'center', null, 600); break; }
        const def = DS.relic(o.relic);
        if (!def) break;
        glow(ctx, def.color, o.x, o.y - 10, 46, 0.4);
        ctx.drawImage(badge(def.glyph, def.color), o.x - 22, o.y - 32 + Math.sin(t * 2 + o.x) * 3, 44, 44);
        txt(ctx, def.name, o.x, o.y - 48, 14, '#ffffff', 'center');
        Art.drawPearl(ctx, o.x - 14, o.y + 46, 6, false);
        txt(ctx, String(o.price), o.x - 4, o.y + 47, 16, S.run.pearls >= o.price ? '#ffe9f3' : '#ff8a8a', 'left');
        break;
      }
      case 'merchant': {
        // a hermit crab in a spiral shell
        ctx.fillStyle = '#c98f5a';
        ctx.strokeStyle = '#5a3414';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(o.x, o.y, 30, 0, TAU);
        ctx.fill();
        ctx.stroke();
        Art.glyph(ctx, 'spiral', o.x, o.y, 20, '#5a3414');
        ctx.fillStyle = '#ff8a5a';
        ctx.beginPath();
        ctx.ellipse(o.x, o.y + 30, 22, 10, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(o.x + s * 8, o.y + 24);
          ctx.lineTo(o.x + s * 10, o.y + 8 + Math.sin(t * 3 + s) * 2);
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(o.x + s * 10, o.y + 6 + Math.sin(t * 3 + s) * 2, 4.5, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#111';
          ctx.beginPath();
          ctx.arc(o.x + s * 10, o.y + 6 + Math.sin(t * 3 + s) * 2, 2, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#ff8a5a';
        }
        txt(ctx, 'bite a relic to buy it', o.x, o.y - 46, 13, 'rgba(255,255,255,0.85)', 'center', null, 600);
        break;
      }
      case 'fountain': {
        const used = me && o.a & (1 << me.slot);
        glow(ctx, '#7dffb0', o.x, o.y, 90, used ? 0.15 : 0.45 + 0.15 * Math.sin(t * 2));
        ctx.lineCap = 'round';
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI * (0.1 + 0.8 * (i / 8));
          ctx.strokeStyle = used ? '#4a7a5e' : i % 2 ? '#7dffb0' : '#3ad18a';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(o.x, o.y + 30);
          ctx.quadraticCurveTo(o.x + Math.cos(a) * 30 + Math.sin(t * 2 + i) * 6, o.y + Math.sin(a) * 30, o.x + Math.cos(a) * 46, o.y + 30 + Math.sin(a) * 60);
          ctx.stroke();
        }
        Art.glyph(ctx, 'heart', o.x, o.y - 44 + Math.sin(t * 3) * 3, 12, used ? '#6a8a7a' : '#ff8fb0');
        break;
      }
      case 'portal': {
        const open = !!o.a;
        glow(ctx, open ? '#5fe8ff' : '#52657a', o.x, o.y, 130, open ? 0.6 : 0.25);
        ctx.strokeStyle = open ? 'rgba(160,240,255,0.9)' : 'rgba(140,160,180,0.45)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        for (let s = 0; s < 3; s++) {
          ctx.beginPath();
          for (let i = 0; i <= 40; i++) {
            const a = (i / 40) * TAU * 1.4 + (s * TAU) / 3 + (open ? t * 2.5 : t * 0.3), r = 8 + (i / 40) * 78;
            ctx.lineTo(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r * 0.75);
          }
          ctx.stroke();
        }
        if (!open) {
          ctx.drawImage(badge('lock', '#52657a'), o.x - 22, o.y - 22, 44, 44);
          if (!S.map.boss) txt(ctx, S.keys + ' / ' + S.keysNeed + ' tide pearls', o.x, o.y + 70, 17, '#dff6ff', 'center');
        } else if (o.c > 1) txt(ctx, o.b + ' / ' + o.c + ' ready', o.x, o.y + 80, 17, '#dff6ff', 'center');
        else txt(ctx, 'the way down', o.x, o.y + 80, 15, '#dff6ff', 'center', null, 600);
        break;
      }
    }
  }

  /* ---------------------------------------------------------------- creatures */
  function drawFish(ctx, S, f, t, me) {
    const sp = f.sp;
    const spr = Art.sprite(sp.id, sp.art, f.baseL, f.mouthT > 0 && !sp.art.custom);
    const born = Math.min(1, f.born * 2.5);
    const threat = me && !me.ko && DS.isThreat(S, f, me);
    const hot = f.st === 'alert' || f.st === 'chase' || f.st === 'wind' || f.st === 'lunge';
    if (f.rune) {
      const R = DR.RUNE[f.rune];
      glow(ctx, R.c, f.x, f.y, f.L * 0.9 + 10, 0.75 * born);
    } else if (f.boss && f.vuln) glow(ctx, '#ffca28', f.x, f.y, f.L * 0.8, 0.55 + 0.2 * Math.sin(t * 8));
    else if (threat && GS.Save.data.opts.glow !== false) {
      const d = Math.hypot(f.x - me.x, f.y - me.y);
      if (d < 520) glow(ctx, '#ff2a3c', f.x, f.y, f.L * 0.8 + 14, (hot ? 0.75 : 0.42) * (1 - d / 560) * born);
    }
    if (born < 1) ctx.globalAlpha = born;
    Art.drawFish(ctx, spr, f.x, f.y, f.flip, f.pitch, f.phase, f.stun > 0 ? 0.25 : f.st === 'wind' ? 0.3 : hot || f.st === 'flee' ? 1.5 : 1, f.sc);
    ctx.globalAlpha = 1;
    const hx = f.x + f.dir * f.L * 0.2, hy = f.y - f.rad - 22;
    if (f.rune) {
      const R = DR.RUNE[f.rune];
      Art.glyph(ctx, R.g, f.x, f.y - f.rad - 13, 6, R.c);
    }
    if (f.stun > 0) for (let i = 0; i < 3; i++) { const a = t * 5 + (i / 3) * TAU; Art.glyph(ctx, 'star', hx + Math.cos(a) * (f.L * 0.16 + 6), hy + 12 + Math.sin(a) * 5, 5, '#ffe45e'); }
    else if (threat && (f.st === 'alert' || f.st === 'wind')) txt(ctx, f.st === 'wind' ? '!!' : '!', hx, hy, 34 * (1 + 0.2 * Math.sin(t * 22)), '#ff3b3b', 'center', '#ffffff');
    else if (threat && f.st === 'tired') {
      ctx.fillStyle = 'rgba(190,235,255,0.9)';
      for (let i = 0; i < 3; i++) { const k = (t * 1.4 + i / 3) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(f.x + f.dir * f.L * 0.34 + Math.sin(i * 2.1) * 8, f.y - f.rad - 6 - k * 26, 3.2 - k * 1.5, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (f.elite || f.brute) Art.glyph(ctx, f.elite ? 'crown' : 'coin', f.x, f.y - f.rad - (f.st === 'alert' || f.st === 'wind' ? 50 : 16), 8, f.elite ? '#ffca28' : '#ff9a3c');
  }

  function drawPlayer(ctx, S, P, t, isMe, idx) {
    const col = DR.PCOL[idx % 4];
    if (P.ko) {
      // a bubble waiting for a friend
      const k = P.reviveT / 2.4;
      glow(ctx, '#ffffff', P.x, P.y, 46, 0.35);
      ctx.globalAlpha = 0.55;
      Art.drawFish(ctx, Art.sprite('hero-' + P.heroId, P.hero.art, D.PLAYER_L[1], false), P.x, P.y, 1, Math.PI, 0, 0.1, 1);
      ctx.globalAlpha = 1;
      ring(ctx, P.x, P.y, 30, 'rgba(255,255,255,0.8)', 2.5);
      if (k > 0) { ctx.strokeStyle = '#7dffb0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(P.x, P.y, 30, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke(); }
      txt(ctx, isMe ? 'stay calm, help is coming' : 'stay close to revive', P.x, P.y - 46, 14, '#ffffff', 'center', null, 600);
      return;
    }
    const spr = Art.sprite('hero-' + P.heroId, P.hero.art, P.L, P.mouthT > 0);
    const scale = P.drawL / P.L;
    if (DS.apexReady(S, P) && S.boss && S.boss.alive) glow(ctx, '#ffca28', P.x, P.y, P.drawL * 0.95, 0.5 + 0.2 * Math.sin(t * 8));
    if (P.lureT > 0) glow(ctx, '#aef8ff', P.x, P.y, 120 + Math.sin(t * 6) * 16, 0.5);
    if (P.windT > 0) glow(ctx, '#aef8ff', P.x, P.y, P.drawL * 0.9, 0.35);
    if (P.chargeT > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const oy = (i - 2) * P.L * 0.16, dx = P.dir, len = P.L * 1.3 + (i % 2) * 20;
        ctx.beginPath();
        ctx.moveTo(P.x - dx * P.L * 0.5, P.y + oy);
        ctx.lineTo(P.x - dx * len, P.y + oy);
        ctx.stroke();
      }
    }
    if (P.hiddenT > 0) ctx.globalAlpha = 0.45;
    if (P.inv > 0 && !P.busy && Math.sin(t * 28) > 0.2) ctx.globalAlpha = 0.4;
    Art.drawFish(ctx, spr, P.x, P.y, P.flip, P.pitch, P.phase, P.stun > 0 ? 0.3 : 0.8 + Math.min(1.2, Math.hypot(P.vx, P.vy) / 300), scale);
    ctx.globalAlpha = 1;
    if (P.balloonT > 0) {
      ctx.strokeStyle = '#8a5a12';
      ctx.lineWidth = 2.5;
      const rr = P.drawL * 0.36;
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + t; ctx.beginPath(); ctx.moveTo(P.x + Math.cos(a) * rr, P.y + Math.sin(a) * rr); ctx.lineTo(P.x + Math.cos(a) * (rr + 10), P.y + Math.sin(a) * (rr + 10)); ctx.stroke(); }
    }
    if (P.shield || P.busy) {
      const rr = P.drawL * 0.62 + 6;
      ctx.fillStyle = P.busy ? 'rgba(255,240,180,0.18)' : 'rgba(140,170,255,0.16)';
      ctx.beginPath();
      ctx.arc(P.x, P.y, rr, 0, TAU);
      ctx.fill();
      ring(ctx, P.x, P.y, rr, P.busy ? 'rgba(255,230,150,0.9)' : 'rgba(220,230,255,0.8)', 2);
    }
    if (P.stun > 0) for (let i = 0; i < 3; i++) { const a = t * 5 + (i / 3) * TAU; Art.glyph(ctx, 'star', P.x + Math.cos(a) * (P.L * 0.3 + 6), P.y - P.rad - 14 + Math.sin(a) * 5, 5, '#ffe45e'); }
    if (S.players.length > 1) {
      txt(ctx, P.name, P.x, P.y - P.drawL * 0.42 - 14, 13, col, 'center', 'rgba(6,24,48,0.9)', 600);
    }
  }

  /* ---------------------------------------------------------------- frame */
  let darkCv = null, darkCtx = null, list = [];
  DR.draw = function (ctx, S, me, cam, view, t) {
    const sc = view.scale, z = cam.zoom, m = S.map, pal = S.biome.pal, T = m.T;
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, view.h);
    g.addColorStop(0, U.mix(pal.mid, '#04060f', 0.2));
    g.addColorStop(1, U.mix(pal.bot, '#04060f', 0.38));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
    const ox = view.w / 2 - cam.x * z + FX.sx, oy = view.h / 2 - cam.y * z + FX.sy;
    ctx.setTransform(sc * z, 0, 0, sc * z, sc * ox, sc * oy);
    const x0 = cam.x - view.w / 2 / z - 40, x1 = cam.x + view.w / 2 / z + 40, y0 = cam.y - view.h / 2 / z - 40, y1 = cam.y + view.h / 2 / z + 40;
    const vis = (x, y, r) => x > x0 - r && x < x1 + r && y > y0 - r && y < y1 + r;
    // drifting motes
    ctx.fillStyle = S.biome.dark > 0.3 ? pal.accent : '#ffffff';
    for (let i = 0; i < 46; i++) {
      const mx = x0 + (((i * 397.3 + cam.x * -0.25 + Math.sin(t * 0.3 + i) * 18) % (x1 - x0)) + (x1 - x0)) % (x1 - x0);
      const my = y0 + (((i * 211.7 - t * (5 + (i % 5) * 2) + cam.y * -0.25) % (y1 - y0)) + (y1 - y0)) % (y1 - y0);
      ctx.globalAlpha = 0.16 + 0.1 * Math.sin(t + i);
      ctx.beginPath();
      ctx.arc(mx, my, 1 + (i % 3) * 0.7, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // objects that sit behind the creatures
    for (const o of S.objs) if (o.k !== 'cpearl' && o.k !== 'jelly' && o.k !== 'door' && vis(o.x, o.y, 160)) drawObj(ctx, S, o, t, me);
    list.length = 0;
    for (const f of S.fish) if (f.alive && vis(f.x, f.y, f.L)) list.push(f);
    list.sort((a, b) => b.L - a.L);
    for (const f of list) drawFish(ctx, S, f, t, me);
    S.players.forEach((P, i) => { if (P !== me && vis(P.x, P.y, 200)) drawPlayer(ctx, S, P, t, false, i); });
    if (me) drawPlayer(ctx, S, me, t, true, S.players.indexOf(me));
    for (const o of S.objs) if ((o.k === 'cpearl' || o.k === 'jelly') && vis(o.x, o.y, 160)) drawObj(ctx, S, o, t, me);
    FX.draw(ctx, x0, y0, x1, y1);
    // rock in front of everything, so nothing pokes through a wall
    const CS = CT * T;
    for (let cy = Math.floor(y0 / CS); cy <= Math.floor(y1 / CS); cy++) for (let cx = Math.floor(x0 / CS); cx <= Math.floor(x1 / CS); cx++) {
      ctx.drawImage(chunkFor(S, cx, cy), cx * CS, cy * CS, CS, CS);
    }
    for (const o of S.objs) if (o.k === 'door' && vis(o.x, o.y, 160)) drawObj(ctx, S, o, t, me);

    // ---- darkness: caves are never fully lit
    const dark = Math.max(0.3, S.biome.dark * 0.95);
    const dw = Math.ceil(ctx.canvas.width / 3), dh = Math.ceil(ctx.canvas.height / 3);
    if (!darkCv || darkCv.width !== dw || darkCv.height !== dh) { darkCv = U.makeCanvas(dw, dh); darkCtx = darkCv.getContext('2d'); }
    const dc = darkCtx;
    dc.setTransform(1, 0, 0, 1, 0, 0);
    dc.globalCompositeOperation = 'source-over';
    dc.clearRect(0, 0, dw, dh);
    dc.fillStyle = 'rgba(2,4,16,' + dark + ')';
    dc.fillRect(0, 0, dw, dh);
    const k = (sc * z) / 3;
    dc.setTransform(k, 0, 0, k, (sc * ox) / 3, (sc * oy) / 3);
    dc.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => {
      const gr = dc.createRadialGradient(x, y, r * 0.15, x, y, r);
      gr.addColorStop(0, 'rgba(0,0,0,' + a + ')');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      dc.fillStyle = gr;
      dc.beginPath();
      dc.arc(x, y, r, 0, TAU);
      dc.fill();
    };
    for (const P of S.players) if (vis(P.x, P.y, 500)) {
      const lr = (300 + P.L * 0.9) * (P.hero.stats.light || 1) * (P.r('lantern') ? 1.5 : 1) * (P.ko ? 0.4 : 1);
      hole(P.x, P.y, lr, 1);
      hole(P.x, P.y, lr * 0.6, 0.8);
    }
    for (const f of list) { if (f.sp.glow || f.rune) hole(f.x, f.y, f.L * 0.9 + 30, 0.75); if (f.boss) hole(f.x, f.y, f.L, 0.6); }
    for (const o of S.objs) {
      if (!vis(o.x, o.y, 200)) continue;
      if (o.k === 'plate' || o.k === 'idol' || o.k === 'bell' || o.k === 'socket' || o.k === 'fountain' || o.k === 'shopitem' || o.k === 'merchant' || o.k === 'sponge') hole(o.x, o.y, 130, 0.8);
      else if (o.k === 'portal') hole(o.x, o.y, 220, 0.9);
      else if ((o.k === 'key' && o.a === 1) || o.k === 'cpearl' || o.k === 'heart' || (o.k === 'chest' && !o.b)) hole(o.x, o.y, 110, 0.85);
      else if (o.k === 'clam' && o.a && DS.clamOpen(o, S.t) > 0.3) hole(o.x, o.y - 8, 60, 0.8);
      else if (o.k === 'door') hole(o.x, o.y, 90, 0.6);
      else if (o.k === 'jelly') { const p = DS.jellyPos(o, S.t); hole(p.x, p.y, o.r * 3, 0.7); }
    }
    for (const p of FX.parts) if (p.type === 'ring') hole(p.x, p.y, p.r1 * 1.2, 0.5 * (1 - p.t / p.life));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(darkCv, 0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(sc * z, 0, 0, sc * z, sc * ox, sc * oy);
    ctx.globalCompositeOperation = 'lighter';
    for (const f of list) {
      if (f.sp.glow) glow(ctx, f.sp.glow, f.x, f.y, f.L * 0.55 + 10, 0.3);
      else if (me && DS.isThreat(S, f, me)) glow(ctx, '#ff5a4a', f.x + f.dir * f.L * 0.3, f.y - f.L * 0.04, 9, 0.6 * dark);
    }
    ctx.globalCompositeOperation = 'source-over';
    FX.drawTexts(ctx, false);
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    if (FX.flashA > 0) { ctx.globalAlpha = FX.flashA; ctx.fillStyle = FX.flashC; ctx.fillRect(0, 0, view.w, view.h); ctx.globalAlpha = 1; }
  };

  /* ---------------------------------------------------------------- HUD */
  function minimap(ctx, S, me, x, y, s) {
    const m = S.map, cw = 34 * s, chh = 22 * s, gap = 9 * s;
    const px = (r) => x + r.gx * (cw + gap), py = (r) => y + r.gy * (chh + gap);
    ctx.fillStyle = 'rgba(6,24,48,0.5)';
    ctx.beginPath();
    ctx.roundRect(x - 8 * s, y - 8 * s, m.GC * (cw + gap) - gap + 16 * s, m.GR * (chh + gap) - gap + 16 * s, 8 * s);
    ctx.fill();
    ctx.lineWidth = 4 * s;
    for (const r of m.rooms) for (const j of r.links) if (j > r.i) {
      const b = m.rooms[j];
      if (!r.seen && !b.seen) continue;
      ctx.strokeStyle = r.seen && b.seen ? 'rgba(160,220,255,0.7)' : 'rgba(160,220,255,0.28)';
      ctx.beginPath();
      ctx.moveTo(px(r) + cw / 2, py(r) + chh / 2);
      ctx.lineTo(px(b) + cw / 2, py(b) + chh / 2);
      ctx.stroke();
    }
    for (const r of m.rooms) {
      const known = r.seen || r.links.some((j) => m.rooms[j].seen);
      if (!known) continue;
      ctx.fillStyle = !r.seen ? 'rgba(90,120,150,0.35)' : r.key ? (r.solved ? '#2f8f6a' : '#2a6fb0') : r.type === 'exit' ? '#6a4fb0' : '#27506e';
      ctx.beginPath();
      ctx.roundRect(px(r), py(r), cw, chh, 5 * s);
      ctx.fill();
      if (me && me.room === r.i) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * s; ctx.stroke(); }
      const cx = px(r) + cw / 2, cy = py(r) + chh / 2;
      if (!r.seen) { txt(ctx, '?', cx, cy + 1, 13 * s, 'rgba(255,255,255,0.55)', 'center', false); continue; }
      const gl = r.type === 'exit' ? 'spiral' : r.type === 'treasure' ? 'coin' : r.type === 'shop' ? 'pearl' : r.type === 'rest' ? 'heart' : r.type === 'arena' ? 'crown' : r.key ? (r.solved ? 'star' : 'pearl') : null;
      if (gl) Art.glyph(ctx, gl, cx, cy, 6.5 * s, r.key && !r.solved ? '#9ff2ff' : '#ffffff');
    }
    S.players.forEach((P, i) => {
      const fx = x + (P.x / (m.CW * m.T)) * (cw + gap) - gap / 2 * 0, fy = y + (P.y / (m.CH * m.T)) * (chh + gap);
      ctx.fillStyle = DR.PCOL[i % 4];
      ctx.strokeStyle = '#06243f';
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      ctx.arc(U.clamp(fx, x, x + m.GC * (cw + gap) - gap), U.clamp(fy, y, y + m.GR * (chh + gap) - gap), (P === me ? 4.5 : 3.5) * s, 0, TAU);
      ctx.fill();
      ctx.stroke();
    });
    return m.GR * (chh + gap) - gap + 16 * s;
  }

  DR.hud = function (ctx, S, me, view, t, ui) {
    const sc = view.scale;
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    FX.drawTexts(ctx, true);
    if (!me) return;
    const u = U.clamp(view.w / 1000, 0.62, 1), pad = 16 * u, m = S.map;
    // ---- top left: hearts, score, chain
    ctx.save();
    ctx.translate(pad, pad);
    ctx.scale(u, u);
    for (let i = 0; i < me.maxHp; i++) Art.glyph(ctx, 'heart', 14 + i * 30, 16, 12, i < me.hp ? '#ff5c8a' : 'rgba(255,255,255,0.22)');
    txt(ctx, U.fmt(ui.scoreShown), 0, 52, 30, '#ffffff', 'left');
    const mult = GS.World.chainMult(me.chain);
    if (me.chain > 1) txt(ctx, '×' + mult + '  ' + me.chain + ' chain', 0, 84, 17, mult >= 5 ? '#ff9a3c' : mult >= 3 ? '#ffe45e' : '#ffffff', 'left');
    // pearls and tide pearls
    Art.drawPearl(ctx, 10, 112, 8, false);
    txt(ctx, String(S.run.pearls), 24, 113, 20, '#ffe9f3', 'left');
    if (!m.boss) for (let i = 0; i < 3; i++) {
      const kx = 82 + i * 28, on = i < S.keys;
      if (on) glow(ctx, '#5fe8ff', kx, 112, 20, 0.6);
      ctx.fillStyle = on ? '#9ff2ff' : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(kx, 112, 9, 0, TAU);
      ctx.fill();
      ring(ctx, kx, 112, 9, i < S.keysNeed ? '#5fe8ff' : 'rgba(95,232,255,0.4)', 2);
    }
    ctx.restore();
    // ---- top centre: the food chain for this floor
    ctx.save();
    ctx.translate(view.w / 2, pad + 4 * u);
    const lu = U.clamp(view.w / 760, 0.55, 1);
    ctx.scale(lu, lu);
    const slot = 62, lw = slot * 5;
    ctx.fillStyle = 'rgba(6,24,48,0.5)';
    ctx.beginPath();
    ctx.roundRect(-lw / 2 - 12, 0, lw + 24, 64, 32);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const sp = D.SPECIES[S.biome.chain[i]], cx = -lw / 2 + slot * (i + 0.5), cy = 32;
      const can = i + 1 <= me.rank;
      ctx.fillStyle = can ? 'rgba(125,255,176,0.22)' : 'rgba(255,90,90,0.16)';
      ctx.beginPath();
      ctx.arc(cx, cy, 25, 0, TAU);
      ctx.fill();
      ring(ctx, cx, cy, 25, can ? '#7dffb0' : 'rgba(255,120,120,0.55)', 3);
      if (i + 1 === me.rank + 1 || (i === 3 && me.rank === 4)) {
        ctx.strokeStyle = '#ffe45e';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, 25, -Math.PI / 2, -Math.PI / 2 + TAU * U.clamp(ui.growShown, 0, 1));
        ctx.stroke();
      }
      const spr = Art.sprite(sp.id, sp.art, sp.art.custom ? 40 : 46, false);
      ctx.globalAlpha = can ? 1 : 0.6;
      Art.drawStill(ctx, spr, cx, cy, Math.min(40 / spr.w, 32 / spr.h), 1);
      ctx.globalAlpha = 1;
      if (i === 4) Art.glyph(ctx, 'crown', cx + 17, cy - 20, 8, '#ffca28');
    }
    const room = me.room >= 0 ? m.rooms[me.room] : null;
    txt(ctx, 'Floor ' + S.floor + '  ·  ' + S.biome.name + (room && room.seen ? '  ·  ' + DG.ROOM_NAMES[room.type] : ''), 0, 78, 14, 'rgba(255,255,255,0.9)', 'center', 'rgba(6,24,48,0.6)', 600);
    if (S.boss && S.boss.alive) {
      for (let i = 0; i < 3; i++) Art.glyph(ctx, 'heart', -34 + i * 34, 106, 13, i < S.boss.hp ? '#ffca28' : 'rgba(255,255,255,0.2)');
      txt(ctx, S.boss.vuln ? 'BITE IT NOW!' : S.boss.sp.name + ': fill the chain to bite back', 0, 132, 15, S.boss.vuln ? '#ffe45e' : '#ffd9a0', 'center');
    }
    ctx.restore();
    // ---- top right: minimap (left of the pause button) and the team
    const ms = u * 0.9;
    const mw = m.GC * 43 * ms;
    let yy = pad + minimap(ctx, S, me, view.w - pad - 56 * u - mw, pad + 8, ms) + 14;
    if (S.players.length > 1) S.players.forEach((P, i) => {
      if (P === me) return;
      const x = view.w - pad;
      txt(ctx, P.name, x - 8 - P.maxHp * 15 * u, yy, 14 * u, DR.PCOL[i % 4], 'right', null, 600);
      for (let h = 0; h < P.maxHp; h++) Art.glyph(ctx, 'heart', x - 8 - h * 15 * u, yy, 6 * u, h < P.hp ? '#ff5c8a' : 'rgba(255,255,255,0.22)');
      yy += 22 * u;
      // pointer to an off-screen teammate
      const s = GS.Game.worldToScreen(P.x, P.y);
      if (s.x < 30 || s.x > view.w - 30 || s.y < 30 || s.y > view.h - 30) {
        const a = Math.atan2(s.y - view.h / 2, s.x - view.w / 2);
        const kk = Math.min((view.w / 2 - 40) / Math.abs(Math.cos(a) || 1e-6), (view.h / 2 - 40) / Math.abs(Math.sin(a) || 1e-6));
        const ax = view.w / 2 + Math.cos(a) * kk, ay = view.h / 2 + Math.sin(a) * kk;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(a);
        ctx.fillStyle = P.ko ? '#ff6b6b' : DR.PCOL[i % 4];
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-8, -10);
        ctx.lineTo(-8, 10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        if (P.ko) txt(ctx, 'HELP', ax - Math.cos(a) * 34, ay - Math.sin(a) * 34, 13, '#ff8a8a', 'center');
      }
    });
    // ---- bottom left: special move and dashes
    if (GS.Input.mode !== 'touch') {
      ctx.save();
      ctx.translate(pad, view.h - pad);
      ctx.scale(u, u);
      const ready = me.abCd <= 0, ax = 30, ay = -32;
      ctx.fillStyle = 'rgba(6,24,48,0.6)';
      ctx.beginPath();
      ctx.arc(ax, ay, 28, 0, TAU);
      ctx.fill();
      ring(ctx, ax, ay, 28, ready ? '#aef8ff' : 'rgba(255,255,255,0.3)', 3);
      if (!ready) { ctx.strokeStyle = '#aef8ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ax, ay, 28, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - me.abCd / me.abMax)); ctx.stroke(); }
      Art.glyph(ctx, me.hero.ability.glyph, ax, ay, 14, ready ? '#ffffff' : 'rgba(255,255,255,0.4)');
      for (let i = 0; i < me.stamMax; i++) {
        const kk = U.clamp(me.stam - i, 0, 1), px = 78 + i * 30;
        ctx.fillStyle = kk >= 1 ? '#7df9ff' : 'rgba(6,24,48,0.6)';
        ctx.beginPath();
        ctx.roundRect(px, -44, 24, 24, 7);
        ctx.fill();
        Art.glyph(ctx, 'arrow', px + 12, -32, 7, kk >= 1 ? '#06324a' : 'rgba(255,255,255,0.35)');
      }
      // relics carried
      let rx = 0;
      for (const id in me.relics) {
        const def = DS.relic(id);
        if (!def) continue;
        ctx.drawImage(badge(def.glyph, def.color), 78 + rx * 30, -82, 26, 26);
        if (me.relics[id] > 1) txt(ctx, String(me.relics[id]), 78 + rx * 30 + 22, -60, 12, '#ffffff', 'center');
        rx++;
      }
      ctx.restore();
    }
    // ---- messages
    if (ui.banner && ui.banner.t < ui.banner.dur) {
      const b = ui.banner, a = Math.min(U.clamp(b.t / 0.3, 0, 1), U.clamp((b.dur - b.t) / 0.4, 0, 1)), bs = U.clamp(view.w / 900, 0.6, 1);
      ctx.globalAlpha = a;
      ctx.font = '700 ' + 42 * bs + 'px Fredoka, sans-serif';
      const tw = ctx.measureText(b.text).width;
      ctx.fillStyle = 'rgba(6,24,48,0.6)';
      ctx.beginPath();
      ctx.roundRect(view.w / 2 - tw / 2 - 30, view.h * 0.27 - 40 * bs, tw + 60, (b.sub ? 104 : 80) * bs, 28 * bs);
      ctx.fill();
      txt(ctx, b.text, view.w / 2, view.h * 0.27, 42 * bs, b.color || '#ffffff', 'center');
      if (b.sub) txt(ctx, b.sub, view.w / 2, view.h * 0.27 + 42 * bs, 20 * bs, '#ffe9a8', 'center');
      ctx.globalAlpha = 1;
    }
    if (ui.hint && ui.hint.t < ui.hint.dur) {
      const h = ui.hint, a = Math.min(U.clamp(h.t / 0.3, 0, 1), U.clamp((h.dur - h.t) / 0.4, 0, 1)), hs = U.clamp(view.w / 900, 0.62, 1);
      ctx.globalAlpha = a;
      ctx.font = '600 ' + 20 * hs + 'px Fredoka, sans-serif';
      const tw = ctx.measureText(h.text).width, y = view.h - pad - 70 * u;
      ctx.fillStyle = 'rgba(6,24,48,0.8)';
      ctx.beginPath();
      ctx.roundRect(view.w / 2 - tw / 2 - 22, y - 21 * hs, tw + 44, 42 * hs, 21 * hs);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125,249,255,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      txt(ctx, h.text, view.w / 2, y + 1, 20 * hs, '#ffffff', 'center', false, 600);
      ctx.globalAlpha = 1;
    }
    const st = GS.Input.stick;
    if (GS.Input.mode === 'touch' && st) {
      const k = view.w / GS.Game.cssW;
      ring(ctx, st.ox * k, st.oy * k, 64 * k, 'rgba(255,255,255,0.35)', 3);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(st.x * k, st.y * k, 26 * k, 0, TAU);
      ctx.fill();
    }
  };
})();
