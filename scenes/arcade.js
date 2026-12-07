/* ARCADE — Eric Freeman — "Insert Ball"
 * An 8-bit platform game that plays itself: the ball collects coins, bounces
 * on springs, cracks a gem crate, squashes a slime and takes a magic door.
 */
{
  // ---------- layout: the numbers to tune (canvas pixels; keep them multiples of 4) ----------
  const L = {
    ledge: { x: 0, y: 168, w: 340, h: 32 }, // where the ball lands out of the pipe
    spring1: { x: 560, y: 340, w: 80, kick: [3, -11.5] },
    crate: { x: 600, y: 144, size: 48 },
    deck: { x: 516, y: 340, w: 514, h: 32 }, // the middle platform
    slime: { x: 800, y: 340, w: 44, h: 28, kick: [4, -6] },
    doorA: { x: 990, y: 340 }, // the ball goes in here...
    doorB: { x: 96, y: 690, exit: [2.8, 0] }, // ...and comes out here
    floor: { x: 40, y: 690, w: 1150, h: 40 },
    spring2: { x: 470, y: 690, w: 80, kick: [5.5, -10.5] },
    spikes: { x: 568, w: 216 }, // the pit the second spring jumps
    flag: { x: 1124 },
    // Coins sit on the path the ball takes. They are sensors, so they never change that path.
    coins: [
      [204, 148], [246, 150], [288, 150],
      [450, 189], [490, 222], [531, 264],
      [787, 286], [834, 257], [882, 267],
      [198, 672], [246, 672], [292, 672], [340, 672],
      [506, 536], [571, 488], [636, 481], [701, 514], [765, 586],
      [1048, 671], [1096, 672],
    ],
  };
  const PX = 4; // one art pixel is 4 canvas pixels
  const AW = 320; // the art is drawn at 320 x 180 and scaled up
  const AH = 180;
  const a = (v) => Math.round(v / PX); // canvas pixels -> art pixels

  const C = {
    sky: ['#4aa8f5', '#63b8fa', '#82caff', '#a8dcff', '#cdeeff'],
    hillFar: '#7fd1a0',
    hillNear: '#55b97a',
    grass: '#5ad24a',
    grassDark: '#2f9440',
    dirt: '#b0612a',
    dirtDark: '#84431a',
    dirtLight: '#cf8440',
    stone: '#8d93a8',
    stoneDark: '#5b6078',
    gold: '#ffd23f',
    goldDark: '#b8860b',
    red: '#ff4d6d',
    redDark: '#a81f3d',
    slime: '#9b5de5',
    slimeDark: '#5f2fa8',
    night: '#1b1b3a',
    white: '#ffffff',
    gem: '#4de8ff',
  };

  // a tiny 3 x 5 pixel font: each glyph is 5 rows of 3 bits
  const FONT = {
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
    5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
    S: '111100111001111', C: '111100100100111', O: '111101101101111', R: '110101110101101', E: '111100111100111',
    L: '100100100100111', V: '101101101101010', A: '010101111101101', G: '111100101101111', '+': '000010111010000',
    '!': '010010010000010', ' ': '000000000000000',
    N: '111101101101101', H: '101101111101101', U: '101101101101111', M: '101111111101101', D: '110101101101110', B: '110101110101110', F: '111100110100100', W: '101101101111101',
    P: '111101111100100', Y: '101101010010010', J: '001001001101111', T: '111010010010010', I: '111010010010111', K: '101101110101101',
  };

  registerScene({
    name: 'arcade',
    voice: 'pluck',
    seed: 1985,
    pipe: { line: C.night, weight: 4 },
    ball: { shine: false, outline: C.night }, // a flat ball for a pixel world

    // ------------------------------------------------------------------ physics
    build(M) {
      this.score = 0;
      this.shown = 0; // the score on screen counts up towards this.score
      this.taken = 0;
      this.bits = []; // pixel particles
      this.pops = []; // "+100" popups
      this.later = []; // notes to play on a later frame
      this.trail = [];
      this.squash = [-99, -99]; // frame each spring last fired
      this.crateHit = -99;
      this.doorAt = -99;
      this.flagAt = -99;

      const slab = (r, label) =>
        M.add(Bodies.rectangle(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, { isStatic: true, label }));
      slab(L.ledge, 'tile');
      slab(L.deck, 'tile');
      slab(L.floor, 'tile');
      slab({ x: L.doorA.x + 30, y: L.doorA.y - 120, w: 24, h: 120 }, 'tile'); // wall behind the door

      // A spring is a sensor pad: nothing bounces off it, but touching it launches the ball.
      this.springs = [L.spring1, L.spring2].map((s, i) => {
        const b = Bodies.rectangle(s.x, s.y - 8, s.w, 16, { isStatic: true, isSensor: true, label: 'spring' });
        b.kick = s.kick;
        b.idx = i;
        return M.add(b);
      });

      const c = L.crate;
      this.crate = slab({ x: c.x - c.size / 2, y: c.y - c.size / 2, w: c.size, h: c.size }, 'crate');

      const sl = L.slime;
      this.slime = M.add(
        Bodies.rectangle(sl.x, sl.y - sl.h / 2, sl.w, sl.h, { isStatic: true, isSensor: true, label: 'slime' })
      );
      this.door = M.add(
        Bodies.rectangle(L.doorA.x, L.doorA.y - 50, 24, 100, { isStatic: true, isSensor: true, label: 'door' })
      );
      this.coins = L.coins.map(([x, y]) => M.add(Bodies.circle(x, y, 14, { isStatic: true, isSensor: true, label: 'coin' })));

      this.paint();
    },

    cleanup() {
      for (const g of [this.back, this.tiles, this.art]) if (g) g.remove();
      this.back = this.tiles = this.art = null; // so a restart does not remove them twice
    },

    // ---------------------------------------------------------------- reactions
    hit(M, h) {
      const b = h.body;
      const power = constrain(h.speed / 10, 0.15, 1); // 0.15 = a tap, 1 = a hard hit
      if (b.label === 'coin') {
        if (b.taken) return;
        b.taken = true;
        const scale = [76, 79, 81, 84, 86, 88, 91, 93];
        M.note(scale[this.taken % scale.length], 0.3 + 0.2 * power, 'pluck');
        this.taken++;
        this.points(100, b.position.x, b.position.y);
        this.burst(b.position.x, b.position.y, 4 + floor(4 * power), C.gold);
      } else if (b.label === 'spring') {
        M.kick(b.kick[0], b.kick[1]);
        this.squash[b.idx] = M.frame;
        M.note(55 + b.idx * 5, 0.3 + 0.3 * power, 'whoosh');
        M.note(67 + b.idx * 5, 0.4, 'pluck');
        this.burst(h.x, b.position.y, 6, C.white);
      } else if (b.label === 'crate') {
        M.note(84, 0.3 + 0.4 * power, 'bell');
        if (this.crateHit < 0) {
          this.crateHit = M.frame;
          this.later.push({ at: M.frame + 3, midi: 91, gain: 0.4, voice: 'bell' });
          this.points(500, b.position.x, b.position.y - 40);
        }
        this.burst(h.x, h.y, 4 + floor(8 * power), C.gold);
      } else if (b.label === 'slime') {
        if (b.flat) return;
        b.flat = true;
        M.kick(L.slime.kick[0], L.slime.kick[1]);
        M.note(50, 0.5, 'thunk');
        M.note(62, 0.35, 'pluck');
        this.points(200, b.position.x, b.position.y - 20);
        this.burst(b.position.x, b.position.y, 12, C.slime);
      } else if (b.label === 'door') {
        const out = L.doorB;
        M.teleport(out.x + 40, out.y - SPEC.BALL_R, out.exit[0], out.exit[1]);
        this.doorAt = M.frame;
        this.trail = [];
        M.note(48, 0.45, 'whoosh');
        M.note(72, 0.4, 'bell');
        this.burst(L.doorA.x, L.doorA.y - 40, 14, C.gem);
        this.burst(out.x, out.y - 40, 14, C.gem);
      } else if (b.label === 'tile') {
        M.note(45, 0.25 + 0.5 * power, 'thunk');
        this.burst(h.x, h.y, 2 + floor(6 * power), C.dirtLight);
      }
    },

    points(n, x, y) {
      this.score += n;
      this.pops.push({ txt: '+' + n, x: a(x), y: a(y) - 6, born: M.frame });
    },
    burst(x, y, n, col) {
      for (let i = 0; i < n; i++) {
        this.bits.push({ x: a(x), y: a(y), vx: random(-1.6, 1.6), vy: random(-2.4, -0.2), life: random(8, 18), col });
      }
    },

    // ------------------------------------------------------------------ drawing
    // text in the 3 x 5 font; s is the size of one font pixel, in art pixels
    type(g, txt, x, y, col, s = 1) {
      g.fill(col);
      for (const ch of String(txt)) {
        const bitsOf = FONT[ch] || FONT[' '];
        for (let i = 0; i < 15; i++) if (bitsOf[i] === '1') g.rect(x + (i % 3) * s, y + floor(i / 3) * s, s, s);
        x += 4 * s;
      }
    },

    // a platform: dirt with a grass top
    tile(g, r) {
      const x = a(r.x);
      const y = a(r.y);
      const w = a(r.w);
      const h = a(r.h);
      g.fill(C.dirt);
      g.rect(x, y, w, h);
      g.fill(C.dirtDark);
      for (let i = 0; i < w * h * 0.05; i++) g.rect(x + floor(random(w - 1)), y + 3 + floor(random(max(1, h - 4))), 2, 1);
      g.fill(C.dirtLight);
      for (let i = 0; i < w * h * 0.02; i++) g.rect(x + floor(random(w)), y + 3 + floor(random(max(1, h - 4))), 1, 1);
      g.fill(C.dirtDark);
      g.rect(x, y + h - 1, w, 1);
      g.fill(C.grass);
      g.rect(x, y, w, 2);
      g.fill(C.grassDark);
      for (let i = 0; i < w; i += 2) g.rect(x + i, y + 2, 1, 1 + (floor(i / 2) % 3 === 0 ? 1 : 0));
    },

    // Everything that never moves is painted once: the sky and hills, then the tiles.
    paint() {
      this.cleanup();
      const make = () => {
        const g = createGraphics(AW, AH);
        g.pixelDensity(1);
        g.noSmooth();
        g.noStroke();
        return g;
      };
      this.art = make(); // each frame is composed here, then scaled up 4x
      const b = (this.back = make());
      C.sky.forEach((col, i) => {
        b.fill(col);
        b.rect(0, i * 30, AW, AH);
      });
      for (const [col, base, amp, f] of [[C.hillFar, 150, 26, 0.035], [C.hillNear, 166, 18, 0.06]]) {
        b.fill(col);
        for (let x = 0; x < AW; x += 4) {
          const top = base - floor((amp * (0.5 + 0.5 * sin(x * f + base))) / 4) * 4;
          b.rect(x, top, 4, AH - top);
        }
      }

      const t = (this.tiles = make());
      this.tile(t, L.ledge);
      this.tile(t, L.deck);
      this.tile(t, L.floor);
      t.fill(C.stone); // the wall behind the first door
      t.rect(a(L.doorA.x + 30), a(L.doorA.y - 120), 6, 30);
      t.fill(C.stoneDark);
      for (let y = 0; y < 30; y += 5) t.rect(a(L.doorA.x + 30), a(L.doorA.y - 120) + y, 6, 1);
      t.fill(C.stone); // spikes
      for (let x = a(L.spikes.x); x < a(L.spikes.x + L.spikes.w); x += 5) {
        for (let k = 0; k < 4; k++) t.rect(x + 2 - floor(k / 2) - (k % 2), a(L.floor.y) - 4 + k, 1 + k, 1);
      }
      t.fill(C.stoneDark); // flag pole
      t.rect(a(L.flag.x), a(L.floor.y) - 34, 1, 34);
      t.fill(C.gold);
      t.rect(a(L.flag.x) - 1, a(L.floor.y) - 36, 3, 2);
    },

    drawDoor(g, x, y, glow) {
      g.fill(C.goldDark);
      g.rect(a(x) - 7, a(y) - 20, 14, 20);
      g.fill(C.gold);
      g.rect(a(x) - 6, a(y) - 19, 12, 19);
      g.fill(glow > 0 ? lerpColor(color(C.night), color(C.gem), glow) : color(C.night));
      g.rect(a(x) - 4, a(y) - 17, 8, 17);
      g.fill(C.gem);
      const f = floor(M.frame / 3);
      for (let k = 0; k < 3; k++) g.rect(a(x) - 3 + ((f + k * 3) % 6), a(y) - 15 + ((f * 2 + k * 5) % 14), 1, 1);
    },

    draw(M) {
      // sounds and scores that were scheduled for this frame
      for (const n of this.later) if (n.at === M.frame) M.note(n.midi, n.gain, n.voice);
      if (M.state === 'run' && this.flagAt < 0 && M.x > L.flag.x) {
        this.flagAt = M.frame;
        [79, 84, 88].forEach((midi, i) => this.later.push({ at: M.frame + 1 + i * 3, midi, gain: 0.4, voice: 'bell' }));
        this.points(1000, L.flag.x - 40, L.floor.y - 150);
      }
      this.shown = min(this.score, this.shown + 25);
      if (M.state === 'run' && M.frame % 2 === 0) {
        this.trail.push({ x: a(M.x), y: a(M.y), life: 6 });
      }

      const g = this.art;
      g.image(this.back, 0, 0);

      // clouds drift
      g.fill(C.white);
      for (const [cx, cy, w] of [[40, 16, 26], [150, 34, 34], [250, 12, 22], [330, 44, 30]]) {
        const x = ((((cx - M.frame * 0.12) % 380) + 380) % 380) - 40;
        g.rect(floor(x), cy, w, 4);
        g.rect(floor(x) + 3, cy - 3, w - 10, 3);
        g.rect(floor(x) + 8, cy - 5, w - 18, 2);
      }
      g.image(this.tiles, 0, 0);

      // doors
      const glow = constrain(1 - (M.frame - this.doorAt) / 10, 0, 1);
      this.drawDoor(g, L.doorA.x, L.doorA.y, glow);
      this.drawDoor(g, L.doorB.x, L.doorB.y, glow);

      // springs: the pad dips, then pops up
      [L.spring1, L.spring2].forEach((s, i) => {
        const t = M.frame - this.squash[i];
        const dy = t < 2 ? 3 : t < 6 ? -3 : 0;
        const x = a(s.x - s.w / 2);
        const y = a(s.y);
        g.fill(C.stoneDark);
        for (let k = 0; k < 4 - dy; k++) g.rect(x + 6 + (k % 2) * 2, y - 1 - k, 6, 1);
        g.fill(C.redDark);
        g.rect(x, y - 5 + dy, a(s.w), 2);
        g.fill(C.red);
        g.rect(x, y - 6 + dy, a(s.w), 2);
        g.fill(C.white);
        g.rect(x + 2, y - 6 + dy, 5, 1);
      });

      // the gem crate: it jumps when hit, and lets a gem go
      const ct = M.frame - this.crateHit;
      const used = this.crateHit >= 0;
      const cx = a(L.crate.x) - 6;
      const cy = a(L.crate.y) - 6 - (used && ct < 4 ? 3 - ct : 0);
      g.fill(used ? C.stoneDark : C.goldDark);
      g.rect(cx, cy, 12, 12);
      g.fill(used ? C.stone : C.gold);
      g.rect(cx + 1, cy + 1, 10, 10);
      g.fill(used ? C.stoneDark : C.white);
      for (let k = 0; k < 3; k++) g.rect(cx + 5 - k, cy + 3 + k, 2 + k * 2, 1);
      for (let k = 0; k < 2; k++) g.rect(cx + 4 + k, cy + 6 + k, 4 - k * 2, 1);
      if (used && ct < 24) {
        const gy = cy - 6 - ct * 1.4 + ct * ct * 0.03;
        g.fill(C.gem);
        g.rect(cx + 3, gy, 6, 2);
        g.rect(cx + 2, gy + 2, 8, 2);
        g.rect(cx + 4, gy + 4, 4, 2);
        g.fill(C.white);
        g.rect(cx + 4, gy + 1, 2, 1);
      }

      // the slime: it breathes until the ball lands on it
      const sx = a(L.slime.x);
      const sy = a(L.slime.y);
      if (this.slime.flat) {
        g.fill(C.slimeDark);
        g.rect(sx - 8, sy - 2, 16, 2);
        g.fill(C.slime);
        g.rect(sx - 7, sy - 3, 14, 2);
      } else {
        const up = floor(M.frame / 6) % 2;
        g.fill(C.slimeDark);
        g.rect(sx - 6, sy - 6 - up, 12, 6 + up);
        g.fill(C.slime);
        g.rect(sx - 5, sy - 7 - up, 10, 6 + up);
        g.rect(sx - 6, sy - 3, 12, 2);
        g.fill(C.white);
        g.rect(sx - 3, sy - 6 - up, 2, 3);
        g.rect(sx + 1, sy - 6 - up, 2, 3);
        g.fill(C.night);
        const look = M.x < L.slime.x ? 0 : 1;
        g.rect(sx - 3 + look, sy - 5 - up, 1, 2);
        g.rect(sx + 1 + look, sy - 5 - up, 1, 2);
      }

      // coins spin
      this.coins.forEach((c, i) => {
        if (c.taken) return;
        const w = [6, 4, 2, 4][floor(M.frame / 3 + i) % 4];
        const x = a(c.position.x) - w / 2;
        const y = a(c.position.y) - 3;
        g.fill(C.goldDark);
        g.rect(x, y, w, 6);
        g.fill(C.gold);
        g.rect(x, y, max(1, w - 1), 5);
        g.fill(C.white);
        if (w > 2) g.rect(x + 1, y + 1, 1, 2);
      });

      // the flag runs up its pole when the ball goes by
      const up = this.flagAt < 0 ? 0 : min(26, (M.frame - this.flagAt) * 3);
      const fx = a(L.flag.x) + 1;
      const fy = a(L.floor.y) - 8 - up;
      g.fill(C.red);
      for (let k = 0; k < 6; k++) g.rect(fx, fy + k, 8 - abs(k - 2.5) * 2 - ((floor(M.frame / 4) + k) % 2), 1);

      // the ball leaves a sparkle trail
      for (const t of this.trail) {
        t.life--;
        g.fill(t.life > 3 ? C.white : C.gold);
        g.rect(t.x, t.y, t.life > 3 ? 2 : 1, t.life > 3 ? 2 : 1);
      }
      this.trail = this.trail.filter((t) => t.life > 0);

      for (const p of this.bits) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.25;
        p.life--;
        g.fill(p.col);
        g.rect(floor(p.x), floor(p.y), p.life > 5 ? 2 : 1, p.life > 5 ? 2 : 1);
      }
      this.bits = this.bits.filter((p) => p.life > 0);

      for (const p of this.pops) {
        const age = M.frame - p.born;
        const x = constrain(p.x - 8, 2, AW - 40);
        this.type(g, p.txt, x + 1, p.y - age * 0.6 + 1, C.night);
        this.type(g, p.txt, x, p.y - age * 0.6, age % 4 < 2 ? C.white : C.gold);
      }
      this.pops = this.pops.filter((p) => M.frame - p.born < 22);

      // the score, at the top like any arcade game
      // the player: the fictional student who built this scene
      this.type(g, 'PLAYER 1', 8, 3, C.gold);
      const typed = 'PRIYA NAIR'.slice(0, constrain(floor((M.frame - 4) / 3), 0, 10)) + (M.frame < 40 && floor(M.frame / 4) % 2 ? '!' : ''); // typed in, with a blinking cursor
      this.type(g, typed, 9, 11, C.night, 2);
      this.type(g, typed, 8, 10, C.white, 2);
      const s = 'SCORE ' + String(this.shown).padStart(6, '0');
      this.type(g, s, 109, 7, C.night, 2);
      this.type(g, s, 108, 6, C.white, 2);
      if (this.flagAt >= 0 && floor(M.frame / 4) % 2 === 0) {
        this.type(g, 'GOAL!', 233, 107, C.night, 3);
        this.type(g, 'GOAL!', 232, 106, C.gold, 3);
      }

      // scale the little picture up with hard pixel edges
      noSmooth();
      image(g, 0, 0, SPEC.W, SPEC.H);
      smooth();
    },
  });
}
