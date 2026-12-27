/* Feeding Mania 5 — game data: creatures, zones, playable fish, mutations, feats */
(function () {
  'use strict';
  const GS = window.GS;
  const A = GS.Art.params;
  const D = (GS.Data = {});

  /* Body length by food-chain rank (1 = smallest, 5 = apex) */
  D.RANK_L = [0, 26, 44, 70, 108, 190];
  D.PLAYER_L = [0, 36, 56, 86, 126, 196];
  D.RANK_SCORE = [0, 10, 25, 60, 150, 1000];
  D.RANK_GROW = [0, 1, 2, 4, 8, 0];

  const SP = (D.SPECIES = {});
  function sp(id, name, rank, art, extra) {
    SP[id] = Object.assign({ id, name, rank, art: A(art), sz: 1, lore: '' }, extra || {});
  }

  /* ---- 1. Sunlit Shoals ---- */
  sp('glassfry', 'Glassfry', 1, { h: 0.3, c1: '#9fe8d8', c2: '#f4fffb', fin: '#bff3e6', eyeR: 0.085, eyeT: 0.8, tailH: 0.16, dorsalH: 0.05, anal: false, pats: [{ t: 'bands', n: 1, c: '#ffffff', a: 0.7, w: 0.03 }] },
    { school: true, lore: 'Mostly water, partly optimism. Travels in shimmering crowds so that someone else gets eaten first.' });
  sp('darter', 'Tangerine Darter', 2, { h: 0.4, c1: '#ff9a2e', c2: '#ffe27a', fin: '#ffcf3f', eyeR: 0.07, dorsal: 'spiky', dorsalH: 0.09, pats: [{ t: 'rear', c: '#ff6b1a', a: 0.5, at: 0.3 }, { t: 'belly', c: '#fff4b8', a: 0.7 }] },
    { lore: 'Zips first, thinks later. Reef gossip says it has never once finished a sentence.' });
  sp('bream', 'Banded Bream', 3, { h: 0.58, peakX: 0.1, c1: '#ffd84a', c2: '#fff6c9', fin: '#f7b500', dorsal: 'sail', dorsalH: 0.1, eyeR: 0.062, pats: [{ t: 'stripes', n: 4, c: '#3d3a52', a: 0.85, w: 0.05 }] },
    { lore: 'Wears its stripes like a referee and blows the whistle on nobody.' });
  sp('grouper', 'Gruff Grouper', 4, { h: 0.5, bb: 1.15, blunt: 0.85, c1: '#7a6a45', c2: '#d7c79a', fin: '#5e5136', tail: 'fan', tailH: 0.17, tailLen: 0.2, dorsal: 'spiky', dorsalH: 0.08, spikes: 7, dorsalX: [0.72, 0.2], mean: 0.45, ms: 0.17, teeth: true, eyeR: 0.05, pats: [{ t: 'spots', n: 26, c: '#4a3f28', a: 0.55, r: 0.026, bot: 0.8 }] },
    { lore: 'A boulder with opinions. Opens its mouth and the neighbourhood moves in.' });
  sp('needlejaw', 'Needlejaw', 5, { h: 0.17, blunt: 0.35, c1: '#6f8fa6', c2: '#eef6f8', fin: '#4d6779', bill: 0.1, tail: 'lunate', tailH: 0.11, tailLen: 0.16, dorsal: 'shark', dorsalH: 0.05, dorsalX: [0.35, 0.2], analH: 0.04, pectL: 0.07, mean: 0.9, teeth: true, ms: 0.13, eyeR: 0.034, eyeT: 0.86, pats: [{ t: 'tiger', n: 9, c: '#3f566a', a: 0.5, w: 0.03, len: -0.1 }, { t: 'counter', c: '#f4fbfc', a: 0.9, y: 0.1 }], wave: 0.04 },
    { apex: true, sz: 1.12, lore: 'Apex of the Shoals. A silver javelin with a grudge and excellent eyesight.' });

  /* ---- 2. Kelp Cathedral ---- */
  sp('sprat', 'Kelp Sprat', 1, { h: 0.28, c1: '#c9b445', c2: '#fbf3c2', fin: '#e2cf63', eyeR: 0.085, eyeT: 0.8, tailH: 0.15, dorsalH: 0.05, anal: false },
    { school: true, lore: 'Golden, nervous, numerous. The forest floor glitters when a school turns.' });
  sp('leafback', 'Leafback', 2, { h: 0.52, c1: '#5fb04a', c2: '#d6f29a', fin: '#3f8f3a', tail: 'fan', tailH: 0.16, dorsal: 'sail', dorsalH: 0.12, dorsalX: [0.8, 0.2], eyeR: 0.07, pats: [{ t: 'bands', n: 1, c: '#2f6f2f', a: 0.6, w: 0.02 }, { t: 'tiger', n: 6, c: '#2f6f2f', a: 0.35, w: 0.025, len: 0.9 }] },
    { lore: 'Pretends to be kelp. Honestly quite good at it until it blinks.' });
  sp('ember', 'Ember Damsel', 3, { h: 0.62, peakX: 0.08, c1: '#ff5a2a', c2: '#ffb347', fin: '#ff7a1a', tail: 'fork', tailH: 0.2, dorsal: 'sail', dorsalH: 0.1, eyeR: 0.065, pats: [{ t: 'spots', n: 7, c: '#7ef0ff', a: 0.9, r: 0.016, top: 0.8, bot: 0.1 }] },
    { lore: 'A swimming campfire. Territorial about a patch of rock the size of a dinner plate.' });
  sp('lingcod', 'Rockjaw', 4, { h: 0.32, blunt: 0.8, bb: 1.1, c1: '#56635a', c2: '#c9cfb6', fin: '#454f48', tail: 'fan', tailH: 0.13, tailLen: 0.18, dorsal: 'long', dorsalH: 0.07, dorsalX: [0.75, 0.05], mean: 0.6, teeth: true, ms: 0.19, eyeR: 0.045, pats: [{ t: 'saddle', n: 5, c: '#2f3832', a: 0.6, w: 0.06 }, { t: 'spots', n: 18, c: '#e3d58a', a: 0.4, r: 0.018 }] },
    { sz: 1.15, lore: 'All head, all teeth, all patience. Lurks in the stalks like a bad idea.' });
  sp('sevengill', 'Sevengill', 5, { h: 0.26, blunt: 0.75, c1: '#7b8794', c2: '#e9eef0', fin: '#5d6873', tail: 'lunate', hetero: 1.5, tailH: 0.2, tailLen: 0.26, dorsal: 'shark', dorsalH: 0.1, dorsalX: [0.45, 0.25], analH: 0.04, pectL: 0.17, mean: 0.8, teeth: true, ms: 0.16, eyeR: 0.03, gills: 5, pats: [{ t: 'counter', c: '#f2f5f6', a: 0.95, y: 0.16 }, { t: 'spots', n: 22, c: '#3e4750', a: 0.5, r: 0.014, bot: 0 }], wave: 0.05 },
    { apex: true, lore: 'Apex of the Cathedral. Older than the kelp, and it has never been in a hurry.' });

  /* ---- 3. Coral Bazaar ---- */
  sp('goby', 'Neon Goby', 1, { h: 0.27, c1: '#19c8ff', c2: '#e6fbff', fin: '#6fe0ff', eyeR: 0.085, eyeT: 0.8, tailH: 0.14, tail: 'fan', dorsalH: 0.05, anal: false, pats: [{ t: 'bands', n: 1, c: '#101a3a', a: 0.9, w: 0.05 }] },
    { school: true, lore: 'Runs a cleaning station. You are, regrettably, not here for a cleaning.' });
  sp('jester', 'Jester Wrasse', 2, { h: 0.38, c1: '#c93bd6', c2: '#ffc1f3', fin: '#ffd23f', dorsal: 'sail', dorsalH: 0.07, dorsalX: [0.78, 0.15], eyeR: 0.068, pats: [{ t: 'head', c: '#3ad1c7', a: 0.85, at: 0.72 }, { t: 'bands', n: 2, c: '#ffe45e', a: 0.7, w: 0.022 }] },
    { lore: 'Changes colour, changes career, changes its mind. Sleeps in a blanket of its own slime.' });
  sp('parasol', 'Parasol Butterfly', 3, { h: 0.8, peakX: 0.05, bellyX: 0.02, blunt: 0.5, c1: '#fff5d6', c2: '#ffffff', fin: '#ffd23f', tail: 'fan', tailH: 0.14, tailLen: 0.17, dorsal: 'sail', dorsalH: 0.07, dorsalX: [0.78, 0.1], analH: 0.06, eyeR: 0.055, eyeT: 0.82, outline: '#3b3550', pats: [{ t: 'mask', c: '#1f1b33', a: 0.95 }, { t: 'rear', c: '#ffc928', a: 0.95, at: 0.38 }, { t: 'stripes', n: 1, c: '#1f1b33', a: 0.9, w: 0.04, from: 0.34, to: 0.34 }] },
    { lore: 'Flat as a coin, fancy as a parade. Always in pairs, always judging.' });
  sp('parrot', 'Bulldozer Parrot', 4, { h: 0.48, blunt: 0.9, c1: '#18b7a6', c2: '#ff9fc2', fin: '#3a7bd5', tail: 'lunate', tailH: 0.19, dorsal: 'long', dorsalH: 0.05, dorsalX: [0.78, 0.1], mean: 0.35, ms: 0.1, eyeR: 0.046, pats: [{ t: 'scales', c: '#0c6f66', a: 0.5 }, { t: 'nosecap', c: '#fff1c9', a: 1, w: 0.06 }, { t: 'head', c: '#35d0ff', a: 0.35, at: 0.74 }] },
    { lore: 'Eats coral, makes sand. That lovely beach? You are welcome, says the Bulldozer.' });
  sp('moray', 'Tiger Moray', 5, { h: 0.13, blunt: 0.9, tb: 1.1, c1: '#e3b53a', c2: '#fbe9a8', fin: '#b98a1e', tail: 'point', tailLen: 0.14, ped: 0.035, dorsal: 'long', dorsalH: 0.035, dorsalX: [0.85, 0.02], anal: false, pect: false, mean: 0.85, teeth: true, ms: 0.085, eyeR: 0.024, eyeT: 0.93, eyeY: -0.2, peakX: 0.3, bellyX: 0.3, pats: [{ t: 'spots', n: 46, c: '#5b3b12', a: 0.75, r: 0.02, top: 1, bot: 0.9 }], wave: 0.11, wk: 9 },
    { apex: true, sz: 1.5, eel: true, lore: 'Apex of the Bazaar. Six feet of ribbon wrapped around a smile you should not trust.' });

  /* ---- 4. Wreck Graveyard ---- */
  sp('rustminnow', 'Rust Minnow', 1, { h: 0.3, c1: '#c9743a', c2: '#f7d9b8', fin: '#e39a5e', eyeR: 0.085, eyeT: 0.8, tailH: 0.15, dorsalH: 0.05, anal: false },
    { school: true, lore: 'Lives in a cannon. Has strong feelings about barnacles.' });
  sp('sweeper', 'Copper Sweeper', 2, { h: 0.56, bb: 1.4, tb: 0.75, peakX: 0.2, bellyX: 0.12, c1: '#d98e4a', c2: '#ffe0a8', fin: '#b86b2a', dorsalH: 0.07, dorsalX: [0.6, 0.3], analH: 0.08, eyeR: 0.085, eyeT: 0.8 },
    { lore: 'Sweeps the decks at night. The decks have been underwater since 1743 but standards are standards.' });
  sp('batfish', 'Spade Batfish', 3, { h: 0.85, peakX: 0.06, bellyX: 0.04, c1: '#cfd6dd', c2: '#f7f9fa', fin: '#3a4350', tail: 'fan', tailH: 0.13, tailLen: 0.16, dorsal: 'sail', dorsalH: 0.14, dorsalX: [0.6, 0.1], analH: 0.13, eyeR: 0.05, pats: [{ t: 'stripes', n: 4, c: '#2a313b', a: 0.8, w: 0.055, from: 0.18, to: 0.86 }] },
    { lore: 'Hangs about the rigging in slow silver squadrons, like laundry with a plan.' });
  sp('conger', 'Bilge Conger', 4, { h: 0.14, blunt: 0.85, c1: '#59626e', c2: '#c5ccd3', fin: '#3d444d', tail: 'point', tailLen: 0.14, ped: 0.04, dorsal: 'long', dorsalH: 0.035, dorsalX: [0.8, 0.02], anal: false, pectL: 0.06, mean: 0.6, teeth: true, ms: 0.09, eyeR: 0.027, eyeT: 0.92, eyeY: -0.18, peakX: 0.3, bellyX: 0.3, wave: 0.1, wk: 9 },
    { sz: 1.45, eel: true, lore: 'Slides out of portholes like spilled ink. Keeps the wreck exactly as haunted as it likes it.' });
  sp('tigershark', 'Tiger Shark', 5, { h: 0.27, blunt: 0.95, c1: '#6d7f8a', c2: '#f0f3f2', fin: '#55646e', tail: 'lunate', hetero: 1.45, tailH: 0.2, tailLen: 0.25, dorsal: 'shark', dorsalH: 0.13, dorsalX: [0.62, 0.42], analH: 0.04, pectL: 0.19, mean: 0.9, teeth: true, ms: 0.17, eyeR: 0.03, gills: 5, pats: [{ t: 'counter', c: '#f5f7f6', a: 0.95, y: 0.15 }, { t: 'tiger', n: 10, c: '#34424b', a: 0.55, w: 0.03, len: 0.05 }], wave: 0.05 },
    { apex: true, lore: 'Apex of the Graveyard. Has eaten three anchors and a licence plate, and is still peckish.' });

  /* ---- 5. Twilight Shelf ---- */
  sp('lanternfry', 'Lantern Fry', 1, { h: 0.3, c1: '#3d4f9a', c2: '#9fb4ff', fin: '#5a6fc4', eyeR: 0.095, eyeT: 0.8, tailH: 0.15, dorsalH: 0.05, anal: false, pats: [{ t: 'glow', n: 5, c: '#9ff6ff', r: 0.024 }] },
    { school: true, glow: '#8feaff', lore: 'Carries its own night-light. Rises every dusk in the largest commute on Earth.' });
  sp('hatchet', 'Hatchetfish', 2, { h: 0.7, bb: 1.5, tb: 0.6, peakX: 0.2, bellyX: 0.18, blunt: 0.9, tailLen: 0.3, ped: 0.035, c1: '#8b96ad', c2: '#eef2fb', fin: '#aab4c8', dorsalH: 0.05, dorsalX: [0.6, 0.35], anal: false, eyeR: 0.085, eyeT: 0.78, eyeY: -0.22, pats: [{ t: 'glow', n: 6, c: '#b9f3ff', r: 0.02, y: 0.8 }] },
    { glow: '#b9f3ff', lore: 'A coin with a face. Looks permanently startled, which down here is simply good sense.' });
  sp('viperling', 'Viperling', 3, { h: 0.2, blunt: 0.8, c1: '#2d3350', c2: '#6c7cb5', fin: '#454d78', tail: 'fork', tailH: 0.1, tailLen: 0.14, dorsal: 'spiky', spikes: 2, dorsalH: 0.12, dorsalX: [0.72, 0.6], analH: 0.04, mean: 0.5, teeth: true, ms: 0.11, eyeR: 0.045, eyeT: 0.88, pats: [{ t: 'glow', n: 9, c: '#74ffd6', r: 0.013 }], wave: 0.075, wk: 6 },
    { sz: 1.2, glow: '#74ffd6', lore: 'Teeth too long for its own mouth. Has to unhinge everything just to say hello.' });
  sp('oarfish', 'Ribbon Oarfish', 4, { h: 0.12, blunt: 0.9, c1: '#aab6c8', c2: '#f3f6fb', fin: '#ff4d6d', tail: 'point', tailLen: 0.12, ped: 0.03, dorsal: 'crest', dorsalH: 0.06, dorsalX: [0.95, 0.05], anal: false, pectL: 0.07, mean: 0.4, ms: 0.07, eyeR: 0.028, eyeT: 0.93, eyeY: -0.1, peakX: 0.3, bellyX: 0.3, pats: [{ t: 'spots', n: 20, c: '#6a7890', a: 0.5, r: 0.012 }], wave: 0.1, wk: 10 },
    { sz: 1.7, eel: true, lore: 'The sea serpent of every sailor\'s story, mildly embarrassed about the whole thing.' });
  sp('thresher', 'Thresher', 5, { h: 0.24, blunt: 0.7, c1: '#4d5f8a', c2: '#e6ebf5', fin: '#3d4c70', tail: 'whip', tailH: 0.3, tailLen: 0.4, dorsal: 'shark', dorsalH: 0.1, dorsalX: [0.62, 0.42], analH: 0.035, pectL: 0.17, mean: 0.8, teeth: true, ms: 0.11, eyeR: 0.036, gills: 5, pats: [{ t: 'counter', c: '#eef2f8', a: 0.95, y: 0.14 }], wave: 0.07 },
    { apex: true, sz: 1.2, lore: 'Apex of the Shelf. Half shark, half bullwhip. Stuns its dinner with a tail-crack you can feel in your teeth.' });

  /* ---- 6. Vent Gardens ---- */
  sp('ventshrimp', 'Vent Shrimp', 1, { custom: 'shrimp', c1: '#ffd0c2', c2: '#fff3ee', wave: 0.03 },
    { school: true, lore: 'Blind, pink and thriving next to a volcano. Makes your life choices look cautious.' });
  sp('eelpout', 'Eelpout', 2, { h: 0.2, blunt: 0.9, c1: '#f1c9d2', c2: '#fff0f3', fin: '#e3a5b4', tail: 'point', tailLen: 0.16, ped: 0.04, dorsal: 'long', dorsalH: 0.035, dorsalX: [0.75, 0.02], anal: false, eyeR: 0.05, eyeT: 0.9, ms: 0.09, peakX: 0.3, bellyX: 0.3, wave: 0.09, wk: 7 },
    { sz: 1.2, eel: true, lore: 'Perpetual pout. Would like to speak to the manager of the hydrothermal vent.' });
  sp('rattail', 'Rattail', 3, { h: 0.34, blunt: 0.95, peakX: 0.28, bellyX: 0.28, c1: '#7d8793', c2: '#d6dbe0', fin: '#5d6670', tail: 'point', tailLen: 0.4, ped: 0.03, dorsal: 'spiky', spikes: 2, dorsalH: 0.1, dorsalX: [0.75, 0.55], analH: 0.03, eyeR: 0.075, eyeT: 0.8, ms: 0.09, barbel: true, wave: 0.085, wk: 6 },
    { sz: 1.25, lore: 'Big head, bigger eyes, tail like an unfinished thought. The most common face in the deep.' });
  sp('chimaera', 'Ghost Chimaera', 4, { h: 0.3, blunt: 0.8, peakX: 0.25, bellyX: 0.22, c1: '#b9a8e6', c2: '#f1ecff', fin: '#9482cf', tail: 'point', tailLen: 0.36, ped: 0.03, dorsal: 'shark', dorsalH: 0.13, dorsalX: [0.72, 0.5], analH: 0.03, pectL: 0.24, mean: 0.3, ms: 0.07, eyeR: 0.07, eyeT: 0.82, iris: '#2be3c0', pats: [{ t: 'spots', n: 14, c: '#ffffff', a: 0.5, r: 0.016 }], wave: 0.07, wk: 6 },
    { sz: 1.2, glow: '#c8b8ff', lore: 'Neither shark nor ray, and tired of being asked. Flies through the dark on enormous wings.' });
  sp('sleeper', 'Sleeper Shark', 5, { h: 0.3, blunt: 1, c1: '#5a5148', c2: '#a89d8f', fin: '#473f38', tail: 'lunate', hetero: 1.2, tailH: 0.16, tailLen: 0.22, dorsal: 'shark', dorsalH: 0.06, dorsalX: [0.5, 0.36], analH: 0.03, pectL: 0.14, mean: 0.55, teeth: true, ms: 0.15, eyeR: 0.026, iris: '#7fe9d0', gills: 5, pats: [{ t: 'spots', n: 30, c: '#2f2a25', a: 0.4, r: 0.02, bot: 0.9 }], wave: 0.04 },
    { apex: true, slow: true, lore: 'Apex of the Gardens. Four centuries old and in absolutely no rush. It only has to be fast once.' });

  /* ---- 7. Ice Shelf ---- */
  sp('krill', 'Krill', 1, { custom: 'shrimp', c1: '#ff8a6b', c2: '#ffd9c9', wave: 0.03 },
    { school: true, lore: 'The entire Southern Ocean runs on these. No pressure, little guys.' });
  sp('icefish', 'Icefish', 2, { h: 0.3, blunt: 0.85, peakX: 0.25, c1: '#cfeaf7', c2: '#ffffff', fin: '#a8d8ee', tail: 'fan', tailH: 0.14, dorsal: 'spiky', dorsalH: 0.08, spikes: 6, dorsalX: [0.72, 0.15], eyeR: 0.07, ms: 0.13, outline: '#4d7f9a', pats: [{ t: 'saddle', n: 4, c: '#7fb8d4', a: 0.5, w: 0.05 }] },
    { lore: 'Clear blood, antifreeze in its veins, and a head start on being a ghost.' });
  sp('cod', 'Silver Cod', 3, { h: 0.36, c1: '#7f9a86', c2: '#eef3e6', fin: '#647d6c', tail: 'fan', tailH: 0.14, tailLen: 0.18, dorsal: 'spiky', spikes: 3, dorsalH: 0.09, dorsalX: [0.74, 0.12], eyeR: 0.055, barbel: true, ms: 0.12, pats: [{ t: 'spots', n: 24, c: '#4d6355', a: 0.5, r: 0.014, bot: 0.2 }, { t: 'bands', n: 1, c: '#ffffff', a: 0.6, w: 0.014 }] },
    { lore: 'Reliable, sensible, wears a little chin-beard. The accountant of the sea.' });
  sp('penguin', 'Rocket Penguin', 4, { h: 0.42, blunt: 0.75, peakX: 0.12, c1: '#232a3a', c2: '#2f384b', fin: '#232a3a', tail: 'fan', tailH: 0.07, tailLen: 0.1, ped: 0.05, dorsal: 'none', anal: false, pectL: 0.26, bill: 0.09, billC: '#ff9a2e', mean: 0.25, ms: 0.05, eyeR: 0.04, eyeT: 0.84, eyeY: -0.12, pats: [{ t: 'counter', c: '#ffffff', a: 1, y: 0.02 }, { t: 'spots', n: 1, c: '#ffd23f', a: 0 }], wave: 0.02 },
    { fast: true, lore: 'Waddles like a toddler, flies like a torpedo. Leaves a contrail of bubbles and smugness.' });
  sp('leopardseal', 'Leopard Seal', 5, { h: 0.3, blunt: 0.9, peakX: 0.18, c1: '#6f7b86', c2: '#e3e7e6', fin: '#58636d', tail: 'fork', tailH: 0.09, tailLen: 0.13, ped: 0.04, dorsal: 'none', anal: false, pectL: 0.2, mean: 0.75, teeth: true, ms: 0.17, eyeR: 0.036, eyeT: 0.86, pats: [{ t: 'counter', c: '#eceeed', a: 0.95, y: 0.1 }, { t: 'spots', n: 34, c: '#39424a', a: 0.6, r: 0.014, bot: 0.9 }], wave: 0.04 },
    { apex: true, lore: 'Apex of the Ice. Grins like it knows a joke about you. It does. You are the punchline.' });

  /* ---- 8. The Abyss ---- */
  sp('sparkpod', 'Sparkpod', 1, { custom: 'shrimp', c1: '#2a5f8f', c2: '#6fd6ff', glow: '#7ff6ff', wave: 0.03 },
    { school: true, glow: '#7ff6ff', lore: 'A living spark. Flashes blue when startled, which is always.' });
  sp('lanternbelly', 'Lanternbelly', 2, { h: 0.44, c1: '#27324f', c2: '#3f5b8c', fin: '#33406a', eyeR: 0.08, eyeT: 0.8, dorsalH: 0.07, pats: [{ t: 'glow', n: 6, c: '#ffe98a', r: 0.022, y: 0.75 }] },
    { glow: '#ffe98a', lore: 'Glows from the belly so that, seen from below, it vanishes into the faint light above. Clever. Not clever enough.' });
  sp('fangtooth', 'Fangtooth', 3, { h: 0.56, blunt: 1, bb: 1.1, c1: '#5a2d2d', c2: '#8f4a44', fin: '#472222', tail: 'fork', tailH: 0.15, tailLen: 0.2, dorsalH: 0.06, mean: 0.7, teeth: true, ms: 0.2, eyeR: 0.04, eyeT: 0.8, iris: '#ffd0a0', pats: [{ t: 'scales', c: '#2d1414', a: 0.45 }] },
    { glow: '#ff8a70', lore: 'Largest teeth for its size of any fish in the ocean. Sleeps with its mouth open; has no choice.' });
  sp('gulper', 'Gulper', 4, { h: 0.3, blunt: 1, tb: 1.1, bb: 1.3, peakX: 0.3, bellyX: 0.3, c1: '#1f2233', c2: '#3a3f5c', fin: '#2a2e45', tail: 'point', tailLen: 0.42, ped: 0.02, dorsal: 'long', dorsalH: 0.025, dorsalX: [0.6, 0.02], anal: false, pect: false, mean: 0.5, teeth: true, ms: 0.24, eyeR: 0.026, eyeT: 0.93, eyeY: -0.2, iris: '#ff6ad5', pats: [{ t: 'glow', n: 3, c: '#ff6ad5', r: 0.014, y: 0.2 }], wave: 0.09, wk: 7 },
    { sz: 1.4, glow: '#ff6ad5', lore: 'A mouth that grew a tail as an afterthought. Swallows things bigger than itself and regrets nothing.' });
  sp('lamp', 'The Lamp', 5, { h: 0.6, blunt: 1.1, bb: 1.2, peakX: 0.12, c1: '#3a2f3f', c2: '#6b5560', fin: '#2c2330', tail: 'fan', tailH: 0.13, tailLen: 0.17, dorsal: 'spiky', spikes: 3, dorsalH: 0.06, dorsalX: [0.5, 0.2], analH: 0.05, pectL: 0.1, mean: 0.9, teeth: true, ms: 0.26, eyeR: 0.034, eyeT: 0.78, eyeY: -0.2, iris: '#bafff0', lure: '#9dffe6', pats: [{ t: 'spots', n: 16, c: '#1d171f', a: 0.5, r: 0.03, bot: 0.9 }], wave: 0.035 },
    { apex: true, sz: 0.9, glow: '#9dffe6', lureLight: true, lore: 'Apex of the Abyss. That friendly little light is not a friend. It never was.' });

  sp('spikepuff', 'Spikepuff', 0, { h: 0.7, blunt: 0.95, peakX: 0.06, bellyX: 0.04, c1: '#8fb04a', c2: '#f4f7d0', fin: '#6f8f3a', tail: 'fan', tailH: 0.12, tailLen: 0.16, dorsal: 'sail', dorsalH: 0.05, dorsalX: [0.4, 0.15], analH: 0.04, pectL: 0.13, eyeR: 0.09, eyeT: 0.78, eyeY: -0.1, ms: 0.08, pats: [{ t: 'spots', n: 16, c: '#4f6a22', a: 0.6, r: 0.028, bot: -0.1 }, { t: 'belly', c: '#ffffff', a: 0.8 }], wave: 0.035 },
    { hazard: true, lore: 'Perfectly edible until it notices you. Then it is a cactus with gills. Wait for it to deflate.' });
  sp('remora', 'Remora', 0, { h: 0.24, c1: '#5f6f7f', c2: '#dfe7ec', fin: '#4a5866', eyeR: 0.08, eyeT: 0.84, tailH: 0.14, dorsalH: 0.05, pats: [{ t: 'bands', n: 1, c: '#f4f8fa', a: 0.9, w: 0.04 }] }, { hazard: true });
  /* hazard squid (not part of a food chain) */
  sp('inksquid', 'Ink Squid', 0, { custom: 'squid', c1: '#b8506e', c2: '#f0a8b8', wave: 0.05, wk: 5 },
    { hazard: true, lore: 'Startle one and the lights go out. It is not sorry.' });

  /* ------------------------------------------------------------------ */
  /* Zones. `chain` lists species from rank 1 to apex.                   */
  D.BIOMES = [
    {
      id: 'shoals', name: 'Sunlit Shoals', tag: 'Warm water, easy pickings. Mind the hooks.',
      chain: ['glassfry', 'darter', 'bream', 'grouper', 'needlejaw'],
      pal: { top: '#5fd3e6', mid: '#1f9fd0', bot: '#0d4f8f', ray: '#fff7c8', far: '#2a86b8', mid2: '#1b6aa0', sand: '#e6cf9a', sand2: '#c9ad73', accent: '#ffd23f' },
      surface: 'water', dark: 0, decor: 'shoals',
      haz: { hooks: 1, jelly: 0, clams: 3 },
      music: { root: 60, scale: 'major', bpm: 104, prog: [0, 5, 3, 4], lead: 'pluck' },
    },
    {
      id: 'kelp', name: 'Kelp Cathedral', tag: 'Green light, tall shadows. Something waits between the stalks.',
      chain: ['sprat', 'leafback', 'ember', 'lingcod', 'sevengill'],
      pal: { top: '#7fd6a4', mid: '#2a9a7c', bot: '#0d4a4a', ray: '#eaffc0', far: '#237a66', mid2: '#17604f', sand: '#b9b48a', sand2: '#8f8b63', accent: '#c8f06a' },
      surface: 'water', dark: 0, decor: 'kelp',
      haz: { hooks: 0.5, jelly: 3, clams: 3 },
      music: { root: 57, scale: 'dorian', bpm: 96, prog: [0, 3, 6, 4], lead: 'bell' },
    },
    {
      id: 'reef', name: 'Coral Bazaar', tag: 'Loud, crowded, gorgeous. Everyone here is selling or being sold.',
      chain: ['goby', 'jester', 'parasol', 'parrot', 'moray'],
      pal: { top: '#4fc3f7', mid: '#2478d8', bot: '#2a2f8f', ray: '#ffe9f5', far: '#3a5fc0', mid2: '#3a3f9f', sand: '#f0dcc0', sand2: '#d9b99a', accent: '#ff6fae' },
      surface: 'water', dark: 0, decor: 'reef',
      haz: { hooks: 0.4, jelly: 2, puffer: 2, clams: 4 },
      music: { root: 62, scale: 'lydian', bpm: 112, prog: [0, 1, 5, 4], lead: 'marimba' },
    },
    {
      id: 'wreck', name: 'Wreck Graveyard', tag: 'Rust, rope and old iron. The cargo is still armed.',
      chain: ['rustminnow', 'sweeper', 'batfish', 'conger', 'tigershark'],
      pal: { top: '#4f9a9a', mid: '#2a6672', bot: '#12303f', ray: '#d9f5e6', far: '#255560', mid2: '#1a3f4a', sand: '#9a9478', sand2: '#6f6a55', accent: '#ff8a4a' },
      surface: 'none', dark: 0.12, decor: 'wreck',
      haz: { mines: 5, squid: 2, jelly: 1, clams: 3 },
      music: { root: 55, scale: 'minor', bpm: 92, prog: [0, 5, 2, 6], lead: 'pluck' },
    },
    {
      id: 'twilight', name: 'Twilight Shelf', tag: 'The last blue light. Down here the fish bring their own.',
      chain: ['lanternfry', 'hatchet', 'viperling', 'oarfish', 'thresher'],
      pal: { top: '#2a3f8f', mid: '#1b2466', bot: '#0b0d2e', ray: '#9fb4ff', far: '#1c2a70', mid2: '#141a4f', sand: '#3a3f66', sand2: '#272a4a', accent: '#8feaff' },
      surface: 'none', dark: 0.45, decor: 'spires',
      haz: { jelly: 5, squid: 2, clams: 3 },
      music: { root: 58, scale: 'minor', bpm: 88, prog: [0, 6, 5, 3], lead: 'bell' },
    },
    {
      id: 'vents', name: 'Vent Gardens', tag: 'The sea floor is breathing. Do not stand over its mouth.',
      chain: ['ventshrimp', 'eelpout', 'rattail', 'chimaera', 'sleeper'],
      pal: { top: '#1f3a44', mid: '#16282f', bot: '#1a1210', ray: '#ffb37a', far: '#243a3f', mid2: '#2a2420', sand: '#3d332c', sand2: '#2a221d', accent: '#ff7a3a' },
      surface: 'none', dark: 0.32, decor: 'vents',
      haz: { vents: 5, jelly: 2, clams: 3 },
      music: { root: 53, scale: 'phrygian', bpm: 100, prog: [0, 1, 0, 6], lead: 'marimba' },
    },
    {
      id: 'ice', name: 'Ice Shelf', tag: 'A ceiling of blue glass. Everything here is fast, or frozen.',
      chain: ['krill', 'icefish', 'cod', 'penguin', 'leopardseal'],
      pal: { top: '#c9f0ff', mid: '#5fb4e6', bot: '#14447a', ray: '#ffffff', far: '#6fa8d8', mid2: '#3f7fb8', sand: '#cfe4f2', sand2: '#9fc3de', accent: '#ffffff' },
      surface: 'ice', dark: 0, decor: 'ice',
      haz: { icicles: 1, hooks: 0.6, jelly: 2, clams: 3 },
      music: { root: 64, scale: 'major', bpm: 108, prog: [0, 4, 5, 3], lead: 'bell' },
    },
    {
      id: 'abyss', name: 'The Abyss', tag: 'No light but what you carry. Be careful which lights you follow.',
      chain: ['sparkpod', 'lanternbelly', 'fangtooth', 'gulper', 'lamp'],
      pal: { top: '#0b1026', mid: '#070a1a', bot: '#020308', ray: '#5f7fff', far: '#0f1736', mid2: '#0a0f26', sand: '#1a1f36', sand2: '#101426', accent: '#9dffe6' },
      surface: 'none', dark: 0.82, decor: 'abyss',
      haz: { jelly: 4, vents: 2, squid: 1, clams: 3 },
      music: { root: 50, scale: 'minor', bpm: 84, prog: [0, 5, 6, 4], lead: 'pluck' },
    },
  ];
  /* The journey, told one stop at a time on the dive chart. */
  const STORY = {
    shoals: ['Sunlight zone', 'It starts where every small fish starts: in warm, bright water, at the bottom of the menu. A current is pulling out to sea. Eat your way to the front of it.'],
    kelp: ['Sunlight zone', 'The stream slips into a drowned forest. The light turns green, the stalks close in, and some of the shadows have teeth.'],
    reef: ['Sunlight zone', 'Colour everywhere, and every colour is somebody\'s lunch. The reef is the last crowded place before the sea floor drops away.'],
    wreck: ['Twilight zone', 'Past the shelf edge the bottom falls into blue. Something people built lies broken on the slope, and part of its cargo still works.'],
    twilight: ['Twilight zone', 'The sun gives up here. Below this line the only light is the kind that wants something from you.'],
    vents: ['Midnight zone', 'The deep floor cracks open and breathes fire. Whatever lives down here never needed the sun in the first place.'],
    ice: ['Under the ice', 'The current climbs a cold wall and surfaces beneath the polar ice. It is bright again, but nothing up here is gentle.'],
    abyss: ['The trench', 'Then the stream pours over the edge of the world. The trench has no floor, only an Undertow waiting to drag you round again.'],
  };
  D.UNDERTOW = 'At the bottom of the trench the current folds back on itself and drags everything round to the Shoals again, one descent deeper: faster predators, more hazards, bigger scores.';
  D.HAZ_NAMES = { hooks: 'fishing hooks', jelly: 'jellyfish', clams: 'clams', mines: 'mines', squid: 'ink squid', puffer: 'spikepuffs', vents: 'vents', icicles: 'icicles' };
  D.BIOMES.forEach((b, i) => {
    b.layer = STORY[b.id][0];
    b.story = STORY[b.id][1];
    b.index = i;
    b.chain.forEach((id) => (SP[id].biome = i));
  });

  /* ------------------------------------------------------------------ */
  /* Playable fish                                                       */
  D.HEROES = [
    {
      id: 'pip', name: 'Pip', kind: 'Reef Dart', cost: 0,
      blurb: 'Quick, eager and good at everything. The fish every current is rooting for.',
      art: A({ h: 0.46, c1: '#17b3a6', c2: '#c9fff0', fin: '#ffcc33', eyeR: 0.1, eyeT: 0.8, eyeY: -0.12, dorsal: 'sail', dorsalH: 0.11, tailH: 0.21, cheek: '#ff7aa8', ms: 0.12, pats: [{ t: 'bands', n: 1, c: '#0c7f8a', a: 0.55, w: 0.035, y: -0.12 }, { t: 'belly', c: '#ffffff', a: 0.65 }] }),
      stats: { speed: 1, bite: 1, dash: 3, cd: 14 },
      ability: { id: 'wind', name: 'Second Wind', glyph: 'arrow', desc: 'Refill every dash and freeze your chain timer for 4 seconds.' },
    },
    {
      id: 'momo', name: 'Momo', kind: 'Pocket Puffer', cost: 120,
      blurb: 'Round, stubborn, impossible to swallow. Slower than most, safer than all.',
      art: A({ h: 0.74, blunt: 0.95, peakX: 0.06, bellyX: 0.04, c1: '#f2c230', c2: '#fff7d6', fin: '#ff8f3a', tail: 'fan', tailH: 0.13, tailLen: 0.16, dorsal: 'sail', dorsalH: 0.06, dorsalX: [0.4, 0.15], analH: 0.05, pectL: 0.15, eyeR: 0.11, eyeT: 0.78, eyeY: -0.1, cheek: '#ff8f6a', ms: 0.09, pats: [{ t: 'spots', n: 14, c: '#8a5a12', a: 0.6, r: 0.03, bot: -0.1 }, { t: 'belly', c: '#ffffff', a: 0.8 }] }),
      stats: { speed: 0.9, bite: 1.05, dash: 3, cd: 16 },
      ability: { id: 'balloon', name: 'Balloon', glyph: 'spikes', desc: 'Puff up for 3 seconds: nothing can bite you and predators bounce off.' },
    },
    {
      id: 'zap', name: 'Zap', kind: 'Sparkfin Knifefish', cost: 300,
      blurb: 'Long, sleek and faintly humming. Hunts by turning the lights off in everyone else.',
      art: A({ h: 0.3, blunt: 0.7, c1: '#3b3fa8', c2: '#9bd0ff', fin: '#ffe45e', tail: 'point', tailLen: 0.2, ped: 0.035, dorsal: 'none', analH: 0.09, eyeR: 0.08, eyeT: 0.86, eyeY: -0.1, ms: 0.11, pats: [{ t: 'bands', n: 1, c: '#ffe45e', a: 0.9, w: 0.03, y: 0.05 }, { t: 'glow', n: 5, c: '#fff59a', r: 0.016, y: 0.1 }], wave: 0.07, wk: 6 }),
      stats: { speed: 1.06, bite: 0.95, dash: 3, cd: 15 },
      ability: { id: 'shock', name: 'Static Burst', glyph: 'bolt', desc: 'Stun everything nearby for 3 seconds. Stunned predators cannot bite.' },
    },
    {
      id: 'dot', name: 'Dot', kind: 'Pygmy Cuttlefish', cost: 600,
      blurb: 'Eight arms, three hearts, zero fear. Vanishes in a puff of ink when things get toothy.',
      art: A({ h: 0.5, blunt: 0.8, peakX: 0.0, bellyX: 0.0, c1: '#c9566e', c2: '#ffd0c2', fin: '#ff9fb0', tail: 'none', dorsal: 'frill', dorsalH: 0.07, dorsalX: [0.78, 0.02], anal: false, pect: false, arms: true, eyeR: 0.1, eyeT: 0.8, eyeY: -0.05, pupil: 'w', ms: 0.06, pats: [{ t: 'tiger', n: 6, c: '#7a2a44', a: 0.45, w: 0.04, len: 0.3 }, { t: 'spots', n: 10, c: '#ffe9a8', a: 0.6, r: 0.014 }], wave: 0.03 }),
      stats: { speed: 1.0, bite: 1.1, dash: 3, cd: 15 },
      ability: { id: 'ink', name: 'Ink Veil', glyph: 'drop', desc: 'Drop an ink cloud. Every predator loses track of you for 5 seconds.' },
    },
    {
      id: 'lumi', name: 'Lumi', kind: 'Lantern Minnow', cost: 1000,
      blurb: 'Carries a little star on her brow. In the dark, everything wants a closer look.',
      art: A({ h: 0.44, c1: '#2c2f6a', c2: '#7f8bff', fin: '#7ae8ff', eyeR: 0.1, eyeT: 0.8, eyeY: -0.12, dorsalH: 0.08, lure: '#aef8ff', cheek: '#ff8ad0', ms: 0.11, pats: [{ t: 'glow', n: 6, c: '#aef8ff', r: 0.02, y: 0.5 }, { t: 'belly', c: '#b8c2ff', a: 0.5 }] }),
      stats: { speed: 1.0, bite: 1, dash: 3, cd: 16, light: 1.5 },
      ability: { id: 'lure', name: 'Siren Light', glyph: 'star', desc: 'For 6 seconds prey swims toward you instead of away.' },
    },
    {
      id: 'rex', name: 'Rex', kind: 'Baby Sawfish', cost: 1600,
      blurb: 'Too small to be scary, too stubborn to know it. Charges first, measures later.',
      art: A({ h: 0.3, blunt: 0.8, c1: '#8f7a5a', c2: '#f3ead6', fin: '#6f5d43', bill: 0.2, billC: '#cdbb98', tail: 'lunate', hetero: 1.3, tailH: 0.17, tailLen: 0.2, dorsal: 'shark', dorsalH: 0.1, dorsalX: [0.6, 0.4], analH: 0.03, pectL: 0.17, eyeR: 0.075, eyeT: 0.86, eyeY: -0.16, mean: 0.2, ms: 0.07, pats: [{ t: 'counter', c: '#fbf6ea', a: 0.9, y: 0.14 }] }),
      stats: { speed: 0.96, bite: 1.25, dash: 2, cd: 13 },
      ability: { id: 'charge', name: 'Saw Charge', glyph: 'fang', desc: 'A long unstoppable charge. Eats fish one size above you along the way.' },
    },
  ];
  D.heroById = (id) => D.HEROES.find((h) => h.id === id) || D.HEROES[0];

  /* ------------------------------------------------------------------ */
  /* Mutations — pick one after every zone. `max` is the stack limit.    */
  D.MUTATIONS = [
    { id: 'maw', name: 'Wide Maw', glyph: 'fang', color: '#ff6b6b', max: 3, desc: 'Bite reach +18%.' },
    { id: 'jet', name: 'Jet Bladder', glyph: 'arrow', color: '#4fc3f7', max: 3, desc: 'Dashes recharge 30% faster.' },
    { id: 'fins', name: 'Slipstream', glyph: 'wave', color: '#26c6da', max: 3, desc: 'Swim 7% faster.' },
    { id: 'scales', name: 'Thick Scales', glyph: 'shield', color: '#7e9cff', max: 2, desc: 'Start every zone with a shield bubble. Second stack: it regrows after 40s.' },
    { id: 'lateral', name: 'Lateral Line', glyph: 'eye', color: '#b388ff', max: 2, desc: 'Predators notice you from 18% less far away.' },
    { id: 'filter', name: 'Filter Feeder', glyph: 'school', color: '#80deea', max: 2, desc: 'The smallest prey in a zone gives double growth.' },
    { id: 'glutton', name: 'Bottomless', glyph: 'stomach', color: '#ffb74d', max: 3, desc: 'Chain timer lasts 35% longer.' },
    { id: 'storm', name: 'Storm Caller', glyph: 'spiral', color: '#4dd0e1', max: 2, desc: 'Riptide lasts 30% longer.' },
    { id: 'vortex', name: 'Vortex Gills', glyph: 'spiral', color: '#9575cd', max: 2, desc: 'Small prey close to your mouth gets pulled in, even without a Riptide.' },
    { id: 'pearly', name: 'Pearl Diver', glyph: 'pearl', color: '#f8bbd0', max: 1, desc: 'Clams give double pearls.' },
    { id: 'spines', name: 'Spite Spines', glyph: 'spikes', color: '#ef5350', max: 1, desc: 'Losing a life stuns every fish for 4s and you stay invulnerable 2s longer.' },
    { id: 'second', name: 'Second Stomach', glyph: 'stomach', color: '#ff8a65', max: 3, desc: '20% chance a bite counts twice for growth.' },
    { id: 'slip', name: 'Slipskin', glyph: 'drop', color: '#81d4fa', max: 1, desc: 'You cannot be bitten while dashing.' },
    { id: 'remora', name: 'Remora Buddy', glyph: 'fish', color: '#a5d6a7', max: 2, desc: 'A little friend tags along and snaps up the smallest prey for you.' },
    { id: 'iron', name: 'Iron Gut', glyph: 'jelly', color: '#f48fb1', max: 1, desc: 'Jellyfish cannot sting you. In fact, they are delicious.' },
    { id: 'thunder', name: 'Thunder Gulp', glyph: 'bolt', color: '#ffd54f', max: 2, desc: 'Every 20th bite releases a stunning shockwave. Second stack: every 12th.' },
    { id: 'instinct', name: 'Apex Instinct', glyph: 'crown', color: '#ffca28', max: 1, desc: 'Apex hunts last 8s longer and pay 50% more.' },
    { id: 'lucky', name: 'Lucky Current', glyph: 'clover', color: '#66bb6a', max: 2, desc: 'Power bubbles drift by 40% more often.' },
    { id: 'heart', name: 'Spare Heart', glyph: 'heart', color: '#ff5c8a', max: 99, weight: 0.45, desc: 'Gain a life, right now.' },
    { id: 'bounty', name: 'Big Game', glyph: 'coin', color: '#ffc107', max: 2, desc: 'Prey your own size is worth 50% more points.' },
    { id: 'study', name: 'Quick Study', glyph: 'clock', color: '#90caf9', max: 2, desc: 'Your ability recharges 25% faster.' },
    { id: 'glitter', name: 'Glitter Sense', glyph: 'magnet', color: '#ce93d8', max: 1, desc: 'Pearls and power bubbles drift toward you.' },
  ];
  D.mutById = (id) => D.MUTATIONS.find((m) => m.id === id);

  /* Power bubbles */
  D.POWERUPS = [
    { id: 'aegis', name: 'Shield Bubble', glyph: 'shield', color: '#7e9cff', w: 3, desc: 'Absorbs one bite.' },
    { id: 'tide', name: 'Tidepull', glyph: 'magnet', color: '#ce93d8', w: 3, dur: 9, desc: 'Prey is dragged toward you.' },
    { id: 'slack', name: 'Slack Tide', glyph: 'clock', color: '#90caf9', w: 2.5, dur: 7, desc: 'Everything else moves at half speed.' },
    { id: 'bait', name: 'Bait Ball', glyph: 'school', color: '#80deea', w: 3, desc: 'A huge school of tiny fish arrives.' },
    { id: 'clap', name: 'Thunderclap', glyph: 'bolt', color: '#ffd54f', w: 2, desc: 'Stuns every creature in sight.' },
    { id: 'gold', name: 'Gold Rush', glyph: 'pearl', color: '#ffb300', w: 1.6, dur: 9, desc: 'Every bite coughs up a pearl.' },
    { id: 'double', name: 'Double Dip', glyph: 'x2', color: '#ff7043', w: 2.4, dur: 12, desc: 'All points doubled.' },
    { id: 'life', name: 'Spare Heart', glyph: 'heart', color: '#ff5c8a', w: 0.45, desc: 'An extra life.' },
  ];
  D.powerById = (id) => D.POWERUPS.find((m) => m.id === id);

  /* Permanent upgrades bought with pearls */
  D.UPGRADES = [
    { id: 'life', name: 'Tough Roe', glyph: 'heart', color: '#ff5c8a', costs: [350, 1100], desc: 'Start every dive with +1 life.' },
    { id: 'reroll', name: 'Fickle Tides', glyph: 'dice', color: '#4fc3f7', costs: [200, 600], desc: '+1 mutation reroll per dive.' },
    { id: 'head', name: 'Old Blood', glyph: 'star', color: '#ffca28', costs: [800], desc: 'Begin each dive with a random mutation.' },
    { id: 'clams', name: 'Clam Whisperer', glyph: 'pearl', color: '#f8bbd0', costs: [250, 750], desc: 'More clams on every sea floor.' },
  ];

  /* Feats (achievements). `stat` feats check lifetime stats; others are awarded by events. */
  D.FEATS = [
    { id: 'first', name: 'First Bite', desc: 'Eat your first fish.', pearls: 5 },
    { id: 'zone1', name: 'Bigger Pond', desc: 'Clear a zone.', pearls: 10 },
    { id: 'zone4', name: 'Below the Light', desc: 'Clear four zones in a single dive.', pearls: 30 },
    { id: 'zone8', name: 'Rock Bottom', desc: 'Clear all eight zones in a single dive.', pearls: 80 },
    { id: 'zone16', name: 'There Is Always More Down', desc: 'Clear sixteen zones in a single dive.', pearls: 200 },
    { id: 'apex1', name: 'Turned Tables', desc: 'Eat an apex predator.', pearls: 15 },
    { id: 'apex25', name: 'Top of Every Chain', desc: 'Eat 25 apex predators.', pearls: 100, stat: 'apex', n: 25 },
    { id: 'chain25', name: 'Snack Attack', desc: 'Reach a 25 bite chain.', pearls: 15 },
    { id: 'chain60', name: 'All You Can Eat', desc: 'Reach a 60 bite chain.', pearls: 40 },
    { id: 'chain120', name: 'Conveyor Belt', desc: 'Reach a 120 bite chain.', pearls: 120 },
    { id: 'rip5', name: 'Storm Front', desc: 'Trigger 5 Riptides in one dive.', pearls: 30 },
    { id: 'eat1k', name: 'Thousand Mouthfuls', desc: 'Eat 1,000 creatures.', pearls: 40, stat: 'eaten', n: 1000 },
    { id: 'eat10k', name: 'Ecosystem Event', desc: 'Eat 10,000 creatures.', pearls: 200, stat: 'eaten', n: 10000 },
    { id: 'pearl500', name: 'Hoarder', desc: 'Collect 500 pearls in total.', pearls: 50, stat: 'pearlsTotal', n: 500 },
    { id: 'hook', name: 'The One That Got Away', desc: 'Break free from a fishing line.', pearls: 15 },
    { id: 'mine3', name: 'Minesweeper', desc: 'Catch 3 fish in one mine blast.', pearls: 30 },
    { id: 'clean', name: 'Untouchable', desc: 'Clear a zone without losing a life or being stunned.', pearls: 30 },
    { id: 'speed', name: 'Fast Food', desc: 'Clear a zone in under 90 seconds.', pearls: 30 },
    { id: 'jelly', name: 'Spicy', desc: 'Eat a jellyfish.', pearls: 15 },
    { id: 'black', name: 'Black Pearl', desc: 'Find a black pearl.', pearls: 20 },
    { id: 'daily', name: 'Regular', desc: 'Finish a Daily Dive.', pearls: 20 },
    { id: 'rush20', name: 'Rush Hour', desc: 'Score 20,000 in Rush.', pearls: 40 },
    { id: 'score100k', name: 'Six Figures', desc: 'Score 100,000 in a single dive.', pearls: 60 },
    { id: 'score1m', name: 'Leviathan', desc: 'Score 1,000,000 in a single dive.', pearls: 250 },
    { id: 'allfish', name: 'Full Tank', desc: 'Unlock every playable fish.', pearls: 100 },
    { id: 'codex', name: 'Marine Biologist', desc: 'Eat one of every creature in the Codex.', pearls: 150 },
    { id: 'laby1', name: 'Spelunker', desc: 'Clear a floor of the Labyrinth.', pearls: 15 },
    { id: 'labyboss', name: 'Lair Breaker', desc: 'Devour a Labyrinth boss.', pearls: 40 },
    { id: 'laby6', name: 'No Way Back Up', desc: 'Reach floor 7 of the Labyrinth.', pearls: 80 },
    { id: 'labykeys', name: 'Greedy Guts', desc: 'Find all three tide pearls on one floor.', pearls: 25 },
    { id: 'coop', name: 'School of Two', desc: 'Clear a Labyrinth floor with a friend.', pearls: 30 },
    { id: 'mut8', name: 'Barely a Fish Anymore', desc: 'Carry 8 mutations at once.', pearls: 40 },
  ];

  D.CHAIN_WORDS = [
    [5, 'Tasty!'], [10, 'Scrumptious!'], [15, 'Ravenous!'], [25, 'Unstoppable!'], [40, 'Bottomless!'],
    [60, 'Legendary!'], [80, 'Mythical!'], [100, 'LEVIATHAN!'], [150, 'OCEAN-EATER!'],
  ];

  D.TIPS = [
    'Click or tap to dash. Dashes recharge on their own.',
    'A red glow means that fish is bigger than you. Give it room.',
    'Keep biting to build your chain. The chain multiplies every point you score.',
    'Fill the wave meter to trigger a Riptide: prey gets sucked straight into your mouth.',
    'A clam swallows whatever is inside when it snaps shut. Grab the pearl while the shell is wide open.',
    'A rattling clam is about to close. Get out.',
    'You can start a Dive from any zone you have already reached.',
    'The worm on a hook is never free. If you get hooked, dash hard to snap the line.',
    'Fill the food chain and the hunter becomes the hunted. Catch the apex for a huge bonus.',
    'Mines kill everything nearby, including things that were about to eat you.',
    'Stunned? Wiggle free faster by mashing dash.',
    'A panting predator is out of breath and cannot bite. That is your window.',
    'Two red marks (!!) mean a lunge is coming. Dash sideways, not away.',
    'Pearls unlock new fish in the Hatchery, each with a different special move.',
    'In the dark, a single friendly light is usually attached to something unfriendly.',
  ];
})();
