/* CONCRETE — Eric Freeman — "Béton Brut"
 * A brutalist hall of raw concrete: the ball runs a cantilevered ramp, tumbles
 * down a monumental stair and swings two steel plates, all under one moving shaft of light.
 */
{
  // ---------- layout: the numbers to tune (read them off the debug view) ----------
  const L = {
    rampA: [40, 175, 1010, 255], // the long cantilever under the pipe
    pierR: { x: 1120, top: 110, bottom: 430, w: 60 }, // turns the ball back
    stair: { x: 1090, y: 340, run: 80, rise: 22, steps: 7, depth: 70 }, // descends to the left
    rampB: [540, 506, 330, 548],
    pierL: { x: 170, top: 400, bottom: 690, w: 60 },
    rampC: [200, 630, 420, 666],
    rampD: [420, 666, 1190, 704],
    plates: [{ x: 650, top: 560 }, { x: 900, top: 575 }],
    slab: 36, // thickness of the ramps
    figure: { x: 158 }, // the person standing on the left pier, for scale
    bird: { step: 4 }, // which stair tread the pigeon sits on
  };

  const C = {
    wall: '#8b8882',
    slab: '#b3b0a9',
    lit: '#efebe1',
    shade: '#5f5d58',
    steel: '#2a2a2c',
    steelLit: '#77777c',
    ink: '#1a1a1a',
  };

  // a small random-number generator of its own, so painting the textures
  // does not use up the template's seeded random()
  const makeRng = (seed) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // the convex outline around a set of points (used to sweep a shape into its shadow)
  const hull = (pts) => {
    const p = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
    const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const half = (list) => {
      const h = [];
      for (const q of list) {
        while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
        h.push(q);
      }
      h.pop();
      return h;
    };
    return half(p).concat(half(p.reverse()));
  };

  registerScene({
    name: 'concrete',
    voice: 'thunk',
    seed: 1972,
    pipe: { line: C.ink, weight: 4 },

    // ------------------------------------------------------------------ physics
    build(M) {
      this.dust = [];
      this.cracks = [];
      this.birdAt = -1; // frame the pigeon took off

      const th = { thickness: L.slab, label: 'slab' };
      this.slabs = [M.wall(...L.rampA, th), M.wall(...L.rampB, th), M.wall(...L.rampC, th), M.wall(...L.rampD, th)];
      for (const p of [L.pierR, L.pierL]) {
        this.slabs.push(M.add(Bodies.rectangle(p.x, (p.top + p.bottom) / 2, p.w, p.bottom - p.top, { isStatic: true, label: 'pier' })));
      }
      const s = L.stair;
      this.steps = [];
      for (let i = 0; i < s.steps; i++) {
        const b = M.add(
          Bodies.rectangle(s.x - s.run * (i + 0.5), s.y + s.rise * i + s.depth / 2, s.run, s.depth, { isStatic: true, label: 'step' })
        );
        b.idx = i;
        this.steps.push(b);
        this.slabs.push(b);
      }
      this.slabs.forEach((b, i) => {
        b.tone = ((i * 37) % 9) - 4; // each pour of concrete is a slightly different grey
        b.shake = 0;
      });

      // two steel plates hang from rods and swing when the ball pushes through
      const topD = (x) => map(x, L.rampD[0], L.rampD[2], L.rampD[1], L.rampD[3]) - L.slab / 2;
      this.plates = L.plates.map((p, i) => {
        const len = topD(p.x) - p.top - 10;
        const b = Bodies.rectangle(p.x, p.top + len / 2, 10, len, { density: 0.0004, frictionAir: 0.006, collisionFilter: M.ballOnly, label: 'plate' });
        b.idx = i;
        M.add(b);
        M.pin(b, p.x, p.top);
        return b;
      });

      // motes of dust that hang in the air and only show in the light
      this.motes = [];
      for (let i = 0; i < 70; i++) this.motes.push({ x: random(SPEC.W), y: random(SPEC.H), r: random(1, 2.6), ph: random(TWO_PI) });

      if (!this.wall) this.paint(); // the textures are the same every run, so paint them once
    },

    // ---------------------------------------------------------------- reactions
    hit(M, h) {
      const b = h.body;
      const power = constrain(h.speed / 10, 0.12, 1); // 0.12 = a touch, 1 = a heavy blow
      if (b.label === 'plate') {
        M.note(b.idx ? 55 : 60, 0.25 + 0.45 * power, 'bell');
        return;
      }
      if (b.label === 'step') {
        M.note(48 - b.idx * 2, 0.3 + 0.5 * power, 'thunk');
        if (this.birdAt < 0 && b.idx >= L.bird.step - 2) {
          this.birdAt = M.frame; // the pigeon has had enough
          [91, 93, 96].forEach((m) => M.note(m, 0.12, 'pluck'));
        }
      } else if (b.label === 'pier') {
        M.note(31, 0.5 + 0.5 * power, 'thunk');
        M.note(43, 0.25 * power, 'bell');
      } else if (b.label === 'slab') {
        M.note(38, 0.3 + 0.6 * power, 'thunk');
      } else return;
      b.shake = power;
      this.puff(h.x, h.y, 3 + floor(16 * power), power);
      if (h.speed > 3.5) this.crack(h.x, h.y, power);
    },

    puff(x, y, n, power) {
      for (let i = 0; i < n; i++) {
        this.dust.push({ x: x + random(-10, 10), y, vx: random(-1.6, 1.6) * (0.5 + power), vy: random(-1.8, 0.2) * (0.5 + power), r: random(2, 6), life: 1 });
      }
    },

    // a hairline crack: a short random walk away from where the ball struck
    crack(x, y, power) {
      for (let k = 0; k < 2; k++) {
        let a = random(0.2, PI - 0.2); // downwards, into the concrete
        const pts = [{ x, y }];
        for (let i = 0; i < 3 + floor(5 * power); i++) {
          a += random(-0.7, 0.7);
          const last = pts[pts.length - 1];
          pts.push({ x: last.x + cos(a) * random(5, 11), y: last.y + abs(sin(a)) * random(4, 9) });
        }
        this.cracks.push(pts);
      }
    },

    // ------------------------------------------------------------------ light
    // The sun moves a little during the run, so every shadow slides across the wall.
    sun(M) {
      const t = constrain(M.frame / 250, 0, 1);
      return { dx: 62 + 34 * t, dy: 96 - 18 * t, shaft: 150 + M.frame * 1.3, width: 250 };
    },
    inShaft(sun, x, y) {
      const u = x - y * (sun.dx / sun.dy);
      return u > sun.shaft - 420 && u < sun.shaft - 420 + sun.width;
    },

    // ------------------------------------------------------------------ drawing
    paint() {
      const S = SPEC;
      const rnd = makeRng(7);
      const g = (this.wall = createGraphics(S.W, S.H));
      g.pixelDensity(1);
      g.background(C.wall);
      g.noStroke();
      for (let i = 0; i < 260; i++) {
        // blotches: concrete is never one grey
        g.fill(rnd() < 0.5 ? 255 : 0, 5 + rnd() * 7);
        g.ellipse(rnd() * S.W, rnd() * S.H, 60 + rnd() * 240, 40 + rnd() * 160);
      }
      for (let i = 0; i < 26; i++) {
        // rain streaks down from the top
        const x = rnd() * S.W;
        const len = 80 + rnd() * 420;
        for (let y = 0; y < len; y += 6) {
          g.fill(0, 16 * (1 - y / len));
          g.rect(x + sin(y * 0.03) * 2, y, 3 + rnd() * 5, 6);
        }
      }
      g.stroke(0, 30); // the joints between formwork panels, and the tie holes
      g.strokeWeight(1.5);
      for (let x = 0; x <= S.W; x += 160) g.line(x, 0, x, S.H);
      for (let y = 0; y <= S.H; y += 120) g.line(0, y, S.W, y);
      g.noStroke();
      for (let x = 0; x <= S.W; x += 160) {
        for (let y = 0; y <= S.H; y += 120) {
          for (const [ox, oy] of [[26, 24], [134, 24], [26, 96], [134, 96]]) {
            g.fill(0, 60);
            g.circle(x + ox, y + oy, 9);
            g.fill(255, 26);
            g.circle(x + ox + 1.5, y + oy + 1.5, 5);
          }
        }
      }

      // the architect's name, cast into the wall
      g.textFont('Helvetica');
      g.textStyle(BOLD);
      g.textAlign(LEFT, BASELINE);
      for (const [dx, dy, col] of [[2, 2, 'rgba(255,255,255,0.22)'], [-1, -1, 'rgba(0,0,0,0.35)'], [0, 0, 'rgba(0,0,0,0.16)']]) {
        g.fill(col);
        g.textSize(64);
        g.text('CY MENTZ', 700 + dx, 120 + dy);
        g.textSize(15);
        g.text('A R C H I T E C T   ·   1 9 7 2', 704 + dx, 146 + dy);
      }

      // a layer of fine grain and a dark vignette, laid over everything at the end
      const n = (this.grain = createGraphics(S.W, S.H));
      n.pixelDensity(1);
      n.loadPixels();
      for (let i = 0; i < n.pixels.length; i += 4) {
        const v = rnd();
        n.pixels[i] = n.pixels[i + 1] = n.pixels[i + 2] = v < 0.5 ? 0 : 255;
        n.pixels[i + 3] = 26 * abs(v - 0.5);
      }
      n.updatePixels();
      const ctx = n.drawingContext;
      const grad = ctx.createRadialGradient(S.W / 2, S.H / 2, 300, S.W / 2, S.H / 2, 800);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, S.W, S.H);
    },

    poly(pts, ox = 0, oy = 0) {
      beginShape();
      for (const p of pts) vertex(p.x + ox, p.y + oy);
      endShape(CLOSE);
    },

    // one block of concrete: its face, the board marks, and its lit and shaded edges
    drawSlab(b, sun) {
      const v = b.vertices;
      const jx = b.shake > 0.02 ? random(-2, 2) * b.shake : 0;
      const jy = b.shake > 0.02 ? random(-2, 2) * b.shake : 0;
      b.shake *= 0.8;
      push();
      translate(jx, jy);
      noStroke();
      fill(red(C.slab) + b.tone, green(C.slab) + b.tone, blue(C.slab) + b.tone);
      this.poly(v);
      // board marks, clipped to the block
      const ctx = drawingContext;
      ctx.save();
      ctx.beginPath();
      v.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.clip();
      translate(b.position.x, b.position.y);
      rotate(b.angle);
      stroke(0, 16);
      strokeWeight(1);
      for (let y = -400; y < 400; y += 9) line(-600, y + (b.tone % 3), 600, y + (b.tone % 3));
      stroke(0, 22);
      for (let x = -560; x < 600; x += 140) line(x + b.tone * 6, -400, x + b.tone * 6, 400);
      ctx.restore();
      pop();
      // edges facing the sun catch the light; edges facing away go dark
      const len = Math.hypot(sun.dx, sun.dy);
      strokeCap(SQUARE);
      for (let i = 0; i < v.length; i++) {
        const a = v[i];
        const c = v[(i + 1) % v.length];
        let nx = c.y - a.y;
        let ny = a.x - c.x;
        if (nx * ((a.x + c.x) / 2 - b.position.x) + ny * ((a.y + c.y) / 2 - b.position.y) < 0) {
          nx = -nx;
          ny = -ny;
        }
        const facing = -(nx * sun.dx + ny * sun.dy) / (Math.hypot(nx, ny) * len);
        if (facing > 0.15) stroke(C.lit);
        else if (facing < -0.15) stroke(C.shade);
        else continue;
        strokeWeight(facing > 0.15 ? 2.5 : 2);
        line(a.x + jx, a.y + jy, c.x + jx, c.y + jy);
      }
    },

    draw(M) {
      const S = SPEC;
      const sun = this.sun(M);
      const k = sun.dx / sun.dy;
      image(this.wall, 0, 0);

      // 1. shadows: each block swept along the light, onto the wall behind it
      noStroke();
      fill(12, 12, 16, 105);
      for (const b of this.slabs) this.poly(hull(b.vertices.concat(b.vertices.map((p) => ({ x: p.x + sun.dx, y: p.y + sun.dy })))));
      for (const b of this.plates) this.poly(b.vertices, sun.dx * 0.7, sun.dy * 0.7);
      const fx = L.figure.x;
      const fy = L.pierL.top;
      quad(fx - 5, fy, fx + 5, fy, fx + 5 + sun.dx * 0.9, fy + sun.dy * 0.9 - 44, fx - 5 + sun.dx * 0.9, fy + sun.dy * 0.9 - 44);
      if (M.state === 'run' && M.ballVisible) {
        const lit = this.inShaft(sun, M.x, M.y);
        fill(12, 12, 16, lit ? 130 : 70); // the ball's own shadow is sharper in the light
        ellipse(M.x + sun.dx * 0.75, M.y + sun.dy * 0.75, lit ? 36 : 46, lit ? 34 : 42);
      }

      // 2. the concrete itself, and what the ball has done to it
      for (const b of this.slabs) this.drawSlab(b, sun);
      noFill();
      stroke(20, 20, 22, 170);
      strokeWeight(1.2);
      for (const c of this.cracks) {
        beginShape();
        for (const p of c) vertex(p.x, p.y);
        endShape();
      }

      // 3. steel plates on their rods
      for (const b of this.plates) {
        const p = L.plates[b.idx];
        stroke(C.steel);
        strokeWeight(3);
        line(p.x, p.top, p.x, p.top - 130);
        noStroke();
        fill(C.steel);
        this.poly(b.vertices);
        stroke(C.steelLit);
        strokeWeight(1.5);
        line(b.vertices[0].x, b.vertices[0].y, b.vertices[3].x, b.vertices[3].y);
        noStroke();
        fill(C.steelLit);
        circle(p.x, p.top, 7);
      }

      // 4. a person on the pier, for scale, and a pigeon on the stair
      noStroke();
      fill(C.ink);
      rect(fx - 4, fy - 30, 8, 30, 2);
      circle(fx, fy - 37, 10);
      const st = this.steps[L.bird.step];
      let bx = st.bounds.min.x + 16;
      let by = st.bounds.min.y - 5;
      if (this.birdAt < 0) {
        ellipse(bx, by, 14, 9);
        circle(bx - 6, by - 5, 6);
      } else {
        const t = M.frame - this.birdAt;
        bx -= t * 7;
        by -= t * 5 + sin(t * 0.4) * 6;
        const flap = sin(t * 1.6) * 9;
        stroke(C.ink);
        strokeWeight(2.5);
        noFill();
        line(bx, by, bx - 11, by - flap);
        line(bx, by, bx + 11, by - flap);
      }

      // 5. the shaft of light, falling the same way as the shadows
      noStroke();
      const x0 = sun.shaft - 420;
      for (const [inset, alpha] of [[0, 20], [22, 18], [48, 14]]) {
        fill(255, 248, 228, alpha);
        quad(x0 + inset, 0, x0 + sun.width - inset, 0, x0 + sun.width - inset + S.H * k, S.H, x0 + inset + S.H * k, S.H);
      }

      // 6. dust: knocked loose by impacts, and always drifting in the light
      for (const d of this.dust) {
        d.x += d.vx;
        d.y += d.vy;
        d.vx *= 0.95;
        d.vy = d.vy * 0.95 + 0.06;
        d.life -= 0.018;
        const lit = this.inShaft(sun, d.x, d.y);
        fill(lit ? 255 : 210, lit ? 250 : 208, lit ? 232 : 200, (lit ? 190 : 80) * d.life);
        circle(d.x, d.y, d.r * (2 - d.life));
      }
      this.dust = this.dust.filter((d) => d.life > 0);
      for (const m of this.motes) {
        const x = m.x + sin(M.frame * 0.02 + m.ph) * 14;
        const y = (m.y + M.frame * 0.25) % S.H;
        if (!this.inShaft(sun, x, y)) continue;
        fill(255, 250, 232, 110 + 70 * sin(M.frame * 0.1 + m.ph));
        circle(x, y, m.r);
      }
      image(this.grain, 0, 0);
    },
  });
}
