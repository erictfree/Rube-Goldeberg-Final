/* KANDINSKY â€” Your Name â€” "Composition 8 in Motion"
 * The ball tips a lever, the lever kicks a swinging black circle, the circle topples a long row
 * of coloured dominoes, and the last domino drops a drawbridge across the pit just as the ball arrives.
 * The whole machine is dressed as Kandinsky's Composition VIII.
 */
{
  // layout: every number you are likely to tune, in one place
  const L = {
    t1: [40, 165, 720, 222], // top ramp, heading right
    wallR: [800, 110, 800, 330], // turns the ball round at the right
    t2: [790, 282, 330, 375], // second ramp, heading left
    wallL: [24, 240, 24, 600], // the ball falls off the plank and bounces off this
    plank: { cx: 240, cy: 510, half: 150, th: 12, a0: 0.04, minA: -0.3, density: 0.0003, weight: 0.001, weightX: 90 },
    pend: { x: 420, y: 372, len: 100, r: 20, density: 0.0007 }, // the swinging black circle
    ledge: { x1: 448, x2: 925, y: 504, drop: 40 }, // the dominoes stand on this; drop tilts it down to the right
    dominoes: { x0: 453, x1: 895, n: 18, w: 10, h: 60, density: 0.002, friction: 0.1, restitution: 0.8, fstat: 0.5, slop: 0.005 },
    iter: { pos: 6, vel: 4 }, // physics solver passes: more passes keep the domino row from jamming
    e: [-20, 604, 945, 620], // the long low run to the pit
    bridge: { hx: 952, hy: 620, len: 220, th: 12, lean: 0.06, density: 0.0012 },
    lipR: [1145, 632, 1190, 632],
    wheel: { x: 1010, y: 260, r: 55, air: 0.012, push: 0.2, turns: 1 }, // the payoff wheel: push is its spin when the bridge lands; turns is how far it must turn to lift the sun
    chimes: { xs: [190, 270, 350, 430, 510, 590, 670], hang: 100, th: 6, density: 0.0004 }, // light chimes hung over the top ramp; the ball brushes each one aside
    sun: { x: 1110, y0: 400, y1: 150 },
    // bottom left: a little yellow moon waits under the run behind a peg. When the ball lands on the run above,
    // the peg is knocked out, the moon rolls over three keys and drops into a tiny bowl. It never touches the ball.
    moon: { x: 45, r: 14, density: 0.002 },
    moonRamp: [20, 647, 330, 674],
    keys: [130, 200, 270], // where the three keys stand on the moon's ramp
    mini: { cx: 400, cy: 674, r: 34, segs: 12 }, // the tiny half-circle bowl that catches the moon // the yellow sun on a cord: where it hangs, and the top of its climb
  };

  const COL = {
    bg: [236, 229, 211],
    ink: [24, 22, 24],
    red: [200, 48, 40],
    blue: [38, 70, 160],
    sky: [150, 180, 210],
    yellow: [244, 200, 40],
    violet: [110, 70, 140],
    pink: [226, 150, 150],
    green: [70, 130, 100],
  };

  registerScene({
    name: 'kandinsky',
    seed: 8,
    voice: 'pluck',
    pipe: { line: '#181618', weight: 5 },
    ball: { outline: '#181618', rim: 'rgba(244,200,40,0.9)' },

    build(M) {
      this.rings = [];
      this.sparks = [];
      this.cool = new Map();
      M.engine.positionIterations = L.iter.pos;
      M.engine.velocityIterations = L.iter.vel;
      this.walls = [
        M.wall(...L.t1, { label: 'ramp' }),
        M.wall(...L.wallR, { label: 'wall' }),
        M.wall(...L.t2, { label: 'ramp' }),
        M.wall(...L.wallL, { label: 'wall' }),
        M.wall(L.ledge.x1, L.ledge.y, L.ledge.x2, L.ledge.y + L.ledge.drop, { label: 'ledge', frictionStatic: L.dominoes.fstat }),
        M.wall(...L.e, { label: 'ramp' }),
        M.wall(...L.lipR, { label: 'ramp' }),
      ];

      // ---- stage 1: the tipping lever (a plank pinned at its middle) ----
      const P = L.plank;
      const bar = Bodies.rectangle(P.cx, P.cy, P.half * 2, P.th, { density: P.density });
      // a small block on the right half: it keeps the plank resting on its right post until the ball's weight beats it
      const weight = Bodies.rectangle(P.cx + P.weightX, P.cy - P.th / 2 - 5, 22, 10, { density: P.weight });
      // a wedge on the right tip: as the plank tips up, its sloped face shoves the pendulum sideways
      const wx = P.cx + P.half;
      const wy = P.cy - P.th / 2;
      const wv = [{ x: wx - 2, y: wy - 40 }, { x: wx - 2, y: wy }, { x: wx + 37, y: wy }];
      const wedge = Bodies.fromVertices((wv[0].x + wv[1].x + wv[2].x) / 3, (wv[0].y + wv[1].y + wv[2].y) / 3, [wv], { density: P.density });
      this.plank = Body.create({ parts: [bar, weight, wedge], friction: 0.05, restitution: 0.1, label: 'teeter' });
      Body.setAngle(this.plank, P.a0);
      M.add(this.plank);
      M.pin(this.plank, P.cx, P.cy);
      // two posts the plank rests on: one holds it near level, one stops it once it has tipped
      const rEnd = P.cx + (P.half - 15);
      const ry = P.cy + (rEnd - P.cx) * Math.sin(P.a0) + P.th / 2;
      this.stopR = M.add(Bodies.rectangle(rEnd, ry + 14, 30, 28, { isStatic: true, label: 'post' }));
      const lEnd = P.cx - 50; // well inside the plank, so the ball can fall past it
      const ly = P.cy + (P.cx - lEnd) * Math.sin(-P.minA) + P.th / 2;
      this.stopL = M.add(Bodies.rectangle(lEnd, ly + 14, 30, 28, { isStatic: true, label: 'post' }));

      // ---- stage 2: the pendulum, a heavy circle on a rod ----
      const Q = L.pend;
      this.bob = M.add(Bodies.circle(Q.x, Q.y + Q.len, Q.r, { density: Q.density, restitution: 0.2, frictionAir: 0.001, label: 'bob' }));
      M.add(Constraint.create({ pointA: { x: Q.x, y: Q.y }, bodyB: this.bob, length: Q.len, stiffness: 1 }));

      // ---- stage 3: the dominoes ----
      const D = L.dominoes;
      this.dominoes = [];
      for (let i = 0; i < D.n; i++) {
        const x = D.x0 + (i * (D.x1 - D.x0)) / (D.n - 1);
        // each domino stands square on the (possibly tilted) ledge
        const slope = L.ledge.drop / (L.ledge.x2 - L.ledge.x1);
        const al = Math.atan(slope);
        const gy = L.ledge.y + (x - L.ledge.x1) * slope; // ledge centre line under this domino
        const up = 6 + D.h / 2;
        const b = Bodies.rectangle(x + up * Math.sin(al), gy - up * Math.cos(al), D.w, D.h, { angle: al, density: D.density, friction: D.friction, frictionStatic: D.fstat, slop: D.slop, restitution: D.restitution, label: 'domino' });
        b.idx = i;
        this.dominoes.push(M.add(b));
      }

      // ---- stage 4: the drawbridge, standing up and leaning on a post ----
      const B = L.bridge;
      const phi = -Math.PI / 2 - B.lean;
      this.bridge = Bodies.rectangle(B.hx + (B.len / 2) * Math.cos(phi), B.hy + (B.len / 2) * Math.sin(phi), B.len, B.th, {
        angle: phi,
        density: B.density,
        friction: 0.1,
        restitution: 0.05,
        label: 'bridge',
      });
      M.add(this.bridge);
      M.pin(this.bridge, B.hx, B.hy);
      const hh = 85; // the post meets the bridge this far above the hinge
      // the bridge leans away as it rises, so the post's top corner is where they meet; leave 1.5 px of air
      const faceX = B.hx - B.th / 2 - Math.tan(B.lean) * (hh + 15) - 1.5;
      this.post = M.add(Bodies.rectangle(faceX - 5, B.hy - hh, 10, 30, { isStatic: true, label: 'post' }));

      // ---- the wind chimes over the top ramp: each hangs from a pivot and swings aside when the ball rolls through ----
      // they are light and only the ball can touch them, so they ring without slowing it
      const C = L.chimes;
      const slopeT1 = (L.t1[3] - L.t1[1]) / (L.t1[2] - L.t1[0]);
      this.chimes = C.xs.map((x, i) => {
        const ballY = L.t1[1] + (x - L.t1[0]) * slopeT1 - 6 - SPEC.BALL_R; // height of the ball's centre as it rolls past
        const pivotY = ballY - 6 - C.hang;
        const b = Bodies.rectangle(x, pivotY + C.hang / 2, C.th, C.hang, { density: C.density, frictionAir: 0.012, restitution: 0.2, collisionFilter: M.ballOnly, label: 'chime' });
        b.idx = i;
        b.pivot = { x, y: pivotY };
        M.add(b);
        M.pin(b, x, pivotY);
        return b;
      });

      // ---- the moon, bottom left: it is held by a peg until the ball lands on the run above ----
      // category 0x0008 only meets the fixed walls (category 1), so the ball can never touch the moon or its bowl
      const moonFilter = { category: 0x0008, mask: 0x0001 };
      const MR = L.moonRamp;
      const mSlope = (MR[3] - MR[1]) / (MR[2] - MR[0]);
      const rampY = (x) => MR[1] + (x - MR[0]) * mSlope;
      this.moonRamp = M.wall(...MR, { label: 'mramp' });
      this.keyBars = L.keys.map((x, i) => {
        const k = Bodies.rectangle(x, rampY(x) - 7, 24, 6, { isStatic: true, isSensor: true, label: 'key' });
        k.idx = i;
        return M.add(k);
      });
      const Mo = L.moon;
      this.moon = M.add(Bodies.circle(Mo.x, rampY(Mo.x) - 6 - Mo.r, Mo.r, { density: Mo.density, restitution: 0.3, friction: 0, frictionAir: 0.0005, collisionFilter: moonFilter, label: 'moon' }));
      this.peg = M.add(Bodies.rectangle(Mo.x + Mo.r + 5, rampY(Mo.x) - 6 - 14, 8, 28, { isStatic: true, label: 'peg' }));
      this.released = false; // set when the ball's landing knocks the peg out
      this.pegFrame = -1;
      this.bowlRang = -1;
      const Mi = L.mini;
      this.miniWalls = [];
      for (let i = 0; i < Mi.segs; i++) {
        const a1 = PI - (PI * i) / Mi.segs;
        const a2 = PI - (PI * (i + 1)) / Mi.segs;
        this.miniWalls.push(M.wall(Mi.cx + Mi.r * cos(a1), Mi.cy + Mi.r * sin(a1), Mi.cx + Mi.r * cos(a2), Mi.cy + Mi.r * sin(a2), { label: 'minibowl', friction: 0.02 }));
      }

      // ---- stage 5 (the payoff): when the bridge lands it spins a big wheel, and the wheel winds a cord that lifts a yellow sun ----
      // the wheel is up in an empty corner and only the ball filter touches it, so it can never change the ball's path
      const W = L.wheel;
      const vanes = [0, 1, 2, 3].map((i) => Bodies.rectangle(W.x, W.y, W.r * 2, 8, { angle: (i * Math.PI) / 4, density: 0.0004 }));
      this.wheel = Body.create({ parts: vanes, frictionAir: W.air, collisionFilter: M.ballOnly, label: 'wheel' });
      M.add(this.wheel);
      M.pin(this.wheel, W.x, W.y);
      this.spun = false; // set when the bridge lands and the wheel is given its push
      this.turned = 0; // how far the wheel has turned, in radians
      this.lastAngle = 0;
      this.sunDone = false;

      // collisions that do not involve the ball (bob, dominoes, bridge) make their own sounds
      Events.on(M.engine, 'collisionStart', (e) => {
        for (const pair of e.pairs) {
          const a = pair.bodyA.parent || pair.bodyA;
          const b = pair.bodyB.parent || pair.bodyB;
          if (a === M.ball || b === M.ball) continue;
          this.thing(M, a, b, pair);
        }
      });
    },

    // a hit between two things that are not the ball
    thing(M, a, b, pair) {
      const va = Body.getVelocity(a);
      const vb = Body.getVelocity(b);
      const sp = Math.hypot(va.x - vb.x, va.y - vb.y);
      if (sp < 0.9) return;
      const key = Math.min(a.id, b.id) * 1000 + Math.max(a.id, b.id);
      const last = this.cool.get(key);
      if (last !== undefined && M.frame - last < 5) return;
      this.cool.set(key, M.frame);
      const has = (k) => a.label === k || b.label === k;
      // the little moon: it rings each key it rolls over, then the tiny bowl when it drops in
      if (has('moon')) {
        const other = a.label === 'moon' ? b : a;
        const msp = Math.hypot(Body.getVelocity(this.moon).x, Body.getVelocity(this.moon).y);
        const s2 = pair.collision.supports && pair.collision.supports[0];
        const mx = s2 ? s2.x : this.moon.position.x;
        const my = s2 ? s2.y : this.moon.position.y;
        if (other.label === 'key') {
          M.note([79, 83, 86][other.idx % 3], 0.3 + 0.2 * constrain(msp / 4, 0, 1), 'bell');
          this.burst(mx, my, 3, COL.yellow);
        } else if (other.label === 'minibowl' && this.bowlRang < 0) {
          this.bowlRang = M.frame;
          for (const n of [67, 72, 76]) M.note(n, 0.4, 'bell');
          this.ring(mx, my, COL.yellow, 100);
          this.burst(mx, my, 14, COL.red);
        } else if (other.label === 'minibowl' && msp > 1.5) {
          M.note(60, 0.2, 'thunk');
        }
        return;
      }
      const s = pair.collision.supports && pair.collision.supports[0];
      const x = s ? s.x : a.position.x;
      const y = s ? s.y : a.position.y;
      const power = constrain(sp / 8, 0.15, 1);
      if (has('domino')) {
        const d = a.label === 'domino' ? a : b;
        const scale = [0, 2, 4, 7, 9, 12, 14, 16];
        M.note(60 + scale[(d.idx || 0) % scale.length], 0.2 + 0.35 * power, 'bell');
        this.burst(x, y, 4, [COL.red, COL.blue, COL.yellow][(d.idx || 0) % 3]);
      } else if (has('bob')) {
        M.note(has('teeter') ? 38 : 55, 0.4 + 0.4 * power, has('teeter') ? 'thunk' : 'pluck');
        this.ring(x, y, COL.ink, 40 + 40 * power);
        this.burst(x, y, 8, COL.pink);
      } else if (has('teeter') && has('post')) {
        M.note(36, 0.5 + 0.3 * power, 'thunk');
        this.ring(x, y, COL.violet, 40 + 40 * power);
        this.burst(x, y, 10, COL.yellow);
      } else if (has('bridge')) {
        // the bridge coming down gives the wheel its spin (once)
        if (!this.spun && !has('post') && this.bridge.angle > -1.0) {
          this.spun = true;
          Body.setAngularVelocity(this.wheel, L.wheel.push);
        }
        M.note(has('post') ? 40 : 43, 0.4 + 0.4 * power, 'thunk');
        this.ring(x, y, COL.blue, 30 + 40 * power);
        this.burst(x, y, 8, COL.blue);
      }
    },

    hit(M, h) {
      const power = constrain(h.speed / 10, 0.15, 1);
      const l = h.label;
      // the ball landing on the run (low on the left) jolts the peg out from behind the moon
      if (l === 'ramp' && h.y > 550 && h.x < 400 && !this.released) {
        this.released = true;
        this.pegFrame = M.frame;
        Composite.remove(M.world, this.peg);
        M.note(36, 0.4, 'thunk');
      }
      if (l === 'teeter') {
        M.note(43, 0.5 + 0.4 * power, 'thunk');
        this.ring(h.x, h.y, COL.red, 50 + 50 * power);
        this.burst(h.x, h.y, 12, COL.red);
      } else if (l === 'chime') {
        // the chimes ring a rising scale as the ball runs through them
        const scale = [0, 2, 4, 7, 9, 12, 14];
        M.note(72 + scale[h.body.idx % scale.length], 0.25 + 0.3 * power, 'bell');
        this.ring(h.x, h.y, [COL.red, COL.blue, COL.yellow][h.body.idx % 3], 30 + 30 * power);
        this.burst(h.x, h.y, 3, COL.yellow);
      } else if (l === 'wall') {
        M.note(52 + floor(random(3)) * 2, 0.35 + 0.4 * power, 'pluck');
        this.ring(h.x, h.y, COL.blue, 40 + 40 * power);
        this.burst(h.x, h.y, 6, COL.blue);
      } else {
        M.note(64 + floor(random(5)) * 2, 0.2 + 0.4 * power, 'pluck');
        this.ring(h.x, h.y, COL.yellow, 20 + 30 * power);
      }
    },

    ring(x, y, col, r) {
      this.rings.push({ x, y, col, r, born: this._f || 0 });
    },

    burst(x, y, n, col) {
      for (let i = 0; i < n; i++) {
        const a = random(TWO_PI);
        const s = random(1.5, 6);
        this.sparks.push({ x, y, vx: cos(a) * s, vy: sin(a) * s - 1, col, life: 1, kind: floor(random(3)), rot: random(TWO_PI) });
      }
    },

    // ------------------------------------------------------------ drawing
    draw(M) {
      this._f = M.frame;
      const f = M.frame;
      background(...COL.bg);
      this.composition(f);

      // ring flashes
      noFill();
      for (const r of this.rings) {
        const t = (f - r.born) / 18;
        if (t > 1) continue;
        stroke(r.col[0], r.col[1], r.col[2], 220 * (1 - t));
        strokeWeight(3 * (1 - t) + 1);
        circle(r.x, r.y, r.r * (0.3 + 1.2 * (1 - pow(1 - t, 2))));
      }
      this.rings = this.rings.filter((r) => f - r.born <= 18);

      // the pit
      noStroke();
      const B = L.bridge;
      // the pit is a big half-circle bowl of nested half-discs; it pulses when the bridge comes down
      const bcx = (B.hx + L.lipR[0]) / 2;
      const bcy = B.hy + 12;
      const br = (L.lipR[0] - B.hx) / 2;
      const pulse = this.bridge.angle > -1.2 ? 4 * sin(f * 0.3) : 0;
      fill(...COL.ink);
      arc(bcx, bcy, br * 2 + 10, br * 2 + 10, 0, PI, CHORD);
      fill(...COL.yellow);
      arc(bcx, bcy, br * 2 - 8, br * 2 - 8, 0, PI, CHORD);
      fill(...COL.red);
      arc(bcx, bcy, br * 1.45 + pulse, br * 1.45 + pulse, 0, PI, CHORD);
      fill(...COL.violet);
      arc(bcx, bcy, br * 0.95 + pulse, br * 0.95 + pulse, 0, PI, CHORD);
      fill(...COL.blue);
      arc(bcx, bcy, br * 0.5, br * 0.5, 0, PI, CHORD);
      fill(...COL.ink);
      arc(bcx, bcy, br * 0.2, br * 0.2, 0, PI, CHORD);

      // fixed lines: bold black bars, like Kandinsky's straight lines
      stroke(...COL.ink);
      strokeWeight(12);
      strokeCap(SQUARE);
      for (const w of this.walls) line(w.seg.x1, w.seg.y1, w.seg.x2, w.seg.y2);
      noStroke();
      fill(...COL.ink);
      for (const p of [this.stopR, this.stopL, this.post]) this.poly(p);
      // coloured tips on the ramps
      fill(...COL.red);
      triangle(L.t1[2] - 6, L.t1[3] - 6, L.t1[2] + 22, L.t1[3] - 3, L.t1[2] + 6, L.t1[3] + 22);
      fill(...COL.blue);
      triangle(L.t2[2] + 6, L.t2[3] - 6, L.t2[2] - 22, L.t2[3] - 3, L.t2[2] - 6, L.t2[3] + 22);
      fill(...COL.yellow);
      triangle(L.ledge.x2 - 4, L.ledge.y + 8, L.ledge.x2 + 20, L.ledge.y + 8, L.ledge.x2 + 4, L.ledge.y - 18);

      // the lever: a black bar with a yellow disc at the pin
      noStroke();
      fill(...COL.ink);
      this.poly(this.plank);
      fill(...COL.yellow);
      circle(L.plank.cx, L.plank.cy, 26);
      fill(...COL.ink);
      circle(L.plank.cx, L.plank.cy, 9);

      // the pendulum: a thin rod and the big circle, with its rings
      const Q = L.pend;
      const bp = this.bob.position;
      stroke(...COL.ink);
      strokeWeight(3);
      line(Q.x, Q.y, bp.x, bp.y);
      noStroke();
      fill(...COL.ink);
      circle(Q.x, Q.y, 12);
      circle(bp.x, bp.y, Q.r * 2);
      fill(...COL.blue);
      circle(bp.x, bp.y, Q.r * 1.45);
      fill(...COL.pink);
      circle(bp.x, bp.y, Q.r * 0.85);
      fill(...COL.ink);
      circle(bp.x, bp.y, Q.r * 0.35);

      // the dominoes: red, blue and yellow bars
      const dcols = [COL.red, COL.blue, COL.yellow];
      for (const d of this.dominoes) {
        fill(...dcols[d.idx % 3]);
        stroke(...COL.ink);
        strokeWeight(2);
        this.poly(d);
      }

      // the drawbridge
      fill(...COL.blue);
      stroke(...COL.ink);
      strokeWeight(3);
      this.poly(this.bridge);
      noStroke();
      fill(...COL.yellow);
      circle(B.hx, B.hy, 20);
      fill(...COL.ink);
      circle(B.hx, B.hy, 7);

      // bottom left: the moon's ramp, its three keys, the peg, the moon and the tiny bowl
      stroke(...COL.ink);
      strokeWeight(12);
      strokeCap(SQUARE);
      line(this.moonRamp.seg.x1, this.moonRamp.seg.y1, this.moonRamp.seg.x2, this.moonRamp.seg.y2);
      strokeCap(ROUND);
      for (const w of this.miniWalls) line(w.seg.x1, w.seg.y1, w.seg.x2, w.seg.y2);
      noStroke();
      const Mi = L.mini;
      fill(...COL.yellow);
      arc(Mi.cx, Mi.cy, Mi.r * 2 - 10, Mi.r * 2 - 10, 0, PI, CHORD);
      fill(...COL.red);
      arc(Mi.cx, Mi.cy, Mi.r * 1.2 + (this.bowlRang >= 0 ? 4 * sin(f * 0.4) * constrain(1 - (f - this.bowlRang) / 60, 0, 1) : 0), Mi.r * 1.2, 0, PI, CHORD);
      fill(...COL.blue);
      arc(Mi.cx, Mi.cy, Mi.r * 0.6, Mi.r * 0.6, 0, PI, CHORD);
      for (const k of this.keyBars) {
        fill(...[COL.red, COL.blue, COL.violet][k.idx % 3]);
        stroke(...COL.ink);
        strokeWeight(2);
        this.poly(k);
      }
      noStroke();
      if (!this.released) {
        fill(...COL.ink);
        this.poly(this.peg);
      } else {
        const pd = min(40, 0.5 * pow(f - this.pegFrame, 2));
        if (pd < 40) {
          fill(COL.ink[0], COL.ink[1], COL.ink[2], 255 * (1 - pd / 40));
          rect(this.peg.bounds.min.x, this.peg.bounds.min.y - pd, 8, 28);
        }
      }
      fill(...COL.ink);
      circle(this.moon.position.x, this.moon.position.y, L.moon.r * 2 + 4);
      fill(...COL.yellow);
      circle(this.moon.position.x, this.moon.position.y, L.moon.r * 2 - 2);
      fill(...COL.red);
      circle(this.moon.position.x, this.moon.position.y, L.moon.r * 0.8);

      // the chimes: a thin rod with a coloured bead at the tip, hung from a small pivot
      const ccols = [COL.red, COL.blue, COL.yellow];
      for (const c of this.chimes) {
        const a = c.angle;
        const tipX = c.pivot.x - sin(a) * L.chimes.hang;
        const tipY = c.pivot.y + cos(a) * L.chimes.hang;
        stroke(...COL.ink);
        strokeWeight(3);
        line(c.pivot.x, c.pivot.y, tipX, tipY);
        noStroke();
        fill(...ccols[c.idx % 3]);
        stroke(...COL.ink);
        strokeWeight(2);
        circle(tipX, tipY, 16);
        noStroke();
        fill(...COL.ink);
        circle(c.pivot.x, c.pivot.y, 8);
      }

      // the payoff wheel and the sun it lifts. The sun's height follows how far the wheel has turned.
      const Wh = L.wheel;
      this.turned += abs(this.wheel.angle - this.lastAngle);
      this.lastAngle = this.wheel.angle;
      const lift = constrain(this.turned / (TWO_PI * Wh.turns), 0, 1);
      const Su = L.sun;
      const sy = Su.y0 + (Su.y1 - Su.y0) * lift;
      if (lift >= 1 && !this.sunDone) {
        this.sunDone = true;
        for (const [i, n] of [60, 64, 67, 72].entries()) M.note(n + 12, 0.45, 'bell');
        this.ring(Su.x, Su.y1, COL.yellow, 160);
        this.burst(Su.x, Su.y1, 24, COL.yellow);
        this.burst(Su.x, Su.y1, 12, COL.red);
      }
      stroke(...COL.ink);
      strokeWeight(2);
      line(Wh.x + 30, Wh.y - 30, Su.x, sy); // the cord from the wheel's rim to the sun
      noStroke();
      fill(...COL.ink);
      this.poly(this.wheel);
      fill(...COL.red);
      circle(Wh.x, Wh.y, 34);
      fill(...COL.yellow);
      circle(Wh.x, Wh.y, 18);
      fill(...COL.ink);
      circle(Wh.x, Wh.y, 6);
      for (let i = 0; i < 8; i++) {
        const a = this.wheel.angle + (i * PI) / 4;
        fill(...[COL.blue, COL.pink][i % 2]);
        circle(Wh.x + cos(a) * Wh.r, Wh.y + sin(a) * Wh.r, 12);
      }
      fill(...COL.yellow);
      circle(Su.x, sy, 46);
      fill(...COL.red);
      circle(Su.x, sy, 28);
      fill(...COL.ink);
      circle(Su.x, sy, 10);

      // sparks: little triangles, discs and bars
      for (const s of this.sparks) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.25;
        s.vx *= 0.95;
        s.life -= 0.045;
        push();
        translate(s.x, s.y);
        rotate(s.rot + s.life * 3);
        noStroke();
        fill(s.col[0], s.col[1], s.col[2], 255 * constrain(s.life * 1.5, 0, 1));
        const k = 3 + 5 * s.life;
        if (s.kind === 0) triangle(-k, k, k, k, 0, -k);
        else if (s.kind === 1) circle(0, 0, k * 1.6);
        else rect(-k * 1.6, -1.5, k * 3.2, 3);
        pop();
      }
      this.sparks = this.sparks.filter((s) => s.life > 0);
    },

    // draw a Matter body, part by part
    poly(b) {
      const parts = b.parts.length > 1 ? b.parts.slice(1) : [b];
      for (const p of parts) {
        beginShape();
        for (const v of p.vertices) vertex(v.x, v.y);
        endShape(CLOSE);
      }
    },

    // the backdrop: shapes borrowed from Composition VIII, drawn thin and pale
    // so the bold black machine reads on top of them
    composition(f) {
      noStroke();
      // the big circle, top left, with its rings
      fill(...COL.sky, 150);
      circle(250, 120, 250);
      fill(...COL.bg, 255);
      circle(250, 120, 190);
      fill(...COL.blue, 190);
      circle(250, 120, 130);
      fill(...COL.pink, 230);
      circle(250, 120, 70);
      fill(...COL.ink);
      circle(250, 120, 26 + 3 * sin(f * 0.05));
      // yellow triangle and a black one, top right
      fill(...COL.yellow, 200);
      triangle(900, 40, 1090, 130, 840, 120);
      fill(...COL.ink);
      triangle(960, 40, 1010, 110, 910, 100);
      // red half disc and violet arcs
      fill(...COL.red, 190);
      arc(560, 120, 120, 120, PI, TWO_PI);
      noFill();
      stroke(...COL.violet, 150);
      strokeWeight(3);
      arc(1010, 70, 300, 300, 0.2, 1.7);
      arc(1010, 70, 240, 240, 0.2, 1.7);
      arc(1010, 70, 180, 180, 0.2, 1.7);
      // thin diagonals
      stroke(...COL.ink, 160);
      strokeWeight(2);
      line(0, 470, 680, 60);
      line(520, 0, 1280, 640);
      line(60, 700, 330, 440);
      stroke(...COL.ink, 90);
      strokeWeight(1);
      for (let i = 0; i < 7; i++) line(1000 + i * 30, 250, 1000 + i * 30 + 40, 450);
      // a checkerboard, lower right
      noStroke();
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 4; j++) {
          if ((i + j) % 2 === 0) {
            fill(...COL.ink, 200);
            rect(1020 + i * 26, 470 + j * 26, 26, 26);
          } else if (j < 3) {
            fill(...COL.yellow, 160);
            rect(1020 + i * 26, 470 + j * 26, 26, 26);
          }
        }
      }
      // a green triangle and a blue disc in the middle
      fill(...COL.green, 170);
      triangle(520, 330, 700, 300, 600, 240);
      fill(...COL.blue, 150);
      circle(560, 600, 70 + 4 * sin(f * 0.04));
      fill(...COL.red, 170);
      triangle(120, 420, 190, 440, 140, 490);

      // ---- bottom left: kept light and feathered so the moon's corner reads ----
      stroke(...COL.ink, 70);
      strokeWeight(1);
      for (let i = 0; i < 3; i++) line(0, 720, 120 + i * 90, 615 - i * 6);
      noFill();
      stroke(...COL.violet, 70);
      strokeWeight(2);
      for (let k = 0; k < 2; k++) arc(40, 740, 200 + k * 46, 200 + k * 46, PI * 1.5, TWO_PI);
      noStroke();
      fill(...COL.sky, 90);
      triangle(200, 718, 330, 718, 260, 640);
      fill(...COL.pink, 110);
      arc(520, 720, 90, 90, PI, TWO_PI, CHORD);
      fill(...COL.yellow, 120);
      circle(150, 700, 22);

      // ---- middle: kept light too, in the open space between the second ramp and the dominoes ----
      stroke(...COL.ink, 70);
      strokeWeight(1);
      for (let i = 0; i < 3; i++) line(470 + i * 110, 450, 540 + i * 110, 372 - i * 8);
      noFill();
      stroke(...COL.violet, 70);
      strokeWeight(2);
      for (let k = 0; k < 2; k++) arc(660, 470, 150 + k * 46, 150 + k * 46, PI * 1.15, PI * 1.85);
      noStroke();
      fill(...COL.yellow, 110);
      triangle(770, 440, 860, 440, 815, 385);
      fill(...COL.pink, 100);
      circle(900, 405, 34);
      fill(...COL.blue, 90);
      circle(520, 420, 16);    },
  });
}




