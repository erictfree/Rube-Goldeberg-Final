/* HOLLOW — Rodolfo Martinez (with Claude Code's assistance) — "Witch's Hollow"
 * A witch's crystal ball rolls through a dark cartoon forest, smashes potions, presses a rewind
 * button, drops past a witch whose fireball burns away a platform, cracks open a tombstone and frees a ghost
 * that lights a lantern on its way to the lift.
 */
{
  // layout: every number you are likely to tune, in one place
  const L = {
    // stage 1: slope into a shelf of potions
    slope: [40, 162, 250, 215],
    shelf: [250, 215, 350, 215],       // flat, where the potions stand...
    shelf2: [350, 215, 440, 240],      // ...then tilting down towards the gate, so the ball waits against it and rolls on when it burns
    // potions stand "behind" the ball: the ball passes through them, a trigger zone flips each one
    potions: { xs: [265, 288, 311, 334], w: 18, h: 44, density: 0.0006, knock: { vx: 9, vy: -3, spin: 0.08 } },
    shatterSpeed: 3.2,                 // a potion landing faster than this breaks
    // a wooden gate across the end of the shelf: the ball cannot pass until the potion acid burns it away
    gate: [446, 134, 446, 238],
    burnFrames: 16,                  // how long the gate takes to burn through, from the first potion that touches it

    // stage 2: the pit with the rewind button and the trapdoor
    floorLeft: [400, 300, 640, 345],   // a downhill run into the trapdoor: gives the ball its speed back after the gate
    floorRight: [750, 345, 900, 345],
    door: { x1: 640, x2: 750, y: 345, th: 12 },  // hinged at its left end (a wide gap, so a fast ball cannot skip over it)
    latch: { x: 752, w: 14, h: 18 },   // under the door's right end; the button removes it
    button: { x: 900, y: 327, w: 12, h: 30, bounce: 0.65 },  // a springy button: the ball rebounds quickly
    stopWall: [906, 250, 906, 345],

    // below the trapdoor: a ramp that feeds the tombstone
    ramp1: [600, 440, 840, 504],
    // the last stretch of that ramp is a panel the witch's fireball burns away; a wall at the end
    // holds the ball over it until it is gone, then it drops onto the tombstone's ramp
    panel: [840, 504, 900, 520],
    panelWall: [906, 440, 906, 520],
    cue: { x: 700, y: 410, w: 90, h: 30 },   // the ball falls through here after the trapdoor; the witch sees it and throws
    panelBurnDelay: 6,                // frames from the fireball's impact until the panel is gone
    trunk: [1035, 430, 1035, 600],     // tree trunk behind the tombstone, stops an overshoot

    // stage 3: the tombstone and the final run
    tomb: { x: 975, top: 600, w: 80, h: 74 },
    crackSpeed: 2,                     // the ball must land at least this hard to crack it
    ramp2: [800, 610, 1190, 712],      // ends in the catch zone; starts far left so a bounce can't escape
    safetyWall: [800, 520, 800, 610],  // keeps a left bounce on the ramp

    // the payoff: a lantern on an arm of the right-hand post. The ghost flies to it and lights it.
    lantern: { x: 1108, y: 492, armY: 432, postX: 1150 },
    ghostFlight: 42,                   // frames the ghost takes to reach the lantern

    // a side show that never touches the ball: acid from the first shattered bottle burns the rope of a
    // bucket hung under the shelf; the bucket drops and splashes a sleeping owl on the sign, which flies off
    bucket: { x: 300, anchorY: 221, rope: 100, hitY: 415, groundY: 688 },
    ropeBurnFrames: 12,
    owl: { x: 300, y: 483, flyFrames: 36, perch: [244, 300] },   // it sleeps at x, y, then flies to the tip of the hut's roof
    // the witch: she bursts out of the chimney on her broom, hovers, and once she sees the ball she throws a
    // fireball that misses it and burns the ramp's last panel (impactX), then she flies off. She has no physics body.
    witch: { chimney: [172, 343], hover: [335, 288], exit: [262, -110], postX: 880 },

    // the nameplate: a signpost in the empty bottom-left corner
    sign: { x: 225, base: 706, lift: 34, title: "WITCH'S HOLLOW", name: 'RODOLFO MARTINEZ', credit: 'with Claude Code' },

    // look
    posts: [270, 430, 880, 640, 1000, 1150], // x of the wooden posts under the platforms
    moon: { x: 1030, y: 118, r: 58 },  // also the light source: lit edges face the moon
    hut: { x: 205, y: 505, s: 1 },     // the witch's hut: base centre, and scale
    // scattered foreground bushes, drawn over everything: centre x, width, crown height.
    // Kept left of the last ramp so they never hide the ball's path.
    bushes: [{ x: 110, w: 170, h: 70 }, { x: 380, w: 120, h: 55 }, { x: 600, w: 130, h: 62 }, { x: 745, w: 100, h: 50 }],
    rewindFrames: 55,                  // how long the rewind effect lasts after the button
    fireflies: 24,
  };

  // palette
  const C = {
    wood: ['#c58a4e', '#8a5a30', '#4d2f17'],       // light, mid, dark
    bark: ['#6b4a35', '#3f2a1c', '#21150d'],
    post: ['#4a3022', '#271810', '#100804'],        // the posts: far darker than the planks
    // bushy treelines, nearest first: purple at the front, fading into the sky's cyan with distance
    lineA: ['#0e0a1c', '#241a42', '#4a3c7c'],   // nearest: dark purple
    lineB: ['#111538', '#222f6a', '#3f58ac'],   // between: purple-blue
    lineC: ['#142450', '#28458a', '#5683c6'],   // furthest: blue
    bush: ['#08262b', '#1d7672', '#6ae2cd'],    // foreground bushes: cyan, like the grass
    steel: ['#d5dde0', '#8d989d', '#4a5359'],
    potion: ['#58d68d', '#b57edc', '#48c9b0', '#ec7063'],
    // trees: dark, mid, light, rim (the moonlit edge)
    farTree: ['#0f1a3c', '#1c3064', '#31528f', 'rgba(170,200,245,0.22)'],      // far: blue
    midTree: ['#10132e', '#1e2758', '#3a478c', 'rgba(185,195,245,0.35)'],      // middle: blue-violet
    nearTree: ['#0a0614', '#1c1232', '#3a2c62', 'rgba(205,185,245,0.55)'],     // near: dark purple
  };

  registerScene({
    name: 'hollow',
    seed: 7,
    voice: 'thunk',
    pipe: { line: '#cdbd94', weight: 4 },
    ball: { outline: '#120c10' },

    build(M) {
      this.pressedAt = -999;
      this.latched = true;
      this.cracked = false;
      this.crackNow = false;       // set by hit(); the tomb is swapped out in draw(), not mid-physics
      this.toBreak = [];           // potions that landed hard this step
      this.shards = [];            // visual only
      this.mist = [];
      this.halves = [];
      this.ghost = null;
      this.fireTime = 0;           // runs backwards during the rewind
      this.parts = [];             // dust, embers and debris (visual only)
      this.burnStart = undefined;  // frame the first potion touched the gate
      this.gateGone = false;
      this.litAt = undefined;      // frame the ghost lit the lantern
      this.acidAt = undefined;     // frame the first bottle shattered: acid starts to drip onto the rope
      this.ropeBurnAt = undefined; // frame the rope started to burn
      this.bucket = { x: L.bucket.x, y: L.bucket.anchorY + L.bucket.rope + 15, vx: 0, vy: 0, rot: 0, vr: 0, state: 'hang', hit: false };
      this.owl = { state: 'sleep', at: 0 };
      this.witch = { state: 'wait', at: 0, impactAt: undefined, throwAt: undefined };
      this.cue = undefined;        // frame the ball crossed the cue sensor under the trapdoor: the witch sees it
      // the cue: a sensor in the ball's path just below the trapdoor (the ball only)
      const cue = Bodies.rectangle(L.cue.x, L.cue.y, L.cue.w, L.cue.h, { isStatic: true, isSensor: true, label: 'witch-cue', collisionFilter: M.ballOnly });
      M.add(cue);
      this.fire = null;            // the fireball in flight
      this.flash = null;           // the burst of light on impact

      this.walls = [
        L.slope, L.shelf, L.shelf2, L.floorLeft, L.floorRight, L.stopWall, L.ramp1, L.panelWall, L.trunk, L.ramp2, L.safetyWall,
      ].map((w) => M.wall(...w, { label: 'wood' }));
      this.panel = M.wall(...L.panel, { label: 'wood' });
      this.panelGone = false;
      this.panelBreakAt = undefined;
      this.gate = M.wall(...L.gate, { label: 'gate' });

      // ---- stage 1: potions. Light bottles standing on the shelf; the ball flips them as it passes.
      const p = L.potions;
      const shelfY = L.shelf[1] - 6;
      this.knockQueue = [];
      this.potions = p.xs.map((x, i) => {
        const b = Bodies.rectangle(x, shelfY - p.h / 2, p.w, p.h, {
          density: p.density, friction: 0.05, restitution: 0.1, label: 'potion',
          // collides with walls and other potions, never with the ball (category 0x0010)
          collisionFilter: { category: 0x0010, mask: 0x0001 | 0x0010, group: 0 },
        });
        b.hue = i % C.potion.length;
        M.add(b);
        // sensor: when the ball overlaps it, hit() reports and the bottle gets flipped
        const trig = Bodies.rectangle(x, shelfY - p.h / 2, 30, p.h + 36, { isStatic: true, isSensor: true, label: 'potion-trigger', collisionFilter: M.ballOnly });
        trig.potion = b;
        M.add(trig);
        return b;
      });
      // a flipped bottle breaks the first time it lands (6+ frames after the flip), on the shelf or lower
      Events.on(M.engine, 'collisionStart', (ev) => {
        for (const pair of ev.pairs) {
          for (const [a, o] of [[pair.bodyA, pair.bodyB], [pair.bodyB, pair.bodyA]]) {
            // a flipped bottle that smashes into the gate starts it burning
            if (a.label === 'potion' && o.label === 'gate' && a.knockFrame !== undefined) {
              if (this.burnStart === undefined) {
                this.burnStart = M.frame;
                M.note(55, 0.6, 'whoosh');
              }
              if (!this.toBreak.includes(a)) this.toBreak.push(a);
            }
            const landed = a.knockFrame !== undefined && M.frame - a.knockFrame >= 6;
            if (a.label === 'potion' && o.isStatic && !o.isSensor && (landed || a.speed > L.shatterSpeed) && !this.toBreak.includes(a)) {
              this.toBreak.push(a);
            }
          }
        }
      });

      // ---- stage 2: button + latched trapdoor
      const b = L.button;
      this.button = M.add(Bodies.rectangle(b.x - b.w / 2, b.y, b.w, b.h, { isStatic: true, label: 'button', restitution: b.bounce }));

      const d = L.door;
      const len = d.x2 - d.x1;
      this.door = Bodies.rectangle((d.x1 + d.x2) / 2, d.y, len, d.th, {
        density: 0.0003,
        friction: 0.05,
        label: 'trapdoor',
        // collides only with the ball and the latch, so it never snags on the walls
        collisionFilter: { category: 0x0008, mask: 0x0002 | 0x0008, group: 0 },
      });
      M.add(this.door);
      M.pin(this.door, d.x1, d.y);

      const la = L.latch;
      this.latch = M.add(Bodies.rectangle(la.x, d.y + d.th / 2 + la.h / 2, la.w, la.h, {
        isStatic: true,
        label: 'latch',
        collisionFilter: { category: 0x0008, mask: 0x0008, group: 0 },
      }));

      // ---- stage 3: tombstone, a slab that cracks when the ball lands hard
      const t = L.tomb;
      this.pose = tombPose();   // sits on the last ramp, tilted to match its slope
      this.tomb = M.add(Bodies.rectangle(this.pose.x, this.pose.y, t.w, t.h, { isStatic: true, label: 'tomb', angle: this.pose.angle }));

      // ---- art: the still scenery is drawn once into an image, then reused every frame
      // Separate layers so the treelines can sway at different speeds (a parallax effect).
      // The swaying layers are 60 px wider than the screen, so their edges never show.
      const layer = (w) => {
        const g = createGraphics(w, SPEC.H);
        g.pixelDensity(1);
        return g;
      };
      this.layers = { sky: layer(SPEC.W), c: layer(SPEC.W + 60), b: layer(SPEC.W + 60), a: layer(SPEC.W + 60), forest: layer(SPEC.W), wood: layer(SPEC.W), panel: layer(SPEC.W), front: layer(SPEC.W) };
      paintPlank(this.layers.panel.drawingContext, this.panel.seg, false);
      paintBackdrop(this.layers.sky.drawingContext);
      const lc = this.layers.c.drawingContext, lb = this.layers.b.drawingContext, lnear = this.layers.a.drawingContext;
      for (const c2 of [lc, lb, lnear]) c2.translate(30, 0);
      paintTreeline(lc, 450, C.lineC, 10);
      paintHut(lb, L.hut.x, L.hut.y, L.hut.s);      // the hut stands behind the second treeline
      paintTreeline(lb, 505, C.lineB, 40);
      paintTreeline(lnear, 565, C.lineA, 90);
      paintForest(this.layers.forest.drawingContext);
      const wd = this.layers.wood.drawingContext;
      for (const x of L.posts) paintPost(wd, x);
      this.walls.forEach((w) => paintPlank(wd, w.seg, w.seg.x1 === L.trunk[0] && w.seg.y1 === L.trunk[1]));   // the trunk wall is drawn as a log
      paintSign(wd);   // the nameplate, in front of the posts
      // the arm that holds the lantern, reaching out from the right-hand post
      paintPlank(wd, { x1: L.lantern.x - 12, y1: L.lantern.armY, x2: L.lantern.postX, y2: L.lantern.armY }, false);
      for (const bu of L.bushes) paintBush(this.layers.front.drawingContext, bu.x, SPEC.H - 2, bu.w, bu.h);
      this.flies = [];
      for (let i = 0; i < L.fireflies; i++) {
        this.flies.push({ x: random(110, 1150), y: random(70, 660), sp: random(0.012, 0.03), ph: random(TWO_PI), ax: random(15, 55), ay: random(10, 35), blink: random(0.05, 0.12) });
      }
    },

    cleanup() {
      if (this.layers) for (const g of Object.values(this.layers)) g.remove();
      this.layers = null;
    },

    /* a puff of dust where the ball hits wood, kicked back against its direction of travel */
    dust(M, h) {
      const v = M.ballVelocity();
      const n = 3 + floor(constrain(h.speed, 0, 8));
      for (let i = 0; i < n; i++) {
        this.parts.push({
          x: h.x + random(-4, 4), y: h.y, vx: -v.x * 0.5 + random(-1.2, 1.2), vy: -random(0.4, 2) - abs(v.y) * 0.1,
          r0: 3, r1: random(9, 15), life: random(16, 26), born: M.frame, c: [196, 180, 150], a: 150, g: -0.02,
        });
      }
      if (this.parts.length > 220) this.parts.splice(0, this.parts.length - 220);
    },

    /* The side show, updated and drawn once a frame. Nothing here has a physics body, so it cannot touch
     * the ball: the bucket falls with simple gravity, and the owl follows a fixed curve once it wakes. */
    sideShow(M, ctx, swayB) {
      const B = L.bucket, O = L.owl, f = M.frame;
      const bk = this.bucket, owl = this.owl;

      // acid drips through the shelf onto the rope, then the rope burns through
      if (this.acidAt !== undefined && this.ropeBurnAt === undefined && f >= this.acidAt + 6) {
        this.ropeBurnAt = f;
        M.note(50, 0.4, 'whoosh');
      }
      const burnP = this.ropeBurnAt === undefined ? 0 : min((f - this.ropeBurnAt) / L.ropeBurnFrames, 1);
      if (bk.state === 'hang' && burnP >= 1) {
        bk.state = 'fall';
        M.note(43, 0.5, 'thunk');
      }
      if (bk.state === 'fall') {
        bk.vy += 0.9;
        bk.y += bk.vy;
        bk.rot += bk.vr;
        bk.x += bk.vx;
        if (!bk.hit && bk.y >= B.hitY) {                      // splash: the owl is soaked, the bucket tips away
          bk.hit = true;
          bk.vy *= 0.5; bk.vx = 2.4; bk.vr = 0.14;
          owl.state = 'wake';
          owl.at = f;
          M.note(62, 0.7, 'whoosh');
          M.note(46, 0.6, 'thunk');
          for (let i = 0; i < 28; i++) {
            const a = random(PI * 1.05, PI * 1.95), s = random(2, 8);
            this.parts.push({ x: O.x + random(-10, 10), y: O.y - 50, vx: cos(a) * s, vy: sin(a) * s, r0: random(4, 7), r1: 2, life: random(18, 34), born: f, c: [150, 205, 255], a: 230, g: 0.5 });
          }
          for (let i = 0; i < 4; i++) this.parts.push({ x: O.x + random(-14, 14), y: O.y - 44 + random(-8, 8), vx: random(-1, 1), vy: random(-1.2, 0), r0: 14, r1: 34, life: 22, born: f, c: [200, 225, 255], a: 120, g: 0 });
        }
        if (bk.y >= B.groundY) {                              // it lands on its side and spills
          bk.y = B.groundY; bk.state = 'rest'; bk.vx = 0; bk.rot = 1.35;
          M.note(41, 0.5, 'thunk');
          for (let i = 0; i < 8; i++) this.parts.push({ x: bk.x + random(-12, 12), y: B.groundY + 10, vx: random(-2, 2), vy: -random(0.5, 2), r0: 4, r1: 11, life: random(14, 22), born: f, c: [196, 180, 150], a: 140, g: -0.02 });
        }
      }

      // the owl: asleep, then startled, then off over the scene
      let pose = 'sleep', ox = O.x, oy = O.y, rot = 0, sc = 1, flap = 0, wet = 0;
      const age = f - owl.at;
      let face = 1;
      if (owl.state === 'wake' || owl.state === 'perch') {
        wet = constrain(1 - age / 110, 0, 1);
        if (age === 6) M.note(55, 0.55, 'bell');              // a startled hoot
        if (age === 15) M.note(52, 0.5, 'bell');
        if (owl.state === 'perch') {                          // sitting on the witch's roof, looking back at the machine
          pose = 'wake';
          ox = O.perch[0] + swayB; oy = O.perch[1]; sc = 0.55; face = -1;
          rot = sin(f * 0.09) * 0.025;
        } else if (age < 22) {
          pose = 'wake';
          oy -= 12 * sin(PI * min(age / 9, 1));               // a jump
          sc = 1 + 0.13 * sin(PI * min(age / 10, 1));         // feathers puffed up
          rot = age > 9 ? sin(age * 1.7) * 0.11 : 0;          // shaking off the water
        } else {
          pose = 'fly';
          // it flies left to the witch's hut and lands on the tip of her roof, getting smaller as it goes
          const t = min((age - 22) / O.flyFrames, 1);
          const e = t * t * (3 - 2 * t);                      // eased: slow take-off, then a gentle landing
          const p0 = [O.x, O.y - 12], p1 = [215, 380], p2 = [O.perch[0] + swayB, O.perch[1]];
          ox = (1 - e) * (1 - e) * p0[0] + 2 * (1 - e) * e * p1[0] + e * e * p2[0];
          oy = (1 - e) * (1 - e) * p0[1] + 2 * (1 - e) * e * p1[1] + e * e * p2[1];
          sc = 1 - 0.45 * e;
          face = -1;
          flap = sin((age - 22) * 0.75) * (1 - 0.6 * t);
          rot = 0.15;
          if (t >= 1) { owl.state = 'perch'; owl.perchAt = f; M.note(57, 0.5, 'bell'); }
        }
        if (wet > 0.1 && age % 3 === 0) this.parts.push({ x: ox + random(-12, 12), y: oy - random(10, 40), vx: random(-0.4, 0.4), vy: 0.4, r0: 3, r1: 1.5, life: 14, born: f, c: [150, 205, 255], a: 200, g: 0.45 });
      }
      {
        if (pose === 'sleep') {                               // Zz drifting up from the sleeping owl
          ctx.save();
          ctx.font = 'italic bold 16px Georgia';
          ctx.textAlign = 'center';
          for (let k = 0; k < 3; k++) {
            const ph = ((f * 0.02 + k / 3) % 1);
            ctx.globalAlpha = sin(PI * ph) * 0.85;
            ctx.fillStyle = '#d6dcff';
            ctx.font = 'italic bold ' + (10 + ph * 10) + 'px Georgia';
            ctx.fillText('z', O.x + 20 + ph * 20, O.y - 62 - ph * 34);
          }
          ctx.restore();
        }
        paintOwl(ctx, ox, oy, pose, rot, sc, flap, wet, face);
      }

      this.witchShow(M, ctx, swayB);

      // the rope and the bucket
      const ax = B.x, ay = B.anchorY;
      ctx.save();
      if (bk.state === 'hang') {
        const top = bk.y - 15;
        paintRope(ctx, ax, ay, ax, top);
        if (this.acidAt !== undefined && f < this.acidAt + 22) {      // acid dripping onto the rope
          ctx.fillStyle = '#9dff8a';
          ctx.shadowColor = '#7dff8a';
          ctx.shadowBlur = 10;
          for (let k = 0; k < 3; k++) {
            const dy = ((f - this.acidAt) * 3 + k * 14) % 56;
            ctx.beginPath(); ctx.ellipse(ax - 1 + k, ay + 2 + dy, 2, 3.4, 0, 0, TWO_PI); ctx.fill();
          }
        }
        if (burnP > 0) {                                              // the glowing, charring spot
          const by = ay + 10 + burnP * 18;
          ctx.fillStyle = 'rgba(25,15,8,0.8)';
          ctx.fillRect(ax - 3, ay, 6, by - ay);
          ctx.shadowColor = '#7dff8a'; ctx.shadowBlur = 16;
          ctx.fillStyle = '#d6ffc8';
          ctx.beginPath(); ctx.ellipse(ax, by, 5, 3.4, 0, 0, TWO_PI); ctx.fill();
        }
      } else {
        ctx.fillStyle = 'rgba(25,15,8,0.85)';                          // the burnt stub still hangs from the shelf
        ctx.fillRect(ax - 2.5, ay, 5, 20);
        if (bk.state === 'fall') paintRope(ctx, bk.x, bk.y - 15, bk.x + sin(f * 0.6) * 7, bk.y - 15 - 60);   // the loose rope trails behind it
      }
      ctx.restore();
      paintBucket(ctx, bk.x, bk.y, bk.rot, bk.hit ? 0 : 1);
    },

    /* The witch, after the owl lands on her roof. She bursts out of the chimney on her broom, hovers while she
     * charges a fireball and holds it until the cue sensor sees the ball, then throws it just over the ball's
     * head at the ramp's last panel, which burns away. She shakes her fist and flies off. She has no physics
     * body, so she never touches the ball; her fireball opens the panel through the `panelBreakAt` trigger. */
    witchShow(M, ctx, swayB) {
      const W = L.witch, f = M.frame, wi = this.witch, owl = this.owl;
      const smooth = (t) => t * t * (3 - 2 * t);

      if (wi.state === 'wait' && owl.state === 'perch' && f >= owl.perchAt + 2) {
        wi.state = 'act';
        wi.at = f;
        M.note(48, 0.5, 'whoosh');
        for (let i = 0; i < 14; i++) {                         // a puff of purple smoke from the chimney
          const a = random(PI * 1.1, PI * 1.9), s = random(1, 3.2);
          this.parts.push({ x: W.chimney[0] + swayB, y: W.chimney[1], vx: cos(a) * s, vy: sin(a) * s, r0: 8, r1: 22, life: random(18, 30), born: f, c: [170, 130, 230], a: 150, g: -0.02 });
        }
      }

      let wx = 0, wy = 0, wrot = 0, charge = 0, show = false;
      if (wi.state === 'act') {
        const w = f - wi.at;
        const ch = [W.chimney[0] + swayB, W.chimney[1]], hv = W.hover;
        show = true;
        wx = hv[0]; wy = hv[1];
        if (w < 18) {                                          // up out of the chimney, in a little arc
          const e = smooth(w / 18);
          wx = lerp(ch[0], hv[0], e);
          wy = lerp(ch[1], hv[1], e) - sin(PI * e) * 30;
          wrot = -0.3 * (1 - e);
        } else {
          wy += sin(w * 0.45) * 2;                             // hovering
          if (wi.throwAt === undefined) charge = min((w - 18) / 16, 1);   // the fireball grows in her hand, and she holds it
          // She throws only when she SEES the ball: the cue sensor under the trapdoor reports it (this.cue).
          // So the panel can never open before the ball is on its way to it.
          if (wi.throwAt === undefined && w >= 34 && this.cue !== undefined) {
            wi.throwAt = f;
            const hx = wx + 26, hy = wy - 14;
            const ax = 870, ay = 512;                          // flies just over the ball and strikes the ramp's last panel
            const d = Math.hypot(ax - hx, ay - hy) || 1;
            this.fire = { x: hx, y: hy, dx: (ax - hx) / d, dy: (ay - hy) / d };
            M.note(62, 0.6, 'whoosh');
            M.note(74, 0.4, 'bell');
          }
          if (wi.throwAt !== undefined && f - wi.throwAt < 10) wx -= 9 * sin(PI * (f - wi.throwAt) / 10);   // recoil
          if (wi.impactAt !== undefined) {
            const since = f - wi.impactAt;
            if (since < 28) wrot = sin(f * 1.4) * 0.14;        // shaking her fist
            else {                                             // then off, up and away over the hut
              const e = smooth(min((since - 28) / 32, 1));
              wx = lerp(hv[0], W.exit[0], e);
              wy = lerp(hv[1], W.exit[1], e);
              wrot = -0.25 * e;
              if (e >= 1) wi.state = 'gone';
            }
          }
        }
      }

      // the fireball in flight
      if (this.fire) {
        const fr = this.fire;
        fr.x += fr.dx * 30;
        fr.y += fr.dy * 30;
        for (let i = 0; i < 3; i++) {
          this.parts.push({ x: fr.x - fr.dx * random(0, 26), y: fr.y - fr.dy * random(0, 26) + random(-4, 4), vx: random(-0.6, 0.6), vy: random(-1, 0.2), r0: random(8, 12), r1: 2, life: random(10, 16), born: f, c: random() < 0.5 ? [255, 150, 40] : [255, 80, 30], a: 200, g: -0.03 });
        }
        if (fr.x >= W.postX - 10 || fr.y < -60 || fr.y > 780) {   // it strikes the panel
          const hy = constrain(fr.y, 170, 640);
          this.panelBreakAt = f;
          wi.impactAt = f;
          this.flash = { x: W.postX, y: hy, at: f };
          for (let i = 0; i < 36; i++) {
            const a = random(TWO_PI), s = random(2, 11);
            this.parts.push({ x: W.postX - 8, y: hy, vx: cos(a) * s - 2, vy: sin(a) * s, r0: random(4, 8), r1: 1, life: random(14, 28), born: f, c: random() < 0.5 ? [255, 210, 90] : [255, 110, 30], a: 240, g: 0.25 });
          }
          for (let i = 0; i < 8; i++) this.parts.push({ x: W.postX + random(-10, 4), y: hy + random(-10, 10), vx: random(-1.5, 0.5), vy: -random(0.4, 1.6), r0: 10, r1: 36, life: random(26, 40), born: f, c: [70, 62, 78], a: 130, g: -0.04 });
          M.note(36, 0.8, 'thunk');
          M.note(60, 0.5, 'whoosh');
          this.fire = null;
        }
      }

      if (this.flash) {                                         // the burst of light as it lands
        const age = f - this.flash.at;
        if (age < 9) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = radial(ctx, this.flash.x, this.flash.y, 0, this.flash.x, this.flash.y, 30 + age * 12, [[0, 'rgba(255,230,160,' + (1 - age / 9) + ')'], [1, 'rgba(255,120,40,0)']]);
          ctx.fillRect(this.flash.x - 120, this.flash.y - 120, 240, 240);
          ctx.restore();
        }
      }

      if (show && wi.state === 'act') {
        paintWitch(ctx, wx, wy, wrot);
        if (charge > 0 && !this.fire) paintFireball(ctx, wx + 26, wy - 14, 2 + 10 * charge);
      }
      if (this.fire) paintFireball(ctx, this.fire.x, this.fire.y, 13);
    },

    hit(M, h) {
      const power = constrain(h.speed / 10, 0.2, 0.8);
      if (h.label === 'wood' || h.label === 'gate' || h.label === 'trapdoor') this.dust(M, h);
      // The gate is a soft barricade: it absorbs the hit instead of bouncing the ball back up the
      // slope (which cost about 2 s). One hit, then the ball waits against it; the shelf's slope
      // keeps it there until the gate burns away.
      if (h.label === 'gate' && !this.gateGone) M.kick(0, 0);
      if (h.label === 'witch-cue') {
        if (this.cue === undefined) this.cue = M.frame;
        return;
      }
      if (h.label === 'button' && this.latched) {
        this.latched = false;
        this.pressedAt = M.frame;
        Composite.remove(M.world, this.latch);   // the door now swings down under its own weight
        M.note(60, 0.7, 'bell');
        M.note(48, 0.5, 'whoosh');               // the rewind
      } else if (h.label === 'tomb' && !this.cracked && h.speed > L.crackSpeed) {
        this.cracked = true;
        this.crackNow = true;
        M.note(36, 0.8, 'thunk');
        M.note(72, 0.4, 'whoosh');               // the ghost
      } else if (h.label === 'potion-trigger') {
        this.knockQueue.push(h.body.potion);     // flipped in draw(), between physics steps
        M.note(72 + floor(random(3)) * 2, power, 'bell');
      } else {
        M.note(h.label === 'trapdoor' ? 43 : 48, power, 'thunk');
      }
    },

    draw(M) {
      // ---- changes to the world happen here, between physics steps
      const k = L.potions.knock;
      for (const pot of this.knockQueue) {
        if (!this.potions.includes(pot)) continue;
        if (pot.knockFrame === undefined) pot.knockFrame = M.frame;
        Body.setVelocity(pot, { x: k.vx, y: k.vy });
        Body.setAngularVelocity(pot, k.spin);
      }
      this.knockQueue = [];
      for (const pot of this.toBreak) {
        Composite.remove(M.world, pot);
        this.potions = this.potions.filter((q) => q !== pot);
        if (this.acidAt === undefined) this.acidAt = M.frame;
        for (let i = 0; i < 9; i++) {
          const a = random(PI, TWO_PI);
          const s = random(1, 5);
          this.shards.push({ x: pot.position.x, y: pot.position.y, vx: cos(a) * s, vy: sin(a) * s, born: M.frame, hue: pot.hue, rot: random(TWO_PI) });
        }
        this.mist.push({ x: pot.position.x, y: pot.position.y, born: M.frame, hue: pot.hue });
        M.note(84 + floor(random(3)) * 2, 0.5, 'bell');
      }
      this.toBreak = [];

      // the gate burns through, then is gone (and the ball can roll on)
      const burnP = this.burnStart === undefined ? 0 : min((M.frame - this.burnStart) / L.burnFrames, 1);
      if (this.burnStart !== undefined && !this.gateGone) {
        const [gx, gy1, , gy2] = L.gate;
        if (burnP >= 1) {
          Composite.remove(M.world, this.gate);
          this.gateGone = true;
          M.note(43, 0.6, 'thunk');
          for (let i = 0; i < 16; i++) {
            this.parts.push({ x: gx + random(-6, 6), y: random(gy1, gy2), vx: random(-2, 2), vy: random(-2, 1), r0: 5, r1: 2, life: random(20, 34), born: M.frame, c: [120, 78, 40], a: 230, g: 0.4 });
          }
        } else {
          const mid = (gy1 + gy2) / 2, half = (burnP * (gy2 - gy1 + 12)) / 2;   // acid embers rise from the edges of the hole
          for (let i = 0; i < 2; i++) {
            this.parts.push({ x: gx + random(-8, 8), y: mid + (random() < 0.5 ? -half : half), vx: random(-0.6, 0.6), vy: -random(0.5, 2.2), r0: 4, r1: 1, life: random(14, 24), born: M.frame, c: [140, 255, 150], a: 220, g: -0.03 });
          }
        }
      }

      if (this.crackNow) {
        this.crackNow = false;
        const t = L.tomb;
        Composite.remove(M.world, this.tomb);
        // two halves, visual debris: they only collide with the fixed walls, never with the ball
        this.halves = [-1, 1].map((side) => {
          const ps = this.pose;
          const hb = Bodies.rectangle(ps.x + cos(ps.angle) * side * t.w / 4, ps.y + sin(ps.angle) * side * t.w / 4, t.w / 2, t.h, {
            angle: ps.angle,
            density: 0.001, restitution: 0.1, label: 'half',
            collisionFilter: { category: 0x0010, mask: 0x0001, group: 0 },
          });
          hb.side = side;
          M.add(hb);
          Body.setVelocity(hb, { x: side * 1.5, y: -1 });
          Body.setAngularVelocity(hb, side * 0.04);
          return hb;
        });
        this.ghost = { sx: this.pose.x, sy: this.pose.y - t.h / 2, born: M.frame };
      }

      // rewind strength: 0 normally, rises to 1 and falls back to 0 after the button
      const rAge = M.frame - this.pressedAt;
      const rew = rAge >= 0 && rAge < L.rewindFrames ? sin((PI * rAge) / L.rewindFrames) : 0;
      this.fireTime += 1 - 3.5 * rew;           // negative while rewinding: the scenery runs backwards

      // ---- the still scenery
      const lay = this.layers;
      const sway = (amp, ph) => sin(this.fireTime * 0.012 + ph) * amp;   // nearer layers sway more
      image(lay.sky, 0, 0);
      image(lay.c, -30 + sway(1.5, 0), 0);
      image(lay.b, -30 + sway(3, 1.7), 0);
      image(lay.a, -30 + sway(5, 3.1), 0);
      image(lay.forest, 0, 0);
      paintVignette(drawingContext);
      image(lay.wood, 0, 0);
      if (this.panelBreakAt !== undefined && !this.panelGone && M.frame - this.panelBreakAt >= L.panelBurnDelay) {
        Composite.remove(M.world, this.panel);   // burned through: the ball can drop
        this.panelGone = true;
        M.note(43, 0.6, 'thunk');
        const [px1, py1, px2, py2] = L.panel;
        for (let i = 0; i < 22; i++) {
          const t = random();
          this.parts.push({ x: lerp(px1, px2, t), y: lerp(py1, py2, t), vx: random(-2, 2), vy: random(-1, 3), r0: 5, r1: 2, life: random(24, 40), born: M.frame, c: random() < 0.5 ? [120, 78, 40] : [255, 140, 40], a: 230, g: 0.4 });
        }
      }
      if (!this.panelGone) image(lay.panel, 0, 0);

      // smoke from the witch's chimney: puffs rise, and run backwards during the rewind
      noStroke();
      for (let i = 0; i < 6; i++) {
        const life = (((this.fireTime * 0.5 + i * 28) % 168) + 168) % 168 / 168;
        const sx = L.hut.x + (-33 * L.hut.s) + sway(3, 1.7) + sin(life * 5 + i) * 10 * life;
        const sy = L.hut.y - 168 * L.hut.s - life * 120;
        fill(190, 175, 220, 70 * (1 - life));
        circle(sx, sy, 8 + 26 * life);
      }

      // fog bands drift slowly (and backwards in the rewind)
      noStroke();
      for (let i = 0; i < 4; i++) {
        fill(150, 165, 225, 14);
        ellipse(200 + i * 330 + sin(this.fireTime * 0.006 + i * 2) * 90, 560 + (i % 2) * 70, 520, 70);
      }

      // fireflies
      for (const f of this.flies) {
        const t = this.fireTime;
        const x = f.x + sin(t * f.sp + f.ph) * f.ax;
        const y = f.y + cos(t * f.sp * 1.3 + f.ph) * f.ay;
        const a = 0.5 + 0.5 * sin(t * f.blink + f.ph);
        noStroke();
        fill(220, 255, 140, 40 * a);
        circle(x, y, 16);
        fill(240, 255, 170, 230 * a);
        circle(x, y, 3.5);
      }

      // mist and shards from broken bottles
      this.mist = this.mist.filter((m) => M.frame - m.born < 36);
      for (const m of this.mist) {
        const t = (M.frame - m.born) / 36;
        const c = color(C.potion[m.hue]);
        noStroke();
        fill(red(c), green(c), blue(c), 110 * (1 - t));
        circle(m.x - 8, m.y - 6 - 30 * t, 18 + 36 * t);
        circle(m.x + 9, m.y - 2 - 22 * t, 14 + 30 * t);
        circle(m.x, m.y - 14 - 40 * t, 12 + 26 * t);
      }

      const ctx = drawingContext;
      // potions
      for (const p of this.potions) paintPotion(ctx, p);

      this.shards = this.shards.filter((s) => M.frame - s.born < 34);
      for (const s of this.shards) {
        s.x += s.vx; s.y += s.vy; s.vy += 0.4; s.rot += 0.3;
        paintShard(ctx, s, 1 - (M.frame - s.born) / 34);
      }

      // dust, embers and debris
      this.parts = this.parts.filter((q) => M.frame - q.born < q.life);
      noStroke();
      for (const q of this.parts) {
        q.x += q.vx; q.y += q.vy; q.vy += q.g; q.vx *= 0.96;
        const t = (M.frame - q.born) / q.life;
        fill(q.c[0], q.c[1], q.c[2], q.a * (1 - t));
        circle(q.x, q.y, lerp(q.r0, q.r1, t));
      }

      if (!this.gateGone) paintGate(ctx, burnP);
      paintTrapdoor(ctx, this.door, this.latched, this.latch);
      paintButton(ctx, this.latched, M.frame);
      this.sideShow(M, ctx, sway(3, 1.7));   // the hut sways with its treeline, so the owl on its roof does too

      // tombstone, or its two halves
      if (!this.cracked) {
        ctx.save();
        ctx.translate(this.pose.x, this.pose.y);
        ctx.rotate(this.pose.angle);
        paintTomb(ctx, false);
        ctx.restore();
      }
      for (const hb of this.halves) {
        const w = L.tomb.w, h = L.tomb.h;
        ctx.save();
        ctx.translate(hb.position.x, hb.position.y);
        ctx.rotate(hb.angle);
        ctx.translate(-hb.side * w / 4, 0);
        ctx.beginPath();
        ctx.rect(hb.side * w / 4 - w / 4 - 1, -h / 2 - 6, w / 2 + 2, h + 12);
        ctx.clip();
        paintTomb(ctx, true);
        ctx.restore();
      }

      // the ghost flies to the lantern and lights it
      const ghost = this.ghost;
      if (ghost) {
        const F = L.ghostFlight;
        const age = M.frame - ghost.born;
        if (age >= F && this.litAt === undefined) {
          this.litAt = M.frame;
          M.note(79, 0.6, 'bell');
          for (let i = 0; i < 12; i++) {
            const a = random(TWO_PI), s = random(1, 3.5);
            this.parts.push({ x: L.lantern.x, y: L.lantern.y, vx: cos(a) * s, vy: sin(a) * s - 0.5, r0: 4, r1: 1, life: random(14, 26), born: M.frame, c: [255, 210, 120], a: 230, g: 0.05 });
          }
        }
        if (age > F + 14) this.ghost = null;
      }
      paintLantern(ctx, this.litAt === undefined ? 0 : min((M.frame - this.litAt) / 20, 1), M.frame);
      if (this.ghost) {
        const F = L.ghostFlight;
        const age = M.frame - this.ghost.born;
        const e = constrain(age / F, 0, 1);
        const ease = e * e * (3 - 2 * e);
        const gx = lerp(this.ghost.sx, L.lantern.x, ease) + sin(age * 0.3) * 14 * (1 - ease);
        const gy = lerp(this.ghost.sy, L.lantern.y, ease) - sin(PI * ease) * 50;   // a little arc up and over
        const absorbed = constrain((age - F) / 14, 0, 1);                          // it shrinks into the lantern
        paintGhost(ctx, gx, gy, age, 1 - absorbed, 1 - 0.7 * absorbed);
      }

      // the foreground bushes go over everything (the template draws the ball on top of all of this)
      image(lay.front, 0, 0);

      // ---- the rewind look: tint, scanlines, a bar scrolling up, and the badge
      if (rew > 0) {
        noStroke();
        fill(130, 90, 210, 55 * rew);
        rect(0, 0, SPEC.W, SPEC.H);
        stroke(0, 0, 0, 55 * rew);
        strokeWeight(2);
        for (let y = 0; y < SPEC.H; y += 6) line(0, y, SPEC.W, y);
        noStroke();
        fill(255, 255, 255, 34 * rew);
        rect(0, SPEC.H - ((rAge * 41) % SPEC.H), SPEC.W, 16);
        // badge: two glowing arrows pointing left
        ctx.save();
        ctx.translate(SPEC.W / 2, 52);
        ctx.shadowBlur = 18;
        ctx.shadowColor = 'rgba(190,150,255,' + rew + ')';
        ctx.fillStyle = 'rgba(255,245,215,' + 0.95 * rew + ')';
        for (const dx of [-14, 14]) {
          ctx.beginPath();
          ctx.moveTo(dx + 16, -16); ctx.lineTo(dx + 16, 16); ctx.lineTo(dx - 14, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    },
  });

  // ================= art helpers =================
  // Everything below draws with the raw canvas 2D context (`ctx`) between ctx.save() and
  // ctx.restore(), so it never confuses p5's own colour state. No outlines, no hatching: depth
  // comes from gradients, highlights, rim light and soft shadows.

  /* a rounded-rectangle path */
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function linear(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [t, c] of stops) g.addColorStop(t, c);
    return g;
  }
  function radial(ctx, x0, y0, r0, x1, y1, r1, stops) {
    const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
    for (const [t, c] of stops) g.addColorStop(t, c);
    return g;
  }
  /* lighten (amt > 0) or darken (amt < 0) a colour; returns a canvas colour string */
  function shade(col, amt) {
    return lerpColor(color(col), color(amt > 0 ? 255 : 0), Math.abs(amt)).toString();
  }

  /* ---------- trees: curved tapering limbs with sharp tips ---------- */

  /* one limb: a curved spine that tapers to a point. `bend` curls it; `taper` sharpens it. */
  function makeLimb(x, y, ang, len, w0, bend, taper) {
    const m = 9;
    const sp = [], wd = [];
    let a = ang, cx = x, cy = y;
    for (let i = 0; i <= m; i++) {
      const t = i / m;
      sp.push([cx, cy]);
      wd.push(i === m ? 0 : w0 * pow(1 - t, taper));
      a += bend + random(-0.1, 0.1);
      cx += (cos(a) * len) / m;
      cy += (sin(a) * len) / m;
    }
    return { sp, wd };
  }
  function limbAngle(limb, i) {
    const j = Math.min(i, limb.sp.length - 2);
    return atan2(limb.sp[j + 1][1] - limb.sp[j][1], limb.sp[j + 1][0] - limb.sp[j][0]);
  }

  /* the brief keeps these clear: the pipe mouth (x < 46, y 90 to 150, with a margin) and everything right of x = 1210 */
  function inZone(x, y) {
    return (x < 80 && y > 80 && y < 165) || x > 1200;
  }

  /* a whole tree: flared roots, a twisted trunk, curling branches with thorn-like twigs.
   * Any limb that reaches into a keep-clear zone is dropped (along with the twigs growing from it). */
  function makeTree(x, baseY, h, w) {
    const limbs = [];
    for (let k = 0; k < 4; k++) {                 // roots
      const side = k % 2 ? 1 : -1;
      const a = side > 0 ? random(-0.1, 0.45) : PI - random(-0.1, 0.45);
      limbs.push(makeLimb(x + side * w * 0.2, baseY - w * 0.8, a, w * random(2.0, 3.4), w * random(0.55, 0.8), side * random(0.05, 0.14), 0.9));
    }
    const trunk = makeLimb(x, baseY + 10, -HALF_PI + random(-0.1, 0.1), h, w, random(-0.06, 0.06), 0.85);
    trunk.wd = trunk.wd.map((v, i) => v * (1 + 0.8 * pow(1 - i / 9, 6)));   // flare at the base
    limbs.push(trunk);
    let side = random() < 0.5 ? 1 : -1;
    for (let i = 3; i <= 8; i++) {                 // branches
      if (random() > 0.85) continue;
      side = -side;
      const a = limbAngle(trunk, i) + side * random(0.55, 1.2);
      const len = h * random(0.16, 0.3) * (1 - (i / 9) * 0.5);
      const br = makeLimb(trunk.sp[i][0], trunk.sp[i][1], a, len, Math.max(trunk.wd[i] * random(0.5, 0.7), 2), -side * random(0.04, 0.14), 0.95);
      limbs.push(br);
      let s2 = random() < 0.5 ? 1 : -1;
      for (let j = 3; j <= 7; j += 2) {            // sharp twigs
        s2 = -s2;
        const tw = makeLimb(br.sp[j][0], br.sp[j][1], limbAngle(br, j) + s2 * random(0.5, 1.1), len * random(0.3, 0.5), Math.max(br.wd[j] * 0.7, 1.2), -s2 * random(0.05, 0.2), 1.0);
        tw.parent = br;
        limbs.push(tw);
      }
    }
    for (const l of limbs) l.bad = l !== trunk && (l.sp.some(([px, py]) => inZone(px, py)) || (l.parent && l.parent.bad));
    return limbs.filter((l) => !l.bad);
  }

  /* a closed path that bends smoothly through its points (the corners at repeated points stay sharp) */
  function smoothClosed(ctx, pts) {
    const n = pts.length;
    ctx.beginPath();
    ctx.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    ctx.closePath();
  }
  function smoothOpen(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    }
    ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  }

  function paintTree(ctx, limbs, pal, litRight) {
    for (const limb of limbs) {
      const { sp, wd } = limb;
      const m = sp.length - 1;
      const left = [], right = [];
      for (let i = 0; i < m; i++) {
        const tx = sp[i + 1][0] - sp[i][0], ty = sp[i + 1][1] - sp[i][1];
        const d = Math.hypot(tx, ty) || 1;
        const nx = -ty / d, ny = tx / d;
        left.push([sp[i][0] + nx * wd[i], sp[i][1] + ny * wd[i]]);
        right.push([sp[i][0] - nx * wd[i], sp[i][1] - ny * wd[i]]);
      }
      const tip = sp[m];
      const pts = left.concat([tip, tip], right.slice().reverse());
      let x0 = Infinity, x1 = -Infinity;
      for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
      if (x1 - x0 < 1) x1 = x0 + 1;
      // dark on the shadow side, lighter towards the moon, a bright rim right on the edge
      const stops = litRight
        ? [[0, pal[0]], [0.5, pal[1]], [0.88, pal[2]], [1, pal[2]]]
        : [[0, pal[2]], [0.12, pal[2]], [0.5, pal[1]], [1, pal[0]]];
      ctx.save();
      ctx.fillStyle = linear(ctx, x0, 0, x1, 0, stops);
      smoothClosed(ctx, pts);
      ctx.fill();
      if (wd[0] > 3) {                             // the rim light on the moon-facing edge
        const mean = (arr) => arr.reduce((s, p) => s + p[0], 0) / arr.length;
        const edge = (mean(right) > mean(left)) === litRight ? right : left;
        ctx.strokeStyle = pal[3];
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        smoothOpen(ctx, edge.concat([tip]));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ---------- backdrop, drawn once ---------- */
  function paintBackdrop(ctx) {
    const W = SPEC.W, H = SPEC.H;
    const mn = L.moon;
    ctx.save();
    // sky: deep blue-green fading to a greener haze at the horizon
    ctx.fillStyle = linear(ctx, 0, 0, 0, H, [[0, '#070c1f'], [0.5, '#101f48'], [1, '#213e78']]);
    ctx.fillRect(0, 0, W, H);

    // moon glow, then the moon as a lit sphere
    ctx.fillStyle = radial(ctx, mn.x, mn.y, mn.r * 0.8, mn.x, mn.y, 260, [[0, 'rgba(235,230,175,0.32)'], [1, 'rgba(235,230,175,0)']]);
    ctx.fillRect(mn.x - 270, mn.y - 270, 540, 540);
    ctx.fillStyle = radial(ctx, mn.x - 16, mn.y - 16, 6, mn.x, mn.y, mn.r, [[0, '#fffbe2'], [0.6, '#f0e8b4'], [1, '#c9bf86']]);
    ctx.beginPath(); ctx.arc(mn.x, mn.y, mn.r, 0, TWO_PI); ctx.fill();
    for (const [dx, dy, r] of [[-18, -10, 11], [16, 16, 8], [6, -26, 6], [-6, 26, 5]]) {   // soft craters
      ctx.fillStyle = radial(ctx, mn.x + dx, mn.y + dy, 0, mn.x + dx, mn.y + dy, r, [[0, 'rgba(160,150,100,0.5)'], [1, 'rgba(160,150,100,0)']]);
      ctx.beginPath(); ctx.arc(mn.x + dx, mn.y + dy, r, 0, TWO_PI); ctx.fill();
    }
    // stars: little glowing dots
    for (let i = 0; i < 50; i++) {
      const x = random(W), y = random(10, 330), r = random(1.2, 2.6);
      if (dist(x, y, mn.x, mn.y) < 150) continue;
      ctx.fillStyle = radial(ctx, x, y, 0, x, y, r * 3, [[0, 'rgba(255,255,225,0.9)'], [1, 'rgba(255,255,225,0)']]);
      ctx.beginPath(); ctx.arc(x, y, r * 3, 0, TWO_PI); ctx.fill();
    }

    paintMountains(ctx);
    ctx.restore();
  }

  /* the trees and the ground: static, drawn once on top of the sky and the swaying treelines */
  function paintForest(ctx) {
    const W = SPEC.W, H = SPEC.H;
    const mn = L.moon;
    ctx.save();
    // trees, back to front: pale and hazy, then darker and bigger
    const lit = (x) => x < mn.x;   // trees left of the moon are lit on their right side
    const far = [];
    for (let x = 30; x < 1190; x += random(110, 170)) far.push([x, makeTree(x, H, random(300, 430), random(14, 22))]);
    for (const [x, limbs] of far) paintTree(ctx, limbs, C.farTree, lit(x));
    const mid = [];
    for (let x = 90; x < 1190; x += random(230, 300)) mid.push([x, makeTree(x, H + 10, random(420, 520), random(24, 32))]);
    for (const [x, limbs] of mid) paintTree(ctx, limbs, C.midTree, lit(x));
    // low mist between the layers
    ctx.fillStyle = linear(ctx, 0, 430, 0, H, [[0, 'rgba(40,60,125,0)'], [1, 'rgba(40,60,125,0.22)']]);
    ctx.fillRect(0, 430, W, H - 430);
    const near = [[120, makeTree(120, H + 20, 560, 46)], [1130, makeTree(1130, H + 20, 520, 42)]];
    for (const [x, limbs] of near) paintTree(ctx, limbs, C.nearTree, lit(x));

    // glowing owl eyes in the near trunks
    for (const [ex, ey] of [[128, 470], [1124, 430]]) {
      ctx.shadowBlur = 16;
      ctx.shadowColor = 'rgba(255,225,90,0.9)';
      ctx.fillStyle = radial(ctx, ex, ey, 0, ex, ey, 9, [[0, '#fff6b0'], [1, '#f2c230']]);
      for (const dx of [-9, 9]) { ctx.beginPath(); ctx.ellipse(ex + dx, ey, 5.5, 7.5, 0, 0, TWO_PI); ctx.fill(); }
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(15,10,10,0.9)';
      for (const dx of [-9, 9]) { ctx.beginPath(); ctx.ellipse(ex + dx, ey, 2, 5.5, 0, 0, TWO_PI); ctx.fill(); }
    }

    // ground: a smooth mound with a lit top edge, then pointed blades of grass
    const gy = (x) => 694 + noise(x * 0.01) * 20;
    ctx.fillStyle = linear(ctx, 0, 680, 0, H, [[0, '#26335a'], [1, '#070a16']]);
    ctx.beginPath();
    ctx.moveTo(-10, H + 5);
    for (let x = -10; x <= W + 10; x += 20) ctx.lineTo(x, gy(x));
    ctx.lineTo(W + 10, H + 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,170,235,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 20) (x === -10 ? ctx.moveTo(x, gy(x)) : ctx.lineTo(x, gy(x)));
    ctx.stroke();
    for (let x = 0; x < W; x += 11) {
      const y = gy(x) + 2, hgt = random(12, 28), lean = random(-6, 6);
      const spooky = random() < 0.25;
      ctx.fillStyle = linear(ctx, 0, y, 0, y - hgt, spooky ? [[0, '#3a2358'], [1, '#a074e0']] : [[0, '#17331f'], [1, '#62a85a']]);
      ctx.beginPath();
      ctx.moveTo(x - 3, y); ctx.quadraticCurveTo(x + lean * 0.4, y - hgt * 0.6, x + lean, y - hgt); ctx.quadraticCurveTo(x + 2 + lean * 0.3, y - hgt * 0.5, x + 4, y);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  /* vignette: darken the corners so the middle reads as lit by the moon (drawn every frame, over the scenery) */
  function paintVignette(ctx) {
    const W = SPEC.W, H = SPEC.H;
    ctx.save();
    ctx.fillStyle = radial(ctx, W / 2, H / 2, 260, W / 2, H / 2, 780, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.6)']]);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  /* two hazy mountain ranges with pale snowy tops: the furthest layer, just below the sky */
  function paintMountains(ctx) {
    const W = SPEC.W;
    const ridge = (baseY, amp, f, off, top, bottom) => {
      const pts = [];
      for (let x = -10; x <= W + 10; x += 14) pts.push([x, baseY - amp * pow(1 - abs(2 * noise(x * f + off) - 1), 1.4)]);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-10, SPEC.H);
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.lineTo(W + 10, SPEC.H);
      ctx.closePath();
      ctx.fillStyle = linear(ctx, 0, baseY - amp, 0, baseY + 40, [[0, top], [1, bottom]]);
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = linear(ctx, 0, baseY - amp, 0, baseY - amp * 0.5, [[0, 'rgba(220,228,250,0.5)'], [1, 'rgba(220,228,250,0)']]);   // snow
      ctx.fillRect(0, baseY - amp - 5, W, amp * 0.5 + 5);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(210,235,240,0.3)';     // moonlit ridge line
      ctx.lineWidth = 2;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.restore();
    };
    ridge(430, 210, 0.004, 50, '#2c4572', '#1c3466');   // far
    ridge(475, 150, 0.006, 200, '#243a68', '#172b58');  // nearer
  }

  /* a bushy treeline: overlapping clumps of leaves, each a little sphere lit from the upper right.
   * pal is [dark, mid, light]; the layer fills down to the bottom so nothing shows behind it. */
  function paintTreeline(ctx, crownY, pal, off) {
    const W = SPEC.W, H = SPEC.H;
    const clumps = [];
    for (let x = -40; x < W + 40; x += random(14, 26)) {
      const r = random(30, 54);
      clumps.push([x, crownY + (noise(x * 0.006 + off) - 0.5) * 80 + r * 0.2, r]);
    }
    ctx.save();
    ctx.fillStyle = linear(ctx, 0, crownY, 0, H, [[0, pal[1]], [1, pal[0]]]);
    ctx.fillRect(-40, crownY + 40, W + 80, H);
    // a dark base mass, so there are no gaps between the leaves
    for (const [x, y, r] of clumps) {
      ctx.fillStyle = radial(ctx, x, y - r * 0.2, r * 0.1, x, y, r, [[0, pal[1]], [1, pal[0]]]);
      ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI); ctx.fill();
    }
    // leaves inside each clump: muted, at random upward angles, for texture
    for (const [x, y, r] of clumps) {
      for (let k = 0; k < 10; k++) {
        const a = random(PI * 1.1, PI * 1.9), d = random(0.1, 0.8) * r;
        paintLeaf(ctx, x + cos(a) * d * 0.9, y + sin(a) * d, -HALF_PI + random(-1.1, 1.1), random(12, 20), random(5, 8), pal, 0.65);
      }
    }
    // leaves around the top edge: bright-tipped blades that give the crown its spiky outline
    for (const [x, y, r] of clumps) {
      for (let k = 0; k < 12; k++) {
        const a = random(PI * 1.05, PI * 1.95);
        paintLeaf(ctx, x + cos(a) * r * 0.88, y + sin(a) * r * 0.88, a + random(-0.45, 0.45), random(16, 30), random(6, 10), pal, 1);
      }
    }
    ctx.restore();
  }

  /* one scattered bush: a low dome of overlapping clumps, then leaf blades inside and around the top.
   * (cx, baseY) is the bottom centre; w is the width and h the crown height. */
  function paintBush(ctx, cx, baseY, w, h) {
    const pal = C.bush;
    const n = Math.round(w / 26) + 1;
    const clumps = [];
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0.5;
      const dome = sin(t * PI);                       // 0 at the edges, 1 in the middle
      const r = 16 + 18 * dome + random(-3, 5);
      clumps.push([cx - w / 2 + t * w, baseY - r * 0.5 - Math.max(h - 1.5 * r, 0) * dome, r]);
    }
    ctx.save();
    ctx.fillStyle = linear(ctx, 0, baseY - h * 0.5, 0, baseY, [[0, pal[1]], [1, pal[0]]]);
    ctx.fillRect(cx - w / 2 + 12, baseY - h * 0.3, w - 24, h * 0.3 + 4);
    // the mass is dark in the middle and lighter towards its edge, and the blades carry on from that
    // edge colour to a bright tip, so the spheres and the leaves read as one lit mass
    for (const [x, y, r] of clumps) {
      ctx.fillStyle = radial(ctx, x, y, 0, x, y, r, [[0, pal[0]], [1, pal[1]]]);
      ctx.beginPath(); ctx.arc(x, y, r, 0, TWO_PI); ctx.fill();
    }
    for (const [x, y, r] of clumps) {                 // leaves inside, for texture
      for (let k = 0; k < 8; k++) {
        const a = random(PI * 1.1, PI * 1.9), d = random(0.1, 0.8) * r;
        paintLeaf(ctx, x + cos(a) * d * 0.9, y + sin(a) * d, -HALF_PI + random(-1.1, 1.1), random(11, 18), random(5, 8), pal, 0.65);
      }
    }
    for (const [x, y, r] of clumps) {                 // bright-tipped blades round the top edge
      for (let k = 0; k < 10; k++) {
        const a = random(PI * 1.05, PI * 1.95);
        paintLeaf(ctx, x + cos(a) * r * 0.88, y + sin(a) * r * 0.88, a + random(-0.45, 0.45), random(14, 24), random(6, 9), pal, 1, 1);
      }
    }
    ctx.restore();
  }

  /* one pointed leaf blade, like the grass: dark at the base, lighter at the tip, with a little curve.
   * `dir` is the direction it points in radians; `bright` (0 to 1) is how light its tip gets. */
  function paintLeaf(ctx, x, y, dir, len, wid, pal, bright, base = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(dir + HALF_PI);
    const bend = random(-len * 0.3, len * 0.3);
    ctx.fillStyle = linear(ctx, 0, 0, 0, -len, [[0, pal[base]], [0.5, pal[1]], [1, bright >= 1 ? pal[2] : shade(pal[2], -0.25)]]);
    ctx.beginPath();
    ctx.moveTo(-wid / 2, 0);
    ctx.quadraticCurveTo(-wid * 0.7 + bend * 0.4, -len * 0.55, bend, -len);
    ctx.quadraticCurveTo(wid * 0.7 + bend * 0.4, -len * 0.5, wid / 2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* the witch's hut, far away: a crooked body, a hat-shaped roof with a bent tip, a green and a
   * warm window and a chimney. Muted purples, so it reads as distant. */
  function paintHut(ctx, cx, by, s) {
    ctx.save();
    ctx.translate(cx, by);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(2, 2, 62, 8, 0, 0, TWO_PI); ctx.fill();
    // walls, leaning a little
    ctx.fillStyle = linear(ctx, -44, 0, 48, 0, [[0, '#2a2146'], [0.6, '#46386a'], [1, '#6b5b9e']]);
    ctx.beginPath(); ctx.moveTo(-44, 0); ctx.lineTo(-40, -86); ctx.lineTo(46, -90); ctx.lineTo(48, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(15,10,30,0.3)';
    ctx.lineWidth = 1.5;
    for (let x = -30; x < 46; x += 15) { ctx.beginPath(); ctx.moveTo(x, -4); ctx.lineTo(x + 1, -86); ctx.stroke(); }
    // door with warm light behind it
    ctx.fillStyle = linear(ctx, 0, -50, 0, 0, [[0, '#ffcf6a'], [1, '#c4682a']]);
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-8, -34); ctx.quadraticCurveTo(2, -50, 12, -34); ctx.lineTo(12, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(25,15,40,0.82)';
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-6, -33); ctx.quadraticCurveTo(2, -46, 10, -33); ctx.lineTo(10, 0); ctx.closePath(); ctx.fill();
    // glowing windows: a green round one and a warm square one
    ctx.shadowBlur = 16;
    ctx.shadowColor = '#9dff9a';
    ctx.fillStyle = radial(ctx, -26, -54, 0, -26, -52, 10, [[0, '#eaffd8'], [1, '#6fe07a']]);
    ctx.beginPath(); ctx.arc(-26, -52, 9, 0, TWO_PI); ctx.fill();
    ctx.shadowColor = '#ffcf6a';
    ctx.fillStyle = linear(ctx, 0, -64, 0, -46, [[0, '#fff2b0'], [1, '#ffb347']]);
    ctx.fillRect(26, -64, 14, 17);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(30,20,50,0.7)';
    ctx.fillRect(32.2, -64, 1.8, 17); ctx.fillRect(26, -56.4, 14, 1.8);
    // the roof: a witch's hat with a bent tip
    ctx.fillStyle = linear(ctx, -64, 0, 66, 0, [[0, '#1d1536'], [0.6, '#3a2c63'], [1, '#6c5aaa']]);
    ctx.beginPath();
    ctx.moveTo(-64, -84);
    ctx.quadraticCurveTo(-18, -110, 6, -196);
    ctx.quadraticCurveTo(22, -226, 42, -214);
    ctx.quadraticCurveTo(36, -150, 66, -88);
    ctx.quadraticCurveTo(0, -70, -64, -84);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,170,240,0.4)';     // lit edge of the brim
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(66, -88); ctx.quadraticCurveTo(0, -70, -64, -84); ctx.stroke();
    // chimney on the roof
    ctx.fillStyle = linear(ctx, -40, 0, -26, 0, [[0, '#2a2146'], [1, '#5a4a8c']]);
    ctx.fillRect(-40, -158, 13, 44);
    ctx.fillStyle = '#3d3060';
    ctx.fillRect(-42, -162, 17, 6);
    ctx.restore();
  }

  /* a wooden post from a platform down to the ground: much darker than the planks, so it reads as a back wall */
  function postColors() { return C.post; }

  /* a rounded wooden post from a platform down to the ground, shaded like a cylinder */
  function paintPost(ctx, x) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 8;
    const pc = postColors();
    ctx.fillStyle = linear(ctx, x - 8, 0, x + 8, 0, [[0, pc[2]], [0.62, pc[1]], [0.85, pc[0]], [1, pc[2]]]);
    roundRect(ctx, x - 8, 140, 16, 580, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(6,8,18,0.35)';   // a cool shade over the whole post, pushing it back
    roundRect(ctx, x - 8, 140, 16, 580, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1.5;
    for (let y = 150; y < 700; y += random(30, 56)) { ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y + random(-3, 3)); ctx.stroke(); }
    ctx.restore();
  }

  /* one plank (or log) between two points: lit top edge, shaded belly, soft shadow, seams and nails */
  function paintPlank(ctx, s, isLog) {
    const len = dist(s.x1, s.y1, s.x2, s.y2);
    const pal = isLog ? C.bark : C.wood;
    ctx.save();
    ctx.translate(s.x1, s.y1);
    ctx.rotate(atan2(s.y2 - s.y1, s.x2 - s.x1));
    // body with a soft drop shadow
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 7;
    ctx.fillStyle = linear(ctx, 0, -8, 0, 8, [[0, pal[0]], [0.3, pal[1]], [1, pal[2]]]);
    roundRect(ctx, -3, -8, len + 6, 16, 6);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    // bevel: bright strip on the top edge, dark band on the bottom
    ctx.fillStyle = 'rgba(255,230,180,0.5)';
    roundRect(ctx, 2, -7, len - 4, 3.5, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    roundRect(ctx, 2, 3.5, len - 4, 3.5, 2);
    ctx.fill();
    // seams, nails and grain
    ctx.strokeStyle = 'rgba(35,18,8,0.5)';
    ctx.lineWidth = 1.4;
    if (!isLog) {
      for (let x = 38; x < len - 10; x += random(42, 58)) {
        ctx.beginPath(); ctx.moveTo(x, -6); ctx.lineTo(x + random(-1, 1), 6); ctx.stroke();
        for (const [nx, ny] of [[x - 6, -2], [x + 6, 2]]) {
          ctx.fillStyle = radial(ctx, nx - 0.6, ny - 0.6, 0, nx, ny, 2.4, [[0, '#e6dccb'], [1, '#4a4038']]);
          ctx.beginPath(); ctx.arc(nx, ny, 2.2, 0, TWO_PI); ctx.fill();
        }
      }
    }
    ctx.strokeStyle = 'rgba(255,225,170,0.16)';
    for (let i = 0; i < len / 20; i++) {
      const x = random(4, len - 16), y = random(-2, 3);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + random(8, 16), y + random(-1, 1)); ctx.stroke();
    }
    ctx.restore();
  }

  /* where the tombstone stands: its base rests on the top of the last ramp, tilted to the ramp's slope */
  function tombPose() {
    const [x1, y1, x2, y2] = L.ramp2;
    const t = L.tomb;
    const ang = atan2(y2 - y1, x2 - x1);
    const nx = sin(ang), ny = -cos(ang);                    // "up" away from the ramp surface
    const cy = y1 + (t.x - x1) * tan(ang);                  // the ramp's centre line under the stone
    const bx = t.x + nx * 5, by = cy + ny * 5;              // its top surface (the ramp is 12 thick), 1 px sunk in
    return { x: bx + nx * t.h / 2, y: by + ny * t.h / 2, angle: ang };
  }

  /* ---------- the side show: rope, bucket and owl ---------- */

  /* a twisted rope between two points */
  function paintRope(ctx, x1, y1, x2, y2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#a68a58';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = 'rgba(60,40,18,0.55)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([2.5, 3]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.restore();
  }

  /* a wooden bucket with two steel bands and a handle. `water` (0 or 1) fills it. (x, y) is its centre. */
  function paintBucket(ctx, x, y, rot, water) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = linear(ctx, -17, 0, 17, 0, [[0, C.wood[2]], [0.5, C.wood[1]], [0.85, C.wood[0]], [1, C.wood[2]]]);
    ctx.beginPath(); ctx.moveTo(-17, -14); ctx.lineTo(17, -14); ctx.lineTo(13, 15); ctx.lineTo(-13, 15); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(30,15,6,0.4)';                // staves
    ctx.lineWidth = 1.2;
    for (const dx of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(dx * 1.1, -14); ctx.lineTo(dx * 0.85, 15); ctx.stroke(); }
    ctx.fillStyle = linear(ctx, 0, -14, 0, 15, [[0, C.steel[0]], [0.5, C.steel[1]], [1, C.steel[2]]]);   // bands
    ctx.fillRect(-16.5, -10, 33, 4);
    ctx.fillRect(-14, 6, 28, 4);
    ctx.strokeStyle = linear(ctx, -17, 0, 17, 0, [[0, C.steel[2]], [0.5, C.steel[0]], [1, C.steel[2]]]);   // handle
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, -14, 15, PI, TWO_PI); ctx.stroke();
    if (water > 0) {                                       // the water at the top
      ctx.fillStyle = linear(ctx, 0, -17, 0, -10, [[0, '#cfe9ff'], [1, '#4f8fd8']]);
      ctx.beginPath(); ctx.ellipse(0, -14, 16, 4, 0, 0, TWO_PI); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.ellipse(-5, -15, 5, 1.2, 0, 0, TWO_PI); ctx.fill();
    }
    ctx.restore();
  }

  /* The owl, with its feet at (0, 0). pose: 'sleep' (eyes shut, head down), 'wake' (eyes wide, puffed up)
   * or 'fly' (wings out, flapping with `flap` from -1 to 1). `wet` (0 to 1) darkens it and makes it shine. */
  function paintOwl(ctx, x, y, pose, rot, sc, flap, wet, face = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(sc * face, sc);
    const fly = pose === 'fly';
    if (!fly) {                                         // a soft shadow on the board
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(0, 1, 17, 3.5, 0, 0, TWO_PI); ctx.fill();
    }
    if (fly) {                                          // wings, spread behind the body and flapping
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 11, -30);
        ctx.rotate(side * (-0.25 - flap * 0.85));
        ctx.fillStyle = linear(ctx, 0, 0, side * 60, 0, [[0, '#4d3f5a'], [1, '#2a2234']]);
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.bezierCurveTo(side * 22, -26, side * 52, -20, side * 62, 4);
        ctx.quadraticCurveTo(side * 52, 2, side * 46, 10);      // feather tips along the edge
        ctx.quadraticCurveTo(side * 38, 4, side * 30, 12);
        ctx.quadraticCurveTo(side * 20, 6, 0, 12);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    // body and head: one rounded shape, dark on the left and moonlit on the right
    ctx.fillStyle = linear(ctx, -18, 0, 18, 0, [[0, '#2a2234'], [0.55, '#5b4a66'], [1, '#8a7498']]);
    ctx.beginPath(); ctx.ellipse(0, -22, 17, 22, 0, 0, TWO_PI); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -40, 16, 14, 0, 0, TWO_PI); ctx.fill();
    for (const side of [-1, 1]) {                       // ear tufts
      ctx.beginPath(); ctx.moveTo(side * 5, -50); ctx.lineTo(side * 15, -52); ctx.lineTo(side * 12, -66 * (pose === 'wake' ? 1.06 : 1)); ctx.closePath(); ctx.fill();
    }
    if (!fly) {                                         // folded wings down the sides
      ctx.fillStyle = 'rgba(30,22,40,0.55)';
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 12, -20, 6, 17, side * 0.12, 0, TWO_PI); ctx.fill(); }
    }
    // pale belly with feather scallops
    ctx.fillStyle = linear(ctx, 0, -34, 0, -2, [[0, '#d7c6b4'], [1, '#9c8a7a']]);
    ctx.beginPath(); ctx.ellipse(0, -18, 10, 16, 0, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = 'rgba(70,52,44,0.45)';
    ctx.lineWidth = 1.3;
    for (let r = 0; r < 3; r++) for (let c = -1; c <= 1; c++) { ctx.beginPath(); ctx.arc(c * 6 + (r % 2) * 3, -26 + r * 7, 3, 0.15 * PI, 0.85 * PI); ctx.stroke(); }
    // the face: two pale discs, eyes and a beak
    for (const side of [-1, 1]) {
      ctx.fillStyle = radial(ctx, side * 7, -41, 0, side * 7, -41, 10, [[0, '#efe3d2'], [1, '#bda994']]);
      ctx.beginPath(); ctx.arc(side * 7, -41, 9.5, 0, TWO_PI); ctx.fill();
      if (pose === 'sleep') {                           // eyes shut: gentle curves
        ctx.strokeStyle = '#2a1f2c'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(side * 7, -42, 4.5, 0.15 * PI, 0.85 * PI); ctx.stroke();
      } else {                                          // eyes wide open
        ctx.fillStyle = radial(ctx, side * 7, -41, 0, side * 7, -41, 7, [[0, '#fff3a0'], [1, '#f0b820']]);
        ctx.beginPath(); ctx.arc(side * 7, -41, 6.4, 0, TWO_PI); ctx.fill();
        ctx.fillStyle = '#17101a';
        ctx.beginPath(); ctx.arc(side * 7, -41, pose === 'wake' ? 3.4 : 2.6, 0, TWO_PI); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath(); ctx.arc(side * 7 - 1.4, -42.6, 1.2, 0, TWO_PI); ctx.fill();
      }
    }
    ctx.fillStyle = '#e8a23a';
    ctx.beginPath(); ctx.moveTo(-3, -37); ctx.lineTo(3, -37); ctx.lineTo(0, -31); ctx.closePath(); ctx.fill();
    if (!fly) {                                         // feet gripping the board
      ctx.strokeStyle = '#d99a3a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (const side of [-1, 1]) for (const k of [-2.5, 0, 2.5]) { ctx.beginPath(); ctx.moveTo(side * 6 + k, -3); ctx.lineTo(side * 6 + k * 1.3, 1); ctx.stroke(); }
    } else {
      ctx.strokeStyle = '#d99a3a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(side * 6, -3); ctx.lineTo(side * 6 - 1, 5); ctx.stroke(); }
    }
    if (wet > 0) {                                      // soaked: a cold blue wash and a few shiny drips
      ctx.globalAlpha = wet * 0.38;
      ctx.fillStyle = '#4a86e0';
      ctx.beginPath(); ctx.ellipse(0, -22, 17, 22, 0, 0, TWO_PI); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -40, 16, 14, 0, 0, TWO_PI); ctx.fill();
      ctx.globalAlpha = wet * 0.7;
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath(); ctx.ellipse(-8, -36, 2, 6, 0.3, 0, TWO_PI); ctx.fill();
      ctx.beginPath(); ctx.ellipse(9, -24, 1.6, 5, -0.2, 0, TWO_PI); ctx.fill();
    }
    ctx.restore();
  }

  /* a fireball: a white-hot core in orange and red, with a glow */
  function paintFireball(ctx, x, y, r) {
    ctx.save();
    ctx.shadowColor = '#ff7a20';
    ctx.shadowBlur = 30;
    ctx.fillStyle = radial(ctx, x, y, 0, x, y, r * 1.7, [[0, '#ffffff'], [0.3, '#ffe27a'], [0.62, '#ff8a1f'], [1, 'rgba(255,70,20,0)']]);
    ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, TWO_PI); ctx.fill();
    ctx.restore();
  }

  /* the witch on her broom, facing right, with her seat at (0, 0): a black cloak with a violet moonlit edge,
   * a hat with a bent tip, a green-pale face and a straw broom */
  function paintWitch(ctx, x, y, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.shadowColor = 'rgba(150,110,255,0.55)';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = linear(ctx, -30, 0, 34, 0, [[0, '#6a4a2c'], [1, '#b88a52']]);          // the broom handle
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-30, 8); ctx.lineTo(34, 2); ctx.stroke();
    ctx.fillStyle = linear(ctx, -62, 0, -30, 0, [[0, '#e0b866'], [1, '#8f6a30']]);            // the straw
    ctx.beginPath(); ctx.moveTo(-30, 8); ctx.quadraticCurveTo(-52, -4, -64, 3); ctx.lineTo(-62, 17); ctx.quadraticCurveTo(-48, 15, -30, 11); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = linear(ctx, -30, 0, 16, 0, [[0, '#150c26'], [0.6, '#2f1e52'], [1, '#6a52b0']]);   // the cloak, streaming back
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.bezierCurveTo(-24, -10, -30, 6, -36, 18);
    ctx.quadraticCurveTo(-14, 11, -2, 12);
    ctx.lineTo(14, 8);
    ctx.quadraticCurveTo(14, -8, 6, -18);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2f1e52';                                                               // the arm, reaching out to throw
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(6, -12); ctx.lineTo(23, -15); ctx.stroke();
    ctx.fillStyle = '#cfe5cf';
    ctx.beginPath(); ctx.arc(25, -15, 3, 0, TWO_PI); ctx.fill();
    ctx.fillStyle = radial(ctx, 3, -26, 0, 4, -25, 7, [[0, '#e6f4e0'], [1, '#9cc29c']]);        // the face and a pointy nose
    ctx.beginPath(); ctx.arc(4, -25, 6, 0, TWO_PI); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, -25); ctx.lineTo(15, -22); ctx.lineTo(9, -22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#17101a';
    ctx.beginPath(); ctx.arc(6.5, -26, 1.2, 0, TWO_PI); ctx.fill();
    ctx.fillStyle = linear(ctx, -8, 0, 16, 0, [[0, '#150c26'], [0.7, '#2a1a4a'], [1, '#5a46a0']]);   // the hat: brim, then a bent cone
    ctx.beginPath(); ctx.ellipse(4, -29, 14, 3.6, 0, 0, TWO_PI); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, -30); ctx.quadraticCurveTo(0, -50, 17, -61); ctx.quadraticCurveTo(12, -46, 14, -30); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  /* ---------- the nameplate: an eerie, abandoned-town direction sign ---------- */

  /* one weathered board with a pointed end. (cx, cy) is its centre; `dir` is +1 to point right or -1 to
   * point left; `tilt` leans it. The text is hand-painted: each letter sits a hair off, and flakes of
   * the board show through. */
  function paintSignBoard(ctx, cx, cy, w, h, dir, tilt, text, size, textCol) {
    const tip = h * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
    const outline = () => {
      ctx.beginPath();
      if (dir > 0) { ctx.moveTo(x0, y0); ctx.lineTo(x1 - tip, y0); ctx.lineTo(x1, 0); ctx.lineTo(x1 - tip, y1); ctx.lineTo(x0, y1); }
      else { ctx.moveTo(x1, y0); ctx.lineTo(x0 + tip, y0); ctx.lineTo(x0, 0); ctx.lineTo(x0 + tip, y1); ctx.lineTo(x1, y1); }
      ctx.closePath();
    };
    // the board: grey-brown, weathered, with a soft shadow
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 7;
    ctx.fillStyle = linear(ctx, 0, y0, 0, y1, [[0, '#9a846a'], [0.3, '#6d5944'], [1, '#34281e']]);
    outline(); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.save();
    outline(); ctx.clip();
    ctx.fillStyle = 'rgba(255,235,200,0.28)';        // lit top edge
    ctx.fillRect(x0, y0, w, 3.5);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';               // dark bottom edge
    ctx.fillRect(x0, y1 - 4, w, 4);
    ctx.strokeStyle = 'rgba(25,15,8,0.4)';           // wood grain and a crack
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      const y = random(y0 + 4, y1 - 4), x = random(x0, x1 - 40);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + random(30, 90), y + random(-1.5, 1.5)); ctx.stroke();
    }
    ctx.lineWidth = 1.6;
    const kx = dir > 0 ? x0 + w * 0.3 : x1 - w * 0.3;
    ctx.beginPath(); ctx.moveTo(kx, y0); ctx.lineTo(kx - 3, y0 + h * 0.35); ctx.lineTo(kx + 2, y0 + h * 0.6); ctx.lineTo(kx - 1, y1); ctx.stroke();
    for (const [mx, my, r] of [[dir > 0 ? x0 + 14 : x1 - 14, y1 - 4, 11], [dir > 0 ? x0 + w * 0.55 : x1 - w * 0.55, y0 + 2, 7]]) {   // moss
      ctx.fillStyle = radial(ctx, mx, my, 0, mx, my, r, [[0, 'rgba(110,160,95,0.85)'], [1, 'rgba(70,110,60,0)']]);
      ctx.beginPath(); ctx.arc(mx, my, r, 0, TWO_PI); ctx.fill();
    }
    ctx.restore();
    // nails at the flat end
    const nx = dir > 0 ? x0 + 9 : x1 - 9;
    for (const ny of [-h * 0.26, h * 0.26]) {
      ctx.fillStyle = radial(ctx, nx - 0.7, ny - 0.7, 0, nx, ny, 3, [[0, '#e2d8c6'], [1, '#463d35']]);
      ctx.beginPath(); ctx.arc(nx, ny, 2.6, 0, TWO_PI); ctx.fill();
    }
    // the lettering: shrink to fit the flat part of the board, then place letter by letter
    const left = dir > 0 ? x0 + 20 : x0 + tip + 8;
    const right = dir > 0 ? x1 - tip - 8 : x1 - 14;
    const gap = 1.6;
    let fs = size;
    const measure = () => {
      ctx.font = 'bold ' + fs + 'px Georgia';
      let total = 0;
      for (const ch of text) total += ctx.measureText(ch).width + gap;
      return total - gap;
    };
    while (measure() > right - left && fs > 8) fs -= 0.5;
    const total = measure();
    let x = (left + right) / 2 - total / 2;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 2;
    ctx.shadowOffsetY = 1;
    for (const ch of text) {
      const cw = ctx.measureText(ch).width;
      ctx.save();
      ctx.translate(x + cw / 2, random(-1.2, 1.2));
      ctx.rotate(random(-0.035, 0.035));
      ctx.fillStyle = textCol;
      ctx.fillText(ch, -cw / 2, 1);
      ctx.restore();
      x += cw + gap;
    }
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(55,42,30,0.55)';          // flaked paint: scratches across the letters
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      const sx = random(left, right), sy = random(-h * 0.3, h * 0.3);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + random(-8, 8), sy + random(-4, 4)); ctx.stroke();
    }
    ctx.restore();
  }

  /* the whole sign: a leaning post, two arrow boards pointing opposite ways, and a small plaque on chains */
  function paintSign(ctx) {
    const s = L.sign;
    const by = s.base - s.lift;       // the boards hang this high, clear of the bushes; the post still stands on the ground
    const top = by - 190;
    // the post: tapered, leaning, with a pointed cap
    ctx.save();
    ctx.translate(s.x, s.base);
    ctx.rotate(0.025);
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = linear(ctx, -9, 0, 9, 0, [[0, '#2a1d14'], [0.6, '#5b4636'], [0.85, '#7d6650'], [1, '#2a1d14']]);
    ctx.beginPath();
    ctx.moveTo(-9, 0); ctx.lineTo(-8, top - s.base + 8); ctx.lineTo(0, top - s.base - 6); ctx.lineTo(8, top - s.base + 8); ctx.lineTo(9, 0);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1.4;
    for (let y = top - s.base + 20; y < -10; y += random(20, 38)) { ctx.beginPath(); ctx.moveTo(-6, y); ctx.lineTo(6, y + random(-3, 3)); ctx.stroke(); }
    ctx.restore();
    // the small plaque, hanging from the lower board on two chains
    const plaqueY = by - 58;
    ctx.save();
    ctx.translate(s.x + 4, 0);
    ctx.strokeStyle = linear(ctx, 0, plaqueY - 24, 0, plaqueY, [[0, C.steel[0]], [1, C.steel[2]]]);
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 2.5]);
    for (const dx of [-52, 52]) { ctx.beginPath(); ctx.moveTo(dx, plaqueY - 26); ctx.lineTo(dx, plaqueY - 2); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.restore();
    paintSignBoard(ctx, s.x + 4, plaqueY + 13, 150, 28, 1, 0.012, s.credit, 14, '#cbbf9e');
    // the two boards: the title points right, the name points left and hangs crooked
    paintSignBoard(ctx, s.x + 8, by - 168, 232, 46, 1, 0.03, s.title, 22, '#e6dcc0');
    paintSignBoard(ctx, s.x - 6, by - 114, 252, 46, -1, -0.05, s.name, 22, '#e6dcc0');
  }

  /* ---------- the moving things, drawn every frame ---------- */

  function paintPotion(ctx, p) {
    const col = C.potion[p.hue];
    ctx.save();
    ctx.translate(p.position.x, p.position.y);
    ctx.rotate(p.angle);
    // glass: a see-through gradient, brighter at the left, a cool rim at the right
    ctx.fillStyle = linear(ctx, -9, 0, 9, 0, [[0, 'rgba(200,240,235,0.55)'], [0.45, 'rgba(235,255,250,0.2)'], [1, 'rgba(110,175,170,0.6)']]);
    const flask = p.hue % 2 === 0;           // the 1st and 3rd bottles are triangular flasks
    roundRect(ctx, -4, -22, 8, 14, 2); ctx.fill();
    roundRect(ctx, -6, -24, 12, 4, 2); ctx.fill();
    if (flask) {
      ctx.beginPath();                       // neck flaring out to a wide flat base
      ctx.moveTo(-4, -9); ctx.lineTo(4, -9); ctx.lineTo(9, 16);
      ctx.quadraticCurveTo(9.5, 20, 5.5, 20); ctx.lineTo(-5.5, 20);
      ctx.quadraticCurveTo(-9.5, 20, -9, 16); ctx.closePath();
      ctx.fill();
    } else {
      roundRect(ctx, -9, -8, 18, 28, 8); ctx.fill();
    }
    // glowing liquid: light at the top, saturated at the bottom
    ctx.shadowBlur = 14;
    ctx.shadowColor = col;
    ctx.fillStyle = linear(ctx, 0, 1, 0, 19, [[0, shade(col, 0.45)], [0.5, col], [1, shade(col, -0.3)]]);
    if (flask) {
      ctx.beginPath();
      ctx.moveTo(-5.5, 3); ctx.lineTo(5.5, 3); ctx.lineTo(8, 16);
      ctx.quadraticCurveTo(8.3, 18.5, 5.5, 18.5); ctx.lineTo(-5.5, 18.5);
      ctx.quadraticCurveTo(-8.3, 18.5, -8, 16); ctx.closePath();
      ctx.fill();
    } else {
      roundRect(ctx, -7.5, 1, 15, 18, 6);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    // bubbles and glossy highlights
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (const [bx, by, br] of [[2, 12, 1.6], [-2, 7, 1.1], [4, 6, 0.9]]) { ctx.beginPath(); ctx.arc(bx, by, br, 0, TWO_PI); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.ellipse(-5.5, 5, 1.8, 6, 0.1, 0, TWO_PI); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-2.5, -15, 1, 4, 0, 0, TWO_PI); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.ellipse(6, 4, 1.2, 9, 0, 0, TWO_PI); ctx.fill();
    // cork
    ctx.fillStyle = linear(ctx, -4, 0, 4, 0, [[0, '#d9a870'], [0.6, '#b4804a'], [1, '#7a5230']]);
    roundRect(ctx, -4, -30, 8, 8, 2.5);
    ctx.fill();
    ctx.restore();
  }

  function paintShard(ctx, s, life) {
    const col = C.potion[s.hue];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.globalAlpha = life;
    ctx.fillStyle = linear(ctx, -5, -6, 5, 4, [[0, shade(col, 0.6)], [1, col]]);
    ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(5, 3); ctx.lineTo(0, -6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function paintTrapdoor(ctx, door, latched, latch) {
    const w = L.door.x2 - L.door.x1;
    ctx.save();
    ctx.translate(door.position.x, door.position.y);
    ctx.rotate(door.angle);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = linear(ctx, 0, -7, 0, 7, [[0, C.wood[0]], [0.3, C.wood[1]], [1, C.wood[2]]]);
    roundRect(ctx, -w / 2, -7, w, 14, 3);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = 'rgba(255,230,180,0.45)';
    roundRect(ctx, -w / 2 + 2, -6, w - 4, 3, 1.5); ctx.fill();
    ctx.strokeStyle = 'rgba(35,18,8,0.5)';
    ctx.lineWidth = 1.4;
    for (let x = -w / 2 + 22; x < w / 2; x += 22) { ctx.beginPath(); ctx.moveTo(x, -6); ctx.lineTo(x, 6); ctx.stroke(); }
    // two steel straps and a pull ring
    ctx.fillStyle = linear(ctx, 0, -7, 0, 7, [[0, C.steel[0]], [0.5, C.steel[1]], [1, C.steel[2]]]);
    roundRect(ctx, -w / 2 + 3, -7.5, 8, 15, 2); ctx.fill();
    roundRect(ctx, w / 2 - 12, -7.5, 8, 15, 2); ctx.fill();
    ctx.strokeStyle = linear(ctx, -4, -4, 4, 4, [[0, C.steel[0]], [1, C.steel[2]]]);
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, TWO_PI); ctx.stroke();
    ctx.restore();
    if (latched) {                                   // the latch bolt
      const b = latch.bounds;
      ctx.save();
      ctx.fillStyle = linear(ctx, b.min.x, 0, b.max.x, 0, [[0, C.steel[0]], [0.5, C.steel[1]], [1, C.steel[2]]]);
      roundRect(ctx, b.min.x, b.min.y, b.max.x - b.min.x, b.max.y - b.min.y, 3);
      ctx.fill();
      ctx.restore();
    }
  }

  function paintButton(ctx, latched, frame) {
    const off = latched ? 0 : 5;                    // the knob sinks into the wall when pressed
    ctx.save();
    // wooden mounting plate with a bevel
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = linear(ctx, 874, 303, 906, 351, [[0, C.wood[0]], [0.5, C.wood[1]], [1, C.wood[2]]]);
    roundRect(ctx, 874, 303, 32, 48, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,230,180,0.35)';
    roundRect(ctx, 876, 305, 28, 4, 2); ctx.fill();
    // the knob: a glossy dome that glows until it is pressed
    ctx.shadowColor = latched ? '#ff4a30' : 'transparent';
    ctx.shadowBlur = latched ? 16 + 8 * Math.sin(frame * 0.25) : 0;
    ctx.fillStyle = radial(ctx, 887 + off, 320, 2, 891 + off, 327, 20,
      latched ? [[0, '#ffa088'], [0.45, '#e2432e'], [1, '#8c1a10']] : [[0, '#b04a3c'], [0.5, '#7e2a20'], [1, '#4a140e']]);
    roundRect(ctx, 882 + off, 311, 18, 32, 8);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,' + (latched ? 0.65 : 0.25) + ')';
    ctx.beginPath(); ctx.ellipse(888 + off, 318, 2.4, 5.5, 0.15, 0, TWO_PI); ctx.fill();
    // rewind mark: two arrows pointing left
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 3;
    ctx.fillStyle = '#fff0d6';
    for (const y of [322, 334]) {
      ctx.beginPath(); ctx.moveTo(896 + off, y - 5); ctx.lineTo(896 + off, y + 5); ctx.lineTo(887 + off, y); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  /* the tombstone, centred on (0, 0): shaded stone with a lit edge, moss and an engraved RIP.
   * `crack` draws the jagged split down the middle (used for the two halves). */
  function paintTomb(ctx, crack) {
    const w = L.tomb.w, h = L.tomb.h, r = 32;
    const outline = () => {
      ctx.beginPath();
      ctx.moveTo(-w / 2, h / 2);
      ctx.lineTo(-w / 2, -h / 2 + r);
      ctx.arc(-w / 2 + r, -h / 2 + r, r, PI, 1.5 * PI);
      ctx.lineTo(w / 2 - r, -h / 2);
      ctx.arc(w / 2 - r, -h / 2 + r, r, 1.5 * PI, TWO_PI);
      ctx.lineTo(w / 2, h / 2);
      ctx.closePath();
    };
    ctx.save();
    // soft contact shadow under the stone
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(0, h / 2, w / 2 + 6, 6, 0, 0, TWO_PI); ctx.fill();
    // stone body: darker on the left, lit on the right (the moon is up and to the right)
    ctx.fillStyle = linear(ctx, -w / 2, 0, w / 2, 0, [[0, '#646d72'], [0.55, '#98a1a4'], [1, '#c8d0d2']]);
    outline();
    ctx.fill();
    ctx.save();
    outline();
    ctx.clip();
    ctx.fillStyle = linear(ctx, 0, -h / 2, 0, h / 2, [[0, 'rgba(255,255,255,0.14)'], [0.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.38)']]);
    ctx.fillRect(-w / 2, -h / 2, w, h);
    // moss at the foot of the stone
    for (const [mx, my, rx, ry] of [[-20, h / 2 - 3, 20, 9], [10, h / 2 - 1, 14, 7], [30, h / 2 - 4, 10, 6]]) {
      ctx.fillStyle = radial(ctx, mx, my - 2, 0, mx, my, rx, [[0, '#7fb06b'], [1, 'rgba(60,100,55,0.15)']]);
      ctx.beginPath(); ctx.ellipse(mx, my, rx, ry, 0, 0, TWO_PI); ctx.fill();
    }
    ctx.restore();
    // bevel: a bright line along the top-right edge
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2 - r, -h / 2 + r, r - 3, 1.5 * PI, TWO_PI);
    ctx.stroke();
    // engraved RIP: a light edge below a dark one, so it looks cut into the stone
    ctx.font = 'bold 19px Georgia';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText('RIP', 0, -h / 2 + 25);
    ctx.fillStyle = 'rgba(40,50,55,0.85)';
    ctx.fillText('RIP', 0, -h / 2 + 24);
    ctx.strokeStyle = 'rgba(40,50,55,0.8)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-8, -h / 2 + 42); ctx.lineTo(8, -h / 2 + 42); ctx.moveTo(0, -h / 2 + 36); ctx.lineTo(0, -h / 2 + 54); ctx.stroke();
    if (crack) {
      const pts = [[0, -h / 2 - 2], [-5, -20], [4, -6], [-4, 9], [3, 23], [0, h / 2 + 2]];
      for (const [col, wdt, dx] of [['rgba(255,255,255,0.35)', 2, 1.5], ['#252c30', 3, 0]]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = wdt;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + dx, y) : ctx.moveTo(x + dx, y)));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* the wooden gate at the end of the shelf. `p` (0 to 1) is how far the acid has burnt through it:
   * a hole opens from the middle outwards, with charred wood and a glowing green edge. */
  function paintGate(ctx, p) {
    const [gx, y1, , y2] = L.gate;
    const H = y2 - y1;
    const mid = (y1 + y2) / 2;
    const hole = p * (H + 12);
    const top = mid - hole / 2, bot = mid + hole / 2;
    const body = () => {
      ctx.fillStyle = linear(ctx, gx - 8, 0, gx + 8, 0, [[0, C.wood[2]], [0.55, C.wood[1]], [0.9, C.wood[0]], [1, C.wood[2]]]);
      roundRect(ctx, gx - 8, y1 - 3, 16, H + 6, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(35,18,8,0.55)';
      ctx.lineWidth = 1.4;
      for (const y of [y1 + 26, y1 + 52, y1 + 78]) { ctx.beginPath(); ctx.moveTo(gx - 7, y); ctx.lineTo(gx + 7, y); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,230,180,0.4)';
      ctx.fillRect(gx + 3, y1, 3, H);
      for (const y of [y1 + 13, y1 + 39, y1 + 65, y1 + 91]) {
        ctx.fillStyle = radial(ctx, gx - 0.6, y - 0.6, 0, gx, y, 2.4, [[0, '#e6dccb'], [1, '#4a4038']]);
        ctx.beginPath(); ctx.arc(gx, y, 2.2, 0, TWO_PI); ctx.fill();
      }
    };
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 5;
    for (const [from, to, edge] of [[y1 - 6, top, top], [bot, y2 + 6, bot]]) {      // the part above and the part below the hole
      if (to - from <= 0) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(gx - 16, from, 32, to - from); ctx.clip();
      body();
      if (p > 0) {                                                                    // charred wood towards the hole
        ctx.shadowColor = 'transparent';
        const dir = edge === top ? -1 : 1;
        ctx.fillStyle = linear(ctx, 0, edge, 0, edge + dir * 30, [[0, 'rgba(8,4,2,0.85)'], [1, 'rgba(8,4,2,0)']]);
        ctx.fillRect(gx - 9, Math.min(edge, edge + dir * 30), 18, 30);
      }
      ctx.restore();
    }
    ctx.restore();
    if (p > 0 && p < 1) {                                                             // the glowing acid edges
      ctx.save();
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#7dff8a';
      ctx.fillStyle = '#d6ffc8';
      for (const e of [top, bot]) {
        if (e < y1 - 2 || e > y2 + 2) continue;
        ctx.fillRect(gx - 8, e - 1.5, 16, 3);
      }
      ctx.restore();
    }
  }

  /* the lantern hanging from the arm of the right-hand post. `lit` (0 to 1) is how far the ghost has lit it. */
  function paintLantern(ctx, lit, frame) {
    const lx = L.lantern.x, ly = L.lantern.y, ay = L.lantern.armY;
    const flick = 1 + 0.08 * Math.sin(frame * 0.7) + 0.05 * Math.sin(frame * 1.9);
    ctx.save();
    if (lit > 0) {                                  // a warm glow over the scene
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = radial(ctx, lx, ly, 6, lx, ly, 190 * flick, [[0, 'rgba(255,190,90,' + 0.5 * lit + ')'], [1, 'rgba(255,190,90,0)']]);
      ctx.fillRect(lx - 200, ly - 200, 400, 400);
      ctx.globalCompositeOperation = 'source-over';
    }
    // chain
    ctx.fillStyle = linear(ctx, 0, ay, 0, ly, [[0, C.steel[0]], [1, C.steel[2]]]);
    for (let y = ay + 3; y < ly - 30; y += 5) { ctx.beginPath(); ctx.ellipse(lx, y, 1.8, 2.6, 0, 0, TWO_PI); ctx.fill(); }
    // cap and base
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = linear(ctx, lx - 16, 0, lx + 16, 0, [[0, C.steel[2]], [0.6, C.steel[1]], [1, C.steel[0]]]);
    ctx.beginPath(); ctx.moveTo(lx - 7, ly - 30); ctx.lineTo(lx + 7, ly - 30); ctx.lineTo(lx + 16, ly - 20); ctx.lineTo(lx - 16, ly - 20); ctx.closePath(); ctx.fill();
    roundRect(ctx, lx - 16, ly + 17, 32, 7, 3); ctx.fill();
    ctx.shadowBlur = 0;
    // glass: dark and cold, then glowing warm once lit
    ctx.fillStyle = lit > 0
      ? radial(ctx, lx, ly + 4, 2, lx, ly, 22, [[0, 'rgba(255,248,200,' + (0.4 + 0.6 * lit) + ')'], [1, 'rgba(255,170,60,' + (0.3 + 0.6 * lit) + ')']])
      : linear(ctx, lx - 14, 0, lx + 14, 0, [[0, 'rgba(40,50,90,0.75)'], [1, 'rgba(110,130,190,0.55)']]);
    roundRect(ctx, lx - 14, ly - 20, 28, 38, 5);
    ctx.fill();
    if (lit > 0) {                                  // the flame
      ctx.shadowBlur = 16;
      ctx.shadowColor = '#ffb347';
      ctx.fillStyle = linear(ctx, 0, ly + 12, 0, ly - 12, [[0, '#ffd36a'], [0.6, '#fff2b0'], [1, '#ffffff']]);
      const fh = 15 * lit * flick;
      ctx.beginPath(); ctx.moveTo(lx, ly + 12 - fh * 1.9); ctx.quadraticCurveTo(lx + 7, ly + 6, lx, ly + 13); ctx.quadraticCurveTo(lx - 7, ly + 6, lx, ly + 12 - fh * 1.9); ctx.fill();
      ctx.shadowBlur = 0;
    }
    // cage bars and a shine
    ctx.strokeStyle = linear(ctx, 0, ly - 20, 0, ly + 18, [[0, C.steel[1]], [1, C.steel[2]]]);
    ctx.lineWidth = 2;
    for (const dx of [-14, -5, 5, 14]) { ctx.beginPath(); ctx.moveTo(lx + dx, ly - 20); ctx.lineTo(lx + dx, ly + 18); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.ellipse(lx - 9, ly - 6, 1.6, 8, 0, 0, TWO_PI); ctx.fill();
    ctx.restore();
  }

  function paintGhost(ctx, x, y, age, al, sc = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.globalAlpha = al;
    ctx.shadowBlur = 30;
    ctx.shadowColor = 'rgba(150,255,225,0.9)';
    ctx.fillStyle = radial(ctx, -8, -14, 2, 0, 4, 40, [[0, 'rgba(255,255,255,0.97)'], [0.7, 'rgba(205,245,236,0.85)'], [1, 'rgba(140,225,210,0.7)']]);
    ctx.beginPath();
    ctx.moveTo(-24, 32);
    ctx.lineTo(-26, -4);
    ctx.bezierCurveTo(-26, -34, 26, -34, 26, -4);
    ctx.lineTo(24, 32);
    for (let i = 0; i < 4; i++) {                    // a wavy hem of four soft scallops
      const x0 = 24 - i * 12;
      ctx.quadraticCurveTo(x0 - 6, 44 + Math.sin(age * 0.3 + i) * 5, x0 - 12, 32);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    // eyes and mouth, soft dark ovals with a tiny glint
    ctx.fillStyle = 'rgba(20,38,44,0.92)';
    for (const [ex, ey, rx, ry] of [[-9, -6, 4.5, 6.5], [9, -6, 4.5, 6.5], [0, 11, 4.5, 6]]) { ctx.beginPath(); ctx.ellipse(ex, ey, rx, ry, 0, 0, TWO_PI); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [ex, ey] of [[-10.5, -8.5], [7.5, -8.5]]) { ctx.beginPath(); ctx.arc(ex, ey, 1.4, 0, TWO_PI); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,150,170,0.28)';
    for (const ex of [-17, 17]) { ctx.beginPath(); ctx.ellipse(ex, 3, 5, 3, 0, 0, TWO_PI); ctx.fill(); }
    ctx.restore();
  }
}
