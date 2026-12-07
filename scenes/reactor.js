/* REACTOR — Eric Freeman — "Core Extraction"
 * In an abandoned nuclear lab, the ball sets off a chain that opens the core vault; on its way
 * there it is turned radioactive, the vacuum pump sucks the glowing core out, and it is rinsed clean.
 *
 * The chain: ball hits the hanging lead cask → the cask topples a row of fuel rods → the last rod
 * tips the lever → the lever trips the breaker, which cuts power to the magnetic latch → the
 * counterweight falls and spins the valve wheel → the wheel winds the chain that lifts the
 * blast door. The ball goes through the decontamination chamber, which starts the vacuum pump
 * that extracts the core; the ball comes out as a glowing radioactive sphere. The pump, still
 * running, grabs the sphere into a vortex until it overloads and blasts it back up the catwalk;
 * it rolls back down, and the rinse shower spins it clean, back to orange, before the lift.
 * (The physics ball never changes: it is hidden and drawn as the sphere for that stretch.
 * The vortex and the rinse hold are this scene's magic: they move the ball with M.teleport.)
 */
{
  // ---------- layout: the numbers you are most likely to tune ----------
  const L = {
    // the ball's route: three catwalks, zigzagging down
    catwalk1: [20, 170, 600, 215], // from the vent, down to the right
    catwalk2: [680, 330, 120, 390], // back to the left
    backstop: [30, 300, 30, 487], // turns the ball around at the far left
    catwalk3: [40, 485, 1200, 640], // the long run to the lift

    // stage 1: a lead sample cask hanging from the hoist; the ball knocks into it
    hook: { pinX: 640, pinY: 60, len: 140, r: 22 },

    // stage 2: fuel rods standing like dominoes on a shelf
    shelf: [660, 270, 870, 270],
    canisters: { x0: 690, gap: 55, count: 4, w: 12, h: 90 },

    // stage 3: a lever; the last rod lands on its left arm
    lever: { x: 960, y: 400, len: 220, tilt: 0.25 },
    tray: { x1: 690, x2: 910, y: 470, lip: 40 }, // catches the rod after it tips the lever

    // stage 4: a valve wheel held by a magnetic latch, with a counterweight on a rope
    wheel: { x: 1130, y: 230, r: 45 },
    weight: { size: 36, rope: 90 },
    breaker: { x: 1058, y: 336, w: 36, h: 28 }, // the lever's right arm rises into this

    // stage 5: the chamber door, raised as the valve wheel turns
    door: { x: 900, w: 16, h: 90, rise: 110 },
    pulley: { x: 900, y: 230 }, // the door chain runs from the wheel over this pulley

    // stage 6: the decontamination chamber, the core's vacuum tube, and the rinse shower
    chamber: { x1: 370, x2: 500, top: 405 },
    core: { x: 995, y: 470, r: 16, base: 500 }, // its cell stands on a pedestal behind the catwalk
    // the crazy part: the vortex in front of the empty core cell, and the blast that ends it
    vortex: { x: 995, y: 468, r: 34, trigger: 925, frames: 50, blow: [-2.2, 3] },
    // the rinse cycle: the sphere is caught under the shower, spun clean, then released to the lift
    rinse: { x: 1110, hold: { x: 1131, y: 598 }, frames: 55, release: [6, 0] },
    monitor: { x: 1086, y: 420, w: 98, h: 56 },

    // the opening: the lab is dark except for the ball, then the lights flicker on (frames, 30 per second)
    intro: { dark: 20, flicker: 22, fade: 8 },

    // set dressing
    lamps: [330, 800],
    hall: { x: 66, y: 42, w: 478, h: 114 }, // window into the reactor hall
    // when the vortex starts, a worker pulls the emergency plug and the blast shield drops
    plug: { x: 452, pullAt: 34, drop: 10, rise: 20 },
    // the pump's blast tears a hole in the wall behind the core vault, and something is in there
    // ...and the laser defenses inside it wake up (frames counted from the blast)
    hole: { x: 1000, y: 335, r: 100, powerUp: 20, fire: 32, boltEvery: 15 },
    // the goo in the spent-rod bin melts through onto catwalk 3 and eats it until it collapses:
    // x is where it drips through; eat is how many frames the acid takes to eat the steel
    acid: { x: 800, eat: 150 },
    // the finale: when DECON hits the floor it blows, and a chain of explosions tears through the lab
    // as the ball rides the lift out. Each: [frames after DECON blows, x, y, size]
    finale: [
      [0, 435, 545, 170],
      [4, 250, 380, 110],
      [8, 620, 470, 125],
      [12, 140, 220, 100],
      [15, 780, 300, 130],
      [19, 470, 170, 115],
      [22, 950, 560, 130],
      [26, 330, 80, 100],
      [29, 1080, 360, 120],
      [32, 700, 90, 125],
      [36, 1000, 130, 150],
    ],
    // two UFOs escape from Project Omega: when they launch (frames after the blast), where they
    // hover, and the way out (one out the left side, one up through the core's hole in the ceiling)
    ufos: [
      { at: 42, hover: [930, 296], via: [560, 40], exit: [-110, 150], sound: 'ufo1' },
      { at: 58, hover: [1062, 300], via: [1120, 110], exit: [995, -90], sound: 'ufo2' },
    ],
    // catwalk 2's watchers (drawing and sound only; none of them touch the ball)
    drone: { dockX: 588, dockY: 252, hover: 266 },
    scanner: { x: 400 },
    steamJet: { x: 215 },
    lab: { x: 470, y: 598, w: 290, h: 90 }, // basement window into the specimen lab
    credit: { x: 60, y: 592, w: 312, h: 96 },
  };

  // colours
  const C = {
    wallTop: [22, 28, 26],
    wallBottom: [40, 46, 42],
    steel: [70, 77, 73],
    steelHi: [135, 144, 137],
    steelDark: [32, 36, 34],
    rust: [138, 70, 34],
    hazard: [222, 170, 20],
    glow: [90, 255, 130],
    alarm: [255, 50, 40],
  };

  // collision groups, so each moving part touches only what it should
  const CAT = { wall: 0x0001, ball: 0x0002, can: 0x0008, hook: 0x0010, lever: 0x0020, none: 0x0040 };

  registerScene({
    name: 'reactor',
    seed: 1,
    voice: 'thunk',
    pipe: { line: '#8b958e', weight: 5 },
    ball: { outline: '#121412', rim: 'rgba(150,255,180,0.45)' },
    // lab sound effects, synthesized by assets/reactor/make_sounds.py
    samples: ['hum', 'clank', 'clunk', 'zap', 'relay', 'geiger', 'klaxon', 'pump', 'hiss', 'water', 'beep', 'bubble', 'explosion', 'blast', 'laser', 'charge', 'ufo1', 'ufo2'].map((n) => `assets/reactor/${n}.wav`),

    build(M) {
      this.log = {}; // frame numbers of each stage, for tuning
      this.released = false;
      this.vacuumAt = -1;
      this.decon = false;
      this.deconAt = -1;
      this.doorOpenAt = -1;
      this.coreGoneAt = -1;
      this.clicks = 0;
      this.criticalAt = -1; // the falling rod goes critical when it slams the lever
      this.critPos = null;
      this.binAt = -1; // ...and splashes into the spent-rod bin
      this.binPos = null;
      this.zaps = []; // lightning between rods as they knock into each other
      this.zapped = new Set();
      this.shards = []; // pieces of the exploded rod
      // the people in the reactor hall: where they are, which way they face, how far through a stride
      this.people = [
        { kind: 'hazmat', x: 150, dir: 1, gait: 0, lo: 100, hi: 250, speed: 0.9 },
        { kind: 'scientist', x: 330, dir: -1, gait: 1.5, lo: 280, hi: 400, speed: 0.7 },
        { kind: 'hazmat', x: 470, dir: -1, gait: 3, lo: 420, hi: 520, speed: 0.8 },
      ];
      this.droneState = { x: L.drone.dockX, y: L.drone.dockY, awake: false, done: false, tilt: 0 };
      this.scanAt = -1;
      this.jetAt = -1;
      this.holePts = [];
      for (let k = 0; k < 30; k++) {
        const a = (k / 30) * TWO_PI;
        this.holePts.push({ a, r: random(0.8, 1.1) * (k % 2 ? 0.9 : 1.06) });
      }
      this.cracks = [];
      for (let k = 0; k < 12; k++) {
        const a = random(TWO_PI);
        const pts = [{ x: cos(a), y: sin(a) }];
        let r = 1;
        let ang = a;
        for (let j = 0; j < 4; j++) {
          r += random(0.12, 0.3);
          ang += random(-0.25, 0.25);
          pts.push({ x: cos(ang) * r, y: sin(ang) * r });
        }
        this.cracks.push(pts);
      }
      this.rebar = [];
      for (let k = 0; k < 7; k++) this.rebar.push({ a: random(TWO_PI), len: random(14, 28), bend: random(-0.8, 0.8) });
      this.finaleAt = -1; // when DECON blows and the chain reaction starts
      this.blasts = [];
      this.dropAt = -1; // when the goo falls through onto catwalk 3
      this.collapseAt = -1; // when the left side gives way
      this.rightAt = -1; // when the right side follows
      this.bolts = [];
      this.burns = [];
      this.turretAng = undefined;
      this.plugger = -1; // which person runs for the plug
      this.pulledAt = -1;
      this.shieldDownAt = -1;
      this.shieldUpAt = -1;
      this.shieldLanded = false;
      this.signLevel = 0; // how lit the radiation sign is, 0 to 1
      this.signBeepAt = -999;
      this.fallGeiger = false;
      this.geigerAt = undefined;
      this.cableZapAt = undefined;
      this.lastMsg = undefined;
      this.rodTrail = [];
      this.shake = 0; // camera shake, set by big impacts
      this.flash = 0; // a full-screen flash when the core breaks out
      this.breachAt = -1;
      this.arcAt = -1;
      this.residue = [];
      this.steam = [];
      this.rinsed = false;
      this.rinseAt = -1;
      this.vortexAt = -1;
      this.vStart = null;
      this.blowAt = -1;
      this.washAt = -1;
      this.washStart = null;
      this.orbLast = undefined;
      this.orbRoll = 0;
      this.orbTrail = [];
      this.sparks = [];
      this.hookShake = 0;
      this.rodCool = new Map();

      // --- the ball's route ---
      this.walls = [L.catwalk1, L.catwalk2, L.backstop, L.catwalk3].map((w) => M.wall(...w, { label: 'catwalk' }));
      this.shelf = M.wall(...L.shelf, { label: 'shelf' });
      const t = L.tray;
      this.tray = [M.wall(t.x1, t.y, t.x2, t.y, { label: 'tray' }), M.wall(t.x1, t.y - t.lip, t.x1, t.y, { label: 'tray' }), M.wall(t.x2, t.y - t.lip, t.x2, t.y, { label: 'tray' })];
      const c3 = L.catwalk3;
      this.c3y = (x) => c3[1] + ((x - c3[0]) / (c3[2] - c3[0])) * (c3[3] - c3[1]) - 6; // top surface of catwalk 3

      // --- stage 1: the hook swings; it touches only the ball and the rods ---
      const k = L.hook;
      this.hook = Bodies.circle(k.pinX, k.pinY + k.len, k.r, {
        density: 0.0025, // heavy: it soaks up the ball's speed, so the ball drops instead of flying on
        frictionAir: 0.002,
        label: 'hook',
        collisionFilter: { category: CAT.hook, mask: CAT.ball | CAT.can },
      });
      M.add(this.hook);
      M.add(Constraint.create({ pointA: { x: k.pinX, y: k.pinY }, bodyB: this.hook, length: k.len, stiffness: 1 }));

      // --- stage 2: fuel rods stand on the shelf ---
      const c = L.canisters;
      const shelfTop = L.shelf[1] - 6;
      this.cans = [];
      for (let i = 0; i < c.count; i++) {
        const can = Bodies.rectangle(c.x0 + i * c.gap, shelfTop - c.h / 2, c.w, c.h, {
          density: 0.0008,
          friction: 0.1,
          frictionAir: 0.0005,
          frictionStatic: 0, // Matter's default static grip makes leaning rods cling and topple in slow motion
          label: 'rod',
          collisionFilter: { category: CAT.can, mask: CAT.wall | CAT.can | CAT.hook | CAT.lever },
        });
        can.index = i;
        this.cans.push(M.add(can));
      }

      // --- stage 3: the lever, pinned at its middle; only rods touch it ---
      const lv = L.lever;
      this.lever = Bodies.rectangle(lv.x, lv.y, lv.len, 12, {
        density: 0.0006,
        label: 'lever',
        collisionFilter: { category: CAT.lever, mask: CAT.can },
      });
      Body.setAngle(this.lever, lv.tilt);
      M.add(this.lever);
      M.pin(this.lever, lv.x, lv.y);

      // --- stage 4: the valve wheel, locked by a latch, with a counterweight hanging from its rim ---
      const wh = L.wheel;
      const off = { category: CAT.none, mask: 0 }; // touches nothing; only the rope and pins move it
      this.wheel = Bodies.circle(wh.x, wh.y, wh.r, { density: 0.001, frictionAir: 0.02, collisionFilter: off });
      M.add(this.wheel);
      M.pin(this.wheel, wh.x, wh.y);
      const wt = L.weight;
      this.weight = Bodies.rectangle(wh.x + wh.r, wh.y + wt.rope, wt.size, wt.size, {
        density: 0.004,
        frictionAir: 0.01,
        collisionFilter: off,
      });
      M.add(this.weight);
      M.add(Constraint.create({ bodyA: this.wheel, pointA: { x: wh.r, y: 0 }, bodyB: this.weight, length: wt.rope, stiffness: 0.9 }));
      this.latch = M.add(Constraint.create({ bodyA: this.wheel, pointA: { x: 0, y: -wh.r }, pointB: { x: wh.x, y: wh.y - wh.r }, length: 0, stiffness: 1 }));

      // --- stage 5: the chamber door, a static gate across catwalk 3 ---
      const d = L.door;
      this.doorBottom = this.c3y(d.x);
      this.door = Bodies.rectangle(d.x, this.doorBottom - d.h / 2, d.w, d.h, { isStatic: true, label: 'door' });
      M.add(this.door);

      // --- stage 6: a sensor inside the chamber ---
      const ch = L.chamber;
      const midX = (ch.x1 + ch.x2) / 2;
      this.chamberSensor = Bodies.rectangle(midX, (ch.top + this.c3y(midX)) / 2, ch.x2 - ch.x1, this.c3y(midX) - ch.top, {
        isStatic: true,
        isSensor: true,
        label: 'chamber',
      });
      M.add(this.chamberSensor);
      this.coreY = L.core.y;
      this.coreV = 0;

      // the rods clatter against each other, the shelf, the lever and the tray
      Events.on(M.engine, 'collisionStart', (e) => {
        for (const pair of e.pairs) {
          for (const [a, b] of [[pair.bodyA, pair.bodyB], [pair.bodyB, pair.bodyA]]) {
            if (a.label !== 'rod' || b.label === 'ball') continue;
            const s0 = pair.collision.supports && pair.collision.supports[0];
            const hx = s0 ? s0.x : a.position.x;
            const hy = s0 ? s0.y : a.position.y;
            // the last rod is the plutonium: these effects are only light and sound, the physics is untouched
            const plutonium = a.index === this.cans.length - 1;
            if (plutonium && b.label === 'lever' && this.criticalAt < 0) this.goCritical(M, hx, hy);
            if (plutonium && b.label === 'tray' && this.binAt < 0) this.splashBin(M, hx, hy);
            // one zap the first time each rod strikes the next one
            const pairKey = min(a.index, b.index) + '-' + max(a.index, b.index);
            if (b.label === 'rod' && !this.zapped.has(pairKey)) {
              this.zapped.add(pairKey);
              this.zaps.push({ a, b, born: M.frame });
              this.sfx(M, 'zap', 0.3);
            }
            const last = this.rodCool.get(a.id);
            if (last !== undefined && M.frame - last < 10) continue;
            this.rodCool.set(a.id, M.frame);
            const s = pair.collision.supports && pair.collision.supports[0];
            const x = s ? s.x : a.position.x;
            const y = s ? s.y : a.position.y;
            if (b.label === 'lever') {
              M.note(45, 0.55, 'thunk');
              this.shake = max(this.shake, 2);
            }
            else {
              M.note(76 + a.index * 2, 0.12, 'bell');
            }
            this.burst(x, y, C.glow, 5, 3);
          }
        }
      });

      // set dressing: things that drift but never touch the ball
      this.motes = [];
      for (let i = 0; i < 40; i++) this.motes.push({ x: random(SPEC.W), y: random(SPEC.H), s: random(1, 2.6), p: random(1000) });
      this.bg = this.paintBackground();
      this.vignette = this.paintVignette();
      this.paintCatwalk3();
    },

    cleanup() {
      if (this.bg) this.bg.remove();
      if (this.vignette) this.vignette.remove();
      if (this.front) this.front.remove();
      if (this.c3L) this.c3L.remove();
      if (this.c3R) this.c3R.remove();
      this.front = null;
      this.c3L = null;
      this.c3R = null;
      this.bg = null;
      this.vignette = null;
    },

    hit(M, h) {
      const power = constrain(h.speed / 9, 0.15, 1);
      if (h.label === 'hook') {
        if (this.log.hook === undefined) this.log.hook = M.frame;
        M.note(40, 0.4 + 0.5 * power, 'thunk');
        this.sfx(M, 'clank', 0.35 + 0.5 * power); // the clang of iron
        this.hookShake = 1;
        this.shake = max(this.shake, 4 * power);
        this.burst(h.x, h.y, [255, 190, 90], 10 + 14 * power, 6);
      } else if (h.label === 'catwalk') {
        M.note(36 + floor(random(3)) * 2, 0.25 + 0.5 * power, 'thunk');
        if (power > 0.4) this.sfx(M, 'clank', 0.25 * power);
        this.burst(h.x, h.y, [150, 150, 140], 4 + 10 * power, 3); // dust off the grating
      } else if (h.label === 'chamber' && this.vacuumAt < 0) {
        // the ball is sealed inside: gas, then the pump
        this.vacuumAt = M.frame;
        this.deconAt = M.frame;
        this.log.chamber = M.frame;
        this.sfx(M, 'hiss', 0.6);
        this.shake = max(this.shake, 2);
      }
    },

    burst(x, y, col, n, speed) {
      for (let i = 0; i < n; i++) {
        const a = random(TWO_PI);
        const v = random(0.5, 1) * speed;
        this.sparks.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - 1, col, life: 1, size: random(2, 4) });
      }
    },

    /* Play one of the lab sound files. */
    sfx(M, name, volume) {
      M.sample(`assets/reactor/${name}.wav`, volume);
    },

    isBlownUp(rod) {
      return this.criticalAt >= 0 && rod.index === this.cans.length - 1;
    },

    /* The plutonium rod slams the lever, goes critical, and explodes. */
    goCritical(M, x, y) {
      this.criticalAt = M.frame;
      this.critPos = { x, y };
      this.log.critical = M.frame;
      this.flash = max(this.flash, 0.55);
      this.shake = max(this.shake, 7);
      M.note(76, 0.3, 'bell');
      M.note(83, 0.25, 'bell');
      this.burst(x, y, C.glow, 40, 9);
      this.burst(x, y, [230, 255, 235], 20, 6);
      this.burst(x, y, [255, 170, 60], 50, 12); // fire
      this.puff(x, y, 10, C.glow, 24);
      this.puff(x, y, 18, [60, 60, 56], 36); // smoke
      // the explosion: everything here is light and sound, so the timing cannot change
      this.flash = max(this.flash, 0.9);
      this.shake = 13;
      this.sfx(M, 'explosion', 0.9);
      M.note(28, 0.7, 'thunk');
      // shrapnel: pieces of the rod spinning across the lab
      for (let i = 0; i < 14; i++) {
        const a = random(PI + 0.2, TWO_PI + 0.6);
        const v = random(5, 14);
        this.shards.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - 2, a: random(TWO_PI), va: random(-0.5, 0.5), len: random(8, 20), born: M.frame });
      }
    },

    /* ...and lands in the spent-rod bin with a splash of glowing goo. */
    splashBin(M, x, y) {
      this.binAt = M.frame;
      this.binPos = { x, y };
      M.note(40, 0.4, 'thunk');
      this.sfx(M, 'bubble', 0.5);
      for (let i = 0; i < 26; i++) {
        const a = random(PI + 0.3, TWO_PI - 0.3); // upwards, out of the bin
        const v = random(3, 8);
        this.sparks.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, col: C.glow, life: 1, size: random(4, 8), decay: 0.025 });
      }
      this.puff(x, y, 8, C.glow, 20);
    },

    // soft clouds that rise and spread: steam, gas, smoke
    puff(x, y, n, col, size = 18) {
      for (let i = 0; i < n; i++) {
        this.steam.push({ x: x + random(-8, 8), y: y + random(-6, 6), vx: random(-1.2, 1.2), vy: random(-2, -0.6), r: size * random(0.6, 1.2), col, life: 1 });
      }
    },

    // additive light: a soft radial glow that brightens whatever is under it
    glow(x, y, r, col, a) {
      const ctx = drawingContext;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${a})`);
      g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    },

    /* ---------- every frame: run the mechanisms, then draw ---------- */
    draw(M) {
      this.runMechanisms(M);

      // camera shake: the room jolts on big impacts (the ball and pipes are drawn steady)
      this.shake *= 0.86;
      const sx = this.shake > 0.2 ? random(-1, 1) * this.shake : 0;
      const sy = this.shake > 0.2 ? random(-1, 1) * this.shake : 0;
      background(...C.wallTop);
      push();
      translate(sx, sy);
      image(this.bg, 0, 0);
      this.drawHall(M);
      this.drawSpecimens(M);
      this.drawHole(M);
      image(this.front, 0, 0);
      this.drawCatwalk3(M);
      this.drawAcid(M);
      this.drawFog(M, 0);
      this.drawLights(M);
      this.drawResidue(M);
      this.drawScorch(M);
      this.drawCable(M);
      this.drawScanner(M);
      this.drawSteamJet(M);
      this.drawCoreTube(M);
      this.drawChains(M);
      this.drawLever();
      this.drawHook(M);
      this.drawRods(M);
      this.drawWheel(M);
      this.drawArc(M);
      this.drawVortex(M);
      if (this.finaleAt < 0) this.withLeftDrop(M, () => this.drawChamber(M)); // DECON rides the left side down
      this.drawMonitor(M);
      this.drawDrone(M);
      this.drawShower(M);
      this.drawLasers(M);
      this.drawSteam();
      this.drawSparks();
      this.drawUfos(M);
      this.drawFinale(M);
      this.drawFog(M, 1);
      this.drawGlows(M);
      this.drawPlutonium(M);
      this.drawAlarm(M);
      this.drawMotes(M);
      pop();
      image(this.vignette, 0, 0);
      // the sign is backlit, so it shines through the blackout and the shadows
      push();
      translate(sx, sy);
      this.drawSign(M);
      pop();
      this.drawBreach(M);
      this.drawOrb(M);
    },

    /* The machine calls this after draw() and before the ball, so the darkness covers the
     * whole lab, pipes included, but never the ball. */
    drawPipes(M) {
      drawPipes(this.pipe);
      this.drawPowerUp(M);
    },

    /* The opening: pitch dark but for the ball, then the lights stutter on. */
    darkness(f) {
      const I = L.intro;
      if (f < I.dark) return 1;
      const t = f - I.dark;
      if (t < I.flicker) {
        // a fixed stutter, so every run looks the same: 1 = dark, lower = a flash of light
        const pattern = [0.2, 1, 1, 1, 0.5, 1, 1, 0.1, 0.1, 1, 1, 1, 1, 0.35, 1, 0.05, 0.05, 0.6, 0.05, 0.05, 0.3, 0.05];
        return pattern[t % pattern.length];
      }
      return max(0, 0.05 * (1 - (t - I.flicker) / I.fade));
    },

    drawPowerUp(M) {
      const I = L.intro;
      const f = M.frame;
      if (f > I.dark + I.flicker + I.fade) return;
      // sounds: the breaker clunks, relays chatter through the flicker, then the lights hum on
      if (M.state === 'run') {
        if (f === 0) M.fadeMusic(0.12, 0.2);
        if (f === I.dark) this.sfx(M, 'clunk', 0.7);
        if (f === I.dark + 7 || f === I.dark + 15) this.sfx(M, 'relay', 0.45);
        if (f === I.dark + I.flicker) {
          this.sfx(M, 'hum', 0.5);
          M.fadeMusic(SPEC.MUSIC_VOLUME, 1.2);
        }
      }
      const d = this.darkness(f);
      if (d <= 0) return;
      const ctx = drawingContext;
      const a = 0.97 * d;
      // a small pool of light around the ball, so it is the one thing you can see
      const r = 70;
      const g = ctx.createRadialGradient(M.x, M.y, 0, M.x, M.y, r);
      g.addColorStop(0, `rgba(0,0,0,${a * 0.35})`);
      g.addColorStop(0.45, `rgba(0,0,0,${a * 0.75})`);
      g.addColorStop(1, `rgba(0,0,0,${a})`);
      ctx.save();
      ctx.fillStyle = g;
      ctx.fillRect(-20, -20, SPEC.W + 40, SPEC.H + 40);
      // the ball's own warm glow on the darkness
      ctx.globalCompositeOperation = 'lighter';
      const o = ctx.createRadialGradient(M.x, M.y, 0, M.x, M.y, 60);
      o.addColorStop(0, `rgba(255,110,60,${0.35 * d})`);
      o.addColorStop(1, 'rgba(255,110,60,0)');
      ctx.fillStyle = o;
      ctx.fillRect(M.x - 60, M.y - 60, 120, 120);
      ctx.restore();
    },

    /* Every glowing thing lights up its surroundings. */
    drawGlows(M) {
      blendMode(ADD);
      const g = C.glow;
      const pulse = 0.8 + 0.2 * sin(M.frame * 0.2);
      for (const rod of this.cans) {
        if (this.isBlownUp(rod)) continue;
        const tip = { x: rod.position.x + sin(rod.angle) * 42, y: rod.position.y - cos(rod.angle) * 42 };
        this.glow(tip.x, tip.y, 46, g, 0.22 * pulse);
      }
      if (this.coreGoneAt < 0) this.glow(L.core.x, this.coreY, 150, g, 0.35 * pulse);
      // the puddles
      for (const x of [470, 1020]) this.glow(x, 700, 120, g, 0.12 * pulse);
      // the porthole while the gas is in
      if (this.deconAt >= 0) {
        const f = M.frame - this.deconAt;
        const fade = f < 50 ? 1 : max(0, 1 - (f - 50) / 60);
        this.glow((L.chamber.x1 + L.chamber.x2) / 2, L.chamber.top + 46, 130, g, 0.4 * fade);
      }
      // the sphere lights the room as it rolls
      if (this.decon && !this.rinsed && M.state === 'run') this.glow(M.x, M.y, 170, g, 0.4 * pulse * (1 - this.washProgress(M)));
      // the hidden room glows through the hole
      if (this.blowAt >= 0) {
        const o = constrain((M.frame - this.blowAt - 10) / 30, 0, 1);
        this.glow(L.hole.x, L.hole.y, 200, [255, 40, 60], 0.18 * o * pulse);
        this.glow(L.hole.x, L.hole.y, 150, [170, 80, 255], 0.12 * o);
      }
      // the vortex lights everything up
      if (this.vortexAt >= 0 && this.blowAt < 0) this.glow(L.vortex.x, L.vortex.y, 260, g, 0.45);
      // the magnetic latch while it is powered
      if (!this.released) this.glow(L.wheel.x, L.wheel.y - L.wheel.r - 8, 50, [120, 190, 255], 0.3);
      // the monitor
      this.glow(L.monitor.x + L.monitor.w / 2, L.monitor.y + L.monitor.h / 2, 90, g, 0.12);
      blendMode(BLEND);
    },

    /* ---------- the blast hole and what it exposes: Project Omega ---------- */

    // how far the hole has torn open, 0 to 1
    holeOpen(M) {
      if (this.blowAt < 0) return 0;
      const t = constrain((M.frame - this.blowAt) / 6, 0, 1);
      return 1 - pow(1 - t, 3);
    },

    holePath(scale) {
      const H = L.hole;
      return this.holePts.map((p) => ({ x: H.x + cos(p.a) * H.r * p.r * scale, y: H.y + sin(p.a) * H.r * p.r * scale * 0.92 }));
    },

    // how powered the laser turret is, 0 to 1: it charges, fires until it's all clear, then powers down
    laserPower(M) {
      if (this.blowAt < 0) return 0;
      const f = M.frame - this.blowAt;
      let p = constrain((f - L.hole.powerUp) / (L.hole.fire - L.hole.powerUp), 0, 1);
      if (this.rinsed) p *= constrain(1 - (M.frame - this.rinsedAt) / 12, 0, 1);
      return p;
    },

    // the turret only shoots once fully charged, and stops at the rinse
    lasersFiring(M) {
      return this.blowAt >= 0 && M.frame - this.blowAt >= L.hole.fire && !this.rinsed;
    },

    // where a beam from (ox, oy) heading along (dx, dy) first hits a catwalk, wall, floor or ceiling
    castRay(ox, oy, dx, dy) {
      let best = 2000;
      const segs = [L.catwalk1, L.catwalk2, L.catwalk3, L.backstop, L.shelf, [L.tray.x1, L.tray.y, L.tray.x2, L.tray.y]];
      for (const [x1, y1, x2, y2] of segs) {
        const ex = x2 - x1;
        const ey = y2 - y1;
        const den = dx * ey - dy * ex;
        if (abs(den) < 1e-6) continue;
        const t = ((x1 - ox) * ey - (y1 - oy) * ex) / den;
        const u = ((x1 - ox) * dy - (y1 - oy) * dx) / den;
        if (t > 30 && u >= 0 && u <= 1) best = min(best, t);
      }
      if (dy > 0) best = min(best, (696 - oy) / dy);
      if (dy < 0) best = min(best, (8 - oy) / dy);
      if (dx < 0) best = min(best, (0 - ox) / dx);
      if (dx > 0) best = min(best, (1205 - ox) / dx);
      return { x: ox + dx * best, y: oy + dy * best, d: best };
    },

    drawHole(M) {
      const open = this.holeOpen(M);
      if (open <= 0) return;
      const H = L.hole;
      const f = M.frame - this.blowAt;
      const pts = this.holePath(open);
      // cracks spidering out across the wall
      stroke(10, 10, 8, 200);
      strokeWeight(2);
      noFill();
      for (const c of this.cracks) {
        beginShape();
        for (const p of c) vertex(H.x + p.x * H.r * open, H.y + p.y * H.r * open * 0.92);
        endShape();
      }
      noStroke();
      // the hidden room, clipped to the hole
      const ctx = drawingContext;
      ctx.save();
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.clip();
      const grad = ctx.createRadialGradient(H.x, H.y, 10, H.x, H.y, H.r * 1.2);
      grad.addColorStop(0, '#2a1440');
      grad.addColorStop(1, '#060309');
      ctx.fillStyle = grad;
      ctx.fillRect(H.x - H.r * 1.3, H.y - H.r * 1.3, H.r * 2.6, H.r * 2.6);
      // its back wall and a stencil nobody was meant to read
      stroke(90, 50, 130, 70);
      strokeWeight(1);
      for (let x = H.x - 120; x < H.x + 120; x += 30) line(x, H.y - 120, x, H.y + 120);
      noStroke();
      const lit = constrain((f - 10) / 30, 0, 1);
      fill(170, 120, 220, 170 * lit);
      textFont('Courier New');
      textStyle(BOLD);
      textAlign(CENTER, CENTER);
      textSize(17);
      text('PROJECT \u03A9', H.x, H.y - 62);
      fill(255, 70, 60, 200 * lit);
      textSize(9);
      text('DO NOT OPEN', H.x, H.y - 48);
      // the laser turret: a heavy housing, a head that swivels to track the ball, three lenses
      const pw = this.laserPower(M);
      const tx = H.x;
      const ty = H.y + 10;
      const want = atan2(M.y - ty, M.x - tx);
      this.turretAng = this.turretAng === undefined ? want : this.turretAng + (want - this.turretAng) * 0.2;
      fill(30, 22, 40);
      rect(tx - 14, ty, 28, 70); // mount
      fill(52, 46, 62);
      circle(tx, ty, 74);
      fill(70, 62, 82);
      arc(tx, ty, 74, 74, PI + 0.4, TWO_PI - 0.4);
      push();
      translate(tx, ty);
      rotate(this.turretAng);
      fill(40, 36, 50);
      rect(0, -20, 46, 40, 6);
      for (const oy of [-12, 0, 12]) {
        fill(20);
        rect(40, oy - 5, 14, 10, 2);
        fill(255, 40 + 120 * (1 - pw), 40, 90 + 165 * pw);
        circle(54, oy, 8);
      }
      pop();
      if (pw > 0) {
        blendMode(ADD);
        this.glow(tx + cos(this.turretAng) * 54, ty + sin(this.turretAng) * 54, 60 * pw + 10, [255, 50, 60], 0.6 * pw);
        blendMode(BLEND);
      }
      // the charging whine
      if (f === L.hole.powerUp) this.sfx(M, 'charge', 0.6);
      ctx.restore();
      // the broken rim and bent rebar
      noFill();
      stroke(40, 42, 38);
      strokeWeight(9);
      beginShape();
      for (const p of pts) vertex(p.x, p.y);
      endShape(CLOSE);
      stroke(110, 112, 104);
      strokeWeight(3);
      beginShape();
      for (const p of pts) vertex(p.x, p.y);
      endShape(CLOSE);
      stroke(140, 80, 40);
      strokeWeight(2.5);
      for (const rb of this.rebar) {
        const r0 = H.r * 0.95 * open;
        const sx = H.x + cos(rb.a) * r0;
        const sy = H.y + sin(rb.a) * r0 * 0.92;
        const mx = sx - cos(rb.a) * rb.len * 0.5;
        const my = sy - sin(rb.a) * rb.len * 0.5;
        line(sx, sy, mx, my);
        line(mx, my, mx - cos(rb.a + rb.bend) * rb.len * 0.5, my - sin(rb.a + rb.bend) * rb.len * 0.5);
      }
      noStroke();
    },

    /* ---------- the acid, and the collapse of catwalk 3 ---------- */

    // catwalk 3's top line (its centre line) at x
    c3line(x) {
      const [x1, y1, x2, y2] = L.catwalk3;
      return y1 + ((x - x1) / (x2 - x1)) * (y2 - y1);
    },

    // catwalk 3 in two pieces, split where the acid will eat through, each on its own layer
    paintCatwalk3() {
      const S = SPEC;
      const make = (x1, x2) => {
        const g = createGraphics(S.W, S.H);
        g.pixelDensity(1);
        for (let x = 110; x < 1180; x += 210) {
          if (x < x1 || x >= x2) continue;
          const y = this.c3y(x) + 12;
          g.noStroke();
          g.fill(...C.steelDark);
          g.rect(x - 5, y, 10, 696 - y);
          g.fill(...C.steel);
          g.rect(x - 5, y, 3, 696 - y);
        }
        this.paintBeam(g, { x1, y1: this.c3line(x1), x2, y2: this.c3line(x2) }, false);
        return g;
      };
      this.c3L = make(L.catwalk3[0], L.acid.x);
      this.c3R = make(L.acid.x, L.catwalk3[2]);
    },

    // how far the left piece has fallen: it drops, tips toward the broken end, and bounces
    leftDrop(M) {
      // scheduled when the goo lands, but nothing moves until the acid has eaten through
      if (this.collapseAt < 0 || M.frame < this.collapseAt) return null;
      const t = M.frame - this.collapseAt;
      const land = 11;
      let k = t < land ? (t / land) ** 2 : 1 - 0.08 * exp(-(t - land) * 0.35) * abs(sin((t - land) * 0.9));
      return { dy: 72 * k, rot: 0.04 * k, px: L.catwalk3[0], py: L.catwalk3[1] };
    },

    // the right piece swings down around its far end, once the ball is safely in the lift
    rightDrop(M) {
      if (this.rightAt < 0 || M.frame < this.rightAt) return null;
      const t = M.frame - this.rightAt;
      const land = 12;
      let k = t < land ? (t / land) ** 2 : 1 - 0.1 * exp(-(t - land) * 0.35) * abs(sin((t - land) * 0.9));
      return { dy: 0, rot: -0.24 * k, px: L.catwalk3[2], py: L.catwalk3[3] };
    },

    applyDrop(d) {
      translate(0, d.dy);
      translate(d.px, d.py);
      rotate(d.rot);
      translate(-d.px, -d.py);
    },

    withLeftDrop(M, paint) {
      const d = this.leftDrop(M);
      push();
      if (d) this.applyDrop(d);
      paint();
      pop();
    },

    drawCatwalk3(M) {
      // the right side gives way the moment the ball is in the lift
      if (this.collapseAt >= 0 && this.rightAt < 0 && M.state !== 'run') {
        this.rightAt = M.frame;
        this.log.rightCollapse = M.frame;
        this.sfx(M, 'clank', 0.7);
        this.shake = max(this.shake, 5);
      }
      const ctx = drawingContext;
      for (const [layer, d] of [[this.c3L, this.leftDrop(M)], [this.c3R, this.rightDrop(M)]]) {
        if (!d) {
          image(layer, 0, 0);
          continue;
        }
        // once it falls, anything below the floor is hidden: the posts crumple into it
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, SPEC.W, 697);
        ctx.clip();
        push();
        this.applyDrop(d);
        image(layer, 0, 0);
        pop();
        ctx.restore();
      }
      // landing: dust all along the fallen piece
      if (this.collapseAt >= 0 && M.frame - this.collapseAt === 11) {
        this.finaleAt = M.frame; // ...and DECON blows
        this.log.finale = M.frame;
        this.sfx(M, 'klaxon', 0.5);
        this.sfx(M, 'clunk', 0.9);
        this.shake = max(this.shake, 9);
        for (let x = 60; x < L.acid.x; x += 40) this.puff(x, 680, 2, [120, 118, 108], 30);
      }
      if (this.rightAt >= 0 && M.frame - this.rightAt === 12) {
        this.sfx(M, 'clunk', 0.8);
        this.shake = max(this.shake, 7);
        this.puff(L.acid.x + 30, 680, 8, [120, 118, 108], 30);
      }
    },

    /* The goo eats through the bin, drips onto catwalk 3, and eats that too. */
    drawAcid(M) {
      const A = L.acid;
      const binY = L.tray.y + 6;
      const deck = this.c3line(A.x) - 6;
      // it falls just after the ball has rolled under the bin
      if (this.binAt >= 0 && this.dropAt < 0 && M.state === 'run' && M.x > L.tray.x2 + 20 && M.y > L.core.base) {
        this.dropAt = M.frame;
        this.collapseAt = M.frame + A.eat;
        this.log.acid = M.frame;
      }
      if (this.collapseAt >= 0 && M.frame === this.collapseAt) {
        this.log.collapse = M.frame;
        this.sfx(M, 'explosion', 0.6);
        this.sfx(M, 'clank', 0.8);
        this.shake = max(this.shake, 6);
        this.burst(A.x, deck, [255, 170, 60], 30, 7);
        this.burst(A.x, deck, C.glow, 20, 6);
      }
      if (this.binAt < 0) return;
      const f = this.dropAt >= 0 ? M.frame - this.dropAt : -1;
      noStroke();
      // the bin's floor glowing where the goo is melting it, then a hole
      const melt = f < 0 ? constrain((M.frame - this.binAt) / 110, 0, 1) : 1;
      blendMode(ADD);
      this.glow(A.x, binY, 30 + 20 * melt, [255, 140, 40], 0.4 * melt);
      blendMode(BLEND);
      if (f >= 0) {
        fill(20, 30, 20);
        ellipse(A.x, binY, 26, 7);
        fill(...C.glow, 200);
        ellipse(A.x, binY, 18, 4);
      }
      if (f < 0) return;
      // blobs falling from the bin to the catwalk
      if (f < 22) {
        for (let k = 0; k < 3; k++) {
          const t = constrain((f - k * 4) / 14, 0, 1);
          if (t <= 0 || t >= 1) continue;
          fill(...C.glow);
          ellipse(A.x + (k - 1) * 4, lerp(binY, deck, t * t), 9, 13);
        }
      }
      if (f === 14) {
        this.sfx(M, 'hiss', 0.55);
        this.sfx(M, 'bubble', 0.35);
        this.burst(A.x, deck, C.glow, 14, 4);
      }
      // a thin stream keeps dribbling down
      if (f >= 14 && f < A.eat) {
        stroke(...C.glow, 160);
        strokeWeight(2);
        line(A.x, binY, A.x + sin(M.frame * 0.3) * 2, deck);
        noStroke();
      }
      // the acid puddle eating the steel, until it gives way
      if (f >= 14 && f < A.eat) {
        const eat = (f - 14) / (A.eat - 14);
        const w = 18 + 50 * min(1, eat * 1.5);
        blendMode(ADD);
        this.glow(A.x, deck, w * 1.4, [255, 120, 30], 0.35 + 0.4 * eat); // red-hot steel
        this.glow(A.x, deck, w, C.glow, 0.4);
        blendMode(BLEND);
        fill(...C.glow, 220);
        ellipse(A.x, deck - 2, w, 6);
        // cracks spreading through the beam
        stroke(20, 16, 10, 220);
        strokeWeight(1.5);
        for (let k = 0; k < 4; k++) {
          const dir = k % 2 ? 1 : -1;
          const len = (12 + k * 6) * eat * 2;
          line(A.x + dir * 6, deck + 2, A.x + dir * len, deck + 6 + (k % 3) * 2);
        }
        noStroke();
        // bubbles, sizzling smoke, and drips through to the floor
        if (M.frame % 3 === 0) this.puff(A.x + random(-w / 2, w / 2), deck - 4, 1, [90, 110, 90], 12);
        if (M.frame % 9 === 0) this.burst(A.x + random(-w / 3, w / 3), deck, [255, 200, 90], 2, 3);
        if (eat > 0.3 && M.frame % 7 === 0) this.sparks.push({ x: A.x + random(-10, 10), y: deck + 8, vx: 0, vy: 2, col: C.glow, life: 1, size: 5, decay: 0.03 });
        if (f % 24 === 0) this.sfx(M, 'bubble', 0.2);
      }
      // the glowing puddle that collects on the floor below
      if (f > 40) {
        const pw = min(90, (f - 40) * 0.8);
        fill(...C.glow, 150);
        ellipse(A.x, 694, pw, 6);
        blendMode(ADD);
        this.glow(A.x, 692, pw, C.glow, 0.3);
        blendMode(BLEND);
      }
    },

    /* ---------- the finale: the whole lab goes up as the ball escapes ---------- */
    drawFinale(M) {
      if (this.finaleAt < 0) return;
      const f = M.frame - this.finaleAt;
      // set off each explosion in the chain when its time comes
      L.finale.forEach(([at, x, y, size], i) => {
        if (f !== at) return;
        this.blasts.push({ x, y, size, born: M.frame });
        this.sfx(M, ['explosion', 'blast', 'explosion', 'clunk'][i % 4], i === 0 ? 1 : 0.75);
        if (i % 3 === 1) this.sfx(M, 'clank', 0.5);
        this.flash = max(this.flash, i === 0 ? 1 : 0.45);
        this.shake = max(this.shake, i === 0 ? 14 : 9);
        this.burst(x, y, [255, 200, 90], 30, 10);
        this.burst(x, y, [255, 110, 40], 24, 7);
        for (let k = 0; k < 14; k++) {
          const a = random(TWO_PI);
          const v = random(4, 12);
          this.sparks.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - 3, col: [80, 78, 72], life: 1, size: random(4, 10), decay: 0.014 }); // debris
        }
        this.puff(x, y, 14, [50, 46, 44], size * 0.35); // black smoke
      });
      // the room glows orange, more and more
      noStroke();
      const heat = min(1, f / 20);
      fill(255, 110, 30, (34 + 14 * sin(M.frame * 0.5)) * heat);
      rect(-20, -20, SPEC.W + 40, SPEC.H + 40);
      blendMode(ADD);
      for (const b of this.blasts) {
        const a = M.frame - b.born;
        // the fireball: white core, yellow, then orange and red as it grows and fades
        const grow = 1 - exp(-a / 4);
        const fade = max(0, 1 - a / 26);
        if (fade > 0) {
          this.glow(b.x, b.y, b.size * (0.6 + 1.2 * grow), [255, 90, 20], 0.8 * fade);
          this.glow(b.x, b.y - a, b.size * (0.4 + 0.8 * grow), [255, 200, 60], 0.9 * fade);
          this.glow(b.x, b.y - a * 1.4, b.size * 0.45 * (1 - grow * 0.5), [255, 250, 230], 0.95 * fade);
        }
        // then it keeps burning
        const flick = 0.7 + 0.3 * noise(b.x * 0.01, M.frame * 0.3);
        this.glow(b.x, b.y, b.size * 0.55, [255, 120, 30], 0.35 * flick * min(1, a / 6));
      }
      blendMode(BLEND);
      // flames licking up where each blast hit
      for (const b of this.blasts) {
        const a = M.frame - b.born;
        if (a < 4) continue;
        for (let k = 0; k < 5; k++) {
          const fx = b.x + (k - 2) * b.size * 0.14;
          const h = b.size * (0.25 + 0.35 * noise(k * 3.1 + b.x * 0.02, M.frame * 0.25));
          fill(255, 140 + 60 * (k % 2), 30, 200);
          triangle(fx - 9, b.y + 10, fx + 9, b.y + 10, fx + sin(M.frame * 0.4 + k) * 4, b.y + 10 - h);
          fill(255, 230, 120, 210);
          triangle(fx - 4, b.y + 10, fx + 4, b.y + 10, fx, b.y + 10 - h * 0.55);
        }
        if (a % 5 === 0) this.puff(b.x, b.y - 10, 1, [45, 42, 40], 24); // smoke off the fires
      }
      // shockwave rings
      noFill();
      for (const b of this.blasts) {
        const a = M.frame - b.born;
        if (a > 14) continue;
        stroke(255, 230, 190, 200 * (1 - a / 14));
        strokeWeight(5 * (1 - a / 14) + 1);
        circle(b.x, b.y, a * b.size * 0.25);
      }
      noStroke();
    },

    /* Where a UFO is at a given moment, or null if it isn't out (yet, or any more). */
    ufoAt(M, u) {
      if (this.blowAt < 0) return null;
      const f = M.frame - this.blowAt - u.at;
      if (f < 0 || f > 62) return null;
      const H = L.hole;
      const ease = (t) => 1 - pow(1 - t, 3);
      if (f < 16) {
        // rising out of the dark room, growing as it comes forward
        const t = ease(f / 16);
        return { x: lerp(H.x, u.hover[0], t), y: lerp(H.y + 10, u.hover[1], t), s: lerp(0.25, 1, t), tilt: 0, f };
      }
      if (f < 30) {
        // a moment's hover, wobbling, getting its bearings
        return { x: u.hover[0] + sin(f * 0.6) * 3, y: u.hover[1] + sin(f * 0.9) * 4, s: 1, tilt: sin(f * 0.7) * 0.15, f };
      }
      // then it bolts: a curve that speeds up as it goes
      const t = pow((f - 30) / 32, 2);
      const q = 1 - t;
      const x = q * q * u.hover[0] + 2 * q * t * u.via[0] + t * t * u.exit[0];
      const y = q * q * u.hover[1] + 2 * q * t * u.via[1] + t * t * u.exit[1];
      const dx = 2 * q * (u.via[0] - u.hover[0]) + 2 * t * (u.exit[0] - u.via[0]);
      return { x, y, s: 1, tilt: constrain(dx * 0.0012, -0.5, 0.5), f };
    },

    drawUfos(M) {
      L.ufos.forEach((u, i) => {
        const p = this.ufoAt(M, u);
        if (!p) return;
        if (p.f === 0) this.sfx(M, u.sound, 0.55);
        // sparkly trail once it's moving
        if (p.f >= 30 && M.frame % 2 === 0) this.sparks.push({ x: p.x, y: p.y + 4, vx: random(-0.5, 0.5), vy: random(-0.5, 0.5), col: i ? [120, 220, 255] : [160, 255, 170], life: 1, size: random(2, 4), decay: 0.06 });
        push();
        translate(p.x, p.y);
        rotate(p.tilt);
        scale(p.s);
        noStroke();
        // the glow underneath
        blendMode(ADD);
        this.glow(0, 8, 34, i ? [120, 220, 255] : [160, 255, 170], 0.5);
        blendMode(BLEND);
        // glass dome, with a little alien inside
        fill(170, 230, 255, 120);
        arc(0, -3, 20, 20, PI, TWO_PI);
        fill(120, 230, 110);
        ellipse(0, -6, 7, 8);
        fill(10);
        ellipse(-1.6, -6.5, 2, 3);
        ellipse(1.6, -6.5, 2, 3);
        fill(255, 255, 255, 140);
        ellipse(-4, -8, 3, 4);
        // the saucer
        fill(150, 156, 166);
        ellipse(0, 0, 40, 11);
        fill(205, 210, 220);
        ellipse(0, -1.5, 34, 5);
        fill(90, 95, 105);
        ellipse(0, 3, 22, 5);
        // rim lights, cycling
        for (let k = 0; k < 6; k++) {
          const on = (floor(M.frame / 3) + k) % 3 === 0;
          const col = [[255, 80, 80], [255, 220, 60], [80, 220, 255]][k % 3];
          fill(col[0], col[1], col[2], on ? 255 : 90);
          circle(-15 + k * 6, 1, 3);
        }
        pop();
      });
    },

    /* Smoke pours out of the hole into the lab and keeps coming. */
    hoseSmoke(M) {
      if (this.blowAt < 0 || M.state === 'done') return;
      const H = L.hole;
      const f = M.frame - this.blowAt;
      const n = f < 30 ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const a = random(TWO_PI);
        const r = H.r * random(0.85, 1.05); // it pours from the broken edges and rolls outward
        this.steam.push({ x: H.x + cos(a) * r, y: H.y + sin(a) * r * 0.9, vx: cos(a) * random(1.2, 2.6), vy: sin(a) * random(0.4, 1.2) - 0.5, r: random(24, 40), col: random() < 0.5 ? [52, 50, 54] : [74, 70, 72], life: 1, decay: 0.007, grow: 0.9, a: 40 });
      }
    },

    /* Lasers: two sweeping beams, and bolts fired at the ball that just miss. */
    drawLasers(M) {
      this.hoseSmoke(M);
      const pw = this.laserPower(M);
      const H = L.hole;
      const f = this.blowAt >= 0 ? M.frame - this.blowAt : 0;
      const tx = H.x;
      const ty = H.y + 10;
      // scorch marks from earlier shots
      noStroke();
      for (const b of this.burns) {
        const age = M.frame - b.born;
        fill(10, 8, 6, 170);
        circle(b.x, b.y, 14);
        if (age < 40) {
          fill(255, 140, 40, 200 * (1 - age / 40));
          circle(b.x, b.y, 6);
        }
        if (age % 12 === 0 && age < 120) this.puff(b.x, b.y, 1, [70, 70, 66], 8); // smoking
      }
      if (pw <= 0) return;
      // the sweeping beams
      const beams = [
        { a: PI * 0.72 + sin(f * 0.045) * 1.0, col: [255, 40, 50] },
        { a: PI * 0.2 + sin(f * 0.06 + 1.3) * 0.9, col: [200, 70, 255] },
      ];
      blendMode(ADD);
      for (const bm of beams) {
        const dx = cos(bm.a);
        const dy = sin(bm.a);
        const ox = tx + dx * 50;
        const oy = ty + dy * 50;
        const hit = this.castRay(ox, oy, dx, dy);
        const flick = 0.85 + 0.15 * sin(M.frame * 1.7);
        stroke(bm.col[0], bm.col[1], bm.col[2], 50 * pw * flick);
        strokeWeight(12);
        line(ox, oy, hit.x, hit.y);
        stroke(bm.col[0], bm.col[1], bm.col[2], 140 * pw);
        strokeWeight(4);
        line(ox, oy, hit.x, hit.y);
        stroke(255, 240, 240, 230 * pw);
        strokeWeight(1.5);
        line(ox, oy, hit.x, hit.y);
        noStroke();
        this.glow(hit.x, hit.y, 40, bm.col, 0.7 * pw);
        if (this.lasersFiring(M) && random() < 0.6) this.burst(hit.x, hit.y, [255, 190, 90], 2, 4);
      }
      blendMode(BLEND);
      if (this.lasersFiring(M) && f % 20 === 0) this.sfx(M, 'zap', 0.2);
      // pulse bolts: aimed just behind the ball, so they miss
      if (this.lasersFiring(M) && f % L.hole.boltEvery === 0 && M.state === 'run') {
        const v = M.ballVelocity();
        const aimX = M.x - v.x * 9 - 30 * Math.sign(v.x || 1);
        const aimY = M.y - v.y * 9 + 10;
        const a = atan2(aimY - ty, aimX - tx);
        const ox = tx + cos(a) * 56;
        const oy = ty + sin(a) * 56;
        const hit = this.castRay(ox, oy, cos(a), sin(a));
        this.bolts.push({ x: ox, y: oy, vx: cos(a) * 40, vy: sin(a) * 40, left: hit.d, end: hit });
        this.sfx(M, 'laser', 0.5);
      }
      for (const b of this.bolts) {
        if (b.left <= 0) continue;
        const step = min(40, b.left);
        b.x += (b.vx / 40) * step;
        b.y += (b.vy / 40) * step;
        b.left -= step;
        blendMode(ADD);
        stroke(255, 60, 60, 220);
        strokeWeight(6);
        line(b.x - b.vx * 0.8, b.y - b.vy * 0.8, b.x, b.y);
        stroke(255, 230, 230);
        strokeWeight(2);
        line(b.x - b.vx * 0.6, b.y - b.vy * 0.6, b.x, b.y);
        noStroke();
        this.glow(b.x, b.y, 24, [255, 60, 60], 0.6);
        blendMode(BLEND);
        if (b.left <= 0) {
          // impact: sparks, a flash, and a scorch mark
          this.burst(b.end.x, b.end.y, [255, 170, 60], 14, 6);
          this.burns.push({ x: b.end.x, y: b.end.y, born: M.frame });
          if (this.burns.length > 30) this.burns.shift();
        }
      }
      this.bolts = this.bolts.filter((b) => b.left > 0);
    },

    /* ---------- the credit: a backlit radiation-area sign that lights up when radiation comes near ---------- */

    // how much radiation the sign can "feel" right now, 0 to 1
    radiationNearSign(M) {
      const cr = L.credit;
      const cx = cr.x + cr.w / 2;
      const cy = cr.y + cr.h / 2;
      let level = 0;
      const since = (at, len) => (at >= 0 && M.frame - at < len ? 1 - (M.frame - at) / len : 0);
      // the radioactive sphere: the closer, the brighter
      if (this.decon && !this.rinsed && M.state === 'run' && !this.inChamber(M, 0)) {
        level = max(level, constrain(1.25 - dist(M.x, M.y, cx, cy) / 520, 0, 1) * (1 - this.washProgress(M)));
      }
      level = max(level, since(this.deconAt, 90)); // the gas in DECON, right above the sign
      level = max(level, 0.8 * since(this.criticalAt, 70)); // the plutonium explosion
      level = max(level, 0.9 * since(this.breachAt, 60)); // the core breaking out
      level = max(level, 0.5 * since(this.blowAt, 50)); // the pump overload
      return level;
    },

    drawSign(M) {
      const cr = L.credit;
      const f = M.frame;
      const target = this.radiationNearSign(M);
      this.signLevel += (target - this.signLevel) * (target > this.signLevel ? 0.25 : 0.04);
      const lvl = this.signLevel;
      // a faulty lightbox: it stutters as it powers up
      let lit = 0.18 + 0.82 * lvl;
      if (lvl > 0.15 && lvl < 0.9 && random() < 0.12) lit *= 0.4;
      if (lvl > 0.6 && f - this.signBeepAt > 45 && M.state === 'run') {
        this.signBeepAt = f;
        this.sfx(M, 'beep', 0.25);
      }
      const x = cr.x;
      const y = cr.y;
      const w = cr.w;
      const h = cr.h;
      const yel = [255 * lit + 40 * (1 - lit), 214 * lit + 34 * (1 - lit), 0 + 20 * (1 - lit)];
      const mag = [176 * (0.35 + 0.65 * lit), 30 * (0.35 + 0.65 * lit), 140 * (0.35 + 0.65 * lit)];
      // light spilling onto the wall
      if (lit > 0.25) {
        blendMode(ADD);
        this.glow(x + w / 2, y + h / 2, 260, [255, 210, 60], 0.22 * lit);
        blendMode(BLEND);
      }
      noStroke();
      // wall brackets
      fill(...C.steelDark);
      rect(x + 30, y - 10, 10, 14);
      rect(x + w - 40, y - 10, 10, 14);
      // housing
      fill(20, 22, 20);
      rect(x - 4, y - 4, w + 8, h + 8, 6);
      fill(58, 62, 60);
      rect(x, y, w, h, 4);
      fill(...C.steelHi);
      for (const [dx, dy] of [[6, 6], [w - 6, 6], [6, h - 6], [w - 6, h - 6]]) circle(x + dx, y + dy, 4);
      // the lit face
      const fx = x + 10;
      const fy = y + 10;
      const fw = w - 20;
      const fh = h - 20;
      fill(...yel);
      rect(fx, fy, fw, fh, 2);
      // header band
      fill(18, 16, 14);
      rect(fx, fy, fw, 16);
      fill(...yel);
      textFont('Courier New');
      textStyle(BOLD);
      textSize(10);
      textAlign(LEFT, CENTER);
      text('\u26A0 CAUTION  \u00B7  RADIATION AREA', fx + 6, fy + 8.5);
      // trefoil panel
      const tx = fx + 30;
      const ty = fy + 16 + (fh - 16) / 2 - 2;
      noStroke();
      fill(...mag);
      for (let k = 0; k < 3; k++) {
        const c = -HALF_PI + (k * TWO_PI) / 3;
        arc(tx, ty, 40, 40, c - PI / 6, c + PI / 6, PIE);
      }
      fill(...yel);
      circle(tx, ty, 13);
      fill(...mag);
      circle(tx, ty, 8);
      // the words
      fill(20, 18, 14);
      textAlign(LEFT, BASELINE);
      textSize(22);
      text('CORE EXTRACTION', fx + 58, fy + 44);
      textSize(11);
      text('PROJECT LEAD: ERIC FREEMAN', fx + 59, fy + 59);
      // dosimeter: LED segments filling with the radiation level
      const segs = 12;
      const sw = 9;
      const sx = fx + fw - segs * (sw + 2) - 6;
      const sy = fy + fh - 8;
      fill(20, 18, 14);
      rect(sx - 3, sy - 3, segs * (sw + 2) + 4, 9, 2);
      for (let i = 0; i < segs; i++) {
        const on = i < round(lvl * segs);
        const t = i / (segs - 1);
        const col = t < 0.5 ? [80, 230, 110] : t < 0.8 ? [255, 210, 40] : [255, 60, 40];
        fill(col[0], col[1], col[2], on ? 255 : 45);
        rect(sx + i * (sw + 2), sy - 1, sw, 5, 1);
      }
      // the acrylic sheen
      fill(255, 255, 255, 18);
      quad(fx, fy, fx + 70, fy, fx + 40, fy + fh, fx, fy + fh);
      // when it's hot, the face glows
      if (lit > 0.4) {
        blendMode(ADD);
        this.glow(tx, ty, 50, [255, 120, 220], 0.25 * lit);
        blendMode(BLEND);
      }
    },

    /* ---------- catwalk 2: a drone, a radiation scanner, and a burst steam pipe ---------- */

    // is the ball rolling along catwalk 2?
    onCatwalk2(M) {
      const [x1, y1, x2, y2] = L.catwalk2;
      if (M.state !== 'run' || M.x < x2 - 10 || M.x > x1 + 10) return false;
      const surface = y1 + ((M.x - x1) / (x2 - x1)) * (y2 - y1);
      return M.y > surface - 60 && M.y < surface;
    },

    /* A security drone undocks, tracks the ball with a scanning beam, and goes home. */
    drawDrone(M) {
      const d = this.droneState;
      const D = L.drone;
      const f = M.frame;
      const tracking = this.onCatwalk2(M) && !d.done;
      if (tracking && !d.awake) {
        d.awake = true;
        M.note(67, 0.25, 'whoosh');
        this.sfx(M, 'beep', 0.25);
      }
      if (d.awake && !tracking && M.x < L.catwalk2[2] + 10) d.done = true;
      let tx = D.dockX;
      let ty = D.dockY;
      if (tracking) {
        tx = M.x + 6;
        ty = D.hover + sin(f * 0.2) * 4;
      } else if (this.vacuumAt >= 0) {
        // the alarm sends it into a panic
        tx = D.dockX - 60 + sin(f * 0.31) * 70;
        ty = D.dockY - 30 + cos(f * 0.47) * 40;
      }
      const px = d.x;
      d.x += (tx - d.x) * 0.12;
      d.y += (ty - d.y) * 0.12;
      d.tilt = constrain((d.x - px) * 0.05, -0.4, 0.4);
      // its dock on the wall
      noStroke();
      fill(...C.steelDark);
      rect(D.dockX - 22, D.dockY - 30, 44, 10, 2);
      fill(d.awake && !d.done ? color(255, 80, 60) : color(80, 255, 120));
      circle(D.dockX + 16, D.dockY - 25, 4);
      // scanning beam
      if (tracking) {
        const ballTop = M.y + 18;
        const sweep = sin(f * 0.4) * 14;
        fill(255, 40, 40, 34);
        triangle(d.x, d.y + 6, M.x - 26, ballTop + 6, M.x + 26, ballTop + 6);
        stroke(255, 70, 60, 200);
        strokeWeight(1.5);
        line(d.x, d.y + 6, M.x + sweep, M.y + sweep * 0.3);
        noStroke();
      }
      push();
      translate(d.x, d.y);
      rotate(d.tilt);
      // rotor arms and spinning rotors
      stroke(40, 44, 42);
      strokeWeight(3);
      line(-20, -6, 20, -6);
      noStroke();
      fill(200, 210, 205, 120);
      const spin = abs(sin(f * 1.7));
      ellipse(-20, -9, 22 * spin + 4, 3);
      ellipse(20, -9, 22 * (1 - spin) + 4, 3);
      // body
      fill(58, 62, 60);
      ellipse(0, 0, 34, 16);
      fill(...C.hazard);
      rect(-11, -2, 22, 3);
      // the eye
      fill(20);
      circle(0, 5, 10);
      fill(255, 60, 50, d.awake && !d.done ? 255 : 120);
      circle(0, 5, 5);
      // blinking light
      if (f % 20 < 10) {
        fill(255, 60, 50);
        circle(14, -4, 3);
      }
      pop();
      if (d.awake && !d.done) {
        blendMode(ADD);
        this.glow(d.x, d.y + 5, 26, [255, 60, 50], 0.4);
        blendMode(BLEND);
      }
    },

    /* A radiation scanner arch the ball rolls through. It says the ball is clean. For now. */
    drawScanner(M) {
      const x = L.scanner.x;
      const [x1, y1, x2, y2] = L.catwalk2;
      const deck = y1 + ((x - x1) / (x2 - x1)) * (y2 - y1) - 6;
      const top = deck - 68;
      const inside = this.onCatwalk2(M) && abs(M.x - x) < 26;
      if (inside && this.scanAt < 0) {
        this.scanAt = M.frame;
        this.sfx(M, 'beep', 0.4);
      }
      const f = this.scanAt >= 0 ? M.frame - this.scanAt : -1;
      noStroke();
      // posts and crossbar
      fill(...C.steel);
      rect(x - 30, top, 8, deck - top);
      rect(x + 22, top, 8, deck - top);
      fill(...C.hazard);
      for (let y = top + 10; y < deck - 6; y += 14) {
        rect(x - 30, y, 8, 5);
        rect(x + 22, y, 8, 5);
      }
      fill(48, 52, 50);
      rect(x - 34, top - 18, 68, 20, 3);
      // the display
      fill(8, 18, 12);
      rect(x - 28, top - 15, 56, 13, 2);
      textFont('Courier New');
      textStyle(BOLD);
      textSize(9);
      textAlign(CENTER, CENTER);
      let label = 'RAD SCAN';
      let col = [120, 160, 130];
      if (f >= 0 && f < 14) {
        label = 'SCANNING';
        col = [255, 200, 60];
      } else if (f >= 14 && f < 110) {
        label = 'CLEAN \u2713';
        col = C.glow;
      }
      fill(...col);
      text(label, x, top - 8);
      // the scan: lights racing down the posts while the ball is inside
      if (f >= 0 && f < 14) {
        const y = top + ((f * 6) % (deck - top));
        fill(255, 200, 60);
        rect(x - 30, y, 8, 3);
        rect(x + 22, y, 8, 3);
        fill(255, 220, 120, 40);
        rect(x - 22, y - 2, 44, 5);
        blendMode(ADD);
        this.glow(x, top - 8, 40, [255, 200, 60], 0.4);
        blendMode(BLEND);
      } else if (f >= 14 && f < 40) {
        blendMode(ADD);
        this.glow(x, top - 8, 50, C.glow, 0.4 * (1 - (f - 14) / 26));
        blendMode(BLEND);
      }
    },

    /* A cracked steam pipe under catwalk 2 that blows as the ball rolls past. */
    drawSteamJet(M) {
      const x = L.steamJet.x;
      const [x1, y1, x2, y2] = L.catwalk2;
      const deck = y1 + ((x - x1) / (x2 - x1)) * (y2 - y1);
      // the pipe and its split valve
      noStroke();
      fill(90, 100, 96);
      rect(x - 60, deck + 14, 120, 8, 3);
      fill(110, 70, 40);
      rect(x - 7, deck + 10, 14, 16, 2);
      if (this.jetAt < 0 && this.onCatwalk2(M) && M.x < x + 10) {
        this.jetAt = M.frame;
        this.sfx(M, 'hiss', 0.55);
        this.shake = max(this.shake, 1.5);
      }
      if (this.jetAt >= 0) {
        const f = M.frame - this.jetAt;
        if (f < 30) {
          for (let i = 0; i < 6; i++) {
            this.steam.push({ x: x + random(-5, 5), y: deck + 8, vx: random(-1.2, 1.2), vy: random(-8, -4), r: random(14, 26), col: [225, 232, 230], life: 1 });
          }
        } else if (f % 10 === 0 && f < 200) {
          this.puff(x, deck + 8, 1, [200, 208, 205], 10); // it keeps leaking
        }
      }
    },

    /* ---------- windows into the rest of the facility (background only) ---------- */

    // run some drawing clipped to a window's glass
    inWindow(w, paint) {
      const ctx = drawingContext;
      ctx.save();
      ctx.beginPath();
      ctx.rect(w.x, w.y, w.w, w.h);
      ctx.clip();
      paint();
      ctx.restore();
    },

    // the window's steel frame, glass sheen, and label plate
    windowFrame(w, label, M) {
      noStroke();
      // red alarm light spilling through the glass
      if (this.vacuumAt >= 0) {
        fill(C.alarm[0], C.alarm[1], C.alarm[2], 40 + 30 * sin((M.frame - this.vacuumAt) * 0.32));
        rect(w.x, w.y, w.w, w.h);
      }
      // glass: tint and reflections
      fill(150, 200, 220, 18);
      rect(w.x, w.y, w.w, w.h);
      fill(255, 255, 255, 16);
      for (const [dx, wd] of [[0.12, 26], [0.2, 8], [0.62, 40], [0.72, 10]]) {
        const x = w.x + w.w * dx;
        quad(x, w.y, x + wd, w.y, x + wd - w.h * 0.5, w.y + w.h, x - w.h * 0.5, w.y + w.h);
      }
      // frame
      noFill();
      stroke(28, 31, 29);
      strokeWeight(10);
      rect(w.x - 3, w.y - 3, w.w + 6, w.h + 6, 4);
      stroke(...C.steelHi);
      strokeWeight(1.5);
      rect(w.x - 7, w.y - 7, w.w + 14, w.h + 14, 6);
      // mullions
      stroke(28, 31, 29);
      strokeWeight(5);
      for (let i = 1; i < 3; i++) line(w.x + (w.w * i) / 3, w.y, w.x + (w.w * i) / 3, w.y + w.h);
      noStroke();
      fill(...C.steelHi);
      for (let x = w.x + 6; x < w.x + w.w; x += 28) {
        circle(x, w.y - 3, 3);
        circle(x, w.y + w.h + 3, 3);
      }
      // label
      textFont('Courier New');
      textStyle(BOLD);
      textSize(10);
      const tw = textWidth(label) + 14;
      fill(25, 27, 25);
      rect(w.x + 10, w.y + w.h - 2, tw, 15, 2);
      fill(...C.hazard);
      textAlign(LEFT, CENTER);
      text(label, w.x + 17, w.y + w.h + 6);
    },

    /* The reactor hall: a pulsing reactor dome, Tesla coils, a gantry crane, and hazmat workers. */
    drawHall(M) {
      const w = L.hall;
      const f = M.frame;
      const alarm = this.vacuumAt >= 0;
      const breach = this.breachAt >= 0 ? max(0, 1 - (f - this.breachAt) / 40) : 0;
      this.inWindow(w, () => {
        noStroke();
        // the far wall, deep and blue
        for (let i = 0; i < 5; i++) {
          fill(10 + i * 3, 18 + i * 4, 30 + i * 5);
          rect(w.x, w.y + (i * w.h) / 5, w.w, w.h / 5 + 1);
        }
        stroke(40, 60, 80, 90);
        strokeWeight(1);
        for (let x = w.x + 20; x < w.x + w.w; x += 40) line(x, w.y, x, w.y + w.h);
        line(w.x, w.y + 30, w.x + w.w, w.y + 30);
        noStroke();
        // the reactor dome, glowing blue from inside
        const cx = w.x + w.w / 2;
        const base = w.y + w.h + 30;
        const pulse = 0.7 + 0.3 * sin(f * 0.15) + breach;
        blendMode(ADD);
        this.glow(cx, base - 40, 200, [60, 140, 255], 0.35 * pulse);
        blendMode(BLEND);
        fill(44, 52, 60);
        arc(cx, base, 230, 190, PI, TWO_PI);
        fill(60, 70, 80);
        arc(cx, base, 230, 190, PI + 0.1, PI + 0.6);
        // glowing ring bands
        noFill();
        stroke(110, 190, 255, 160 * pulse);
        strokeWeight(3);
        arc(cx, base, 200, 160, PI + 0.15, TWO_PI - 0.15);
        arc(cx, base, 150, 110, PI + 0.2, TWO_PI - 0.2);
        noStroke();
        fill(170, 220, 255, 200 * pulse);
        rect(cx - 30, base - 78, 60, 8, 3);
        // Tesla coils on each side, arcing at the dome now and then
        for (const tx of [w.x + 46, w.x + w.w - 46]) {
          fill(30, 34, 40);
          rect(tx - 6, w.y + 40, 12, w.h - 40);
          fill(120, 90, 50);
          for (let y = w.y + 44; y < w.y + w.h; y += 6) rect(tx - 7, y, 14, 3);
          fill(150, 160, 170);
          ellipse(tx, w.y + 38, 34, 12);
          const powered = this.pulledAt < 0;
          const fire = powered && ((f + (tx > cx ? 17 : 0)) % 34 < 6 || breach > 0.2 || (alarm && random() < 0.3));
          if (fire) {
            stroke(200, 230, 255, 230);
            strokeWeight(1.6);
            let px = tx;
            let py = w.y + 38;
            const ex = cx + (tx < cx ? -40 : 40);
            const ey = base - 70;
            for (let j = 1; j <= 6; j++) {
              const nx = lerp(tx, ex, j / 6) + (j < 6 ? random(-8, 8) : 0);
              const ny = lerp(w.y + 38, ey, j / 6) + (j < 6 ? random(-8, 8) : 0);
              line(px, py, nx, ny);
              px = nx;
              py = ny;
            }
            noStroke();
            blendMode(ADD);
            this.glow(tx, w.y + 38, 40, [160, 200, 255], 0.5);
            blendMode(BLEND);
          }
        }
        // the gantry crane carrying a fuel canister back and forth
        fill(26, 30, 34);
        rect(w.x, w.y + 8, w.w, 6);
        const gx = cx + sin(f * 0.02) * (w.w * 0.32);
        fill(200, 150, 30);
        rect(gx - 14, w.y + 6, 28, 10, 2);
        stroke(90);
        strokeWeight(1);
        const hang = 34 + 4 * sin(f * 0.05);
        line(gx, w.y + 16, gx, w.y + 16 + hang);
        noStroke();
        fill(200, 200, 60);
        rect(gx - 6, w.y + 16 + hang, 12, 18, 2);
        fill(...C.glow);
        rect(gx - 6, w.y + 16 + hang, 12, 3);
        // the people: they patrol and pause; when the alarm goes they run, and one panics
        const floorY = w.y + w.h - 4;
        fill(20, 28, 40);
        rect(w.x, floorY, w.w, 6);
        this.drawPlugPanel(M, floorY);
        if (this.vortexAt >= 0 && this.plugger < 0) {
          // the worker nearest the emergency panel runs for it
          let best = 0;
          this.people.forEach((p, i) => {
            if (abs(p.x - L.plug.x) < abs(this.people[best].x - L.plug.x)) best = i;
          });
          this.plugger = best;
        }
        for (const [i, p] of this.people.entries()) this.walkPerson(M, p, i, alarm, floorY);
        // the power is cut: the hall goes dark
        if (this.pulledAt >= 0) {
          fill(0, 0, 0, min(150, (f - this.pulledAt) * 30));
          rect(w.x, w.y, w.w, w.h);
        }
        this.drawShield(M, w);
        // a white flare when the core breaks out
        if (breach > 0) {
          fill(220, 240, 255, 200 * breach);
          rect(w.x, w.y, w.w, w.h);
        }
      });
      this.windowFrame(w, 'REACTOR HALL  B-4  /  OBSERVATION', M);
    },

    /* Move one person along their beat and draw them. */
    walkPerson(M, p, i, alarm, floorY) {
      const f = M.frame;
      if (i === this.plugger) {
        const P = L.plug;
        if (this.pulledAt < 0) {
          // sprint to the panel, stop in front of it, and reach for the plug
          const stand = P.x - 14;
          const d = stand - p.x;
          if (abs(d) > 1) {
            p.dir = d > 0 ? 1 : -1;
            const v = min(7, abs(d));
            p.x += p.dir * v;
            p.gait += v * 0.16;
            this.drawPerson(p.x, floorY, p.dir, p.gait, v, p.kind, true, false, f, i);
            return;
          }
          p.x = stand;
          p.dir = 1;
          if (M.frame - this.vortexAt >= P.pullAt) this.pullPlug(M, floorY);
          this.drawPerson(p.x, floorY, 1, p.gait, 0, p.kind, false, false, f, i, 'reach');
          return;
        }
        if (f - this.pulledAt < 22) {
          // staggering back with the plug in hand
          p.dir = -1;
          p.x -= 1.4;
          p.gait += 0.2;
          this.drawPerson(p.x, floorY, 1, p.gait, 1.4, p.kind, false, false, f, i, 'yank');
          return;
        }
      }
      // most of the time they walk; now and then they stop to look around
      const pausing = !alarm && (f + i * 70) % 160 > 120;
      const v = alarm ? p.speed * 3.2 : pausing ? 0 : p.speed;
      p.x += p.dir * v;
      const lo = alarm ? L.hall.x + 20 : L.hall.x + p.lo - 70;
      const hi = alarm ? L.hall.x + L.hall.w - 20 : L.hall.x + p.hi - 70;
      if (p.x > hi) p.dir = -1;
      if (p.x < lo) p.dir = 1;
      p.gait += v * (alarm ? 0.16 : 0.13);
      const panic = alarm && i === 1 && i !== this.plugger;
      this.drawPerson(p.x, floorY, p.dir, p.gait, v, p.kind, alarm, panic, f, i, i === this.plugger && this.pulledAt >= 0 ? 'plug' : '');
    },

    /* Out comes the plug: sparks, the hall's power dies, and the blast shield starts down. */
    pullPlug(M, floorY) {
      this.pulledAt = M.frame;
      this.shieldDownAt = M.frame;
      this.log.plug = M.frame;
      this.sfx(M, 'relay', 0.7);
      this.sfx(M, 'zap', 0.55);
      M.note(40, 0.4, 'whoosh');
      this.burst(L.plug.x, floorY - 40, [255, 220, 120], 14, 4);
    },

    /* The emergency power panel on the hall's back wall, with the big plug in its socket. */
    drawPlugPanel(M, floorY) {
      const x = L.plug.x;
      const y = floorY - 50;
      noStroke();
      fill(150, 30, 26);
      rect(x - 9, y - 12, 18, 26, 2);
      fill(240, 220, 200);
      textFont('Courier New');
      textStyle(BOLD);
      textSize(5);
      textAlign(CENTER, CENTER);
      text('EMERG', x, y - 7);
      text('POWER', x, y - 2);
      fill(30);
      circle(x, y + 7, 9); // the socket
      if (this.pulledAt < 0) {
        fill(200, 40, 30);
        rect(x - 4, y + 3, 8, 8, 1); // the plug, still in
        stroke(20);
        strokeWeight(3);
        noFill();
        bezier(x, y + 11, x, y + 30, x + 20, floorY - 2, x + 60, floorY - 2); // its cable
        noStroke();
      } else if (M.frame - this.pulledAt < 40 && M.frame % 6 < 2) {
        // the empty socket spits sparks
        fill(255, 230, 140);
        circle(x + random(-3, 3), y + 7 + random(-3, 3), 3);
      }
    },

    /* The steel blast shield: it slams down over the window, and rolls back up when it's all clear. */
    drawShield(M, w) {
      if (this.shieldDownAt < 0) return;
      const P = L.plug;
      if (this.rinsed && this.shieldUpAt < 0) this.shieldUpAt = M.frame + 4;
      let p = constrain((M.frame - this.shieldDownAt) / P.drop, 0, 1);
      p = p * p; // it falls, accelerating
      if (p >= 1 && !this.shieldLanded) {
        this.shieldLanded = true;
        this.sfx(M, 'clunk', 0.9);
        this.sfx(M, 'clank', 0.6);
        this.shake = max(this.shake, 6);
        this.puff(w.x + w.w / 2, w.y + w.h, 10, [120, 120, 110], 18);
      }
      if (this.shieldUpAt >= 0 && M.frame >= this.shieldUpAt) p = 1 - constrain((M.frame - this.shieldUpAt) / P.rise, 0, 1);
      if (p <= 0) return;
      const bottom = w.y + w.h * p;
      noStroke();
      fill(84, 90, 86);
      rect(w.x, w.y, w.w, bottom - w.y);
      // corrugated slats
      for (let y = bottom - 14; y > w.y; y -= 9) {
        fill(60, 66, 62);
        rect(w.x, y, w.w, 2);
        fill(130, 138, 132);
        rect(w.x, y + 2, w.w, 1);
      }
      // rust streaks
      fill(...C.rust, 90);
      for (const [dx, wd] of [[0.18, 6], [0.47, 4], [0.81, 7]]) rect(w.x + w.w * dx, w.y, wd, (bottom - w.y) * 0.7);
      // the heavy bottom bar, in hazard stripes
      fill(...C.hazard);
      rect(w.x, bottom - 12, w.w, 12);
      fill(20, 20, 18);
      for (let x = w.x - 12; x < w.x + w.w; x += 18) quad(x, bottom - 12, x + 9, bottom - 12, x + 3, bottom, x - 6, bottom);
      // stencil
      if (bottom - w.y > 50) {
        fill(225, 220, 200, 200);
        textFont('Courier New');
        textStyle(BOLD);
        textSize(22);
        textAlign(CENTER, CENTER);
        text('BLAST SHIELD', w.x + w.w / 2, bottom - 40);
      }
    },

    /* A person about 46 px tall, drawn from jointed limbs so the walk looks real. */
    drawPerson(x, floorY, facing, gait, v, kind, running, panic, f, i, pose = '') {
      const moving = v > 0.01;
      const swing = moving ? (running ? 0.85 : 0.5) : 0;
      const bob = moving ? abs(sin(gait)) * (running ? 2.5 : 1.2) : 0;
      const lean = running ? 0.22 : 0;
      const suit = kind === 'hazmat' ? [222, 186, 38] : [228, 230, 226];
      const shade = kind === 'hazmat' ? [168, 136, 24] : [176, 180, 178];
      const pants = kind === 'hazmat' ? suit : [44, 50, 64];
      const pantsBack = kind === 'hazmat' ? shade : [30, 34, 44];
      // shadow on the floor
      noStroke();
      fill(0, 0, 0, 70);
      ellipse(x, floorY, 26, 5);
      push();
      translate(x, floorY - bob);
      scale(facing, 1);
      strokeCap(ROUND);
      // one limb: two segments, the second bending at the joint
      const limb = (sx, sy, a1, a2, l1, l2, col, wt) => {
        stroke(...col);
        strokeWeight(wt);
        const kx = sx + sin(a1) * l1;
        const ky = sy + cos(a1) * l1;
        line(sx, sy, kx, ky);
        const ex = kx + sin(a1 + a2) * l2;
        const ey = ky + cos(a1 + a2) * l2;
        line(kx, ky, ex, ey);
        return { x: ex, y: ey };
      };
      // legs: thighs swing from the hip, the knee bends on the forward swing
      const hip = { x: 0, y: -20 };
      const legA = sin(gait) * swing;
      const legB = -sin(gait) * swing;
      const kneeA = -max(0, -cos(gait)) * swing * 1.2;
      const kneeB = -max(0, cos(gait)) * swing * 1.2;
      const backFoot = limb(hip.x, hip.y, legB, kneeB, 10, 10, pantsBack, 5);
      // the arm on the far side
      const shoulder = { x: sin(lean) * 14, y: -36 };
      let armSwing = panic ? PI - 0.4 + sin(f * 0.9 + i) * 0.5 : -legB * (running ? 1.1 : 0.8);
      if (pose === 'reach') armSwing = PI * 0.62 + sin(f * 0.5) * 0.05; // both hands on the plug
      if (pose === 'yank') armSwing = 0.9;
      const elbow = running ? -1.3 : -0.3;
      limb(shoulder.x, shoulder.y, armSwing, panic ? 0.3 : elbow, 8, 8, shade, 3.6);
      const frontFoot = limb(hip.x, hip.y, legA, kneeA, 10, 10, pants, 5);
      // boots
      noStroke();
      fill(30, 30, 30);
      ellipse(backFoot.x + 2, backFoot.y, 8, 4);
      ellipse(frontFoot.x + 2, frontFoot.y, 8, 4);
      // torso, leaning into a run
      push();
      translate(0, -20);
      rotate(lean);
      if (kind === 'hazmat') {
        fill(110, 115, 115);
        rect(-11, -16, 6, 14, 2); // air tank
        fill(...suit);
        rect(-6, -18, 13, 20, 4);
        fill(...shade);
        rect(-6, -2, 13, 3); // belt
        // hood with a visor that catches the reactor's light
        fill(...suit);
        rect(-6, -31, 13, 14, 5);
        fill(30, 45, 60);
        rect(0, -28, 7, 7, 2);
        fill(140, 200, 255, 160);
        rect(4, -27, 2, 3, 1);
      } else {
        // lab coat over a shirt, flaring at the hem as they walk
        fill(...suit);
        const flare = moving ? sin(gait * 2) * 1.5 : 0;
        quad(-6, -18, 7, -18, 9 + flare, 6, -8 - flare, 6);
        fill(...shade);
        rect(0, -18, 1.2, 22);
        fill(60, 110, 160);
        triangle(-1, -18, 3, -18, 1, -12); // tie
        // head
        fill(214, 170, 130);
        ellipse(1, -24, 11, 12);
        fill(60, 45, 35);
        arc(0, -26, 12, 10, PI, TWO_PI); // hair
        stroke(30);
        strokeWeight(1);
        noFill();
        circle(4, -24, 3.5); // glasses
        noStroke();
      }
      pop();
      // the near arm, with a glove or a clipboard
      let nearSwing = panic ? PI - 0.2 + sin(f * 0.9 + i + 1.5) * 0.5 : -legA * (running ? 1.1 : 0.8);
      let nearElbow = panic ? -0.3 : elbow;
      if (pose === 'reach') {
        nearSwing = PI * 0.6;
        nearElbow = -0.2;
      }
      if (pose === 'yank') {
        nearSwing = 1.0;
        nearElbow = -0.6;
      }
      const hand = limb(shoulder.x, shoulder.y, nearSwing, nearElbow, 8, 8, suit, 3.8);
      // the pulled plug, its cable trailing to the floor
      if (pose === 'yank' || pose === 'plug') {
        noFill();
        stroke(20);
        strokeWeight(2.5);
        bezier(hand.x, hand.y, hand.x + 6, hand.y + 14, -10, -4, -22, 0);
        noStroke();
        fill(200, 40, 30);
        rect(hand.x - 3, hand.y - 4, 7, 6, 1);
        fill(200);
        rect(hand.x + 4, hand.y - 3, 3, 1.5);
        rect(hand.x + 4, hand.y, 3, 1.5);
      }
      noStroke();
      if (kind === 'hazmat') {
        fill(40, 40, 40);
        circle(hand.x, hand.y, 4.5);
      } else {
        fill(214, 170, 130);
        circle(hand.x, hand.y, 3.5);
        if (!running) {
          fill(150, 110, 70);
          rect(hand.x - 1, hand.y - 6, 6, 8, 1); // clipboard
          fill(235);
          rect(hand.x, hand.y - 5, 4, 5);
        }
      }
      // a rim of blue light from the reactor behind them
      stroke(120, 190, 255, 90);
      strokeWeight(1.2);
      line(-6, -38, -6, -24);
      noStroke();
      pop();
    },

    /* The specimen lab: bubbling tanks, a wired brain, a glowing embryo, and a mutant that watches the ball. */
    drawSpecimens(M) {
      const w = L.lab;
      const f = M.frame;
      const startled = this.shake > 4;
      this.inWindow(w, () => {
        noStroke();
        fill(12, 24, 18);
        rect(w.x, w.y, w.w, w.h);
        // pipes along the back
        fill(40, 52, 46);
        rect(w.x, w.y + 6, w.w, 5);
        const tanks = [0, 1, 2, 3].map((k) => w.x + 36 + (k * (w.w - 72)) / 3);
        tanks.forEach((tx, i) => {
          const top = w.y + 14;
          const bottom = w.y + w.h - 4;
          const tw = 40;
          // liquid
          fill(40, 150, 80, 200);
          rect(tx - tw / 2, top + 8, tw, bottom - top - 8, 6);
          fill(120, 255, 150, 50);
          rect(tx - tw / 2, top + 8, tw, 6, 6);
          blendMode(ADD);
          this.glow(tx, (top + bottom) / 2, 50, C.glow, 0.2 + 0.08 * sin(f * 0.1 + i));
          blendMode(BLEND);
          // what floats inside
          const bob = sin(f * 0.06 + i * 2) * 3;
          const my = (top + bottom) / 2 + 4 + bob;
          if (i === 0) {
            // a brain, wired up, with sparks along its wires
            fill(230, 150, 170);
            ellipse(tx, my, 26, 20);
            stroke(170, 90, 110);
            strokeWeight(1.2);
            noFill();
            for (let k = -1; k <= 1; k++) arc(tx + k * 6, my, 8, 12, PI * 0.2, PI * 1.6);
            stroke(30);
            line(tx - 6, my - 9, tx - 10, top + 8);
            line(tx + 6, my - 9, tx + 10, top + 8);
            noStroke();
            if (f % 20 < 3) {
              fill(200, 230, 255);
              circle(tx - 8, lerp(top + 8, my - 9, (f % 20) / 3), 4);
            }
          } else if (i === 1) {
            // the mutant: tentacles that writhe, and an eye that follows the ball
            fill(70, 110, 90);
            stroke(70, 110, 90);
            strokeWeight(3.5);
            noFill();
            for (let k = 0; k < 4; k++) {
              const base = tx - 9 + k * 6;
              const flail = startled ? 3 : 1;
              beginShape();
              for (let j = 0; j <= 5; j++) {
                const yy = my + 6 + j * 5;
                curveVertex(base + sin(f * 0.15 * flail + k + j * 0.8) * (2 + j) * flail, yy);
              }
              endShape();
            }
            noStroke();
            fill(80, 125, 100);
            ellipse(tx, my, 30, 24);
            // the eye
            const blink = f % 90 < 4 && !startled;
            fill(240, 240, 210);
            ellipse(tx, my - 2, startled ? 20 : 16, blink ? 2 : startled ? 18 : 14);
            if (!blink) {
              const ang = atan2(M.y - (my - 2), M.x - tx); // it watches the ball wherever it goes
              const reach = startled ? 2 : 3.5;
              fill(200, 40, 30);
              circle(tx + cos(ang) * reach, my - 2 + sin(ang) * reach, startled ? 5 : 8);
              fill(10);
              circle(tx + cos(ang) * reach, my - 2 + sin(ang) * reach, startled ? 2 : 4);
            }
          } else if (i === 3) {
            // a jar of eyeballs, and every one of them watches the ball
            for (let e = 0; e < 5; e++) {
              const ex = tx - 10 + (e % 3) * 10 + sin(f * 0.05 + e) * 2;
              const ey = my - 12 + floor(e / 3) * 14 + e * 4 + cos(f * 0.04 + e * 2) * 2;
              fill(235, 230, 215);
              circle(ex, ey, 9);
              const a = atan2(M.y - ey, M.x - ex);
              fill(60, 140, 200);
              circle(ex + cos(a) * 2, ey + sin(a) * 2, 4.5);
              fill(10);
              circle(ex + cos(a) * 2.2, ey + sin(a) * 2.2, 2);
            }
          } else {
            // a glowing embryo, pulsing
            const p = 0.8 + 0.2 * sin(f * 0.2);
            blendMode(ADD);
            this.glow(tx, my, 26 * p, [180, 255, 160], 0.6);
            blendMode(BLEND);
            fill(200, 240, 180);
            ellipse(tx, my, 18 * p, 22 * p);
            fill(120, 180, 110);
            ellipse(tx + 2, my - 3, 6, 6);
          }
          // bubbles rising
          fill(200, 255, 220, 140);
          for (let b = 0; b < 4; b++) {
            const by = bottom - ((f * (1.2 + b * 0.3) + b * 23 + i * 31) % (bottom - top - 10));
            circle(tx - 12 + ((b * 9 + i * 5) % 24), by, 2 + (b % 2));
          }
          // glass and caps
          noFill();
          stroke(160, 220, 190, 120);
          strokeWeight(1.5);
          rect(tx - tw / 2, top, tw, bottom - top, 6);
          noStroke();
          fill(...C.steel);
          rect(tx - tw / 2 - 2, top - 2, tw + 4, 6, 2);
          rect(tx - tw / 2 - 2, bottom - 3, tw + 4, 6, 2);
        });
      });
      this.windowFrame(w, 'SUB-LEVEL 3  SPECIMENS', M);
    },

    /* A blackened scorch mark where the rod exploded. */
    drawScorch(M) {
      if (this.criticalAt < 0) return;
      const t = min(1, (M.frame - this.criticalAt) / 8);
      const c = this.critPos;
      const ctx = drawingContext;
      const g = ctx.createRadialGradient(c.x, c.y - 10, 0, c.x, c.y - 10, 110 * t);
      g.addColorStop(0, 'rgba(8,8,6,0.75)');
      g.addColorStop(0.5, 'rgba(20,16,10,0.4)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(c.x - 110, c.y - 120, 220, 220);
      // embers glowing in the scorch
      noStroke();
      const glowEmber = 0.5 + 0.5 * sin(M.frame * 0.4);
      fill(255, 120, 40, 120 * glowEmber * max(0.2, 1 - (M.frame - this.criticalAt) / 200));
      for (const [dx, dy] of [[-20, -8], [14, -18], [6, 6], [-8, -30]]) circle(c.x + dx, c.y + dy, 3);
    },

    /* The plutonium rod: a comet trail and lightning as it falls, a critical burst when it hits
     * the lever, a bubbling bin after, and zaps between rods as they topple. */
    drawPlutonium(M) {
      const rod = this.cans[this.cans.length - 1];
      const shelfTop = L.shelf[1] - 6;
      const falling = this.criticalAt < 0 && rod.position.x > L.shelf[2] - 8 && rod.position.y > shelfTop - 30;
      // the comet trail of its glowing tip
      const tip = { x: rod.position.x + sin(rod.angle) * 42, y: rod.position.y - cos(rod.angle) * 42 };
      if (falling) {
        this.rodTrail.push({ x: tip.x, y: tip.y });
        this.rodTrail.push({ x: rod.position.x, y: rod.position.y });
        if (!this.fallGeiger) {
          this.fallGeiger = true;
          this.sfx(M, 'geiger', 0.55);
        }
      }
      if (this.rodTrail.length > 24) this.rodTrail.splice(0, this.rodTrail.length - 24);
      if (!falling && this.rodTrail.length) this.rodTrail.splice(0, 2); // the trail dissolves behind it
      blendMode(ADD);
      this.rodTrail.forEach((p, i) => {
        const t = i / this.rodTrail.length;
        this.glow(p.x, p.y, 10 + 22 * t, C.glow, 0.5 * t);
      });
      blendMode(BLEND);
      // lightning crackling off it while it falls
      if (falling) {
        stroke(210, 255, 225, 220);
        strokeWeight(1.8);
        for (let b = 0; b < 2; b++) {
          let a = random(TWO_PI);
          let px = rod.position.x;
          let py = rod.position.y;
          for (let j = 0; j < 4; j++) {
            a += random(-0.6, 0.6);
            const nx = px + cos(a) * random(10, 22);
            const ny = py + sin(a) * random(10, 22);
            line(px, py, nx, ny);
            px = nx;
            py = ny;
          }
        }
        noStroke();
      }
      // zaps between rods as each knocks into the next
      stroke(200, 255, 220, 230);
      strokeWeight(2);
      for (const z of this.zaps) {
        if (M.frame - z.born > 6) continue;
        const ta = { x: z.a.position.x + sin(z.a.angle) * 38, y: z.a.position.y - cos(z.a.angle) * 38 };
        const tb = { x: z.b.position.x + sin(z.b.angle) * 38, y: z.b.position.y - cos(z.b.angle) * 38 };
        let px = ta.x;
        let py = ta.y;
        for (let j = 1; j <= 4; j++) {
          const nx = lerp(ta.x, tb.x, j / 4) + (j < 4 ? random(-7, 7) : 0);
          const ny = lerp(ta.y, tb.y, j / 4) + (j < 4 ? random(-7, 7) : 0);
          line(px, py, nx, ny);
          px = nx;
          py = ny;
        }
      }
      noStroke();
      // CRITICAL: shockwaves and a giant radiation symbol bursting out from the impact
      if (this.criticalAt >= 0) {
        const f = M.frame - this.criticalAt;
        const c = this.critPos;
        if (f < 30) {
          const t = f / 30;
          noFill();
          stroke(C.glow[0], C.glow[1], C.glow[2], 230 * (1 - t));
          strokeWeight(8 * (1 - t) + 1);
          circle(c.x, c.y, f * 34);
          stroke(230, 255, 235, 160 * (1 - t));
          strokeWeight(3 * (1 - t) + 1);
          circle(c.x, c.y, f * 20);
          noStroke();
          // the trefoil
          push();
          translate(c.x, c.y);
          rotate(t * 1.2);
          const r = 40 + 220 * (1 - pow(1 - t, 3));
          blendMode(ADD);
          fill(C.glow[0], C.glow[1], C.glow[2], 120 * (1 - t));
          for (let k = 0; k < 3; k++) {
            const a = -HALF_PI + (k * TWO_PI) / 3;
            arc(0, 0, r * 2, r * 2, a - PI / 6, a + PI / 6, PIE);
          }
          circle(0, 0, r * 0.38);
          blendMode(BLEND);
          pop();
          blendMode(ADD);
          this.glow(c.x, c.y, 320 * (1 - t * 0.5), C.glow, 0.6 * (1 - t));
          blendMode(BLEND);
        }
        // the fireball: white core, orange flame, green edge
        if (f < 26) {
          const t = f / 26;
          const r = 30 + 150 * (1 - pow(1 - t, 2));
          noStroke();
          blendMode(ADD);
          this.glow(c.x, c.y - f * 1.5, r, [255, 150, 40], 0.85 * (1 - t));
          this.glow(c.x, c.y - f * 1.5, r * 0.55, [255, 240, 200], 0.9 * (1 - t));
          this.glow(c.x, c.y, r * 1.5, C.glow, 0.35 * (1 - t));
          blendMode(BLEND);
        }
        // shrapnel
        for (const p of this.shards) {
          const age = M.frame - p.born;
          if (age > 70) continue;
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.35;
          p.vx *= 0.985;
          p.a += p.va;
          if (age % 3 === 0) this.puff(p.x, p.y, 1, [70, 70, 64], 6); // smoke trail
          push();
          translate(p.x, p.y);
          rotate(p.a);
          noStroke();
          fill(150, 160, 155, 255 * (1 - age / 70));
          rect(-p.len / 2, -2.5, p.len, 5, 1);
          fill(C.glow[0], C.glow[1], C.glow[2], 255 * (1 - age / 70));
          rect(p.len / 2 - 3, -2.5, 3, 5);
          pop();
        }
      }
      // the bin: glowing goo, bubbling
      if (this.binAt >= 0) {
        const f = M.frame - this.binAt;
        const t = L.tray;
        const pulse = 0.7 + 0.3 * sin(f * 0.3);
        noStroke();
        fill(C.glow[0], C.glow[1], C.glow[2], 150 * pulse);
        for (const [dx, w] of [[-40, 50], [-5, 70], [30, 40], [-70, 30]]) ellipse(this.binPos.x + dx, t.y - 7, w, 6);
        blendMode(ADD);
        this.glow(this.binPos.x, t.y - 16, 110, C.glow, 0.25 * pulse);
        blendMode(BLEND);
        if (f % 5 === 0) this.puff(this.binPos.x + random(-60, 40), t.y - 10, 1, C.glow, 8);
        if (f % 40 === 0 && f > 0 && f < 160) this.sfx(M, 'bubble', 0.22); // blup
      }
    },

    /* Low toxic fog drifting along the floor; layer 0 is behind the machine, layer 1 in front. */
    drawFog(M, layer) {
      noStroke();
      const thick = 1 + 1.4 * (this.blowAt >= 0 ? constrain((M.frame - this.blowAt) / 60, 0, 1) : 0);
      for (let i = 0; i < 11; i++) {
        const speed = layer ? 0.7 : 0.35;
        const x = ((i * 190 + M.frame * speed + noise(i, layer * 9) * 300) % (SPEC.W + 500)) - 250;
        const y = 690 - (i % 4) * 22 - layer * 12 + noise(i * 3, M.frame * 0.01) * 24;
        fill(110, 200, 140, (layer ? 13 : 18) * thick);
        ellipse(x, y, 520, 90);
        fill(120, 130, 125, (layer ? 8 : 10) * thick);
        ellipse(x + 140, y + 14, 360, 60);
      }
    },

    /* Where the radioactive sphere rolls, the catwalk is left glowing. */
    drawResidue(M) {
      if (this.decon && !this.rinsed && M.state === 'run' && M.frame % 2 === 0) {
        const rolling = M.y > this.c3y(M.x) - 30 && this.washAt < 0;
        if (!this.inChamber(M, 0) && rolling) this.residue.push({ x: M.x, y: this.c3y(M.x) + 1, born: M.frame });
      }
      noStroke();
      for (const r of this.residue) {
        const t = 1 - (M.frame - r.born) / 150;
        if (t <= 0) continue;
        fill(C.glow[0], C.glow[1], C.glow[2], 110 * t);
        ellipse(r.x, r.y, 22, 5);
        fill(C.glow[0], C.glow[1], C.glow[2], 30 * t);
        ellipse(r.x, r.y + 4, 40, 14);
      }
    },

    /* A broken cable dangles from the ceiling and spits sparks. */
    drawCable(M) {
      const x0 = 870;
      const sway = (noise(5, M.frame * 0.02) - 0.5) * 30;
      const x1 = x0 + sway;
      const y1 = 112;
      noFill();
      stroke(18);
      strokeWeight(4);
      bezier(x0, 8, x0, 50, x1, 70, x1, y1);
      // copper ends
      stroke(200, 120, 60);
      strokeWeight(2);
      line(x1, y1, x1 - 4, y1 + 7);
      line(x1, y1, x1 + 4, y1 + 6);
      noStroke();
      if (random() < 0.05) {
        if (M.state === 'run' && (this.cableZapAt === undefined || M.frame - this.cableZapAt > 40)) {
          this.cableZapAt = M.frame;
          this.sfx(M, 'zap', 0.12);
        }
        this.burst(x1, y1 + 6, [170, 220, 255], 6, 4);
        blendMode(ADD);
        this.glow(x1, y1 + 6, 60, [140, 200, 255], 0.5);
        blendMode(BLEND);
      }
      // a slow drip of steam from a cracked pipe joint
      if (M.frame % 40 === 0) this.puff(320, 40, 3, [190, 200, 195], 14);
      // the lab's background hum, kept going all run
      if (M.state === 'run' && M.frame % 145 === 1) this.sfx(M, 'hum', 0.2);
    },

    /* When the breaker trips, an arc runs up its cable to the latch. */
    drawArc(M) {
      if (this.arcAt < 0) return;
      const f = M.frame - this.arcAt;
      if (f > 14) return;
      const b = L.breaker;
      const wh = L.wheel;
      const path = [
        { x: b.x + b.w - 6, y: b.y },
        { x: b.x + b.w - 6, y: wh.y - wh.r - 22 },
        { x: wh.x - 10, y: wh.y - wh.r - 22 },
        { x: wh.x, y: wh.y - wh.r - 10 },
      ];
      // the bolt reaches further along the cable each frame
      const reach = min(1, f / 6) * (path.length - 1);
      stroke(190, 230, 255, 230 * (1 - f / 15));
      strokeWeight(2);
      noFill();
      for (let i = 0; i < reach; i++) {
        const a = path[i];
        const c = path[i + 1];
        const part = min(1, reach - i);
        let px = a.x;
        let py = a.y;
        for (let j = 1; j <= 6; j++) {
          const t = (j / 6) * part;
          const nx = lerp(a.x, c.x, t) + (j < 6 ? random(-5, 5) : 0);
          const ny = lerp(a.y, c.y, t) + (j < 6 ? random(-5, 5) : 0);
          line(px, py, nx, ny);
          px = nx;
          py = ny;
        }
      }
      noStroke();
      blendMode(ADD);
      const end = reach >= path.length - 1 ? path[path.length - 1] : path[floor(reach)];
      this.glow(end.x, end.y, 70, [140, 200, 255], 0.6 * (1 - f / 15));
      blendMode(BLEND);
    },

    /* Swirling rings and lightning while the vortex holds the sphere; a cracked cell after the blast. */
    drawVortex(M) {
      const V = L.vortex;
      if (this.blowAt >= 0) {
        // the cell's glass is shattered and smoking
        stroke(200, 230, 210, 150);
        strokeWeight(1.5);
        const cx = L.core.x;
        const cy = L.core.base - 36;
        for (const [dx, dy] of [[-14, -20], [12, -24], [16, 10], [-12, 18], [2, 26]]) line(cx, cy, cx + dx, cy + dy);
        noStroke();
        if (M.frame % 6 === 0 && M.frame - this.blowAt < 150) this.puff(cx, L.core.base - 70, 1, [70, 72, 66], 20);
        return;
      }
      if (this.vortexAt < 0) return;
      const f = M.frame - this.vortexAt;
      const grow = min(1, f / 15);
      noFill();
      for (let i = 0; i < 4; i++) {
        const a = f * (0.25 + i * 0.07) + i * 1.7;
        stroke(C.glow[0], C.glow[1], C.glow[2], (150 - i * 25) * grow);
        strokeWeight(3 - i * 0.5);
        const w = (70 + i * 34) * grow;
        arc(V.x, V.y, w, w * 0.55, a, a + PI * 1.1);
        arc(V.x, V.y, w, w * 0.55, a + PI, a + PI * 1.6);
      }
      // lightning from the vacuum tube down into the sphere
      stroke(210, 255, 225, 220);
      strokeWeight(2);
      for (let b = 0; b < 2; b++) {
        let px = L.core.x + random(-6, 6);
        let py = L.core.base - 72;
        for (let j = 1; j <= 5; j++) {
          const nx = lerp(L.core.x, M.x, j / 5) + (j < 5 ? random(-12, 12) : 0);
          const ny = lerp(L.core.base - 72, M.y, j / 5) + (j < 5 ? random(-6, 6) : 0);
          line(px, py, nx, ny);
          px = nx;
          py = ny;
        }
      }
      noStroke();
    },

    /* The core smashes through the ceiling: flash, shockwave, falling debris. */
    drawBreach(M) {
      if (this.flash > 0.01) {
        noStroke();
        fill(210, 255, 220, 170 * this.flash);
        rect(0, 0, SPEC.W, SPEC.H);
        this.flash *= 0.82;
      }
      if (this.breachAt < 0) return;
      const f = M.frame - this.breachAt;
      if (f < 24) {
        noFill();
        stroke(C.glow[0], C.glow[1], C.glow[2], 220 * (1 - f / 24));
        strokeWeight(6 * (1 - f / 24) + 1);
        ellipse(L.core.x, 4, f * 40, f * 16);
        noStroke();
      }
    },

    drawSteam() {
      noStroke();
      for (const p of this.steam) {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.97;
        p.vy *= 0.98;
        p.r += p.grow || 0.6;
        p.life -= p.decay || 0.02;
        fill(p.col[0], p.col[1], p.col[2], (p.a || 70) * p.life);
        circle(p.x, p.y, p.r);
      }
      this.steam = this.steam.filter((p) => p.life > 0);
      if (this.steam.length > 320) this.steam.splice(0, this.steam.length - 320);
    },

    paintVignette() {
      const g = createGraphics(SPEC.W, SPEC.H);
      g.pixelDensity(1);
      const ctx = g.drawingContext;
      const grad = ctx.createRadialGradient(SPEC.W / 2, SPEC.H * 0.45, SPEC.H * 0.35, SPEC.W / 2, SPEC.H * 0.45, SPEC.W * 0.75);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, SPEC.W, SPEC.H);
      return g;
    },

    /* How far the rinse cycle has got: 0 before it starts, 1 when the sphere is clean. */
    washProgress(M) {
      if (this.washAt < 0) return 0;
      return constrain((M.frame - this.washAt) / L.rinse.frames, 0, 1);
    },

    /* Is the ball inside the chamber? (It must be low enough too: the upper catwalks pass over it.) */
    inChamber(M, margin) {
      return M.state === 'run' && M.y > L.chamber.top && M.x > L.chamber.x1 + margin && M.x < L.chamber.x2 - margin;
    },

    /* What comes out of decontamination: a radioactive sphere, the same size as the ball,
     * drawn where the ball is. It rolls and crackles until the rinse shower. */
    drawOrb(M) {
      if (!this.decon || this.rinsed || M.state !== 'run') return;
      const R = SPEC.BALL_R;
      if (this.inChamber(M, R)) {
        this.orbLast = M.x;
        return; // still in the chamber, behind the gas
      }
      // turn the marking by how far it has rolled
      const dx = M.x - (this.orbLast === undefined ? M.x : this.orbLast);
      this.orbLast = M.x;
      this.orbRoll = (this.orbRoll || 0) + dx / R;
      const f = M.frame;
      const pulse = 0.75 + 0.25 * sin(f * 0.4);
      const k = this.washProgress(M); // 0 = radioactive green, 1 = clean orange
      const mix = (a, b) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
      // trail
      this.orbTrail = this.orbTrail || [];
      this.orbTrail.push({ x: M.x, y: M.y });
      if (this.orbTrail.length > 10) this.orbTrail.shift();
      noStroke();
      this.orbTrail.forEach((p, i) => {
        fill(C.glow[0], C.glow[1], C.glow[2], (10 + i * 5) * (1 - k));
        circle(p.x, p.y, R * (0.6 + i * 0.12));
      });
      // halo
      for (let r = 4; r >= 1; r--) {
        fill(C.glow[0], C.glow[1], C.glow[2], 22 * pulse * (1 - k));
        circle(M.x, M.y, R * 2 + r * 11 * pulse);
      }
      push();
      translate(M.x, M.y);
      // the orb, fading from radioactive green to the ball's own orange as it is rinsed
      fill(...mix([40, 120, 60], [190, 55, 28]));
      circle(0, 0, R * 2);
      fill(...mix([110, 255, 140], [255, 90, 54]));
      circle(-2, -2, R * 1.7);
      fill(...mix([220, 255, 225], [255, 225, 205]), 200 * (1 - k * 0.6));
      circle(-5, -6, R * 0.7);
      push();
      rotate(this.orbRoll || 0);
      // the trefoil marking washes off...
      fill(15, 45, 20, 220 * (1 - k));
      for (let j = 0; j < 3; j++) {
        const c = -HALF_PI + (j * TWO_PI) / 3;
        arc(0, 0, R * 1.5, R * 1.5, c - PI / 6, c + PI / 6, PIE);
      }
      fill(...mix([110, 255, 140], [255, 90, 54]));
      circle(0, 0, R * 0.45);
      fill(15, 45, 20, 220 * (1 - k));
      circle(0, 0, R * 0.26);
      // ...and the ball's stripe shows through
      stroke(255, 232, 214, 255 * k);
      strokeWeight(R * 0.34);
      strokeCap(SQUARE);
      line(-R + 2, 0, R - 2, 0);
      noStroke();
      pop();
      noFill();
      stroke(...mix([15, 45, 20], [34, 20, 14]));
      strokeWeight(2.5);
      circle(0, 0, R * 2);
      if (k > 0.6) {
        pop();
        return; // nearly clean: no more crackle
      }
      // crackling arcs of energy; random() is seeded, so the crackle is the same every run
      stroke(200, 255, 210, 200);
      strokeWeight(1.5);
      for (let k = 0; k < 2; k++) {
        if (random() < 0.5) continue;
        let a = random(TWO_PI);
        let r = R + 2;
        let px = cos(a) * r;
        let py = sin(a) * r;
        for (let j = 0; j < 3; j++) {
          a += random(-0.5, 0.5);
          r += random(4, 8);
          const nx = cos(a) * r;
          const ny = sin(a) * r;
          line(px, py, nx, ny);
          px = nx;
          py = ny;
        }
      }
      pop();
      // a Geiger counter clicks wildly near it (random() is seeded, so the clicks repeat exactly)
      if (k < 0.5 && (this.geigerAt === undefined || M.frame - this.geigerAt >= 52)) {
        this.geigerAt = M.frame;
        this.sfx(M, 'geiger', 0.5);
      }
    },

    runMechanisms(M) {
      // a stop post: the lever's right arm can only rise so far
      if (this.lever.angle < -L.lever.tilt) {
        Body.setAngle(this.lever, -L.lever.tilt);
        Body.setAngularVelocity(this.lever, 0);
      }
      // the lever's right arm rises into the breaker, which cuts power to the magnetic latch
      if (!this.released && this.lever.angle < -0.05) {
        this.released = true;
        this.log.release = M.frame;
        Composite.remove(M.world, this.latch);
        this.sfx(M, 'relay', 0.7);
        this.sfx(M, 'zap', 0.6);
        const b = L.breaker;
        this.burst(b.x + b.w / 2, b.y + b.h, [140, 200, 255], 18, 6);
        this.arcAt = M.frame;
        this.shake = max(this.shake, 3);
      }
      // the valve wheel winds the door chain: the further it turns, the higher the door
      const turn = constrain(this.wheel.angle, 0, 1.4);
      const lift = (turn / 1.4) * L.door.rise;
      Body.setPosition(this.door, { x: L.door.x, y: this.doorBottom - L.door.h / 2 - lift });
      // the wheel's ratchet clicks as it turns
      const clicks = floor(turn / 0.2);
      if (clicks > this.clicks) {
        this.clicks = clicks;
        M.note(55 + clicks, 0.25, 'pluck');
      }
      if (lift > L.door.rise * 0.9 && this.doorOpenAt < 0) {
        this.doorOpenAt = M.frame;
        this.log.doorOpen = M.frame;
        this.sfx(M, 'clunk', 0.9);
        this.shake = max(this.shake, 5);
        this.burst(L.door.x, this.door.position.y + L.door.h / 2, [160, 160, 150], 10, 3);
        this.puff(L.door.x, this.door.position.y + L.door.h / 2, 6, [120, 120, 110], 16);
      }
      // inside the chamber the ball is hidden by the decontamination gas
      if (this.inChamber(M, 18)) this.decon = true;
      this.runVortex(M);
      this.runWash(M);
      M.ballVisible = !this.decon || this.rinsed; // in between, the radioactive sphere is drawn in its place
      // once the pump starts, the core accelerates up its tube
      if (this.vacuumAt >= 0 && this.coreGoneAt < 0) {
        this.coreV += 0.6;
        this.coreY -= this.coreV;
        if (frameCountSince(M, this.vacuumAt) % 4 === 0) this.burst(L.core.x, this.coreY + 20, C.glow, 3, 2);
        if (this.coreY < 8 && this.breachAt < 0) {
          // it smashes through the ceiling
          this.breachAt = M.frame;
          this.log.breach = M.frame;
          this.flash = 1;
          this.shake = 9;
          this.sfx(M, 'blast', 0.9);
          M.note(72, 0.3, 'bell');
          M.note(79, 0.3, 'bell');
          for (let i = 0; i < 26; i++) {
            this.sparks.push({ x: L.core.x + random(-50, 50), y: random(4, 20), vx: random(-3, 3), vy: random(0, 3), col: [90, 90, 84], life: 1, size: random(4, 9), decay: 0.012 });
          }
          this.burst(L.core.x, 10, C.glow, 30, 8);
          this.puff(L.core.x, 20, 14, [120, 125, 118], 30);
        }
        if (this.coreY < -40) {
          this.coreGoneAt = M.frame;
          M.note(88, 0.5, 'bell');
        }
      }
      // the alarm: a two-tone siren for the first seconds of the extraction
      if (this.vacuumAt >= 0) {
        const f = frameCountSince(M, this.vacuumAt);
        if (f === 6) {
          this.sfx(M, 'pump', 0.7); // the pump spins up, and the power surge knocks out the lights
          this.shake = max(this.shake, 4);
        }
        if (f % 32 === 10 && f < 80 && this.vortexAt < 0) this.sfx(M, 'klaxon', 0.45);
      }
      // hook wobble after it is struck
      this.hookShake *= 0.85;
    },

    /* The pump, still running after the core is gone, grabs the sphere as it passes the vault
     * and whirls it in a vortex until the pump overloads and blasts it back up the catwalk. */
    runVortex(M) {
      const V = L.vortex;
      if (M.state !== 'run') return;
      if (this.breachAt >= 0 && this.vortexAt < 0 && this.decon && M.x > V.trigger && M.y > L.core.base) {
        this.vortexAt = M.frame;
        this.vStart = { x: M.x, y: M.y };
        this.log.vortex = M.frame;
        this.sfx(M, 'pump', 0.85); // the pump howls back up
        this.shake = max(this.shake, 3);
      }
      if (this.vortexAt < 0 || this.blowAt >= 0) return;
      const f = M.frame - this.vortexAt;
      if (f < V.frames) {
        // rise into the vortex, then circle faster and wider
        const t = min(1, f / 18);
        const e = t * t * (3 - 2 * t);
        const rad = V.r * min(1, f / 24) * (1 + 0.15 * sin(f * 0.7));
        const a = f * (0.35 + f * 0.006);
        const x = lerp(this.vStart.x, V.x, e) + cos(a) * rad;
        const y = lerp(this.vStart.y, V.y, e) + sin(a) * rad * 0.55;
        M.teleport(x, y, -sin(a) * 2, cos(a) * 1.2);
        if (f % 5 === 0) M.note(60 + floor(f / 5) * 2, 0.22, 'pluck'); // the spin winds up
        if (f % 32 === 16) this.sfx(M, 'klaxon', 0.5); // the alarm again
        if (f % 14 === 7) this.sfx(M, 'zap', 0.4); // lightning into the sphere
        this.shake = max(this.shake, 1.5);
        // debris sucked in from all around
        for (let i = 0; i < 2; i++) {
          const da = random(TWO_PI);
          const dr = random(110, 170);
          this.sparks.push({ x: V.x + cos(da) * dr, y: V.y + sin(da) * dr * 0.7, vx: -cos(da) * 7, vy: -sin(da) * 5 - 1.5, col: random() < 0.5 ? C.glow : [120, 120, 112], life: 1, size: random(2, 5), decay: 0.06 });
        }
      } else {
        // overload: the pump blows and the blast throws the sphere back down the way it came
        this.blowAt = M.frame;
        this.log.blow = M.frame;
        M.teleport(M.x, M.y, V.blow[0], V.blow[1]);
        this.flash = 0.8;
        this.shake = 11;
        this.sfx(M, 'explosion', 1);
        M.note(31, 0.6, 'thunk');
        this.burst(V.x, V.y, [255, 170, 70], 40, 9);
        this.burst(V.x, V.y, C.glow, 30, 7);
        this.puff(V.x, V.y, 18, [70, 72, 66], 34);
        // chunks of the wall
        const H = L.hole;
        for (let i = 0; i < 34; i++) {
          const a = random(TWO_PI);
          const v = random(3, 11);
          this.sparks.push({ x: H.x + cos(a) * H.r * 0.6, y: H.y + sin(a) * H.r * 0.6, vx: cos(a) * v, vy: sin(a) * v - 3, col: [92, 96, 90], life: 1, size: random(5, 12), decay: 0.011 });
        }
        this.puff(H.x, H.y, 24, [110, 112, 104], 40); // concrete dust
      }
    },

    /* The rinse cycle: jets of water catch the sphere under the shower and spin it clean,
     * then let the orange ball go into the lift. */
    runWash(M) {
      const W = L.rinse;
      if (M.state !== 'run' || this.rinsed) return;
      if (this.blowAt >= 0 && this.washAt < 0 && M.x > W.x - 30 && M.y > L.core.base) {
        this.washAt = M.frame;
        this.rinseAt = M.frame;
        this.washStart = { x: M.x, y: M.y };
        this.log.wash = M.frame;
        this.sfx(M, 'water', 0.6);
        this.sfx(M, 'hiss', 0.35);
        this.shake = max(this.shake, 2);
      }
      if (this.washAt < 0) return;
      const f = M.frame - this.washAt;
      if (f < W.frames) {
        const t = min(1, f / 8);
        const e = t * t * (3 - 2 * t);
        const a = f * 0.6;
        const x = lerp(this.washStart.x, W.hold.x, e) + cos(a) * 5 * e;
        const y = lerp(this.washStart.y, W.hold.y, e) + sin(a) * 4 * e;
        M.teleport(x, y, -sin(a) * 1.5, cos(a) * 1.2);
        if (f % 3 === 0) this.puff(x + random(-14, 14), y, 2, [215, 230, 235], 20);
        if (f % 2 === 0) this.burst(x, y - 12, [120, 190, 255], 2, 3);
        if (f % 14 === 0) M.note(74 + (f % 28 === 0 ? 5 : 0), 0.1, 'pluck'); // bubbling
      } else {
        this.rinsed = true;
        this.rinsedAt = M.frame;
        this.log.rinse = M.frame;
        M.teleport(M.x, M.y, W.release[0], W.release[1]);
        M.note(81, 0.35, 'bell');
        M.note(86, 0.3, 'bell');
        this.puff(M.x, M.y, 16, [215, 230, 235], 28);
      }
    },

    /* ---------- the static picture, painted once ---------- */
    paintBackground() {
      const S = SPEC;
      let g = createGraphics(S.W, S.H);
      g.pixelDensity(1);
      // concrete wall, darker at the top (solid fill first, so the layer has no see-through pixels)
      g.background(...C.wallTop);
      g.noStroke();
      for (let y = 0; y < S.H; y += 4) {
        const t = y / S.H;
        g.fill(lerp(C.wallTop[0], C.wallBottom[0], t), lerp(C.wallTop[1], C.wallBottom[1], t), lerp(C.wallTop[2], C.wallBottom[2], t));
        g.rect(0, y, S.W, 4);
      }
      // poured-concrete panels
      g.strokeWeight(1);
      g.stroke(0, 0, 0, 60);
      for (let x = 0; x < S.W; x += 160) g.line(x, 0, x, S.H);
      for (let y = 0; y < S.H; y += 120) g.line(0, y, S.W, y);
      g.stroke(255, 255, 255, 10);
      for (let x = 1; x < S.W; x += 160) g.line(x, 0, x, S.H);
      for (let y = 1; y < S.H; y += 120) g.line(0, y, S.W, y);
      // grime blotches and water streaks
      g.noStroke();
      for (let i = 0; i < 220; i++) {
        g.fill(0, 0, 0, random(6, 18));
        g.ellipse(random(S.W), random(S.H), random(20, 120), random(10, 70));
      }
      for (let i = 0; i < 60; i++) {
        const x = random(S.W);
        const y = random(S.H * 0.7);
        g.stroke(random() < 0.3 ? color(110, 60, 30, 40) : color(0, 0, 0, 40));
        g.strokeWeight(random(2, 7));
        g.line(x, y, x + random(-3, 3), y + random(40, 180));
      }
      // cracks
      g.stroke(0, 0, 0, 120);
      g.strokeWeight(1.2);
      for (let i = 0; i < 10; i++) {
        let x = random(S.W);
        let y = random(S.H);
        for (let j = 0; j < 8; j++) {
          const nx = x + random(-18, 18);
          const ny = y + random(4, 20);
          g.line(x, y, nx, ny);
          x = nx;
          y = ny;
        }
      }

      // ceiling and its pipes
      g.noStroke();
      g.fill(14, 17, 16);
      g.rect(0, 0, S.W, 8);
      this.paintPipe(g, 0, 16, S.W, 7, [84, 92, 88]);
      this.paintPipe(g, 0, 34, S.W, 5, [100, 70, 50]);
      // the hook's trolley rail
      g.fill(...C.steelDark);
      g.rect(560, 50, 160, 10);
      g.fill(...C.steelHi);
      g.rect(560, 50, 160, 2);
      // the hoist trolley, in safety yellow
      g.fill(...C.hazard);
      g.rect(622, 44, 36, 20, 3);
      g.fill(20);
      g.rect(626, 52, 28, 3);
      g.fill(...C.steelDark);
      g.circle(630, 46, 7);
      g.circle(650, 46, 7);

      // stencilled lab name
      g.noStroke();
      g.textFont('Courier New');
      g.textStyle(BOLD);
      g.textSize(34);
      g.fill(200, 200, 190, 38);
      g.textAlign(LEFT, BASELINE);
      // (the lab name is on the observation window's frame now)

      // a crooked radiation sign between the first two catwalks
      g.push();
      g.translate(300, 268);
      g.rotate(-0.12);
      g.fill(30, 30, 28, 200);
      g.rect(-42, -42, 84, 84, 4);
      g.fill(200, 160, 30, 170);
      g.rect(-38, -38, 76, 76, 3);
      this.paintTrefoil(g, 0, -6, 24, [25, 22, 18, 220], [200, 160, 30, 255]);
      g.fill(25, 22, 18, 220);
      g.textSize(10);
      g.textAlign(CENTER, CENTER);
      g.text('RADIATION', 0, 27);
      g.pop();
      // a danger plate by the chamber
      g.push();
      g.translate(585, 455);
      g.rotate(0.06);
      g.fill(25, 25, 22, 220);
      g.rect(-46, -20, 92, 40, 3);
      g.fill(190, 40, 30, 200);
      g.rect(-43, -17, 86, 16, 2);
      g.fill(230, 225, 210, 200);
      g.textSize(11);
      g.textAlign(CENTER, CENTER);
      g.text('DANGER', 0, -9);
      g.fill(200, 200, 190, 180);
      g.textSize(8);
      g.text('HIGH RADIATION', 0, 8);
      g.pop();

      // floor
      g.fill(26, 29, 27);
      g.rect(0, 696, S.W, 24);
      g.fill(60, 66, 62);
      g.rect(0, 696, S.W, 2);

      // Everything from here on stands in front of the wall. It goes on a second, see-through
      // layer, so the blast can open a hole in the wall behind it.
      const back = g;
      g = createGraphics(S.W, S.H);
      g.pixelDensity(1);
      g.textFont('Courier New');
      g.textStyle(BOLD);
      this.front = g;

      // the upper catwalks hang on wall brackets (catwalk 3 and its posts have layers of their own)
      for (const w of [L.catwalk1, L.catwalk2]) {
        const [x1, y1, x2, y2] = w;
        for (let i = 1; i < 4; i++) {
          const x = lerp(x1, x2, i / 4);
          const y = lerp(y1, y2, i / 4) + 6;
          g.stroke(...C.steelDark);
          g.strokeWeight(4);
          g.line(x, y, x - 22, y + 34);
          g.line(x - 22, y + 34, x - 22, y);
        }
      }
      g.noStroke();

      // the core vault's pedestal, behind catwalk 3
      const k = L.core;
      g.fill(48, 54, 50);
      g.rect(k.x - 34, k.base, 68, 696 - k.base);
      g.fill(...C.steelHi);
      g.rect(k.x - 34, k.base, 68, 3);
      g.fill(...C.hazard, 150);
      for (let y = k.base + 10; y < 690; y += 26) g.quad(k.x - 34, y, k.x + 34, y + 10, k.x + 34, y + 18, k.x - 34, y + 8);
      g.fill(200, 200, 190, 120);
      g.textSize(10);
      g.textAlign(CENTER, CENTER);
      g.text('CORE VAULT', k.x, k.base - 82);

      // the rinse shower's supply pipe, from the wall by the lift
      g.fill(90, 120, 140);
      g.rect(L.rinse.x + 20, 548, 1206 - (L.rinse.x + 20), 8, 3);
      g.rect(L.rinse.x + 16, 540, 10, 24, 2);

      // the catwalks themselves
      for (const w of this.walls) if (w !== this.walls[3]) this.paintBeam(g, w.seg, w.seg.x1 === w.seg.x2);
      this.paintBeam(g, this.shelf.seg, false);

      // the waste tray under the lever
      const t = L.tray;
      g.fill(52, 58, 52);
      g.rect(t.x1 - 6, t.y - t.lip, t.x2 - t.x1 + 12, t.lip + 6, 2);
      g.fill(36, 40, 36);
      g.rect(t.x1 + 6, t.y - t.lip, t.x2 - t.x1 - 12, t.lip - 6);
      g.fill(...C.steelHi);
      g.rect(t.x1 - 6, t.y - t.lip, 12, 3);
      g.rect(t.x2 - 6, t.y - t.lip, 12, 3);
      g.fill(200, 200, 190, 90);
      g.textSize(12);
      g.textAlign(CENTER, CENTER);
      g.text('SPENT RODS', (t.x1 + t.x2) / 2, t.y - 14);

      // the lever's A-frame, standing on the chamber roof
      g.stroke(...C.steelDark);
      g.strokeWeight(7);
      g.line(L.lever.x, L.lever.y, L.lever.x - 26, L.core.base);
      g.line(L.lever.x, L.lever.y, L.lever.x + 16, L.core.base);
      g.noStroke();

      // the valve wheel's wall plate, and the breaker's cable up to the magnetic latch
      const wh = L.wheel;
      g.fill(...C.steelDark);
      g.rect(wh.x - 58, wh.y - 58, 116, 116, 6);
      g.fill(...C.steel);
      for (const [dx, dy] of [[-48, -48], [48, -48], [-48, 48], [48, 48]]) g.circle(wh.x + dx, wh.y + dy, 7);
      const b = L.breaker;
      g.noFill();
      g.stroke(20, 20, 20);
      g.strokeWeight(4);
      g.beginShape();
      g.vertex(b.x + b.w - 6, b.y);
      g.vertex(b.x + b.w - 6, wh.y - wh.r - 22);
      g.vertex(wh.x - 10, wh.y - wh.r - 22);
      g.endShape();
      g.noStroke();

      // (the credit is a live sign now: see drawSign)
      return back;
    },

    paintPipe(g, x1, y, x2, r, col) {
      g.noStroke();
      g.fill(col[0] * 0.6, col[1] * 0.6, col[2] * 0.6);
      g.rect(x1, y - r, x2 - x1, r * 2);
      g.fill(...col);
      g.rect(x1, y - r, x2 - x1, r);
      g.fill(col[0] * 1.4, col[1] * 1.4, col[2] * 1.4);
      g.rect(x1, y - r + 1, x2 - x1, 1.5);
      for (let x = x1 + 90; x < x2; x += 230) {
        g.fill(col[0] * 0.5, col[1] * 0.5, col[2] * 0.5);
        g.rect(x, y - r - 3, 10, r * 2 + 6, 2);
      }
    },

    // a steel catwalk: grating on top, hazard stripes on its edge, flecks of rust
    paintBeam(g, seg, upright) {
      const { x1, y1, x2, y2 } = seg;
      const len = dist(x1, y1, x2, y2);
      g.push();
      g.translate(x1, y1);
      g.rotate(atan2(y2 - y1, x2 - x1));
      g.noStroke();
      g.fill(...C.steel);
      g.rect(0, -6, len, 12);
      g.fill(...C.steelHi);
      g.rect(0, -6, len, 2.5);
      if (!upright) {
        g.fill(28, 31, 29);
        for (let d = 6; d < len - 6; d += 9) g.rect(d, -2.5, 5, 3);
      }
      // hazard stripes along the edge
      g.fill(...C.hazard, 210);
      g.rect(0, 2, len, 4);
      g.fill(20, 20, 18, 220);
      for (let d = 0; d < len - 8; d += 12) g.quad(d, 2, d + 6, 2, d + 4, 6, d - 2, 6);
      // rust
      for (let i = 0; i < len / 30; i++) {
        g.fill(C.rust[0], C.rust[1], C.rust[2], random(60, 140));
        g.ellipse(random(len), random(-5, 5), random(4, 14), random(2, 5));
      }
      g.pop();
    },

    paintTrefoil(g, x, y, r, ink, paper) {
      g.noStroke();
      g.fill(...ink);
      for (let k = 0; k < 3; k++) {
        const c = -HALF_PI + (k * TWO_PI) / 3;
        g.arc(x, y, r * 2, r * 2, c - PI / 6, c + PI / 6, PIE);
      }
      g.fill(...paper);
      g.circle(x, y, r * 0.62);
      g.fill(...ink);
      g.circle(x, y, r * 0.38);
    },

    /* ---------- moving parts ---------- */
    drawLights(M) {
      noStroke();
      L.lamps.forEach((x, i) => {
        // old tubes that flicker; noise() is seeded, so the flicker is the same every run
        const n = noise(i * 17.3, M.frame * 0.12);
        let on = n > 0.62 ? 0.15 : n > 0.3 ? 1 : 0.55;
        let tint = [255, 236, 190];
        if (this.arcAt >= 0 && M.frame - this.arcAt < 8) on *= 0.3; // brownout as the breaker trips
        if (this.vacuumAt >= 0) {
          const f = M.frame - this.vacuumAt;
          if (f >= 6 && f < 20) on = 0; // the pump's surge blows the lights
          else if (f >= 20) {
            tint = [255, 70, 50]; // emergency lighting
            on = 0.8 + 0.4 * sin(f * 0.32);
          }
          if (this.vortexAt >= 0 && this.blowAt < 0) on *= random() < 0.35 ? 0.1 : 1.4; // the vortex drains the power
          if (this.blowAt >= 0 && M.frame - this.blowAt < 10) on = 0;
        }
        fill(tint[0], tint[1], tint[2], 14 * on);
        triangle(x - 22, 50, x - 210, 696, x + 210, 696);
        fill(tint[0], tint[1], tint[2], 12 * on);
        triangle(x - 18, 50, x - 110, 696, x + 110, 696);
        // the lamp housing
        fill(...C.steelDark);
        rect(x - 30, 40, 60, 10, 2);
        stroke(...C.steelDark);
        strokeWeight(2);
        line(x - 20, 20, x - 20, 40);
        line(x + 20, 20, x + 20, 40);
        noStroke();
        fill(tint[0], tint[1], tint[2], 40 + 200 * min(on, 1));
        rect(x - 24, 49, 48, 4, 2);
      });
      // glowing puddles on the floor
      const p = 0.6 + 0.4 * sin(M.frame * 0.08);
      for (const [x, w] of [[470, 120], [1020, 90]]) {
        fill(C.glow[0], C.glow[1], C.glow[2], 30 * p);
        ellipse(x, 703, w * 1.6, 16);
        fill(C.glow[0], C.glow[1], C.glow[2], 70 * p);
        ellipse(x, 703, w, 7);
      }
    },

    drawCoreTube(M) {
      const k = L.core;
      const top = k.base;
      // glass tube up to the ceiling
      noStroke();
      fill(140, 200, 170, 26);
      rect(k.x - 13, 0, 26, top);
      stroke(160, 220, 190, 70);
      strokeWeight(2);
      line(k.x - 13, 0, k.x - 13, top - 70);
      line(k.x + 13, 0, k.x + 13, top - 70);
      // steel bands
      noStroke();
      fill(...C.steel);
      for (let y = 60; y < top - 80; y += 90) rect(k.x - 16, y, 32, 6, 1);
      // the containment cell on the chamber roof
      fill(30, 40, 34, 200);
      rect(k.x - 22, top - 70, 44, 70, 4);
      fill(150, 230, 190, 40);
      rect(k.x - 17, top - 64, 34, 58, 3);
      // the core: it pulses in its cell, then rushes up the tube
      const pulse = 0.8 + 0.2 * sin(M.frame * 0.2);
      const y = this.coreY;
      if (this.coreGoneAt < 0) {
        for (let r = 4; r >= 1; r--) {
          fill(C.glow[0], C.glow[1], C.glow[2], 22 * pulse);
          circle(k.x, y, k.r * 2 + r * 12 * pulse);
        }
        fill(200, 255, 210);
        circle(k.x, y, k.r * 2);
        fill(C.glow[0], C.glow[1], C.glow[2]);
        circle(k.x, y, k.r * 1.4);
        // a streak behind it while it is moving
        if (this.coreV > 1) {
          fill(C.glow[0], C.glow[1], C.glow[2], 60);
          rect(k.x - 9, y, 18, min(this.coreV * 6, top - 70 - y));
        }
      }
      // the cell glows less once it is empty
      fill(C.glow[0], C.glow[1], C.glow[2], this.coreGoneAt < 0 ? 30 * pulse : 8);
      rect(k.x - 17, top - 64, 34, 58, 3);
      // cell frame
      noFill();
      stroke(...C.steelHi);
      strokeWeight(2);
      rect(k.x - 22, top - 70, 44, 70, 4);
      noStroke();
    },

    drawChains(M) {
      // the door chain: from the drum on the wheel's axle, over a pulley, down to the door
      const wp = this.wheel.position;
      const p = L.pulley;
      const doorTop = this.door.position.y - L.door.h / 2;
      this.chainLine(wp.x, wp.y, p.x, p.y);
      this.chainLine(p.x, p.y, p.x, doorTop);
      fill(...C.steelDark);
      circle(p.x, p.y, 22);
      fill(...C.steel);
      circle(p.x, p.y, 8);
    },

    chainLine(x1, y1, x2, y2) {
      const d = dist(x1, y1, x2, y2);
      const n = floor(d / 9);
      noFill();
      strokeWeight(2);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const x = lerp(x1, x2, t);
        const y = lerp(y1, y2, t);
        stroke(i % 2 ? color(110, 105, 95) : color(150, 140, 120));
        if (abs(x2 - x1) > abs(y2 - y1)) ellipse(x, y, i % 2 ? 9 : 10, i % 2 ? 2 : 5);
        else ellipse(x, y, i % 2 ? 2 : 5, i % 2 ? 9 : 10);
      }
      noStroke();
    },

    drawLever() {
      const lv = this.lever;
      push();
      translate(lv.position.x, lv.position.y);
      rotate(lv.angle);
      noStroke();
      fill(96, 60, 38);
      rect(-L.lever.len / 2, -6, L.lever.len, 12, 2);
      fill(150, 96, 58);
      rect(-L.lever.len / 2, -6, L.lever.len, 3, 2);
      fill(...C.rust, 160);
      for (let i = 0; i < 6; i++) ellipse(-90 + i * 36 + (i % 2) * 7, (i % 3) - 1, 12, 4);
      pop();
      fill(...C.steelDark);
      circle(lv.position.x, lv.position.y, 18);
      fill(...C.steelHi);
      circle(lv.position.x, lv.position.y, 7);
    },

    drawHook(M) {
      // a lead-shielded sample cask, hanging from the overhead hoist on a steel cable
      const k = L.hook;
      const h = this.hook.position;
      const a = atan2(k.pinX - h.x, h.y - k.pinY) + this.hookShake * 0.2 * sin(this.hookShake * 30); // hang from the cable, and judder when struck
      const r = k.r;
      // the cable, down to the hoist hook just above the cask
      const hx = h.x - sin(a) * (r + 18);
      const hy = h.y - cos(a) * (r + 18);
      stroke(40, 44, 42);
      strokeWeight(3);
      line(k.pinX, k.pinY + 6, hx, hy);
      stroke(150, 158, 152);
      strokeWeight(1);
      line(k.pinX, k.pinY + 6, hx, hy);
      push();
      translate(h.x, h.y);
      rotate(a);
      // the hoist block and its yellow crane hook through the cask's lifting bail
      noStroke();
      fill(...C.hazard);
      rect(-7, -r - 24, 14, 10, 2);
      noFill();
      stroke(...C.hazard);
      strokeWeight(4);
      arc(0, -r - 8, 12, 12, -HALF_PI, PI);
      stroke(...C.steelDark);
      strokeWeight(3);
      arc(0, -r - 2, 26, 16, PI, TWO_PI); // the bail
      noStroke();
      // the cask body: dull lead grey, with a domed lid and a heavy base ring
      const w = r * 2;
      const ht = r * 2 + 4;
      fill(86, 92, 96);
      rect(-w / 2, -ht / 2, w, ht, 6);
      fill(120, 128, 132);
      rect(-w / 2 + 4, -ht / 2 + 2, 5, ht - 4, 2); // highlight
      fill(54, 58, 62);
      rect(-w / 2 - 2, -ht / 2 - 2, w + 4, 8, 3); // lid flange
      rect(-w / 2 - 2, ht / 2 - 6, w + 4, 8, 3); // base ring
      fill(150, 156, 158);
      for (const bx of [-15, -5, 5, 15]) circle(bx, -ht / 2 + 2, 3); // lid bolts
      // hazard band with the radiation trefoil
      fill(...C.hazard);
      rect(-w / 2, -6, w, 16);
      push();
      translate(0, 2);
      fill(20);
      for (let i = 0; i < 3; i++) arc(0, 0, 14, 14, -HALF_PI - PI / 6 + i * (TWO_PI / 3), -HALF_PI + PI / 6 + i * (TWO_PI / 3), PIE);
      fill(...C.hazard);
      circle(0, 0, 4);
      fill(20);
      circle(0, 0, 2.5);
      pop();
      // stencilled contents and a glowing sight glass
      fill(220, 225, 220, 170);
      textFont('Courier New');
      textStyle(BOLD);
      textSize(8);
      textAlign(CENTER, CENTER);
      text('Pb', -12, -ht / 2 + 13);
      const gl = 0.7 + 0.3 * sin(M.frame * 0.2);
      fill(C.glow[0], C.glow[1], C.glow[2], 90 * gl);
      rect(7, -ht / 2 + 9, 9, 7, 2);
      fill(C.glow[0], C.glow[1], C.glow[2], 230 * gl);
      rect(9, -ht / 2 + 11, 5, 3, 1);
      pop();
    },

    drawRods(M) {
      const c = L.canisters;
      for (const rod of this.cans) {
        if (this.isBlownUp(rod)) continue; // gone in the explosion (its body still presses the lever)
        push();
        translate(rod.position.x, rod.position.y);
        rotate(rod.angle);
        noStroke();
        // a faint glow around each rod
        fill(C.glow[0], C.glow[1], C.glow[2], 26);
        rect(-c.w / 2 - 4, -c.h / 2 - 4, c.w + 8, c.h + 8, 6);
        // the rod: brushed steel
        fill(150, 160, 155);
        rect(-c.w / 2, -c.h / 2, c.w, c.h, 3);
        fill(205, 212, 206);
        rect(-c.w / 2 + 2, -c.h / 2, 3, c.h, 2);
        // hazard bands
        fill(...C.hazard);
        rect(-c.w / 2, -c.h / 2 + 10, c.w, 8);
        rect(-c.w / 2, c.h / 2 - 18, c.w, 8);
        fill(20);
        rect(-c.w / 2, -c.h / 2 + 13, c.w, 2);
        rect(-c.w / 2, c.h / 2 - 15, c.w, 2);
        // the glowing tip
        const g = 0.7 + 0.3 * sin(M.frame * 0.25 + rod.index);
        fill(C.glow[0], C.glow[1], C.glow[2], 220 * g);
        rect(-c.w / 2, -c.h / 2, c.w, 6, 3, 3, 0, 0);
        pop();
      }
    },

    drawWheel(M) {
      const wh = L.wheel;
      const wp = this.wheel.position;
      const a = this.wheel.angle;
      // the rope to the counterweight
      const ax = wp.x + cos(a) * wh.r;
      const ay = wp.y + sin(a) * wh.r;
      const wt = this.weight;
      stroke(170, 150, 110);
      strokeWeight(3);
      line(ax, ay, wt.position.x, wt.position.y - L.weight.size / 2);
      // the counterweight
      push();
      translate(wt.position.x, wt.position.y);
      rotate(wt.angle);
      noStroke();
      fill(40, 42, 40);
      rect(-18, -18, 36, 36, 3);
      fill(...C.steel);
      rect(-18, -18, 36, 4, 3);
      fill(210, 200, 170);
      textFont('Courier New');
      textStyle(BOLD);
      textSize(11);
      textAlign(CENTER, CENTER);
      text('500', 0, 1);
      textSize(8);
      text('KG', 0, 11);
      pop();
      // the handwheel: rim, spokes, hub, drum
      push();
      translate(wp.x, wp.y);
      rotate(a);
      noFill();
      stroke(170, 35, 30);
      strokeWeight(8);
      circle(0, 0, wh.r * 2 - 4);
      stroke(210, 70, 55);
      strokeWeight(2);
      arc(0, 0, wh.r * 2 - 8, wh.r * 2 - 8, PI + 0.3, TWO_PI - 0.3);
      stroke(150, 30, 26);
      strokeWeight(6);
      for (let k = 0; k < 5; k++) line(0, 0, cos((k * TWO_PI) / 5) * (wh.r - 4), sin((k * TWO_PI) / 5) * (wh.r - 4));
      noStroke();
      fill(60, 60, 58);
      circle(0, 0, 22);
      fill(...C.steelHi);
      circle(0, 0, 8);
      pop();
      // the magnetic latch: blue while powered, dark once the breaker trips
      const lx = wh.x;
      const ly = wh.y - wh.r - 10;
      fill(...C.steelDark);
      rect(lx - 14, ly - 14, 28, 16, 2);
      if (!this.released) {
        fill(120, 190, 255, 200);
        rect(lx - 10, ly, 20, 5, 1);
        fill(120, 190, 255, 40);
        circle(lx, ly + 2, 34);
      } else {
        fill(40, 50, 60);
        rect(lx - 10, ly, 20, 5, 1);
      }
      // the breaker box: its handle snaps down when the lever strikes it
      const b = L.breaker;
      fill(50, 56, 52);
      rect(b.x, b.y, b.w, b.h, 3);
      fill(...C.hazard);
      rect(b.x, b.y, b.w, 4, 3, 3, 0, 0);
      fill(this.released ? color(255, 60, 40) : color(60, 255, 120));
      circle(b.x + b.w - 7, b.y + 12, 6);
      stroke(25);
      strokeWeight(5);
      const hy = b.y + b.h / 2 + 2;
      line(b.x + 12, hy, b.x + 12 + 14 * (this.released ? 0.6 : -0.2), hy + 12 * (this.released ? 0.8 : -1));
      noStroke();
    },

    drawChamber(M) {
      const ch = L.chamber;
      const x1 = ch.x1;
      const x2 = ch.x2;
      const top = ch.top;
      const yb1 = this.c3y(x1) + 6;
      const yb2 = this.c3y(x2) + 6;
      const gasF = this.deconAt >= 0 ? frameCountSince(M, this.deconAt) : -1;
      const gassing = gasF >= 0 && gasF < 50;
      // a shudder while the gas fires
      const sx = gassing ? random(-1.5, 1.5) : 0;
      push();
      translate(sx, 0);
      noStroke();
      // the box, following the slope of the catwalk under it
      fill(62, 70, 66);
      quad(x1, top, x2, top, x2, yb2 - 8, x1, yb1 - 8);
      fill(...C.steelHi);
      rect(x1, top, x2 - x1, 3);
      // hazard band along the roof
      fill(...C.hazard, 220);
      rect(x1, top + 4, x2 - x1, 7);
      fill(20, 20, 18);
      for (let d = 0; d < x2 - x1 - 6; d += 12) quad(x1 + d, top + 4, x1 + d + 6, top + 4, x1 + d + 3, top + 11, x1 + d - 3, top + 11);
      // rivets
      fill(...C.steelHi);
      for (let x = x1 + 8; x < x2; x += 20) circle(x, top + 18, 3);
      // the porthole
      const px = (x1 + x2) / 2;
      const py = top + 46;
      fill(...C.steelDark);
      circle(px, py, 50);
      fill(18, 26, 22);
      circle(px, py, 38);
      if (gasF >= 0) {
        const fade = gassing ? 1 : max(0, 1 - (gasF - 50) / 60);
        for (let i = 0; i < 6; i++) {
          const a = gasF * 0.15 + i;
          fill(C.glow[0], C.glow[1], C.glow[2], 70 * fade);
          circle(px + cos(a) * 8, py + sin(a * 1.3) * 8, 18);
        }
      }
      fill(255, 255, 255, 30);
      ellipse(px - 7, py - 8, 12, 7);
      // label
      fill(225, 220, 200, 200);
      textFont('Courier New');
      textStyle(BOLD);
      textSize(11);
      textAlign(CENTER, CENTER);
      text('DECON', px, top + 81);
      pop();
      // green gas puffing out of both ends
      if (gassing && gasF % 3 === 0) {
        this.puff(x1 + 4, yb1 - 30, 2, C.glow, 16);
        this.puff(x2 - 4, yb2 - 30, 2, C.glow, 16);
      }
      // the blast door, with its warning stripes
      const d = this.door.position;
      push();
      translate(d.x, d.y);
      noStroke();
      fill(78, 84, 80);
      rect(-L.door.w / 2 - 2, -L.door.h / 2, L.door.w + 4, L.door.h, 2);
      for (let y = -L.door.h / 2 + 4; y < L.door.h / 2 - 8; y += 16) {
        fill(...C.hazard);
        quad(-L.door.w / 2, y, L.door.w / 2, y + 6, L.door.w / 2, y + 12, -L.door.w / 2, y + 6);
      }
      fill(...C.steelHi);
      rect(-L.door.w / 2 - 2, L.door.h / 2 - 4, L.door.w + 4, 4);
      pop();
      // the door's guide rails
      fill(...C.steelDark);
      rect(L.door.x - 13, this.doorBottom - L.door.h - L.door.rise - 6, 4, L.door.h + L.door.rise + 6);
      rect(L.door.x + 9, this.doorBottom - L.door.h - L.door.rise - 6, 4, L.door.h + L.door.rise + 6);
    },

    drawMonitor(M) {
      const m = L.monitor;
      fill(30, 34, 32);
      rect(m.x, m.y, m.w, m.h, 4);
      fill(8, 18, 12);
      rect(m.x + 5, m.y + 5, m.w - 10, m.h - 10, 3);
      let msg = ['CORE', 'STABLE'];
      let blink = false;
      if (this.finaleAt >= 0) {
        msg = ['EVACUATE', 'EVACUATE'];
        blink = true;
      } else if (this.rinsed) msg = ['ALL', 'CLEAR'];
      else if (this.washAt >= 0) msg = ['RINSE', 'CYCLE'];
      else if (this.blowAt >= 0 && M.frame - this.blowAt > L.hole.powerUp) {
        msg = ['SECTOR \u03A9', 'BREACHED'];
        blink = true;
      } else if (this.blowAt >= 0) {
        msg = ['PUMP', 'OVERLOAD'];
        blink = true;
      } else if (this.vortexAt >= 0) {
        msg = ['WARNING', 'VORTEX'];
        blink = true;
      } else if (this.coreGoneAt >= 0 || this.breachAt >= 0) {
        msg = ['CORE', 'EXTRACTED'];
        blink = true;
      } else if (this.vacuumAt >= 0) msg = ['VACUUM', 'ENGAGED'];
      else if (this.doorOpenAt >= 0) msg = ['DOOR', 'OPEN'];
      else if (this.released) msg = ['LATCH', 'RELEASED'];
      if (msg[1] !== this.lastMsg) {
        if (this.lastMsg !== undefined && M.state === 'run') this.sfx(M, 'beep', 0.3);
        this.lastMsg = msg[1];
      }
      const on = !blink || floor(M.frame / 8) % 2 === 0;
      fill(C.glow[0], C.glow[1], C.glow[2], on ? 230 : 70);
      textFont('Courier New');
      textStyle(BOLD);
      textSize(12);
      textAlign(CENTER, CENTER);
      text(msg[0], m.x + m.w / 2, m.y + 19);
      text(msg[1], m.x + m.w / 2, m.y + 35);
      // scan lines
      stroke(0, 0, 0, 70);
      strokeWeight(1);
      for (let y = m.y + 7; y < m.y + m.h - 5; y += 3) line(m.x + 6, y, m.x + m.w - 6, y);
      noStroke();
    },

    drawShower(M) {
      const x = L.rinse.x + 21;
      const y = 564;
      noStroke();
      fill(60, 80, 95);
      quad(x - 8, y, x + 8, y, x + 16, y + 10, x - 16, y + 10);
      // a drip normally; a full spray when the sphere rolls under it
      const spraying = this.washAt >= 0 && (!this.rinsed || M.frame - this.rinsedAt < 12);
      stroke(150, 200, 255, spraying ? 140 : 70);
      strokeWeight(1.5);
      const n = spraying ? 9 : 1;
      for (let i = 0; i < n; i++) {
        const sx = x - 14 + (28 * (i + 0.5)) / n;
        const len = spraying ? 46 + ((M.frame * 5 + i * 7) % 12) : 6 + ((M.frame * 3) % 40);
        const y0 = spraying ? y + 12 + ((M.frame * 7 + i * 13) % 20) : y + 12;
        line(sx, y0, sx + (sx - x) * 0.4, y0 + len);
      }
      noStroke();
      fill(200, 200, 190, 120);
      textFont('Courier New');
      textStyle(BOLD);
      textSize(9);
      textAlign(CENTER, CENTER);
      text('RINSE', x, y - 30);
    },

    drawSparks() {
      noStroke();
      for (const s of this.sparks) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.25;
        s.vx *= 0.96;
        s.life -= s.decay || 0.04;
        fill(s.col[0], s.col[1], s.col[2], 255 * s.life);
        circle(s.x, s.y, s.size * (0.5 + s.life));
      }
      this.sparks = this.sparks.filter((s) => s.life > 0);
      if (this.sparks.length > 300) this.sparks.splice(0, this.sparks.length - 300);
    },

    drawAlarm(M) {
      if (this.vacuumAt < 0) return;
      const f = frameCountSince(M, this.vacuumAt);
      // a red wash that pulses with the siren
      const pulse = 0.5 + 0.5 * sin(f * 0.32);
      noStroke();
      if (f >= 6 && f < 20) {
        fill(0, 0, 0, 120); // the blackout
        rect(-20, -20, SPEC.W + 40, SPEC.H + 40);
      }
      fill(C.alarm[0], C.alarm[1], C.alarm[2], 30 * pulse);
      rect(-20, -20, SPEC.W + 40, SPEC.H + 40);
      // rotating beacons on the chamber roof and over the vent
      for (const [x, y] of [[L.chamber.x2 - 8, L.chamber.top - 8], [470, 60]]) {
        const a = f * 0.22;
        fill(C.alarm[0], C.alarm[1], C.alarm[2], 40);
        arc(x, y, 420, 160, a, a + 0.5, PIE);
        arc(x, y, 420, 160, a + PI, a + PI + 0.5, PIE);
        fill(...C.steelDark);
        rect(x - 9, y + 2, 18, 8, 2);
        fill(255, 80, 60, 150 + 100 * pulse);
        arc(x, y + 2, 16, 18, PI, TWO_PI);
      }
    },

    drawMotes(M) {
      noStroke();
      for (const m of this.motes) {
        const x = (m.x + noise(m.p, M.frame * 0.004) * 120 + M.frame * 0.15) % SPEC.W;
        const y = (m.y + noise(m.p + 50, M.frame * 0.004) * 80) % SPEC.H;
        fill(210, 220, 200, 50);
        circle(x, y, m.s);
      }
    },
  });

  // frames since an event, using the scene clock
  function frameCountSince(M, f) {
    return M.frame - f;
  }
}
