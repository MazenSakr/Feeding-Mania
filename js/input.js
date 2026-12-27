/* Feeding Mania 5 — input: mouse, keyboard, touch and gamepad all drive the same fish */
(function () {
  'use strict';
  const GS = window.GS;
  const In = (GS.Input = {
    mode: 'mouse', // 'mouse' | 'keys' | 'touch' | 'pad'
    px: 0, py: 0, // pointer position in CSS pixels relative to the canvas
    vx: 0, vy: 0, // analogue direction for keys / touch / pad (−1..1)
    hasPointer: false,
    stick: null, // touch joystick {ox, oy, x, y}
  });
  const keys = {};
  let dashQ = 0, abilQ = 0, pauseQ = 0;
  let canvas = null;
  let stickId = null;
  let padPrev = {};

  In.consumeDash = () => (dashQ > 0 ? (dashQ--, true) : false);
  In.consumeAbility = () => (abilQ > 0 ? (abilQ--, true) : false);
  In.consumePause = () => (pauseQ > 0 ? ((pauseQ = 0), true) : false);
  In.clear = () => {
    dashQ = abilQ = pauseQ = 0;
  };
  In.pressDash = () => {
    dashQ = Math.min(dashQ + 1, 3);
  };
  In.pressAbility = () => {
    abilQ = 1;
  };
  In.pressPause = () => {
    pauseQ = 1;
  };

  function rel(e) {
    const r = canvas.getBoundingClientRect();
    In.px = e.clientX - r.left;
    In.py = e.clientY - r.top;
  }

  In.attach = function (cv) {
    canvas = cv;
    cv.addEventListener('mousemove', (e) => {
      In.mode = 'mouse';
      In.hasPointer = true;
      rel(e);
    });
    cv.addEventListener('mousedown', (e) => {
      GS.Audio.init();
      In.mode = 'mouse';
      In.hasPointer = true;
      rel(e);
      if (e.button === 0) In.pressDash();
      else if (e.button === 2) In.pressAbility();
      e.preventDefault();
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());

    cv.addEventListener('touchstart', (e) => {
      GS.Audio.init();
      In.mode = 'touch';
      for (const t of e.changedTouches) {
        if (stickId === null) {
          stickId = t.identifier;
          const r = canvas.getBoundingClientRect();
          In.stick = { ox: t.clientX - r.left, oy: t.clientY - r.top, x: t.clientX - r.left, y: t.clientY - r.top };
        } else {
          In.pressDash();
        }
      }
      e.preventDefault();
    }, { passive: false });
    cv.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stickId && In.stick) {
          const r = canvas.getBoundingClientRect();
          const s = In.stick;
          s.x = t.clientX - r.left;
          s.y = t.clientY - r.top;
          const max = 64;
          let dx = s.x - s.ox, dy = s.y - s.oy;
          const d = Math.hypot(dx, dy);
          if (d > max) {
            // the origin trails the finger so reversing direction is instant
            s.ox += (dx / d) * (d - max);
            s.oy += (dy / d) * (d - max);
            dx = s.x - s.ox;
            dy = s.y - s.oy;
          }
          In.vx = dx / max;
          In.vy = dy / max;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stickId) {
          stickId = null;
          In.stick = null;
          In.vx = In.vy = 0;
        }
      }
      e.preventDefault();
    };
    cv.addEventListener('touchend', end, { passive: false });
    cv.addEventListener('touchcancel', end, { passive: false });

    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.code;
      if (keys[k]) return;
      keys[k] = true;
      if (k === 'Space') {
        In.pressDash();
        e.preventDefault();
      } else if (k === 'KeyE' || k === 'ShiftLeft' || k === 'ShiftRight' || k === 'KeyF') In.pressAbility();
      else if (k === 'Escape' || k === 'KeyP') In.pressPause();
      else if (k.startsWith('Arrow') || k === 'KeyW' || k === 'KeyA' || k === 'KeyS' || k === 'KeyD') {
        In.mode = 'keys';
        if (k.startsWith('Arrow')) e.preventDefault();
      }
      GS.Audio.init();
    });
    window.addEventListener('keyup', (e) => {
      keys[e.code] = false;
    });
    window.addEventListener('blur', () => {
      for (const k in keys) keys[k] = false;
      In.pressPauseOnBlur && In.pressPauseOnBlur();
    });
  };

  /* Called once per frame */
  In.poll = function () {
    if (In.mode === 'keys') {
      let x = 0, y = 0;
      if (keys.ArrowLeft || keys.KeyA) x -= 1;
      if (keys.ArrowRight || keys.KeyD) x += 1;
      if (keys.ArrowUp || keys.KeyW) y -= 1;
      if (keys.ArrowDown || keys.KeyS) y += 1;
      const d = Math.hypot(x, y) || 1;
      In.vx = x / d;
      In.vy = y / d;
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      let x = p.axes[0] || 0, y = p.axes[1] || 0;
      if (p.buttons[14] && p.buttons[14].pressed) x = -1;
      if (p.buttons[15] && p.buttons[15].pressed) x = 1;
      if (p.buttons[12] && p.buttons[12].pressed) y = -1;
      if (p.buttons[13] && p.buttons[13].pressed) y = 1;
      const d = Math.hypot(x, y);
      const b = (i) => p.buttons[i] && p.buttons[i].pressed;
      const edge = (i) => {
        const now = b(i), was = padPrev[i];
        padPrev[i] = now;
        return now && !was;
      };
      const any = d > 0.25 || b(0) || b(1) || b(2) || b(9);
      if (any) In.mode = 'pad';
      if (In.mode === 'pad') {
        if (d > 0.2) {
          const k = Math.min(1, (d - 0.2) / 0.7) / d;
          In.vx = x * k;
          In.vy = y * k;
        } else In.vx = In.vy = 0;
      }
      if (edge(0) || edge(7)) In.pressDash();
      if (edge(2) || edge(1) || edge(6)) In.pressAbility();
      if (edge(9)) In.pressPause();
      break;
    }
  };
})();
