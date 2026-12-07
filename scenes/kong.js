/* KONG — Michael Game — "Barrel Roll"
 * An arcade-girder world: the barrel trips a latch, a spring fires a hammer into a row of crates,
 * the last crate drops a sandbag that hauls a cage gate open, and the barrel climbs down a ladder.
 * Past the gate it trips a spring pad that launches Mario over it to ring the bell and rescue Pauline.
 */
{
  // layout: every number you are likely to tune, in one place
  const L = {
    g1: [46, 144, 1110, 236],        // girder 1: out of the pipe, down to the right
    wallR: [1190, 150, 1190, 345],   // stops the barrel flying off the right edge
    g2a: [1196, 335, 1010, 445],     // girder 2, steep chute at the right...
    g2b: [1010, 445, 215, 475],      // ...then a long gentle run to the left (ends at the ladder)
    shelf: [815, 355, 85, 355],      // shelf the crates stand on, above girder 2
    g3: [100, 570, 1184, 650],       // girder 3: down to the catch zone
    floorL: [-40, 525, 130, 525],    // the sandbag lands here
    plate: { x: 960 },               // trip plate on girder 2: the barrel rolls over it
    // spring-loaded hammer: the spring is squeezed between the hammer and a bracket, and pushes it left
    hammer: { x: 730, w: 46, h: 36, density: 0.004, anchorX: 800, len: 140, k: 0.01, damp: 0 },
    crates: { n: 21, x0: 640, pitch: 24, w: 6, h: 60, density: 0.02 }, // tuned in a test: thin, dense, 0.4 x height apart
    bag: { x: 100, w: 30, h: 40, density: 0.004 },
    gate: { x: 830, h: 64, w: 12, ratio: 0.5, maxLift: 84 },
    pulleyY: 262,                    // height of the rope run between the two pulleys
    ladder: { x: 150, y: 475, w: 66, h: 100, outX: 140, outY: 548, outVx: 3, outVy: 1, hideFrames: 8 },
    // Mario on a spring pad past the gate; a second trip plate releases the pad
    mario: { x: 1040, tripX: 930, padK: 0.014, padLen: 70, padDamp: 0.05, padDensity: 0.004 },
    bell: { x: 1040, y: 500 },
    pauline: { x: 1110, y: 100 },
    kong: { x: 78, y: 77 },          // feet position on the top-left platform
  };

  const yG3 = (x) => L.g3[1] + ((x - L.g3[0]) * (L.g3[3] - L.g3[1])) / (L.g3[2] - L.g3[0]);
  const groundG3 = (x) => yG3(x) - 7; // top surface of girder 3
  const yOn = (seg, x) => seg[1] + ((x - seg[0]) * (seg[3] - seg[1])) / (seg[2] - seg[0]);

  // ---------- palette ----------
  const P = {
    rail: '#ff6a5c', body: '#b3202a', lat: '#ff9d8a', ladder: '#46d6ff', ladderDk: '#1b8fc0',
    yellow: '#ffd23c', pink: '#ff7ab6', cyan: '#46d6ff', white: '#ffffff', red: '#e8403a', hair: '#7a3b10',
  };
  const PAL = {
    R: '#e8403a', S: '#f6c28b', B: '#7a3b10', U: '#2f5cff', Y: '#ffd23c', K: '#000000', H: '#a8501a',
    P: '#ff7ab6', p: '#d9468f', W: '#ffffff',
  };
  const MARIO = [
    '...RRRRR....',
    '..RRRRRRRRR.',
    '..BBBSSBS...',
    '.BSBSSSBSSS.',
    '.BSBBSSSBSSS',
    '.BBSSSSBBBB.',
    '...SSSSSSS..',
    '..RRURRRR...',
    '.RRRURRURRR.',
    'RRRRUUUURRRR',
    'SSRUYUUYURSS',
    'SSSUUUUUUSSS',
    'SSUUUUUUUUSS',
    '..UUU..UUU..',
    '.BBB....BBB.',
    'BBBB....BBBB',
  ];
  const PAULINE = [
    '...HHHH...',
    '..HHHHHH..',
    '..HSSSSH..',
    '..HSKSKH..',
    '..HSSSSH..',
    '...SSSS...',
    '..PPPPPP..',
    '.PPPPPPPP.',
    'SPPPPPPPPS',
    'SPPPPPPPPS',
    '..PPPPPP..',
    '.PPPPPPPP.',
    '.PPPPPPPP.',
    'PPPPPPPPPP',
    '...SS.SS..',
    '...BB.BB..',
  ];
  const HEART = ['.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'];

  // draw an ASCII sprite with p5 or a p5.Graphics `g` (g = window gives the main canvas)
  const spr = (g, rows, x, y, s, flip) => {
    g.noStroke();
    const w = rows[0].length;
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < w; c++) {
        const ch = rows[r][c];
        if (ch === '.') continue;
        g.fill(PAL[ch]);
        g.rect(x + (flip ? w - 1 - c : c) * s, y + r * s, s, s);
      }
    }
  };

  // a girder drawn as stair-stepped 4 px columns: the 8-bit look
  const girder = (g, x1, y1, x2, y2) => {
    g.noStroke();
    const xa = Math.floor(Math.min(x1, x2) / 4) * 4, xb = Math.max(x1, x2);
    for (let x = xa, c = 0; x < xb; x += 4, c++) {
      const t = (x + 2 - x1) / (x2 - x1);
      const top = Math.round((y1 + (y2 - y1) * t - 8) / 4) * 4;
      g.fill(P.body); g.rect(x, top + 4, 4, 8);
      g.fill(P.rail); g.rect(x, top, 4, 4); g.rect(x, top + 12, 4, 4);
      const a = c % 8, r = a < 4 ? a : 7 - a;
      g.fill(P.lat); g.rect(x, top + 4 + (r >> 1) * 4, 4, 4);
      if (a === 3 || a === 4) { g.fill(0); g.rect(x, top + (a === 3 ? 8 : 4), 4, 4); }
    }
  };
  const pillar = (g, x, y1, y2) => {
    g.noStroke();
    for (let y = Math.floor(y1 / 4) * 4, c = 0; y < y2; y += 4, c++) {
      g.fill(P.body); g.rect(x - 6, y, 12, 4);
      g.fill(P.rail); g.rect(x - 8, y, 4, 4); g.rect(x + 4, y, 4, 4);
      if (c % 4 === 1) { g.fill(P.lat); g.rect(x - 4, y, 8, 4); }
    }
  };
  const ladder = (g, x, y1, y2, w = 32) => {
    g.noStroke();
    g.fill(P.ladder);
    g.rect(x, y1, 4, y2 - y1); g.rect(x + w - 4, y1, 4, y2 - y1);
    for (let y = y1 + 6; y < y2 - 2; y += 12) g.rect(x + 4, y, w - 8, 4);
  };
  const barrelSprite = (g, x, y) => { // a resting barrel (decor)
    g.noStroke();
    g.fill('#a8501a'); g.rect(x, y, 32, 36);
    g.fill('#c9772c'); g.rect(x + 4, y, 8, 36);
    g.fill('#6b3010'); g.rect(x, y + 6, 32, 4); g.rect(x, y + 26, 32, 4);
    g.fill('#ffd23c'); g.rect(x + 12, y + 14, 8, 8);
  };

  registerScene({
    name: 'kong',
    seed: 1,
    voice: 'thunk',
    pipe: { line: '#46d6ff', weight: 4 },
    ball: { outline: '#000000', rim: 'rgba(255,255,255,0.45)', shine: false },

    build(M) {
      this.bg = null; // the still background is drawn once, in draw()
      this.walls = [
        M.wall(...L.g1, { label: 'girder', thickness: 14 }),
        M.wall(...L.wallR, { label: 'girder' }),
        M.wall(...L.g2a, { label: 'girder', thickness: 14 }),
        M.wall(...L.g2b, { label: 'girder', thickness: 14 }),
        M.wall(...L.shelf, { label: 'shelf', thickness: 14, friction: 0.8 }),
        M.wall(...L.g3, { label: 'girder', thickness: 14 }),
        M.wall(...L.floorL, { label: 'girder' }),
        M.wall(4, 470, 4, 525, { label: 'girder' }), // keeps the sandbag on the floor
      ];

      // spring-loaded hammer on the shelf, held back by a latch. The squeezed spring is the stored energy.
      const H = L.hammer;
      const shelfTop = L.shelf[1] - 7;
      this.shelfTop = shelfTop;
      this.hammer = M.add(Bodies.rectangle(H.x, shelfTop - H.h / 2, H.w, H.h, {
        density: H.density, label: 'hammer', friction: 0.02, frictionStatic: 0.02, restitution: 0.1,
      }));
      this.spring = M.add(Constraint.create({
        pointA: { x: H.anchorX, y: shelfTop - H.h / 2 }, bodyB: this.hammer, pointB: { x: 0, y: 0 },
        length: H.len, stiffness: H.k, damping: H.damp,
      }));
      this.latch = M.add(Constraint.create({
        pointA: { x: H.x, y: shelfTop - H.h / 2 }, bodyB: this.hammer, pointB: { x: 0, y: 0 }, length: 0, stiffness: 1,
      }));
      this.tripped = false;
      this.latched = true;
      this.latchT = -999;
      // trip plate: a sensor on girder 2. The barrel rolls over it and the latch lets go.
      const seg2 = L.plate.x >= L.g2a[2] ? L.g2a : L.g2b;
      const plateY = yOn(seg2, L.plate.x) - 7 - 18;
      M.add(Bodies.rectangle(L.plate.x, plateY, 44, 30, { isStatic: true, isSensor: true, label: 'plate' }));
      this.plateY = plateY + 18 + 7;

      // crates (dominoes) standing on the shelf
      const C = L.crates;
      this.crates = [];
      for (let i = 0; i < C.n; i++) {
        const b = Bodies.rectangle(C.x0 - i * C.pitch, shelfTop - C.h / 2, C.w, C.h, {
          density: C.density, friction: 0.3, frictionStatic: 0.5, restitution: 0, label: 'crate',
        });
        b.fell = false;
        this.crates.push(M.add(b));
      }

      // sandbag, perched on the shelf lip. When it falls it hauls the gate up.
      const B = L.bag;
      this.bag = M.add(Bodies.rectangle(B.x, shelfTop - B.h / 2, B.w, B.h, {
        density: B.density, friction: 0.05, frictionStatic: 0.05, restitution: 0, label: 'bag',
      }));
      this.bagY0 = this.bag.position.y;
      this.released = false;
      this.bagLanded = false;

      // gate on girder 3
      const G = L.gate;
      this.gateY0 = groundG3(G.x) - G.h / 2;
      this.gate = M.add(Bodies.rectangle(G.x, this.gateY0, G.w, G.h, { isStatic: true, label: 'gate' }));
      this.gateLift = 0;
      this.gateTick = 0;

      // ladder: a sensor. The one magic moment: the barrel climbs down and appears on girder 3.
      const D = L.ladder;
      M.add(Bodies.rectangle(D.x + D.w / 2, D.y + D.h / 2, D.w, D.h, { isStatic: true, isSensor: true, label: 'ladder' }));
      this.ladderT = -999;

      // Mario on a spring pad. Only the scenery can touch him, never the barrel.
      const R = L.mario;
      const mFilter = { group: 0, category: 0x0008, mask: 0x0001 | 0x0008 };
      const gy = groundG3(R.x);
      this.padY0 = gy - 4;
      this.pad = M.add(Bodies.rectangle(R.x, this.padY0, 34, 8, { density: R.padDensity, friction: 1, frictionStatic: 2, restitution: 0, label: 'pad', collisionFilter: mFilter }));
      this.mario = M.add(Bodies.rectangle(R.x, gy - 8 - 15, 20, 30, { density: R.padDensity, friction: 1, frictionStatic: 2, restitution: 0, label: 'mario', collisionFilter: mFilter }));
      Body.setInertia(this.pad, Infinity);
      Body.setInertia(this.mario, Infinity);
      this.padSpring = M.add(Constraint.create({
        pointA: { x: R.x, y: gy }, bodyB: this.pad, pointB: { x: 0, y: 0 }, length: R.padLen, stiffness: R.padK, damping: R.padDamp,
      }));
      this.padLatch = M.add(Constraint.create({
        pointA: { x: R.x, y: this.padY0 }, bodyB: this.pad, pointB: { x: 0, y: 0 }, length: 0, stiffness: 1,
      }));
      // the bell is solid for Mario's head; the barrel rolls far below it
      this.bellBody = M.add(Bodies.rectangle(L.bell.x, L.bell.y - 4, 22, 22, { isStatic: true, restitution: 0, label: 'bell' }));
      this.padGround = gy;
      this.tripped2 = false;
      this.padFree = false;
      this.jumpT = -999;
      const tripY = gy - 18;
      M.add(Bodies.rectangle(R.tripX, groundG3(R.tripX) - 18, 44, 30, { isStatic: true, isSensor: true, label: 'trip' }));
      this.trip2Y = groundG3(R.tripX);
      this.rung = false;
      this.ringT = -999;

      // feedback state (cosmetic, drawn from the same frame counter and seeded random)
      this.sparks = [];
      this.pops = [];
      this.cues = [];
      this.score = 0;
      this.kongShake = -999;
      this.plateT = -9999; // frame each plate was pressed (for the press animation)
      this.trip2T = -9999;
      this.gateOpened = false;
    },

    cleanup() {
      if (this.bg) { this.bg.remove(); this.bg = null; }
    },

    // ---------- sound and effects ----------
    cue(M, delay, midi, gain, voice) { this.cues.push({ f: M.frame + delay, midi, gain, voice }); },
    spark(x, y, colors, n, speed = 6) {
      for (let i = 0; i < n; i++) {
        const a = random(TWO_PI), s = random(speed * 0.3, speed);
        this.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, born: this.t, c: colors[i % colors.length] });
      }
    },
    pop(x, y, text, color = '#ffffff') { this.pops.push({ x, y, text, born: this.t, color }); },
    addScore(n) { this.score += n; },

    hit(M, h) {
      const l = h.label, p = constrain(h.speed / 10, 0.15, 1);
      if (l === 'ladder') {
        this.ladderT = M.frame;
        M.teleport(L.ladder.outX, L.ladder.outY, L.ladder.outVx, L.ladder.outVy);
        M.note(48, 0.5, 'whoosh');
        [72, 67, 64, 60].forEach((m, i) => this.cue(M, 2 + i * 2, m, 0.35, 'pluck'));
        this.addScore(200);
        this.pop(181, 470, '200', P.cyan);
      } else if (l === 'plate') {
        this.tripped = true; // step() lets the latch go on the next frame
        this.plateT = M.frame;
        M.note(72, 0.6, 'pluck');
        this.addScore(100);
        this.spark(h.x, h.y, ['#ffd23c', '#ffffff'], 8);
        this.pop(h.x, h.y - 20, '100', P.yellow);
      } else if (l === 'trip') {
        this.tripped2 = true;
        this.trip2T = M.frame;
        M.note(60, 0.6, 'pluck');
        this.addScore(100);
        this.spark(h.x, h.y, ['#ffd23c', '#ffffff'], 8);
      } else if (l === 'gate') {
        M.note(40, 0.3 + 0.4 * p, 'thunk');
      } else {
        M.note(36 + 2 * (Math.floor(h.x / 160) % 4), 0.25 + 0.5 * p, 'thunk');
        this.spark(h.x, h.y, ['#ff9d8a', '#ffffff', '#ff6a5c'], 4 + Math.floor(5 * p), 3 + 4 * p);
      }
    },

    // per-frame mechanics: everything that moves under the scene's own control (not the ball)
    step(M) {
      this.t = M.frame;
      const G = L.gate;
      // latch 1 lets go
      if (this.tripped && this.latched) {
        Composite.remove(M.world, this.latch);
        this.latched = false;
        this.latchT = M.frame;
        M.note(43, 0.8, 'thunk');
        this.kongShake = M.frame;
      }
      // crates: each one that tips over plays the next note up, so the cascade is a rising run
      for (let i = 0; i < this.crates.length; i++) {
        const c = this.crates[i];
        if (!c.fell && Math.abs(c.angle) > 0.5) {
          c.fell = true;
          M.note(52 + i * 1.5, 0.3, 'pluck');
          this.addScore(50);
          this.spark(c.position.x, c.position.y - 28, ['#ffd23c', '#ff7ab6', '#46d6ff'], 2, 3);
        }
      }
      // the bag has left the shelf once it is past the lip; then its fall pulls the gate up (a pulley)
      if (!this.released && this.bag.position.x < L.shelf[2] - 2 && this.bag.position.y > this.bagY0 + 6) {
        this.released = true;
        M.note(55, 0.6, 'whoosh');
      }
      if (this.released) {
        const drop = this.bag.position.y - this.bagY0;
        this.gateLift = Math.max(this.gateLift, Math.min(G.maxLift, drop * G.ratio));
        Body.setPosition(this.gate, { x: G.x, y: this.gateY0 - this.gateLift });
        if (this.gateLift - this.gateTick >= 14) { // a click for every 14 px the gate rises
          this.gateTick = this.gateLift;
          M.note(48 + this.gateTick / 8, 0.3, 'pluck');
        }
        if (this.gateLift > G.h && !this.gateOpened) {
          this.gateOpened = true;
          this.addScore(300);
          this.pop(G.x, groundG3(G.x) - 120, '300', P.yellow);
          this.spark(G.x, groundG3(G.x) - 70, ['#ffd23c', '#ffffff'], 10);
        }
      }
      if (this.released && !this.bagLanded && this.bag.position.y > L.floorL[1] - 40) {
        this.bagLanded = true;
        M.note(31, 0.8, 'thunk');
        this.spark(this.bag.position.x, L.floorL[1] - 8, ['#d8b36a', '#ffffff'], 8);
        this.addScore(200);
      }
      // ladder: hide the barrel while it climbs down
      M.ballVisible = !(M.frame - this.ladderT < L.ladder.hideFrames);
      // Mario's pad lets go when the second plate trips
      if (this.tripped2 && !this.padFree) {
        Composite.remove(M.world, this.padLatch);
        this.padFree = true;
        this.jumpT = M.frame;
        [60, 67, 72].forEach((m, i) => this.cue(M, i * 2, m, 0.45, 'pluck'));
      }
      // the spring has spent its energy a few frames after it fires: the pad is let drop back down with Mario
      if (this.padFree && this.padSpring && M.frame - this.jumpT >= 10) { Composite.remove(M.world, this.padSpring); this.padSpring = null; }
      // the bell rings when Mario's head reaches it
      if (!this.rung && this.mario.position.y - 15 < L.bell.y + 10) {
        this.rung = true;
        this.ringT = M.frame;
        M.note(84, 0.9, 'bell');
        this.cue(M, 3, 79, 0.6, 'bell');
        this.cue(M, 6, 88, 0.6, 'bell');
        this.addScore(1000);
        this.pop(L.bell.x, L.bell.y - 30, '1000', P.yellow);
        this.spark(L.bell.x, L.bell.y, ['#ffd23c', '#ffffff', '#ff7ab6'], 18, 7);
      }
      // cued notes
      this.cues = this.cues.filter((c) => {
        if (c.f > M.frame) return true;
        M.note(c.midi, c.gain, c.voice);
        return false;
      });
      // sparks
      this.sparks = this.sparks.filter((s) => M.frame - s.born < 24);
      for (const s of this.sparks) { s.x += s.vx; s.y += s.vy; s.vy += 0.5; }
      this.pops = this.pops.filter((p) => M.frame - p.born < 40);
    },

    // ---------- drawing ----------
    renderStatic(g) {
      g.background(0);
      girder(g, ...L.g1); girder(g, ...L.g2a); girder(g, ...L.g2b); girder(g, ...L.g3);
      girder(g, ...L.shelf); girder(g, ...L.floorL);
      girder(g, 56, 84, 300, 84);            // Kong's platform
      girder(g, 1050, 100, 1204, 100);       // Pauline's platform
      girder(g, 0, 706, 1184, 706);          // the bottom floor, for looks
      pillar(g, L.wallR[0], L.wallR[1], L.wallR[3]);
      // ladders: the magic one, and one from Kong's platform
      ladder(g, 164, 470, 569, 32);
      ladder(g, 236, 92, 154, 28);
      // barrel stack beside Kong
      barrelSprite(g, 214, 41); barrelSprite(g, 252, 41);
      // oil drum on the floor
      g.noStroke();
      g.fill('#2f5cff'); g.rect(22, 646, 56, 52);
      g.fill('#6c8cff'); g.rect(22, 646, 8, 52);
      g.fill('#1a2f9a'); g.rect(22, 654, 56, 4); g.rect(22, 686, 56, 4);
      g.fill('#ffffff'); g.rect(40, 664, 4, 12); g.rect(48, 664, 4, 12); g.rect(56, 664, 4, 12); g.rect(40, 664, 20, 4); g.rect(40, 672, 20, 4);
      // spring bracket behind the hammer
      g.fill('#6e6e6e'); g.rect(L.hammer.anchorX, this.shelfTop - 42, 14, 42);
      g.fill('#a8a8a8'); g.rect(L.hammer.anchorX, this.shelfTop - 42, 14, 4);
      // pulley brackets
      const sy = L.pulleyY;
      g.fill('#a8a8a8');
      g.rect(98, yOn(L.g1, 100) + 8, 4, sy - yOn(L.g1, 100) - 8);
      g.rect(L.gate.x - 2, yOn(L.g1, L.gate.x) + 8, 4, sy - yOn(L.g1, L.gate.x) - 8);
      // gate frame
      const gs = groundG3(L.gate.x);
      g.fill('#7a7a2a');
      g.rect(L.gate.x - 16, gs - 150, 6, 150); g.rect(L.gate.x + 10, gs - 150, 6, 150); g.rect(L.gate.x - 16, gs - 150, 32, 6);
      // bell bracket
      const gb = yOn(L.g2a, L.bell.x) + 8;
      g.fill('#a8a8a8'); g.rect(L.bell.x - 2, gb, 4, L.bell.y - 14 - gb);
      // Kong's platform edge and a "1" label for the pad
      g.fill('#ffffff');
    },

    drawKong(M) {
      const k = L.kong, f = Math.floor(M.frame / 14) % 2;
      const shake = M.frame - this.kongShake < 40 ? (M.frame % 2 ? 2 : -2) : 0;
      const x = k.x + shake, y = k.y - 63;          // 72 x 63 at 3 px a cell
      noStroke();
      fill('#6b2d0a'); rect(x + 18, y, 36, 21);        // head
      fill('#e8a060'); rect(x + 24, y + 6, 24, 15);    // face
      fill('#ffffff'); rect(x + 27, y + 9, 6, 6); rect(x + 39, y + 9, 6, 6);
      fill('#000000'); rect(x + 30, y + 11, 3, 4); rect(x + 39, y + 11, 3, 4);
      fill(this.released && !this.rung ? '#ff3030' : '#000000'); rect(x + 30, y + 18, 12, 3); // mouth
      fill('#6b2d0a'); rect(x + 9, y + 21, 54, 27);    // body
      fill('#e8a060'); rect(x + 21, y + 24, 30, 18);   // chest
      fill('#a8501a'); rect(x + 21, y + 33, 30, 3);
      fill('#6b2d0a');
      if (f) { rect(x, y + 6, 12, 33); rect(x + 60, y + 6, 12, 33); fill('#a8501a'); rect(x, y + 3, 12, 6); rect(x + 60, y + 3, 12, 6); }
      else { rect(x, y + 24, 12, 33); rect(x + 60, y + 24, 12, 33); fill('#a8501a'); rect(x, y + 54, 12, 6); rect(x + 60, y + 54, 12, 6); }
      fill('#6b2d0a'); rect(x + 15, y + 48, 18, 15); rect(x + 39, y + 48, 18, 15); // legs
      fill('#a8501a'); rect(x + 12, y + 60, 24, 3); rect(x + 36, y + 60, 24, 3);
    },

    draw(M) {
      this.step(M);
      if (!this.bg) { this.bg = createGraphics(SPEC.W, SPEC.H); this.bg.pixelDensity(1); this.renderStatic(this.bg); }
      image(this.bg, 0, 0);
      noStroke();

      // ----- hud -----
      textFont('monospace'); textStyle(BOLD); textSize(20); textAlign(LEFT, TOP);
      fill('#ff3030'); text('1UP', 430, 6); text('HIGH SCORE', 560, 6);
      fill('#ffffff'); text(String(this.score).padStart(6, '0'), 430, 28); text('007650', 590, 28);

      // ----- rope: bag -> pulley -> pulley -> gate -----
      const sy = L.pulleyY, G = L.gate;
      stroke('#c9a063'); strokeWeight(2);
      line(this.bag.position.x, this.bag.position.y - 18, 100, sy);
      line(100, sy, G.x, sy);
      line(G.x, sy, G.x, this.gate.position.y - G.h / 2);
      noStroke();
      for (const px of [100, G.x]) { // pulley wheels, turning with the gate
        fill('#a8a8a8'); rect(px - 8, sy - 8, 16, 16);
        fill('#4a4a4a'); rect(px - 4, sy - 4, 8, 8);
        fill('#ffffff'); const a = this.gateLift * 0.08; rect(px + Math.cos(a) * 5 - 1, sy + Math.sin(a) * 5 - 1, 3, 3);
      }

      // ----- Kong, Pauline -----
      this.drawKong(M);
      const pl = L.pauline, wave = this.rung ? Math.floor(M.frame / 8) % 2 : 0;
      spr(window, PAULINE, pl.x - 15, pl.y - 7 - 48, 3);
      if (wave) { fill(PAL.S); rect(pl.x - 24, pl.y - 7 - 48 + 12, 9, 6); }
      if (!this.rung) {
        if (Math.floor(M.frame / 10) % 2 === 0) { // blinking HELP! bubble
          fill('#ffffff'); rect(pl.x + 18, pl.y - 64, 66, 24);
          rect(pl.x + 14, pl.y - 42, 8, 6);
          fill('#000000'); textFont('monospace'); textStyle(BOLD); textSize(18); textAlign(CENTER, CENTER); text('HELP!', pl.x + 51, pl.y - 52);
        }
      } else {
        const rise = Math.min(M.frame - this.ringT, 40);
        for (let i = 0; i < 3; i++) spr(window, HEART, pl.x - 6 + (i - 1) * 20, pl.y - 70 - rise * 0.6 - i * 6, 3);
      }

      // ----- spring hammer -----
      const hm = this.hammer, hx = hm.position.x, hy = hm.position.y;
      stroke('#d0d0d0'); strokeWeight(3); noFill();
      const x0 = hx + 23, x1 = L.hammer.anchorX, n = 9;
      beginShape();
      for (let i = 0; i <= n; i++) vertex(x0 + ((x1 - x0) * i) / n, hy + (i % 2 ? 9 : -9) * (i === 0 || i === n ? 0 : 1));
      endShape();
      noStroke();
      push(); translate(hx, hy); rotate(hm.angle);
      fill('#e8403a'); rect(-23, -18, 46, 36);
      fill('#ff8a7a'); rect(-23, -18, 46, 6);
      fill('#8a1f1f'); rect(-23, 12, 46, 6);
      fill('#ffd23c'); rect(-4, -18, 8, 36);
      pop();
      // latch pin drops out of the way once released
      const dropped = this.latched ? 0 : Math.min((M.frame - this.latchT) * 4, 20);
      fill('#ffd23c'); rect(hx - 23 - 10, this.shelfTop - 22 + dropped, 6, 22);

      // ----- crates, bag, trip plates -----
      const cols = ['#ffd23c', '#ff7ab6', '#46d6ff'];
      this.crates.forEach((c, i) => {
        push(); translate(c.position.x, c.position.y); rotate(c.angle);
        fill(cols[i % 3]); rect(-3, -30, 6, 60);
        fill('#000000'); rect(-1, -26, 2, 4);
        fill('#ffffff'); rect(-3, -30, 6, 3);
        pop();
      });
      const bg2 = this.bag;
      push(); translate(bg2.position.x, bg2.position.y); rotate(bg2.angle);
      fill('#d8b36a'); rect(-15, -14, 30, 34);
      fill('#b08a44'); rect(-15, 12, 30, 8); rect(-15, -14, 4, 34);
      fill('#d8b36a'); rect(-8, -20, 16, 8);
      fill('#7a5a22'); rect(-8, -14, 16, 3);
      fill('#ffffff'); rect(-4, -2, 8, 10);
      pop();
      this.drawPlate(L.plate.x, this.plateY, M.frame - this.plateT);
      this.drawPlate(L.mario.tripX, this.trip2Y, M.frame - this.trip2T);

      // ----- gate (a cage door) -----
      const gt = this.gate.position;
      fill('#ffd23c');
      for (let i = -1; i <= 1; i++) rect(gt.x - 2 + i * 8 - 1, gt.y - G.h / 2, 4, G.h);
      fill('#c99a1c'); rect(gt.x - 14, gt.y - G.h / 2, 28, 4); rect(gt.x - 14, gt.y + G.h / 2 - 4, 28, 4);

      // ----- ladder ghost: the barrel slides down while the real one is hidden -----
      if (M.frame - this.ladderT >= 0 && M.frame - this.ladderT < L.ladder.hideFrames) {
        const u = (M.frame - this.ladderT) / L.ladder.hideFrames;
        const by = 484 + u * 80, bx = 180;
        fill('#ff5a36'); rect(bx - 16, by - 16, 32, 32);
        fill('#000000'); rect(bx - 16, by - 16, 32, 4); rect(bx - 16, by + 12, 32, 4); rect(bx - 16, by - 16, 4, 32); rect(bx + 12, by - 16, 4, 32);
        fill('#ffe8d6'); rect(bx - 12, by - 3, 24, 6);
      }

      // ----- bell and Mario -----
      const ba = this.rung ? Math.sin((M.frame - this.ringT) * 0.9) * Math.max(0, 1 - (M.frame - this.ringT) / 40) * 0.5 : 0;
      push(); translate(L.bell.x, L.bell.y - 14); rotate(ba);
      fill('#ffd23c'); rect(-10, 0, 20, 14); rect(-14, 10, 28, 8); rect(-6, -6, 12, 6);
      fill('#fff3a0'); rect(-8, 2, 4, 10);
      fill('#7a5a00'); rect(-3, 18, 6, 5);
      pop();
      // pad spring: a coil from the ground to the pad
      const pd = this.pad.position, gy = this.padGround;
      stroke('#d0d0d0'); strokeWeight(3); noFill();
      beginShape(); for (let i = 0; i <= 8; i++) vertex(pd.x + (i % 2 ? 8 : -8) * (i === 0 || i === 8 ? 0 : 1), gy + ((pd.y + 4 - gy) * i) / 8); endShape();
      noStroke();
      fill('#d0d0d0'); rect(pd.x - 17, pd.y - 4, 34, 8);
      fill('#e8403a'); rect(pd.x - 17, pd.y - 4, 34, 3);
      const mp = this.mario.position, up = this.padFree && this.mario.velocity.y < -1;
      spr(window, MARIO, mp.x - 12, mp.y - 16, 2, true);
      if (up) { fill(PAL.S); rect(mp.x - 14, mp.y - 22, 6, 8); rect(mp.x + 8, mp.y - 22, 6, 8); }

      // ----- Mario's hammer/oil-drum fire -----
      const fl = Math.floor(M.frame / 3) % 3;
      fill('#ff8a1c'); rect(34, 626 - fl * 4, 32, 20 + fl * 4);
      fill('#ffd23c'); rect(42, 632 - fl * 4, 16, 14 + fl * 4);
      fill('#ffffff'); rect(48, 638, 4, 8);

      // ----- sparks and popups -----
      for (const s of this.sparks) {
        const a = 1 - (M.frame - s.born) / 24;
        fill(red(color(s.c)), green(color(s.c)), blue(color(s.c)), 255 * a);
        rect(Math.round(s.x / 4) * 4, Math.round(s.y / 4) * 4, 4, 4);
      }
      textFont('monospace'); textStyle(BOLD); textSize(16); textAlign(CENTER, CENTER);
      for (const p of this.pops) {
        fill(p.color); text(p.text, p.x, p.y - (M.frame - p.born) * 1.2);
      }
    },

    drawPlate(x, ground, since) {
      const pressed = since >= 0 && since < 12;
      noStroke();
      fill('#ffd23c'); rect(x - 22, ground - (pressed ? 3 : 6), 44, pressed ? 3 : 6);
      fill('#000000'); rect(x - 2, ground - (pressed ? 3 : 6), 4, pressed ? 2 : 4);
    },
  });
}
