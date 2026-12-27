/* Feeding Mania 5 — particles, floating text, screen shake */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U;
  const TAU = U.TAU;
  const FX = (GS.FX = { parts: [], texts: [], shakeAmt: 0, sx: 0, sy: 0, flashA: 0, flashC: '#fff', flashD: 1 });
  const MAX = 520;
  const r = () => Math.random();

  FX.clear = function () {
    FX.parts.length = 0;
    FX.texts.length = 0;
    FX.shakeAmt = 0;
    FX.flashA = 0;
  };
  FX.add = function (p) {
    if (FX.parts.length >= MAX) FX.parts.shift();
    p.t = 0;
    FX.parts.push(p);
    return p;
  };
  FX.bubbles = function (x, y, n, spread, size) {
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, s = r() * (spread || 40);
      FX.add({ type: 'bubble', x: x + Math.cos(a) * s * 0.3, y: y + Math.sin(a) * s * 0.3, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: 0.7 + r() * 0.9, size: (size || 4) * (0.5 + r()), grav: -90, drag: 2.2, wob: r() * 6 });
    }
  };
  FX.chomp = function (x, y, color, rank) {
    const n = 5 + rank * 3;
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, s = 60 + r() * (90 + rank * 30);
      FX.add({ type: 'chunk', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + r() * 0.35, size: 2 + r() * (2 + rank), color, grav: 120, drag: 3, rot: r() * TAU, vr: (r() - 0.5) * 14 });
    }
    FX.bubbles(x, y, 3 + rank * 2, 70, 3 + rank * 0.6);
    FX.add({ type: 'ring', x, y, r0: 6, r1: 26 + rank * 12, life: 0.28, color: '#ffffff', lw: 3 });
  };
  FX.ring = function (x, y, r0, r1, color, life, lw) {
    FX.add({ type: 'ring', x, y, r0, r1, life: life || 0.5, color: color || '#fff', lw: lw || 4 });
  };
  FX.sparks = function (x, y, n, color, speed) {
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, s = (speed || 200) * (0.4 + r() * 0.8);
      FX.add({ type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + r() * 0.4, size: 2 + r() * 2, color: color || '#fff', drag: 3.5, grav: 0 });
    }
  };
  FX.stars = function (x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, s = 80 + r() * 160;
      FX.add({ type: 'star', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.6 + r() * 0.5, size: 4 + r() * 5, color: color || '#ffe45e', drag: 2.4, grav: 60, rot: r() * TAU, vr: (r() - 0.5) * 8 });
    }
  };
  FX.text = function (x, y, str, o) {
    o = o || {};
    if (FX.texts.length > 40) FX.texts.shift();
    FX.texts.push({ x, y, str, t: 0, life: o.life || 0.9, size: o.size || 22, color: o.color || '#ffffff', vy: o.vy == null ? -60 : o.vy, pop: o.pop !== false, screen: !!o.screen, stroke: o.stroke || 'rgba(6,24,48,0.9)' });
  };
  FX.shake = function (a) {
    if (GS.Save.data && GS.Save.data.opts.shake === false) return;
    FX.shakeAmt = Math.min(26, Math.max(FX.shakeAmt, a));
  };
  FX.flash = function (color, a, dur) {
    FX.flashC = color;
    FX.flashA = a;
    FX.flashD = dur || 0.4;
  };

  FX.update = function (dt) {
    const ps = FX.parts;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.t += dt;
      if (p.t >= p.life) {
        ps[i] = ps[ps.length - 1];
        ps.pop();
        continue;
      }
      if (p.type === 'ring') continue;
      const dr = Math.exp(-(p.drag || 0) * dt);
      p.vx *= dr;
      p.vy = p.vy * dr + (p.grav || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.wob != null) p.x += Math.sin(p.t * 8 + p.wob) * 18 * dt;
      if (p.vr) p.rot += p.vr * dt;
      if (p.minY != null && p.y < p.minY) p.t = p.life;
    }
    const ts = FX.texts;
    for (let i = ts.length - 1; i >= 0; i--) {
      const t = ts[i];
      t.t += dt;
      t.y += t.vy * dt;
      t.vy *= Math.exp(-2.2 * dt);
      if (t.t >= t.life) ts.splice(i, 1);
    }
    FX.shakeAmt *= Math.exp(-7 * dt);
    if (FX.shakeAmt < 0.2) FX.shakeAmt = 0;
    FX.sx = (r() - 0.5) * 2 * FX.shakeAmt;
    FX.sy = (r() - 0.5) * 2 * FX.shakeAmt;
    if (FX.flashA > 0) FX.flashA = Math.max(0, FX.flashA - dt / FX.flashD);
  };

  FX.draw = function (ctx, x0, y0, x1, y1) {
    const ps = FX.parts;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.x < x0 - 80 || p.x > x1 + 80 || p.y < y0 - 80 || p.y > y1 + 80) continue;
      const k = p.t / p.life;
      switch (p.type) {
        case 'bubble': {
          const s = p.size * (0.7 + k * 0.5);
          ctx.globalAlpha = (1 - k) * 0.75;
          ctx.strokeStyle = '#eaffff';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, s, 0, TAU);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fill();
          break;
        }
        case 'chunk':
          ctx.globalAlpha = 1 - k * k;
          ctx.fillStyle = p.color;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2);
          ctx.restore();
          break;
        case 'spark':
          ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
          ctx.stroke();
          break;
        case 'ring': {
          const e = U.easeOutCubic(k);
          ctx.globalAlpha = (1 - k) * (p.a || 0.9);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.lw * (1 - k * 0.7);
          ctx.beginPath();
          ctx.arc(p.x, p.y, U.lerp(p.r0, p.r1, e), 0, TAU);
          ctx.stroke();
          break;
        }
        case 'star': {
          ctx.globalAlpha = 1 - k * k;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          GS.Art.glyph(ctx, 'star', 0, 0, p.size * (1 - k * 0.5), p.color);
          ctx.restore();
          break;
        }
        case 'dot':
          ctx.globalAlpha = (1 - k) * (p.a || 1);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (p.grow ? 1 + k * p.grow : 1), 0, TAU);
          ctx.fill();
          break;
      }
    }
    ctx.globalAlpha = 1;
  };

  FX.drawTexts = function (ctx, screen) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const t of FX.texts) {
      if (t.screen !== screen) continue;
      const k = t.t / t.life;
      let sc = 1;
      if (t.pop) sc = k < 0.18 ? U.easeOutBack(k / 0.18) : 1;
      ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      ctx.font = '700 ' + Math.round(t.size * sc) + 'px Fredoka, "Trebuchet MS", sans-serif';
      ctx.lineWidth = Math.max(3, t.size * 0.22);
      ctx.strokeStyle = t.stroke;
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  };
})();
