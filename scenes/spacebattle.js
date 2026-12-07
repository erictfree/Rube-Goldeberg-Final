/* SPACEBATTLE — "Wrong Place, Wrong Parsec"
 * The ball is thrown into the middle of an alien fleet battle and ricochets off a moon, saucers,
 * laser gates, a ringed planet, a star, the mothership and an asteroid before the flagship's deck
 * carries it out. Fictional student: Naomi Brandt, whose name is lettered on the flagship's hull.
 *
 * How the ball is steered: every target is a sensor. When the ball touches the one it is due to hit,
 * hit() works out the throw that reaches the next target (aimAt) and kicks the ball with it.
 * The fighters, bolts and explosions in the background never touch the ball.
 */
{
  const G = 1000 / 3600; // gravity, in pixels per (1/60 s) squared

  // Tune the layout here. T is the flight time to reach that target, in 1/60 s.
  const L = {
    targets: [
      { kind: 'moon', x: 235, y: 280, r: 46 },
      { kind: 'saucer', x: 480, y: 180, r: 48, T: 58, rgb: '125,255,176' },
      { kind: 'laser', a: [590, 430], b: [730, 370], T: 52, rgb: '255,61,110' },
      { kind: 'ringed', x: 400, y: 535, r: 58, T: 58 },
      { kind: 'sun', x: 800, y: 160, r: 46, T: 70 },
      { kind: 'mother', x: 1030, y: 360, r: 72, T: 54, rgb: '200,140,255' },
      { kind: 'saucer', x: 1120, y: 170, r: 44, T: 56, rgb: '255,209,102' },
      { kind: 'laser', a: [790, 480], b: [930, 540], T: 62, rgb: '92,242,255' },
      { kind: 'asteroid', x: 640, y: 590, r: 30, T: 50 },
    ],
    land: { x: 1060, y: 662, T: 40 }, // the last throw comes down on the flagship's deck
    deck: [30, 655, 1196, 700],
    turrets: [150, 330, 520, 760, 900],
    name: 'NAOMI BRANDT',
    notes: [60, 64, 67, 72, 69, 76, 79, 84, 72],
  };
  for (const t of L.targets) {
    if (t.kind === 'laser') {
      t.x = (t.a[0] + t.b[0]) / 2;
      t.y = (t.a[1] + t.b[1]) / 2;
    }
  }

  const C = { void: '#07041a', ink: '#0b0620', hull: '#2a2f4a', hullLit: '#4b5380', glass: '#9be7ff' };

  // a tiny random generator of our own, so cached art never disturbs p5's seeded random()
  function makeRng(seed) {
    let s = seed >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }
  // the same number every time for the same n: used for background action
  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  function glow(x, y, r, rgb, a) {
    const g = drawingContext.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    const before = drawingContext.fillStyle;
    drawingContext.fillStyle = g;
    drawingContext.fillRect(x - r, y - r, r * 2, r * 2);
    drawingContext.fillStyle = before; // leave p5's own fill colour as it was
  }
  // Fill the next shapes with a canvas gradient. fill() first, because an earlier noFill() would
  // otherwise leave them empty, and with an odd colour so p5 notices the next real fill().
  function gradientFill(g) {
    fill(1, 2, 3);
    drawingContext.fillStyle = g;
  }

  registerScene({
    name: 'spacebattle',
    seed: 77,
    voice: 'bell',
    pipe: { line: '#6fe9ff', weight: 3 },
    ball: { outline: C.ink },

    // ------------------------------------------------------------------ physics
    build(M) {
      this.next = 0;
      this.pulse = L.targets.map(() => 0);
      this.sparks = [];
      this.rings = [];
      this.bolts = [];
      this.trail = [];
      this.flash = 0;
      this.beam = null;
      this.landed = -1;

      L.targets.forEach((t, i) => {
        let body;
        if (t.kind === 'laser') {
          const len = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]);
          body = Bodies.rectangle(t.x, t.y, len, 10, {
            isStatic: true, isSensor: true, angle: Math.atan2(t.b[1] - t.a[1], t.b[0] - t.a[0]),
          });
        } else {
          body = Bodies.circle(t.x, t.y, t.r, { isStatic: true, isSensor: true });
        }
        body.label = 'target';
        body.idx = i;
        M.add(body);
      });

      const d = L.deck;
      M.wall(d[0], d[1], d[2], d[3], { label: 'deck', thickness: 14 });
      M.wall(d[0], d[1] - 200, d[0], d[1], { label: 'deck' });

      this.backdrop = this.paintBackdrop();
    },

    /* The throw that carries the ball from where it is to (x, y) in about T sixtieths of a second.
     * If that throw would cut through the body it is leaving, it tries a higher, slower one. */
    aimAt(M, from, x, y, T) {
      const p = M.ball.position;
      let best = null;
      for (let extra = 0; extra <= 48; extra += 4) {
        const t = T + extra;
        const v = { x: (x - p.x) / t, y: (y - p.y) / t - 0.5 * G * t };
        if (!best) best = v;
        if (!from || from.kind === 'laser') return v;
        let clear = true;
        for (let k = 2; k <= 30; k += 2) {
          const px = p.x + v.x * k;
          const py = p.y + v.y * k + 0.5 * G * k * k;
          if (Math.hypot(px - from.x, py - from.y) < from.r + SPEC.BALL_R - 3) { clear = false; break; }
        }
        if (clear) return v;
      }
      return best;
    },

    hit(M, h) {
      const b = h.body;
      if (b.label === 'target' && b.idx === this.next) {
        const t = L.targets[b.idx];
        const to = L.targets[b.idx + 1] || L.land;
        const v = this.aimAt(M, t, to.x, to.y, to.T);
        M.kick(v.x, v.y);
        this.next++;
        this.pulse[b.idx] = 1;
        this.flash = t.kind === 'sun' || t.kind === 'mother' ? 0.5 : 0.25;
        const p = M.ball.position;
        const rgb = t.rgb || (t.kind === 'sun' ? '255,220,120' : t.kind === 'ringed' ? '255,170,120' : '210,220,255');
        this.burst(p.x, p.y, rgb, t.kind === 'laser' ? 26 : 18);
        if (t.kind === 'saucer' || t.kind === 'mother') this.beam = { x: t.x, y: t.y, frame: M.frame, rgb };

        const n = L.notes[b.idx];
        if (t.kind === 'laser') {
          M.note(n + 12, 0.45, 'pluck');
          M.note(n + 19, 0.3, 'pluck');
          M.note(36, 0.35, 'whoosh');
        } else if (t.kind === 'sun' || t.kind === 'mother') {
          M.note(n, 0.6, 'bell');
          M.note(n - 12, 0.5, 'thunk');
        } else {
          M.note(n, 0.55, 'bell');
        }
      } else if (b.label === 'deck' && this.landed < 0) {
        this.landed = M.frame;
        this.burst(h.x, h.y, '120,240,255', 14);
        M.note(48, 0.5, 'thunk');
        M.note(84, 0.3, 'pluck');
      }
    },

    burst(x, y, rgb, count) {
      this.rings.push({ x, y, age: 0, rgb });
      for (let i = 0; i < count; i++) {
        const a = random(TWO_PI);
        const s = random(3, 11);
        this.sparks.push({ x, y, vx: cos(a) * s, vy: sin(a) * s, life: 1, rgb });
      }
    },

    // ------------------------------------------------------------------ drawing
    draw(M) {
      const f = M.frame;
      image(this.backdrop, 0, 0);
      this.drawStars(f);
      this.drawFleets(f);

      // the targets, back to front
      L.targets.forEach((t, i) => {
        this.pulse[i] *= 0.86;
        const p = this.pulse[i];
        if (t.kind === 'moon') this.drawMoon(t, p);
        else if (t.kind === 'saucer') this.drawSaucer(M, t, p, i);
        else if (t.kind === 'laser') this.drawLaser(t, p, f, i);
        else if (t.kind === 'ringed') this.drawRinged(t, p, f);
        else if (t.kind === 'sun') this.drawSun(t, p, f);
        else if (t.kind === 'mother') this.drawMother(M, t, p, f);
        else if (t.kind === 'asteroid') this.drawAsteroid(t, p, f);
      });

      this.drawDeck(M, f);
      this.drawBolts(M, f);
      this.drawEffects(M, f);

      if (this.flash > 0.02) {
        noStroke();
        fill(255, 255, 255, this.flash * 160);
        rect(0, 0, SPEC.W, SPEC.H);
        this.flash *= 0.7;
      }
    },

    paintBackdrop() {
      const g = createGraphics(SPEC.W, SPEC.H);
      const r = makeRng(9041);
      const ctx = g.drawingContext;
      const sky = ctx.createLinearGradient(0, 0, SPEC.W, SPEC.H);
      sky.addColorStop(0, '#0a0524');
      sky.addColorStop(0.5, '#120a3a');
      sky.addColorStop(1, '#03020d');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, SPEC.W, SPEC.H);
      // nebula: soft clouds laid on top of each other
      const clouds = ['120,60,220', '230,60,150', '40,150,230', '60,220,190'];
      for (let i = 0; i < 46; i++) {
        const x = r() * SPEC.W, y = r() * SPEC.H, rad = 90 + r() * 220;
        const c = clouds[Math.floor(r() * clouds.length)];
        const gr = ctx.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, `rgba(${c},${0.05 + r() * 0.08})`);
        gr.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = gr;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      g.noStroke();
      for (let i = 0; i < 520; i++) {
        const b = 120 + r() * 135;
        g.fill(b, b, 255, 90 + r() * 165);
        const s = r() < 0.92 ? 1 + r() * 1.4 : 2.4 + r() * 1.6;
        g.circle(r() * SPEC.W, r() * SPEC.H, s);
      }
      // a far galaxy
      g.push();
      g.translate(1010, 610);
      g.rotate(-0.5);
      for (let i = 0; i < 260; i++) {
        const a = r() * 12, d = a * 7 + r() * 8;
        g.fill(200, 190, 255, 120 - a * 8);
        g.circle(Math.cos(a) * d, Math.sin(a) * d * 0.45, 1 + r() * 1.5);
      }
      g.pop();
      return g;
    },

    // stars that twinkle, and arrive as streaks while the ball drops out of hyperspace
    drawStars(f) {
      const warp = max(0, 14 - f);
      for (let i = 0; i < 70; i++) {
        const x = hash(i * 3.1) * SPEC.W, y = hash(i * 7.7 + 2) * SPEC.H;
        const tw = 0.5 + 0.5 * sin(f * (0.12 + hash(i) * 0.25) + i);
        stroke(220, 230, 255, 90 + tw * 165);
        strokeWeight(1 + tw * 1.8);
        if (warp > 0) line(x, y, x + warp * (10 + hash(i + 50) * 22), y);
        else point(x, y);
      }
      // a comet crossing every so often
      const k = floor(f / 70), a = f % 70;
      if (a < 22) {
        const x0 = hash(k * 13.3) * 900 + 100, y0 = hash(k * 5.9) * 200 + 20;
        const x = x0 + a * 16, y = y0 + a * 7;
        stroke(255, 255, 255, 200 - a * 9);
        strokeWeight(2);
        line(x, y, x - 46, y - 20);
      }
    },

    // two fleets of fighters crossing behind everything, shooting as they go, with the odd explosion
    drawFleets(f) {
      const span = SPEC.W + 240;
      for (let i = 0; i < 16; i++) {
        const dir = i % 2 ? -1 : 1;
        const speed = 5 + hash(i * 2.3) * 9;
        const y = 60 + hash(i * 9.1) * 540 + sin(f * 0.07 + i) * 14;
        const sc = 0.45 + hash(i * 4.7) * 0.5;
        const at = (frame) => {
          const u = (hash(i * 6.5) * span + frame * speed) % span;
          return dir > 0 ? u - 120 : SPEC.W + 120 - u;
        };
        const x = at(f);
        const rgb = dir > 0 ? '110,255,170' : '255,90,200';
        // its bolt: fired every `period` frames, flying ahead of it
        const period = 13 + floor(hash(i * 8.8) * 12), off = floor(hash(i) * period);
        const age = (f + off) % period;
        if (age < 9) {
          const bx = at(f - age) + dir * (26 * sc + age * 42);
          stroke(`rgba(${rgb},${0.9 - age * 0.09})`);
          strokeWeight(3 * sc + 1);
          line(bx, y, bx - dir * 30 * sc, y);
          stroke(255, 255, 255, 200 - age * 20);
          strokeWeight(1);
          line(bx, y, bx - dir * 16 * sc, y);
        }
        push();
        translate(x, y);
        scale(dir * sc, sc);
        noStroke();
        glow(-22, 0, 20, dir > 0 ? '120,255,220' : '255,150,90', 0.8); // engine
        fill(dir > 0 ? '#2f6b57' : '#6b2f5d');
        triangle(26, 0, -18, -15, -18, 15);
        fill(dir > 0 ? '#8dffc4' : '#ff9be0');
        triangle(26, 0, -8, -5, -8, 5);
        fill(C.ink);
        triangle(-18, -15, -30, -22, -14, -6);
        triangle(-18, 15, -30, 22, -14, 6);
        pop();
      }
      // explosions among the fleets
      for (let lane = 0; lane < 2; lane++) {
        const period = 19 + lane * 8;
        const k = floor((f + lane * 7) / period), a = (f + lane * 7) % period;
        if (a < 13) {
          const x = 80 + hash(k * 3.7 + lane * 40) * 1120, y = 50 + hash(k * 11.3 + lane * 9) * 520;
          const u = a / 13;
          noStroke();
          glow(x, y, 26 + u * 46, lane ? '255,120,220' : '255,200,90', 0.8 * (1 - u));
          noFill();
          stroke(255, 240, 200, 220 * (1 - u));
          strokeWeight(2.5 * (1 - u) + 0.5);
          circle(x, y, 12 + u * 70);
          for (let j = 0; j < 7; j++) {
            const an = hash(k * 2.1 + j) * TWO_PI, dd = u * (24 + hash(j + k) * 40);
            point(x + cos(an) * dd, y + sin(an) * dd);
          }
        }
      }
    },

    drawMoon(t, p) {
      push();
      translate(t.x, t.y);
      scale(1 + p * 0.07);
      noStroke();
      glow(0, 0, t.r * 1.7, '170,190,255', 0.25 + p * 0.5);
      const ctx = drawingContext;
      const g = ctx.createRadialGradient(-16, -18, 4, 0, 0, t.r);
      g.addColorStop(0, '#f2f3ff');
      g.addColorStop(0.7, '#9a9fc4');
      g.addColorStop(1, '#4a4d78');
      gradientFill(g);
      circle(0, 0, t.r * 2);
      fill(70, 74, 120, 150);
      for (const c of [[-14, -8, 16], [12, 14, 20], [16, -20, 10], [-20, 20, 9], [2, -2, 7]]) {
        ellipse(c[0], c[1], c[2], c[2] * 0.8);
        fill(70, 74, 120, 150);
      }
      stroke(C.ink);
      strokeWeight(2.5);
      noFill();
      circle(0, 0, t.r * 2);
      pop();
    },

    drawSaucer(M, t, p, i) {
      const f = M.frame;
      push();
      translate(t.x, t.y + sin(f * 0.16 + i) * 3);
      rotate(sin(f * 0.11 + i * 2) * 0.05 + p * 0.25);
      const r = t.r;
      noStroke();
      glow(0, r * 0.45, r * 1.1, t.rgb, 0.3); // the glow underneath
      // glass dome and its pilot, who watches the ball
      stroke(C.ink);
      strokeWeight(2.5);
      fill(155, 231, 255, 120);
      arc(0, 2, r * 1.15, r * 1.5, PI, TWO_PI, CHORD);
      noStroke();
      fill('#7be38a');
      ellipse(0, -r * 0.2, r * 0.42, r * 0.5);
      const look = atan2(M.y - t.y, M.x - t.x);
      fill(C.ink);
      ellipse(-r * 0.09 + cos(look) * 2, -r * 0.24 + sin(look) * 2, r * 0.11, r * 0.16);
      ellipse(r * 0.09 + cos(look) * 2, -r * 0.24 + sin(look) * 2, r * 0.11, r * 0.16);
      // the disc
      stroke(C.ink);
      strokeWeight(2.5);
      fill('#59618f');
      ellipse(0, r * 0.12, r * 2, r * 0.62);
      fill('#8a93c9');
      ellipse(0, r * 0.03, r * 1.5, r * 0.3);
      noStroke();
      for (let k = 0; k < 7; k++) {
        const on = (k + floor(f / 3)) % 7 < 2;
        fill(on ? `rgb(${t.rgb})` : '#2a2f4a');
        circle(-r * 0.78 + k * r * 0.26, r * 0.2, 7);
      }
      pop();
      // its shield lights up when the ball bounces off it
      if (p > 0.04) {
        noFill();
        stroke(`rgba(${t.rgb},${p})`);
        strokeWeight(3 + p * 5);
        circle(t.x, t.y, r * 2 + (1 - p) * 26);
      }
    },

    drawLaser(t, p, f, i) {
      const flick = 0.72 + 0.28 * sin(f * 1.7 + i * 3);
      const a = t.a, b = t.b;
      noFill();
      stroke(`rgba(${t.rgb},${0.18 * flick + p * 0.4})`);
      strokeWeight(22 + p * 30);
      line(a[0], a[1], b[0], b[1]);
      stroke(`rgba(${t.rgb},${0.75 * flick + p * 0.25})`);
      strokeWeight(7 + p * 8);
      line(a[0], a[1], b[0], b[1]);
      stroke(255, 255, 255, 235);
      strokeWeight(2.5);
      line(a[0], a[1], b[0], b[1]);
      // sparks running along the beam
      for (let k = 0; k < 5; k++) {
        const u = (hash(k * 5.3 + i) + f * 0.05) % 1;
        stroke(255, 255, 255, 200);
        strokeWeight(3);
        point(lerp(a[0], b[0], u), lerp(a[1], b[1], u) + sin(f * 2 + k) * 4);
      }
      // the two drones holding it
      for (const e of [a, b]) {
        push();
        translate(e[0], e[1]);
        rotate(f * 0.05 * (e === a ? 1 : -1));
        noStroke();
        glow(0, 0, 30, t.rgb, 0.6);
        stroke(C.ink);
        strokeWeight(2.5);
        fill('#3b4168');
        quad(0, -15, 15, 0, 0, 15, -15, 0);
        fill(`rgb(${t.rgb})`);
        circle(0, 0, 11);
        pop();
      }
    },

    drawRinged(t, p, f) {
      push();
      translate(t.x, t.y);
      rotate(-0.32);
      scale(1 + p * 0.06);
      noStroke();
      glow(0, 0, t.r * 1.8, '255,160,110', 0.22 + p * 0.5);
      // the far half of the rings
      noFill();
      for (let k = 0; k < 3; k++) {
        stroke(255, 214, 170, 150 - k * 30);
        strokeWeight(7 - k * 2);
        arc(0, 0, (t.r + 30 + k * 13) * 2, 44 + k * 10, PI, TWO_PI);
      }
      const ctx = drawingContext;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, t.r, 0, Math.PI * 2);
      ctx.clip();
      noStroke();
      const bands = ['#ff9f6b', '#e8703f', '#ffc48a', '#c9562f', '#ffb27d', '#a8432a', '#ffd1a1'];
      bands.forEach((c, k) => {
        fill(c);
        rect(-t.r, -t.r + k * (t.r * 2 / 7) + sin(f * 0.05 + k) * 2, t.r * 2, t.r * 2 / 7 + 3);
      });
      fill('#a8432a');
      ellipse(((f * 0.8) % (t.r * 4)) - t.r * 2, 8, 38, 16); // a storm drifting round
      fill(0, 0, 30, 90);
      ellipse(t.r * 0.55, t.r * 0.5, t.r * 2, t.r * 2); // the night side
      ctx.restore();
      noFill();
      stroke(C.ink);
      strokeWeight(2.5);
      circle(0, 0, t.r * 2);
      // the near half of the rings
      for (let k = 0; k < 3; k++) {
        stroke(255, 224, 190, 235 - k * 40);
        strokeWeight(7 - k * 2);
        arc(0, 0, (t.r + 30 + k * 13) * 2, 44 + k * 10, 0, PI);
      }
      pop();
    },

    drawSun(t, p, f) {
      noStroke();
      const beat = 1 + 0.05 * sin(f * 0.3) + p * 0.25;
      glow(t.x, t.y, t.r * 3.2 * beat, '255,170,60', 0.45 + p * 0.4);
      glow(t.x, t.y, t.r * 1.9 * beat, '255,235,150', 0.7);
      push();
      translate(t.x, t.y);
      rotate(f * 0.03);
      fill(255, 214, 90, 220);
      for (let k = 0; k < 12; k++) {
        rotate(TWO_PI / 12);
        const len = t.r * (1.32 + 0.14 * sin(f * 0.4 + k * 1.9) + p * 0.5);
        triangle(-8, -t.r * 0.9, 8, -t.r * 0.9, 0, -len);
      }
      pop();
      const ctx = drawingContext;
      const g = ctx.createRadialGradient(t.x - 10, t.y - 12, 3, t.x, t.y, t.r);
      g.addColorStop(0, '#fffbe0');
      g.addColorStop(0.6, '#ffd24a');
      g.addColorStop(1, '#ff8a2a');
      gradientFill(g);
      stroke(C.ink);
      strokeWeight(2.5);
      circle(t.x, t.y, t.r * 2 * (1 + p * 0.08));
    },

    drawMother(M, t, p, f) {
      push();
      translate(t.x, t.y + sin(f * 0.09) * 2);
      const r = t.r;
      noStroke();
      glow(0, 46, 150, t.rgb, 0.25 + p * 0.4);
      // tractor beam flickering underneath
      fill(200, 140, 255, 26 + 18 * sin(f * 0.8));
      quad(-34, 70, 34, 70, 80, 250, -80, 250);
      // the hull disc
      stroke(C.ink);
      strokeWeight(3);
      fill(C.hull);
      ellipse(0, 44, 250, 70);
      fill(C.hullLit);
      ellipse(0, 34, 210, 44);
      noStroke();
      for (let k = 0; k < 11; k++) {
        const on = (k + floor(f / 2)) % 4 === 0;
        fill(on ? '#fff3a8' : '#6b4fa8');
        circle(-100 + k * 20, 52 - Math.abs(k - 5) * 1.6, 8);
      }
      // the great dome, with the crew crowding the glass
      stroke(C.ink);
      strokeWeight(3);
      fill(155, 231, 255, 95 + p * 120);
      arc(0, 30, r * 2, r * 2.05, PI, TWO_PI, CHORD);
      noStroke();
      const look = atan2(M.y - t.y, M.x - t.x);
      for (let k = 0; k < 3; k++) {
        const ax = -34 + k * 34, ay = 6 - (k === 1 ? 12 : 0) + sin(f * 0.25 + k) * 2;
        fill(k === 1 ? '#9be36a' : '#6fd08a');
        ellipse(ax, ay, 26, 32);
        fill(C.ink);
        ellipse(ax - 5 + cos(look) * 2, ay - 3 + sin(look) * 2, 6, 9);
        ellipse(ax + 5 + cos(look) * 2, ay - 3 + sin(look) * 2, 6, 9);
      }
      stroke(255, 255, 255, 130);
      strokeWeight(3);
      noFill();
      arc(-8, 24, r * 1.5, r * 1.6, PI + 0.5, PI + 1.3);
      pop();
      if (p > 0.04) {
        noFill();
        stroke(`rgba(${t.rgb},${p})`);
        strokeWeight(4 + p * 6);
        arc(t.x, t.y + 30, r * 2 + (1 - p) * 34, r * 2.05 + (1 - p) * 34, PI, TWO_PI);
      }
    },

    drawAsteroid(t, p, f) {
      push();
      translate(t.x, t.y);
      rotate(f * 0.035 + p * 2);
      stroke(C.ink);
      strokeWeight(2.5);
      fill('#7a6f8f');
      beginShape();
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TWO_PI, d = t.r * (0.82 + hash(k * 3.3) * 0.3);
        vertex(cos(a) * d, sin(a) * d);
      }
      endShape(CLOSE);
      noStroke();
      fill('#4f4763');
      circle(-8, -4, 11);
      circle(9, 8, 8);
      circle(6, -12, 6);
      pop();
    },

    // the flagship along the bottom: its deck is the ramp that carries the ball out
    drawDeck(M, f) {
      const d = L.deck;
      stroke(C.ink);
      strokeWeight(3);
      fill(C.hull);
      beginShape();
      vertex(d[0] - 40, d[1] - 6);
      vertex(d[2] + 90, d[3] - 4);
      vertex(d[2] + 90, SPEC.H + 10);
      vertex(d[0] - 40, SPEC.H + 10);
      endShape(CLOSE);
      stroke(C.hullLit);
      strokeWeight(2);
      for (let x = 90; x < 1200; x += 74) line(x, lerp(d[1], d[3], (x - d[0]) / (d[2] - d[0])) + 6, x - 14, SPEC.H);
      // running lights chase toward the lift
      noStroke();
      for (let k = 0; k < 30; k++) {
        const x = 50 + k * 39, y = lerp(d[1], d[3], (x - d[0]) / (d[2] - d[0])) + 1;
        const on = (k - floor(f / 2)) % 6 === 0;
        fill(on ? '#6fe9ff' : '#39406a');
        circle(x, y, on ? 7 : 5);
      }
      // the captain's name, stencilled on the hull and lit one letter at a time
      textFont('Menlo');
      textStyle(BOLD);
      textAlign(LEFT, CENTER);
      textSize(13);
      fill(150, 160, 210);
      text('FLAGSHIP · CAPT.', 150, 704);
      textSize(22);
      const shown = constrain(floor((f - 8) / 2), 0, L.name.length);
      for (let k = 0; k < L.name.length; k++) {
        const lit = k < shown;
        const hot = k === shown - 1 && shown < L.name.length;
        fill(hot ? '#ffffff' : lit ? '#6fe9ff' : '#39406a');
        text(L.name[k], 292 + k * 15, 703);
      }
      textStyle(NORMAL);
      // turrets that track the ball and keep missing it
      for (const x of L.turrets) {
        const y = lerp(d[1], d[3], (x - d[0]) / (d[2] - d[0])) - 8;
        const a = atan2(M.y - y, M.x - x);
        const aim = constrain(a, -PI + 0.25, -0.25);
        stroke(C.ink);
        strokeWeight(2.5);
        push();
        translate(x, y);
        rotate(aim);
        fill('#8a93c9');
        rect(0, -4, 30, 8, 2);
        pop();
        fill(C.hullLit);
        arc(x, y + 4, 34, 30, PI, TWO_PI, CHORD);
        if (M.state === 'run' && (f + floor(x)) % 17 === 0 && M.y < y - 60) {
          this.bolts.push({ x: x + cos(aim) * 30, y: y + sin(aim) * 30, vx: cos(aim) * 30, vy: sin(aim) * 30, age: 0 });
        }
      }
    },

    drawBolts(M, f) {
      for (const b of this.bolts) {
        stroke(255, 80, 80, 230 - b.age * 16);
        strokeWeight(4);
        line(b.x, b.y, b.x - b.vx * 0.9, b.y - b.vy * 0.9);
        stroke(255, 240, 220, 240 - b.age * 16);
        strokeWeight(1.5);
        line(b.x, b.y, b.x - b.vx * 0.6, b.y - b.vy * 0.6);
        b.x += b.vx;
        b.y += b.vy;
        b.age++;
      }
      this.bolts = this.bolts.filter((b) => b.age < 14);
    },

    drawEffects(M, f) {
      // the shot that sends the ball on its way
      if (this.beam && f - this.beam.frame < 6) {
        const a = 1 - (f - this.beam.frame) / 6;
        stroke(`rgba(${this.beam.rgb},${a})`);
        strokeWeight(9 * a + 2);
        line(this.beam.x, this.beam.y, M.x, M.y);
        stroke(255, 255, 255, 255 * a);
        strokeWeight(2);
        line(this.beam.x, this.beam.y, M.x, M.y);
      }
      noFill();
      for (const r of this.rings) {
        const u = r.age / 12;
        stroke(`rgba(${r.rgb},${1 - u})`);
        strokeWeight(6 * (1 - u) + 1);
        circle(r.x, r.y, 30 + u * 150);
        stroke(255, 255, 255, 255 * (1 - u));
        strokeWeight(2);
        circle(r.x, r.y, 16 + u * 90);
        r.age++;
      }
      this.rings = this.rings.filter((r) => r.age < 12);
      for (const s of this.sparks) {
        stroke(`rgba(${s.rgb},${s.life})`);
        strokeWeight(3.5 * s.life + 0.5);
        line(s.x, s.y, s.x - s.vx * 1.4, s.y - s.vy * 1.4);
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.93;
        s.vy *= 0.93;
        s.life -= 0.07;
      }
      this.sparks = this.sparks.filter((s) => s.life > 0);

      // the ball's comet tail
      if (M.state === 'run') {
        this.trail.push({ x: M.x, y: M.y });
        if (this.trail.length > 12) this.trail.shift();
      } else {
        this.trail.shift();
      }
      noStroke();
      this.trail.forEach((q, k) => {
        const u = (k + 1) / 12;
        fill(255, 150 + u * 60, 90, u * 110);
        circle(q.x, q.y, 8 + u * 24);
      });
    },

    cleanup() {
      if (this.backdrop) this.backdrop.remove();
      this.backdrop = null;
    },
  });
}
