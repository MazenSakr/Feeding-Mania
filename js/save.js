/* Feeding Mania 5 — persistent progress (localStorage) */
(function () {
  'use strict';
  const GS = window.GS;
  const KEY = 'gulpstream.save.v1';
  const Save = (GS.Save = {});

  function fresh() {
    return {
      v: 1,
      pearls: 0,
      hero: 'pip',
      unlocked: ['pip'],
      upgrades: {},
      feats: {},
      stats: { eaten: 0, apex: 0, pearlsTotal: 0, runs: 0, zones: 0, deaths: 0, time: 0, bestChain: 0, bestZone: 0, bestScore: 0 },
      codex: {},
      seen: {},
      scores: { dive: [], rush: [], daily: {} },
      heroBest: {},
      opts: { music: 0.6, sfx: 0.8, shake: true, glow: true, hints: true },
      tutorial: {},
    };
  }
  function merge(base, inc) {
    for (const k in inc) {
      if (inc[k] && typeof inc[k] === 'object' && !Array.isArray(inc[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], inc[k]);
      else base[k] = inc[k];
    }
    return base;
  }
  Save.load = function () {
    let d = fresh();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) d = merge(d, JSON.parse(raw));
    } catch (e) { /* storage unavailable: play without persistence */ }
    if (d.unlocked.indexOf('pip') < 0) d.unlocked.push('pip');
    Save.data = d;
    return d;
  };
  let pend = null;
  Save.flush = function () {
    pend = null;
    try {
      localStorage.setItem(KEY, JSON.stringify(Save.data));
    } catch (e) { /* ignore */ }
  };
  Save.save = function () {
    if (pend) return;
    pend = setTimeout(Save.flush, 400);
  };
  Save.reset = function () {
    Save.data = fresh();
    Save.flush();
  };
  Save.addPearls = function (n) {
    Save.data.pearls += n;
    if (n > 0) Save.data.stats.pearlsTotal += n;
    Save.save();
  };
  Save.upLevel = (id) => Save.data.upgrades[id] || 0;
  Save.addScore = function (mode, entry) {
    const s = Save.data.scores;
    if (mode === 'daily') {
      const k = entry.date;
      if (!s.daily[k] || s.daily[k].score < entry.score) s.daily[k] = entry;
      const keys = Object.keys(s.daily).sort();
      while (keys.length > 30) delete s.daily[keys.shift()];
      Save.save();
      return 0;
    }
    const list = s[mode] || (s[mode] = []);
    list.push(entry);
    list.sort((a, b) => b.score - a.score);
    const rank = list.indexOf(entry);
    if (list.length > 10) list.length = 10;
    Save.save();
    return rank < 10 ? rank : -1;
  };
  window.addEventListener('pagehide', () => {
    if (Save.data) Save.flush();
  });
})();
