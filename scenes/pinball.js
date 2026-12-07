/* PINBALL - Nicholas Cantu - "Pinball Machine That Opens Its Own Tunnel"
 * A counterweighted flipper launches the ball into a field of powered bumpers; the ball
 * pushes through a target door, which lets a drawbridge fall across the tunnel, and the
 * ball rolls through, rings the bell, and drops into the lift.
 */
{
  // layout: every number you are likely to tune, in one place
  const L = {
    ramp: [40, 160, 290, 205], // from the pipe down to the flipper
    platform: [290, 205, 540, 225], // the ball rolls along this floor above the flipper until the lever pulls it away
    lever: { x: 412, len: 46 }, // hangs over the platform; the ball swings it, which retracts the platform
    // flipper: pivot on the right, arm pointing left. rest is the cocked angle (tip down)
    flip: { x: 570, y: 350, arm: 160, th: 16, tail: 60, rest: -0.5, weight: 30 },
    weightDensity: 0.0145, // the counterweight on the flipper's tail
    kick: 8, // the least speed a bumper gives the ball
    // the bumper field: floor A slopes right, then the ball drops onto floor B, which slopes back left
    floorA: [730, 436, 1040, 505],
    floorB: [1168, 548, 905, 610],
    sideL: [650, 405, 650, 455],
    sideR: [1170, 330, 1170, 560],
    // x, y, radius, note. The first two are in the ball's path; the other three are further up the field
    bumpers: [[664, 383, 20, 64], [772, 150, 20, 71], [882, 140, 22, 69], [985, 215, 18, 72]],
    corridor: { x0: 950, x1: 1040, gap: 60 }, // a roof over the end of floor A: the ball cannot bypass the target
    door: { x: 995 }, // the target: hangs from the corridor roof and is swung aside by the ball
    button: { x: 1110 }, // a pad in floor B: the ball rolls over it and presses it
    curve: { x0: 740, r: 70, top: 560 }, // the curved rail the button swings into place: a quarter-pipe at the tunnel mouth
    tunnel: [860, 656, 1190, 716], // the tunnel floor
    bridge: { x: 1040, len: 80 }, // the drawbridge across the tunnel
    gate: { x: 1176 }, // the exit gate at the end of the tunnel, opened by the bell
    bell: { x: 1156, len: 38 }, // hangs from the tunnel roof; the ball knocks its clapper
  };
  const C = {
    bg: [11, 10, 26],
    cyan: '#25E6FF',
    pink: '#FF3DA6',
    violet: '#9B6CFF',
    lime: '#B6FF3D',
    amber: '#FFC83C',
  };
  const lineY = (s, x) => s[1] + ((x - s[0]) / (s[2] - s[0])) * (s[3] - s[1]); // height of a wall's centre line at x

  // Pin a compound body to (px, py) so it can only rotate, then tilt it to `angle` about that pin.
  function pinned(M, parts, px, py, angle, opts) {
    if (opts.collisionFilter) for (const p of parts) p.collisionFilter = opts.collisionFilter; // each part needs the filter, not just the body
    const body = Body.create({ parts, ...opts });
    M.add(Constraint.create({
      pointA: { x: px, y: py },
      bodyB: body,
      pointB: { x: px - body.position.x, y: py - body.position.y },
      length: 0,
      stiffness: 1,
    }));
    Body.rotate(body, angle, { x: px, y: py });
    return M.add(body);
  }
  const maxY = (part) => Math.max(...part.vertices.map((v) => v.y));
  const glow = (color, blur) => {
    drawingContext.shadowBlur = blur;
    drawingContext.shadowColor = color;
  };

  registerScene({
    name: 'pinball',
    seed: 5,
    voice: 'bell',
    pipe: { line: C.cyan, weight: 3, glow: C.cyan },

    build(M) {
      M.engine.constraintIterations = 4; // the heavy counterweight needs a firmer pin
      M.engine.positionIterations = 8;
      this.sparks = [];
      this.rings = [];
      this.tail = [];
      this.city = this.makeCity();
      this.ramp = M.wall(...L.ramp, { label: 'ramp' });

      // --- stage 1: the flipper. A pinned arm with a heavy counterweight on a short tail ---
      const f = L.flip;
      const still = { density: 0.0005, restitution: 0 };
      const arm = Bodies.rectangle(f.x - f.arm / 2, f.y, f.arm, f.th, still);
      const lip = Bodies.rectangle(f.x - f.arm + 4, f.y - f.th / 2 - 11, 8, 22, still); // keeps the ball on the arm
      const tail = Bodies.rectangle(f.x + f.tail / 2, f.y, f.tail, 8, still);
      this.weight = Bodies.rectangle(f.x + f.tail, f.y + 11, f.weight, f.weight, { density: L.weightDensity, restitution: 0 });
      this.flipper = pinned(M, [arm, lip, tail, this.weight], f.x, f.y, f.rest, { label: 'flipper', frictionAir: 0.01 });
      // the latch: a ledge under the counterweight holds it up until the ball pulls it away
      const wx = this.weight.position.x;
      this.latch = M.wall(wx - 24, maxY(this.weight) + 6, wx + 24, maxY(this.weight) + 6, { label: 'latch', thickness: 12 });
      this.latchOut = -1; // frame the latch was pulled
      // the platform above the flipper, and the lever that retracts it
      this.platform = M.wall(...L.platform, { label: 'platform' });
      this.platOut = -1; // frame the platform was pulled
      const lv = L.lever;
      const lvHinge = lineY(L.platform, lv.x) - 6 - 8 - lv.len;
      this.lever = pinned(M, [Bodies.rectangle(lv.x, lvHinge + lv.len / 2, 8, lv.len, { density: 0.004 })], lv.x, lvHinge, 0, {
        label: 'lever',
        frictionAir: 0.02,
        collisionFilter: M.ballOnly,
      });
      this.leverHinge = { x: lv.x, y: lvHinge };
      // where the counterweight ends its swing, and the flipper stops
      this.stopper = M.wall(f.x + 20, f.y + 72, f.x + 70, f.y + 72, { label: 'stop' });

      // --- stage 2: the bumper field ---
      this.walls = [
        M.wall(...L.floorA, { label: 'floor' }),
        M.wall(...L.floorB, { label: 'floor' }),
        M.wall(...L.sideL, { label: 'side' }),
        M.wall(...L.sideR, { label: 'side' }),
      ];
      this.bumpers = L.bumpers.map(([x, y, r, midi], i) => {
        const b = Bodies.circle(x, y, r, { isStatic: true, label: 'bumper' });
        Object.assign(b, { r, midi, pulse: 0, color: [C.pink, C.lime, C.violet, C.cyan, C.amber][i % 5] });
        return M.add(b);
      });

      // --- stage 3: the target. A corridor roof over the end of floor A, with a door hanging in it ---
      const c = L.corridor;
      const roofY = (x) => lineY(L.floorA, x) - 6 - c.gap - 6;
      this.roof = M.wall(c.x0, roofY(c.x0), c.x1, roofY(c.x1), { label: 'roof', collisionFilter: { category: 0x0008, mask: 0xffffffff } });
      const d = L.door;
      const hy = roofY(d.x) + 6;
      const len = lineY(L.floorA, d.x) - 6 - 8 - hy; // reaches almost to the floor, so the ball must push it aside
      // the door does not exist yet: the first bumper hit spawns it (see spawnDoor)
      this.door = null;
      this.spawned = -1; // frame the bumpers spawned the door
      this.spawnDoor = (M) => {
        this.door = pinned(M, [Bodies.rectangle(d.x, hy + len / 2, 8, len, { density: 0.0003 })], d.x, hy, 0, {
          label: 'door',
          frictionAir: 0.02,
          collisionFilter: { category: 0x0004, mask: 0x000a }, // touches the ball and the roof only: it cannot swing round over the top
        });
        this.spawned = M.frame;
      };
      this.doorLen = len;
      this.doorHinge = { x: d.x, y: hy };
      this.struck = -1; // frame the target was knocked aside

      // --- stage 4: the tunnel, held shut by a drawbridge that falls when the target is struck ---
      const br = L.bridge;
      const ty = lineY(L.tunnel, br.x);
      const roofT = (x) => lineY(L.tunnel, x) - 72; // the tunnel roof, parallel to its floor
      // the curved rail: a quarter-pipe from a vertical wall at the tunnel mouth, easing into the tunnel floor
      const cv = L.curve;
      const slope = Math.atan2(L.tunnel[3] - L.tunnel[1], L.tunnel[2] - L.tunnel[0]);
      const ex = cv.x0 + cv.r - cv.r * Math.sin(slope); // where the arc meets the floor
      const ey = lineY(L.tunnel, ex);
      const cyc = ey - cv.r * Math.cos(slope); // arc centre height
      this.curvePts = [{ x: cv.x0, y: cv.top }, { x: cv.x0, y: cyc }];
      for (let i = 1; i <= 14; i++) {
        const ang = Math.PI - ((Math.PI / 2 - slope) * i) / 14; // from the left point round to the floor
        this.curvePts.push({ x: cv.x0 + cv.r + cv.r * Math.cos(ang), y: cyc + cv.r * Math.sin(ang) });
      }
      this.curveWalls = []; // built when the button is pressed
      this.pressed = -1; // frame the button was pressed
      const bx = L.button.x;
      const by0 = lineY(L.floorB, bx);
      this.buttonAt = { x: bx, y: by0 - 6 };
      const pad = Bodies.rectangle(bx, by0 - 7, 46, 8, { isStatic: true, isSensor: true, label: 'button', angle: Math.atan2(L.floorB[3] - L.floorB[1], L.floorB[2] - L.floorB[0]) });
      M.add(pad);
      this.tunnelWalls = [
        M.wall(ex, ey, br.x - 6, ty - 0.6, { label: 'tunnel' }),
        M.wall(br.x + 70, lineY(L.tunnel, br.x + 70), L.tunnel[2], L.tunnel[3], { label: 'tunnel' }),
      ];
      // the exit gate: shuts the end of the tunnel until the bell has rung
      const gx = L.gate.x;
      this.gate = M.wall(gx, roofT(gx) + 4, gx, lineY(L.tunnel, gx) - 4, { label: 'gate', thickness: 10 });
      this.gateOut = -1; // frame the gate opened
      this.tunnelRoof = M.wall(br.x + 88, roofT(br.x + 88), L.tunnel[2], roofT(L.tunnel[2]), { label: 'tunnel', collisionFilter: { category: 0x0008, mask: 0xffffffff } });
      this.bridge = pinned(M, [Bodies.rectangle(br.x, ty - br.len / 2, 12, br.len, { density: 0.0008, restitution: 0 })], br.x, ty, 0.02, {
        label: 'bridge',
        frictionAir: 0.01,
      });
      this.peg = M.wall(br.x + 12, ty - br.len + 10, br.x + 12, ty - 20, { label: 'peg', thickness: 12 });
      this.pegOut = -1; // frame the peg was pulled

      // --- stage 5: the bell. A clapper hangs in the tunnel and the ball knocks it ---
      const bl = L.bell;
      const by = roofT(bl.x) + 6;
      this.bellAt = { x: bl.x, y: by };
      this.clapper = pinned(M, [
        Bodies.rectangle(bl.x, by + bl.len / 2, 6, bl.len, { density: 0.0006 }),
        Bodies.circle(bl.x, by + bl.len, 8, { density: 0.0006 }),
      ], bl.x, by, 0, { label: 'clapper', frictionAir: 0.012, collisionFilter: M.ballOnly });
      this.clapAngle = 0;
      this.clapSwing = 0;
      this.ringAt = -99;
    },

    // The city behind the machine: two rows of buildings made of plain rectangles, with lit windows.
    // random() is seeded, so the skyline is the same on every run (it never touches the ball).
    makeCity() {
      const layers = [
        { base: 720, minH: 230, maxH: 440, minW: 50, maxW: 110, body: [12, 12, 28], edge: [60, 70, 140], lit: 0.22, glow: [[90, 200, 255], [255, 80, 170]] },
        { base: 720, minH: 90, maxH: 300, minW: 60, maxW: 130, body: [5, 5, 12], edge: [37, 230, 255], lit: 0.4, glow: [[255, 200, 90], [255, 61, 166], [37, 230, 255]] },
      ];
      return layers.map((ly) => {
        const buildings = [];
        let x = -20;
        while (x < SPEC.W) {
          const w = random(ly.minW, ly.maxW);
          const h = random(ly.minH, ly.maxH);
          const b = { x, w, h, top: ly.base - h, roof: floor(random(3)), wins: [] };
          for (let wy = b.top + 14; wy < ly.base - 10; wy += 16) {
            for (let wx = x + 8; wx < x + w - 10; wx += 14) {
              if (random() < ly.lit) b.wins.push({ x: wx, y: wy, c: ly.glow[floor(random(ly.glow.length))], ph: random(100) });
            }
          }
          buildings.push(b);
          x += w + random(0, 8);
        }
        return { ly, buildings };
      });
    },

    drawCity(M) {
      push();
      noStroke();
      this.city.forEach(({ ly, buildings }, li) => {
        for (const b of buildings) {
          fill(...ly.body);
          rect(b.x, b.top, b.w, ly.base - b.top);
          if (b.roof === 1) rect(b.x + b.w * 0.2, b.top - 14, b.w * 0.6, 14); // a stepped roof
          if (b.roof === 2) {
            // an antenna with a blinking light
            rect(b.x + b.w / 2 - 1, b.top - 30, 2, 30);
            fill(255, 61, 166, 120 + 135 * (0.5 + 0.5 * sin(M.frame * 0.15 + b.x)));
            circle(b.x + b.w / 2, b.top - 32, 5);
          }
          // a thin lit edge along the roofline, brighter on the front row
          fill(ly.edge[0], ly.edge[1], ly.edge[2], li ? 150 : 60);
          rect(b.x, b.top, b.w, 2);
          // windows
          for (const w of b.wins) {
            const flick = noise(M.frame * 0.02 + w.ph) > 0.28 ? 1 : 0.15; // a few windows switch off now and then
            fill(w.c[0], w.c[1], w.c[2], (li ? 200 : 90) * flick);
            rect(w.x, w.y, 6, 8);
          }
        }
      });
      pop();
    },

    burst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const a = random(TWO_PI);
        const s = random(2, 8);
        this.sparks.push({ x, y, vx: cos(a) * s, vy: sin(a) * s, color, life: 1 });
      }
    },

    ring(M) {
      this.ringAt = M.frame;
      if (this.gateOut < 0) {
        // the first ring unlocks the exit gate
        this.gateOut = M.frame;
        Composite.remove(M.world, this.gate);
        M.note(79, 0.4, 'pluck');
        this.burst(L.gate.x, this.gate.seg.y1 + 30, C.lime, 10);
      }
      this.burst(this.bellAt.x, this.bellAt.y + 40, C.amber, 8);
    },

    hit(M, h) {
      const p = constrain(h.speed / 10, 0.15, 1);
      const b = h.body;
      if (h.label === 'flipper' && this.latchOut < 0) {
        // the ball landing on the arm pulls the latch: the counterweight drops and the arm flips
        this.latchOut = M.frame;
        Composite.remove(M.world, this.latch);
        M.note(52, 0.4 + 0.4 * p, 'thunk');
        this.burst(h.x, h.y, C.pink, 10);
      } else if (h.label === 'flipper') {
        M.note(45, 0.15 + 0.3 * p, 'thunk');
      } else if (h.label === 'bumper') {
        // a pinball bumper is powered: it kicks the ball away from its centre, a little harder than it arrived
        const dx = M.x - b.position.x;
        const dy = M.y - b.position.y;
        const d = Math.hypot(dx, dy) || 1;
        const out = Math.max(h.speed * 0.95, L.kick);
        M.kick((dx / d) * out, (dy / d) * out);
        b.pulse = 1;
        if (!this.door) {
          // the bumpers wake the target: it drops out of the corridor roof
          this.spawnDoor(M);
          M.note(76, 0.4, 'pluck');
          this.burst(this.doorHinge.x, this.doorHinge.y + this.doorLen / 2, C.lime, 14);
        }
        this.rings.push({ x: b.position.x, y: b.position.y, r: b.r, color: b.color, born: M.frame });
        this.burst(h.x, h.y, b.color, 8);
        M.note(b.midi, 0.35 + 0.4 * p, 'bell');
      } else if (h.label === 'lever') {
        M.note(47, 0.3 + 0.3 * p, 'thunk');
        this.burst(h.x, h.y, C.lime, 5);
      } else if (h.label === 'button') {
        // the ball presses the pad: the curved rail swings into place at the tunnel mouth
        if (this.pressed < 0) {
          this.pressed = M.frame;
          for (let i = 1; i < this.curvePts.length; i++) {
            const a = this.curvePts[i - 1];
            const c = this.curvePts[i];
            this.curveWalls.push(M.wall(a.x, a.y, c.x, c.y, { label: 'curve' }));
          }
          M.note(64, 0.5, 'pluck');
          M.note(71, 0.4, 'bell');
          this.burst(this.buttonAt.x, this.buttonAt.y, C.cyan, 12);
        }
      } else if (h.label === 'curve') {
        if (h.speed > 2) M.note(55, 0.1 + 0.2 * p, 'thunk');
      } else if (h.label === 'door') {
        M.note(43, 0.3 + 0.4 * p, 'thunk');
        this.burst(h.x, h.y, C.lime, 6);
      } else if (h.label === 'bridge') {
        M.note(40, 0.3 + 0.3 * p, 'thunk');
      } else if (h.label === 'clapper') {
        M.note(84, 0.5 + 0.3 * p, 'bell');
        this.ring(M);
      } else {
        M.note(36 + 2 * floor(random(3)), 0.1 + 0.25 * p, 'thunk');
        if (h.speed > 3) this.burst(h.x, h.y, C.cyan, 3);
      }
    },

    draw(M) {
      // --- the chain's triggers, checked each frame before the physics moves ---
      // lever thrown: the ball has swung it well over; the platform under the ball retracts and the ball falls onto the flipper
      if (this.platOut < 0 && this.lever.angle < -0.45) {
        this.platOut = M.frame;
        Composite.remove(M.world, this.platform);
        M.note(55, 0.5, 'bell');
        M.note(62, 0.4, 'bell');
        this.burst(L.platform[2] - 40, L.platform[3], C.lime, 12);
      }
      // target struck: the ball has swung the door well aside; that pulls the drawbridge's peg
      if (this.door && this.struck < 0 && this.door.angle < -0.5) this.struck = M.frame;
      if (this.struck >= 0 && this.pegOut < 0) {
        this.pegOut = M.frame;
        Composite.remove(M.world, this.peg);
        M.note(60, 0.5, 'bell');
        M.note(67, 0.4, 'bell');
        this.burst(L.bridge.x + 12, lineY(L.tunnel, L.bridge.x) - 50, C.lime, 12);
      }
      // the bell rings again when the clapper reaches the end of a swing and turns back against the bell
      const swing = this.clapper.angle - this.clapAngle;
      if (Math.abs(this.clapper.angle) > 0.3 && swing * this.clapSwing < 0 && M.frame - this.ringAt > 8) {
        M.note(88, constrain(Math.abs(this.clapper.angle), 0.2, 0.7), 'bell');
        this.ring(M);
      }
      if (swing !== 0) this.clapSwing = swing;
      this.clapAngle = this.clapper.angle;

      // --- drawing ---
      const S = SPEC;
      background(0);
      this.drawCity(M);

      const poly = (body) => {
        beginShape();
        for (const v of body.vertices) vertex(v.x, v.y);
        endShape(CLOSE);
      };
      const partsOf = (body) => body.parts.slice(1);

      // walls
      push();
      noFill();
      strokeCap(ROUND);
      stroke(C.cyan);
      strokeWeight(3);
      glow(C.cyan, 14);
      const walls = [this.ramp, this.stopper, this.roof, this.tunnelRoof, ...this.walls, ...this.tunnelWalls];
      for (const w of walls) line(w.seg.x1, w.seg.y1, w.seg.x2, w.seg.y2);
      pop();

      // the platform above the flipper: it slides back into the wall when the lever is thrown
      push();
      strokeCap(ROUND);
      strokeWeight(3);
      const pgone = this.platOut < 0 ? 0 : constrain((M.frame - this.platOut) / 12, 0, 1);
      if (pgone < 1) {
        stroke(37, 230, 255, 255 * (1 - pgone));
        glow(C.cyan, 14);
        const ps = this.platform.seg;
        line(ps.x1, ps.y1, lerp(ps.x2, ps.x1, pgone), lerp(ps.y2, ps.y1, pgone));
      }
      pop();

      // the exit gate: it slides up into the tunnel roof once the bell rings
      push();
      strokeCap(ROUND);
      strokeWeight(5);
      const ggone = this.gateOut < 0 ? 0 : constrain((M.frame - this.gateOut) / 10, 0, 1);
      if (ggone < 1) {
        stroke(182, 255, 61, 255 * (1 - ggone));
        glow(C.lime, 12);
        const gs = this.gate.seg;
        line(gs.x1, gs.y1 - 60 * ggone, gs.x2, gs.y2 - 60 * ggone);
      }
      pop();

      // the lever: a hinged handle over the platform
      push();
      const lit2 = this.platOut >= 0 ? constrain(1 - (M.frame - this.platOut) / 45, 0, 1) : 0;
      stroke(182, 255, 61);
      strokeWeight(2.5);
      glow(C.lime, 12 + 26 * lit2);
      fill(40 + 200 * lit2, 60 + 190 * lit2, 20 + 40 * lit2, 200);
      for (const part of partsOf(this.lever)) poly(part);
      noStroke();
      fill(C.lime);
      circle(this.leverHinge.x, this.leverHinge.y, 9);
      pop();

      // latch ledge under the counterweight, and the backstop: they slide away once the ball lands
      push();
      strokeCap(ROUND);
      strokeWeight(5);
      const gone = this.latchOut < 0 ? 0 : constrain((M.frame - this.latchOut) / 10, 0, 1);
      if (gone < 1) {
        stroke(182, 255, 61, 255 * (1 - gone));
        glow(C.lime, 12);
        const lt = this.latch.seg;
        line(lt.x1 - 50 * gone, lt.y1, lt.x2 - 50 * gone, lt.y2);
      }
      pop();

      // bumpers
      for (const b of this.bumpers) {
        b.pulse *= 0.82;
        push();
        translate(b.position.x, b.position.y);
        stroke(b.color);
        glow(b.color, 14 + 40 * b.pulse);
        strokeWeight(3 + 3 * b.pulse);
        fill(red(b.color), green(b.color), blue(b.color), 40 + 180 * b.pulse);
        circle(0, 0, 2 * b.r * (1 + 0.16 * b.pulse));
        noFill();
        strokeWeight(1.5);
        circle(0, 0, b.r * 0.9);
        pop();
      }
      for (const r of this.rings) {
        const t = (M.frame - r.born) / 16;
        if (t > 1) continue;
        push();
        noFill();
        stroke(red(r.color), green(r.color), blue(r.color), 255 * (1 - t));
        strokeWeight(2);
        glow(r.color, 12);
        circle(r.x, r.y, 2 * (r.r + 60 * (1 - pow(1 - t, 2))));
        pop();
      }
      this.rings = this.rings.filter((r) => M.frame - r.born <= 16);

      // the flipper: arm, lip, tail and counterweight
      push();
      stroke(C.pink);
      strokeWeight(2.5);
      glow(C.pink, 16);
      fill(60, 10, 45);
      for (const part of partsOf(this.flipper)) poly(part);
      fill(C.pink);
      noStroke();
      circle(L.flip.x, L.flip.y, 12);
      pop();

      // the button pad, and the curved rail it brings in (a faint ghost of the rail shows before it is pressed)
      push();
      const dip = this.pressed < 0 ? 0 : constrain(1 - (M.frame - this.pressed) / 30, 0, 1);
      const pb = this.buttonAt;
      const fa = Math.atan2(L.floorB[3] - L.floorB[1], L.floorB[2] - L.floorB[0]);
      translate(pb.x, pb.y);
      rotate(fa);
      noStroke();
      glow(C.cyan, 12 + 20 * dip);
      fill(this.pressed < 0 ? [255, 61, 166] : [37, 230, 255]);
      rect(-22, this.pressed < 0 ? -3 : 1, 44, this.pressed < 0 ? 5 : 2, 2);
      pop();
      push();
      noFill();
      strokeCap(ROUND);
      const grow = this.pressed < 0 ? 0 : constrain((M.frame - this.pressed) / 14, 0, 1);
      const shown = Math.round(grow * (this.curvePts.length - 1));
      if (shown < this.curvePts.length - 1) {
        stroke(37, 230, 255, 45); // the ghost
        strokeWeight(2);
        beginShape();
        for (const q of this.curvePts) vertex(q.x, q.y);
        endShape();
      }
      if (shown > 0) {
        stroke(C.cyan);
        strokeWeight(3);
        glow(C.cyan, 16);
        beginShape();
        for (let i = 0; i <= shown; i++) vertex(this.curvePts[i].x, this.curvePts[i].y);
        endShape();
      }
      pop();

      // the target door, hinged on its corridor roof; it flashes when struck
      push();
      const lit = this.struck >= 0 ? constrain(1 - (M.frame - this.struck) / 45, 0, 1) : 0;
      const born = this.door ? constrain((M.frame - this.spawned) / 15, 0, 1) : 0; // fades in once spawned
      if (this.door) {
        stroke(182, 255, 61, 255 * born);
        strokeWeight(2.5);
        glow(C.lime, (14 + 30 * lit) * born + 30 * (1 - born));
        fill(255 * lit + 30, 255 * lit + 40, 255 * lit + 20, 200 * born);
        for (const part of partsOf(this.door)) poly(part);
      } else {
        // a faint outline shows where the target will appear
        noFill();
        stroke(182, 255, 61, 50);
        strokeWeight(1.5);
        rect(this.doorHinge.x - 4, this.doorHinge.y, 8, this.doorLen);
      }
      noStroke();
      fill(C.lime);
      circle(this.doorHinge.x, this.doorHinge.y, 8);
      pop();

      // the drawbridge and the peg that holds it
      push();
      stroke(C.amber);
      strokeWeight(2.5);
      glow(C.amber, 14);
      fill(70, 50, 10);
      for (const part of partsOf(this.bridge)) poly(part);
      const bp = this.peg.seg;
      const pg = this.pegOut < 0 ? 0 : constrain((M.frame - this.pegOut) / 8, 0, 1);
      if (pg < 1) {
        stroke(182, 255, 61, 255 * (1 - pg));
        strokeWeight(5);
        strokeCap(ROUND);
        line(bp.x1 + 40 * pg, bp.y1, bp.x2 + 40 * pg, bp.y2);
      }
      pop();

      // tunnel lights: they chase along the roof once the bridge is down
      if (this.pegOut >= 0) {
        push();
        noStroke();
        const x0 = L.bridge.x + 100;
        for (let i = 0, x = x0; x < L.tunnel[2] - 6; i++, x += 22) {
          const on = 0.35 + 0.65 * (0.5 + 0.5 * sin(M.frame * 0.35 - i * 0.9));
          const y = lineY(L.tunnel, x) - 72 + 10;
          glow(C.amber, 10);
          fill(255, 200, 60, 255 * on);
          circle(x, y, 5);
        }
        pop();
      }

      // the bell: a dome in the roof, with the clapper hanging inside it
      push();
      const bell = this.bellAt;
      const ringing = constrain(1 - (M.frame - this.ringAt) / 24, 0, 1);
      stroke(C.amber);
      strokeWeight(2.5);
      glow(C.amber, 12 + 36 * ringing);
      fill(90, 65, 10, 120 + 120 * ringing);
      translate(bell.x, bell.y);
      rotate(sin(M.frame * 1.1) * 0.1 * ringing);
      translate(0, 26);
      beginShape(); // a bell: narrow at the top, flared at the lip
      vertex(-30, 4);
      bezierVertex(-28, -12, -19, -24, -8, -26);
      vertex(8, -26);
      bezierVertex(19, -24, 28, -12, 30, 4);
      endShape(CLOSE);
      pop();
      push();
      stroke(255, 232, 160);
      strokeWeight(2);
      glow(C.amber, 10);
      fill(C.amber);
      for (const part of partsOf(this.clapper)) poly(part);
      pop();

      // sparks
      push();
      for (const s of this.sparks) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.3;
        s.vx *= 0.94;
        s.life -= 0.05;
        stroke(s.color);
        strokeWeight(2.5 * s.life + 0.5);
        glow(s.color, 10);
        line(s.x, s.y, s.x - s.vx, s.y - s.vy);
      }
      pop();
      this.sparks = this.sparks.filter((s) => s.life > 0);

      // a comet tail and a halo; the template draws the ball itself on top
      if (M.state !== 'done') {
        this.tail.push({ x: M.x, y: M.y });
        if (this.tail.length > 10) this.tail.shift();
        push();
        noStroke();
        this.tail.forEach((p, i) => {
          const t = (i + 1) / this.tail.length;
          fill(255, 90, 54, 90 * t * t);
          circle(p.x, p.y, S.BALL_R * 2 * (0.35 + 0.65 * t));
        });
        glow(SPEC.BALL_COLOR, 30);
        fill(SPEC.BALL_COLOR);
        circle(M.x, M.y, S.BALL_R * 2);
        pop();
      }

      // the maker's sign, bottom left: a tube of pink neon that flickers now and then
      push();
      const on = noise(M.frame * 0.4) > 0.22 ? 1 : 0.35;
      noStroke();
      fill(0, 0, 0, 220); // a dark panel so the sign reads over the city
      rect(34, 550, 352, 84, 14);
      textFont('Helvetica');
      textStyle(BOLDITALIC);
      textAlign(CENTER, CENTER);
      noFill();
      stroke(255, 61, 166, 255 * on);
      strokeWeight(2.5);
      glow(C.pink, 26 * on);
      const name = 'NICHOLAS CANTU';
      textSize(34);
      text(name, 210, 590);
      stroke(37, 230, 255, 220);
      strokeWeight(2);
      glow(C.cyan, 14);
      rect(34, 550, 352, 84, 14);
      textSize(13);
      textStyle(NORMAL);
      noStroke();
      fill(37, 230, 255, 220);
      text('P I N B A L L   ·   T I L T', 210, 622);
      pop();
    },
  });
}
