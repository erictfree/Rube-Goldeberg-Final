/* GLASS — Eric Freeman — "Museum of Glass"
 * A dark gallery of glass: the ball crosses a slab, a prism, a rippled tube and
 * a great lens, and every piece throws light that swings round as the ball goes by.
 */
{
  // ---------- layout: the numbers to tune (read them off the debug view) ----------
  const L = {
    slab: [40, 172, 700, 225],
    prism: { x: 880, top: 150, bottom: 370, w: 130 }, // its upright face turns the ball back
    tube: { from: [860, 372], to: [390, 440], segs: 13, wave: 8, humps: 3 },
    lens: { x: 236, y: 452, r: 66 },
    ramp: [196, 560, 430, 640], // the steep pane under the lens, to get the ball moving again
    floor: [430, 640, 1190, 700],
    crystals: [{ x: 560, top: 510 }, { x: 760, top: 540 }, { x: 960, top: 570 }],
  };

  const SPOT = { x: 640, y: -200 }; // the gallery's spotlight, above the frame
  const RAINBOW = ['#ff4d4d', '#ff9a3d', '#ffe14d', '#5dea7a', '#4dc3ff', '#6a6bff', '#b06bff'];

  registerScene({
    name: 'glass',
    voice: 'bell',
    seed: 1851,
    pipe: { line: '#cfe8ff', weight: 2 },

    build(M) {
      this.pulses = []; // light running along the glass from each impact
      this.sparks = [];
      this.flare = 0; // how hard the prism is throwing its spectrum
      this.glow = [0, 0, 0]; // each crystal's ring
      this.lensGlow = 0;
      this.slabs = [L.slab, L.floor, L.ramp];
      M.wall(...L.slab, { label: 'slab' }).seg0 = 0;
      M.wall(...L.floor, { label: 'slab' }).seg0 = 1;
      M.wall(...L.ramp, { label: 'slab' }).seg0 = 2;
      const p = L.prism;
      this.prism = M.add(Bodies.fromVertices(0, 0, [[{ x: p.x, y: p.top }, { x: p.x + p.w, y: p.bottom }, { x: p.x, y: p.bottom }]], { isStatic: true, label: 'prism' }));
      Body.setPosition(this.prism, { x: p.x + p.w / 3, y: p.top + ((p.bottom - p.top) * 2) / 3 });

      const t = L.tube;
      this.spine = [];
      for (let i = 0; i <= t.segs; i++) {
        const k = i / t.segs;
        this.spine.push({ x: lerp(t.from[0], t.to[0], k), y: lerp(t.from[1], t.to[1], k) + t.wave * sin(k * t.humps * TWO_PI) });
      }
      for (let i = 0; i < t.segs; i++) {
        const a = this.spine[i];
        const b = this.spine[i + 1];
        M.wall(a.x, a.y, b.x, b.y, { thickness: 14, label: 'tube' }).idx = i;
      }
      this.lens = M.add(Bodies.circle(L.lens.x, L.lens.y, L.lens.r, { isStatic: true, label: 'lens' }));

      const topF = (x) => map(x, L.floor[0], L.floor[2], L.floor[1], L.floor[3]) - 6;
      this.crystals = L.crystals.map((c, i) => {
        const len = topF(c.x) - c.top - 10;
        const b = Bodies.rectangle(c.x, c.top + len / 2, 10, len, { density: 0.0003, frictionAir: 0.008, collisionFilter: M.ballOnly, label: 'crystal' });
        b.len = len;
        b.idx = i;
        M.add(b);
        M.pin(b, c.x, c.top);
        return b;
      });
      if (!this.bg) this.paint(); // the gallery is the same every run, so paint it once
    },

    // ---------------------------------------------------------------- reactions
    hit(M, h) {
      const b = h.body;
      const power = constrain(h.speed / 10, 0.12, 1); // 0.12 = a touch, 1 = a hard strike
      if (b.label === 'slab') {
        M.note(b.seg0 ? 72 : 79, 0.2 + 0.4 * power, 'bell');
        this.pulses.push({ seg: this.slabs[b.seg0], x: h.x, born: M.frame, power });
      } else if (b.label === 'prism') {
        M.note(96, 0.3 + 0.4 * power, 'bell');
        M.note(67, 0.2 + 0.3 * power, 'whoosh');
        this.flare = 0.5 + power;
      } else if (b.label === 'tube') {
        M.note(84 - (b.idx % 5) * 2, 0.15 + 0.35 * power, 'pluck');
      } else if (b.label === 'lens') {
        M.note(60, 0.4 + 0.5 * power, 'bell');
        M.note(67, 0.25, 'bell');
        this.lensGlow = 0.5 + power;
      } else if (b.label === 'crystal') {
        M.note([84, 88, 91][b.idx], 0.3 + 0.4 * power, 'bell');
        this.glow[b.idx] = 0.5 + power;
      } else return;
      for (let i = 0; i < 2 + floor(8 * power); i++) {
        const a = random(TWO_PI);
        this.sparks.push({ x: h.x, y: h.y, vx: cos(a) * random(1, 6) * power, vy: sin(a) * random(1, 6) * power, life: 1, col: random(RAINBOW) });
      }
    },

    // ------------------------------------------------------------------ drawing
    paint() {
      const S = SPEC;
      const g = (this.bg = createGraphics(S.W, S.H));
      g.pixelDensity(1);
      g.background('#06070b');
      const ctx = g.drawingContext;
      // three pools of light on the back wall, and a polished floor
      for (const [x, y, r] of [[300, 260, 520], [760, 300, 560], [1100, 420, 420]]) {
        const pool = ctx.createRadialGradient(x, y, 10, x, y, r);
        pool.addColorStop(0, 'rgba(70,90,130,0.30)');
        pool.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pool;
        ctx.fillRect(0, 0, S.W, S.H);
      }
      const fl = ctx.createLinearGradient(0, 640, 0, S.H);
      fl.addColorStop(0, 'rgba(120,150,200,0)');
      fl.addColorStop(1, 'rgba(120,150,200,0.16)');
      ctx.fillStyle = fl;
      ctx.fillRect(0, 640, S.W, S.H - 640);
      // the artist's placard
      g.noStroke();
      g.fill(238, 241, 248, 235);
      g.rect(1016, 392, 172, 74, 3);
      g.fill(20);
      g.textFont('Helvetica');
      g.textStyle(BOLD);
      g.textSize(17);
      g.text('ISABEL MOREAU', 1028, 416);
      g.textStyle(NORMAL);
      g.textSize(11);
      g.fill(70);
      g.text('b. 2005', 1028, 432);
      g.text('Glass, light, one ball. 2026', 1028, 446);
      g.textStyle(ITALIC);
      g.text('Please do not touch.', 1028, 459);
      g.textStyle(NORMAL);

      // the little museum labels
      g.noStroke();
      g.textFont('Helvetica');
      g.textSize(9);
      for (const [x, y, t] of [[1030, 300, 'PRISM'], [120, 560, 'LENS'], [620, 300, 'RIPPLED TUBE']]) {
        g.fill(230, 235, 245, 200);
        g.rect(x, y, 74, 26, 2);
        g.fill(30);
        g.text(t, x + 6, y + 11);
        g.fill(120);
        g.text('glass', x + 6, y + 21);
      }
    },

    // a soft patch of light, added on top of whatever is there
    patch(x, y, w, h, col, alpha, angle = 0) {
      const ctx = drawingContext;
      push();
      translate(x, y);
      rotate(angle);
      scale(1, h / w);
      const c = color(col);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w / 2);
      g.addColorStop(0, `rgba(${red(c)},${green(c)},${blue(c)},${alpha})`);
      g.addColorStop(1, `rgba(${red(c)},${green(c)},${blue(c)},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, w / 2, 0, TWO_PI);
      ctx.fill();
      pop();
    },

    // A caustic: the bright patch a piece of glass throws on the far side from the light.
    // The ball counts as a light too, so the patches swing round as it goes by.
    caustic(M, x, y, size, strength = 1) {
      const lights = [{ x: SPOT.x, y: SPOT.y, k: 0.35 }];
      if (M.state === 'run' && M.ballVisible) lights.push({ x: M.x, y: M.y, k: constrain(260 / dist(M.x, M.y, x, y), 0, 1.4) });
      for (const l of lights) {
        const d = dist(l.x, l.y, x, y) || 1;
        const ux = (x - l.x) / d;
        const uy = (y - l.y) / d;
        const a = atan2(uy, ux);
        this.patch(x + ux * size * 1.5, y + uy * size * 1.5, size * 2.2, size * 0.7, '#cfe6ff', 0.3 * l.k * strength, a);
        this.patch(x + ux * size * 1.9, y + uy * size * 1.9, size * 0.9, size * 0.3, '#ffffff', 0.55 * l.k * strength, a);
      }
    },

    // a pane or bar of glass: barely there, but with bright edges
    pane(pts, tint = 0.07) {
      noStroke();
      fill(170, 215, 255, 255 * tint);
      beginShape();
      for (const p of pts) vertex(p.x, p.y);
      endShape(CLOSE);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const up = (a.y + b.y) / 2 < pts.reduce((s, p) => s + p.y, 0) / pts.length; // top edges catch the spotlight
        stroke(up ? 'rgba(255,255,255,0.9)' : 'rgba(140,235,215,0.45)');
        strokeWeight(up ? 2 : 1.2);
        line(a.x, a.y, b.x, b.y);
      }
      noStroke();
    },
    bar(seg, th = 12) {
      const a = atan2(seg[3] - seg[1], seg[2] - seg[0]);
      const nx = (-sin(a) * th) / 2;
      const ny = (cos(a) * th) / 2;
      this.pane([
        { x: seg[0] - nx, y: seg[1] - ny },
        { x: seg[2] - nx, y: seg[3] - ny },
        { x: seg[2] + nx, y: seg[3] + ny },
        { x: seg[0] + nx, y: seg[1] + ny },
      ]);
    },

    draw(M) {
      const ctx = drawingContext;
      image(this.bg, 0, 0);
      this.flare *= 0.94;
      this.lensGlow *= 0.92;

      // ---- light first: everything here is added, the way light adds ----
      ctx.globalCompositeOperation = 'lighter';
      const p = L.prism;
      const cx = p.x + p.w / 3;
      const cy = p.top + (p.bottom - p.top) * 0.62;
      // the prism splits the spotlight into a fan of colours; a hit makes it flare and sweep
      const sweep = 0.5 + 0.12 * sin(M.frame * 0.05) + 0.35 * this.flare * sin(M.frame * 0.6);
      RAINBOW.forEach((col, i) => {
        const a = sweep + i * 0.045;
        const len = 330 + 160 * this.flare;
        const c = color(col);
        const g = ctx.createLinearGradient(cx, cy, cx + cos(a) * len, cy + sin(a) * len);
        g.addColorStop(0, `rgba(${red(c)},${green(c)},${blue(c)},${0.3 + 0.5 * min(1, this.flare)})`);
        g.addColorStop(1, `rgba(${red(c)},${green(c)},${blue(c)},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + cos(a - 0.03) * len, cy + sin(a - 0.03) * len);
        ctx.lineTo(cx + cos(a + 0.03) * len, cy + sin(a + 0.03) * len);
        ctx.fill();
      });
      this.caustic(M, L.lens.x, L.lens.y, L.lens.r, 1 + this.lensGlow);
      this.caustic(M, cx, cy, 60, 0.7);
      for (let i = 2; i < this.spine.length; i += 3) this.caustic(M, this.spine[i].x, this.spine[i].y + 10, 26, 0.6);
      for (const c of this.crystals) {
        this.glow[c.idx] *= 0.93;
        const tipX = c.position.x - sin(c.angle) * (c.len / 2);
        const tipY = c.position.y + cos(c.angle) * (c.len / 2);
        this.caustic(M, tipX, tipY - 20, 22, 0.8 + 2 * this.glow[c.idx]);
        // each crystal throws a small rainbow that swings with it
        RAINBOW.forEach((col, k) => this.patch(tipX + 60 + k * 9 + c.angle * 160, tipY + 40 + k * 3, 26, 12, col, 0.1 + 0.5 * this.glow[c.idx], 0.3));
      }
      // light running along the glass from each impact
      for (const u of this.pulses) {
        const t = (M.frame - u.born) / 18;
        if (t > 1) continue;
        for (const dir of [-1, 1]) {
          const x = constrain(u.x + dir * t * 420 * (0.4 + u.power), min(u.seg[0], u.seg[2]), max(u.seg[0], u.seg[2]));
          const y = map(x, u.seg[0], u.seg[2], u.seg[1], u.seg[3]);
          this.patch(x, y, 90, 22, '#ffffff', 0.8 * (1 - t), atan2(u.seg[3] - u.seg[1], u.seg[2] - u.seg[0]));
        }
      }
      this.pulses = this.pulses.filter((u) => M.frame - u.born <= 18);
      if (M.state === 'run' && M.ballVisible) this.patch(M.x, M.y, 150, 150, '#ff8a66', 0.22); // the ball's own glow
      ctx.globalCompositeOperation = 'source-over';

      // ---- then the glass ----
      for (const s of this.slabs) this.bar(s);
      this.pane(this.prism.vertices, 0.1);
      // the rippled tube: its top is what the ball rides on
      noFill();
      for (const [w, col, dy] of [[22, 'rgba(170,215,255,0.10)', 6], [1.6, 'rgba(255,255,255,0.9)', -6], [1.2, 'rgba(140,235,215,0.5)', 18], [3, 'rgba(255,255,255,0.25)', 0]]) {
        stroke(col);
        strokeWeight(w);
        beginShape();
        for (const q of this.spine) vertex(q.x, q.y + dy);
        endShape();
      }
      // the lens
      const ln = L.lens;
      const lg = ctx.createRadialGradient(ln.x - 20, ln.y - 24, 6, ln.x, ln.y, ln.r);
      lg.addColorStop(0, 'rgba(255,255,255,0.20)');
      lg.addColorStop(0.55, 'rgba(170,215,255,0.04)');
      lg.addColorStop(1, `rgba(190,230,255,${0.3 + 0.4 * min(1, this.lensGlow)})`);
      ctx.fillStyle = lg;
      noStroke();
      circle(ln.x, ln.y, ln.r * 2);
      noFill();
      stroke(255, 255, 255, 220);
      strokeWeight(2);
      circle(ln.x, ln.y, ln.r * 2);
      strokeWeight(3);
      arc(ln.x, ln.y, ln.r * 1.6, ln.r * 1.6, PI * 1.1, PI * 1.45);
      stroke(255, 255, 255, 90);
      strokeWeight(2);
      line(ln.x, ln.y + ln.r, ln.x, 568); // its stand
      // the hanging crystals
      for (const c of this.crystals) {
        const top = L.crystals[c.idx];
        stroke(255, 255, 255, 110);
        strokeWeight(1);
        line(top.x, top.top, top.x, top.top - 300);
        push();
        translate(top.x, top.top);
        rotate(c.angle);
        const w = 9;
        this.pane([{ x: 0, y: 0 }, { x: w, y: 14 }, { x: w, y: c.len - 16 }, { x: 0, y: c.len }, { x: -w, y: c.len - 16 }, { x: -w, y: 14 }], 0.1 + 0.4 * min(1, this.glow[c.idx]));
        stroke(255, 255, 255, 150);
        strokeWeight(1);
        line(0, 0, 0, c.len);
        pop();
      }
      // sparks of colour from each impact
      for (const s of this.sparks) {
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.9;
        s.vy *= 0.9;
        s.life -= 0.06;
        const c = color(s.col);
        c.setAlpha(255 * s.life);
        stroke(c);
        strokeWeight(2);
        const r = 5 * s.life;
        line(s.x - r, s.y, s.x + r, s.y);
        line(s.x, s.y - r, s.x, s.y + r);
      }
      this.sparks = this.sparks.filter((s) => s.life > 0);
      noStroke();
    },
  });
}
