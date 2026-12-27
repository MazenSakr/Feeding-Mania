/* Feeding Mania 5 — fully synthesised audio: sound effects and a generative soundtrack (WebAudio, no samples) */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U;
  const Au = (GS.Audio = {});

  let ctx = null, master = null, sfxBus = null, musBus = null, musFilter = null, delay = null, noiseBuf = null;
  Au.ready = false;
  Au.vol = { music: 0.6, sfx: 0.8 };

  Au.init = function () {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
    } catch (e) {
      return;
    }
    master = ctx.createDynamicsCompressor();
    master.threshold.value = -14;
    master.ratio.value = 5;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.connect(master);
    musBus = ctx.createGain();
    musFilter = ctx.createBiquadFilter();
    musFilter.type = 'lowpass';
    musFilter.frequency.value = 18000;
    musBus.connect(musFilter);
    musFilter.connect(master);
    delay = ctx.createDelay(1);
    delay.delayTime.value = 0.34;
    const fb = ctx.createGain();
    fb.gain.value = 0.36;
    const dlp = ctx.createBiquadFilter();
    dlp.type = 'lowpass';
    dlp.frequency.value = 2200;
    delay.connect(dlp);
    dlp.connect(fb);
    fb.connect(delay);
    dlp.connect(musBus);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    Au.ready = true;
    Au.applyVol();
    if (ctx.state === 'suspended') ctx.resume();
    setInterval(tick, 40);
  };
  Au.applyVol = function () {
    if (!ctx) return;
    sfxBus.gain.value = Au.vol.sfx * 0.9;
    musBus.gain.value = Au.vol.music * 0.5;
  };
  Au.setMuffled = function (on) {
    if (!ctx) return;
    musFilter.frequency.setTargetAtTime(on ? 480 : 18000, ctx.currentTime, 0.15);
  };

  /* ---------- primitives ---------- */
  function env(g, t, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(o) {
    const t = o.t || ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t + (o.slide || o.d));
    env(g, t, o.a || 0.004, o.d, o.g || 0.2);
    osc.connect(g);
    let out = g;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      g.connect(f);
      out = f;
    }
    out.connect(o.dest || sfxBus);
    if (o.send) {
      const s = ctx.createGain();
      s.gain.value = o.send;
      out.connect(s);
      s.connect(delay);
    }
    if (o.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = o.vib;
      lg.gain.value = o.vibAmt || 20;
      l.connect(lg);
      lg.connect(osc.frequency);
      l.start(t);
      l.stop(t + o.d + 0.1);
    }
    osc.start(t);
    osc.stop(t + (o.a || 0.004) + o.d + 0.05);
  }
  function noise(o) {
    const t = o.t || ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.d);
    const g = ctx.createGain();
    env(g, t, o.a || 0.003, o.d, o.g || 0.2);
    src.connect(f);
    f.connect(g);
    g.connect(o.dest || sfxBus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + (o.a || 0.003) + o.d + 0.05);
  }
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /* ---------- sound effects ---------- */
  const PENTA = [0, 2, 4, 7, 9];
  const S = (Au.sfx = {});
  const guard = (fn) => function () {
    if (!ctx || ctx.state !== 'running') return;
    try {
      fn.apply(null, arguments);
    } catch (e) { /* audio must never break the game */ }
  };
  S.chomp = guard((rank, step) => {
    const t = ctx.currentTime;
    const st = Math.min(step, 24);
    const note = 64 + PENTA[st % 5] + 12 * Math.floor(st / 5) - (rank - 1) * 2;
    const f = mtof(Math.min(note, 100));
    noise({ t, f: 1400 - rank * 150, f2: 320, d: 0.07 + rank * 0.012, g: 0.3 + rank * 0.05, q: 0.8 });
    tone({ t, f: f * 1.9, f2: f, slide: 0.06, d: 0.13, g: 0.2, type: 'sine' });
    tone({ t: t + 0.012, f: f * 2, d: 0.09, g: 0.07, type: 'triangle' });
    if (rank >= 3) tone({ t, f: 150, f2: 55, d: 0.16, g: 0.3, type: 'sine' });
    if (rank >= 5) {
      noise({ t, f: 500, f2: 80, d: 0.5, g: 0.5, type: 'lowpass' });
      tone({ t, f: 90, f2: 35, d: 0.6, g: 0.5 });
    }
  });
  S.dash = guard(() => {
    noise({ f: 500, f2: 2600, d: 0.16, g: 0.16, q: 0.7, type: 'bandpass' });
    tone({ f: 220, f2: 520, d: 0.12, g: 0.05, type: 'sine' });
  });
  S.grow = guard(() => {
    const t = ctx.currentTime;
    [0, 4, 7, 12, 16].forEach((n, i) => tone({ t: t + i * 0.065, f: mtof(67 + n), d: 0.25, g: 0.16, type: 'triangle', send: 0.4 }));
    noise({ t: t + 0.1, f: 3000, f2: 7000, d: 0.5, g: 0.06, type: 'highpass' });
  });
  S.death = guard(() => {
    const t = ctx.currentTime;
    noise({ t, f: 1200, f2: 200, d: 0.2, g: 0.5, q: 0.6 });
    tone({ t, f: 420, f2: 60, d: 0.55, g: 0.26, type: 'sawtooth', lp: 1400 });
    tone({ t: t + 0.05, f: 300, f2: 45, d: 0.5, g: 0.2, type: 'square', lp: 900 });
  });
  S.stun = guard(() => {
    tone({ f: 700, f2: 180, d: 0.3, g: 0.14, type: 'square', vib: 34, vibAmt: 120, lp: 2400 });
  });
  S.alert = guard(() => {
    const t = ctx.currentTime;
    tone({ t, f: 196, f2: 150, d: 0.09, g: 0.2, type: 'triangle' });
    tone({ t: t + 0.1, f: 233, f2: 180, d: 0.12, g: 0.2, type: 'triangle' });
  });
  S.pearl = guard((dark) => {
    const t = ctx.currentTime;
    const b = dark ? 76 : 88;
    tone({ t, f: mtof(b), d: 0.35, g: 0.14, send: 0.5 });
    tone({ t: t + 0.07, f: mtof(b + 7), d: 0.45, g: 0.12, send: 0.5 });
    if (dark) tone({ t: t + 0.14, f: mtof(b + 12), d: 0.6, g: 0.12, send: 0.6 });
  });
  S.pop = guard(() => {
    tone({ f: 500, f2: 1400, d: 0.06, g: 0.14 });
    noise({ f: 2500, d: 0.03, g: 0.1, type: 'highpass' });
  });
  S.power = guard(() => {
    const t = ctx.currentTime;
    [0, 5, 9, 12].forEach((n, i) => tone({ t: t + i * 0.055, f: mtof(72 + n), d: 0.18, g: 0.11, type: 'square', lp: 3000, send: 0.3 }));
  });
  S.riptide = guard(() => {
    const t = ctx.currentTime;
    noise({ t, f: 200, f2: 5000, d: 0.9, g: 0.25, q: 1.2, a: 0.3 });
    [0, 7, 12, 16, 19].forEach((n, i) => tone({ t: t + 0.25 + i * 0.05, f: mtof(60 + n), d: 0.7, g: 0.1, type: 'sawtooth', lp: 2600, send: 0.5 }));
  });
  S.ripEnd = guard(() => {
    noise({ f: 4000, f2: 200, d: 0.6, g: 0.12, q: 1 });
  });
  S.zoneClear = guard(() => {
    const t = ctx.currentTime;
    const seq = [0, 4, 7, 12, 7, 12, 16, 19, 24];
    seq.forEach((n, i) => tone({ t: t + i * 0.09, f: mtof(60 + n), d: 0.3, g: 0.14, type: 'triangle', send: 0.5 }));
    [0, 4, 7, 12].forEach((n) => tone({ t: t + 0.85, f: mtof(60 + n), d: 1.4, g: 0.09, type: 'sawtooth', lp: 2200, send: 0.5, a: 0.03 }));
  });
  S.click = guard(() => tone({ f: 660, f2: 880, d: 0.05, g: 0.09 }));
  S.hover = guard(() => tone({ f: 990, d: 0.025, g: 0.03 }));
  S.deny = guard(() => tone({ f: 180, f2: 120, d: 0.14, g: 0.14, type: 'square', lp: 900 }));
  S.buy = guard(() => {
    const t = ctx.currentTime;
    [0, 7, 12, 19].forEach((n, i) => tone({ t: t + i * 0.06, f: mtof(76 + n), d: 0.3, g: 0.1, send: 0.5 }));
  });
  S.boom = guard(() => {
    const t = ctx.currentTime;
    noise({ t, f: 1500, f2: 60, d: 0.8, g: 0.8, type: 'lowpass' });
    tone({ t, f: 110, f2: 28, d: 0.7, g: 0.6 });
  });
  S.fuse = guard(() => {
    const t = ctx.currentTime;
    for (let i = 0; i < 5; i++) tone({ t: t + i * 0.1, f: 1400 + i * 200, d: 0.04, g: 0.1, type: 'square' });
  });
  S.reel = guard(() => {
    const t = ctx.currentTime;
    for (let i = 0; i < 6; i++) noise({ t: t + i * 0.045, f: 3000, d: 0.015, g: 0.12, type: 'highpass' });
  });
  S.snap = guard(() => {
    tone({ f: 1800, f2: 300, d: 0.12, g: 0.2, type: 'triangle' });
    noise({ f: 5000, d: 0.05, g: 0.2, type: 'highpass' });
  });
  S.crack = guard(() => {
    const t = ctx.currentTime;
    noise({ t, f: 4000, d: 0.04, g: 0.25, type: 'highpass' });
    noise({ t: t + 0.07, f: 2500, d: 0.06, g: 0.2, type: 'highpass' });
  });
  S.vent = guard(() => noise({ f: 300, f2: 1800, d: 1.2, g: 0.22, q: 0.6, a: 0.2 }));
  S.ink = guard(() => noise({ f: 900, f2: 150, d: 0.5, g: 0.25, q: 0.5 }));
  S.shield = guard(() => {
    tone({ f: 880, f2: 220, d: 0.3, g: 0.16, type: 'triangle' });
    noise({ f: 3000, f2: 800, d: 0.2, g: 0.14 });
  });
  S.apex = guard(() => {
    const t = ctx.currentTime;
    tone({ t, f: 75, f2: 48, d: 1.3, g: 0.4, type: 'sawtooth', lp: 500, vib: 9, vibAmt: 6 });
    noise({ t, f: 260, f2: 90, d: 1.2, g: 0.3, type: 'lowpass' });
    [0, 3, 7].forEach((n, i) => tone({ t: t + 0.5 + i * 0.12, f: mtof(55 + n), d: 0.7, g: 0.12, type: 'sawtooth', lp: 1800, send: 0.4 }));
  });
  S.life = guard(() => {
    const t = ctx.currentTime;
    [0, 4, 7, 12, 16, 19].forEach((n, i) => tone({ t: t + i * 0.07, f: mtof(72 + n), d: 0.22, g: 0.12, type: 'triangle', send: 0.4 }));
  });
  S.gameover = guard(() => {
    const t = ctx.currentTime;
    [12, 8, 7, 3, 0].forEach((n, i) => tone({ t: t + i * 0.22, f: mtof(55 + n), d: 0.6, g: 0.14, type: 'triangle', send: 0.5 }));
  });
  S.word = guard((lvl) => {
    const t = ctx.currentTime;
    [0, 7, 12].forEach((n, i) => tone({ t: t + i * 0.04, f: mtof(70 + lvl * 2 + n), d: 0.2, g: 0.1, type: 'square', lp: 3200, send: 0.3 }));
  });
  S.splash = guard(() => noise({ f: 1800, f2: 500, d: 0.3, g: 0.2, q: 0.5 }));
  S.tick = guard(() => tone({ f: 1200, d: 0.03, g: 0.08, type: 'square' }));
  S.count = guard((i) => tone({ f: 500 + i * 30, d: 0.03, g: 0.05, type: 'triangle' }));

  /* ---------- generative music ---------- */
  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
  };
  const M = (Au.music = { on: false, intensity: 0.3, tgt: 0.3, rip: false, danger: 0 });
  let song = null, pending = null, step = 0, nextT = 0;

  function degToMidi(sg, deg) {
    const sc = SCALES[sg.scale];
    const o = Math.floor(deg / 7);
    return sg.root + sc[((deg % 7) + 7) % 7] + 12 * o;
  }
  function buildSong(def, seed) {
    const r = U.makeRng(seed);
    const sg = { root: def.root, scale: def.scale, bpm: def.bpm, prog: def.prog, lead: def.lead };
    // two melodic phrases (A and B), 16 steps each, as chord-relative scale degrees or null
    sg.phr = [];
    for (let k = 0; k < 2; k++) {
      const ph = [];
      let cur = r.pick([0, 2, 4]);
      for (let i = 0; i < 16; i++) {
        const strong = i % 4 === 0, mid = i % 2 === 0;
        const p = strong ? 0.85 : mid ? 0.5 : 0.22;
        if (r() < p) {
          cur += r.pick([-2, -1, -1, 1, 1, 2, 0]);
          cur = U.clamp(cur, -2, 9);
          if (strong) cur = [0, 2, 4, 7, 9][Math.round(U.clamp(cur, 0, 8) / 2)] || 0;
          ph.push(cur);
        } else ph.push(null);
      }
      sg.phr.push(ph);
    }
    sg.bassPat = r.pick([[0, 6, 8, 14], [0, 3, 8, 11], [0, 8, 10, 14], [0, 4, 8, 12]]);
    sg.shk = [];
    for (let i = 0; i < 16; i++) sg.shk.push(i % 4 === 2 ? 1 : i % 2 === 0 ? 0.55 : r() < 0.6 ? 0.3 : 0);
    return sg;
  }
  M.start = function (def, seed) {
    pending = buildSong(def, seed || 1);
    M.on = true;
    if (ctx && !song) {
      song = pending;
      pending = null;
      step = 0;
      nextT = ctx.currentTime + 0.1;
    }
  };
  M.stop = function () {
    M.on = false;
    song = null;
  };

  function leadNote(sg, t, midi, vel) {
    const f = mtof(midi);
    if (sg.lead === 'bell') {
      tone({ t, f, d: 0.7, g: 0.07 * vel, dest: musBus, send: 0.5 });
      tone({ t, f: f * 3.01, d: 0.25, g: 0.018 * vel, dest: musBus });
    } else if (sg.lead === 'marimba') {
      tone({ t, f, d: 0.22, g: 0.1 * vel, dest: musBus, send: 0.35 });
      tone({ t, f: f * 4, d: 0.04, g: 0.03 * vel, dest: musBus });
    } else {
      tone({ t, f, d: 0.3, g: 0.075 * vel, type: 'triangle', dest: musBus, send: 0.45 });
    }
  }
  function schedule(sg, s, t) {
    const spb = 60 / sg.bpm / 4;
    const bar = Math.floor(s / 16), st = s % 16;
    const chordDeg = sg.prog[bar % sg.prog.length];
    const I = M.intensity, rip = M.rip;
    // pad
    if (st === 0) {
      const dur = spb * 16;
      for (const d of [0, 2, 4]) {
        const o = { t, f: mtof(degToMidi(sg, chordDeg + d) - 12), d: dur * 1.05, a: 0.5, g: 0.028, type: 'sawtooth', lp: 500 + I * 900, dest: musBus, send: 0.3 };
        tone(o);
      }
      tone({ t, f: mtof(degToMidi(sg, chordDeg + 4)), d: dur, a: 0.8, g: 0.012, type: 'sine', dest: musBus, send: 0.4 });
    }
    // bass
    if (sg.bassPat.indexOf(st) >= 0 || (rip && st % 2 === 0)) {
      const fifth = st === sg.bassPat[2];
      const m = degToMidi(sg, chordDeg + (fifth ? 4 : 0)) - 24;
      tone({ t, f: mtof(m), d: spb * 2.4, g: 0.16, type: 'triangle', lp: 700, dest: musBus });
    }
    // lead melody: phrase A A B A across 4 bars
    const ph = sg.phr[bar % 4 === 2 ? 1 : 0];
    const n = ph[st];
    const leadOn = I > 0.12 || st % 4 === 0;
    if (n != null && leadOn) {
      const m = degToMidi(sg, chordDeg + n) + 12;
      leadNote(sg, t, m, st % 4 === 0 ? 1 : 0.7);
      if (rip) leadNote(sg, t + spb * 0.5, m + 12, 0.45);
    }
    // percussion
    if (I > 0.25) {
      const v = sg.shk[st] * U.clamp((I - 0.2) * 1.4, 0, 1);
      if (v > 0) noise({ t, f: 7000, d: 0.03 + v * 0.02, g: 0.045 * v, type: 'highpass', dest: musBus });
    }
    if (I > 0.45 || rip) {
      if (st % 8 === 0 || (rip && st % 4 === 0)) tone({ t, f: 130, f2: 42, d: 0.16, g: 0.3, dest: musBus });
      if (st % 8 === 4) {
        noise({ t, f: 1800, d: 0.07, g: 0.07, q: 1.5, dest: musBus });
      }
    }
    if (rip && st % 4 === 2) noise({ t, f: 9000, d: 0.09, g: 0.05, type: 'highpass', dest: musBus });
    // tension pulse while hunted
    if (M.danger > 0.3 && st % 4 === 0) {
      tone({ t, f: mtof(sg.root - 23), d: spb * 3, g: 0.09 * M.danger, type: 'sawtooth', lp: 300, dest: musBus });
    }
  }
  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    M.intensity += (M.tgt - M.intensity) * 0.04;
    if (!M.on) return;
    if (!song) {
      if (!pending) return;
      song = pending;
      pending = null;
      step = 0;
      nextT = ctx.currentTime + 0.05;
    }
    if (nextT < ctx.currentTime - 0.3) nextT = ctx.currentTime + 0.05; // tab was asleep
    let guardN = 0;
    while (nextT < ctx.currentTime + 0.16 && guardN++ < 16) {
      if (pending && step % 16 === 0) {
        song = pending;
        pending = null;
        step = 0;
      }
      try {
        schedule(song, step, nextT);
      } catch (e) { /* ignore */ }
      nextT += 60 / song.bpm / 4;
      step++;
    }
  }
})();
