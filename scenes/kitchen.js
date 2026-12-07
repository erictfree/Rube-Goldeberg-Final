/* KITCHEN — Eric Freeman — "The Midnight Kitchen"
 * A haunted kitchen in cut paper and moonlight: the ball plays the plate rack,
 * is swallowed by the teapot and spat out, and a ghost flicks it home with a spatula.
 */
{
  // ---------- layout: the numbers to tune (read them off the debug view) ----------
  const L = {
    shelf: [40, 170, 600, 190], // the plate shelf under the pipe
    plates: { first: 130, step: 60, count: 8 },
    pot: { x: 850, y: 410, mouthW: 90, hold: 74, spitFrom: [745, 390], spit: [-6, -3] },
    table: { x: 110, y: 520, w: 590, h: 24 },
    spatula: { x: 180, wait: 30, flick: [11, -12] }, // where the ghost is waiting
    floor: { x: 40, y: 690, w: 1150, h: 40 },
    window: { x: 610, y: 30, w: 180, h: 290 },
    stove: { x: 740, y: 470, w: 260, h: 220 },
    candle: { x: 650 },
  };

  const C = {
    wallTop: '#1c2450',
    wallLow: '#0f1330',
    pattern: '#242e62',
    dark: '#090b1c', // the nearest layer of paper
    wood: '#35285a',
    woodEdge: '#6b5cab',
    glassTop: '#4467c4',
    glassLow: '#1f2f6b',
    moon: '#fdfbe6',
    pale: '#dfe8ff',
    rim: '#7388dc',
    pot: '#c94f6d',
    potDark: '#8c2c4b',
    potLight: '#ee8aa2',
    flame: '#ffb347',
    ember: '#ff6b3c',
    ghost: '#eaf5ff',
    eye: '#ffe66b',
    tileA: '#1d2656',
    tileB: '#0d1030',
  };

  registerScene({
    name: 'kitchen',
    voice: 'pluck',
    seed: 1313,
    pipe: { line: C.pale, weight: 3 },

    // ------------------------------------------------------------------ physics
    build(M) {
      this.potAt = -1; // frame the teapot swallowed the ball
      this.spitAt = -1; // frame it spat the ball out again
      this.spatAt = -1; // frame the ball reached the spatula
      this.flickAt = -1; // frame the ghost flicked it
      this.puffs = []; // steam, dust and sparks
      this.flash = 0; // lightning
      this.fright = 0; // how startled the cat is

      const slab = (r, label) =>
        M.add(Bodies.rectangle(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, { isStatic: true, label }));
      M.wall(...L.shelf, { label: 'shelf' });
      slab(L.table, 'table');
      slab(L.floor, 'floor');
      const sensor = (x, y, w, h, label) =>
        M.add(Bodies.rectangle(x, y, w, h, { isStatic: true, isSensor: true, label }));
      sensor(L.pot.x, L.pot.y - 70, L.pot.mouthW, 30, 'pot');
      sensor(L.spatula.x, L.table.y - 40, 30, 80, 'spatula');

      // the plates stand in a rack behind the ball's path; each is a sensor, like a xylophone key
      const pitches = [86, 84, 81, 79, 77, 74, 72, 69];
      this.plates = [];
      for (let i = 0; i < L.plates.count; i++) {
        const x = L.plates.first + i * L.plates.step;
        const top = map(x, L.shelf[0], L.shelf[2], L.shelf[1], L.shelf[3]) - 6;
        const p = sensor(x, top - 20, 8, 40, 'plate');
        Object.assign(p, { r: 19 + i * 1.6, top, midi: pitches[i], wobble: 0, rung: -99 });
        this.plates.push(p);
      }
      this.paint();
    },

    cleanup() {
      if (this.bg) this.bg.remove();
      this.bg = null; // so a restart does not remove it twice
    },

    // ---------------------------------------------------------------- reactions
    hit(M, h) {
      const b = h.body;
      const power = constrain(h.speed / 10, 0.15, 1); // 0.15 = a tap, 1 = a hard hit
      if (b.label === 'plate') {
        b.wobble = 0.5 + power;
        b.rung = M.frame;
        M.note(b.midi, 0.3 + 0.3 * power, 'pluck');
        this.sparks(b.position.x, b.top - b.r * 2, 4, C.pale);
      } else if (b.label === 'pot' && this.potAt < 0) {
        this.potAt = M.frame;
        M.ballVisible = false; // swallowed
        M.note(43, 0.5, 'whoosh');
        M.note(38, 0.6, 'thunk');
        this.fright = 0.6;
      } else if (b.label === 'spatula' && this.spitAt >= 0 && this.spatAt < 0) {
        this.spatAt = M.frame;
        M.note(57, 0.35, 'pluck');
        M.note(50, 0.3, 'whoosh'); // the ghost winds up
      } else if (b.label === 'shelf' || b.label === 'table' || b.label === 'floor') {
        M.note(b.label === 'shelf' ? 52 : 43, 0.25 + 0.5 * power, 'thunk');
        this.dust(h.x, h.y, 3 + floor(7 * power));
      }
    },

    // The two magic moments. Each holds the ball still for a beat, then sends it on its way.
    magic(M) {
      if (M.state !== 'run') return;
      if (this.potAt >= 0 && this.spitAt < 0) {
        const t = M.frame - this.potAt;
        if (t < L.pot.hold) {
          M.teleport(L.pot.x, L.pot.y, 0, 0);
          if (t % 4 === 1) M.note(64 + (t % 3) * 3, 0.15 + 0.25 * (t / L.pot.hold), 'thunk'); // the lid clatters
          if (t % 5 === 0) this.steam(L.pot.x - 104, L.pot.y - 34, 1);
        } else {
          this.spitAt = M.frame;
          M.ballVisible = true;
          M.teleport(L.pot.spitFrom[0], L.pot.spitFrom[1], L.pot.spit[0], L.pot.spit[1]);
          M.note(60, 0.5, 'whoosh');
          M.note(72, 0.45, 'pluck');
          this.steam(L.pot.x - 108, L.pot.y - 36, 9);
          this.fright = 1;
        }
      }
      if (this.spatAt >= 0 && this.flickAt < 0) {
        if (M.frame - this.spatAt < L.spatula.wait) M.teleport(L.spatula.x, L.table.y - SPEC.BALL_R, 0, 0);
        else {
          this.flickAt = M.frame;
          M.kick(L.spatula.flick[0], L.spatula.flick[1]);
          M.note(36, 0.8, 'thunk');
          M.note(81, 0.4, 'bell');
          M.note(88, 0.3, 'bell');
          this.flash = 1;
          this.dust(L.spatula.x, L.table.y, 10);
        }
      }
    },

    steam(x, y, n) {
      for (let i = 0; i < n; i++) {
        this.puffs.push({ x, y, vx: random(-3.2, -0.6), vy: random(-2.2, -0.4), r: random(8, 18), life: 1, fade: 0.035, col: C.pale });
      }
    },
    dust(x, y, n) {
      for (let i = 0; i < n; i++) {
        this.puffs.push({ x, y, vx: random(-2.5, 2.5), vy: random(-2, -0.2), r: random(4, 9), life: 1, fade: 0.07, col: C.rim });
      }
    },
    sparks(x, y, n, col) {
      for (let i = 0; i < n; i++) {
        this.puffs.push({ x, y, vx: random(-2, 2), vy: random(-3, -1), r: random(2, 4), life: 1, fade: 0.08, col });
      }
    },

    // ------------------------------------------------------------------ drawing
    // A piece of cut paper: the same shape twice, first as a soft shadow, then in colour.
    cut(g, col, shape, lift = 4) {
      g.noStroke();
      g.push();
      g.translate(lift, lift + 2);
      g.fill(0, 0, 0, 80);
      shape(g);
      g.pop();
      g.fill(col);
      shape(g);
    },

    // Everything that never moves is painted once, into an off-screen image.
    paint() {
      const S = SPEC;
      this.cleanup();
      const g = (this.bg = createGraphics(S.W, S.H));
      g.pixelDensity(1);
      g.noStroke();

      // wall and wallpaper
      for (let y = 0; y < S.H; y += 6) {
        g.fill(lerpColor(color(C.wallTop), color(C.wallLow), y / S.H));
        g.rect(0, y, S.W, 6);
      }
      g.fill(C.pattern);
      for (let y = 30; y < 690; y += 56) {
        for (let x = (y / 56) % 2 ? 28 : 56; x < S.W; x += 56) g.quad(x, y - 7, x + 5, y, x, y + 7, x - 5, y);
      }

      // the window, the moon, and a bare branch across it
      const w = L.window;
      const arch = (inset) => (q) => {
        q.rect(w.x + inset, w.y + w.w / 2, w.w - inset * 2, w.h - w.w / 2);
        q.arc(w.x + w.w / 2, w.y + w.w / 2, w.w - inset * 2, w.w - inset * 2, PI, TWO_PI);
      };
      this.cut(g, C.dark, arch(-12), 6);
      for (let y = w.y; y < w.y + w.h; y += 4) {
        g.fill(lerpColor(color(C.glassTop), color(C.glassLow), (y - w.y) / w.h));
        const half = y < w.y + w.w / 2 ? sqrt(max(0, sq(w.w / 2) - sq(w.y + w.w / 2 - y))) : w.w / 2;
        g.rect(w.x + w.w / 2 - half, y, half * 2, 4);
      }
      g.fill(255, 255, 255, 190);
      for (let i = 0; i < 14; i++) g.circle(w.x + random(14, w.w - 14), w.y + random(70, w.h - 30), random(1.5, 3));
      g.fill(253, 251, 230, 40);
      g.circle(w.x + 112, w.y + 82, 150);
      g.fill(C.moon);
      g.circle(w.x + 112, w.y + 82, 96);
      g.fill(214, 214, 190);
      g.circle(w.x + 96, w.y + 70, 16);
      g.circle(w.x + 128, w.y + 98, 22);
      g.stroke(C.dark);
      g.strokeCap(ROUND);
      g.noFill();
      g.strokeWeight(7);
      g.line(w.x + w.w / 2, w.y, w.x + w.w / 2, w.y + w.h);
      g.line(w.x, w.y + 150, w.x + w.w, w.y + 150);
      g.strokeWeight(5);
      g.line(w.x + w.w, w.y + 230, w.x + 96, w.y + 180);
      g.strokeWeight(3);
      g.line(w.x + 130, w.y + 199, w.x + 104, w.y + 150);
      g.line(w.x + 110, w.y + 188, w.x + 70, w.y + 196);
      g.noStroke();
      this.cut(g, C.dark, (q) => q.rect(w.x - 24, w.y + w.h, w.w + 48, 12, 3));

      // moonlight falling across the room
      g.fill(190, 212, 255, 20);
      g.quad(w.x, w.y + w.h + 12, w.x + w.w, w.y + w.h + 12, 470, 520, 170, 520);
      g.fill(190, 212, 255, 12);
      g.quad(w.x, w.y + 60, w.x + w.w, w.y + 60, 470, 520, 170, 520);

      // a wall clock stopped at midnight (its pendulum is drawn live)
      this.cut(g, C.dark, (q) => {
        q.rect(1050, 86, 76, 150, 8);
        q.triangle(1040, 90, 1136, 90, 1088, 50);
      });
      g.fill(C.pale);
      g.circle(1088, 128, 56);
      g.stroke(C.dark);
      g.strokeWeight(4);
      g.line(1088, 128, 1088, 108);
      g.strokeWeight(3);
      g.line(1088, 128, 1088, 104);
      g.noStroke();

      // a plaque under the clock: whose kitchen this is
      this.cut(g, C.wood, (q) => q.rect(1004, 270, 172, 74, 8));
      g.stroke(C.woodEdge);
      g.strokeWeight(2);
      g.noFill();
      g.rect(1010, 276, 160, 62, 5);
      g.noStroke();
      g.fill(C.pale);
      g.textAlign(CENTER, CENTER);
      g.textFont('Snell Roundhand');
      g.textSize(27);
      g.text('Noah Lindqvist', 1090, 298);
      g.textFont('Georgia');
      g.textSize(11);
      g.text('H I S   K I T C H E N', 1090, 326);

      // the plate shelf, its brackets, and the things hanging under it
      const s = L.shelf;
      this.cut(g, C.dark, (q) => {
        for (const x of [90, 330, 570]) {
          const y = map(x, s[0], s[2], s[1], s[3]);
          q.triangle(x, y, x + 16, y, x, y + 46);
        }
      });
      g.stroke(C.dark);
      g.strokeWeight(4);
      g.noFill();
      const hang = (x) => map(x, s[0], s[2], s[1], s[3]) + 6;
      g.line(150, hang(150), 150, hang(150) + 50); // ladle
      g.arc(150, hang(150) + 62, 26, 26, 0, PI);
      g.line(220, hang(220), 220, hang(220) + 34); // whisk
      g.ellipse(220, hang(220) + 52, 20, 36);
      g.line(220, hang(220) + 34, 220, hang(220) + 70);
      g.line(280, hang(280), 280, hang(280) + 24); // cleaver
      g.noStroke();
      g.fill(C.dark);
      g.rect(266, hang(280) + 24, 30, 44, 2);
      this.cut(g, C.wood, (q) => {
        q.push();
        q.translate((s[0] + s[2]) / 2, (s[1] + s[3]) / 2);
        q.rotate(atan2(s[3] - s[1], s[2] - s[0]));
        q.rect(-290, -6, 580, 12, 2);
        q.pop();
      });
      g.stroke(C.woodEdge);
      g.strokeWeight(2);
      g.line(s[0] + 6, s[1] - 5, s[2] - 6, s[3] - 5);
      g.noStroke();

      // the stove and its pipe
      const v = L.stove;
      this.cut(g, C.dark, (q) => {
        q.rect(v.x + 222, 0, 30, v.y);
        q.rect(v.x, v.y, v.w, v.h - 14, 6);
        q.rect(v.x - 12, v.y - 8, v.w + 24, 14, 4);
        q.rect(v.x + 14, v.y + v.h - 20, 22, 20);
        q.rect(v.x + v.w - 36, v.y + v.h - 20, 22, 20);
      }, 6);
      g.fill(C.rim);
      g.rect(v.x - 12, v.y - 8, v.w + 24, 2);
      g.fill(C.wallLow);
      g.rect(v.x + 58, v.y + 76, 128, 84, 8);

      // the table
      const t = L.table;
      this.cut(g, C.wood, (q) => {
        q.rect(t.x + 34, t.y + t.h, 18, 690 - t.y - t.h);
        q.rect(t.x + t.w - 52, t.y + t.h, 18, 690 - t.y - t.h);
        q.rect(t.x, t.y, t.w, t.h, 3);
      }, 6);
      g.fill(C.woodEdge);
      g.rect(t.x + 4, t.y, t.w - 8, 2);
      g.fill(200, 220, 255, 26); // where the moonbeam lands
      g.quad(190, t.y, 460, t.y, 440, t.y + t.h, 170, t.y + t.h);

      // the floor
      for (let x = 0; x < S.W; x += 64) {
        g.fill((x / 64) % 2 ? C.tileA : C.tileB);
        g.rect(x, L.floor.y, 64, S.H - L.floor.y);
      }
      g.fill(C.rim);
      g.rect(0, L.floor.y, S.W, 2);

      // paper grain
      for (let i = 0; i < 3500; i++) {
        g.fill(random() < 0.5 ? 255 : 0, 14);
        g.rect(random(S.W), random(S.H), 2, 2);
      }
    },

    draw(M) {
      this.magic(M);
      this.flash *= 0.75;
      this.fright *= 0.92;
      image(this.bg, 0, 0);
      const g = window; // the live pieces are cut straight onto the main canvas

      // the clock's pendulum
      const swing = sin(M.frame * 0.21) * 0.35;
      stroke(C.pale);
      strokeWeight(3);
      line(1088, 164, 1088 + sin(swing) * 56, 164 + cos(swing) * 56);
      noStroke();
      fill(C.flame);
      circle(1088 + sin(swing) * 56, 164 + cos(swing) * 56, 16);

      this.drawPlates(M, g);
      this.drawCat(M, g);
      this.drawCandle(M);
      this.drawStoveFire(M);
      this.drawTeapot(M, g);
      this.drawSpatula(M, g);
      this.drawGhost(M);

      // steam, dust and sparks
      for (const p of this.puffs) {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.94;
        p.vy = p.vy * 0.94 - 0.04;
        p.life -= p.fade;
        const c = color(p.col);
        c.setAlpha(170 * p.life);
        fill(c);
        circle(p.x, p.y, p.r * (2.4 - p.life));
      }
      this.puffs = this.puffs.filter((p) => p.life > 0);

      // a pale halo under the ball, so it reads against the dark
      if (M.ballVisible && M.state !== 'done') {
        fill(223, 232, 255, 34);
        circle(M.x, M.y, 86);
        fill(223, 232, 255, 40);
        circle(M.x, M.y, 58);
      }
      if (this.flash > 0.03) {
        fill(223, 232, 255, 200 * this.flash); // lightning
        rect(0, 0, SPEC.W, SPEC.H);
      }
    },

    drawPlates(M, g) {
      for (const p of this.plates) {
        p.wobble *= 0.9;
        const lean = p.wobble * 0.22 * sin((M.frame - p.rung) * 1.5);
        push();
        translate(p.position.x, p.top);
        rotate(lean);
        this.cut(g, C.pale, (q) => q.circle(0, -p.r, p.r * 2), 3);
        noFill();
        stroke(M.frame - p.rung < 8 ? C.flame : C.rim);
        strokeWeight(3);
        circle(0, -p.r, p.r * 1.45);
        strokeWeight(1.5);
        circle(0, -p.r, p.r * 0.7);
        pop();
      }
      noStroke();
    },

    drawCat(M, g) {
      const w = L.window;
      const x = w.x + 34;
      const y = w.y + w.h; // the sill
      const big = 1 + 0.3 * this.fright;
      push();
      translate(x, y);
      stroke(C.dark);
      strokeWeight(7);
      noFill();
      const twitch = sin(M.frame * 0.3) * 6 + this.fright * 20;
      bezier(-18, -8, -34, 6, -30 - twitch, 30, -18 - twitch, 44); // the tail
      noStroke();
      scale(big);
      fill(C.dark);
      ellipse(0, -26, 44, 54);
      circle(8, -60, 30);
      triangle(-4, -68, 2, -86, 8, -70);
      triangle(10, -70, 18, -86, 22, -66);
      if (this.fright > 0.15) for (let k = 0; k < 7; k++) triangle(-22, -44 + k * 7, -32 - this.fright * 8, -40 + k * 7, -22, -38 + k * 7);
      const d = atan2(M.y - (y - 60), M.x - (x + 8));
      for (const ex of [2, 14]) {
        fill(C.eye);
        ellipse(ex, -61, 8, 6 + 5 * this.fright);
        fill(C.dark);
        ellipse(ex + cos(d) * 2, -61 + sin(d) * 1.5, 2.5, 6);
      }
      pop();
    },

    drawCandle(M) {
      const x = L.candle.x;
      const y = L.table.y;
      const near = M.ballVisible ? constrain(1 - dist(M.x, M.y, x, y - 60) / 150, 0, 1) : 0;
      const lean = near * (M.x < x ? 1 : -1) * 10 + sin(M.frame * 0.9) * 1.5;
      noStroke();
      fill(255, 179, 71, 26 + 10 * sin(M.frame * 0.7));
      circle(x, y - 62, 130);
      fill(C.pale);
      rect(x - 7, y - 50, 14, 44, 2);
      fill(C.dark);
      rect(x - 16, y - 8, 32, 8, 3);
      fill(C.ember);
      triangle(x - 7, y - 52, x + 7, y - 52, x + lean, y - 84 - near * 8);
      fill(C.flame);
      triangle(x - 4, y - 52, x + 4, y - 52, x + lean * 0.7, y - 72);
    },

    drawStoveFire(M) {
      const v = L.stove;
      noStroke();
      for (let k = 0; k < 5; k++) {
        const h = 30 + 26 * noise(k * 3.1, M.frame * 0.15);
        fill(k % 2 ? C.flame : C.ember);
        triangle(v.x + 66 + k * 24, v.y + 156, v.x + 90 + k * 24, v.y + 156, v.x + 78 + k * 24, v.y + 156 - h);
      }
      fill(C.dark);
      for (let k = 0; k < 4; k++) rect(v.x + 84 + k * 26, v.y + 76, 5, 84);
    },

    drawTeapot(M, g) {
      const P = L.pot;
      const held = this.potAt >= 0 && this.spitAt < 0;
      const sinceSpit = this.spitAt < 0 ? 99 : M.frame - this.spitAt;
      const waiting = this.potAt < 0 && M.x > 420; // it sees the ball coming and opens up
      const lid = waiting ? 34 : held ? abs(sin(M.frame * 1.9)) * 9 : sinceSpit < 8 ? 12 - sinceSpit : 0;
      const squash = held ? 0.05 * sin(M.frame * 1.3) : sinceSpit < 6 ? 0.14 * (1 - sinceSpit / 6) : 0;
      push();
      translate(P.x + (held ? sin(M.frame * 2.7) * 3 : 0), L.stove.y - 8);
      scale(1 + squash, 1 - squash);
      translate(0, -58); // now the middle of the pot's belly
      stroke(0, 0, 0, 80); // the handle: shadow, then colour
      strokeWeight(13);
      noFill();
      arc(70 + 4, 2 + 6, 56, 62, -1.25, 1.25);
      stroke(C.potDark);
      arc(70, 2, 56, 62, -1.25, 1.25);
      noStroke();
      const kick = sinceSpit < 6 ? 6 - sinceSpit : 0; // the spout recoils
      this.cut(g, C.potDark, (q) => q.quad(-58 + kick, 26, -64 + kick, -6, -110 + kick, -38, -98 + kick, -14));
      this.cut(g, C.pot, (q) => q.ellipse(0, 0, 150, 116), 5);
      fill(C.dark);
      ellipse(0, -52, 70, 16); // the opening
      fill(C.potLight); // a paper flower on its belly
      for (let k = 0; k < 6; k++) ellipse(cos(k * 1.047) * 13, 22 + sin(k * 1.047) * 13, 13, 13);
      fill(C.eye);
      circle(0, 22, 11);
      // eyes: shut until the ball is near, wide while it is inside
      const open = waiting || held || sinceSpit < 30;
      for (const ex of [-30, 24]) {
        if (open) {
          const d = atan2(M.y - (L.stove.y - 76), M.x - (P.x + ex));
          fill(C.eye);
          ellipse(ex, -14, 20, held ? 26 : 20);
          fill(C.dark);
          circle(ex + (held ? sin(M.frame * 0.9 + ex) * 4 : cos(d) * 4), -14 + (held ? 0 : sin(d) * 4), 8);
        } else {
          stroke(C.potDark);
          strokeWeight(4);
          noFill();
          arc(ex, -14, 20, 12, 0.2, PI - 0.2);
          noStroke();
        }
      }
      this.cut(g, C.potDark, (q) => {
        q.ellipse(0, -54 - lid, 78, 20);
        q.circle(0, -68 - lid, 16);
      }, 3);
      pop();
    },

    drawSpatula(M, g) {
      const x = L.spatula.x;
      const y = L.table.y;
      const since = this.flickAt < 0 ? 99 : M.frame - this.flickAt;
      const tilt = since < 99 ? -1.0 * exp(-since * 0.22) * cos(since * 0.5) - 0.12 : this.spatAt >= 0 ? 0.06 : 0;
      push();
      translate(x - 34, y - 6); // the pivot, near the table's edge
      rotate(tilt);
      this.cut(g, C.rim, (q) => q.rect(-2, -5, 78, 9, 3), 3);
      this.cut(g, C.dark, (q) => q.rect(-78, -4, 80, 7, 3), 3);
      pop();
    },

    drawGhost(M) {
      // where the ghost is: drifting, then winding up over the spatula, then slamming it
      let x = 70;
      let y = 388 + sin(M.frame * 0.13) * 10;
      let stretch = 1;
      if (this.spitAt >= 0 && this.spatAt < 0) y -= 12; // it has noticed
      if (this.spatAt >= 0 && this.flickAt < 0) {
        const k = (M.frame - this.spatAt) / L.spatula.wait;
        y = lerp(y, 350, min(1, k * 1.6)); // rises...
        stretch = 1 + 0.25 * k;
      } else if (this.flickAt >= 0) {
        const s = M.frame - this.flickAt;
        y = s < 4 ? lerp(350, 452, s / 4) : 452 - min(150, (s - 4) * 3.2) + sin(M.frame * 0.5) * 6; // ...slams, then floats off laughing
        x = 70 + (s > 4 ? sin(s * 0.25) * 10 : 0);
        stretch = s < 4 ? 0.8 : 1;
      }
      push();
      translate(x, y);
      scale(1, stretch);
      drawingContext.shadowBlur = 34;
      drawingContext.shadowColor = C.pale;
      noStroke();
      const c = color(C.ghost);
      c.setAlpha(225);
      fill(c);
      beginShape();
      for (let a = PI; a <= TWO_PI + 0.01; a += PI / 12) vertex(cos(a) * 36, sin(a) * 40);
      for (let k = 0; k <= 12; k++) vertex(36 - k * 6, 56 + sin(k * 1.57 + M.frame * 0.3) * 7);
      endShape(CLOSE);
      ellipse(34, 26, 26, 14); // its hands reach for the spatula handle
      ellipse(20, 40, 22, 12);
      drawingContext.shadowBlur = 0;
      fill(C.dark);
      const d = atan2(M.y - y, M.x - x);
      ellipse(-10 + cos(d) * 3, -8 + sin(d) * 3, 12, 17);
      ellipse(14 + cos(d) * 3, -8 + sin(d) * 3, 12, 17);
      const laugh = this.flickAt >= 0 && M.frame - this.flickAt > 4;
      ellipse(3, 16, laugh ? 20 : 10, laugh ? 12 + 6 * abs(sin(M.frame * 0.9)) : 12);
      pop();
    },
  });
}
