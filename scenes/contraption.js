/* CONTRAPTION — "The Self-Operating Ball Dispatcher"
 * A pen-and-ink newspaper cartoon with lettered parts. The ball sets off an alarm clock (A), rides
 * a wheel (B) onto a plank and strikes a spoon (C) that upsets a mug (D). Its marbles fill a bucket (E),
 * whose cord runs over pulleys (F) to close scissors (G), which free a boot (H) to kick the ball
 * out of its egg cup (I). Fictional student: Walter Kowalczyk, who signs the drawing.
 *
 * The ball is real physics on the table, the plank and the bench. The wheel carries it and the
 * egg cup holds it by placing it each frame (M.teleport), and the boot's kick is one set velocity.
 */
{
  const G = 1000 / 3600; // gravity, in pixels per (1/60 s) squared

  // Tune the layout here.
  const L = {
    table: [60, 262, 300, 268],
    clock: { x: 150, y: 222, r: 32, rings: 50 },
    wheel: { x: 455, y: 420, r: 95, omega: 0.07, release: -0.5 + Math.PI * 2 }, // release is past one full turn, so the ball rides right round,
    plank: [580, 500, 905, 566],
    bench: [880, 572, 1078, 572],
    spoon: { x: 640, y: 488 },
    shelf: { x: 600, y: 440, w: 96 },
    mug: { x: 660, y: 440 },
    marbles: { count: 10, every: 5, flight: 13, first: 10 },
    bucket: { x: 720, y: 596, drop: 54 },
    beam: { y: 84, from: 600, to: 1205, pulleyY: 112 },
    boot: { px: 985, py: 250, arm: 255, tail: 90, back: 0.7, swing: 9 },
    cord: { ax: 1165, ay: 292 },
    scissors: { x: 1118, y: 224 },
    cup: { x: 1058, y: 542 },
    kick: { x: 1192, y: 622, T: 24 },
    name: 'W. Kowalczyk',
  };

  const C = { paper: '#f5f0e1', ink: '#151515', grey: '#8d8a80' };
  const FONT = 'American Typewriter';

  const makeRng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  // pen strokes at a slant, kept inside a box: the cartoonist's shading
  function hatch(g, x, y, w, h, gap) {
    const ctx = g.drawingContext;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    g.stroke(C.ink);
    g.strokeWeight(1.2);
    for (let k = -h; k < w; k += gap) g.line(x + k, y + h, x + k + h, y);
    ctx.restore();
  }

  registerScene({
    name: 'contraption',
    seed: 58,
    voice: 'pluck',
    pipe: { line: C.ink, weight: 3 },
    ball: { outline: C.ink, shine: false },

    // ------------------------------------------------------------------ physics
    build(M) {
      this.phase = 'fall'; // fall, wheel, free, cup, kicked
      this.angle = 0; // where the ball is on the wheel
      this.wheelA = 0;
      this.spin = 0;
      this.ring = -1; // frame the clock went off
      this.tip = -1; // frame the mug went over
      this.cupAt = -1;
      this.snip = -1;
      this.kicked = -1;
      this.landed = 0; // marbles in the bucket
      this.bucketY = L.bucket.y;

      M.wall(...L.table, { label: 'table' });
      M.wall(...L.plank, { label: 'plank' });
      M.wall(L.plank[0], L.plank[1] - 20, L.plank[0], L.plank[1], { label: 'lip' });
      M.wall(...L.bench, { label: 'bench' });
      M.wall(330, 692, 1196, 704, { label: 'floor' }); // nothing should reach it; it is a safety net
      const spoon = Bodies.circle(L.spoon.x, L.spoon.y, 10, { isStatic: true, isSensor: true, label: 'spoon' });
      M.add(spoon);

      this.backdrop = this.paintBackdrop();
    },

    hit(M, h) {
      if (h.label === 'table' && this.ring < 0) {
        this.ring = M.frame;
        M.note(48, 0.4, 'thunk');
      } else if (h.label === 'spoon' && this.tip < 0) {
        this.tip = M.frame;
        M.note(84, 0.5, 'pluck');
        M.note(52, 0.4, 'thunk');
      } else if (h.label === 'plank' && h.speed > 2) {
        M.note(55, 0.4, 'thunk');
      }
    },

    // everything that moves the ball by hand lives here, called once a frame from draw()
    drive(M) {
      const f = M.frame, W = L.wheel, B = L.boot;
      if (M.state !== 'run') return;

      if (this.phase === 'fall' && dist(M.x, M.y, W.x, W.y) < W.r + SPEC.BALL_R + 8) {
        this.phase = 'wheel';
        this.angle = atan2(M.y - W.y, M.x - W.x);
        M.note(60, 0.4, 'thunk');
      }
      if (this.phase === 'wheel') {
        const before = floor(this.angle / (PI / 8));
        this.angle += W.omega;
        if (floor(this.angle / (PI / 8)) !== before) M.note(72, 0.2, 'thunk'); // the ratchet clicks
        this.wheelA = this.angle;
        const R = W.r + SPEC.BALL_R;
        const v = (R * W.omega) / 2; // pixels per 1/60 s
        M.teleport(W.x + cos(this.angle) * R, W.y + sin(this.angle) * R, -sin(this.angle) * v, cos(this.angle) * v);
        if (this.angle >= W.release) {
          this.phase = 'free';
          this.spin = W.omega;
        }
      } else {
        this.wheelA += this.spin;
        this.spin *= 0.96;
      }

      if (this.phase === 'free' && M.x > L.cup.x - 8 && M.y > L.cup.y - 40) {
        this.phase = 'cup';
        this.cupAt = f;
        M.note(67, 0.45, 'bell');
      }

      // marbles pour out of the mug and land in the bucket one by one
      const m = L.marbles;
      if (this.tip >= 0) {
        let landed = 0;
        for (let i = 0; i < m.count; i++) {
          const lands = this.tip + m.first + i * m.every + m.flight;
          if (f >= lands) landed++;
          if (f === lands) M.note(72 + i * 2, 0.3, 'pluck');
        }
        this.landed = landed;
      }
      const target = L.bucket.y + (L.bucket.drop * this.landed) / m.count;
      this.bucketY += (target - this.bucketY) * 0.35;

      // a full bucket closes the scissors, but only once the ball is waiting in its cup
      if (this.snip < 0 && this.landed === m.count && this.phase === 'cup' && f >= this.tip + m.first + (m.count - 1) * m.every + m.flight + 8) {
        this.snip = f;
        M.note(88, 0.5, 'pluck');
        M.note(76, 0.35, 'thunk');
      }

      if (this.phase === 'cup') {
        if (this.snip >= 0 && f >= this.snip + B.swing) {
          const k = L.kick;
          M.teleport(L.cup.x, L.cup.y, (k.x - L.cup.x) / k.T, (k.y - L.cup.y) / k.T - 0.5 * G * k.T);
          this.phase = 'kicked';
          this.kicked = f;
          M.note(43, 0.7, 'thunk');
          M.note(36, 0.5, 'whoosh');
          M.note(79, 0.4, 'bell');
        } else {
          const k = f - this.cupAt;
          M.teleport(L.cup.x + 7 * exp(-k / 5) * cos(k * 0.9), L.cup.y, 0, -0.15); // it rocks, then settles
        }
      }

      // the alarm clock
      if (this.ring >= 0 && f - this.ring < L.clock.rings && (f - this.ring) % 2 === 0) {
        M.note((f - this.ring) % 4 === 0 ? 96 : 93, 0.16, 'bell');
      }
    },

    /* The boot's angle from straight down: held back, then swinging through and settling. */
    bootAngle(f) {
      const B = L.boot;
      if (this.snip < 0) return B.back + sin(f * 0.5) * 0.008;
      const u = (f - this.snip) / B.swing;
      if (u <= 1) return B.back * cos((u * PI) / 2);
      const k = f - this.snip - B.swing;
      return -0.36 * sin(k * 0.14) * exp(-k * 0.03); // the ball has taken most of its swing
    },

    // ------------------------------------------------------------------ drawing
    draw(M) {
      this.drive(M);
      const f = M.frame;
      image(this.backdrop, 0, 0);
      strokeJoin(ROUND);
      strokeCap(ROUND);

      this.drawStrings(M, f);
      this.drawClock(f);
      this.drawWheel(f);
      this.drawMug(f);
      this.drawBucket(f);
      this.drawScissors(f);
      this.drawBoot(f);
      this.drawCup(f);
      this.drawMarbles(f);
      this.drawLabels(f);
      this.drawCaption(f);
    },

    paintBackdrop() {
      const g = createGraphics(SPEC.W, SPEC.H);
      const r = makeRng(1931);
      g.background(C.paper);
      g.noStroke();
      for (let i = 0; i < 2600; i++) { // newsprint grain
        g.fill(60, 50, 30, 8 + r() * 16);
        g.circle(r() * SPEC.W, r() * SPEC.H, 0.6 + r() * 1.6);
      }
      g.strokeJoin(ROUND);
      g.strokeCap(ROUND);
      g.stroke(C.ink);
      g.noFill();
      // the panel border
      g.strokeWeight(4);
      g.rect(14, 14, SPEC.W - 28, SPEC.H - 28);
      g.strokeWeight(1.2);
      g.rect(22, 22, SPEC.W - 44, SPEC.H - 44);
      // the floor, with a few scratches of shadow
      g.strokeWeight(3);
      g.line(40, 662, 1180, 662);
      g.strokeWeight(1.2);
      for (let i = 0; i < 46; i++) {
        const x = 50 + r() * 1100;
        g.line(x, 668 + r() * 6, x + 14 + r() * 26, 668 + r() * 6);
      }

      const slab = (x1, y1, x2, y2, th) => { // a board seen edge on, shaded underneath
        g.strokeWeight(3);
        g.fill(C.paper);
        g.quad(x1, y1 - 6, x2, y2 - 6, x2, y2 - 6 + th, x1, y1 - 6 + th);
        g.strokeWeight(1.2);
        for (let k = 0.08; k < 1; k += 0.07) {
          const x = lerp(x1, x2, k), y = lerp(y1, y2, k) - 6;
          g.line(x, y + th * 0.55, x - 6, y + th - 1);
        }
      };
      const leg = (x, top, w) => {
        g.strokeWeight(3);
        g.fill(C.paper);
        g.rect(x - w / 2, top, w, 662 - top);
        hatch(g, x, top, w / 2, 662 - top, 6);
        g.noFill();
        g.strokeWeight(3);
        g.stroke(C.ink);
        g.rect(x - w / 2, top, w, 662 - top);
      };

      // the gallows frame everything hangs from
      const b = L.beam;
      leg(b.from, b.y, 16);
      g.strokeWeight(3);
      g.fill(C.paper);
      g.rect(b.from - 14, b.y - 12, b.to - b.from + 14, 18);
      hatch(g, b.from - 14, b.y - 3, b.to - b.from + 14, 9, 7);
      g.noFill();
      g.strokeWeight(3);
      g.rect(b.from - 14, b.y - 12, b.to - b.from + 14, 18);
      g.line(b.from + 8, b.y + 60, b.from + 60, b.y + 6); // a brace
      // rods hanging from the beam: the boot's pivot and the scissors' stand
      g.strokeWeight(5);
      g.line(L.boot.px, b.y + 6, L.boot.px, L.boot.py);
      g.line(L.cord.ax, b.y + 6, L.cord.ax, L.cord.ay);
      g.strokeWeight(3);
      g.line(L.cord.ax, 212, L.scissors.x + 36, 212);

      // table A stands on one turned leg
      const t = L.table;
      leg(180, t[1] + 14, 14);
      g.strokeWeight(3);
      g.line(120, 662, 180, 632);
      g.line(240, 662, 180, 632);
      slab(t[0] - 4, t[1], t[2] + 4, t[3], 16);

      // the stool under the plank's high end, and the bench under the low end
      const p = L.plank;
      leg(p[0] + 14, p[1] + 16, 12);
      leg(p[0] + 64, p[1] + 26, 12);
      g.strokeWeight(3);
      g.line(p[0] + 14, 600, p[0] + 64, 600);
      const n = L.bench;
      leg(n[0] + 26, n[1] + 14, 16);
      leg(n[2] - 26, n[1] + 14, 16);
      g.strokeWeight(3);
      g.line(n[0] + 26, 630, n[2] - 26, 630);
      slab(n[0] - 6, n[1], n[2] + 6, n[3], 18);
      slab(p[0] - 4, p[1], p[2], p[3], 12);
      g.strokeWeight(3);
      g.fill(C.paper);
      g.rect(p[0] - 8, p[1] - 26, 8, 26); // the stop at the plank's high end

      // the shelf the mug sits on
      const s = L.shelf;
      g.strokeWeight(3);
      g.fill(C.paper);
      g.rect(s.x, s.y, s.w, 8);
      g.line(s.x + 8, s.y + 40, s.x + 44, s.y + 8);

      // the wheel's stand
      const w = L.wheel;
      g.strokeWeight(5);
      g.line(w.x, w.y, w.x - 46, 662);
      g.line(w.x, w.y, w.x + 46, 662);
      g.strokeWeight(3);
      g.line(w.x - 28, 570, w.x + 28, 570);
      return g;
    },

    drawClock(f) {
      const c = L.clock;
      const ringing = this.ring >= 0 && f - this.ring < c.rings;
      const amt = ringing ? 1 : this.ring >= 0 ? max(0, 1 - (f - this.ring - c.rings) / 20) * 0.5 : 0;
      const sx = amt * 4 * sin(f * 3.1), sy = amt * 3 * cos(f * 2.3) - (ringing ? abs(sin(f * 1.2)) * 6 : 0);
      push();
      translate(c.x + sx, c.y + sy);
      rotate(amt * 0.12 * sin(f * 2.7));
      stroke(C.ink);
      strokeWeight(3);
      line(-18, c.r - 6, -26, c.r + 12); // feet
      line(18, c.r - 6, 26, c.r + 12);
      fill(C.paper);
      for (const s of [-1, 1]) { // the two bells
        push();
        translate(s * 22, -c.r - 4);
        rotate(s * 0.5);
        arc(0, 0, 30, 26, PI, TWO_PI, CHORD);
        pop();
      }
      line(0, -c.r - 4, amt ? 9 * sin(f * 3) : 0, -c.r - 20); // the hammer
      fill(C.ink);
      circle(amt ? 9 * sin(f * 3) : 0, -c.r - 20, 8);
      fill(C.paper);
      circle(0, 0, c.r * 2);
      strokeWeight(1.5);
      circle(0, 0, c.r * 2 - 10);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TWO_PI;
        line(cos(a) * (c.r - 9), sin(a) * (c.r - 9), cos(a) * (c.r - 13), sin(a) * (c.r - 13));
      }
      strokeWeight(3);
      line(0, 0, 0, -c.r + 14); // it goes off on the hour
      line(0, 0, 12, 6);
      pop();
      // racket lines
      if (amt > 0.1 && f % 2 === 0) {
        stroke(C.ink);
        strokeWeight(2);
        for (let k = 0; k < 11; k++) {
          const a = -PI + (k / 10) * PI + sin(f + k) * 0.08;
          const d = c.r + 30 + ((f + k * 3) % 5) * 3;
          line(c.x + cos(a) * d, c.y - 6 + sin(a) * d, c.x + cos(a) * (d + 14 + (k % 3) * 6), c.y - 6 + sin(a) * (d + 14 + (k % 3) * 6));
        }
      }
    },

    drawWheel(f) {
      const w = L.wheel;
      push();
      translate(w.x, w.y);
      rotate(this.wheelA);
      stroke(C.ink);
      noFill();
      strokeWeight(5);
      circle(0, 0, w.r * 2 - 18);
      strokeWeight(1.5);
      circle(0, 0, w.r * 2 - 34);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TWO_PI;
        strokeWeight(4);
        line(0, 0, cos(a) * (w.r - 9), sin(a) * (w.r - 9));
        // a little cup on the rim for the ball to ride in
        push();
        rotate(a);
        translate(w.r - 9, 0);
        strokeWeight(3);
        fill(C.paper);
        arc(14, 0, 30, 34, HALF_PI, PI + HALF_PI, OPEN);
        pop();
      }
      fill(C.paper);
      strokeWeight(3);
      circle(0, 0, 30);
      fill(C.ink);
      circle(0, 0, 9);
      pop();
      // speed lines while it turns
      const sp = this.phase === 'wheel' ? 1 : this.spin / w.omega;
      if (sp > 0.2) {
        noFill();
        stroke(C.ink);
        strokeWeight(2);
        for (let k = 0; k < 3; k++) {
          const a = this.wheelA - 0.5 - k * 0.5;
          arc(w.x, w.y, (w.r + 34 + k * 10) * 2, (w.r + 34 + k * 10) * 2, a - 0.3 * sp, a);
        }
      }
    },

    drawMug(f) {
      const m = L.mug, s = L.spoon;
      const k = this.tip < 0 ? 0 : f - this.tip;
      const over = this.tip < 0 ? 0 : min(1, k / 7);
      const a = over * 1.75 + (over === 1 ? 0.08 * sin(k * 0.6) * exp(-k / 12) : 0);
      // the spoon hanging in the ball's way, on a thread from the mug
      const swing = this.tip < 0 ? sin(f * 0.1) * 0.05 : 1.1 * exp(-k / 14) * cos(k * 0.35);
      const top = { x: m.x - 20, y: m.y - 2 };
      const len = dist(top.x, top.y, s.x, s.y - 12);
      const base = atan2(s.y - 12 - top.y, s.x - top.x);
      const ex = top.x + cos(base - swing) * len, ey = top.y + sin(base - swing) * len;
      stroke(C.ink);
      strokeWeight(1.5);
      line(top.x, top.y, ex, ey);
      push();
      translate(ex, ey);
      rotate(base - swing - HALF_PI);
      strokeWeight(3);
      line(0, 0, 0, 12);
      fill(C.paper);
      ellipse(0, 22, 15, 22);
      pop();
      // the mug, tipping over its front corner
      push();
      translate(m.x + 22, m.y);
      rotate(a);
      stroke(C.ink);
      strokeWeight(3);
      noFill();
      arc(-46, -24, 26, 28, HALF_PI, PI + HALF_PI); // handle
      fill(C.paper);
      rect(-44, -48, 44, 48, 3);
      strokeWeight(1.2);
      for (let q = 0; q < 5; q++) line(-12 + q * 2, -42 + q * 8, -4, -42 + q * 8);
      strokeWeight(3);
      ellipse(-22, -48, 44, 10);
      pop();
    },

    drawMarbles(f) {
      if (this.tip < 0) return;
      const m = L.marbles, mouth = { x: L.mug.x + 62, y: L.mug.y - 18 };
      stroke(C.ink);
      strokeWeight(2);
      for (let i = 0; i < m.count; i++) {
        const start = this.tip + m.first + i * m.every;
        const u = (f - start) / m.flight;
        if (u < 0 || u >= 1) continue;
        const tx = L.bucket.x + ((i % 3) - 1) * 9, ty = this.bucketY - 4;
        const x = lerp(mouth.x, tx, u), y = lerp(mouth.y, ty, u * u) - sin(u * PI) * 16;
        fill(i % 2 ? C.paper : C.ink);
        circle(x, y, 13);
        if (i % 2) {
          noFill();
          arc(x, y, 7, 7, PI, PI + HALF_PI);
        }
      }
    },

    drawBucket(f) {
      const b = L.bucket, y = this.bucketY;
      const jolt = this.tip >= 0 && this.landed < L.marbles.count ? sin(f * 2.2) * 1.2 : 0;
      push();
      translate(b.x + jolt, y);
      stroke(C.ink);
      strokeWeight(3);
      noFill();
      arc(0, 2, 62, 62, PI, TWO_PI); // handle
      fill(C.paper);
      quad(-32, 0, 32, 0, 24, 54, -24, 54);
      const ctx = drawingContext;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(32, 0);
      ctx.lineTo(24, 54);
      ctx.lineTo(4, 54);
      ctx.clip();
      strokeWeight(1.2);
      for (let k = -60; k < 60; k += 6) line(k, 54, k + 54, 0);
      ctx.restore();
      strokeWeight(3);
      noFill();
      quad(-32, 0, 32, 0, 24, 54, -24, 54);
      line(-29, 14, 29, 14);
      // the marbles heaping up
      strokeWeight(2);
      for (let i = 0; i < this.landed; i++) {
        fill(i % 2 ? C.paper : C.ink);
        circle(-20 + (i % 5) * 10, -3 - floor(i / 5) * 9, 12);
      }
      pop();
      // it sinks with little strain lines
      if (this.landed > 0 && this.snip < 0 && f % 3 === 0) {
        stroke(C.ink);
        strokeWeight(2);
        line(b.x - 44, y + 20, b.x - 44, y + 34);
        line(b.x + 44, y + 24, b.x + 44, y + 38);
      }
    },

    /* How far the scissors have closed, 0 to 1: the sinking bucket takes up the slack, then pulls. */
    closed(f) {
      const pull = constrain((this.bucketY - L.bucket.y) / L.bucket.drop, 0, 1);
      if (this.snip >= 0) return 1;
      return constrain((pull - 0.4) / 0.6, 0, 1) * 0.8;
    },

    drawStrings(M, f) {
      const b = L.bucket, bm = L.beam, s = L.scissors, B = L.boot;
      const pull = constrain((this.bucketY - b.y) / b.drop, 0, 1);
      const handle = this.handleEnd(f);
      stroke(C.ink);
      strokeWeight(1.6);
      noFill();
      const x2 = handle.x;
      line(b.x, this.bucketY - 29, b.x, bm.pulleyY); // up from the bucket
      const sag = 26 * (1 - min(1, pull / 0.4)); // slack between the pulleys
      beginShape();
      for (let k = 0; k <= 12; k++) {
        const u = k / 12;
        vertex(lerp(b.x + 13, x2 - 13, u), bm.pulleyY - 13 + sag * 4 * u * (1 - u));
      }
      endShape();
      line(x2, bm.pulleyY, handle.x, handle.y); // down to the scissors
      for (const x of [b.x, x2]) { // the pulleys F
        strokeWeight(3);
        line(x, bm.y + 6, x, bm.pulleyY);
        fill(C.paper);
        circle(x, bm.pulleyY, 28);
        fill(C.ink);
        circle(x, bm.pulleyY, 6);
        noFill();
        strokeWeight(1.6);
      }
      // the cord that holds the boot back, whole or cut
      const a = this.bootAngle(f);
      const tail = { x: B.px + sin(a) * B.tail, y: B.py - cos(a) * B.tail };
      strokeWeight(2.5);
      if (this.snip < 0) {
        line(tail.x, tail.y, L.cord.ax, L.cord.ay);
      } else {
        const k = f - this.snip;
        const droop = min(1, k / 6);
        const cut = { x: lerp(tail.x, L.cord.ax, 0.36), y: lerp(tail.y, L.cord.ay, 0.36) };
        // each half falls limp from its own end
        const l1 = dist(tail.x, tail.y, cut.x, cut.y), l2 = dist(L.cord.ax, L.cord.ay, cut.x, cut.y);
        const sw = 0.25 * sin(k * 0.4) * exp(-k / 20);
        line(tail.x, tail.y, lerp(cut.x, tail.x + sin(sw) * l1, droop), lerp(cut.y, tail.y + cos(sw) * l1, droop));
        line(L.cord.ax, L.cord.ay, lerp(cut.x, L.cord.ax - sin(sw) * 12, droop), lerp(cut.y, L.cord.ay + l2, droop));
      }
    },

    // where the string meets the scissors' lower handle
    handleEnd(f) {
      const s = L.scissors, open = 0.42 * (1 - this.closed(f));
      return { x: s.x + cos(open) * 46, y: s.y + sin(open) * 46 };
    },

    drawScissors(f) {
      const s = L.scissors, open = 0.42 * (1 - this.closed(f));
      stroke(C.ink);
      for (const side of [-1, 1]) {
        // each half: a handle on the right and a blade on the left, crossing at the pivot
        push();
        translate(s.x, s.y);
        rotate(side * open);
        strokeWeight(3);
        fill(C.paper);
        triangle(0, -4 * side, 0, 3 * side, -58, -1 * side);
        noFill();
        strokeWeight(4);
        line(0, 0, 30, 0);
        ellipse(42, 0, 26, 17);
        pop();
      }
      fill(C.ink);
      circle(s.x, s.y, 7);
      if (this.snip >= 0 && f - this.snip < 5) { // SNIP
        strokeWeight(2);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TWO_PI + 0.3;
          line(s.x - 34 + cos(a) * 10, s.y + sin(a) * 10, s.x - 34 + cos(a) * 22, s.y + sin(a) * 22);
        }
      }
    },

    drawBoot(f) {
      const B = L.boot, a = this.bootAngle(f);
      push();
      translate(B.px, B.py);
      rotate(a);
      stroke(C.ink);
      strokeWeight(6);
      line(0, -B.tail, 0, B.arm - 6); // the arm, with its tail above the pivot
      strokeWeight(3);
      fill(C.paper);
      circle(0, -B.tail, 12);
      // the boot, toe to the right
      translate(0, B.arm - 12);
      beginShape();
      vertex(-17, -10);
      vertex(17, -10);
      vertex(18, 22);
      bezierVertex(34, 22, 56, 28, 56, 44);
      vertex(56, 52);
      vertex(-19, 52);
      vertex(-19, 20);
      endShape(CLOSE);
      fill(C.ink);
      rect(-21, 52, 79, 7, 2); // sole
      rect(-21, 52, 22, 13, 2); // heel
      noFill();
      strokeWeight(1.5);
      for (let k = 0; k < 4; k++) line(4, -2 + k * 8, 17, 2 + k * 8); // laces
      for (let k = 0; k < 5; k++) line(30 + k * 5, 34 + k * 2, 26 + k * 5, 50);
      pop();
      fill(C.paper);
      stroke(C.ink);
      strokeWeight(3);
      circle(B.px, B.py, 16); // the pivot
      fill(C.ink);
      circle(B.px, B.py, 5);
      // the swing, and the wallop
      if (this.snip >= 0) {
        const k = f - this.snip;
        noFill();
        strokeWeight(2);
        if (k < B.swing + 4) {
          for (let q = 0; q < 3; q++) {
            const rr = B.arm + 20 + q * 16;
            arc(B.px, B.py, rr * 2, rr * 2, HALF_PI + a + 0.12, HALF_PI + min(B.back, a + 0.45 + q * 0.06));
          }
        }
        const w = f - this.kicked;
        if (this.kicked >= 0 && w < 6) {
          for (let q = 0; q < 9; q++) {
            const an = -PI * 0.75 + (q / 8) * PI * 1.5;
            const d0 = 22 + w * 6, d1 = d0 + 16 + (q % 2) * 10;
            line(L.cup.x + cos(an) * d0, L.cup.y + sin(an) * d0, L.cup.x + cos(an) * d1, L.cup.y + sin(an) * d1);
          }
        }
      }
    },

    drawCup(f) {
      const c = L.cup, top = c.y + SPEC.BALL_R - 5;
      stroke(C.ink);
      strokeWeight(3);
      fill(C.paper);
      arc(c.x, top, 30, 26, 0, PI, CHORD);
      line(c.x, top + 13, c.x, L.bench[1] - 8);
      line(c.x - 12, L.bench[1] - 7, c.x + 12, L.bench[1] - 7);
    },

    // the letters a cartoonist puts beside each part, jiggling a little like a hand-drawn film
    drawLabels(f) {
      const boil = floor(f / 5);
      const put = (ch, x, y, on) => {
        const jx = (((boil * 7 + ch.charCodeAt(0) * 13) % 5) - 2) * 0.5, jy = (((boil * 11 + ch.charCodeAt(0) * 5) % 5) - 2) * 0.5;
        textSize(on ? 34 : 28);
        fill(C.ink);
        noStroke();
        text(ch, x + jx, y + jy);
      };
      textFont(FONT);
      textStyle(BOLD);
      textAlign(CENTER, CENTER);
      const since = (t, n) => t >= 0 && f - t < n;
      put('A', 92, 180, since(this.ring, L.clock.rings));
      put('B', 352, 322, this.phase === 'wheel');
      put('C', 664, 548, since(this.tip, 10));
      put('D', 668, 362, since(this.tip, 20));
      put('E', 776, this.bucketY + 4, this.tip >= 0 && this.landed < L.marbles.count && this.landed > 0);
      put('F', 752, 136, false);
      put('G', 1118, 176, since(this.snip, 8));
      put('H', 900, 300, this.snip >= 0 && f - this.snip < L.boot.swing + 6);
      put('I', 1094, 520, since(this.kicked, 8));
      textStyle(NORMAL);
    },

    drawCaption(f) {
      noStroke();
      fill(C.ink);
      textFont(FONT);
      textAlign(LEFT, TOP);
      textStyle(BOLD);
      textSize(15);
      text('THE SELF-OPERATING BALL DISPATCHER', 44, 674);
      textStyle(NORMAL);
      textSize(11);
      text('Ball rings alarm clock (A), rides wheel (B) to the plank and strikes spoon (C), upsetting mug (D). Marbles fill bucket (E), whose cord', 408, 672);
      text('runs over pulleys (F) to close scissors (G). Boot (H), set free at last, dispatches ball from egg cup (I).', 408, 687);
      // the cartoonist signs it as the scene opens
      const ctx = drawingContext;
      ctx.save();
      ctx.beginPath();
      ctx.rect(246, 596, constrain((f - 10) / 26, 0, 1) * 150, 50);
      ctx.clip();
      textFont('Snell Roundhand');
      textStyle(BOLD);
      textSize(24);
      push();
      translate(252, 608);
      rotate(-0.06);
      text(L.name, 0, 0);
      stroke(C.ink);
      strokeWeight(1.5);
      line(0, 30, 132, 27);
      pop();
      ctx.restore();
      textStyle(NORMAL);
    },

    cleanup() {
      if (this.backdrop) this.backdrop.remove();
      this.backdrop = null;
    },
  });
}
