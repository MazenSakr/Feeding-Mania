/* Feeding Mania 5 — procedural art: every creature is generated from parameters, no image files */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U;
  const Art = (GS.Art = {});
  const TAU = U.TAU;

  Art.res = 2; // sprite pixels per logical unit
  const cache = new Map();
  Art.setRes = function (r) {
    r = U.clamp(Math.round(r * 4) / 4, 1, 3.5);
    if (r !== Art.res) {
      Art.res = r;
      cache.clear();
    }
  };

  const DEF = {
    h: 0.42, tb: 1, bb: 1, peakX: 0.14, bellyX: 0.1, blunt: 0.62, noseY: 0,
    tail: 'fork', tailLen: 0.24, tailH: 0.2, ped: 0.05, hetero: 1,
    dorsal: 'sail', dorsalH: 0.1, dorsalX: [0.74, 0.3], spikes: 5,
    anal: true, analH: 0.07, pelvic: false, pect: true, pectL: 0.13,
    c1: '#3aa7c9', c2: '#d9f4f5', fin: null, outline: null, lw: 0.016,
    pats: [], eyeR: 0.06, eyeT: 0.84, eyeY: -0.14, iris: '#1b2430',
    mean: 0, teeth: false, ms: 0.11, bill: 0, billC: null, barbel: false,
    lure: null, arms: false, cheek: null, seed: 7, wave: 0.055, wk: 4.2,
  };
  Art.DEF = DEF;
  Art.params = (o) => Object.assign({}, DEF, o);

  function geom(p) {
    const hT = p.h * 0.5 * p.tb, hB = p.h * 0.5 * p.bb;
    const tl = p.tail === 'none' ? 0.03 : p.tailLen;
    const px = -0.5 + tl;
    const nx = 0.5 - p.bill;
    const ny = p.noseY * p.h;
    return { hT, hB, tl, px, pd: p.ped, nx, ny, bx: (t) => px + (nx - px) * t };
  }

  function bodyPath(c, p, g) {
    const { hT, hB, px, pd, nx, ny } = g;
    const pk = p.peakX, bl = p.bellyX;
    c.beginPath();
    c.moveTo(nx, ny);
    c.bezierCurveTo(nx, ny - hT * p.blunt, pk + (nx - pk) * 0.55, -hT, pk, -hT);
    c.bezierCurveTo(pk - (pk - px) * 0.55, -hT, px + (pk - px) * 0.28, -pd, px, -pd);
    if (p.tail === 'none') c.quadraticCurveTo(px - 0.03, 0, px, pd);
    else c.lineTo(px, pd);
    c.bezierCurveTo(px + (bl - px) * 0.28, pd, bl - (bl - px) * 0.55, hB, bl, hB);
    c.bezierCurveTo(bl + (nx - bl) * 0.55, hB, nx, ny + hB * p.blunt, nx, ny);
    c.closePath();
  }

  function tailPath(c, p, g) {
    const { px, pd, tl } = g;
    const th = p.tailH, x0 = -0.5;
    c.beginPath();
    switch (p.tail) {
      case 'fork':
        c.moveTo(px + 0.05, -pd * 0.8);
        c.quadraticCurveTo(px - tl * 0.35, -th * 0.75, x0, -th);
        c.quadraticCurveTo(x0 + tl * 0.6, -th * 0.3, x0 + tl * 0.45, 0);
        c.quadraticCurveTo(x0 + tl * 0.6, th * 0.3, x0, th);
        c.quadraticCurveTo(px - tl * 0.35, th * 0.75, px + 0.05, pd * 0.8);
        break;
      case 'lunate': {
        const up = p.hetero;
        c.moveTo(px + 0.05, -pd * 0.8);
        c.quadraticCurveTo(px - tl * 0.2, -th * 0.5 * up, x0, -th * up);
        c.quadraticCurveTo(x0 + tl * 0.8, -th * 0.25, x0 + tl * 0.72, 0);
        c.quadraticCurveTo(x0 + tl * 0.8, th * 0.25, x0 + tl * 0.12, th * 0.85);
        c.quadraticCurveTo(px - tl * 0.15, th * 0.4, px + 0.05, pd * 0.8);
        break;
      }
      case 'fan':
        c.moveTo(px + 0.05, -pd * 0.8);
        c.bezierCurveTo(px - tl * 0.3, -th, x0 + 0.01, -th * 1.05, x0, -th * 0.55);
        c.quadraticCurveTo(x0 + tl * 0.14, 0, x0, th * 0.55);
        c.bezierCurveTo(x0 + 0.01, th * 1.05, px - tl * 0.3, th, px + 0.05, pd * 0.8);
        break;
      case 'point':
        c.moveTo(px + 0.05, -pd);
        c.quadraticCurveTo(px - tl * 0.5, -pd * 0.75, x0, 0);
        c.quadraticCurveTo(px - tl * 0.5, pd * 0.75, px + 0.05, pd);
        break;
      case 'whip':
        c.moveTo(px + 0.05, -pd * 0.8);
        c.quadraticCurveTo(px - tl * 0.25, -th * 0.95, x0, -th);
        c.quadraticCurveTo(px - tl * 0.45, -th * 0.4, px - tl * 0.1, 0);
        c.quadraticCurveTo(px - tl * 0.18, th * 0.3, px - tl * 0.2, th * 0.42);
        c.quadraticCurveTo(px - tl * 0.04, th * 0.22, px + 0.05, pd * 0.8);
        break;
      default:
        return false;
    }
    c.closePath();
    return true;
  }

  function dorsalPath(c, p, g) {
    const { hT } = g;
    const x1 = g.bx(p.dorsalX[0]), x2 = g.bx(p.dorsalX[1]);
    const dh = p.dorsalH, base = -hT * 0.5;
    c.beginPath();
    switch (p.dorsal) {
      case 'sail':
        c.moveTo(x1, base);
        c.quadraticCurveTo(x1 - 0.01, -hT - dh * 1.15, x1 - (x1 - x2) * 0.3, -hT - dh);
        c.quadraticCurveTo(x2 + 0.02, -hT - dh * 0.7, x2, base * 0.6);
        break;
      case 'spiky': {
        const n = p.spikes;
        c.moveTo(x1, base);
        for (let i = 0; i < n; i++) {
          const xa = U.lerp(x1, x2, (i + 0.3) / n);
          const xb = U.lerp(x1, x2, (i + 1) / n);
          const fall = 1 - 0.09 * i;
          c.lineTo(xa - 0.015, -hT - dh * fall);
          c.lineTo(xb, -hT - dh * 0.3 * fall);
        }
        c.lineTo(x2, base * 0.6);
        break;
      }
      case 'shark':
        c.moveTo(x1, base);
        c.quadraticCurveTo(x1 - 0.03, -hT - dh * 0.6, x1 - 0.1, -hT - dh);
        c.quadraticCurveTo(x1 - 0.09, -hT - dh * 0.15, x2, base);
        break;
      case 'long':
        c.moveTo(x1, base);
        c.quadraticCurveTo(x1 - 0.04, -hT - dh, (x1 + x2) / 2, -hT * 0.8 - dh);
        c.quadraticCurveTo(x2 + 0.08, -hT * 0.4 - dh, x2, -p.ped * 0.4);
        break;
      case 'crest': {
        c.moveTo(x1, base);
        const n = 5;
        for (let i = 0; i < n; i++) {
          const xa = U.lerp(x1, x2, i / n), xb = U.lerp(x1, x2, (i + 1) / n);
          const k = 1 - i / n;
          c.quadraticCurveTo(xa + 0.02, -hT - dh * (0.5 + k), xa - 0.03, -hT - dh * (0.6 + k * 1.2));
          c.quadraticCurveTo((xa + xb) / 2, -hT - dh * 0.3, xb, -hT - dh * 0.25);
        }
        c.lineTo(x2, base * 0.5);
        break;
      }
      case 'frill': {
        // undulating skirt fin all the way round (cuttlefish)
        const n = 9;
        c.moveTo(x1, 0);
        for (let i = 0; i <= n; i++) {
          const x = U.lerp(x1, x2, i / n);
          c.lineTo(x, -hT * 0.75 - dh * (0.7 + 0.5 * Math.sin(i * 2.1)));
        }
        for (let i = n; i >= 0; i--) {
          const x = U.lerp(x1, x2, i / n);
          c.lineTo(x, g.hB * 0.75 + dh * (0.7 + 0.5 * Math.cos(i * 2.3)));
        }
        break;
      }
      default:
        return false;
    }
    c.closePath();
    return true;
  }

  function finStyle(c, p, g, out) {
    const fin = p.fin || U.shade(p.c1, -0.12);
    const gr = c.createLinearGradient(0, -g.hT - 0.15, 0, g.hB + 0.15);
    gr.addColorStop(0, U.shade(fin, 0.22));
    gr.addColorStop(0.5, fin);
    gr.addColorStop(1, U.shade(fin, 0.18));
    c.fillStyle = gr;
    c.strokeStyle = out;
    c.lineWidth = p.lw;
  }

  function pattern(c, p, g, pat) {
    const { hT, hB, px, nx, ny } = g;
    const rnd = U.makeRng(p.seed * 977 + (pat.seed || 1));
    c.save();
    c.globalAlpha = pat.a == null ? 1 : pat.a;
    c.fillStyle = pat.c;
    c.strokeStyle = pat.c;
    const n = pat.n || 3;
    switch (pat.t) {
      case 'stripes': {
        const w = pat.w || 0.055;
        const t0 = pat.from == null ? 0.22 : pat.from, t1 = pat.to == null ? 0.74 : pat.to;
        for (let i = 0; i < n; i++) {
          const x = g.bx(n === 1 ? (t0 + t1) / 2 : U.lerp(t0, t1, i / (n - 1)));
          c.beginPath();
          c.moveTo(x - w / 2, -1);
          c.quadraticCurveTo(x - w / 2 + 0.035, 0, x - w / 2, 1);
          c.lineTo(x + w / 2, 1);
          c.quadraticCurveTo(x + w / 2 + 0.035, 0, x + w / 2, -1);
          c.fill();
        }
        break;
      }
      case 'tiger': {
        const w = pat.w || 0.05;
        for (let i = 0; i < n; i++) {
          const x = g.bx(U.lerp(0.12, 0.8, i / (n - 1)));
          c.beginPath();
          c.moveTo(x - w / 2, -1);
          c.lineTo(x + w / 2, -1);
          c.quadraticCurveTo(x + w * 0.4, -hT * 0.2, x + 0.01, hB * (pat.len == null ? 0.25 : pat.len));
          c.quadraticCurveTo(x - w * 0.4, -hT * 0.2, x - w / 2, -1);
          c.fill();
        }
        break;
      }
      case 'bands': {
        const w = pat.w || 0.028;
        for (let i = 0; i < n; i++) {
          const y = n === 1 ? ny + (pat.y || 0) * p.h : U.lerp(-hT * 0.5, hB * 0.5, i / (n - 1));
          c.beginPath();
          c.moveTo(px - 0.1, y - w / 2);
          c.quadraticCurveTo(0, y - w / 2 - 0.02, nx, y - w / 2 + (ny - y) * 0.4);
          c.lineTo(nx, y + w / 2 + (ny - y) * 0.4);
          c.quadraticCurveTo(0, y + w / 2 - 0.02, px - 0.1, y + w / 2);
          c.fill();
        }
        break;
      }
      case 'spots': {
        const r0 = pat.r || 0.022;
        for (let i = 0; i < n; i++) {
          const x = U.lerp(px, nx - 0.1, rnd());
          const y = U.lerp(-hT * (pat.top == null ? 0.9 : pat.top), hB * (pat.bot == null ? 0.5 : pat.bot), rnd());
          c.beginPath();
          c.ellipse(x, y, r0 * (0.6 + rnd() * 0.8), r0 * (0.6 + rnd() * 0.7), 0, 0, TAU);
          c.fill();
        }
        break;
      }
      case 'counter': {
        const y = ny + (pat.y == null ? 0.12 : pat.y) * p.h;
        c.beginPath();
        c.moveTo(-0.6, y + 0.01);
        c.bezierCurveTo(-0.2, y + 0.05, 0.2, y + 0.04, 0.6, y - 0.03);
        c.lineTo(0.6, 1);
        c.lineTo(-0.6, 1);
        c.fill();
        break;
      }
      case 'saddle': {
        for (let i = 0; i < n; i++) {
          const x = g.bx(U.lerp(0.15, 0.72, i / Math.max(1, n - 1)));
          c.beginPath();
          c.ellipse(x, -hT * 0.95, pat.w || 0.06, hT * (pat.d || 0.75), 0, 0, TAU);
          c.fill();
        }
        break;
      }
      case 'mask': {
        const x = g.bx(p.eyeT);
        const w = pat.w || 0.085;
        c.beginPath();
        c.moveTo(x - w / 2 - 0.02, -1);
        c.lineTo(x + w / 2 - 0.02, -1);
        c.lineTo(x + w / 2 + 0.02, 1);
        c.lineTo(x - w / 2 + 0.02, 1);
        c.fill();
        break;
      }
      case 'head': {
        const x = g.bx(pat.at || 0.7);
        c.beginPath();
        c.moveTo(x, -1);
        c.quadraticCurveTo(x - 0.06, 0, x, 1);
        c.lineTo(1, 1);
        c.lineTo(1, -1);
        c.fill();
        break;
      }
      case 'rear': {
        const x = g.bx(pat.at || 0.25);
        c.beginPath();
        c.moveTo(x, -1);
        c.quadraticCurveTo(x + 0.06, 0, x, 1);
        c.lineTo(-1, 1);
        c.lineTo(-1, -1);
        c.fill();
        break;
      }
      case 'nosecap': {
        c.beginPath();
        c.ellipse(nx, ny + 0.01, pat.w || 0.07, p.h * 0.2, 0, 0, TAU);
        c.fill();
        break;
      }
      case 'belly': {
        const gr = c.createRadialGradient(g.bx(0.5), hB, 0.01, g.bx(0.5), hB, p.h * 0.6);
        gr.addColorStop(0, pat.c);
        gr.addColorStop(1, U.rgba(pat.c, 0));
        c.fillStyle = gr;
        c.fillRect(-1, -1, 2, 2);
        break;
      }
      case 'scales': {
        c.lineWidth = 0.006;
        const st = pat.w || 0.045;
        for (let x = px; x < nx - 0.12; x += st)
          for (let y = -hT; y < hB; y += st * 0.8) {
            const ox = (Math.round(y / (st * 0.8)) % 2) * st * 0.5;
            c.beginPath();
            c.arc(x + ox, y, st * 0.5, -0.9, 0.9);
            c.stroke();
          }
        break;
      }
      case 'glow': {
        c.shadowColor = pat.c;
        c.shadowBlur = 0.04 * c._L;
        for (let i = 0; i < n; i++) {
          const t = U.lerp(0.15, 0.8, i / Math.max(1, n - 1));
          const x = g.bx(t);
          const y = hB * (pat.y == null ? 0.45 : pat.y) * (0.55 + 0.45 * Math.sin(t * Math.PI));
          c.beginPath();
          c.arc(x, y, pat.r || 0.014, 0, TAU);
          c.fill();
        }
        break;
      }
    }
    c.restore();
  }

  /* Paints a right-facing fish centred on the origin in unit space (body length = 1). */
  function paintFish(c, p, open) {
    const g = geom(p);
    const { hT, hB, nx, ny } = g;
    const out = p.outline || U.shade(p.c1, -0.6);
    c.lineJoin = 'round';
    c.lineCap = 'round';

    // --- parts behind the body
    if (p.arms) {
      c.strokeStyle = out;
      for (let i = 0; i < 5; i++) {
        const k = (i - 2) / 2;
        const y0 = ny + k * hB * 0.35;
        c.beginPath();
        c.moveTo(nx - 0.06, y0);
        c.quadraticCurveTo(nx + 0.05, y0 + k * 0.03, nx + 0.1 + (1 - Math.abs(k)) * 0.035, y0 + k * 0.07 + Math.sin(i * 2.2) * 0.012);
        c.lineWidth = 0.05;
        c.strokeStyle = out;
        c.stroke();
        c.lineWidth = 0.05 - p.lw * 2;
        c.strokeStyle = U.shade(p.c1, 0.1);
        c.stroke();
      }
    }
    if (p.bill > 0) {
      c.beginPath();
      c.moveTo(nx - 0.05, ny - 0.035);
      c.quadraticCurveTo(nx + p.bill * 0.4, ny - 0.02, 0.5, ny + 0.004);
      c.quadraticCurveTo(nx + p.bill * 0.4, ny + 0.03, nx - 0.05, ny + 0.04);
      c.fillStyle = p.billC || U.shade(p.c1, -0.15);
      c.fill();
      c.strokeStyle = out;
      c.lineWidth = p.lw;
      c.stroke();
    }
    finStyle(c, p, g, out);
    if (tailPath(c, p, g)) {
      c.fill();
      c.stroke();
    }
    if (dorsalPath(c, p, g)) {
      c.fill();
      c.stroke();
    }
    if (p.anal) {
      const xa = g.bx(0.42), xb = g.bx(0.16);
      c.beginPath();
      c.moveTo(xa, hB * 0.5);
      c.quadraticCurveTo(xa - 0.03, hB + p.analH * 1.2, xb + 0.03, hB * 0.7 + p.analH);
      c.quadraticCurveTo(xb, hB * 0.6, xb, 0);
      c.closePath();
      c.fill();
      c.stroke();
    }
    if (p.pelvic) {
      const xa = g.bx(0.62);
      c.beginPath();
      c.moveTo(xa, hB * 0.6);
      c.quadraticCurveTo(xa - 0.02, hB + 0.1, xa - 0.11, hB + 0.09);
      c.quadraticCurveTo(xa - 0.08, hB * 0.8, xa - 0.07, hB * 0.4);
      c.closePath();
      c.fill();
      c.stroke();
    }
    if (p.lure) {
      const x0 = g.bx(0.82), y0 = -hT * 0.85;
      const lx = nx + 0.05, ly = -hT - 0.17;
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo(x0 + 0.02, ly - 0.06, lx, ly);
      c.strokeStyle = out;
      c.lineWidth = 0.018;
      c.stroke();
    }

    // --- body
    bodyPath(c, p, g);
    const bg = c.createLinearGradient(0, -hT, 0, hB);
    bg.addColorStop(0, p.c1);
    bg.addColorStop(0.5, U.mix(p.c1, p.c2, 0.45));
    bg.addColorStop(1, p.c2);
    c.fillStyle = bg;
    c.fill();
    c.save();
    c.clip();
    for (const pat of p.pats) pattern(c, p, g, pat);
    // soft form shading
    const sh = c.createLinearGradient(0, -hT, 0, hB);
    sh.addColorStop(0, 'rgba(255,255,255,0.30)');
    sh.addColorStop(0.3, 'rgba(255,255,255,0.04)');
    sh.addColorStop(0.62, 'rgba(0,10,40,0.0)');
    sh.addColorStop(1, 'rgba(0,10,40,0.30)');
    c.fillStyle = sh;
    c.fillRect(-1, -1, 2, 2);
    // glint
    c.fillStyle = 'rgba(255,255,255,0.32)';
    c.beginPath();
    c.ellipse(g.bx(0.56), -hT * 0.62, (nx - g.px) * 0.2, hT * 0.13, -0.08, 0, TAU);
    c.fill();
    c.restore();
    bodyPath(c, p, g);
    c.strokeStyle = out;
    c.lineWidth = p.lw * 1.25;
    c.stroke();

    if (p.cheek) {
      c.fillStyle = p.cheek;
      c.globalAlpha = 0.55;
      c.beginPath();
      c.ellipse(g.bx(p.eyeT) - p.eyeR * 0.6, ny + p.eyeY * p.h + p.eyeR * 1.9, p.eyeR * 0.75, p.eyeR * 0.5, 0, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
    }

    // gill slits for sharks
    if (p.gills) {
      c.strokeStyle = U.rgba(out, 0.6);
      c.lineWidth = p.lw * 0.8;
      for (let i = 0; i < p.gills; i++) {
        const x = g.bx(0.66 - i * 0.035);
        c.beginPath();
        c.moveTo(x, -hT * 0.25);
        c.quadraticCurveTo(x - 0.012, hB * 0.1, x, hB * 0.42);
        c.stroke();
      }
    }

    // --- pectoral fin
    if (p.pect) {
      const bxp = g.bx(0.6), byp = ny + hB * 0.28, pl = p.pectL;
      finStyle(c, p, g, out);
      c.beginPath();
      c.moveTo(bxp, byp);
      c.quadraticCurveTo(bxp - 0.01, byp + pl * 0.95, bxp - pl * 0.95, byp + pl * 0.8);
      c.quadraticCurveTo(bxp - pl * 0.6, byp + pl * 0.15, bxp, byp);
      c.closePath();
      c.fill();
      c.stroke();
    }

    // --- mouth
    const ms = p.ms;
    if (open) {
      const cx = nx - ms * 1.1, cy = ny + 0.035 + ms * 0.1;
      const ux = nx + 0.08, uy = ny - ms * 0.42;
      const lx = nx + 0.08, ly = ny + ms * 0.95;
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(ux, uy);
      c.lineTo(lx, ly);
      c.closePath();
      c.fill();
      c.globalCompositeOperation = 'source-atop';
      c.beginPath();
      c.moveTo(ux, uy);
      c.lineTo(cx, cy);
      c.lineTo(lx, ly);
      c.strokeStyle = '#8a1638';
      c.lineWidth = Math.max(0.035, ms * 0.34);
      c.stroke();
      c.strokeStyle = out;
      c.lineWidth = p.lw * 1.6;
      c.stroke();
      c.restore();
      if (p.teeth) {
        c.fillStyle = '#fffdf2';
        const nT = 4;
        for (let s = 0; s < 2; s++) {
          const ex = s ? lx : ux, ey = s ? ly : uy;
          for (let i = 0; i < nT; i++) {
            const t0 = 0.16 + (i / nT) * 0.5, t1 = t0 + 0.5 / nT;
            const ax = U.lerp(cx, ex, t0), ay = U.lerp(cy, ey, t0);
            const bxx = U.lerp(cx, ex, t1), byy = U.lerp(cy, ey, t1);
            const mx = (ax + bxx) / 2, my = (ay + byy) / 2 + (s ? -1 : 1) * ms * 0.24;
            c.beginPath();
            c.moveTo(ax, ay);
            c.lineTo(mx, my);
            c.lineTo(bxx, byy);
            c.fill();
          }
        }
      }
    } else {
      c.strokeStyle = out;
      c.lineWidth = p.lw * 1.1;
      const mx0 = nx - 0.006, my0 = ny + 0.035;
      c.beginPath();
      if (p.mean > 0.3) {
        const mx1 = nx - ms * 1.15, my1 = my0 + ms * 0.3;
        c.moveTo(mx0, my0);
        c.quadraticCurveTo((mx0 + mx1) / 2, my0 + ms * 0.02, mx1, my1);
        c.stroke();
        if (p.teeth) {
          c.fillStyle = '#fffdf2';
          const nT = 5;
          for (let i = 0; i < nT; i++) {
            const t0 = 0.08 + (i / nT) * 0.8, t1 = t0 + 0.8 / nT;
            const ax = U.lerp(mx0, mx1, t0), ay = U.lerp(my0, my1, t0) + 0.004;
            const bxx = U.lerp(mx0, mx1, t1), byy = U.lerp(my0, my1, t1) + 0.004;
            c.beginPath();
            c.moveTo(ax, ay);
            c.lineTo((ax + bxx) / 2, (ay + byy) / 2 + (i % 2 ? -1 : 1) * ms * 0.2);
            c.lineTo(bxx, byy);
            c.fill();
          }
        }
      } else {
        const mx1 = nx - ms * 0.9, my1 = my0 + ms * 0.05;
        c.moveTo(mx0, my0);
        c.quadraticCurveTo((mx0 + mx1) / 2, my0 + ms * 0.42, mx1, my1);
        c.stroke();
      }
    }
    if (p.barbel) {
      c.strokeStyle = out;
      c.lineWidth = p.lw;
      c.beginPath();
      c.moveTo(nx - 0.05, ny + hB * 0.55);
      c.quadraticCurveTo(nx - 0.05, ny + hB * 0.55 + 0.06, nx - 0.085, ny + hB * 0.55 + 0.075);
      c.stroke();
    }

    // --- eye
    const ex = g.bx(p.eyeT), ey = ny + p.eyeY * p.h, R = p.eyeR;
    c.fillStyle = '#ffffff';
    c.strokeStyle = out;
    c.lineWidth = p.lw * 0.9;
    c.beginPath();
    c.arc(ex, ey, R, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = p.iris;
    c.beginPath();
    if (p.pupil === 'w') {
      c.ellipse(ex + R * 0.1, ey + R * 0.05, R * 0.72, R * 0.42, 0, 0, TAU);
    } else if (p.pupil === 'slit') {
      c.ellipse(ex + R * 0.18, ey, R * 0.3, R * 0.78, 0, 0, TAU);
    } else {
      c.arc(ex + R * 0.2, ey + R * 0.04, R * 0.64, 0, TAU);
    }
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(ex - R * 0.08, ey - R * 0.3, R * 0.26, 0, TAU);
    c.fill();
    if (p.mean > 0) {
      // angry brow: lid sloping down toward the nose
      c.save();
      c.beginPath();
      c.arc(ex, ey, R * 1.08, 0, TAU);
      c.clip();
      c.fillStyle = U.shade(p.c1, -0.25);
      c.beginPath();
      c.moveTo(ex - R * 1.4, ey - R * 1.5);
      c.lineTo(ex + R * 1.4, ey - R * 1.5);
      c.lineTo(ex + R * 1.4, ey - R * (0.75 - p.mean * 1.05));
      c.lineTo(ex - R * 1.4, ey - R * (0.75 + p.mean * 0.35));
      c.closePath();
      c.fill();
      c.strokeStyle = out;
      c.lineWidth = p.lw * 1.5;
      c.beginPath();
      c.moveTo(ex + R * 1.4, ey - R * (0.75 - p.mean * 1.05));
      c.lineTo(ex - R * 1.4, ey - R * (0.75 + p.mean * 0.35));
      c.stroke();
      c.restore();
    }
    if (p.lure) {
      const lx = nx + 0.05, ly = -hT - 0.17;
      c.save();
      c.shadowColor = p.lure;
      c.shadowBlur = 0.09 * c._L;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(lx, ly, 0.03, 0, TAU);
      c.fill();
      c.fillStyle = p.lure;
      c.globalAlpha = 0.7;
      c.beginPath();
      c.arc(lx, ly, 0.042, 0, TAU);
      c.fill();
      c.restore();
    }
  }

  function paintShrimp(c, p) {
    const out = U.shade(p.c1, -0.5);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = out;
    c.lineWidth = 0.02;
    // antennae
    c.beginPath();
    c.moveTo(0.26, -0.05);
    c.quadraticCurveTo(0.42, -0.22, 0.5, -0.1);
    c.moveTo(0.26, -0.03);
    c.quadraticCurveTo(0.44, -0.08, 0.5, 0.04);
    c.stroke();
    // legs
    for (let i = 0; i < 5; i++) {
      const x = 0.16 - i * 0.09;
      c.beginPath();
      c.moveTo(x, 0.06);
      c.lineTo(x - 0.04, 0.17);
      c.stroke();
    }
    // tail fan
    c.fillStyle = U.shade(p.c1, 0.2);
    c.beginPath();
    c.moveTo(-0.3, 0.05);
    c.lineTo(-0.5, -0.06);
    c.lineTo(-0.47, 0.06);
    c.lineTo(-0.5, 0.16);
    c.closePath();
    c.fill();
    c.stroke();
    // segments
    const segs = 6;
    for (let i = segs - 1; i >= 0; i--) {
      const t = i / (segs - 1);
      const x = U.lerp(0.2, -0.3, t);
      const y = -0.02 + Math.sin(t * 2.2) * 0.07 - 0.03;
      const r = U.lerp(0.12, 0.06, t);
      const gr = c.createLinearGradient(0, y - r, 0, y + r);
      gr.addColorStop(0, p.c1);
      gr.addColorStop(1, p.c2);
      c.fillStyle = gr;
      c.beginPath();
      c.ellipse(x, y, r * 1.05, r, 0, 0, TAU);
      c.fill();
      c.stroke();
    }
    if (p.glow) {
      c.save();
      c.shadowColor = p.glow;
      c.shadowBlur = 0.12 * c._L;
      c.fillStyle = p.glow;
      c.beginPath();
      c.arc(0, -0.02, 0.05, 0, TAU);
      c.fill();
      c.restore();
    }
    c.fillStyle = '#10141c';
    c.beginPath();
    c.arc(0.25, -0.08, 0.035, 0, TAU);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(0.24, -0.09, 0.012, 0, TAU);
    c.fill();
  }

  function paintSquid(c, p) {
    const out = U.shade(p.c1, -0.55);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // arms trail behind (left)
    for (let i = 0; i < 6; i++) {
      const k = (i - 2.5) / 2.5;
      c.beginPath();
      c.moveTo(-0.12, k * 0.05);
      c.bezierCurveTo(-0.25, k * 0.12, -0.36, k * 0.02 + Math.sin(i) * 0.03, -0.5, k * 0.1);
      c.strokeStyle = out;
      c.lineWidth = 0.04;
      c.stroke();
      c.strokeStyle = U.shade(p.c1, 0.15);
      c.lineWidth = 0.022;
      c.stroke();
    }
    // fins at the mantle tip
    c.fillStyle = U.shade(p.c1, 0.12);
    c.strokeStyle = out;
    c.lineWidth = 0.016;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(0.46, 0);
      c.quadraticCurveTo(0.4, s * 0.22, 0.2, s * 0.1);
      c.closePath();
      c.fill();
      c.stroke();
    }
    // mantle
    const gr = c.createLinearGradient(0, -0.13, 0, 0.13);
    gr.addColorStop(0, p.c1);
    gr.addColorStop(1, p.c2);
    c.fillStyle = gr;
    c.beginPath();
    c.moveTo(0.5, 0);
    c.bezierCurveTo(0.35, -0.13, 0.1, -0.15, -0.04, -0.12);
    c.quadraticCurveTo(-0.08, 0, -0.04, 0.12);
    c.bezierCurveTo(0.1, 0.15, 0.35, 0.13, 0.5, 0);
    c.fill();
    c.stroke();
    // spots
    c.fillStyle = U.rgba(out, 0.3);
    const rnd = U.makeRng(5);
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.arc(U.lerp(0.0, 0.4, rnd()), U.lerp(-0.07, 0.03, rnd()), 0.012, 0, TAU);
      c.fill();
    }
    // head + eye
    c.fillStyle = p.c1;
    c.beginPath();
    c.ellipse(-0.1, 0, 0.075, 0.095, 0, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(-0.1, -0.02, 0.05, 0, TAU);
    c.fill();
    c.stroke();
    c.fillStyle = '#151a22';
    c.beginPath();
    c.arc(-0.11, -0.02, 0.028, 0, TAU);
    c.fill();
  }

  Art.speciesHalfH = function (p) {
    if (p.custom) return 0.3;
    let top = p.h * 0.5 * p.tb + (p.dorsal && p.dorsal !== 'none' ? p.dorsalH * 1.25 : 0);
    if (p.dorsal === 'crest') top += p.dorsalH * 0.8;
    if (p.lure) top = Math.max(top, p.h * 0.5 * p.tb + 0.26);
    const bot = p.h * 0.5 * p.bb + Math.max(p.anal ? p.analH * 1.3 : 0, p.pect ? p.pectL * 0.6 : 0, p.pelvic ? 0.11 : 0);
    const tail = p.tail === 'none' ? 0 : p.tailH * (p.tail === 'fan' ? 1.08 : 1) * Math.max(1, p.hetero);
    return Math.max(top, bot, tail, 0.12) + 0.05;
  };

  /* Returns a cached sprite for an art-param set at body length L. */
  Art.sprite = function (key, p, L, open) {
    const k = key + '|' + Math.round(L) + '|' + (open ? 1 : 0);
    let s = cache.get(k);
    if (s) return s;
    const res = Art.res;
    const halfH = Art.speciesHalfH(p);
    const w = L * 1.16, h = L * halfH * 2;
    const cv = U.makeCanvas(w * res, h * res);
    const c = cv.getContext('2d');
    c.translate(cv.width / 2, cv.height / 2);
    c.scale(L * res, L * res);
    c._L = L * res;
    if (p.custom === 'shrimp') paintShrimp(c, p);
    else if (p.custom === 'squid') paintSquid(c, p);
    else paintFish(c, p, open);
    const n = p.wk > 6 ? U.clamp(Math.round(L / 2.2), 10, 120) : U.clamp(Math.round(L / 4.5), 6, 30);
    const edges = [];
    for (let i = 0; i <= n; i++) edges.push(Math.floor((i * cv.width) / n));
    s = { cv, w, h, L, n, edges, wk: p.wk, wave: p.wave };
    cache.set(k, s);
    return s;
  };

  /* Draws a sprite with a travelling body wave (the swim animation). */
  Art.drawFish = function (ctx, s, x, y, flip, pitch, phase, ampMul, scale) {
    const cv = s.cv, n = s.n, e = s.edges;
    ctx.save();
    ctx.translate(x, y);
    if (pitch) ctx.rotate(pitch * (flip < 0 ? -1 : 1));
    let fx = flip;
    if (fx > -0.14 && fx < 0.14) fx = fx < 0 ? -0.14 : 0.14;
    ctx.scale(fx * scale, scale);
    const amp = s.wave * ampMul * s.L;
    const kx = s.w / cv.width;
    const x0 = -s.w / 2, y0 = -s.h / 2;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n; // 0 tail .. 1 nose
      const k = 1 - u;
      const wgt = k * k * 1.15 - 0.1 * u;
      const dy = Math.sin(phase - u * s.wk) * amp * wgt;
      const sx = e[i], sw = e[i + 1] - e[i];
      ctx.drawImage(cv, sx, 0, sw, cv.height, x0 + sx * kx, y0 + dy, sw * kx + 0.4, s.h);
    }
    ctx.restore();
  };

  /* Static draw (HUD portraits, menus). */
  Art.drawStill = function (ctx, s, x, y, scale, flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale((flip || 1) * scale, scale);
    ctx.drawImage(s.cv, -s.w / 2, -s.h / 2, s.w, s.h);
    ctx.restore();
  };

  /* Renders a species portrait into a fresh canvas (for DOM menus). */
  Art.portrait = function (p, key, wPx, hPx, silhouette) {
    const cv = U.makeCanvas(wPx, hPx);
    const c = cv.getContext('2d');
    const halfH = Art.speciesHalfH(p);
    const L = Math.min(wPx / 1.2, hPx / (halfH * 2.05));
    c.translate(wPx / 2, hPx / 2);
    c.scale(L, L);
    c._L = L;
    if (p.custom === 'shrimp') paintShrimp(c, p);
    else if (p.custom === 'squid') paintSquid(c, p);
    else paintFish(c, p, false);
    if (silhouette) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = 'rgba(8,24,44,0.85)';
      c.fillRect(0, 0, wPx, hPx);
    }
    return cv;
  };

  /* ---------- live-drawn creatures & props ---------- */

  Art.drawJelly = function (ctx, x, y, r, t, col, alpha) {
    const pulse = Math.sin(t * 2.4);
    const rw = r * (1 + pulse * 0.08), rh = r * (0.78 - pulse * 0.08);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha == null ? 0.9 : alpha;
    ctx.lineCap = 'round';
    // tentacles
    for (let i = 0; i < 7; i++) {
      const k = (i - 3) / 3;
      const bx = k * rw * 0.8;
      ctx.beginPath();
      ctx.moveTo(bx, rh * 0.15);
      const len = r * (1.5 + (i % 3) * 0.35);
      for (let j = 1; j <= 5; j++) {
        const yy = rh * 0.15 + (len * j) / 5;
        ctx.lineTo(bx + Math.sin(t * 2.2 + j * 0.9 + i * 1.7) * r * 0.13 * (j / 2.5), yy);
      }
      ctx.strokeStyle = U.rgba(col, i % 2 ? 0.75 : 0.5);
      ctx.lineWidth = r * (i % 2 ? 0.06 : 0.1);
      ctx.stroke();
    }
    // bell
    const g = ctx.createRadialGradient(-rw * 0.2, -rh * 0.5, r * 0.05, 0, -rh * 0.1, rw * 1.1);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, U.rgba(col, 0.85));
    g.addColorStop(1, U.rgba(U.shade(col, -0.35), 0.75));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-rw, rh * 0.2);
    ctx.bezierCurveTo(-rw * 1.05, -rh * 1.3, rw * 1.05, -rh * 1.3, rw, rh * 0.2);
    for (let i = 0; i < 5; i++) {
      const xa = rw - (i + 0.5) * (rw * 2 / 5), xb = rw - (i + 1) * (rw * 2 / 5);
      ctx.quadraticCurveTo(xa, rh * 0.42, xb, rh * 0.2);
    }
    ctx.fill();
    ctx.strokeStyle = U.rgba(U.shade(col, -0.5), 0.8);
    ctx.lineWidth = r * 0.06;
    ctx.stroke();
    // eyes (grumpy, harmless-looking)
    ctx.fillStyle = 'rgba(20,20,50,0.75)';
    ctx.beginPath();
    ctx.arc(-rw * 0.3, -rh * 0.2, r * 0.07, 0, TAU);
    ctx.arc(rw * 0.3, -rh * 0.2, r * 0.07, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  Art.drawMine = function (ctx, x, y, r, t, armed) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 0.8 + x) * 0.08);
    ctx.fillStyle = '#2b3540';
    ctx.strokeStyle = '#11161c';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(r * 0.85, -r * 0.1, r * 0.42, r * 0.2);
      ctx.strokeRect(r * 0.85, -r * 0.1, r * 0.42, r * 0.2);
      ctx.restore();
    }
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#7b8a96');
    g.addColorStop(1, '#27313b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    const blink = armed > 0 ? (Math.sin(t * 40) > 0 ? 1 : 0.2) : 0.5 + 0.5 * Math.sin(t * 3);
    ctx.fillStyle = armed > 0 ? 'rgba(255,60,40,' + blink + ')' : 'rgba(255,90,60,' + (0.35 + 0.4 * blink) + ')';
    ctx.shadowColor = '#ff4020';
    ctx.shadowBlur = armed > 0 ? 24 : 10;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  Art.drawClam = function (ctx, x, y, s, open, pearl, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    const shell = (flipY, ang) => {
      ctx.save();
      ctx.translate(-s * 0.9, 0);
      ctx.rotate(ang);
      ctx.translate(s * 0.9, 0);
      ctx.scale(1, flipY);
      const g = ctx.createLinearGradient(0, 0, 0, -s * 0.8);
      g.addColorStop(0, '#c98fb0');
      g.addColorStop(1, '#f6d4e2');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#6d3a58';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.bezierCurveTo(-s * 0.9, -s * 0.95, s * 0.9, -s * 0.95, s, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(109,58,88,0.45)';
      ctx.lineWidth = 1.2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.9, 0);
        ctx.quadraticCurveTo(0, -s * (0.75 - Math.abs(i) * 0.12) * (i === 0 ? 1 : 0.9), s * (0.2 + (i + 2) * 0.18), -s * (0.55 - Math.abs(i) * 0.14));
        ctx.stroke();
      }
      ctx.restore();
    };
    // interior
    if (open > 0.05) {
      ctx.fillStyle = '#3a1830';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.05, s * 0.85, s * 0.3 * open + 2, 0, 0, TAU);
      ctx.fill();
    }
    shell(-0.55, 0); // bottom half
    if (pearl && open > 0.25) {
      const pr = s * 0.24;
      const py = -s * 0.2;
      const col = pearl === 2 ? '#3d3466' : '#ffffff';
      ctx.save();
      ctx.shadowColor = pearl === 2 ? '#b08cff' : '#fff6c8';
      ctx.shadowBlur = 12 + Math.sin(t * 4) * 4;
      const g = ctx.createRadialGradient(-pr * 0.3, py - pr * 0.3, 1, 0, py, pr);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, pearl === 2 ? '#8672c9' : '#fdeff5');
      g.addColorStop(1, pearl === 2 ? col : '#d9b9cc');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, py, pr, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    shell(1, -open * 0.95); // lid
    ctx.restore();
  };

  Art.drawPearl = function (ctx, x, y, r, dark) {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, dark ? '#8672c9' : '#fdeff5');
    g.addColorStop(1, dark ? '#3d3466' : '#cfa9c0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  };

  /* ---------- icon glyphs (unit box −1..1), used by power bubbles, HUD and menu cards ---------- */
  const G = {
    shield(c) {
      c.beginPath();
      c.moveTo(0, -0.85);
      c.quadraticCurveTo(0.5, -0.6, 0.75, -0.6);
      c.quadraticCurveTo(0.8, 0.45, 0, 0.9);
      c.quadraticCurveTo(-0.8, 0.45, -0.75, -0.6);
      c.quadraticCurveTo(-0.5, -0.6, 0, -0.85);
      c.fill();
    },
    magnet(c) {
      c.lineWidth = 0.38;
      c.lineCap = 'butt';
      c.beginPath();
      c.arc(0, -0.05, 0.5, Math.PI, 0);
      c.lineTo(0.5, 0.7);
      c.moveTo(-0.5, -0.05);
      c.lineTo(-0.5, 0.7);
      c.stroke();
      c.save();
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.fillRect(-0.69, 0.42, 0.38, 0.3);
      c.fillRect(0.31, 0.42, 0.38, 0.3);
      c.restore();
    },
    clock(c) {
      c.lineWidth = 0.18;
      c.beginPath();
      c.arc(0, 0, 0.72, 0, TAU);
      c.stroke();
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(0, -0.42);
      c.lineTo(0, 0);
      c.lineTo(0.3, 0.2);
      c.stroke();
    },
    bolt(c) {
      c.beginPath();
      c.moveTo(0.2, -0.9);
      c.lineTo(-0.5, 0.1);
      c.lineTo(-0.05, 0.1);
      c.lineTo(-0.25, 0.9);
      c.lineTo(0.5, -0.15);
      c.lineTo(0.05, -0.15);
      c.closePath();
      c.fill();
    },
    fish(c) {
      c.beginPath();
      c.ellipse(0.12, 0, 0.6, 0.38, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.moveTo(-0.38, 0);
      c.lineTo(-0.88, -0.4);
      c.lineTo(-0.88, 0.4);
      c.closePath();
      c.fill();
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.55)';
      c.beginPath();
      c.arc(0.4, -0.08, 0.08, 0, TAU);
      c.fill();
      c.restore();
    },
    school(c) {
      for (const [x, y, s] of [[-0.35, -0.45, 0.5], [0.3, -0.05, 0.55], [-0.3, 0.45, 0.5]]) {
        c.save();
        c.translate(x, y);
        c.scale(s, s);
        G.fish(c);
        c.restore();
      }
    },
    pearl(c) {
      c.beginPath();
      c.arc(0, 0, 0.62, 0, TAU);
      c.fill();
      c.save();
      c.fillStyle = 'rgba(255,255,255,0.7)';
      c.beginPath();
      c.arc(-0.22, -0.22, 0.18, 0, TAU);
      c.fill();
      c.restore();
    },
    heart(c) {
      c.beginPath();
      c.moveTo(0, 0.8);
      c.bezierCurveTo(-1.3, -0.1, -0.6, -1.05, 0, -0.4);
      c.bezierCurveTo(0.6, -1.05, 1.3, -0.1, 0, 0.8);
      c.fill();
    },
    star(c) {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? 0.4 : 0.9;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
    },
    wave(c) {
      c.lineWidth = 0.22;
      c.lineCap = 'round';
      for (const y of [-0.4, 0.05, 0.5]) {
        c.beginPath();
        c.moveTo(-0.8, y);
        c.bezierCurveTo(-0.4, y - 0.4, -0.1, y + 0.35, 0.25, y);
        c.bezierCurveTo(0.45, y - 0.2, 0.65, y - 0.15, 0.8, y);
        c.stroke();
      }
    },
    fang(c) {
      c.beginPath();
      c.moveTo(-0.85, -0.6);
      c.lineTo(0.85, -0.6);
      c.lineTo(0.6, -0.1);
      c.lineTo(0.42, 0.75);
      c.lineTo(0.2, -0.1);
      c.lineTo(0, 0.45);
      c.lineTo(-0.2, -0.1);
      c.lineTo(-0.42, 0.75);
      c.lineTo(-0.6, -0.1);
      c.closePath();
      c.fill();
    },
    spiral(c) {
      c.lineWidth = 0.2;
      c.lineCap = 'round';
      c.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * TAU * 2.2, r = 0.08 + (i / 60) * 0.75;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.stroke();
    },
    eye(c) {
      c.beginPath();
      c.moveTo(-0.9, 0);
      c.quadraticCurveTo(0, -0.85, 0.9, 0);
      c.quadraticCurveTo(0, 0.85, -0.9, 0);
      c.fill();
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.6)';
      c.beginPath();
      c.arc(0, 0, 0.3, 0, TAU);
      c.fill();
      c.restore();
    },
    arrow(c) {
      c.beginPath();
      c.moveTo(0.9, 0);
      c.lineTo(0.15, -0.65);
      c.lineTo(0.15, -0.25);
      c.lineTo(-0.85, -0.25);
      c.lineTo(-0.85, 0.25);
      c.lineTo(0.15, 0.25);
      c.lineTo(0.15, 0.65);
      c.closePath();
      c.fill();
    },
    spikes(c) {
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU, r = i % 2 ? 0.45 : 0.92;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
    },
    stomach(c) {
      c.beginPath();
      c.arc(-0.3, 0.05, 0.5, 0, TAU);
      c.arc(0.4, 0.15, 0.4, 0, TAU);
      c.fill();
    },
    drop(c) {
      c.beginPath();
      c.moveTo(0, -0.9);
      c.bezierCurveTo(0.9, 0.1, 0.6, 0.85, 0, 0.85);
      c.bezierCurveTo(-0.6, 0.85, -0.9, 0.1, 0, -0.9);
      c.fill();
    },
    crown(c) {
      c.beginPath();
      c.moveTo(-0.8, 0.6);
      c.lineTo(-0.85, -0.5);
      c.lineTo(-0.4, 0);
      c.lineTo(0, -0.7);
      c.lineTo(0.4, 0);
      c.lineTo(0.85, -0.5);
      c.lineTo(0.8, 0.6);
      c.closePath();
      c.fill();
    },
    clover(c) {
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.arc(Math.cos((i / 4) * TAU + 0.78) * 0.42, Math.sin((i / 4) * TAU + 0.78) * 0.42, 0.36, 0, TAU);
        c.fill();
      }
    },
    jelly(c) {
      c.beginPath();
      c.moveTo(-0.7, 0);
      c.bezierCurveTo(-0.7, -1.05, 0.7, -1.05, 0.7, 0);
      c.closePath();
      c.fill();
      c.lineWidth = 0.14;
      c.lineCap = 'round';
      for (const x of [-0.45, -0.15, 0.15, 0.45]) {
        c.beginPath();
        c.moveTo(x, 0.1);
        c.quadraticCurveTo(x + 0.15, 0.45, x, 0.8);
        c.stroke();
      }
    },
    coin(c) {
      c.beginPath();
      c.arc(0, 0, 0.8, 0, TAU);
      c.fill();
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.beginPath();
      c.arc(0, 0, 0.5, 0, TAU);
      c.fill();
      c.restore();
    },
    lock(c) {
      c.lineWidth = 0.22;
      c.beginPath();
      c.arc(0, -0.2, 0.38, Math.PI, 0);
      c.lineTo(0.38, 0.05);
      c.moveTo(-0.38, -0.2);
      c.lineTo(-0.38, 0.05);
      c.stroke();
      c.beginPath();
      c.roundRect(-0.62, -0.05, 1.24, 0.92, 0.16);
      c.fill();
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.5)';
      c.beginPath();
      c.arc(0, 0.34, 0.14, 0, TAU);
      c.fill();
      c.restore();
    },
    x2(c) {
      c.font = '700 1.25px Fredoka, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('×2', 0, 0.06);
    },
    dice(c) {
      c.beginPath();
      c.roundRect(-0.75, -0.75, 1.5, 1.5, 0.25);
      c.fill();
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.55)';
      for (const [x, y] of [[-0.35, -0.35], [0.35, 0.35], [0, 0], [0.35, -0.35], [-0.35, 0.35]]) {
        c.beginPath();
        c.arc(x, y, 0.12, 0, TAU);
        c.fill();
      }
      c.restore();
    },
  };
  Art.glyph = function (ctx, name, x, y, size, color) {
    const fn = G[name] || G.star;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    fn(ctx);
    ctx.restore();
  };
  /* A round badge with a glyph, as a canvas for DOM use. */
  Art.badge = function (name, color, px) {
    const cv = U.makeCanvas(px, px);
    const c = cv.getContext('2d');
    const r = px / 2;
    const g = c.createRadialGradient(r * 0.7, r * 0.6, r * 0.1, r, r, r);
    g.addColorStop(0, U.shade(color, 0.35));
    g.addColorStop(1, U.shade(color, -0.25));
    c.fillStyle = g;
    c.beginPath();
    c.arc(r, r, r * 0.94, 0, TAU);
    c.fill();
    c.lineWidth = px * 0.05;
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.stroke();
    Art.glyph(c, name, r, r, r * 0.55, '#ffffff');
    return cv;
  };

  Art.drawBubble = function (ctx, x, y, r, glyph, color, t) {
    ctx.save();
    ctx.translate(x, y);
    const wob = 1 + Math.sin(t * 5) * 0.04;
    ctx.scale(wob, 2 - wob);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.55, U.rgba(color, 0.42));
    g.addColorStop(1, U.rgba(color, 0.7));
    ctx.fillStyle = g;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.stroke();
    if (glyph) Art.glyph(ctx, glyph, 0, 0, r * 0.55, '#ffffff');
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, -r * 0.48, r * 0.2, r * 0.11, -0.7, 0, TAU);
    ctx.fill();
    ctx.restore();
  };
})();
