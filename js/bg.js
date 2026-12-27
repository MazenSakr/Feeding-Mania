/* Feeding Mania 5 — procedural environments: parallax silhouettes, sea floors, kelp, light rays, surface */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U;
  const TAU = U.TAU;
  const BG = (GS.BG = {});

  const FAR_H = 760, MID_H = 860, FLOOR_H = 300, CEIL_H = 170;
  BG.SURF_Y = 64;

  /* ---------- small painters (all draw with the base at x,y) ---------- */
  function terrain(c, W, baseY, bottom, amp, rnd, color) {
    const a1 = rnd.range(0.002, 0.004), a2 = rnd.range(0.006, 0.011), p1 = rnd() * 9, p2 = rnd() * 9;
    c.beginPath();
    c.moveTo(-10, bottom);
    for (let x = -10; x <= W + 10; x += 14) {
      c.lineTo(x, baseY + Math.sin(x * a1 + p1) * amp + Math.sin(x * a2 + p2) * amp * 0.45);
    }
    c.lineTo(W + 10, bottom);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  function rock(c, x, y, w, h, col, rnd, flat) {
    const n = 8;
    c.beginPath();
    c.moveTo(x - w / 2, y + 6);
    for (let i = 0; i <= n; i++) {
      const a = Math.PI + (i / n) * Math.PI;
      const j = 0.82 + rnd() * 0.3;
      c.lineTo(x + Math.cos(a) * (w / 2) * j, y + Math.sin(a) * h * j);
    }
    c.lineTo(x + w / 2, y + 6);
    c.closePath();
    if (flat) c.fillStyle = col;
    else {
      const g = c.createLinearGradient(0, y - h, 0, y);
      g.addColorStop(0, U.shade(col, 0.22));
      g.addColorStop(1, U.shade(col, -0.25));
      c.fillStyle = g;
    }
    c.fill();
  }
  function spire(c, x, y, w, h, col, rnd) {
    c.beginPath();
    c.moveTo(x - w / 2, y + 10);
    const n = 6;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      c.lineTo(x - (w / 2) * (1 - k * 0.85) + rnd.range(-w * 0.08, w * 0.08), y - h * k * rnd.range(0.92, 1));
    }
    for (let i = n - 1; i >= 0; i--) {
      const k = i / n;
      c.lineTo(x + (w / 2) * (1 - k * 0.85) + rnd.range(-w * 0.08, w * 0.08), y - h * k);
    }
    c.lineTo(x + w / 2, y + 10);
    c.closePath();
    c.fillStyle = col;
    c.fill();
  }
  function branch(c, x, y, len, ang, depth, col, w, rnd) {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    c.strokeStyle = col;
    c.lineWidth = w;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.stroke();
    if (depth <= 0) {
      c.fillStyle = U.shade(col, 0.35);
      c.beginPath();
      c.arc(x2, y2, w * 0.55, 0, TAU);
      c.fill();
      return;
    }
    const n = rnd() < 0.35 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      branch(c, x2, y2, len * rnd.range(0.62, 0.8), ang + rnd.range(0.25, 0.7) * (i % 2 ? 1 : -1) * (n === 3 && i === 2 ? 0.2 : 1), depth - 1, col, w * 0.72, rnd);
    }
  }
  function fan(c, x, y, r, col, rnd) {
    c.strokeStyle = col;
    c.lineCap = 'round';
    c.lineWidth = Math.max(2, r * 0.07);
    c.beginPath();
    c.moveTo(x, y + 6);
    c.lineTo(x, y - r * 0.2);
    c.stroke();
    c.lineWidth = Math.max(1, r * 0.022);
    const a0 = -Math.PI * 0.88, a1 = -Math.PI * 0.12;
    for (let i = 0; i <= 16; i++) {
      const a = U.lerp(a0, a1, i / 16);
      c.beginPath();
      c.moveTo(x, y - r * 0.2);
      c.quadraticCurveTo(x + Math.cos(a) * r * 0.5 + rnd.range(-4, 4), y - r * 0.2 + Math.sin(a) * r * 0.5, x + Math.cos(a) * r, y - r * 0.2 + Math.sin(a) * r);
      c.stroke();
    }
    c.globalAlpha = 0.35;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x, y - r * 0.2);
    c.arc(x, y - r * 0.2, r, a0, a1);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;
    for (let k = 0.45; k < 1; k += 0.27) {
      c.beginPath();
      c.arc(x, y - r * 0.2, r * k, a0, a1);
      c.stroke();
    }
  }
  function brain(c, x, y, r, col, rnd) {
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.6, r * 0.1, x, y, r * 1.1);
    g.addColorStop(0, U.shade(col, 0.3));
    g.addColorStop(1, U.shade(col, -0.25));
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(x, y, r, r * 0.78, 0, Math.PI, 0);
    c.lineTo(x + r, y + 6);
    c.lineTo(x - r, y + 6);
    c.closePath();
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = U.rgba(U.shade(col, -0.45), 0.55);
    c.lineWidth = Math.max(1.5, r * 0.05);
    for (let i = 0; i < 9; i++) {
      const yy = y - r * 0.08 - i * r * 0.09;
      c.beginPath();
      for (let xx = x - r; xx <= x + r; xx += 6) c.lineTo(xx, yy + Math.sin(xx * 0.16 + i * 1.7) * r * 0.045);
      c.stroke();
    }
    c.restore();
  }
  function tubes(c, x, y, h, col, rnd) {
    const n = rnd.int(3, 5);
    for (let i = 0; i < n; i++) {
      const tx = x + (i - (n - 1) / 2) * h * 0.2 + rnd.range(-3, 3);
      const th = h * rnd.range(0.55, 1), tw = h * rnd.range(0.13, 0.18);
      const g = c.createLinearGradient(tx - tw, 0, tx + tw, 0);
      g.addColorStop(0, U.shade(col, -0.25));
      g.addColorStop(0.4, U.shade(col, 0.25));
      g.addColorStop(1, U.shade(col, -0.3));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(tx - tw * 0.7, y + 6);
      c.lineTo(tx - tw, y - th);
      c.lineTo(tx + tw, y - th);
      c.lineTo(tx + tw * 0.7, y + 6);
      c.closePath();
      c.fill();
      c.fillStyle = U.shade(col, -0.6);
      c.beginPath();
      c.ellipse(tx, y - th, tw * 0.8, tw * 0.33, 0, 0, TAU);
      c.fill();
    }
  }
  function table(c, x, y, w, col) {
    c.fillStyle = U.shade(col, -0.3);
    c.beginPath();
    c.moveTo(x - w * 0.08, y + 6);
    c.lineTo(x - w * 0.16, y - w * 0.3);
    c.lineTo(x + w * 0.16, y - w * 0.3);
    c.lineTo(x + w * 0.08, y + 6);
    c.fill();
    const g = c.createLinearGradient(0, y - w * 0.42, 0, y - w * 0.24);
    g.addColorStop(0, U.shade(col, 0.3));
    g.addColorStop(1, U.shade(col, -0.2));
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(x, y - w * 0.32, w * 0.5, w * 0.1, 0, 0, TAU);
    c.fill();
  }
  function anemone(c, x, y, r, col, rnd) {
    c.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const a = -Math.PI * (0.08 + 0.84 * (i / 15));
      const l = r * rnd.range(0.75, 1.1);
      c.strokeStyle = i % 2 ? col : U.shade(col, -0.2);
      c.lineWidth = r * 0.14;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * r * 0.2, y);
      c.quadraticCurveTo(x + Math.cos(a) * l * 0.6 + rnd.range(-5, 5), y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l * 0.8, y + Math.sin(a) * l);
      c.stroke();
      c.fillStyle = U.shade(col, 0.5);
      c.beginPath();
      c.arc(x + Math.cos(a) * l * 0.8, y + Math.sin(a) * l, r * 0.09, 0, TAU);
      c.fill();
    }
    c.fillStyle = U.shade(col, -0.35);
    c.beginPath();
    c.ellipse(x, y + 2, r * 0.5, r * 0.25, 0, 0, TAU);
    c.fill();
  }
  function grass(c, x, y, h, col, rnd, n) {
    c.lineCap = 'round';
    for (let i = 0; i < (n || 7); i++) {
      const bx = x + rnd.range(-h * 0.3, h * 0.3), l = h * rnd.range(0.5, 1), lean = rnd.range(-0.5, 0.5) * l;
      c.strokeStyle = i % 2 ? col : U.shade(col, -0.22);
      c.lineWidth = rnd.range(2, 4);
      c.beginPath();
      c.moveTo(bx, y + 4);
      c.quadraticCurveTo(bx + lean * 0.2, y - l * 0.6, bx + lean, y - l);
      c.stroke();
    }
  }
  function starfish(c, x, y, r, col) {
    c.save();
    c.translate(x, y);
    c.scale(1, 0.55);
    c.rotate(x);
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU, rr = i % 2 ? r * 0.42 : r;
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
    c.fillStyle = U.shade(col, 0.35);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      c.beginPath();
      c.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.07, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  function shell(c, x, y, r, col) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, Math.PI, 0);
    c.closePath();
    c.fill();
    c.strokeStyle = U.shade(col, -0.35);
    c.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(Math.PI + (i / 5) * Math.PI) * r, y + Math.sin(Math.PI + (i / 5) * Math.PI) * r);
      c.stroke();
    }
  }
  function ship(c, x, y, s, col, rnd, detail) {
    c.save();
    c.translate(x, y);
    c.rotate(rnd.range(-0.16, 0.16));
    c.scale(s, s);
    c.fillStyle = col;
    c.strokeStyle = col;
    // hull
    c.beginPath();
    c.moveTo(-260, -40);
    c.quadraticCurveTo(-250, 60, -160, 70);
    c.lineTo(170, 70);
    c.quadraticCurveTo(260, 40, 300, -70);
    c.lineTo(200, -55);
    c.lineTo(190, -95);
    c.lineTo(60, -95);
    c.lineTo(50, -50);
    c.lineTo(-150, -50);
    c.lineTo(-165, -110);
    c.lineTo(-250, -110);
    c.closePath();
    c.fill();
    // masts and rigging
    c.lineWidth = 12;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-40, -50);
    c.lineTo(-70, -360);
    c.moveTo(120, -95);
    c.lineTo(150, -290);
    c.stroke();
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(-130, -280);
    c.lineTo(-5, -300);
    c.moveTo(-120, -190);
    c.lineTo(10, -205);
    c.moveTo(95, -230);
    c.lineTo(205, -215);
    c.stroke();
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-70, -360);
    c.lineTo(-240, -110);
    c.moveTo(-70, -360);
    c.lineTo(150, -290);
    c.lineTo(290, -70);
    c.moveTo(-66, -320);
    c.lineTo(60, -95);
    c.stroke();
    // tattered sail
    c.globalAlpha = 0.55;
    c.beginPath();
    c.moveTo(-128, -278);
    c.lineTo(-8, -298);
    c.quadraticCurveTo(-20, -240, 6, -205);
    c.lineTo(-30, -215);
    c.lineTo(-50, -180);
    c.lineTo(-80, -210);
    c.lineTo(-118, -190);
    c.quadraticCurveTo(-110, -240, -128, -278);
    c.fill();
    c.globalAlpha = 1;
    if (detail) {
      // holes and planks punched out of the hull
      c.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.arc(-200 + i * 78, 5, 13, 0, TAU);
        c.fill();
      }
      c.beginPath();
      c.moveTo(-60, 20);
      c.lineTo(-20, -30);
      c.lineTo(30, -10);
      c.lineTo(45, 45);
      c.lineTo(-10, 60);
      c.closePath();
      c.fill();
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = U.shade(col, 0.16);
      c.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(-250, -20 + i * 22);
        c.quadraticCurveTo(0, 0 + i * 22, 270 - i * 20, -40 + i * 26);
        c.stroke();
      }
    }
    c.restore();
  }
  function chimney(c, x, y, w, h, col, glow, rnd) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x - w / 2, y + 10);
    c.quadraticCurveTo(x - w * 0.3, y - h * 0.5, x - w * 0.16 + rnd.range(-3, 3), y - h);
    c.lineTo(x + w * 0.16, y - h);
    c.quadraticCurveTo(x + w * 0.3, y - h * 0.5, x + w / 2, y + 10);
    c.closePath();
    c.fill();
    if (glow) {
      const g = c.createRadialGradient(x, y - h, 1, x, y - h, w * 0.9);
      g.addColorStop(0, U.rgba(glow, 0.7));
      g.addColorStop(1, U.rgba(glow, 0));
      c.fillStyle = g;
      c.fillRect(x - w, y - h - w, w * 2, w * 2);
    }
  }
  function tubeworms(c, x, y, h, rnd) {
    for (let i = 0; i < 7; i++) {
      const tx = x + rnd.range(-h * 0.35, h * 0.35), th = h * rnd.range(0.5, 1), lean = rnd.range(-0.15, 0.15) * th;
      c.strokeStyle = '#e8e2d6';
      c.lineWidth = 5;
      c.lineCap = 'butt';
      c.beginPath();
      c.moveTo(tx, y + 4);
      c.lineTo(tx + lean, y - th);
      c.stroke();
      c.strokeStyle = '#d6323a';
      c.lineCap = 'round';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(tx + lean, y - th);
      c.lineTo(tx + lean * 1.25, y - th - 9);
      c.stroke();
    }
  }
  function iceBlock(c, x, y, w, h, rnd, col) {
    const g = c.createLinearGradient(x - w / 2, y - h, x + w / 2, y);
    g.addColorStop(0, U.shade(col, 0.45));
    g.addColorStop(0.5, col);
    g.addColorStop(1, U.shade(col, -0.2));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x - w / 2, y + 8);
    c.lineTo(x - w * rnd.range(0.3, 0.45), y - h * rnd.range(0.6, 0.9));
    c.lineTo(x - w * rnd.range(0.05, 0.15), y - h);
    c.lineTo(x + w * rnd.range(0.15, 0.3), y - h * rnd.range(0.75, 0.95));
    c.lineTo(x + w / 2, y - h * rnd.range(0.2, 0.5));
    c.lineTo(x + w * 0.55, y + 8);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x - w * 0.1, y - h * 0.95);
    c.lineTo(x - w * 0.02, y - h * 0.4);
    c.lineTo(x + w * 0.2, y - h * 0.1);
    c.stroke();
  }
  function ribs(c, x, y, s, col) {
    c.strokeStyle = col;
    c.lineCap = 'round';
    c.lineWidth = 7 * s;
    c.beginPath();
    c.moveTo(x - 170 * s, y - 6);
    c.quadraticCurveTo(x, y - 30 * s, x + 180 * s, y - 4);
    c.stroke();
    for (let i = 0; i < 8; i++) {
      const bx = x - 140 * s + i * 40 * s;
      const hh = (150 - Math.abs(i - 3.5) * 22) * s;
      c.lineWidth = (6 - Math.abs(i - 3.5) * 0.5) * s;
      c.beginPath();
      c.moveTo(bx, y - 10);
      c.quadraticCurveTo(bx - 40 * s, y - hh * 0.9, bx + 14 * s, y - hh);
      c.stroke();
    }
    // skull
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x + 215 * s, y - 20 * s, 48 * s, 26 * s, -0.15, 0, TAU);
    c.fill();
  }
  function glowPlant(c, x, y, h, col, rnd) {
    c.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const lean = rnd.range(-0.5, 0.5) * h, l = h * rnd.range(0.5, 1);
      c.strokeStyle = U.rgba(col, 0.35);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, y + 4);
      c.quadraticCurveTo(x + lean * 0.3, y - l * 0.6, x + lean, y - l);
      c.stroke();
      c.save();
      c.shadowColor = col;
      c.shadowBlur = 14;
      c.fillStyle = col;
      c.beginPath();
      c.arc(x + lean, y - l, 3.2, 0, TAU);
      c.fill();
      c.restore();
    }
  }
  function barrel(c, x, y, s) {
    c.save();
    c.translate(x, y - 12 * s);
    c.rotate(0.3);
    c.fillStyle = '#6a4a2a';
    c.fillRect(-16 * s, -22 * s, 32 * s, 44 * s);
    c.fillStyle = '#3d3a36';
    c.fillRect(-17 * s, -14 * s, 34 * s, 5 * s);
    c.fillRect(-17 * s, 9 * s, 34 * s, 5 * s);
    c.restore();
  }
  function anchor(c, x, y, s) {
    c.save();
    c.translate(x, y - 30 * s);
    c.rotate(-0.5);
    c.strokeStyle = '#3d444b';
    c.lineWidth = 7 * s;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, -40 * s);
    c.lineTo(0, 36 * s);
    c.moveTo(-18 * s, -22 * s);
    c.lineTo(18 * s, -22 * s);
    c.stroke();
    c.beginPath();
    c.arc(0, 8 * s, 30 * s, 0.15, Math.PI - 0.15);
    c.stroke();
    c.beginPath();
    c.arc(0, -48 * s, 8 * s, 0, TAU);
    c.stroke();
    c.restore();
  }

  /* shared with the dive chart */
  BG.paint = { rock, spire, branch, fan, brain, tubes, table, anemone, grass, starfish, ship, chimney, tubeworms, iceBlock, ribs, glowPlant };

  /* ---------- layer builders ---------- */
  function buildFar(Z, rnd) {
    const res = 0.75, W = Z.W;
    const cv = U.makeCanvas(W * res, FAR_H * res);
    const c = cv.getContext('2d');
    c.scale(res, res);
    const pal = Z.biome.pal, col = pal.far, y0 = FAR_H;
    const d = Z.biome.decor;
    terrain(c, W, y0 - 150, y0, 40, rnd, col);
    const n = Math.round(W / 200);
    for (let i = 0; i < n; i++) {
      const x = rnd.range(0, W), base = y0 - 120;
      if (d === 'kelp') {
        c.strokeStyle = col;
        c.lineWidth = rnd.range(5, 9);
        c.lineCap = 'round';
        const h = rnd.range(300, 620), sway = rnd.range(-50, 50);
        c.beginPath();
        c.moveTo(x, base + 30);
        c.bezierCurveTo(x + sway, base - h * 0.3, x - sway, base - h * 0.7, x + sway * 0.6, base - h);
        c.stroke();
      } else if (d === 'reef') rock(c, x, base, rnd.range(120, 260), rnd.range(90, 240), col, rnd, true);
      else if (d === 'spires' || d === 'abyss') spire(c, x, base + 20, rnd.range(70, 150), rnd.range(220, 600), col, rnd);
      else if (d === 'vents') chimney(c, x, base + 20, rnd.range(60, 110), rnd.range(120, 330), col, i % 2 ? pal.accent : null, rnd);
      else if (d === 'ice') spire(c, x, base + 20, rnd.range(120, 220), rnd.range(150, 380), col, rnd);
      else if (d === 'wreck' && i % 3 === 0) spire(c, x, base + 20, rnd.range(60, 120), rnd.range(100, 260), col, rnd);
      else rock(c, x, base + 10, rnd.range(120, 300), rnd.range(40, 130), col, rnd, true);
    }
    if (d === 'wreck') ship(c, W * rnd.range(0.2, 0.4), y0 - 190, 0.8, col, rnd, false);
    if (d === 'kelp') for (let i = 0; i < n * 2; i++) {
      c.strokeStyle = col;
      c.lineWidth = rnd.range(3, 6);
      const x = rnd.range(0, W), h = rnd.range(200, 500);
      c.beginPath();
      c.moveTo(x, y0 - 100);
      c.quadraticCurveTo(x + rnd.range(-40, 40), y0 - 100 - h * 0.5, x + rnd.range(-30, 30), y0 - 100 - h);
      c.stroke();
    }
    // haze: fade the top of the silhouettes into the water colour
    c.globalCompositeOperation = 'destination-in';
    const g = c.createLinearGradient(0, 0, 0, FAR_H);
    g.addColorStop(0, 'rgba(0,0,0,0.25)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0.95)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, FAR_H);
    return { cv, res, h: FAR_H };
  }

  function buildMid(Z, rnd) {
    const res = 1, W = Z.W;
    const cv = U.makeCanvas(W * res, MID_H * res);
    const c = cv.getContext('2d');
    c.scale(res, res);
    const pal = Z.biome.pal, col = pal.mid2, y0 = MID_H;
    const d = Z.biome.decor;
    terrain(c, W, y0 - 95, y0, 26, rnd, col);
    const n = Math.round(W / 300);
    for (let i = 0; i < n; i++) {
      const x = (i + rnd.range(0.1, 0.9)) * (W / n), base = y0 - 80;
      switch (d) {
        case 'shoals':
          rock(c, x, base + 10, rnd.range(120, 260), rnd.range(40, 110), col, rnd, true);
          break;
        case 'kelp':
          rock(c, x, base + 10, rnd.range(100, 200), rnd.range(40, 120), col, rnd, true);
          break;
        case 'reef': {
          const k = rnd.int(0, 2);
          if (k === 0) {
            rock(c, x, base + 10, rnd.range(160, 300), rnd.range(120, 280), col, rnd, true);
            branch(c, x, base - 120, rnd.range(50, 80), -Math.PI / 2 + rnd.range(-0.3, 0.3), 3, col, 12, rnd);
          } else if (k === 1) {
            c.fillStyle = col;
            c.strokeStyle = col;
            fan(c, x, base, rnd.range(110, 190), col, rnd);
          } else {
            c.fillStyle = col;
            c.beginPath();
            c.ellipse(x, base - rnd.range(140, 220), rnd.range(110, 170), 26, 0, 0, TAU);
            c.fill();
            c.fillRect(x - 22, base - 200, 44, 220);
          }
          break;
        }
        case 'wreck':
          if (i % 2) spire(c, x, base + 20, rnd.range(60, 130), rnd.range(80, 240), col, rnd);
          else {
            // broken ribs of a hull
            c.strokeStyle = col;
            c.lineWidth = 14;
            c.lineCap = 'round';
            for (let j = 0; j < 4; j++) {
              c.beginPath();
              c.moveTo(x + j * 46, base + 10);
              c.quadraticCurveTo(x + j * 46 - 30, base - 130, x + j * 46 + 26, base - rnd.range(160, 240));
              c.stroke();
            }
          }
          break;
        case 'spires':
          spire(c, x, base + 20, rnd.range(90, 180), rnd.range(260, 640), col, rnd);
          break;
        case 'vents':
          chimney(c, x, base + 20, rnd.range(80, 150), rnd.range(140, 380), col, pal.accent, rnd);
          break;
        case 'ice':
          spire(c, x, base + 20, rnd.range(140, 260), rnd.range(160, 420), col, rnd);
          break;
        case 'abyss':
          if (i % 3 === 1) ribs(c, x, base + 6, rnd.range(0.9, 1.3), col);
          else spire(c, x, base + 20, rnd.range(80, 170), rnd.range(180, 520), col, rnd);
          break;
      }
    }
    if (d === 'wreck') ship(c, W * rnd.range(0.55, 0.75), y0 - 150, 1.25, col, rnd, true);
    c.globalCompositeOperation = 'destination-in';
    const g = c.createLinearGradient(0, 0, 0, MID_H);
    g.addColorStop(0, 'rgba(0,0,0,0.5)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, MID_H);
    return { cv, res, h: MID_H };
  }

  const CORALS = ['#ff6fae', '#ff9a3c', '#b56bff', '#ffd23f', '#3ad1c7', '#ff5a5a', '#7fd8ff'];
  function buildFloor(Z, rnd) {
    const res = 1.5, W = Z.W;
    const cv = U.makeCanvas(W * res, FLOOR_H * res);
    const c = cv.getContext('2d');
    c.scale(res, res);
    const pal = Z.biome.pal, d = Z.biome.decor;
    const top = FLOOR_H - 78; // sand line inside the strip
    const dune = (x) => top + Math.sin(x * 0.006 + Z.seedF) * 9 + Math.sin(x * 0.017 + Z.seedF * 2) * 5;
    Z.duneY = (x) => Z.H - FLOOR_H + dune(x);

    const items = [];
    const put = (fn, back) => items.push({ fn, back });
    const N = (per) => Math.max(1, Math.round((W / 1000) * per));
    const rx = () => rnd.range(30, W - 30);

    if (d === 'shoals') {
      for (let i = 0; i < N(4); i++) { const x = rx(); put(() => rock(c, x, dune(x), rnd.range(50, 130), rnd.range(24, 60), '#a8926a', rnd), true); }
      for (let i = 0; i < N(7); i++) { const x = rx(); put(() => grass(c, x, dune(x), rnd.range(30, 70), '#5fbf6a', rnd), true); }
      for (let i = 0; i < N(3); i++) { const x = rx(); put(() => starfish(c, x, dune(x) + rnd.range(16, 40), rnd.range(9, 15), rnd.pick(['#ff7a5a', '#ffb03a', '#e85a8a']))); }
      for (let i = 0; i < N(4); i++) { const x = rx(); put(() => shell(c, x, dune(x) + rnd.range(14, 44), rnd.range(5, 9), rnd.pick(['#fff3e0', '#f7c8d8', '#e8d6ff']))); }
      for (let i = 0; i < N(1.5); i++) { const x = rx(); put(() => brain(c, x, dune(x), rnd.range(26, 44), rnd.pick(CORALS), rnd), true); }
    } else if (d === 'kelp') {
      for (let i = 0; i < N(6); i++) { const x = rx(); put(() => rock(c, x, dune(x), rnd.range(60, 170), rnd.range(30, 80), '#6f7a5e', rnd), true); }
      for (let i = 0; i < N(8); i++) { const x = rx(); put(() => grass(c, x, dune(x), rnd.range(30, 60), '#7fae3a', rnd), true); }
      for (let i = 0; i < N(3); i++) { const x = rx(); put(() => anemone(c, x, dune(x), rnd.range(16, 26), rnd.pick(['#ff7ab8', '#c9f06a', '#ffb347']), rnd), true); }
      for (let i = 0; i < N(3); i++) { const x = rx(); put(() => starfish(c, x, dune(x) + rnd.range(16, 40), rnd.range(9, 14), '#d9603a')); }
    } else if (d === 'reef') {
      for (let i = 0; i < N(4); i++) { const x = rx(); put(() => rock(c, x, dune(x), rnd.range(70, 160), rnd.range(30, 70), '#a58f9a', rnd), true); }
      for (let i = 0; i < N(4); i++) { const x = rx(); put(() => branch(c, x, dune(x) + 4, rnd.range(22, 36), -Math.PI / 2 + rnd.range(-0.2, 0.2), 3, rnd.pick(CORALS), rnd.range(7, 10), rnd), true); }
      for (let i = 0; i < N(3); i++) { const x = rx(); put(() => fan(c, x, dune(x), rnd.range(44, 80), rnd.pick(CORALS), rnd), true); }
      for (let i = 0; i < N(3); i++) { const x = rx(); put(() => brain(c, x, dune(x), rnd.range(28, 52), rnd.pick(CORALS), rnd), true); }
      for (let i = 0; i < N(3); i++) { const x = rx(); put(() => tubes(c, x, dune(x), rnd.range(46, 84), rnd.pick(CORALS), rnd), true); }
      for (let i = 0; i < N(2); i++) { const x = rx(); put(() => table(c, x, dune(x), rnd.range(70, 120), rnd.pick(CORALS)), true); }
      for (let i = 0; i < N(4); i++) { const x = rx(); put(() => anemone(c, x, dune(x), rnd.range(16, 28), rnd.pick(CORALS), rnd), true); }
      for (let i = 0; i < N(3); i++) { const x = rx(); put(() => starfish(c, x, dune(x) + rnd.range(16, 40), rnd.range(9, 15), rnd.pick(CORALS))); }
    } else if (d === 'wreck') {
      for (let i = 0; i < N(4); i++) { const x = rx(); put(() => rock(c, x, dune(x), rnd.range(60, 150), rnd.range(26, 70), '#6f6f62', rnd), true); }
      for (let i = 0; i < N(2.5); i++) { const x = rx(); put(() => barrel(c, x, dune(x) + 6, rnd.range(0.9, 1.3)), true); }
      for (let i = 0; i < N(1); i++) { const x = rx(); put(() => anchor(c, x, dune(x) + 8, rnd.range(1, 1.4)), true); }
      for (let i = 0; i < N(5); i++) {
        const x = rx();
        put(() => {
          c.save();
          c.translate(x, dune(x) + 4);
          c.rotate(rnd.range(-0.5, 0.5));
          c.fillStyle = rnd.pick(['#5a4630', '#4a3a28', '#6b5236']);
          c.fillRect(-rnd.range(30, 70), -6, rnd.range(60, 140), 10);
          c.restore();
        }, true);
      }
      for (let i = 0; i < N(5); i++) { const x = rx(); put(() => grass(c, x, dune(x), rnd.range(20, 46), '#5f8a6a', rnd, 5), true); }
    } else if (d === 'spires') {
      for (let i = 0; i < N(5); i++) { const x = rx(); put(() => rock(c, x, dune(x), rnd.range(60, 170), rnd.range(30, 90), '#33386a', rnd), true); }
      for (let i = 0; i < N(5); i++) { const x = rx(); put(() => glowPlant(c, x, dune(x), rnd.range(30, 60), rnd.pick(['#8feaff', '#b79cff', '#74ffd6']), rnd), true); }
      for (let i = 0; i < N(2); i++) { const x = rx(); put(() => fan(c, x, dune(x), rnd.range(40, 70), '#5a5fb0', rnd), true); }
    } else if (d === 'vents') {
      for (let i = 0; i < N(5); i++) { const x = rx(); put(() => rock(c, x, dune(x), rnd.range(60, 150), rnd.range(30, 80), '#3a302a', rnd), true); }
      for (let i = 0; i < N(4); i++) { const x = rx(); put(() => tubeworms(c, x, dune(x), rnd.range(40, 80), rnd), true); }
      for (let i = 0; i < N(3); i++) {
        const x = rx();
        put(() => {
          // glowing cracks
          c.save();
          c.shadowColor = '#ff7a3a';
          c.shadowBlur = 12;
          c.strokeStyle = '#ffb060';
          c.lineWidth = 2.5;
          c.beginPath();
          let cx = x, cy = dune(x) + 20;
          c.moveTo(cx, cy);
          for (let k = 0; k < 5; k++) {
            cx += rnd.range(10, 26);
            cy += rnd.range(-7, 7);
            c.lineTo(cx, cy);
          }
          c.stroke();
          c.restore();
        });
      }
    } else if (d === 'ice') {
      for (let i = 0; i < N(5); i++) { const x = rx(); put(() => iceBlock(c, x, dune(x), rnd.range(60, 160), rnd.range(40, 130), rnd, '#a8d8f0'), true); }
      for (let i = 0; i < N(3); i++) { const x = rx(); put(() => rock(c, x, dune(x), rnd.range(50, 120), rnd.range(20, 50), '#7f95a8', rnd), true); }
      for (let i = 0; i < N(3); i++) { const x = rx(); put(() => starfish(c, x, dune(x) + rnd.range(16, 40), rnd.range(9, 14), '#ff8a6a')); }
    } else if (d === 'abyss') {
      for (let i = 0; i < N(5); i++) { const x = rx(); put(() => rock(c, x, dune(x), rnd.range(60, 170), rnd.range(30, 90), '#1a2040', rnd), true); }
      for (let i = 0; i < N(7); i++) { const x = rx(); put(() => glowPlant(c, x, dune(x), rnd.range(30, 70), rnd.pick(['#9dffe6', '#7f9cff', '#ff6ad5']), rnd), true); }
      for (let i = 0; i < N(0.6); i++) { const x = rx(); put(() => ribs(c, x, dune(x) + 6, rnd.range(0.35, 0.5), '#3a4266'), true); }
    }

    for (const it of items) if (it.back) it.fn();
    // sand body
    const g = c.createLinearGradient(0, top - 14, 0, FLOOR_H);
    g.addColorStop(0, pal.sand);
    g.addColorStop(1, pal.sand2);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-10, FLOOR_H);
    for (let x = -10; x <= W + 10; x += 12) c.lineTo(x, dune(x));
    c.lineTo(W + 10, FLOOR_H);
    c.closePath();
    c.fill();
    // highlight along the crest + ripples + speckle
    c.strokeStyle = U.rgba(U.shade(pal.sand, 0.4), 0.7);
    c.lineWidth = 3;
    c.beginPath();
    for (let x = -10; x <= W + 10; x += 12) c.lineTo(x, dune(x) + 1.5);
    c.stroke();
    c.strokeStyle = U.rgba(U.shade(pal.sand2, -0.2), 0.28);
    c.lineWidth = 1.5;
    for (let i = 0; i < W / 26; i++) {
      const x = rnd.range(0, W), y = top + rnd.range(18, 70), l = rnd.range(14, 44);
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + l / 2, y - 3, x + l, y);
      c.stroke();
    }
    for (let i = 0; i < W / 3; i++) {
      c.fillStyle = rnd() < 0.5 ? U.rgba(U.shade(pal.sand, 0.5), 0.35) : U.rgba(U.shade(pal.sand2, -0.4), 0.3);
      c.fillRect(rnd.range(0, W), top + rnd.range(8, 76), rnd.range(1, 2.6), rnd.range(1, 2.2));
    }
    for (const it of items) if (!it.back) it.fn();
    return { cv, res, h: FLOOR_H };
  }

  function buildCeil(Z, rnd) {
    const res = 1.25, W = Z.W;
    const cv = U.makeCanvas(W * res, CEIL_H * res);
    const c = cv.getContext('2d');
    c.scale(res, res);
    const g = c.createLinearGradient(0, 0, 0, CEIL_H);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#d6f1ff');
    g.addColorStop(1, '#8fd0f5');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-10, -10);
    let x = -10;
    const pts = [];
    while (x < W + 40) {
      const y = 56 + rnd.range(-12, 22) + (rnd() < 0.2 ? rnd.range(20, 60) : 0);
      pts.push([x, y]);
      x += rnd.range(24, 70);
    }
    c.lineTo(-10, 60);
    for (const p of pts) c.lineTo(p[0], p[1]);
    c.lineTo(W + 40, -10);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 2.5;
    c.beginPath();
    for (const p of pts) c.lineTo(p[0], p[1]);
    c.stroke();
    c.strokeStyle = 'rgba(90,160,210,0.4)';
    c.lineWidth = 1.5;
    for (let i = 0; i < W / 90; i++) {
      let cx = rnd.range(0, W), cy = 4;
      c.beginPath();
      c.moveTo(cx, cy);
      for (let k = 0; k < 4; k++) {
        cx += rnd.range(-16, 16);
        cy += rnd.range(8, 14);
        c.lineTo(cx, cy);
      }
      c.stroke();
    }
    // fishing holes are punched where hooks may come down (see world.js)
    return { cv, res, h: CEIL_H };
  }

  BG.build = function (Z) {
    const rnd = U.makeRng(Z.seed ^ 0x5bd1e995);
    Z.seedF = rnd() * 10;
    const b = Z.biome;
    const bg = { far: buildFar(Z, rnd), mid: buildMid(Z, rnd), floor: buildFloor(Z, rnd), ceil: b.surface === 'ice' ? buildCeil(Z, rnd) : null, kelp: [], motes: [], rays: [] };
    // animated strands
    const strands = { kelp: 20, shoals: 5, reef: 5, wreck: 5, ice: 0, spires: 3, vents: 0, abyss: 0 }[b.decor] || 0;
    const n = Math.round((strands * Z.W) / 2200);
    for (let i = 0; i < n; i++) {
      const tall = b.decor === 'kelp';
      const front = tall ? i % 4 === 0 : i % 3 === 0;
      bg.kelp.push({
        x: rnd.range(40, Z.W - 40),
        h: tall ? rnd.range(Z.H * 0.45, Z.H * 0.92) : rnd.range(120, 260),
        ph: rnd() * 9, front,
        w: tall ? rnd.range(5, 8) : rnd.range(3, 5),
        col: tall ? (front ? '#1f5f3a' : rnd.pick(['#3f8f3a', '#4fa04a', '#357f45'])) : b.decor === 'spires' ? '#3a4a9a' : rnd.pick(['#3f9f5a', '#4fae6a']),
        leaf: tall ? rnd.pick(['#6fbf4a', '#8fcf5a', '#5fae4a']) : null,
      });
    }
    for (let i = 0; i < 70; i++) bg.motes.push({ x: rnd() * Z.W, y: rnd() * Z.H, s: rnd.range(0.8, 2.4), ph: rnd() * 9, sp: rnd.range(4, 14) });
    for (let i = 0; i < 7; i++) bg.rays.push({ x: rnd(), w: rnd.range(0.04, 0.11), ph: rnd() * 9, a: rnd.range(0.5, 1) });
    Z.bg = bg;
  };

  /* ---------- per-frame drawing ---------- */
  /* Screen-space: water gradient and light rays. Called before the world transform. */
  BG.drawWater = function (ctx, Z, cam, view, t) {
    const pal = Z.biome.pal;
    // gradient follows depth so it shifts as the camera moves vertically
    const vh = view.h / cam.zoom;
    const topD = (cam.y - vh / 2) / Z.H, botD = (cam.y + vh / 2) / Z.H;
    const colAt = (d) => (d < 0.5 ? U.mix(pal.top, pal.mid, U.clamp(d * 2, 0, 1)) : U.mix(pal.mid, pal.bot, U.clamp((d - 0.5) * 2, 0, 1)));
    const g = ctx.createLinearGradient(0, 0, 0, view.h);
    g.addColorStop(0, colAt(topD));
    g.addColorStop(0.5, colAt((topD + botD) / 2));
    g.addColorStop(1, colAt(botD));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, view.w, view.h);
    // light rays
    const rayA = Z.biome.dark > 0.6 ? 0.03 : Z.biome.dark > 0.2 ? 0.07 : 0.12;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const par = (cam.x / Z.W - 0.5) * view.w * 0.25;
    for (const r of Z.bg.rays) {
      const x = r.x * view.w * 1.3 - view.w * 0.15 - par + Math.sin(t * 0.21 + r.ph) * 30;
      const w = r.w * view.w * (1 + 0.2 * Math.sin(t * 0.4 + r.ph * 2));
      const a = rayA * r.a * (0.7 + 0.3 * Math.sin(t * 0.6 + r.ph)) * U.clamp(1.2 - topD * 1.2, 0.25, 1);
      const gr = ctx.createLinearGradient(0, 0, 0, view.h * 0.95);
      gr.addColorStop(0, U.rgba(pal.ray, a));
      gr.addColorStop(1, U.rgba(pal.ray, 0));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(x, -10);
      ctx.lineTo(x + w, -10);
      ctx.lineTo(x + w * 2.2 - view.w * 0.16, view.h);
      ctx.lineTo(x - w * 0.8 - view.w * 0.16, view.h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  function drawLayer(ctx, L, Z, cam, par, vy) {
    const offX = (cam.x - Z.W / 2) * (1 - par);
    const offY = (cam.y - Z.H / 2) * (1 - par) * 0.6;
    ctx.drawImage(L.cv, offX, Z.H - L.h + offY + (vy || 0), Z.W, L.h);
  }

  function drawStrand(ctx, k, baseY, t) {
    const segs = Math.max(5, Math.round(k.h / 46));
    const sl = k.h / segs;
    let x = k.x, y = baseY;
    ctx.strokeStyle = k.col;
    ctx.lineWidth = k.w;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + 6);
    const pts = [];
    for (let i = 1; i <= segs; i++) {
      const sway = Math.sin(t * 0.9 + k.ph + i * 0.42) * (i / segs) * (k.leaf ? 34 : 22) + Math.sin(t * 0.37 + k.ph * 2) * (i / segs) * 18;
      x = k.x + sway;
      y = baseY - i * sl;
      ctx.lineTo(x, y);
      pts.push(x, y);
    }
    ctx.stroke();
    if (k.leaf) {
      ctx.fillStyle = k.leaf;
      for (let i = 0; i < segs; i++) {
        const px = pts[i * 2], py = pts[i * 2 + 1];
        const side = i % 2 ? 1 : -1;
        const wob = Math.sin(t * 1.3 + k.ph + i) * 0.25;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(side * (0.9 + wob) - 0.2 * side);
        ctx.beginPath();
        ctx.ellipse(side * 4, -sl * 0.42, k.w * 0.95, sl * 0.44, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  /* World-space, behind the creatures. */
  BG.drawBack = function (ctx, Z, cam, view, t, x0, x1) {
    const bg = Z.bg;
    drawLayer(ctx, bg.far, Z, cam, 0.3);
    drawLayer(ctx, bg.mid, Z, cam, 0.62);
    // motes
    const dark = Z.biome.dark > 0.3;
    ctx.fillStyle = dark ? Z.biome.pal.accent : '#ffffff';
    for (const m of bg.motes) {
      const mx = (((m.x + Math.sin(t * 0.3 + m.ph) * 20 + (cam.x * 0.15)) % Z.W) + Z.W) % Z.W;
      const my = (((m.y - t * m.sp) % Z.H) + Z.H) % Z.H;
      if (mx < x0 - 10 || mx > x1 + 10) continue;
      ctx.globalAlpha = (dark ? 0.35 : 0.22) * (0.6 + 0.4 * Math.sin(t * 1.3 + m.ph));
      ctx.beginPath();
      ctx.arc(mx, my, m.s, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const k of bg.kelp) {
      if (k.front || k.x < x0 - 120 || k.x > x1 + 120) continue;
      drawStrand(ctx, k, Z.duneY(k.x), t);
    }
    ctx.drawImage(bg.floor.cv, 0, Z.H - bg.floor.h, Z.W, bg.floor.h);
  };

  BG.drawSurface = function (ctx, Z, cam, view, t, x0, x1) {
    const s = Z.biome.surface;
    if (s === 'ice') {
      ctx.drawImage(Z.bg.ceil.cv, 0, -40, Z.W, Z.bg.ceil.h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x0 - 20, -2000, x1 - x0 + 40, 1962);
      return;
    }
    if (s !== 'water') return;
    const sy = BG.SURF_Y;
    const wave = (x) => sy + Math.sin(x * 0.021 + t * 1.7) * 4.5 + Math.sin(x * 0.0083 - t * 1.1) * 4;
    const g = ctx.createLinearGradient(0, sy - 260, 0, sy);
    g.addColorStop(0, '#bfeeff');
    g.addColorStop(1, '#f2fdff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 - 30, -2000);
    ctx.lineTo(x0 - 30, wave(x0 - 30));
    for (let x = x0 - 30; x <= x1 + 30; x += 18) ctx.lineTo(x, wave(x));
    ctx.lineTo(x1 + 30, -2000);
    ctx.closePath();
    ctx.fill();
    // glow under the surface
    const g2 = ctx.createLinearGradient(0, sy, 0, sy + 90);
    g2.addColorStop(0, 'rgba(255,255,255,0.38)');
    g2.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(x0 - 30, sy - 6, x1 - x0 + 60, 96);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = x0 - 30; x <= x1 + 30; x += 18) ctx.lineTo(x, wave(x));
    ctx.stroke();
  };

  /* World-space, in front of the creatures. */
  BG.drawFront = function (ctx, Z, cam, view, t, x0, x1) {
    for (const k of Z.bg.kelp) {
      if (!k.front || k.x < x0 - 120 || k.x > x1 + 120) continue;
      ctx.globalAlpha = 0.88;
      drawStrand(ctx, k, Z.duneY(k.x) + 34, t);
    }
    ctx.globalAlpha = 1;
  };
})();
