/* Feeding Mania 5 — menus and overlays (DOM) */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U, D = GS.Data, Art = GS.Art, Save = GS.Save, Au = GS.Audio;
  const UI = (GS.UI = {});
  let root, screen, toasts, fadeEl, cardEl;
  const G = () => GS.Game;

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function btn(label, cls, fn) {
    const b = el('button', 'btn ' + (cls || ''), label);
    b.type = 'button';
    b.addEventListener('click', (e) => {
      Au.init();
      if (b.classList.contains('disabled')) {
        Au.sfx.deny();
        return;
      }
      Au.sfx.click();
      fn(e);
    });
    b.addEventListener('mouseenter', () => Au.sfx.hover());
    return b;
  }
  function add(parent) {
    for (let i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]);
    return parent;
  }
  function portrait(art, key, w, h, sil) {
    const cv = Art.portrait(art, key, w * 2, h * 2, sil);
    cv.style.width = 'calc(var(--u) * ' + w / 10 + ')';
    cv.style.height = 'calc(var(--u) * ' + h / 10 + ')';
    cv.className = 'portrait';
    return cv;
  }
  function badge(glyph, color, size) {
    const cv = Art.badge(glyph, color, 96);
    cv.style.width = cv.style.height = 'calc(var(--u) * ' + (size || 4.4) + ')';
    cv.className = 'badge';
    return cv;
  }
  function pearlChip(n) {
    return '<span class="pearl"></span>' + U.fmt(n);
  }
  function show(node, cls) {
    screen.innerHTML = '';
    screen.className = 'screen ' + (cls || '');
    screen.appendChild(node);
    screen.scrollTop = 0;
    root.classList.add('open');
  }
  UI.hideAll = function () {
    screen.innerHTML = '';
    root.classList.remove('open');
  };
  function header(title, back) {
    const h = el('div', 'head');
    add(h, btn('‹ Back', 'ghost small', back || UI.showMenu), el('h2', '', title), el('div', 'pearls', pearlChip(Save.data.pearls)));
    return h;
  }

  Object.assign(UI, { el, btn, add, show, portrait, badge, header, pearlChip });

  /* ---------- fade + zone card ---------- */
  UI.fade = function (on, cb) {
    fadeEl.classList.toggle('on', on);
    if (cb) setTimeout(cb, on ? 420 : 0);
  };
  UI.zoneCard = function (Z, cb) {
    const run = Z.run;
    cardEl.innerHTML = '';
    const c = el('div', 'zonecard');
    add(c, el('div', 'zc-num', run.mode === 'rush' ? 'RUSH' : (run.mode === 'daily' ? 'DAILY DIVE · ' : '') + 'ZONE ' + Z.num + (Z.loop ? ' <span>depth ' + (Z.loop + 1) + '</span>' : '')));
    add(c, el('div', 'zc-name', Z.biome.name), el('div', 'zc-tag', Z.biome.tag));
    const chain = el('div', 'zc-chain');
    Z.biome.chain.forEach((id, i) => {
      const sp = D.SPECIES[id];
      const d = el('div', 'zc-fish' + (i === 4 ? ' apex' : ''));
      add(d, portrait(sp.art, id, 70, 48));
      chain.appendChild(d);
      if (i < 4) chain.appendChild(el('span', 'zc-arrow', '›'));
    });
    add(c, chain);
    cardEl.appendChild(c);
    cardEl.classList.add('on');
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      cardEl.classList.remove('on');
      cardEl.removeEventListener('pointerdown', end);
      cb && cb();
    };
    cardEl.addEventListener('pointerdown', end);
    setTimeout(end, run.bot ? 100 : run.mode === 'rush' ? 1100 : 2100);
  };

  /* ---------- toasts ---------- */
  UI.toast = function (title, sub, glyph) {
    const t = el('div', 'toast');
    add(t, badge(glyph || 'star', '#ffb300', 3.4), el('div', '', '<b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '')));
    while (toasts.children.length >= 3) toasts.firstChild.remove();
    toasts.appendChild(t);
    setTimeout(() => t.classList.add('out'), 3600);
    setTimeout(() => t.remove(), 4200);
  };

  /* ---------- main menu ---------- */
  UI.showMenu = function () {
    const sv = Save.data;
    const hero = D.heroById(sv.hero);
    const w = el('div', 'menu');
    const logo = el('div', 'logo', '<div class="logo-t" data-t="FEEDING MANIA 5"><span>FEEDING MANIA <b>5</b></span></div><div class="logo-s">eat · grow · descend</div>');
    const heroBox = el('div', 'herobox panel');
    add(heroBox, portrait(hero.art, 'h' + hero.id, 150, 96));
    const hb = sv.heroBest[hero.id];
    add(heroBox, el('div', 'hero-info', '<b>' + hero.name + '</b><i>' + hero.kind + '</i><span>' + hero.ability.name + ': ' + hero.ability.desc + '</span>' + (hb && hb.score ? '<em>Best: ' + U.fmt(hb.score) + ' · zone ' + hb.zone + '</em>' : '')));
    add(heroBox, btn('Change fish', 'small', UI.showHatchery));
    const modes = el('div', 'modes');
    const today = sv.scores.daily[U.todayKey()];
    add(modes,
      btn('<b>DIVE</b><span>Follow the current down through endless zones. Mutate as you go.</span>', 'primary big', () => UI.showChart()),
      btn('<b>LABYRINTH</b><span>A roguelike cave of seals, relics and bosses. Solo or with up to three friends online.</span>', 'laby big', () => GS.Dungeon.hub()),
      btn('<b>Daily Dive</b><span>' + (today ? 'Today\'s best: ' + U.fmt(today.score) : 'Same sea for everyone, new every day.') + '</span>', 'big', () => G().newRun('daily')),
      btn('<b>Rush</b><span>150 seconds. Eat everything.</span>', 'big', () => G().newRun('rush')));
    const row = el('div', 'row');
    add(row, btn('Hatchery', 'small', UI.showHatchery), btn('Codex', 'small', UI.showCodex), btn('Feats', 'small', UI.showFeats), btn('Scores', 'small', UI.showScores), btn('How to play', 'small', UI.showHelp), btn('Settings', 'small', () => UI.showSettings()));
    const tip = el('div', 'tip', D.TIPS[Math.floor(Math.random() * D.TIPS.length)]);
    add(w, el('div', 'pearls corner', pearlChip(sv.pearls)), logo, heroBox, modes, row, tip);
    show(w, 'menu-screen');
  };

  /* ---------- the dive chart: pick where the journey starts ---------- */
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const roman = (n) => ROMAN[n] || String(n + 1);
  let chartKeys = null;
  UI.showChart = function (loopArg) {
    const sv = Save.data, Ch = GS.Chart;
    const max = G().unlockedZone();
    const nB = D.BIOMES.length;
    const maxLoop = Math.floor((max - 1) / nB);
    let sel = U.clamp(sv.lastStart || 1, 1, max);
    let loop = loopArg != null ? U.clamp(loopArg, 0, maxLoop) : Math.floor((sel - 1) / nB);
    if (Math.floor((sel - 1) / nB) !== loop) sel = loop * nB + 1;
    const reached = U.clamp(max - loop * nB, 0, nB);
    const gateOpen = loop < maxLoop;

    const w = el('div', 'page chartpage');
    const head = el('div', 'head');
    add(head, btn('‹ Back', 'ghost small', UI.showMenu), el('h2', '', 'Dive Chart'));
    if (maxLoop > 0) {
      const pg = el('div', 'pager');
      add(pg, el('span', '', 'Descent'));
      for (let l = 0; l <= maxLoop; l++) add(pg, btn(roman(l), 'small ' + (l === loop ? 'on' : 'ghost'), () => UI.showChart(l)));
      add(head, pg);
    }
    add(head, el('div', 'pearls', pearlChip(sv.pearls)));
    add(w, head);

    const box = el('div', 'chartbox');
    const wrap = el('div', 'chartwrap');
    const chart = el('div', 'chart');
    const cv = el('canvas', 'chart-cv');
    chart.appendChild(cv);
    const pos = (e, p) => {
      e.style.left = (p.x / Ch.W) * 100 + '%';
      e.style.top = (p.y / Ch.H) * 100 + '%';
    };
    const hero = el('div', 'chero');
    const hd = D.heroById(sv.hero);
    hero.appendChild(portrait(hd.art, 'h' + hd.id, 46, 30));
    const detail = el('div', 'cdetail');
    const nodes = [];

    const showDetail = (z) => {
      const i = (z - 1) % nB, b = D.BIOMES[i], ok = z <= max;
      detail.innerHTML = '';
      add(detail, el('div', 'kicker', 'ZONE ' + z + ' · ' + b.layer.toUpperCase()), el('h3', '', b.name), el('p', '', b.story));
      const ch = el('div', 'dchain');
      b.chain.forEach((id, j) => {
        const sp = D.SPECIES[id];
        const d = el('div', 'dfish' + (j === 4 ? ' apex' : ''));
        d.title = ok || sv.codex[id] ? sp.name : '???';
        d.appendChild(portrait(sp.art, id, 44, 28, !ok && !sv.codex[id]));
        ch.appendChild(d);
        if (j < 4) ch.appendChild(el('i', '', '›'));
      });
      add(detail, ch);
      const hz = Object.keys(D.HAZ_NAMES).filter((k) => b.haz[k]).map((k) => D.HAZ_NAMES[k]);
      if (b.dark > 0.3) hz.push('the dark');
      add(detail, el('div', 'dhaz', '<b>Watch for</b> ' + hz.join(', ') + (loop ? ' <em>· descent ' + roman(loop) + ': everything is faster</em>' : '')));
      if (ok) {
        const skip = z - 1;
        add(detail, btn('<b>' + (z === 1 ? 'Dive in' : 'Dive from here') + '</b>' + (skip ? '<span>Head start: ' + skip + (skip === 1 ? ' random mutation' : ' random mutations') + '</span>' : '<span>From the very top</span>'), 'primary big', () => {
          sv.lastStart = z;
          Save.save();
          G().newRun('dive', false, z);
        }));
      } else add(detail, el('div', 'dlocked', 'Uncharted. Reach this zone in a dive and you can start from it.'));
    };
    const select = (z, quiet) => {
      sel = z;
      nodes.forEach((n) => n.e.classList.toggle('sel', n.z === z));
      const nd = nodes.find((n) => n.z === z);
      if (nd && z <= max) pos(hero, nd.p);
      showDetail(z);
      if (!quiet) Au.sfx.click();
    };

    Ch.NODES.forEach((p, i) => {
      const z = loop * nB + i + 1, b = D.BIOMES[i], ok = z <= max;
      const apex = D.SPECIES[b.chain[4]];
      const e = el('button', 'cnode' + (ok ? '' : ' locked') + (p.top ? ' top' : '') + (z === max ? ' deep' : ''));
      e.type = 'button';
      e.style.setProperty('--a', b.pal.top);
      e.style.setProperty('--b', b.pal.bot);
      pos(e, p);
      add(e, portrait(apex.art, apex.id, 40, 26, !ok), el('i', '', String(z)), el('span', '', b.name));
      if (!ok) e.appendChild(badge('lock', '#52657a', 1.9));
      if (z === max) e.appendChild(el('em', '', 'Deepest'));
      e.addEventListener('mouseenter', () => Au.sfx.hover());
      e.addEventListener('click', () => select(z));
      e.addEventListener('dblclick', () => {
        const go = detail.querySelector('.btn.primary');
        if (go) go.click();
      });
      nodes.push({ e, z, p });
      chart.appendChild(e);
    });
    const gate = el('button', 'cgate' + (gateOpen ? '' : ' locked'));
    gate.type = 'button';
    pos(gate, Ch.GATE);
    add(gate, badge('spiral', gateOpen ? '#1fa3c8' : '#3a4a5c', 2.6), el('span', '', gateOpen ? 'The Undertow › descent ' + roman(loop + 1) : 'The Undertow'));
    gate.addEventListener('click', () => {
      Au.sfx.click();
      if (gateOpen) {
        sv.lastStart = (loop + 1) * nB + 1;
        UI.showChart(loop + 1);
        return;
      }
      nodes.forEach((n) => n.e.classList.remove('sel'));
      detail.innerHTML = '';
      add(detail, el('div', 'kicker', 'BELOW THE ABYSS'), el('h3', '', 'The Undertow'), el('p', '', D.UNDERTOW), el('div', 'dlocked', 'Clear the Abyss to ride it into descent ' + roman(loop + 1) + '.'));
    });
    chart.appendChild(gate);
    chart.appendChild(hero);
    wrap.appendChild(chart);
    add(box, wrap, detail);
    add(w, box);
    show(w);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = U.clamp(Math.round(chart.clientWidth * dpr), 800, 3200);
    cv.height = Math.round(cv.width / 2);
    Ch.paint(cv, { reached, gate: gateOpen, loop });
    select(sel, true);
    const sn = nodes.find((n) => n.z === sel);
    if (sn && wrap.scrollWidth > wrap.clientWidth) wrap.scrollLeft = (sn.p.x / Ch.W) * wrap.scrollWidth - wrap.clientWidth / 2;

    // arrow keys walk along the current
    if (chartKeys) window.removeEventListener('keydown', chartKeys);
    chartKeys = (e) => {
      if (!document.body.contains(w)) {
        window.removeEventListener('keydown', chartKeys);
        chartKeys = null;
        return;
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        const go = detail.querySelector('.btn.primary');
        if (go) {
          e.preventDefault();
          go.click();
        }
        return;
      }
      const d = e.code === 'ArrowRight' || e.code === 'ArrowDown' ? 1 : e.code === 'ArrowLeft' || e.code === 'ArrowUp' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const nz = sel + d;
      if (nz < 1 || nz > max) return;
      if (Math.floor((nz - 1) / nB) !== loop) {
        sv.lastStart = nz;
        UI.showChart(Math.floor((nz - 1) / nB));
      } else select(nz);
    };
    window.addEventListener('keydown', chartKeys);
  };

  /* ---------- hatchery: fish + permanent upgrades ---------- */
  UI.showHatchery = function () {
    const sv = Save.data;
    const w = el('div', 'page');
    add(w, header('Hatchery'));
    const grid = el('div', 'grid fishgrid');
    for (const h of D.HEROES) {
      const owned = sv.unlocked.indexOf(h.id) >= 0;
      const c = el('div', 'card fish' + (sv.hero === h.id ? ' sel' : '') + (owned ? '' : ' locked'));
      add(c, portrait(h.art, 'h' + h.id, 150, 92, false));
      add(c, el('div', 'c-name', h.name + ' <i>' + h.kind + '</i>'), el('div', 'c-desc', h.blurb));
      const ab = el('div', 'c-ab');
      add(ab, badge(h.ability.glyph, '#2aa7d8', 3), el('div', '', '<b>' + h.ability.name + '</b>' + h.ability.desc));
      add(c, ab);
      const st = h.stats;
      add(c, el('div', 'c-stats', 'Speed ' + bar(st.speed, 0.85, 1.1) + ' Bite ' + bar(st.bite, 0.9, 1.3) + ' Dashes ' + st.dash));
      if (owned) {
        add(c, sv.hero === h.id ? el('div', 'c-tag', 'Swimming') : btn('Choose', 'small primary', () => {
          sv.hero = h.id;
          Save.save();
          UI.showHatchery();
        }));
      } else {
        const can = sv.pearls >= h.cost;
        add(c, btn('Hatch · ' + pearlChip(h.cost), 'small' + (can ? ' primary' : ' disabled'), () => {
          sv.pearls -= h.cost;
          sv.unlocked.push(h.id);
          sv.hero = h.id;
          Save.save();
          Au.sfx.buy();
          G().statFeats();
          UI.showHatchery();
        }));
      }
      grid.appendChild(c);
    }
    add(w, grid, el('h3', '', 'Tide Pool upgrades'));
    const ug = el('div', 'grid upgrid');
    for (const u of D.UPGRADES) {
      const lvl = Save.upLevel(u.id), max = u.costs.length;
      const c = el('div', 'card up');
      add(c, badge(u.glyph, u.color, 4.4), el('div', 'c-name', u.name + ' <i>' + lvl + ' / ' + max + '</i>'), el('div', 'c-desc', u.desc));
      if (lvl >= max) add(c, el('div', 'c-tag', 'Maxed'));
      else {
        const cost = u.costs[lvl], can = sv.pearls >= cost;
        add(c, btn(pearlChip(cost), 'small' + (can ? ' primary' : ' disabled'), () => {
          sv.pearls -= cost;
          sv.upgrades[u.id] = lvl + 1;
          Save.save();
          Au.sfx.buy();
          UI.showHatchery();
        }));
      }
      ug.appendChild(c);
    }
    add(w, ug);
    show(w);
  };
  function bar(v, lo, hi) {
    const n = Math.round(U.clamp((v - lo) / (hi - lo), 0, 1) * 4) + 1;
    return '<span class="pips">' + '●'.repeat(n) + '<s>' + '●'.repeat(5 - n) + '</s></span>';
  }

  /* ---------- codex ---------- */
  UI.showCodex = function () {
    const sv = Save.data;
    const w = el('div', 'page');
    add(w, header('Codex'));
    let total = 0, got = 0;
    const detail = el('div', 'codex-detail panel', 'Pick a creature. Anything you have not eaten yet stays a silhouette.');
    const body = el('div', 'codex');
    D.BIOMES.forEach((b, bi) => {
      const sec = el('div', 'codex-sec');
      sec.style.setProperty('--c', b.pal.mid);
      add(sec, el('h3', '', '<span>' + (bi + 1) + '</span> ' + (sv.stats.bestZone > bi || bi === 0 ? b.name : '???')));
      const row = el('div', 'codex-row');
      const ids = b.chain.slice();
      if (b.haz.squid && bi === 3) ids.push('inksquid');
      if (b.haz.puffer) ids.push('spikepuff');
      ids.forEach((id) => {
        const sp = D.SPECIES[id];
        const n = sv.codex[id] || 0;
        total++;
        if (n) got++;
        const c = el('button', 'codex-item' + (n ? '' : ' unk') + (sp.apex ? ' apex' : ''));
        c.type = 'button';
        add(c, portrait(sp.art, id, 96, 60, !n), el('span', '', n ? sp.name : sv.seen[id] ? sp.name : '???'), el('em', '', n ? '×' + U.fmt(n) : ''));
        c.addEventListener('click', () => {
          Au.sfx.click();
          detail.innerHTML = n
            ? '<b>' + sp.name + '</b> <i>' + b.name + (sp.apex ? ' · apex' : sp.hazard ? ' · hazard' : ' · rank ' + sp.rank) + '</i><p>' + sp.lore + '</p><em>Eaten: ' + U.fmt(n) + '</em>'
            : '<b>' + (sv.seen[id] ? sp.name : 'Unknown') + '</b><p>Eat one to learn more.</p>';
        });
        row.appendChild(c);
      });
      add(sec, row);
      body.appendChild(sec);
    });
    add(w, el('div', 'sub', got + ' of ' + total + ' creatures eaten'), detail, body);
    show(w);
  };

  /* ---------- feats ---------- */
  UI.showFeats = function () {
    const sv = Save.data;
    const w = el('div', 'page');
    add(w, header('Feats'));
    const done = D.FEATS.filter((f) => sv.feats[f.id]).length;
    add(w, el('div', 'sub', done + ' of ' + D.FEATS.length + ' complete'));
    const grid = el('div', 'grid featgrid');
    for (const f of D.FEATS) {
      const ok = !!sv.feats[f.id];
      const c = el('div', 'card feat' + (ok ? ' done' : ''));
      let prog = '';
      if (f.stat && !ok) prog = '<em>' + U.fmt(Math.min(sv.stats[f.stat], f.n)) + ' / ' + U.fmt(f.n) + '</em>';
      add(c, badge(ok ? 'star' : 'coin', ok ? '#ffb300' : '#4a6a8a', 3.6), el('div', '', '<b>' + f.name + '</b><span>' + f.desc + '</span>' + prog), el('div', 'reward', pearlChip(f.pearls)));
      grid.appendChild(c);
    }
    add(w, grid);
    show(w);
  };

  /* ---------- scores ---------- */
  UI.showScores = function () {
    const sv = Save.data;
    const w = el('div', 'page');
    add(w, header('Scores'));
    const cols = el('div', 'cols');
    const table = (title, list, empty) => {
      const p = el('div', 'panel scores');
      add(p, el('h3', '', title));
      if (!list.length) add(p, el('div', 'sub', empty));
      list.forEach((s, i) => {
        add(p, el('div', 'score-row', '<i>' + (i + 1) + '</i><b>' + U.fmt(s.score) + '</b><span>' + D.heroById(s.hero).name + (s.n ? ' · floor ' : ' · zone ') + (s.start > 1 ? s.start + '–' : '') + s.zone + (s.n > 1 ? ' · ' + s.n + ' divers' : '') + (s.date ? ' · ' + s.date : '') + '</span>'));
      });
      return p;
    };
    const daily = Object.keys(sv.scores.daily).sort().reverse().slice(0, 10).map((k) => sv.scores.daily[k]);
    add(cols, table('Dive', sv.scores.dive, 'No dives yet.'), table('Labyrinth', (sv.scores.laby || []).map((e) => Object.assign({}, e, { zone: e.zone })), 'No labyrinth dives yet.'), table('Rush', sv.scores.rush, 'No rushes yet.'), table('Daily Dive', daily, 'No daily dives yet.'));
    const st = sv.stats;
    const stats = el('div', 'panel statgrid');
    const s = (k, v) => add(stats, el('div', '', '<b>' + v + '</b><span>' + k + '</span>'));
    s('creatures eaten', U.fmt(st.eaten));
    s('apex predators eaten', U.fmt(st.apex));
    s('zones cleared', U.fmt(st.zones));
    s('deepest zone', st.bestZone);
    s('deepest labyrinth floor', st.labyBest || 0);
    s('longest chain', st.bestChain);
    s('pearls collected', U.fmt(st.pearlsTotal));
    s('dives', U.fmt(st.runs));
    s('time underwater', U.fmtTime(st.time));
    add(w, cols, el('h3', '', 'Lifetime'), stats);
    show(w);
  };

  /* ---------- help ---------- */
  UI.showHelp = function () {
    const w = el('div', 'page');
    add(w, header('How to play'));
    const p = el('div', 'panel help');
    const item = (g, c, t, d) => {
      const r = el('div', 'help-row');
      add(r, badge(g, c, 4), el('div', '', '<b>' + t + '</b><span>' + d + '</span>'));
      p.appendChild(r);
    };
    item('fish', '#17b3a6', 'Eat smaller fish', 'Swim into anything smaller than you. The strip at the top shows the zone\'s food chain: green rings are on the menu, red rings will eat you.');
    item('arrow', '#4fc3f7', 'Move and dash', 'Mouse: the fish follows the cursor, click to dash. Keyboard: WASD or arrows, Space to dash. Touch: drag to swim, tap the buttons. Gamepad: stick, A to dash.');
    item('star', '#ffca28', 'Special move', 'Every fish has one. Press E, Shift, right-click, or X on a gamepad when the badge in the corner is lit.');
    item('x2', '#ff7043', 'Chain', 'Bite again before the chain bar runs out and your multiplier climbs. A long chain is where the big scores come from.');
    item('wave', '#26c6da', 'Riptide', 'Each bite fills the wave meter. When it is full, prey is sucked into your mouth and every point is doubled for a few seconds.');
    item('crown', '#ffb300', 'The tide turns', 'Fill the whole food chain and you outgrow the apex predator. Hunt it down before the timer ends for a big bonus, then dive to the next zone.');
    item('spiral', '#8a5cf0', 'The Labyrinth', 'A roguelike cave for one to four divers. Each floor hides three tide pearls behind puzzles: eat rune fish in order, hold seals down with boulders or a lured brute, carry a pearl past hunters, pass a feeding trial, rob a guardian. Two pearls open the way down. Relics from chests stack until you are eaten. Host a dive to get a room code for friends.');
    item('dice', '#9575cd', 'Mutations', 'After each zone, choose one of three mutations. They stack for the whole dive, so every dive plays differently.');
    item('pearl', '#f48fb1', 'Pearls', 'Snatch them from wide-open clams. A clam that snaps shut swallows whatever is inside, so leave when it rattles. Spend pearls in the Hatchery on new fish and permanent upgrades.');
    item('arrow', '#66bb6a', 'Pick up where you left off', 'Once you have reached a zone in Dive, you can start there. Each zone you skip gives you one random mutation to make up for it.');
    add(w, p);
    show(w);
  };

  /* ---------- settings ---------- */
  function settingsBody(onChange) {
    const sv = Save.data, o = sv.opts;
    const p = el('div', 'panel settings');
    const slider = (label, key) => {
      const r = el('label', 'set-row', '<span>' + label + '</span>');
      const s = el('input');
      s.type = 'range';
      s.min = 0;
      s.max = 100;
      s.value = Math.round(o[key] * 100);
      s.addEventListener('input', () => {
        o[key] = s.value / 100;
        Au.vol[key] = o[key];
        Au.applyVol();
        Save.save();
        if (key === 'sfx') Au.sfx.pop();
      });
      r.appendChild(s);
      p.appendChild(r);
    };
    const toggle = (label, key) => {
      const r = el('label', 'set-row', '<span>' + label + '</span>');
      const c = el('input');
      c.type = 'checkbox';
      c.checked = o[key] !== false;
      c.addEventListener('change', () => {
        o[key] = c.checked;
        Save.save();
        Au.sfx.click();
        onChange && onChange();
      });
      r.appendChild(c);
      p.appendChild(r);
    };
    slider('Music', 'music');
    slider('Sound effects', 'sfx');
    toggle('Screen shake', 'shake');
    toggle('Red glow on bigger fish', 'glow');
    toggle('Hints', 'hints');
    if (document.documentElement.requestFullscreen) {
      const r = el('div', 'set-row', '<span>Fullscreen</span>');
      r.appendChild(btn('Toggle', 'small', () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen().catch(() => {});
      }));
      p.appendChild(r);
    }
    return p;
  }
  UI.showSettings = function () {
    const w = el('div', 'page narrow');
    add(w, header('Settings'), settingsBody());
    const danger = el('div', 'panel settings');
    const r = el('div', 'set-row', '<span>Erase all progress</span>');
    let armed = false;
    const b = btn('Erase', 'small danger', () => {
      if (!armed) {
        armed = true;
        b.innerHTML = 'Really erase?';
        return;
      }
      Save.reset();
      UI.showMenu();
    });
    r.appendChild(b);
    add(danger, r);
    add(w, danger, el('div', 'sub', 'Feeding Mania 5 saves to this browser only.'));
    show(w);
  };

  /* ---------- pause ---------- */
  function mutRow(run) {
    const row = el('div', 'mutrow');
    const ids = Object.keys(run.muts).filter((k) => k !== 'heart');
    if (!ids.length) return null;
    for (const id of ids) {
      const m = D.mutById(id);
      const d = el('div', 'mutchip');
      d.title = m.name + ': ' + m.desc;
      add(d, badge(m.glyph, m.color, 3.2), el('span', '', m.name + (run.muts[id] > 1 ? ' ×' + run.muts[id] : '')));
      row.appendChild(d);
    }
    return row;
  }
  UI.showPause = function () {
    const run = G().run;
    const w = el('div', 'page narrow center');
    add(w, el('h2', 'solo', 'Paused'));
    const b = el('div', 'stack');
    add(b, btn('Resume', 'primary big', () => G().resume()));
    add(w, b);
    const mr = mutRow(run);
    if (mr) add(w, el('h3', '', 'Mutations'), mr);
    add(w, settingsBody());
    let armed = false;
    const q = btn('Abandon dive', 'small ghost', () => {
      if (!armed) {
        armed = true;
        q.innerHTML = 'Really abandon? Pearls are kept.';
        return;
      }
      G().quitRun();
    });
    add(w, q);
    show(w, 'dim');
  };

  /* ---------- zone clear tally ---------- */
  UI.showClear = function (sum, cb) {
    const w = el('div', 'page narrow center');
    add(w, el('div', 'kicker', 'ZONE ' + sum.zone + ' CLEARED'), el('h2', 'solo', sum.name));
    const p = el('div', 'panel tally');
    const rows = sum.lines.map((l) => {
      const r = el('div', 'tally-row', '<span>' + l[0] + '</span><b>+' + U.fmt(l[1]) + '</b>');
      p.appendChild(r);
      return r;
    });
    const tot = el('div', 'tally-row total', '<span>Zone bonus</span><b>+' + U.fmt(sum.total) + '</b>');
    const pr = el('div', 'tally-row pearlrow', '<span>Pearls</span><b>' + pearlChip('+' + sum.pearls) + '</b>');
    p.appendChild(tot);
    p.appendChild(pr);
    rows.push(tot, pr);
    add(w, p, el('div', 'sub', U.fmt(sum.eaten) + ' eaten · best chain ' + sum.chain + ' · ' + U.fmtTime(sum.time)));
    let done = false;
    const go = btn('Continue', 'primary big', () => {
      if (done) return;
      done = true;
      cb();
    });
    add(w, go);
    show(w, 'dim');
    rows.forEach((r, i) => setTimeout(() => {
      r.classList.add('in');
      Au.sfx.count(i * 3);
    }, 250 + i * 260));
    if (G().run.bot) setTimeout(() => go.click(), 300);
  };

  /* ---------- mutation choice ---------- */
  UI.showMutations = function (choices, cb) {
    const run = G().run;
    if (!choices.length) {
      cb(null);
      return;
    }
    const w = el('div', 'page center');
    add(w, el('div', 'kicker', 'BEFORE YOU DIVE DEEPER'), el('h2', 'solo', 'Choose a mutation'));
    const row = el('div', 'mutcards');
    let picked = false;
    choices.forEach((m, i) => {
      const have = run.muts[m.id] || 0;
      const c = el('button', 'mutcard');
      c.type = 'button';
      c.style.setProperty('--c', m.color);
      c.style.animationDelay = i * 90 + 'ms';
      add(c, badge(m.glyph, m.color, 7), el('b', '', m.name), el('span', '', m.desc), el('em', '', m.max > 9 ? '' : have ? 'Level ' + (have + 1) + ' of ' + m.max : m.max > 1 ? 'Stacks to ' + m.max : 'Unique'));
      c.addEventListener('mouseenter', () => Au.sfx.hover());
      c.addEventListener('click', () => {
        if (picked) return;
        picked = true;
        Au.sfx.power();
        c.classList.add('picked');
        setTimeout(() => cb(m), 380);
      });
      row.appendChild(c);
    });
    add(w, row);
    const foot = el('div', 'row');
    if (run.rerolls > 0) {
      add(foot, btn('Reroll (' + run.rerolls + ' left)', 'small', () => {
        if (picked) return;
        run.rerolls--;
        UI.showMutations(G().mutationChoices(), cb);
      }));
    }
    add(w, foot);
    const mr = mutRow(run);
    if (mr) add(w, el('h3', '', 'You already carry'), mr);
    show(w, 'dim');
    if (run.bot) setTimeout(() => row.firstChild.click(), 200);
  };

  /* ---------- game over ---------- */
  UI.showGameOver = function (info) {
    const run = info.run, sv = Save.data;
    const w = el('div', 'page narrow center');
    const title = run.mode === 'rush' ? 'Time!' : 'Dive over';
    add(w, el('div', 'kicker', run.mode === 'daily' ? 'DAILY DIVE · ' + run.date : run.mode === 'rush' ? 'RUSH' : 'DIVE'), el('h2', 'solo', title));
    add(w, el('div', 'bigscore', U.fmt(run.score)));
    if (run.mode === 'daily') {
      if (info.dailyBest) add(w, el('div', 'hi', 'Your best today!'));
    } else if (info.place === 0) add(w, el('div', 'hi', 'New personal best!'));
    else if (info.place > 0) add(w, el('div', 'hi', '#' + (info.place + 1) + ' on your board'));
    const st = el('div', 'panel statgrid');
    const s = (k, v) => add(st, el('div', '', '<b>' + v + '</b><span>' + k + '</span>'));
    s(run.mode === 'rush' ? 'zones' : 'zone reached', run.mode === 'rush' ? run.stats.zones : run.zoneNum);
    s('eaten', U.fmt(run.stats.eaten));
    s('best chain', run.stats.maxChain);
    s('riptides', run.stats.riptides);
    s('apex eaten', run.stats.apex);
    s('time', U.fmtTime(run.stats.time));
    add(w, st);
    add(w, el('div', 'earn', pearlChip('+' + info.pearls) + ' <span>pearls banked (' + run.pearls + ' found, ' + info.bonus + ' from score) · total ' + U.fmt(sv.pearls) + '</span>'));
    if (run.feats.length) {
      add(w, el('div', 'sub', 'New feats: ' + run.feats.map((id) => D.FEATS.find((f) => f.id === id).name).join(', ')));
    }
    const next = D.HEROES.find((h) => sv.unlocked.indexOf(h.id) < 0);
    if (next && sv.pearls >= next.cost) add(w, el('div', 'hi', 'You can hatch ' + next.name + ' now!'));
    const row = el('div', 'row');
    add(row, btn(run.mode === 'rush' ? 'Rush again' : run.startZone > 1 ? 'Dive again from zone ' + run.startZone : 'Dive again', 'primary big', () => G().newRun(run.mode, false, run.startZone)), btn('Menu', 'big', () => G().toMenu()));
    add(w, row);
    const mr = mutRow(run);
    if (mr) add(w, mr);
    show(w, 'dim');
  };

  /* ---------- boot ---------- */
  UI.init = function () {
    root = document.getElementById('ui');
    screen = document.getElementById('screen');
    toasts = document.getElementById('toasts');
    fadeEl = document.getElementById('fade');
    cardEl = document.getElementById('card');
    document.getElementById('pauseBtn').addEventListener('click', () => {
      Au.init();
      if (GS.Dungeon.active) GS.Dungeon.togglePause();
      else G().pause();
    });
    const tb = (id, fn) => {
      const b = document.getElementById(id);
      b.addEventListener('touchstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
        Au.init();
        fn();
        b.classList.add('down');
      }, { passive: false });
      b.addEventListener('touchend', () => b.classList.remove('down'));
      b.addEventListener('mousedown', (e) => {
        e.preventDefault();
        fn();
      });
    };
    tb('tDash', GS.Input.pressDash);
    tb('tAbil', GS.Input.pressAbility);
    window.addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' && root.classList.contains('open') && !screen.querySelector('.chartpage')) {
        const p = screen.querySelector('.btn.primary:not(.disabled)');
        if (p && document.activeElement && document.activeElement.tagName !== 'BUTTON') p.click();
      }
    });
  };
})();
