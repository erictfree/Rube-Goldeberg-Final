/* SUMIE — Eric Freeman — "Still Water"
 * An ink-wash garden on rice paper: the ball runs a bamboo chute, tips a
 * shishi-odoshi, crosses stepping stones and sounds the temple bell.
 */
{
  // ---------- layout: the numbers to tune (read them off the debug view) ----------
  const L = {
    chuteA: [40, 170, 360, 235],
    tipper: { x: 500, y: 330, len: 320, pivot: 12, rest: -0.14, max: 0.3 }, // the shishi-odoshi
    rockR: { x: 770, top: 300, bottom: 470, w: 50 },
    chuteB: [745, 440, 300, 500],
    rockL: { x: 215, top: 430, bottom: 640, w: 50 },
    bank: [240, 600, 700, 660],
    stones: { first: 740, step: 100, w: 84, top: 668, drop: 8, count: 5 },
    bell: { x: 1040, top: 540 },
  };

  const C = { paper: '#efe9da', ink: '#22201c', red: '#c8402a' };

  // a random-number generator of its own, so painting the paper leaves random() alone
  const makeRng = (seed) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  registerScene({
    name: 'sumie',
    voice: 'pluck',
    seed: 1689,
    pipe: { line: '#22201c', weight: 4 },

    build(M) {
      this.rings = []; // ripples on the pond
      this.blooms = []; // ink spreading where the ball has struck
      this.leaves = [];
      this.rung = -99;
      this.tipped = false; // has the tipper been pushed down?
      this.tokAt = -99; // frame it swung back and knocked on its stone
      this.koi = { x: 900, fright: 0 };
      M.wall(...L.chuteA, { label: 'bamboo' });
      M.wall(...L.chuteB, { label: 'bamboo' });
      M.wall(...L.bank, { label: 'bank' });
      for (const r of [L.rockR, L.rockL]) {
        M.add(Bodies.rectangle(r.x, (r.top + r.bottom) / 2, r.w, r.bottom - r.top, { isStatic: true, label: 'rock' }));
      }

      // The tipper is pinned a little off-centre, so its own weight swings it back when the ball has gone.
      const t = L.tipper;
      this.tipper = Bodies.rectangle(t.x, t.y, t.len, 14, { density: 0.00025, frictionAir: 0.03, collisionFilter: M.ballOnly, label: 'tipper' });
      M.add(this.tipper);
      M.pin(this.tipper, t.x + t.pivot, t.y);
      Body.setAngle(this.tipper, t.rest);

      const s = L.stones;
      this.stones = [];
      for (let i = 0; i < s.count; i++) {
        const b = Bodies.rectangle(s.first + i * s.step, s.top + i * s.drop + 22, s.w, 44, { isStatic: true, chamfer: { radius: 10 }, label: 'stone' });
        b.idx = i;
        this.stones.push(M.add(b));
      }
      const last = this.stones[s.count - 1];
      const bl = L.bell;
      const len = last.bounds.min.y - 8 - bl.top - 10;
      this.bell = Bodies.rectangle(bl.x, bl.top + len / 2, 10, len, { density: 0.0004, frictionAir: 0.01, collisionFilter: M.ballOnly, label: 'bell' });
      this.bell.len = len;
      M.add(this.bell);
      M.pin(this.bell, bl.x, bl.top);

      // The landscape is painted once and kept; each run starts from a fresh copy,
      // because the ball's ink blooms are painted into it and stay there.
      if (!this.base) this.paint();
      this.sheet.image(this.base, 0, 0);
    },

    stops(M) {
      const t = L.tipper;
      const a = this.tipper.angle;
      if (a < t.rest || a > t.max) {
        Body.setAngle(this.tipper, constrain(a, t.rest, t.max));
        Body.setAngularVelocity(this.tipper, 0);
        if (a < t.rest && this.tipped) {
          this.tipped = false; // it has swung back: tok!
          this.tokAt = M.frame;
          M.note(72, 0.7, 'thunk');
          M.note(60, 0.35, 'thunk');
          this.ripple(t.x - t.len / 2 + 10, 705, 1);
        }
      }
      if (a > 0.1) this.tipped = true;
    },

    // ---------------------------------------------------------------- reactions
    hit(M, h) {
      const b = h.body;
      const power = constrain(h.speed / 10, 0.12, 1); // 0.12 = a touch, 1 = a hard strike
      if (b.label === 'bamboo') {
        M.note(h.y < 300 ? 67 : 62, 0.25 + 0.45 * power, 'pluck');
        for (let i = 0; i < 1 + floor(3 * power); i++) {
          this.leaves.push({ x: h.x + random(-40, 40), y: h.y + 14, vx: random(-0.6, 0.6), a: random(TWO_PI), spin: random(-0.08, 0.08), life: 1 });
        }
      } else if (b.label === 'tipper') {
        M.note(55, 0.3 + 0.4 * power, 'thunk');
      } else if (b.label === 'rock') {
        M.note(40, 0.35 + 0.5 * power, 'thunk');
      } else if (b.label === 'bank') {
        M.note(45, 0.25 + 0.4 * power, 'thunk');
      } else if (b.label === 'stone') {
        M.note([64, 67, 69, 72, 74][b.idx], 0.3 + 0.4 * power, 'pluck');
        this.ripple(b.position.x, b.bounds.max.y - 6, power);
        this.koi.fright = 1;
      } else if (b.label === 'bell') {
        M.note(48, 0.4 + 0.5 * power, 'bell');
        M.note(55, 0.25 + 0.3 * power, 'bell');
        this.rung = M.frame;
        return;
      } else return;
      this.blooms.push({ x: h.x, y: h.y, r: 10 + 34 * power, born: M.frame, seed: floor(random(1000)) });
    },

    ripple(x, y, power) {
      for (let k = 0; k < 3; k++) this.rings.push({ x, y, born: M.frame + k * 5, size: 0.6 + power });
    },

    // ------------------------------------------------------------------ painting
    // a wash: the same shape many times, each a little different, so its edge goes soft
    wash(g, rnd, pts, tone, alpha, spread = 14, passes = 16) {
      g.noStroke();
      g.fill(tone, tone, tone * 0.97, alpha);
      for (let k = 0; k < passes; k++) {
        g.beginShape();
        for (const [x, y] of pts) g.vertex(x + (rnd() - 0.5) * spread * 2, y + (rnd() - 0.5) * spread * 2);
        g.endShape(CLOSE);
      }
    },
    // a brush stroke: fat in the middle, thin at the ends, with dry streaks where the hairs split
    stroke(g, rnd, x1, y1, x2, y2, w, tone = 34, alpha = 215) {
      const len = dist(x1, y1, x2, y2);
      const a = atan2(y2 - y1, x2 - x1);
      g.noStroke();
      g.fill(tone, tone, tone * 0.95, alpha);
      for (let d = 0; d <= len; d += max(1.5, w * 0.18)) {
        const t = d / len;
        const press = 0.45 + 0.55 * pow(sin(PI * constrain(t * 0.9 + 0.05, 0, 1)), 0.4);
        g.circle(x1 + cos(a) * d + (rnd() - 0.5) * 1.2, y1 + sin(a) * d + (rnd() - 0.5) * 1.2, w * press * (0.9 + rnd() * 0.2));
      }
      g.stroke(239, 233, 218, 120); // dry-brush streaks, in the colour of the paper
      g.strokeWeight(1);
      for (let k = 0; k < w / 4; k++) {
        const off = (rnd() - 0.5) * w * 0.7;
        const d0 = len * (0.3 + rnd() * 0.5);
        const d1 = min(len, d0 + len * (0.1 + rnd() * 0.25));
        g.line(x1 + cos(a) * d0 - sin(a) * off, y1 + sin(a) * d0 + cos(a) * off, x1 + cos(a) * d1 - sin(a) * off, y1 + sin(a) * d1 + cos(a) * off);
      }
      g.noStroke();
    },
    // a length of bamboo: a stroke broken at its joints
    bamboo(g, rnd, x1, y1, x2, y2, w, tone = 40) {
      const len = dist(x1, y1, x2, y2);
      const n = max(2, round(len / 95));
      for (let i = 0; i < n; i++) {
        const t0 = i / n + 0.012;
        const t1 = (i + 1) / n - 0.012;
        this.stroke(g, rnd, lerp(x1, x2, t0), lerp(y1, y2, t0), lerp(x1, x2, t1), lerp(y1, y2, t1), w, tone + rnd() * 30, 200);
      }
    },
    leaf(g, x, y, a, len, tone = 30, alpha = 220) {
      g.push();
      g.translate(x, y);
      g.rotate(a);
      g.noStroke();
      g.fill(tone, tone, tone, alpha);
      g.beginShape();
      g.vertex(0, 0);
      g.quadraticVertex(len * 0.4, -len * 0.16, len, 0);
      g.quadraticVertex(len * 0.4, len * 0.16, 0, 0);
      g.endShape();
      g.pop();
    },
    rock(g, rnd, x, top, w, bottom) {
      const pts = [];
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * TWO_PI;
        pts.push([x + cos(a) * (w / 2) * (0.85 + rnd() * 0.3), (top + bottom) / 2 + sin(a) * ((bottom - top) / 2) * (0.9 + rnd() * 0.16)]);
      }
      this.wash(g, rnd, pts, 60, 30, 5, 14);
      this.wash(g, rnd, pts.map(([px, py]) => [px + 5, py + 6]), 30, 16, 4, 8);
      for (let k = 0; k < 5; k++) {
        const y = lerp(top + 20, bottom - 20, rnd());
        this.stroke(g, rnd, x - w * 0.3, y, x + w * 0.25, y + (rnd() - 0.5) * 20, 4, 20, 120);
      }
    },

    paint() {
      const S = SPEC;
      const rnd = makeRng(21);
      const g = (this.base = createGraphics(S.W, S.H));
      this.sheet = createGraphics(S.W, S.H);
      g.pixelDensity(1);
      this.sheet.pixelDensity(1);
      g.background(C.paper);

      // rice paper: fibres and a little unevenness
      g.noStroke();
      for (let i = 0; i < 160; i++) {
        g.fill(rnd() < 0.5 ? 255 : 120, 6);
        g.ellipse(rnd() * S.W, rnd() * S.H, 100 + rnd() * 300, 60 + rnd() * 200);
      }
      for (let i = 0; i < 1400; i++) {
        const x = rnd() * S.W;
        const y = rnd() * S.H;
        const a = rnd() * PI;
        g.stroke(rnd() < 0.6 ? 255 : 150, 30);
        g.strokeWeight(0.7);
        g.line(x, y, x + cos(a) * (6 + rnd() * 22), y + sin(a) * (6 + rnd() * 22));
      }

      // far mountains in pale wash, then mist
      this.wash(g, rnd, [[520, 330], [640, 190], [720, 120], [790, 170], [880, 90], [960, 180], [1080, 150], [1210, 300], [1210, 340]], 150, 9, 22, 22);
      this.wash(g, rnd, [[820, 300], [900, 170], [960, 120], [1010, 190], [1120, 240], [1180, 320]], 110, 9, 16, 18);
      this.wash(g, rnd, [[20, 420], [120, 300], [210, 260], [300, 330], [420, 400], [380, 430]], 140, 8, 20, 18);
      g.noStroke();
      for (let i = 0; i < 90; i++) {
        g.fill(239, 233, 218, 26);
        g.ellipse(300 + rnd() * 900, 300 + rnd() * 70, 260 + rnd() * 300, 30 + rnd() * 40);
      }

      // the red sun
      for (let k = 0; k < 8; k++) {
        g.fill(200, 64, 42, 34);
        g.circle(1040 + (rnd() - 0.5) * 3, 104 + (rnd() - 0.5) * 3, 70 - k * 2);
      }

      // bamboo grove on the left
      for (const [x, lean, w] of [[78, 10, 13], [122, -6, 10], [166, 14, 8]]) {
        this.bamboo(g, rnd, x, 700, x + lean, 250, w, 70);
        for (let k = 0; k < 9; k++) {
          const y = 270 + rnd() * 150;
          this.leaf(g, x + lean * 0.8, y, (rnd() < 0.5 ? 0.3 : PI - 0.3) + (rnd() - 0.5) * 0.9, 34 + rnd() * 30, 40, 190);
        }
      }

      // the pond: pale horizontal strokes
      for (let i = 0; i < 26; i++) {
        const x = 620 + rnd() * 560;
        const y = 676 + rnd() * 40;
        this.stroke(g, rnd, x, y, x + 60 + rnd() * 140, y + (rnd() - 0.5) * 3, 3, 120, 50);
      }

      // rocks, the bank, the chutes
      this.rock(g, rnd, L.rockR.x, L.rockR.top, L.rockR.w + 10, L.rockR.bottom);
      this.rock(g, rnd, L.rockL.x, L.rockL.top, L.rockL.w + 10, L.rockL.bottom + 30);
      const bk = L.bank;
      this.wash(g, rnd, [[bk[0] - 20, bk[1] - 2], [bk[2], bk[3] - 2], [bk[2] + 20, bk[3] + 26], [bk[0] - 20, bk[1] + 60]], 70, 12, 6, 14);
      this.stroke(g, rnd, bk[0] - 10, bk[1], bk[2] + 6, bk[3], 10, 30, 210);
      for (let k = 0; k < 12; k++) {
        const x = bk[0] + 30 + rnd() * 400;
        const y = map(x, bk[0], bk[2], bk[1], bk[3]) + 8;
        this.leaf(g, x, y, -HALF_PI + (rnd() - 0.5), 12 + rnd() * 10, 40, 170);
      }
      for (const c of [L.chuteA, L.chuteB]) this.bamboo(g, rnd, c[0], c[1] + 2, c[2], c[3] + 2, 13);
      // the props that carry the chutes
      this.stroke(g, rnd, 250, 216, 244, 300, 5, 50, 190);
      this.stroke(g, rnd, 430, 486, 436, 566, 5, 50, 190);
      this.stroke(g, rnd, 640, 458, 634, 540, 5, 50, 190);

      // the tipper's stand, and the stone it knocks on
      const t = L.tipper;
      this.stroke(g, rnd, t.x + t.pivot - 16, t.y - 22, t.x + t.pivot + 14, t.y + 76, 6, 40, 210);
      this.stroke(g, rnd, t.x + t.pivot + 16, t.y - 22, t.x + t.pivot - 14, t.y + 76, 6, 40, 210);
      this.rock(g, rnd, t.x - t.len / 2 + 24, t.y + 34, 70, t.y + 80);

      // the frame the bell hangs from
      const bl = L.bell;
      this.stroke(g, rnd, bl.x - 58, bl.top - 6, bl.x - 58, 700, 7, 40, 210);
      this.stroke(g, rnd, bl.x + 58, bl.top - 6, bl.x + 58, 700, 7, 40, 210);
      this.stroke(g, rnd, bl.x - 78, bl.top - 8, bl.x + 78, bl.top - 8, 10, 30, 220);

      // the artist's seal
      g.noStroke();
      g.fill(200, 64, 42, 215);
      g.rect(44, 640, 42, 42, 4);
      g.stroke(C.paper);
      g.strokeWeight(3.5);
      g.noFill();
      g.line(54, 652, 76, 652);
      g.line(65, 652, 65, 672);
      g.line(54, 672, 76, 672);
      g.noStroke();
    },

    draw(M) {
      if (M.state === 'run') this.stops(M);
      const S = SPEC;
      const sheet = this.sheet;

      // ink blooms soak into the paper for a moment, then they are part of it for good
      for (const b of this.blooms) {
        const t = (M.frame - b.born) / 16;
        if (t > 1) continue;
        const rnd = makeRng(b.seed + floor(t * 16));
        sheet.noStroke();
        sheet.fill(34, 32, 28, 5);
        for (let k = 0; k < 4; k++) {
          const a = rnd() * TWO_PI;
          const d = rnd() * b.r * 0.35 * t;
          sheet.circle(b.x + cos(a) * d, b.y + sin(a) * d, b.r * (0.5 + 1.3 * t) * (0.7 + rnd() * 0.5));
        }
      }
      this.blooms = this.blooms.filter((b) => M.frame - b.born <= 16);
      image(sheet, 0, 0);
      // the painter signs: the name is brushed on, left to right, as the run begins
      drawingContext.save();
      drawingContext.beginPath();
      drawingContext.rect(310, 660, 320 * constrain((M.frame - 8) / 50, 0, 1), 60);
      drawingContext.clip();
      noStroke();
      fill(34, 32, 28, 220);
      textFont('Snell Roundhand');
      textStyle(NORMAL);
      textSize(40);
      textAlign(LEFT, BASELINE);
      text('Hana Fujimoto', 318, 710);
      drawingContext.restore();
      const g = window; // the moving parts are brushed straight onto the canvas
      const rnd = makeRng(5); // the same brush marks every frame, so nothing shimmers

      // the koi: a shadow under the water that bolts when a stone is struck
      const k = this.koi;
      k.x -= 0.6 + 9 * k.fright;
      k.fright *= 0.9;
      const ky = 704 + sin(M.frame * 0.08) * 3;
      noStroke();
      fill(200, 64, 42, 120);
      ellipse(k.x, ky, 44, 13);
      triangle(k.x + 20, ky, k.x + 38, ky - 8 + sin(M.frame * 0.5) * 4, k.x + 38, ky + 8 + sin(M.frame * 0.5) * 4);

      // stepping stones
      for (const st of this.stones) {
        const w = st.bounds.max.x - st.bounds.min.x;
        fill(40, 38, 34, 235);
        ellipse(st.position.x, st.position.y + 2, w + 6, 40);
        rect(st.bounds.min.x, st.bounds.min.y, w, 22, 11);
        fill(239, 233, 218, 50);
        ellipse(st.position.x - 10, st.bounds.min.y + 7, w * 0.55, 6);
      }

      // ripples
      noFill();
      for (const r of this.rings) {
        const t = (M.frame - r.born) / 34;
        if (t < 0 || t > 1) continue;
        stroke(34, 32, 28, 130 * (1 - t));
        strokeWeight(1.6 * (1 - t) + 0.4);
        ellipse(r.x, r.y, (40 + 200 * t) * r.size, (8 + 30 * t) * r.size);
      }
      this.rings = this.rings.filter((r) => M.frame - r.born < 34);
      noStroke();

      // the tipper: one length of bamboo, turning on its pivot
      const t = L.tipper;
      push();
      translate(this.tipper.position.x, this.tipper.position.y);
      rotate(this.tipper.angle);
      this.bamboo(g, rnd, -t.len / 2, 2, t.len / 2, 2, 15, 36);
      pop();
      if (M.frame - this.tokAt < 12) {
        // the knock, drawn as a few short flicks
        const f = (M.frame - this.tokAt) / 12;
        stroke(34, 32, 28, 200 * (1 - f));
        strokeWeight(3);
        const kx = t.x - t.len / 2 + 6;
        const ky2 = t.y + 22;
        for (const a of [-2.6, -2.0, -1.4]) line(kx + cos(a) * (16 + 20 * f), ky2 + sin(a) * (16 + 20 * f), kx + cos(a) * (30 + 26 * f), ky2 + sin(a) * (30 + 26 * f));
        noStroke();
      }

      // the temple bell
      const bl = this.bell;
      const ring = constrain(1 - (M.frame - this.rung) / 40, 0, 1);
      push();
      translate(L.bell.x, L.bell.top);
      rotate(bl.angle);
      stroke(C.ink);
      strokeWeight(2.5);
      line(0, 0, 0, bl.len - 62);
      noStroke();
      fill(34, 32, 28, 235);
      beginShape();
      vertex(-10, bl.len - 64);
      vertex(10, bl.len - 64);
      bezierVertex(22, bl.len - 56, 22, bl.len - 20, 28, bl.len);
      vertex(-28, bl.len);
      bezierVertex(-22, bl.len - 20, -22, bl.len - 56, -10, bl.len - 64);
      endShape(CLOSE);
      fill(239, 233, 218, 70);
      rect(-21, bl.len - 22, 42, 3);
      rect(-9, bl.len - 54, 3, 26, 2);
      pop();
      if (ring > 0) {
        noFill();
        for (let j = 0; j < 3; j++) {
          const rr = 60 + (1 - ring) * 260 + j * 36;
          stroke(34, 32, 28, 90 * ring);
          strokeWeight(1.5);
          arc(bl.position.x, bl.position.y + 20, rr, rr, PI * 1.1, PI * 1.9);
        }
        noStroke();
      }

      // bamboo leaves shaken loose
      for (const lf of this.leaves) {
        lf.x += lf.vx + sin(M.frame * 0.1 + lf.a) * 0.8;
        lf.y += 1.6;
        lf.a += lf.spin;
        lf.life -= 0.012;
        this.leaf(g, lf.x, lf.y, lf.a, 20, 34, 200 * min(1, lf.life * 3));
      }
      this.leaves = this.leaves.filter((lf) => lf.life > 0 && lf.y < S.H);

      // mist drifting across the middle distance
      for (let i = 0; i < 7; i++) {
        const x = ((i * 260 + M.frame * 0.5) % (S.W + 500)) - 250;
        fill(239, 233, 218, 42);
        ellipse(x, 372 + (i % 3) * 16, 420, 44);
        ellipse(x + 90, 384 + (i % 3) * 16, 300, 30);
      }

      // the ball's shadow, as a small pool of pale ink
      if (M.state === 'run' && M.ballVisible) {
        fill(34, 32, 28, 34);
        ellipse(M.x + 5, M.y + 21, 40, 9);
      }
    },
  });
}
