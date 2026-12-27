/* Feeding Mania 5 — the dive chart: a painted cross-section of the whole journey, used as the zone picker */
(function () {
  'use strict';
  const GS = window.GS;
  const U = GS.U, BG = GS.BG, Art = GS.Art;
  const TAU = U.TAU;
  const C = (GS.Chart = { W: 1600, H: 800 });

  /* Where each zone sits on the chart (logical units), in zone order. */
  C.NODES = [
    { x: 190, y: 150 }, // Sunlit Shoals, on the shelf by the beach
    { x: 362, y: 170 }, // Kelp Cathedral
    { x: 528, y: 184 }, // Coral Bazaar, at the shelf edge
    { x: 716, y: 368 }, // Wreck Graveyard, on the slope
    { x: 908, y: 462 }, // Twilight Shelf
    { x: 1062, y: 540 }, // Vent Gardens, on the deep plain
    { x: 1290, y: 226, top: false }, // Ice Shelf, under the polar ice
    { x: 1470, y: 640, top: true }, // The Abyss, in the trench
  ];
  C.GATE = { x: 1470, y: 752 };
  const START = { x: 114, y: 92 };
  /* The current: waypoints tagged with the zone they lead into (8 = the Undertow). */
  const ROUTE = [
    [START.x, START.y, 0], [190, 150, 0], [362, 170, 1], [528, 184, 2], [716, 368, 3], [908, 462, 4], [1062, 540, 5],
    [1196, 410, 6], [1290, 226, 6], [1418, 300, 7], [1470, 640, 7], [1470, 752, 8],
  ];
  /* Sea-floor profile: beach, shelf, slope, deep plain, ridge, trench. */
  const FLOOR = [
    [0, 38], [46, 40], [92, 62], [128, 140], [168, 212], [240, 236], [420, 240], [556, 236], [600, 262], [640, 330], [720, 470],
    [800, 585], [858, 612], [1120, 612], [1180, 560], [1240, 474], [1330, 442], [1390, 452], [1404, 560], [1410, 700], [1428, 790],
    [1520, 790], [1538, 690], [1546, 520], [1562, 330], [1600, 300],
  ];
  function floorY(x) {
    for (let i = 1; i < FLOOR.length; i++) {
      if (x <= FLOOR[i][0]) {
        const a = FLOOR[i - 1], b = FLOOR[i];
        return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
      }
    }
    return FLOOR[FLOOR.length - 1][1];
  }

  function glowAt(c, x, y, r, col, a, add) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, U.rgba(col, a));
    g.addColorStop(1, U.rgba(col, 0));
    c.save();
    if (add) c.globalCompositeOperation = 'lighter';
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore();
  }

  /* Catmull-Rom through the route, one bezier per segment. */
  function segment(c, i) {
    const p = ROUTE, n = p.length;
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(n - 1, i + 2)];
    c.moveTo(p1[0], p1[1]);
    c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  function routePath(c, from, to) {
    c.beginPath();
    for (let i = from; i < to; i++) segment(c, i);
  }

  /* opts.reached: how many of this descent's eight zones can be started (0-8).
     opts.gate: the Undertow at the bottom is open. opts.loop: which descent. */
  C.paint = function (cv, opts) {
    const c = cv.getContext('2d');
    const k = cv.width / C.W;
    const W = C.W, H = C.H;
    const rnd = U.makeRng(4242);
    const P = BG.paint;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, W, H);
    c.lineJoin = 'round';

    // ---- sky: warm on the left, polar on the right
    let g = c.createLinearGradient(0, 0, 0, 74);
    g.addColorStop(0, '#7fd6f5');
    g.addColorStop(1, '#eafcff');
    c.fillStyle = g;
    c.fillRect(0, 0, W, 74);
    g = c.createLinearGradient(980, 0, W, 0);
    g.addColorStop(0, 'rgba(226,236,246,0)');
    g.addColorStop(1, 'rgba(226,236,246,0.9)');
    c.fillStyle = g;
    c.fillRect(980, 0, W - 980, 74);
    glowAt(c, 214, 22, 120, '#fff2b0', 0.95);
    c.fillStyle = '#fffbe0';
    c.beginPath();
    c.arc(214, 22, 14, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [x, y, s] of [[420, 26, 1], [640, 16, 0.8], [860, 32, 1.1], [1060, 20, 0.7]]) {
      c.beginPath();
      c.ellipse(x, y, 30 * s, 9 * s, 0, 0, TAU);
      c.ellipse(x + 20 * s, y - 6 * s, 20 * s, 9 * s, 0, 0, TAU);
      c.ellipse(x - 18 * s, y + 2 * s, 18 * s, 7 * s, 0, 0, TAU);
      c.fill();
    }

    // ---- water: bright at the surface, black at the bottom
    g = c.createLinearGradient(0, 70, 0, H);
    g.addColorStop(0, '#5fd6ea');
    g.addColorStop(0.16, '#1fa3d4');
    g.addColorStop(0.38, '#12569c');
    g.addColorStop(0.6, '#0c2864');
    g.addColorStop(0.82, '#070f34');
    g.addColorStop(1, '#02030c');
    c.fillStyle = g;
    c.fillRect(0, 70, W, H - 70);
    // each stop tints the water around it
    glowAt(c, 362, 180, 200, '#2fae84', 0.5);
    glowAt(c, 528, 190, 150, '#5f6fff', 0.3);
    glowAt(c, 716, 400, 190, '#2a8a8a', 0.28);
    glowAt(c, 1290, 170, 270, '#c8eeff', 0.55);
    glowAt(c, 1062, 612, 240, '#ff7a3a', 0.4, true);
    // light shafts in the shallows
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const x = 130 + i * 118 + rnd.range(-20, 20), w = rnd.range(26, 60);
      g = c.createLinearGradient(0, 70, 0, 430);
      g.addColorStop(0, 'rgba(255,250,210,0.13)');
      g.addColorStop(1, 'rgba(255,250,210,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, 70);
      c.lineTo(x + w, 70);
      c.lineTo(x + w + 150, 430);
      c.lineTo(x + 90, 430);
      c.fill();
    }
    c.restore();
    // the ocean's layers
    c.font = '600 13px Fredoka, "Trebuchet MS", sans-serif';
    c.textBaseline = 'middle';
    for (const [y, label, lx, ly] of [[262, 'TWILIGHT ZONE', 1010, 275], [512, 'MIDNIGHT ZONE', 1118, 500]]) {
      c.strokeStyle = 'rgba(255,255,255,0.2)';
      c.lineWidth = 1.5;
      c.setLineDash([3, 9]);
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.fillText(label, lx, ly);
    }
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.fillText('SUNLIGHT ZONE', 640, 92);
    // living lights in the deep
    for (let i = 0; i < 90; i++) {
      const x = rnd.range(620, 1590), y = rnd.range(420, 790);
      c.fillStyle = U.rgba(rnd.pick(['#8feaff', '#b79cff', '#74ffd6', '#ff8ad0']), rnd.range(0.2, 0.7));
      c.beginPath();
      c.arc(x, y, rnd.range(0.7, 2), 0, TAU);
      c.fill();
    }

    // ---- polar ice, floating on the right
    const keel = [[1132, 70], [1160, 108], [1196, 126], [1226, 158], [1262, 148], [1300, 172], [1340, 150], [1378, 164], [1420, 128], [1470, 118], [1506, 92], [1524, 70]];
    g = c.createLinearGradient(0, 46, 0, 176);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, '#e8f8ff');
    g.addColorStop(1, '#86cdf2');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(1122, 70);
    c.lineTo(1146, 52);
    c.lineTo(1230, 47);
    c.lineTo(1330, 50);
    c.lineTo(1440, 46);
    c.lineTo(1512, 54);
    c.lineTo(1532, 70);
    for (let i = keel.length - 1; i >= 0; i--) {
      c.lineTo(keel[i][0], keel[i][1]);
      if (i > 0 && i % 2) c.lineTo(keel[i][0] - 8, keel[i][1] + rnd.range(10, 26)); // icicles
    }
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 2;
    c.stroke();
    c.strokeStyle = 'rgba(90,160,210,0.45)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      let x = rnd.range(1160, 1500), y = 56;
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 4; j++) {
        x += rnd.range(-12, 12);
        y += rnd.range(8, 16);
        c.lineTo(x, y);
      }
      c.stroke();
    }
    for (const x of [1224, 1250, 1418]) { // penguins on the ice
      c.fillStyle = '#232a3a';
      c.beginPath();
      c.ellipse(x, 38, 5, 9, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(x + 1, 40, 3, 6, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#ff9a2e';
      c.fillRect(x + 3, 32, 4, 2);
    }

    // ---- sea floor
    const floorPath = () => {
      c.beginPath();
      c.moveTo(0, H);
      for (const p of FLOOR) c.lineTo(p[0], p[1]);
      c.lineTo(W, H);
      c.closePath();
    };
    // things that stand behind the rock line
    P.ship(c, 742, 474, 0.36, '#143540', rnd, true);
    for (const [x, w, h] of [[850, 46, 96], [894, 60, 150], [952, 42, 72], [1250, 50, 60]]) P.spire(c, x, floorY(x) + 6, w, h, '#161c4c', rnd);
    for (const [x, w, h] of [[1010, 46, 70], [1066, 58, 100], [1112, 40, 56]]) {
      P.chimney(c, x, floorY(x) + 6, w, h, '#1a1412', '#ff7a3a', rnd);
      for (let j = 0; j < 7; j++) {
        c.fillStyle = 'rgba(255,200,160,' + (0.16 - j * 0.02) + ')';
        c.beginPath();
        c.arc(x + Math.sin(j * 1.3 + x) * 8, floorY(x) - h - 10 - j * 20, 8 + j * 4, 0, TAU);
        c.fill();
      }
    }
    floorPath();
    g = c.createLinearGradient(0, 38, 0, H);
    g.addColorStop(0, '#f6e4b0');
    g.addColorStop(0.24, '#d3ba88');
    g.addColorStop(0.34, '#8f8378');
    g.addColorStop(0.56, '#353a5c');
    g.addColorStop(1, '#070914');
    c.fillStyle = g;
    c.fill();
    c.save();
    c.clip();
    c.lineWidth = 2;
    for (let i = 0; i < 11; i++) { // rock strata
      c.strokeStyle = i % 2 ? 'rgba(0,0,20,0.1)' : 'rgba(255,255,255,0.05)';
      c.beginPath();
      for (let x = 0; x <= W; x += 40) c.lineTo(x, 290 + i * 46 + Math.sin(x * 0.008 + i) * 14);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,0.3)';
    c.lineWidth = 2.5;
    c.beginPath();
    for (const p of FLOOR) c.lineTo(p[0], p[1]);
    c.stroke();

    // ---- the island and the surface
    c.strokeStyle = '#7a5a34';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(40, 40);
    c.quadraticCurveTo(44, 20, 58, 6);
    c.stroke();
    c.strokeStyle = '#3f9f4a';
    c.lineWidth = 4;
    for (const [dx, dy] of [[-26, 4], [-18, -8], [2, -10], [22, -4], [26, 10]]) {
      c.beginPath();
      c.moveTo(58, 6);
      c.quadraticCurveTo(58 + dx * 0.6, 6 + dy - 6, 58 + dx, 6 + dy + 4);
      c.stroke();
    }
    const wave = (x) => 70 + Math.sin(x * 0.045) * 2.2 + Math.sin(x * 0.017 + 1) * 1.6;
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = 2.5;
    c.beginPath();
    for (let x = 96; x <= 1126; x += 8) c.lineTo(x, wave(x));
    c.stroke();
    // a rowboat with a line down: the first hazard you meet
    c.fillStyle = '#8a5a2a';
    c.beginPath();
    c.moveTo(262, 62);
    c.lineTo(310, 62);
    c.lineTo(302, 74);
    c.lineTo(270, 74);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.8)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(304, 60);
    c.lineTo(304, 122);
    c.arc(300, 122, 4, 0, Math.PI * 0.9);
    c.stroke();

    // ---- scenery standing on the floor
    for (const x of [150, 176, 248, 282]) P.grass(c, x, floorY(x), 20, '#5fbf6a', rnd, 5);
    P.rock(c, 224, floorY(224), 34, 14, '#b39a70', rnd);
    P.starfish(c, 262, floorY(262) + 8, 7, '#ff7a5a');
    for (let i = 0; i < 10; i++) { // kelp forest
      const x = 304 + i * 15 + rnd.range(-4, 4), base = floorY(x), top = rnd.range(92, 134), sway = rnd.range(-14, 14);
      c.strokeStyle = i % 2 ? '#2f8f45' : '#3fa052';
      c.lineWidth = rnd.range(3, 4.5);
      c.beginPath();
      c.moveTo(x, base);
      c.bezierCurveTo(x + sway, base - (base - top) * 0.35, x - sway, base - (base - top) * 0.7, x + sway * 0.5, top);
      c.stroke();
      c.fillStyle = '#7fcf5a';
      for (let j = 1; j < 6; j++) {
        const yy = base - ((base - top) * j) / 6;
        c.beginPath();
        c.ellipse(x + (j % 2 ? 6 : -6) + Math.sin(j) * 3, yy, 6, 2.6, j % 2 ? -0.6 : 0.6, 0, TAU);
        c.fill();
      }
    }
    P.table(c, 446, floorY(446), 40, '#3ad1c7');
    P.fan(c, 478, floorY(478), 32, '#ff6fae', rnd);
    P.branch(c, 508, floorY(508) + 2, 15, -Math.PI / 2, 3, '#ff9a3c', 5, rnd);
    P.brain(c, 546, floorY(546), 19, '#b56bff', rnd);
    P.tubes(c, 582, floorY(582), 28, '#ffd23f', rnd);
    P.anemone(c, 566, floorY(566), 9, '#ff5a5a', rnd);
    for (const [x, y] of [[664, 312], [806, 508]]) { // mines on the slope
      c.strokeStyle = 'rgba(20,26,32,0.85)';
      c.lineWidth = 1.5;
      c.setLineDash([3, 3]);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 4, floorY(x + 4));
      c.stroke();
      c.setLineDash([]);
      Art.drawMine(c, x, y, 7, 0, 0);
    }
    for (const x of [872, 930, 978]) P.glowPlant(c, x, floorY(x), 22, rnd.pick(['#8feaff', '#b79cff', '#74ffd6']), rnd);
    for (const x of [1038, 1090]) P.tubeworms(c, x, floorY(x), 20, rnd);
    P.rock(c, 1326, floorY(1326), 46, 20, '#3a3f66', rnd);
    P.ribs(c, 1300, floorY(1300) + 2, 0.2, '#59618c');
    for (const x of [1436, 1486, 1512]) P.glowPlant(c, x, 790, 24, rnd.pick(['#9dffe6', '#ff6ad5', '#7f9cff']), rnd);
    // the Undertow: a whirlpool at the bottom of the trench
    glowAt(c, C.GATE.x, C.GATE.y, 70, '#5fe8ff', 0.5, true);
    c.strokeStyle = 'rgba(160,240,255,0.75)';
    c.lineWidth = 2;
    for (let s = 0; s < 3; s++) {
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * TAU * 1.5 + (s * TAU) / 3, r = 4 + (i / 40) * 34;
        c.lineTo(C.GATE.x + Math.cos(a) * r, C.GATE.y + Math.sin(a) * r * 0.5);
      }
      c.stroke();
    }

    // ---- the current itself
    const reached = opts.reached, done = opts.gate ? 9 : reached;
    let split = 0; // first route segment that has not been swum yet
    while (split < ROUTE.length - 1 && ROUTE[split + 1][2] < done) split++;
    c.lineCap = 'round';
    routePath(c, 0, ROUTE.length - 1);
    c.strokeStyle = 'rgba(255,255,255,0.07)';
    c.lineWidth = 30;
    c.stroke();
    c.strokeStyle = 'rgba(125,249,255,0.1)';
    c.lineWidth = 14;
    c.stroke();
    routePath(c, split, ROUTE.length - 1);
    c.strokeStyle = 'rgba(255,255,255,0.4)';
    c.lineWidth = 3;
    c.setLineDash([2, 11]);
    c.stroke();
    if (split > 0) {
      routePath(c, 0, split);
      c.save();
      c.shadowColor = '#ffe45e';
      c.shadowBlur = 14;
      c.strokeStyle = '#ffe45e';
      c.lineWidth = 4.5;
      c.setLineDash([16, 9]);
      c.stroke();
      c.restore();
    }
    c.setLineDash([]);

    // deeper descents sit under a darker, stranger sea
    if (opts.loop > 0) {
      c.fillStyle = 'rgba(46,0,70,' + Math.min(0.34, 0.12 * opts.loop) + ')';
      c.fillRect(0, 0, W, H);
    }
    g = c.createRadialGradient(W / 2, H / 2, H * 0.55, W / 2, H / 2, W * 0.62);
    g.addColorStop(0, 'rgba(0,6,20,0)');
    g.addColorStop(1, 'rgba(0,6,20,0.45)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  };
})();
