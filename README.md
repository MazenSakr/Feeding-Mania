# Feeding Mania 5

An endless eat-and-grow ocean arcade game. Eat what is smaller than you, outgrow the food chain, turn on the apex predator, then dive to the next zone and do it again with a new mutation.

Feeding Mania 5 is an original game in the eat-and-grow genre: its own creatures, art, music and systems. It is not affiliated with any other game or publisher. (The current you follow down through the zones is called the Gulpstream.)

## Play

[Play it in your browser](https://mazensakr.github.io/Feeding-Mania/).

To run your own copy, open `index.html` in any modern browser. There is no build step, no dependencies and no network access needed (except for online Labyrinth dives).

To serve it locally instead:

```
python3 -m http.server 8000
```

then visit `http://localhost:8000`. To put it online, enable GitHub Pages for this repository (Settings → Pages → deploy from branch, root folder).

## Controls

| | Swim | Dash | Special move | Pause |
|---|---|---|---|---|
| Mouse | fish follows the cursor | left click | right click | Esc / P |
| Keyboard | WASD or arrows | Space | E or Shift | Esc / P |
| Touch | drag anywhere | DASH button (or a second finger) | ★ button | pause button |
| Gamepad | left stick or d-pad | A / RT | X / B / LT | Start |

## How it works

- **Food chain.** Every zone has five species. The strip at the top shows which ones you can eat (green) and which will eat you (red). Eat enough and you grow one size, which puts the next species on the menu.
- **Hunters and snappers.** Fish one size above you hunt you. Anything larger ignores you unless you drift in front of its mouth. A `!!` over a predator means a lunge is coming; a panting predator is out of breath and harmless for a moment.
- **Chain.** Bite again before the chain bar empties and your score multiplier climbs, up to ×12.
- **Riptide.** Bites fill the wave meter. When it is full, prey is sucked into your mouth and all points are doubled for a few seconds.
- **The tide turns.** Fill the whole chain and you outgrow the zone's apex predator. Catch it before the timer runs out for a large bonus.
- **Mutations.** After each zone, pick one of three. There are 22, most of them stack, and they last for the whole dive.
- **Hazards.** Fishing hooks, jellyfish, snapping clams, naval mines, ink squid, puffers, hydrothermal vents, falling icicles and the dark.
- **Pearls.** Collected from wide-open clams (a clam that snaps shut swallows whatever is inside), zone clears and feats. They unlock five more playable fish (each with a different special move) and permanent upgrades.

## Modes

- **Dive**: the main mode. Eight zones, then the loop continues deeper with faster predators, more hazards and higher score multipliers. It does not end until you run out of lives. Pressing Dive opens the dive chart, a map of the whole journey from the beach to the trench; you can start from any zone you have already reached, and each zone skipped gives one random mutation.
- **Labyrinth**: a co-op roguelike for one to four divers, described below.
- **Daily Dive**: the same seeded sea for everyone on a given day, starting in a different zone each day.
- **Rush**: 150 seconds on the clock. Clearing a zone adds time, getting eaten removes it.

Progress (pearls, unlocked fish, codex, feats, high scores, settings) is saved in the browser's local storage.

## The Labyrinth

Every floor is a freshly generated cave of eight caverns joined by tunnels. You arrive small, with three hearts, and the floor's food chain to climb.

- **Tide pearls.** Three are hidden on each floor, each behind a different puzzle. Two open the whirlpool to the next floor; finding all three pays extra.
- **Puzzles.** Rune feast (eat the marked fish in the idol's order), twin seals (hold every seal down at once; a boulder can hold one, but only a fish of size 2 or more can push it), the heavy seal (lure the brute onto it, or grow big enough to sit on it yourself), pearl run (carry a pearl to the altar past hunters, with no dashing), feeding trial (bite the bell and eat enough before it stops), guardian's hoard (bite a chest three times under a guardian's nose).
- **Size is a tool.** Heavy doors need a big fish, squeezes need a small one, and a shrinking sponge waits outside every squeeze. Your size resets on every floor.
- **Relics.** Chests offer a choice of three, the hermit sells them for pearls, and they stack for the whole dive. There are twenty.
- **Hearts.** A bite costs a heart, not the whole dive. At zero you are knocked out; a teammate can revive you by staying close, and alone it ends the dive.
- **Lairs.** Every third floor is a boss. It cannot be bitten until someone fills their whole food chain; each of the three bites shrinks everyone and makes it faster.

### Playing online

One player picks **Host a dive** and gets a five-letter room code and an invite link. Up to three friends join with the code. The host's browser runs the cave; everyone else's fish is moved by their own browser, so controls stay responsive.

- Browsers connect directly to each other with WebRTC. The free public [PeerJS](https://peerjs.com) broker is used only to find the host by room code; no game data passes through it and there is no account or server of ours.
- The host should keep the game's tab visible: browsers pause background tabs, which pauses the cave for everyone.
- If the host leaves, the dive ends. A guest leaving does not stop it.
- Some strict networks (certain mobile carriers, offices and campuses) block direct browser-to-browser connections. If joining fails on one network, try another.
- To use your own PeerJS broker, add `?peer=your.host:port` to the URL. `?net=bc` switches to a tab-to-tab transport for testing in one browser.

## Project layout

Everything is generated in code: there are no image or audio files.

| File | Purpose |
|---|---|
| `index.html`, `css/style.css` | page shell and menu styling |
| `js/art.js` | procedural creature sprites, hazards, icons |
| `js/bg.js` | procedural environments (parallax, sea floors, kelp, light) |
| `js/chart.js` | the dive chart (zone picker map) |
| `js/dungeon/gen.js` | Labyrinth floor generator (deterministic, shared by host and guests) |
| `js/dungeon/sim.js` | Labyrinth simulation: hearts, room-bound fish AI, puzzles, relics, bosses |
| `js/dungeon/net.js` | room codes, WebRTC transport, snapshots |
| `js/dungeon/drender.js`, `js/dungeon/mode.js` | Labyrinth renderer, HUD, minimap, lobby and run flow |
| `js/audio.js` | synthesised sound effects and generative music (WebAudio) |
| `js/data.js` | species, zones, playable fish, mutations, feats |
| `js/world.js` | simulation: player, fish AI, food chain, hazards, power-ups |
| `js/render.js` | world renderer and HUD |
| `js/game.js` | run flow, camera, feats, main loop |
| `js/ui.js` | menus |
| `js/input.js`, `js/save.js`, `js/fx.js`, `js/util.js` | input, persistence, particles, helpers |

The Fredoka typeface in `assets/fonts` is licensed under the SIL Open Font License (see `assets/fonts/OFL.txt`). PeerJS in `assets/vendor` is MIT licensed.

## License

MIT, except for the bundled font and library named above. See [`LICENSE`](LICENSE).
