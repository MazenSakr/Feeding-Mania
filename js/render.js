/* Feeding Mania 5 — world renderer and in-game HUD */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U, D = GS.Data, Art = GS.Art, FX = GS.FX, BG = GS.BG, W = GS.World;
  const TAU = U.TAU;
  const R = (GS.Render = {});
  const FONT = 'Fredoka, "Trebuchet MS", "Segoe UI", sans-serif';

  let darkCv = null, darkCtx = null;
  const glowCache = new Map();
  function glowSprite(color) {
    let g = glowCache.get(color);
    if (g) return g;
    g = U.makeCanvas(96, 96);
    const c = g.getContext('2d');
    const gr = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    gr.addColorStop(0, U.rgba(color, 0.9));
    gr.addColorStop(0.3, U.rgba(color, 0.4));
    gr.addColorStop(1, U.rgba(color, 0));
    c.fillStyle = gr;
    c.fillRect(0, 0, 96, 96);
    glowCache.set(color, g);
    return g;
  }
  function glow(ctx, color, x, y, r, a) {
    ctx.globalAlpha = a;
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function txt(ctx, s, x, y, size, color, align, stroke, weight) {
    ctx.font = (weight || 700) + ' ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    if (stroke !== false) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, size * 0.2);
      ctx.strokeStyle = stroke || 'rgba(6,24,48,0.85)';
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }
  R.txt = txt;
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawStunStars(ctx, x, y, r, t) {
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i / 3) * TAU;
      Art.glyph(ctx, 'star', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.35, 5, '#ffe45e');
    }
  }

  function drawFishEnt(ctx, Z, f, t, P, glowOn) {
    const sp = f.sp;
    const spr = Art.sprite(sp.id, sp.art, f.baseL, f.mouthT > 0 && !sp.art.custom);
    let scale = f.sc;
    const puffed = sp.id === 'spikepuff' && f.puffT > 0;
    if (puffed) scale *= 1 + 0.75 * Math.min(1, (2.6 - f.puffT) * 6, f.puffT * 5);
    const born = Math.min(1, f.born * 2.5);
    const isThreat = W.threat(Z, f);
    if (isThreat && glowOn && P && P.dead <= 0) {
      const d2 = U.dist2(f.x, f.y, P.x, P.y);
      if (d2 < 520 * 520) {
        const hot = W.hot(f);
        const a = (hot ? 0.75 : 0.42) * (1 - Math.sqrt(d2) / 560) * (0.8 + 0.2 * Math.sin(t * 6));
        glow(ctx, '#ff2a3c', f.x, f.y, f.L * 0.8 + 14, a * born);
      }
    }
    if (Z.phase === 'apex' && f === Z.apexFish) glow(ctx, '#ffca28', f.x, f.y, f.L * 0.85, 0.5 + 0.2 * Math.sin(t * 8));
    const amp = f.stun > 0 ? 0.25 : f.st === 'flee' || f.st === 'chase' || f.st === 'lunge' ? 1.5 : f.st === 'wind' ? 0.3 : 1;
    if (born < 1) ctx.globalAlpha = born;
    Art.drawFish(ctx, spr, f.x, f.y, f.flip, f.pitch, f.phase, amp, scale);
    ctx.globalAlpha = 1;
    if (puffed) {
      ctx.strokeStyle = '#4f6a22';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      const rr = f.rad * scale * 1.02;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU + 0.2;
        ctx.beginPath();
        ctx.moveTo(f.x + Math.cos(a) * rr * 0.9, f.y + Math.sin(a) * rr * 0.9);
        ctx.lineTo(f.x + Math.cos(a) * (rr + 9), f.y + Math.sin(a) * (rr + 9));
        ctx.stroke();
      }
    }
    if (f.stun > 0) drawStunStars(ctx, f.x + f.dir * f.L * 0.25, f.y - f.rad - 10, f.L * 0.16 + 6, t);
    else if (f.st === 'alert' || f.st === 'wind') {
      const k = 1 + 0.2 * Math.sin(t * 22);
      txt(ctx, f.st === 'wind' ? '!!' : '!', f.x + f.dir * f.L * 0.2, f.y - f.rad - 22, 34 * k, '#ff3b3b', 'center', '#ffffff');
    } else if (f.st === 'tired' && isThreat) {
      // out of breath: harmless for a moment
      ctx.fillStyle = 'rgba(190,235,255,0.9)';
      for (let i = 0; i < 3; i++) {
        const k = (t * 1.4 + i / 3) % 1;
        ctx.globalAlpha = 1 - k;
        ctx.beginPath();
        ctx.arc(f.x + f.dir * f.L * 0.34 + Math.sin(i * 2.1) * 8, f.y - f.rad - 6 - k * 26, 3.2 - k * 1.5, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawPlayer(ctx, Z, P, t) {
    if (P.dead > 0) return;
    const hero = Z.run.hero;
    const spr = Art.sprite('hero-' + hero.id, hero.art, P.L, P.mouthT > 0);
    let scale = P.drawL / P.L;
    if (P.growPulse > 0) scale *= 1 + Math.sin(P.growPulse * 18) * 0.08 * P.growPulse;
    const blink = P.inv > 0 && Z.phase !== 'cleared' && P.chargeT <= 0 && Math.sin(t * 28) > 0.2;
    // riptide aura
    if (P.ripT > 0) {
      const mx = P.x + P.dir * P.L * 0.34;
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const k = ((t * 1.6 + i / 7) % 1);
        const a = (i / 7 - 0.5) * 1.5;
        const r0 = 250 * (1 - k), r1 = r0 - 34;
        ctx.globalAlpha = k * 0.55;
        ctx.strokeStyle = '#aef8ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(mx + P.dir * Math.cos(a) * r0, P.y + Math.sin(a) * r0);
        ctx.lineTo(mx + P.dir * Math.cos(a) * Math.max(8, r1), P.y + Math.sin(a) * Math.max(8, r1));
        ctx.stroke();
      }
      ctx.restore();
      glow(ctx, '#7df9ff', P.x, P.y, P.drawL * 1.1, 0.45 + 0.15 * Math.sin(t * 10));
    }
    if (P.lureT > 0) glow(ctx, '#aef8ff', P.x, P.y, 120 + Math.sin(t * 6) * 16, 0.5);
    if (P.windT > 0) glow(ctx, '#aef8ff', P.x, P.y, P.drawL * 0.9, 0.35);
    if (P.chargeT > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const oy = (i - 2) * P.L * 0.16;
        ctx.beginPath();
        ctx.moveTo(P.x - P.ddx * P.L * 0.5 - P.ddy * oy, P.y - P.ddy * P.L * 0.5 + P.ddx * oy);
        ctx.lineTo(P.x - P.ddx * (P.L * 1.3 + (i % 2) * 20) - P.ddy * oy, P.y - P.ddy * (P.L * 1.3 + (i % 2) * 20) + P.ddx * oy);
        ctx.stroke();
      }
    }
    if (P.hiddenT > 0) ctx.globalAlpha = 0.45;
    if (blink) ctx.globalAlpha = 0.4;
    const amp = P.stun > 0 ? 0.3 : 0.8 + Math.min(1.2, Math.hypot(P.vx, P.vy) / 300);
    Art.drawFish(ctx, spr, P.x, P.y, P.flip, P.pitch, P.phase, amp, scale);
    ctx.globalAlpha = 1;
    if (P.balloonT > 0) {
      ctx.strokeStyle = '#8a5a12';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      const rr = P.drawL * 0.36;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + t;
        ctx.beginPath();
        ctx.moveTo(P.x + Math.cos(a) * rr, P.y + Math.sin(a) * rr);
        ctx.lineTo(P.x + Math.cos(a) * (rr + 10), P.y + Math.sin(a) * (rr + 10));
        ctx.stroke();
      }
    }
    if (P.shield) {
      const rr = P.drawL * 0.62 + 6;
      const g = ctx.createRadialGradient(P.x - rr * 0.3, P.y - rr * 0.3, rr * 0.2, P.x, P.y, rr);
      g.addColorStop(0, 'rgba(160,190,255,0.05)');
      g.addColorStop(0.8, 'rgba(140,170,255,0.16)');
      g.addColorStop(1, 'rgba(190,210,255,0.55)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(P.x, P.y, rr * (1 + Math.sin(t * 4) * 0.03), 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,230,255,0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (P.stun > 0) drawStunStars(ctx, P.x, P.y - P.rad - 14, P.L * 0.3 + 6, t);
    if (P.hook) {
      const k = U.clamp(P.struggle, 0, 1);
      ctx.fillStyle = 'rgba(6,24,48,0.7)';
      rrect(ctx, P.x - 44, P.y + P.L * 0.6, 88, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#ffe45e';
      rrect(ctx, P.x - 42, P.y + P.L * 0.6 + 2, 84 * k, 8, 4);
      ctx.fill();
    }
  }

  function drawHook(ctx, Z, h, t) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(h.x, -400);
    ctx.lineTo(h.x, h.y - 14);
    ctx.stroke();
    // bobber-ish weight
    ctx.fillStyle = '#e04a3a';
    ctx.beginPath();
    ctx.arc(h.x, h.y - 18, 4.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#c9d2da';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(h.x, h.y - 14);
    ctx.lineTo(h.x, h.y + 6);
    ctx.arc(h.x - 7, h.y + 6, 7, 0, Math.PI * 0.9);
    ctx.stroke();
    if (h.bait) {
      // a wriggling worm
      ctx.strokeStyle = '#ff8fa3';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const k = i / 6;
        ctx.lineTo(h.x - 9 + Math.sin(t * 9 + k * 5) * 4 * k, h.y + 8 + k * 20);
      }
      ctx.stroke();
      ctx.strokeStyle = '#ffc2cd';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawIcicle(ctx, ic, t) {
    const sx = ic.st === 'shake' ? Math.sin(t * 60) * 2.2 : 0;
    const g = ctx.createLinearGradient(ic.x - 12, 0, ic.x + 12, 0);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#bfe8ff');
    g.addColorStop(1, '#7fbfe6');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ic.x - 11 + sx, ic.y);
    ctx.lineTo(ic.x + 11 + sx, ic.y);
    ctx.lineTo(ic.x + sx * 0.3, ic.y + ic.len);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (ic.st === 'shake') {
      // landing marker
      ctx.strokeStyle = 'rgba(255,80,80,' + (0.35 + 0.3 * Math.sin(t * 20)) + ')';
      ctx.setLineDash([8, 10]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ic.x, ic.y + ic.len + 6);
      ctx.lineTo(ic.x, ic.y + 900);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawInk(ctx, k, t) {
    const a = Math.min(1, k.t * 3) * Math.min(1, (k.life - k.t) / 1.5);
    for (let i = 0; i < 7; i++) {
      const an = (i / 7) * TAU + t * 0.2 * (i % 2 ? 1 : -1);
      const rr = k.r * (0.55 + 0.12 * Math.sin(t * 1.3 + i));
      const x = k.x + Math.cos(an) * k.r * 0.42, y = k.y + Math.sin(an) * k.r * 0.36;
      const g = ctx.createRadialGradient(x, y, rr * 0.1, x, y, rr);
      g.addColorStop(0, 'rgba(12,8,24,' + 0.72 * a + ')');
      g.addColorStop(1, 'rgba(12,8,24,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, TAU);
      ctx.fill();
    }
  }

  /* ------------------------------------------------------------------ */
  R.drawWorld = function (ctx, G) {
    const Z = G.zone, view = G.view, cam = G.cam, t = G.time;
    const S = view.scale, z = cam.zoom;
    const P = Z.player;
    ctx.setTransform(S, 0, 0, S, 0, 0);
    BG.drawWater(ctx, Z, cam, view, t);
    const ox = view.w / 2 - cam.x * z + FX.sx, oy = view.h / 2 - cam.y * z + FX.sy;
    ctx.setTransform(S * z, 0, 0, S * z, S * ox, S * oy);
    const x0 = cam.x - view.w / 2 / z - 30, x1 = cam.x + view.w / 2 / z + 30;
    const y0 = cam.y - view.h / 2 / z - 30, y1 = cam.y + view.h / 2 / z + 30;
    const vis = (x, y, m) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m;

    BG.drawBack(ctx, Z, cam, view, t, x0, x1);
    BG.drawSurface(ctx, Z, cam, view, t, x0, x1);

    // vents
    for (const v of Z.vents) {
      if (v.x < x0 - 200 || v.x > x1 + 200) continue;
      const vy = Z.duneY(v.x);
      const hot = v.st === 'erupt' ? 1 : v.st === 'warn' ? 0.6 + 0.4 * Math.sin(t * 30) : 0.25 + 0.1 * Math.sin(t * 2 + v.x);
      ctx.fillStyle = '#231a16';
      ctx.beginPath();
      ctx.moveTo(v.x - 46, vy + 14);
      ctx.quadraticCurveTo(v.x - 30, vy - 26, v.x - 18, vy - 34);
      ctx.lineTo(v.x + 18, vy - 34);
      ctx.quadraticCurveTo(v.x + 30, vy - 26, v.x + 46, vy + 14);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, '#ff7a3a', v.x, vy - 34, 60 + hot * 60, hot * 0.8);
      if (v.st === 'erupt') {
        const g = ctx.createLinearGradient(0, vy - 620, 0, vy);
        g.addColorStop(0, 'rgba(255,150,80,0)');
        g.addColorStop(1, 'rgba(255,170,90,0.4)');
        ctx.fillStyle = g;
        ctx.fillRect(v.x - 50, vy - 620, 100, 600);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // clams
    for (const c of Z.clams) {
      if (c.x < x0 - 60 || c.x > x1 + 60) continue;
      const wob = W.clamWarn(c, Z.t) ? Math.sin(t * 40) * 2 : 0;
      Art.drawClam(ctx, c.x + wob, c.y, c.s, c.open, c.pearl, t);
    }
    // mines
    for (const m of Z.mines) {
      if (!m.alive || m.x < x0 - 60 || m.x > x1 + 60) continue;
      ctx.strokeStyle = 'rgba(30,36,42,0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(m.x, m.y + m.r);
      ctx.quadraticCurveTo(m.x + Math.sin(t + m.x) * 10, (m.y + Z.floor) / 2, m.x + 6, Z.duneY(m.x) + 10);
      ctx.stroke();
      ctx.setLineDash([]);
      Art.drawMine(ctx, m.x, m.y + Math.sin(t * 1.2 + m.x) * 4, m.r, t, m.fuse);
    }
    for (const h of Z.hooks) if (h.x > x0 - 40 && h.x < x1 + 40) drawHook(ctx, Z, h, t);
    for (const ic of Z.icicles) drawIcicle(ctx, ic, t);

    // creatures: big ones first so the small ones stay readable on top
    const glowOn = GS.Save.data.opts.glow !== false;
    const list = R._list || (R._list = []);
    list.length = 0;
    for (const f of Z.fish) if (f.alive && vis(f.x, f.y, f.L)) list.push(f);
    list.sort((a, b) => b.L - a.L);
    for (const f of list) drawFishEnt(ctx, Z, f, t, P, glowOn);
    for (const b of Z.buddies) {
      const sp = D.SPECIES.remora;
      Art.drawFish(ctx, Art.sprite('remora', sp.art, 26, false), b.x, b.y, b.flip, 0, b.phase, 1.2, 1);
    }
    if (P) drawPlayer(ctx, Z, P, t);

    for (const j of Z.jellies) if (vis(j.x, j.y, 90)) Art.drawJelly(ctx, j.x, j.y, j.r, t + j.ph, j.col, j.cd > 2 ? 0.25 : 0.9);
    for (const b of Z.bubbles) {
      const def = D.powerById(b.type);
      Art.drawBubble(ctx, b.x, b.y, 24, def.glyph, def.color, b.t + b.ph);
    }
    for (const p of Z.pearls) {
      if (p.t > 10 && Math.sin(t * 20) > 0) continue;
      Art.drawPearl(ctx, p.x, p.y, 7, p.dark);
    }
    FX.draw(ctx, x0, y0, x1, y1);
    BG.drawFront(ctx, Z, cam, view, t, x0, x1);
    for (const k of Z.inks) if (vis(k.x, k.y, k.r)) drawInk(ctx, k, t);

    // --- darkness and lights
    const dark = Z.biome.dark;
    if (dark > 0.05) {
      const dw = Math.ceil(ctx.canvas.width / 3), dh = Math.ceil(ctx.canvas.height / 3);
      if (!darkCv || darkCv.width !== dw || darkCv.height !== dh) {
        darkCv = U.makeCanvas(dw, dh);
        darkCtx = darkCv.getContext('2d');
      }
      const dc = darkCtx;
      dc.setTransform(1, 0, 0, 1, 0, 0);
      dc.globalCompositeOperation = 'source-over';
      dc.clearRect(0, 0, dw, dh);
      dc.fillStyle = 'rgba(2,4,16,' + dark + ')';
      dc.fillRect(0, 0, dw, dh);
      const k = (S * z) / 3;
      dc.setTransform(k, 0, 0, k, (S * ox) / 3, (S * oy) / 3);
      dc.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, a) => {
        const g = dc.createRadialGradient(x, y, r * 0.15, x, y, r);
        g.addColorStop(0, 'rgba(0,0,0,' + a + ')');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        dc.fillStyle = g;
        dc.beginPath();
        dc.arc(x, y, r, 0, TAU);
        dc.fill();
      };
      if (P && P.dead <= 0) {
        const lr = (250 + P.L * 0.9) * (Z.run.hero.stats.light || 1) * (P.ripT > 0 ? 1.25 : 1);
        hole(P.x, P.y, lr, 1);
        hole(P.x, P.y, lr * 0.6, 0.8);
      } else if (!P) hole(cam.x, cam.y, 520, 0.8);
      for (const f of list) {
        if (f.sp.glow) hole(f.x, f.y, f.L * 0.9 + 26, 0.75);
        if (f.sp.lureLight) hole(f.x + f.dir * f.L * 0.5, f.y - f.L * 0.42, 70, 0.9);
      }
      for (const j of Z.jellies) if (vis(j.x, j.y, 90)) hole(j.x, j.y, j.r * 3, 0.7);
      for (const b of Z.bubbles) hole(b.x, b.y, 80, 0.9);
      for (const c of Z.clams) if (c.pearl && c.open > 0.3) hole(c.x, c.y - 8, 60, 0.8);
      for (const v of Z.vents) hole(v.x, Z.duneY(v.x) - 60, v.st === 'erupt' ? 260 : 120, 0.75);
      for (const p of Z.pearls) hole(p.x, p.y, 40, 0.8);
      for (const p of FX.parts) if (p.type === 'ring') hole(p.x, p.y, p.r1 * 1.2, 0.5 * (1 - p.t / p.life));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(darkCv, 0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.setTransform(S * z, 0, 0, S * z, S * ox, S * oy);
      // glows on top of the dark
      ctx.globalCompositeOperation = 'lighter';
      for (const f of list) {
        if (f.sp.glow) glow(ctx, f.sp.glow, f.x, f.y, f.L * 0.55 + 10, 0.4 * dark + 0.1 * Math.sin(t * 3 + f.wig));
        if (f.sp.lureLight) glow(ctx, f.sp.glow, f.x + f.dir * f.L * 0.5, f.y - f.L * 0.42, 34 + Math.sin(t * 4) * 6, 0.9);
        else if (W.threat(Z, f) && !f.sp.glow) {
          // eyes in the dark
          glow(ctx, '#ff5a4a', f.x + f.dir * f.L * 0.3, f.y - f.L * 0.04, 9, 0.8 * dark);
        }
      }
      for (const j of Z.jellies) if (vis(j.x, j.y, 90)) glow(ctx, j.col, j.x, j.y, j.r * 1.8, 0.35 * dark);
      ctx.globalCompositeOperation = 'source-over';
    }
    FX.drawTexts(ctx, false);

    // --- screen-space overlays
    ctx.setTransform(S, 0, 0, S, 0, 0);
    if (P) {
      if (P.ripT > 0) vignette(ctx, view, '#22e0ff', 0.28 + 0.08 * Math.sin(t * 9));
      else if (Z.danger > 0.05) vignette(ctx, view, '#ff1a2a', 0.2 * Z.danger);
      if (Z.slackT > 0) {
        ctx.fillStyle = 'rgba(120,160,255,0.10)';
        ctx.fillRect(0, 0, view.w, view.h);
      }
      if (Z.phase === 'apex') vignette(ctx, view, '#ffb300', 0.14 + 0.05 * Math.sin(t * 6));
    }
    if (FX.flashA > 0) {
      ctx.globalAlpha = FX.flashA;
      ctx.fillStyle = FX.flashC;
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.globalAlpha = 1;
    }
  };

  const vigCache = new Map();
  function vignette(ctx, view, color, a) {
    let cv = vigCache.get(color);
    if (!cv) {
      cv = U.makeCanvas(128, 128);
      const c = cv.getContext('2d');
      const g = c.createRadialGradient(64, 64, 46, 64, 64, 96);
      g.addColorStop(0, U.rgba(color, 0));
      g.addColorStop(1, U.rgba(color, 1));
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      vigCache.set(color, cv);
    }
    ctx.globalAlpha = U.clamp(a, 0, 1);
    ctx.drawImage(cv, 0, 0, view.w, view.h);
    ctx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ */
  /* HUD                                                                 */
  function pointer(ctx, G, wx, wy, color, glyph) {
    const view = G.view;
    const s = G.worldToScreen(wx, wy);
    const m = 46;
    if (s.x > m && s.x < view.w - m && s.y > m && s.y < view.h - m) return;
    const cx = view.w / 2, cy = view.h / 2;
    const a = Math.atan2(s.y - cy, s.x - cx);
    const k = Math.min((view.w / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (view.h / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
    const x = cx + Math.cos(a) * k, y = cy + Math.sin(a) * k;
    ctx.save();
    ctx.translate(x, y);
    const pul = 1 + 0.12 * Math.sin(G.time * 9);
    ctx.scale(pul, pul);
    ctx.fillStyle = 'rgba(6,24,48,0.75)';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
    Art.glyph(ctx, glyph, 0, 0, 11, color);
    ctx.rotate(a);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(34, 0);
    ctx.lineTo(24, -8);
    ctx.lineTo(24, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  R.drawHUD = function (ctx, G) {
    const Z = G.zone, view = G.view, run = G.run, P = Z.player, t = G.time;
    const S = view.scale;
    ctx.setTransform(S, 0, 0, S, 0, 0);
    FX.drawTexts(ctx, true);
    if (!P || !run) return;
    const ui = U.clamp(view.w / 1000, 0.62, 1);
    const pad = 16 * ui + (view.safe || 0);

    // off-screen pointers
    if (Z.phase === 'apex' && Z.apexFish && Z.apexFish.alive) pointer(ctx, G, Z.apexFish.x, Z.apexFish.y, '#ffca28', 'crown');
    else if (Z.phase === 'grow') {
      for (const f of Z.fish) if (f.alive && (f.st === 'chase' || f.st === 'lunge' || f.st === 'wind') && W.threat(Z, f)) pointer(ctx, G, f.x, f.y, '#ff4a4a', 'fang');
    }

    // --- score, chain
    ctx.save();
    ctx.translate(pad, pad);
    ctx.scale(ui, ui);
    txt(ctx, 'SCORE', 2, 8, 13, 'rgba(255,255,255,0.8)', 'left', 'rgba(6,24,48,0.6)', 600);
    const shown = G.scoreShown;
    txt(ctx, U.fmt(shown), 0, 36, 38, '#ffffff', 'left');
    const mult = W.chainMult(P.chain);
    if (P.chain > 0) {
      const col = mult >= 8 ? '#ff7ad9' : mult >= 5 ? '#ff9a3c' : mult >= 3 ? '#ffe45e' : '#ffffff';
      const pulse = 1 + Math.max(0, 0.25 - (Z.t - P.lastEat)) * 1.2;
      ctx.save();
      ctx.translate(34, 80);
      ctx.scale(pulse, pulse);
      txt(ctx, '×' + mult, 0, 0, 34, col, 'center');
      ctx.restore();
      // chain timer
      const k = P.ripT > 0 || P.windT > 0 ? 1 : U.clamp(P.chainT / P.chainDur, 0, 1);
      ctx.fillStyle = 'rgba(6,24,48,0.6)';
      rrect(ctx, 70, 70, 130, 10, 5);
      ctx.fill();
      ctx.fillStyle = col;
      rrect(ctx, 71.5, 71.5, 127 * k, 7, 3.5);
      ctx.fill();
      const nx = W.chainNext(P.chain);
      txt(ctx, P.chain + ' chain' + (nx ? '  ·  ×' + (mult + 1) + ' at ' + nx[1] : ''), 70, 92, 12.5, 'rgba(255,255,255,0.9)', 'left', 'rgba(6,24,48,0.6)', 600);
    }
    ctx.restore();

    // --- lives & pearls (top right, left of the pause button)
    ctx.save();
    const narrow = view.w < 820;
    if (narrow) ctx.translate(view.w - pad, pad + 62 * ui + 14);
    else ctx.translate(view.w - pad - 54 * ui, pad);
    ctx.scale(ui, ui);
    if (run.mode === 'rush') {
      const tl = run.timeLeft;
      const urgent = tl < 15;
      txt(ctx, U.fmtTime(Math.ceil(tl)), 0, 24, 36 * (urgent ? 1 + 0.08 * Math.sin(t * 12) : 1), urgent ? '#ff6b6b' : '#ffffff', 'right');
    } else {
      const n = run.lives;
      if (n <= 5) for (let i = 0; i < n; i++) Art.glyph(ctx, 'heart', -14 - i * 30, 22, 12, '#ff5c8a');
      else {
        Art.glyph(ctx, 'heart', -14, 22, 12, '#ff5c8a');
        txt(ctx, '×' + n, -32, 23, 24, '#ffffff', 'right');
      }
    }
    Art.drawPearl(ctx, -14, 58, 9, false);
    txt(ctx, U.fmt(run.pearls), -30, 59, 22, '#ffe9f3', 'right');
    ctx.restore();

    // --- food chain ladder (top centre)
    ctx.save();
    ctx.translate(view.w / 2, pad + 4 * ui);
    const lu = U.clamp(view.w / 760, 0.55, 1);
    ctx.scale(lu, lu);
    const slot = 62, n = 5, lw = slot * n;
    ctx.fillStyle = 'rgba(6,24,48,0.5)';
    rrect(ctx, -lw / 2 - 12, 0, lw + 24, 64, 32);
    ctx.fill();
    const apexPhase = Z.phase === 'apex' || Z.phase === 'cleared';
    for (let i = 0; i < n; i++) {
      const sp = D.SPECIES[Z.biome.chain[i]];
      const cx = -lw / 2 + slot * (i + 0.5), cy = 32;
      const can = apexPhase || i + 1 <= Z.rank;
      const next = !apexPhase && i + 1 === Z.rank + 1;
      // connector with growth progress
      if (i < n - 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + 26, cy);
        ctx.lineTo(cx + slot - 26, cy);
        ctx.stroke();
      }
      ctx.fillStyle = can ? 'rgba(125,255,176,0.22)' : 'rgba(255,90,90,0.16)';
      ctx.beginPath();
      ctx.arc(cx, cy, 25, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = can ? '#7dffb0' : 'rgba(255,120,120,0.55)';
      ctx.stroke();
      if (next || (i === 4 && Z.rank === 4 && !apexPhase)) {
        const k = U.clamp(Z.growth / Z.need[Z.rank], 0, 1);
        ctx.strokeStyle = '#ffe45e';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, 25, -Math.PI / 2, -Math.PI / 2 + TAU * G.growShown);
        ctx.stroke();
        if (k > 0.85) glow(ctx, '#ffe45e', cx, cy, 40, 0.3 + 0.2 * Math.sin(t * 10));
      }
      const spr = Art.sprite(sp.id, sp.art, sp.art.custom ? 40 : 46, false);
      const fit = Math.min(40 / spr.w, 32 / spr.h);
      ctx.globalAlpha = can ? 1 : 0.6;
      Art.drawStill(ctx, spr, cx, cy, fit, 1);
      ctx.globalAlpha = 1;
      if (i === 4) Art.glyph(ctx, 'crown', cx + 17, cy - 20, 8, '#ffca28');
    }
    if (Z.phase === 'apex') {
      const k = U.clamp(Z.apexT / Z.apexMax, 0, 1);
      ctx.fillStyle = 'rgba(6,24,48,0.6)';
      rrect(ctx, -150, 74, 300, 16, 8);
      ctx.fill();
      ctx.fillStyle = k < 0.3 ? '#ff6b6b' : '#ffca28';
      rrect(ctx, -148, 76, 296 * k, 12, 6);
      ctx.fill();
      txt(ctx, 'HUNT THE ' + (Z.apexFish ? Z.apexFish.sp.name.toUpperCase() : 'APEX') + '  ' + Math.ceil(Z.apexT) + 's', 0, 104, 17, '#ffe9a8', 'center');
    } else {
      const label = run.mode === 'rush' ? Z.biome.name : 'Zone ' + Z.num + '  ·  ' + Z.biome.name;
      txt(ctx, label, 0, 78, 14, 'rgba(255,255,255,0.9)', 'center', 'rgba(6,24,48,0.6)', 600);
    }
    ctx.restore();

    // --- bottom left: dash pips + ability
    const touch = GS.Input.mode === 'touch';
    ctx.save();
    ctx.translate(pad, view.h - pad);
    ctx.scale(ui, ui);
    if (!touch) {
      const hero = run.hero;
      // ability badge
      const ready = P.abCd <= 0;
      const ax = 30, ay = -32;
      ctx.fillStyle = 'rgba(6,24,48,0.6)';
      ctx.beginPath();
      ctx.arc(ax, ay, 28, 0, TAU);
      ctx.fill();
      if (ready) glow(ctx, '#aef8ff', ax, ay, 44, 0.35 + 0.2 * Math.sin(t * 5));
      ctx.strokeStyle = ready ? '#aef8ff' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ax, ay, 28, 0, TAU);
      ctx.stroke();
      if (!ready) {
        ctx.strokeStyle = '#aef8ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(ax, ay, 28, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - P.abCd / P.abMax));
        ctx.stroke();
      }
      Art.glyph(ctx, hero.ability.glyph, ax, ay, 14, ready ? '#ffffff' : 'rgba(255,255,255,0.4)');
      txt(ctx, GS.Input.mode === 'pad' ? 'X' : 'E', ax + 22, ay + 22, 13, '#ffffff', 'center', 'rgba(6,24,48,0.9)');
      // dash pips
      for (let i = 0; i < P.stamMax; i++) {
        const k = U.clamp(P.stam - i, 0, 1);
        const px = 78 + i * 30, py = -32;
        ctx.fillStyle = 'rgba(6,24,48,0.6)';
        rrect(ctx, px, py - 12, 24, 24, 7);
        ctx.fill();
        if (k > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(px, py + 12 - 24 * k, 24, 24 * k);
          ctx.clip();
          ctx.fillStyle = k >= 1 ? '#7df9ff' : 'rgba(125,249,255,0.5)';
          rrect(ctx, px + 2, py - 10, 20, 20, 5);
          ctx.fill();
          ctx.restore();
        }
        Art.glyph(ctx, 'arrow', px + 12, py, 7, k >= 1 ? '#06324a' : 'rgba(255,255,255,0.35)');
      }
    }
    ctx.restore();

    // --- riptide meter (bottom centre)
    ctx.save();
    ctx.translate(view.w / 2, view.h - pad - 14 * ui);
    ctx.scale(ui, ui);
    const mw = 300;
    const active = P.ripT > 0;
    const k = active ? P.ripT / P.ripDur : U.clamp(P.rip, 0, 1);
    ctx.fillStyle = 'rgba(6,24,48,0.6)';
    rrect(ctx, -mw / 2, -9, mw, 18, 9);
    ctx.fill();
    if (k > 0) {
      ctx.save();
      rrect(ctx, -mw / 2 + 2, -7, (mw - 4) * k, 14, 7);
      ctx.clip();
      const g = ctx.createLinearGradient(-mw / 2, 0, mw / 2, 0);
      g.addColorStop(0, active ? '#7df9ff' : '#1fa3ff');
      g.addColorStop(1, active ? '#ffffff' : '#7df9ff');
      ctx.fillStyle = g;
      ctx.fillRect(-mw / 2, -8, mw, 16);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      for (let x = -mw / 2; x <= mw / 2; x += 8) ctx.lineTo(x, -2 + Math.sin(x * 0.08 + t * 6) * 2.5);
      ctx.lineTo(mw / 2, -9);
      ctx.lineTo(-mw / 2, -9);
      ctx.fill();
      ctx.restore();
    }
    Art.glyph(ctx, 'wave', -mw / 2 - 18, 0, 9, active ? '#ffffff' : '#7df9ff');
    if (active) txt(ctx, 'RIPTIDE  ×2', 0, -26, 20 * (1 + 0.06 * Math.sin(t * 12)), '#aef8ff', 'center');
    // timed power-ups
    const pw = [];
    if (Z.tideT > 0) pw.push(['tide', Z.tideT]);
    if (Z.slackT > 0) pw.push(['slack', Z.slackT]);
    if (Z.goldT > 0) pw.push(['gold', Z.goldT]);
    if (Z.doubleT > 0) pw.push(['double', Z.doubleT]);
    pw.forEach((p, i) => {
      const def = D.powerById(p[0]);
      const x = (i - (pw.length - 1) / 2) * 50, y = active ? -66 : -44;
      ctx.fillStyle = 'rgba(6,24,48,0.6)';
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * (p[1] / def.dur));
      ctx.stroke();
      Art.glyph(ctx, def.glyph, x, y, 10, '#ffffff');
    });
    ctx.restore();

    // --- banner
    const b = G.bannerS;
    if (b && b.t < b.dur) {
      const kin = U.clamp(b.t / 0.35, 0, 1), kout = U.clamp((b.dur - b.t) / 0.4, 0, 1);
      const a = Math.min(kin, kout);
      const y = view.h * 0.3 - (1 - U.easeOutBack(kin)) * 40;
      ctx.globalAlpha = a;
      const bs = U.clamp(view.w / 900, 0.6, 1);
      ctx.font = '700 ' + 46 * bs + 'px ' + FONT;
      const tw = ctx.measureText(b.text).width + (b.sp ? 90 * bs : 0);
      ctx.fillStyle = 'rgba(6,24,48,0.55)';
      rrect(ctx, view.w / 2 - tw / 2 - 30, y - 42 * bs, tw + 60, (b.sub ? 112 : 84) * bs, 30 * bs);
      ctx.fill();
      let tx = view.w / 2;
      if (b.sp) {
        const spr = Art.sprite(b.sp.id, b.sp.art, b.sp.art.custom ? 60 : 70, false);
        const fit = Math.min((76 * bs) / spr.w, (56 * bs) / spr.h);
        Art.drawStill(ctx, spr, view.w / 2 - tw / 2 + 34 * bs, y, fit, 1);
        tx += 40 * bs;
      }
      txt(ctx, b.text, tx, y, 46 * bs, b.color || '#ffffff', 'center');
      if (b.sub) txt(ctx, b.sub, view.w / 2, y + 46 * bs, 22 * bs, '#ffe9a8', 'center');
      ctx.globalAlpha = 1;
    }
    // --- hint
    const h = G.hintS;
    if (h && h.t < h.dur) {
      const a = Math.min(U.clamp(h.t / 0.3, 0, 1), U.clamp((h.dur - h.t) / 0.4, 0, 1));
      ctx.globalAlpha = a;
      const hs = U.clamp(view.w / 900, 0.62, 1);
      ctx.font = '600 ' + 21 * hs + 'px ' + FONT;
      const tw = ctx.measureText(h.text).width;
      const y = view.h - pad - 96 * ui;
      ctx.fillStyle = 'rgba(6,24,48,0.78)';
      rrect(ctx, view.w / 2 - tw / 2 - 22, y - 22 * hs, tw + 44, 44 * hs, 22 * hs);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125,249,255,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      txt(ctx, h.text, view.w / 2, y + 1, 21 * hs, '#ffffff', 'center', false, 600);
      ctx.globalAlpha = 1;
    }
    // --- touch joystick ghost
    const st = GS.Input.stick;
    if (touch && st) {
      const k = view.w / G.cssW;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(st.ox * k, st.oy * k, 64 * k, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(st.x * k, st.y * k, 26 * k, 0, TAU);
      ctx.fill();
    }
  };
})();
