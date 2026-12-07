/* BLUEPRINT — Eric Freeman — "Sheet 7 of 7"
 * An engineer's drawing that works: the ball tests an inclined plane, a lever
 * and a pulley, and the drawing measures and annotates everything it does.
 */
{
  // ---------- layout: the numbers to tune (read them off the debug view) ----------
  const L = {
    plane: [40, 170, 330, 225], // FIG. 1
    lever: { x: 600, y: 330, len: 240, rest: 0.1, max: 0.38 }, // FIG. 2 (angles in radians, right end down)
    shaft: { x: 830, top: 240, bottom: 590 }, // the wall the bucket runs down
    bucket: { w: 80, wall: 60, startY: 470, endY: 640, speed: 0.62, tilt: 0.18 }, // FIG. 3
    run: [830, 656, 1190, 704], // FIG. 4
    pulley: { y: 196, r: 45 },
    weight: { y: 560 }, // where the counterweight starts
  };

  const C = { paper: '#103f7c', line: '#eaf2ff', stamp: '#ff7a59' };
  const FONT = 'Courier New';

  // a random-number generator of its own, so painting the paper leaves random() alone
  const makeRng = (seed) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  registerScene({
    name: 'blueprint',
    voice: 'pluck',
    seed: 1919,
    pipe: { line: '#e8f1ff', weight: 2 },
    ball: { shine: false, outline: '#eaf2ff', rim: false }, // drawn like the rest of the sheet: flat, with a white line

    build(M) {
      this.trace = []; // the ball's path, plotted as it goes
      this.notes = []; // numbered callouts, one per impact
      this.stopped = false; // has the lever reached its stop?
      this.landed = -1; // frame the bucket reached the bottom
      this.stamped = -1;
      M.wall(...L.plane, { label: 'plane' });
      M.wall(...L.run, { label: 'plane' });
      const s = L.shaft;
      M.wall(s.x + 6, s.top, s.x + 6, s.bottom, { label: 'shaft' });

      // the lever: a light beam pinned at its middle; draw() keeps it between two stops
      const v = L.lever;
      this.lever = Bodies.rectangle(v.x, v.y, v.len, 12, { density: 0.0006, frictionAir: 0.02, collisionFilter: M.ballOnly, label: 'lever' });
      Body.setAngle(this.lever, v.rest);
      M.add(this.lever);
      M.pin(this.lever, v.x, v.y);

      // the bucket: a sloping floor and a back wall, one static body that draw() lowers
      const b = L.bucket;
      const cx = s.x - b.w / 2;
      this.bucket = Body.create({
        parts: [
          Bodies.rectangle(cx, b.startY, b.w, 10, { angle: b.tilt }),
          Bodies.rectangle(s.x - b.w + 4, b.startY - b.wall / 2 - 6, 8, b.wall),
        ],
        isStatic: true,
        label: 'bucket',
      });
      M.add(this.bucket);
      this.bucketY = b.startY;
      this.loaded = -1; // frame the ball landed in the bucket
      if (!this.bg) this.paint(); // the sheet is the same every run, so draw it once
    },

    mechanisms(M) {
      const v = L.lever;
      const a = this.lever.angle;
      if (a < v.rest || a > v.max) {
        Body.setAngle(this.lever, constrain(a, v.rest, v.max)); // the stops
        Body.setAngularVelocity(this.lever, 0);
        if (a > v.max && !this.stopped) {
          this.stopped = true;
          M.note(43, 0.5, 'thunk');
        }
      }
      const b = L.bucket;
      const s = L.shaft;
      if (this.loaded < 0 && M.x > s.x - b.w && M.x < s.x && M.y > b.startY - 60) this.loaded = M.frame;
      if (this.loaded >= 0 && this.bucketY < b.endY) {
        const step = min(b.speed * 2, b.endY - this.bucketY);
        this.bucketY += step;
        Body.setPosition(this.bucket, { x: this.bucket.position.x, y: this.bucket.position.y + step });
        if (M.frame % 4 === 0) M.note(84, 0.1, 'thunk'); // the pulley's ratchet
        if (this.bucketY >= b.endY) {
          this.landed = M.frame;
          M.note(72, 0.4, 'bell');
        }
      }
    },

    // ---------------------------------------------------------------- reactions
    // every impact is measured and written on the drawing
    hit(M, h) {
      const b = h.body;
      if (!['plane', 'shaft', 'lever', 'bucket'].includes(b.label)) return;
      const power = constrain(h.speed / 10, 0.12, 1); // 0.12 = a touch, 1 = a hard hit
      if (b.label === 'lever') M.note(50, 0.3 + 0.5 * power, 'thunk');
      else if (b.label === 'bucket') M.note(40, 0.3 + 0.5 * power, 'thunk');
      else M.note(b.label === 'shaft' ? 67 : 60, 0.25 + 0.45 * power, 'pluck');
      // one callout per impact on the plane and lever, but only the first on the guide and the bucket
      const first = !this.notes.some((n) => n.part === b.label);
      if (this.notes.length < 9 && h.speed > 1.5 && (first || b.label === 'plane' || b.label === 'lever')) {
        M.note(96, 0.12, 'thunk'); // the pen ticks
        const side = b.label === 'shaft' || h.x > 1000 ? -1 : 1;
        this.notes.push({ x: h.x, y: h.y, v: h.speed, born: M.frame, n: this.notes.length + 1, side, up: -1, part: b.label });
      }
    },

    // ------------------------------------------------------------------ drawing
    pen(g, weight = 1.6, alpha = 255) {
      g.stroke(234, 242, 255, alpha);
      g.strokeWeight(weight);
      g.noFill();
      g.strokeCap(SQUARE);
    },
    label(g, txt, x, y, size = 13, align = LEFT) {
      g.noStroke();
      g.fill(C.line);
      g.textFont(FONT);
      g.textStyle(BOLD);
      g.textSize(size);
      g.textAlign(align, BASELINE);
      g.text(txt, x, y);
    },
    // a dimension line with arrowheads at both ends and its value in the middle
    dimension(g, x1, y1, x2, y2, txt) {
      const a = atan2(y2 - y1, x2 - x1);
      this.pen(g, 1, 190);
      g.line(x1, y1, x2, y2);
      for (const [x, y, d] of [[x1, y1, 0], [x2, y2, PI]]) {
        g.line(x, y, x + cos(a + d + 0.35) * 10, y + sin(a + d + 0.35) * 10);
        g.line(x, y, x + cos(a + d - 0.35) * 10, y + sin(a + d - 0.35) * 10);
        g.line(x - sin(a) * 8, y + cos(a) * 8, x + sin(a) * 8, y - cos(a) * 8);
      }
      g.push();
      g.translate((x1 + x2) / 2, (y1 + y2) / 2);
      g.rotate(abs(a) > HALF_PI ? a + PI : a);
      this.label(g, txt, 0, -6, 12, CENTER);
      g.pop();
    },
    // a solid part, drawn the way a section is: outlined and hatched
    solid(g, pts) {
      const ctx = g.drawingContext;
      ctx.save();
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.clip();
      this.pen(g, 0.8, 130);
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const h = Math.max(...ys) - Math.min(...ys);
      for (let x = Math.min(...xs) - h; x < Math.max(...xs); x += 7) g.line(x, Math.max(...ys), x + h, Math.min(...ys));
      ctx.restore();
      this.pen(g, 1.8);
      g.beginShape();
      for (const p of pts) g.vertex(p.x, p.y);
      g.endShape(CLOSE);
    },
    slab(g, seg, th = 12) {
      const a = atan2(seg[3] - seg[1], seg[2] - seg[0]);
      const nx = (-sin(a) * th) / 2;
      const ny = (cos(a) * th) / 2;
      this.solid(g, [
        { x: seg[0] + nx, y: seg[1] + ny },
        { x: seg[2] + nx, y: seg[3] + ny },
        { x: seg[2] - nx, y: seg[3] - ny },
        { x: seg[0] - nx, y: seg[1] - ny },
      ]);
    },

    // the sheet itself: paper, grid, border, title block, and the parts that never move
    paint() {
      const S = SPEC;
      const rnd = makeRng(3);
      const g = (this.bg = createGraphics(S.W, S.H));
      g.pixelDensity(1);
      g.background(C.paper);
      g.noStroke();
      for (let i = 0; i < 220; i++) {
        g.fill(rnd() < 0.5 ? 255 : 0, 3 + rnd() * 6);
        g.ellipse(rnd() * S.W, rnd() * S.H, 80 + rnd() * 300, 60 + rnd() * 200);
      }
      for (let x = 0; x <= S.W; x += 20) {
        this.pen(g, 1, x % 100 ? 16 : 40);
        g.line(x, 0, x, S.H);
      }
      for (let y = 0; y <= S.H; y += 20) {
        this.pen(g, 1, y % 100 ? 16 : 40);
        g.line(0, y, S.W, y);
      }
      this.pen(g, 1, 26); // fold lines
      g.line(S.W / 2, 0, S.W / 2, S.H);
      g.line(0, S.H / 2, S.W, S.H / 2);
      this.pen(g, 2.5);
      g.rect(10, 10, S.W - 20, S.H - 20);
      this.pen(g, 1);
      g.rect(16, 16, S.W - 32, S.H - 32);

      // title block
      this.pen(g, 1.8);
      g.rect(40, 560, 440, 132);
      this.pen(g, 1);
      g.line(40, 600, 480, 600);
      g.line(40, 632, 480, 632);
      g.line(40, 662, 480, 662);
      g.line(260, 600, 260, 692);
      this.label(g, 'RUBE GOLDBERG MACHINE', 54, 588, 22);
      this.label(g, 'SCENE   BLUEPRINT', 54, 622);
      this.label(g, 'SHEET   7 OF 7', 272, 622);
      this.label(g, 'DRAWN   T. VILLAREAL', 54, 652);
      this.label(g, 'SCALE   1 : 1  (PX)', 272, 652);
      this.label(g, 'BALL    DIA 36', 54, 682);
      this.label(g, 'FRICTION  0.00', 272, 682);
      this.label(g, 'NOTES', 520, 600);
      this.label(g, '1. ALL IMPACTS TO BE MEASURED.', 520, 622, 12);
      this.label(g, '2. v IN PX PER 1/60 S.', 520, 640, 12);
      this.label(g, '3. DO NOT SCALE FROM DRAWING.', 520, 658, 12);

      // FIG. 1: the inclined plane
      const p = L.plane;
      this.slab(g, p);
      const pa = atan2(p[3] - p[1], p[2] - p[0]);
      this.dimension(g, p[0] + 10, p[1] + 44, p[2] + 2, p[3] + 44, 'L = ' + round(dist(p[0], p[1], p[2], p[3])));
      this.pen(g, 1, 190);
      g.line(p[0], p[1] + 8, p[0] + 120, p[1] + 8);
      g.arc(p[0], p[1] + 8, 180, 180, 0, pa);
      this.label(g, degrees(pa).toFixed(1) + ' DEG', p[0] + 100, p[1] + 28, 12);
      this.label(g, 'FIG. 1  INCLINED PLANE', p[0] + 60, p[3] + 78);

      // FIG. 2: the fulcrum of the lever (the beam is drawn live)
      const v = L.lever;
      this.solid(g, [{ x: v.x, y: v.y + 6 }, { x: v.x + 26, y: v.y + 56 }, { x: v.x - 26, y: v.y + 56 }]);
      this.pen(g, 1.8);
      g.line(v.x - 60, v.y + 56, v.x + 60, v.y + 56);
      this.dimension(g, v.x - v.len / 2, v.y + 84, v.x, v.y + 84, 'a = ' + v.len / 2);
      this.dimension(g, v.x, v.y + 84, v.x + v.len / 2, v.y + 84, 'b = ' + v.len / 2);
      this.label(g, 'FIG. 2  LEVER, FIRST CLASS', v.x - 110, v.y + 116);

      // FIG. 3: the guide the bucket runs down, and the pulley's bracket
      const s = L.shaft;
      this.slab(g, [s.x + 6, s.top, s.x + 6, s.bottom]);
      this.pen(g, 1.8);
      g.line(s.x + 6, L.pulley.y, s.x + 6, 16);
      this.pen(g, 1, 150);
      g.drawingContext.setLineDash([14, 5, 3, 5]); // centre lines
      g.line(s.x + 6 - 70, L.pulley.y, s.x + 6 + 70, L.pulley.y);
      g.line(s.x + 6, L.pulley.y - 70, s.x + 6, L.pulley.y + 70);
      g.drawingContext.setLineDash([]);
      this.label(g, 'FIG. 3  PULLEY', s.x + 70, L.pulley.y - 56);

      // FIG. 4: the run-out
      const r = L.run;
      this.slab(g, r);
      this.label(g, 'FIG. 4  RUN-OUT  ' + degrees(atan2(r[3] - r[1], r[2] - r[0])).toFixed(1) + ' DEG', r[0] + 90, r[1] - 34);
    },

    draw(M) {
      if (M.state === 'run') {
        this.mechanisms(M);
        this.trace.push(M.x, M.y);
      }
      if (M.state === 'lift' && this.stamped < 0) {
        this.stamped = M.frame; // the test is passed: stamp the sheet
        M.note(36, 0.7, 'thunk');
        M.note(60, 0.3, 'pluck');
      }
      image(this.bg, 0, 0);
      const g = window; // the live parts are drawn straight onto the canvas
      const ctx = drawingContext;

      // the ball's path so far, as a dashed line
      this.pen(g, 1.4, 170);
      ctx.setLineDash([7, 7]);
      beginShape();
      for (let i = 0; i < this.trace.length; i += 2) vertex(this.trace[i], this.trace[i + 1]);
      endShape();
      ctx.setLineDash([]);

      // FIG. 2: the beam, with its angle read off live
      const v = L.lever;
      const la = this.lever.angle;
      this.solid(g, this.lever.vertices);
      this.pen(g, 1.8);
      fill(C.paper);
      circle(v.x, v.y, 12);
      this.pen(g, 1, 190);
      line(v.x, v.y, v.x + 170, v.y);
      arc(v.x, v.y, 300, 300, 0, la);
      this.label(g, 'ANGLE ' + degrees(la).toFixed(1), v.x + 160, v.y + 22, 12);

      // FIG. 3: pulley, rope, bucket and counterweight
      const s = L.shaft;
      const b = L.bucket;
      const drop = this.bucketY - b.startY;
      const px = s.x + 6;
      const P = L.pulley;
      this.pen(g, 1.8);
      fill(C.paper);
      circle(px, P.y, P.r * 2);
      circle(px, P.y, 12);
      this.pen(g, 1.2);
      for (let k = 0; k < 4; k++) {
        const a = drop / P.r + (k * PI) / 2; // the wheel turns as the rope runs over it
        line(px + cos(a) * 8, P.y + sin(a) * 8, px + cos(a) * (P.r - 4), P.y + sin(a) * (P.r - 4));
      }
      const bx = s.x - b.w / 2;
      this.pen(g, 1.6);
      line(px - P.r, P.y, px - P.r, this.bucketY - b.wall - 30); // the rope
      line(px - P.r, this.bucketY - b.wall - 30, s.x - b.w + 4, this.bucketY - b.wall - 6);
      line(px - P.r, this.bucketY - b.wall - 30, s.x - 6, this.bucketY - 30);
      const wy = L.weight.y - drop;
      line(px + P.r, P.y, px + P.r, wy);
      for (const part of this.bucket.parts.slice(1)) this.solid(g, part.vertices);
      this.solid(g, [{ x: px + P.r - 24, y: wy }, { x: px + P.r + 24, y: wy }, { x: px + P.r + 24, y: wy + 60 }, { x: px + P.r - 24, y: wy + 60 }]);
      this.label(g, 'W', px + P.r + 32, wy + 36);
      this.dimension(g, bx - 70, b.startY, bx - 70, max(b.startY + 14, this.bucketY), 'h = ' + round(drop));

      // the ball's velocity, as an arrow
      if (M.state === 'run' && M.ballVisible) {
        const vel = M.ballVelocity();
        const sp = Math.hypot(vel.x, vel.y);
        if (sp > 0.4) {
          const a = atan2(vel.y, vel.x);
          const ex = M.x + cos(a) * (22 + sp * 6);
          const ey = M.y + sin(a) * (22 + sp * 6);
          this.pen(g, 1.6);
          line(M.x + cos(a) * 22, M.y + sin(a) * 22, ex, ey);
          line(ex, ey, ex + cos(a + 2.7) * 9, ey + sin(a + 2.7) * 9);
          line(ex, ey, ex + cos(a - 2.7) * 9, ey + sin(a - 2.7) * 9);
          this.label(g, 'v ' + sp.toFixed(1), M.x + 26, M.y - 26, 12);
        }
      }

      // the callouts: a numbered balloon and a leader for every impact, drawn on as they happen
      for (const n of this.notes) {
        const t = constrain((M.frame - n.born) / 6, 0, 1);
        const ex = n.x + 34 * n.side * t;
        const ey = n.y + 46 * n.up * t;
        this.pen(g, 1.3);
        circle(n.x, n.y, 7);
        line(n.x, n.y, ex, ey);
        if (t >= 1) {
          line(ex, ey, ex + 14 * n.side, ey);
          fill(C.paper);
          circle(ex + 26 * n.side, ey, 24);
          this.label(g, String(n.n), ex + 26 * n.side, ey + 5, 13, CENTER);
          this.label(g, 'v ' + n.v.toFixed(1), ex + (n.side > 0 ? 44 : -44), ey + 5, 12, n.side > 0 ? LEFT : RIGHT);
        }
      }

      // the stamp
      if (this.stamped >= 0) {
        const t = M.frame - this.stamped;
        push();
        translate(1010, 560);
        rotate(-0.16);
        scale(t < 3 ? 1.6 - t * 0.2 : 1);
        noFill();
        stroke(C.stamp);
        strokeWeight(4);
        rect(-150, -54, 300, 108, 6);
        strokeWeight(1.5);
        line(-120, 36, 120, 36); // the line the tester signs on
        noStroke();
        fill(C.stamp);
        textFont(FONT);
        textStyle(BOLD);
        textSize(34);
        textAlign(CENTER, CENTER);
        text('TESTED BY', 0, -26);
        // the tester's name is signed on the line, just after the stamp comes down
        drawingContext.save();
        drawingContext.beginPath();
        drawingContext.rect(-130, -10, 260 * constrain((t - 3) / 10, 0, 1), 60);
        drawingContext.clip();
        textFont('Snell Roundhand');
        textStyle(NORMAL);
        textSize(36);
        text('Tomás Villareal', 0, 16);
        drawingContext.restore();
        pop();
      }
      noStroke();
    },
  });
}
