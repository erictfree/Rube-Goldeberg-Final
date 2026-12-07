/* WESTERN — Eric Freeman — "High Noon Roll"
 * A cartoon frontier town: the ball knocks whiskey bottles off the saloon
 * balcony, bounces off a cactus, and rides a rattlesnake down to the street.
 */
{
  // ---------- layout: the numbers to tune (read them off the debug view) ----------
  const L = {
    slide: [40, 162, 230, 218], // from the pipe down to the bottle shelf
    shelf: [230, 218, 600, 218], // the flat balcony shelf the bottles stand on
    bottleX: [330, 430, 530],
    bottleW: 20,
    bottleH: 56,
    awning: [590, 276, 1085, 330], // the store awning the ball lands on next
    cactus: { x: 1178, top: 150, bottom: 430, w: 56 },
    snakeTip: [1152, 392], // the ball lands on the raised tail (the rattle end)...
    snakeBend: [1040, 452], // ...slides down to where the body levels out...
    snakeHead: [420, 525], // ...and rolls off over the snake's head
    snakeSegs: 16,
    snakeWave: 10, // height of the humps in its back
    snakeHumps: 3,
    barrels: { x: 300, top: 430, bottom: 640 }, // the stack that turns the ball around
    mound: [292, 606, 500, 650], // the steep start of the street, to get the ball moving
    ground: [500, 650, 1190, 700],
    triangle: { x: 760, top: 540 }, // the dinner triangle hanging over the street
  };
  const COASTER = 0x0008; // extra collision category: only bottles can feel a coaster

  const C = {
    ink: '#3a2414',
    sky1: '#4fb4d8',
    sky2: '#ffe6b0',
    sand: '#ecc27e',
    sandDark: '#cf9d58',
    rock: '#c96a3d',
    rockDark: '#a3502c',
    wood: '#b4743c',
    woodDark: '#8a5429',
    saloon: '#d08a4e',
    store: '#7fae9c',
    cream: '#f8ecd0',
    red: '#c8402f',
    snake: '#e3c558',
    snakeMark: '#9a6a2e',
    cactus: '#4f9d57',
    cactusDark: '#357a45',
    glass: ['#3f9a55', '#a8642c', '#e0a030'],
  };

  // height of a straight wall's top surface at x (or null if x is off its ends)
  const topAt = (seg, x, half = 6) =>
    x < Math.min(seg[0], seg[2]) || x > Math.max(seg[0], seg[2])
      ? null
      : map(x, seg[0], seg[2], seg[1], seg[3]) - half;
  const streetY = (x) => (x < L.mound[0] ? L.mound[1] - 6 : x < L.mound[2] ? topAt(L.mound, x) : topAt(L.ground, min(x, L.ground[2])));

  registerScene({
    name: 'western',
    voice: 'thunk',
    seed: 1881,
    pipe: { line: C.ink, weight: 5 },

    // ------------------------------------------------------------------ physics
    build(M) {
      this.fx = []; // dust, shards and stars
      this.words = []; // CLINK! BONK! ...
      this.wob = { awning: 0, awningX: 800, cactus: 0, barrels: 0, eyes: 0, tongue: 0, rattle: 0 };
      this.landed = false; // has the ball touched the snake yet?
      this.hissed = false;

      M.wall(...L.slide, { label: 'plank' });
      M.wall(...L.shelf, { label: 'plank' });

      // Each bottle stands on its own little coaster that only bottles can feel.
      // Once the ball knocks a bottle off its coaster, nothing holds it up.
      this.bottles = L.bottleX.map((x, i) => {
        M.add(
          Bodies.rectangle(x, L.shelf[1], L.bottleW + 8, 12, {
            isStatic: true,
            collisionFilter: { category: COASTER, mask: 0x0004, group: 0 },
            label: 'coaster',
          })
        );
        const b = Bodies.rectangle(x, L.shelf[1] - 6 - L.bottleH / 2, L.bottleW, L.bottleH, {
          density: 0.0001,
          collisionFilter: { category: 0x0004, mask: 0x0002 | COASTER, group: 0 },
          label: 'bottle',
        });
        b.idx = i;
        b.broken = false;
        return M.add(b);
      });

      M.wall(...L.awning, { label: 'awning' });
      const c = L.cactus;
      M.add(Bodies.rectangle(c.x, (c.top + c.bottom) / 2, c.w, c.bottom - c.top, { isStatic: true, label: 'cactus' }));

      // the snake: a chain of short static walls following a wavy line
      this.spine = [{ x: L.snakeTip[0], y: L.snakeTip[1] }];
      for (let i = 0; i <= L.snakeSegs; i++) {
        const t = i / L.snakeSegs;
        this.spine.push({
          x: lerp(L.snakeBend[0], L.snakeHead[0], t),
          y: lerp(L.snakeBend[1], L.snakeHead[1], t) + L.snakeWave * sin(t * L.snakeHumps * TWO_PI),
        });
      }
      const n = this.spine.length;
      this.spine.forEach((p, i) => (p.w = lerp(11, 34, pow(i / (n - 1), 0.55)))); // thin tail, fat head end
      for (let i = 0; i < n - 1; i++) {
        const a = this.spine[i];
        const b = this.spine[i + 1];
        M.wall(a.x, a.y, b.x, b.y, { thickness: 14, label: 'snake' }).idx = i;
      }

      const br = L.barrels;
      M.wall(br.x, br.top, br.x, br.bottom, { thickness: 16, label: 'barrel' });
      M.wall(...L.mound, { label: 'ground' });
      M.wall(...L.ground, { label: 'ground' });

      // the dinner triangle: a light rod pinned at its top end, so it swings
      const t = L.triangle;
      const len = streetY(t.x) - t.top - 10;
      this.tri = Bodies.rectangle(t.x, t.top + len / 2, 8, len, {
        density: 0.0003,
        frictionAir: 0.008,
        collisionFilter: M.ballOnly,
        label: 'triangle',
      });
      this.tri.len = len;
      M.add(this.tri);
      M.pin(this.tri, t.x, t.top);

      this.paintBackdrop();
    },

    cleanup() {
      if (this.bg) this.bg.remove();
      this.bg = null; // so a restart does not remove it twice
    },

    // ---------------------------------------------------------------- reactions
    hit(M, h) {
      const b = h.body;
      const power = constrain(h.speed / 9, 0.15, 1); // 0.15 = a tap, 1 = a wallop
      if (b.label === 'bottle') {
        if (b.hitAt !== undefined) return;
        b.hitAt = M.frame; // checkBottles() lets go of it two frames from now
        M.note([91, 95, 98][b.idx], 0.25 + 0.4 * power, 'bell');
        this.stars(h.x, h.y - 10, 4 + floor(6 * power), '#ffffff');
        this.word('CLINK!', h.x + 10, h.y - 70 - b.idx * 12, 18 + 14 * power, C.cream);
      } else if (b.label === 'plank') {
        M.note(52, 0.3 + 0.5 * power, 'thunk');
        this.dust(h.x, h.y, 2 + floor(5 * power), '#d9b48a');
      } else if (b.label === 'awning') {
        M.note(45, 0.35 + 0.5 * power, 'thunk');
        this.wob.awning = power;
        this.wob.awningX = h.x;
        this.dust(h.x, h.y, 3 + floor(6 * power), '#f3e2c4');
        if (power > 0.4) this.word('FWUMP', h.x + 30, h.y - 50, 16 + 12 * power, C.cream);
      } else if (b.label === 'cactus') {
        M.note(57, 0.4 + 0.5 * power, 'pluck');
        M.note(69, 0.25 + 0.3 * power, 'pluck');
        this.wob.cactus = 0.4 + power;
        this.spikes(h.x, h.y, 5 + floor(8 * power));
        this.word(power > 0.5 ? 'OUCH!' : 'boing', h.x - 70, h.y - 40, 20 + 16 * power, '#bfe8a8');
      } else if (b.label === 'snake') {
        if (!this.landed) {
          this.landed = true;
          this.wob.rattle = 1; // the rattle shakes, and ticks, in draw()
          this.wob.eyes = 1;
          this.word('RATTLE!', h.x - 60, h.y - 70, 24, '#ffe27a');
        }
        M.note(48 + (b.idx % 5) * 2, 0.25 + 0.4 * power, 'thunk');
        this.dust(h.x, h.y, 2 + floor(4 * power), '#f0dc9a');
      } else if (b.label === 'barrel') {
        M.note(36, 0.5 + 0.5 * power, 'thunk');
        M.note(43, 0.3 * power, 'pluck');
        this.wob.barrels = 0.4 + power;
        this.dust(h.x, h.y, 4 + floor(6 * power), '#d9b48a');
        this.word('THUNK!', h.x + 60, h.y - 50, 18 + 14 * power, '#f3c98a');
      } else if (b.label === 'ground') {
        M.note(40, 0.3 + 0.5 * power, 'thunk');
        this.dust(h.x, h.y, 4 + floor(8 * power), C.sand);
      } else if (b.label === 'triangle') {
        M.note(88, 0.35 + 0.4 * power, 'bell');
        M.note(95, 0.2 + 0.3 * power, 'bell');
        this.stars(h.x, h.y, 6 + floor(6 * power), '#fff3a8');
        this.word('DING!', h.x + 10, h.y - 90, 20 + 14 * power, '#fff3a8');
      }
    },

    // a bottle that has fallen onto anything breaks there
    checkBottles(M) {
      for (const b of this.bottles) {
        if (b.broken) continue;
        // once knocked, a bottle stops touching the ball, so it tumbles away freely
        if (b.hitAt !== undefined && M.frame - b.hitAt >= 2) b.collisionFilter.mask = 0;
        const { x, y } = b.position;
        if (y < L.shelf[1] + 24 && x < 1140) continue; // still up on the balcony
        const floors = [topAt(L.awning, x), this.snakeTop(x), streetY(x)].filter((f) => f !== null);
        const landed = floors.some((f) => y > f - 14 && y < f + 40);
        if (!landed && x < 1140 && y < SPEC.H) continue;
        b.broken = true;
        Composite.remove(M.world, b);
        const col = C.glass[b.idx];
        for (let i = 0; i < 12; i++) {
          this.fx.push({ kind: 'shard', x, y, vx: random(-5, 5) + b.velocity.x * 0.3, vy: random(-8, -1), spin: random(-0.5, 0.5), a: random(TWO_PI), r: random(4, 9), life: 1, col });
        }
        this.dust(x, y, 5, '#ffffff');
        this.word('CRASH!', x, y - 50, 26, col);
        M.note(96 + b.idx * 2, 0.5, 'pluck');
        M.note(101 + b.idx, 0.4, 'pluck');
        M.note(60, 0.35, 'thunk');
      }
    },

    snakeTop(x) {
      const s = this.spine;
      for (let i = 0; i < s.length - 1; i++) {
        if (x <= s[i].x && x >= s[i + 1].x) return map(x, s[i].x, s[i + 1].x, s[i].y, s[i + 1].y) - 7;
      }
      return null;
    },

    dust(x, y, n, col) {
      for (let i = 0; i < n; i++) {
        this.fx.push({ kind: 'dust', x, y, vx: random(-2.5, 2.5), vy: random(-2.5, -0.3), r: random(5, 11), life: 1, col });
      }
    },
    stars(x, y, n, col) {
      for (let i = 0; i < n; i++) {
        const a = random(TWO_PI);
        const v = random(2, 7);
        this.fx.push({ kind: 'star', x, y, vx: cos(a) * v, vy: sin(a) * v, r: random(4, 9), life: 1, col });
      }
    },
    spikes(x, y, n) {
      for (let i = 0; i < n; i++) {
        const a = random(PI * 0.6, PI * 1.4);
        const v = random(3, 9);
        this.fx.push({ kind: 'spike', x, y, vx: cos(a) * v, vy: sin(a) * v - 2, a, life: 1, col: C.cream });
      }
    },
    word(txt, x, y, size, col) {
      this.words.push({ txt, x: constrain(x, 70, SPEC.W - 150), y: max(y, 40), size, col, born: M.frame, tilt: random(-0.2, 0.2) });
    },

    // ------------------------------------------------------------------ drawing
    draw(M) {
      const W = this.wob;
      this.checkBottles(M);

      // things the ball sets off just by being somewhere
      if (M.state === 'run') {
        if (W.rattle > 0.25 && M.frame % 2 === 0) M.note(100, 0.1 + 0.25 * W.rattle, 'thunk'); // the rattle
        const head = this.spine[this.spine.length - 1];
        if (!this.hissed && this.landed && M.x < head.x + 60) {
          this.hissed = true;
          W.eyes = 1;
          W.tongue = 1;
          M.note(62, 0.3, 'whoosh');
          this.word('HISSS!', head.x - 150, head.y - 80, 26, '#d8f0a0');
        }
        const onStreet = abs(M.y + SPEC.BALL_R - streetY(M.x)) < 5;
        if (onStreet && M.frame % 3 === 0) this.dust(M.x - 14, M.y + SPEC.BALL_R, 1, C.sand);
      }
      for (const k of ['awning', 'cactus', 'barrels', 'eyes', 'tongue']) W[k] *= 0.9;
      W.rattle *= 0.94;

      image(this.bg, 0, 0);
      this.drawTumbleweed(M);
      this.drawAwning(M);
      this.drawCactus(M);
      this.drawSnake(M);
      this.drawBarrels(M);
      this.drawTriangle(M);
      for (const b of this.bottles) if (!b.broken) this.drawBottle(b);
      this.drawFx(M);
      this.drawShadow(M);
      this.drawWords(M);
    },

    // the cartoon outline style; g is the backdrop image, or window for the main canvas
    outline(g) {
      g.stroke(C.ink);
      g.strokeWeight(3);
      g.strokeJoin(ROUND);
      g.strokeCap(ROUND);
    },

    // a wooden plank along a wall line
    plank(g, seg, th, col) {
      g.push();
      g.translate((seg[0] + seg[2]) / 2, (seg[1] + seg[3]) / 2);
      g.rotate(atan2(seg[3] - seg[1], seg[2] - seg[0]));
      const len = dist(seg[0], seg[1], seg[2], seg[3]);
      this.outline(g);
      g.fill(col);
      g.rect(-len / 2, -th / 2, len, th, 3);
      g.strokeWeight(1.5);
      for (let x = -len / 2 + 40; x < len / 2 - 10; x += 70) g.line(x, -th / 2 + 3, x + 16, -th / 2 + 3);
      g.pop();
    },

    // Everything that never moves is painted once, into an off-screen image.
    paintBackdrop() {
      const S = SPEC;
      this.cleanup();
      const g = (this.bg = createGraphics(S.W, S.H));
      g.pixelDensity(1);

      // sky, sun, clouds
      g.noStroke();
      for (let y = 0; y < 480; y += 4) {
        g.fill(lerpColor(color(C.sky1), color(C.sky2), pow(y / 480, 1.4)));
        g.rect(0, y, S.W, 4);
      }
      g.push();
      g.translate(890, 84);
      g.fill('#ffd54a');
      for (let i = 0; i < 12; i++) {
        g.rotate(TWO_PI / 12);
        g.triangle(-9, -46, 9, -46, 0, -68);
      }
      this.outline(g);
      g.fill('#ffe680');
      g.circle(0, 0, 84);
      g.pop();
      g.noStroke();
      g.fill(255, 255, 255, 230);
      for (const [cx, cy, s] of [[690, 62, 1], [1140, 50, 0.8], [30, 40, 0.9]]) {
        g.ellipse(cx, cy, 90 * s, 34 * s);
        g.ellipse(cx - 26 * s, cy + 6 * s, 60 * s, 26 * s);
        g.ellipse(cx + 30 * s, cy + 8 * s, 70 * s, 24 * s);
        g.ellipse(cx + 4 * s, cy - 14 * s, 50 * s, 30 * s);
      }

      // far mesas and the desert floor
      g.fill('#e39a6b');
      g.beginShape();
      [[0, 480], [0, 400], [70, 392], [96, 350], [180, 346], [210, 396], [560, 404], [610, 340], [700, 336], [730, 400], [1090, 396], [1120, 352], [1280, 348], [1280, 480]].forEach(([x, y]) => g.vertex(x, y));
      g.endShape(CLOSE);
      g.fill('#f3cf94');
      g.rect(0, 440, S.W, 280);

      // the general store (mostly hidden behind the ridge)
      this.outline(g);
      g.fill(C.store);
      g.rect(650, 168, 440, 560);
      g.fill('#6a9887');
      g.rect(636, 140, 468, 32, 3);
      g.strokeWeight(1.5);
      for (let x = 680; x < 1090; x += 30) g.line(x, 176, x, 440);
      this.outline(g);
      g.fill(C.cream);
      g.rect(712, 178, 316, 72, 4);
      g.noStroke();
      g.fill(C.ink);
      g.textAlign(CENTER, CENTER);
      g.textFont('Georgia');
      g.textStyle(BOLD);
      g.textSize(30);
      g.text('GENERAL STORE', 870, 226);
      g.textSize(19);
      g.fill(C.red);
      g.text("SAMUEL WHITAKER'S", 870, 196); // the fictional student who built this scene
      g.fill(C.ink);
      this.outline(g);
      g.fill('#ffe9a6');
      g.rect(720, 350, 90, 80, 3);
      g.rect(930, 366, 90, 80, 3);
      g.line(765, 350, 765, 430);
      g.line(975, 366, 975, 446);
      g.fill(C.woodDark);
      g.rect(604, 286, 9, 420); // awning posts
      g.rect(1064, 334, 9, 380);

      // the saloon
      g.fill(C.saloon);
      g.rect(110, 112, 490, 540);
      g.strokeWeight(1.5);
      for (let x = 134; x < 600; x += 26) g.line(x, 116, x, 640);
      this.outline(g);
      g.fill('#b9713a');
      g.rect(94, 56, 522, 60, 4);
      g.fill(C.cream);
      g.rect(196, 66, 318, 40, 4);
      g.noStroke();
      g.fill(C.red);
      g.textSize(34);
      g.text('S A L O O N', 355, 87);
      this.outline(g);
      g.fill('#ffe9a6'); // lit windows
      g.rect(140, 440, 86, 100, 3);
      g.rect(500, 440, 78, 100, 3);
      g.line(183, 440, 183, 540);
      g.line(539, 440, 539, 540);
      g.fill('#3a2218'); // doorway and its swing doors
      g.rect(356, 452, 96, 200, 46, 46, 0, 0);
      g.fill(C.wood);
      g.rect(358, 520, 44, 70, 8, 2, 2, 8);
      g.rect(406, 520, 44, 70, 2, 8, 8, 2);
      g.fill(C.cream); // a wanted poster
      g.rect(244, 300, 50, 64, 2);
      g.noStroke();
      g.fill(C.ink);
      g.textSize(10);
      g.text('WANTED', 269, 311);
      g.circle(269, 334, 20);
      g.rect(256, 350, 26, 3);
      this.outline(g);
      g.fill(C.woodDark); // brackets under the balcony
      for (const x of [248, 420, 584]) g.triangle(x, L.shelf[1] + 6, x + 14, L.shelf[1] + 6, x, L.shelf[1] + 44);
      g.line(120, L.slide[1] + 40, 120, 112);
      this.plank(g, L.slide, 12, C.wood);
      this.plank(g, L.shelf, 12, C.wood);

      // the red rock ridge the snake is sunning itself on
      const sp = this.spine;
      g.fill(C.rock);
      g.beginShape();
      g.vertex(1214, 730);
      g.vertex(1214, 396);
      for (const p of sp) g.vertex(p.x, p.y - 7 + p.w - 6);
      g.vertex(sp[sp.length - 1].x - 14, 560);
      g.vertex(376, 640);
      g.vertex(360, 730);
      g.endShape(CLOSE);
      g.stroke(C.rockDark);
      g.strokeWeight(2.5);
      g.noFill();
      for (let k = 1; k < 6; k++) {
        g.beginShape();
        for (const p of sp) if (p.x > 440 + k * 12) g.vertex(p.x - k * 8, p.y + 26 + k * 34 + 6 * sin(p.x * 0.02 + k));
        g.endShape();
      }

      // the street
      this.outline(g);
      g.fill(C.sand);
      g.beginShape();
      g.vertex(-10, streetY(0));
      for (const x of [L.mound[0], L.mound[2], L.ground[2], S.W + 10]) g.vertex(x, streetY(x));
      g.vertex(S.W + 10, 730);
      g.vertex(-10, 730);
      g.endShape(CLOSE);
      g.noStroke();
      g.fill(C.sandDark);
      for (let i = 0; i < 46; i++) {
        const x = random(10, S.W - 90);
        const y = streetY(x) + random(12, 40);
        if (y < S.H - 4) g.ellipse(x, y, random(5, 14), random(3, 6));
      }
      this.outline(g);
      g.fill('#7f9aa8'); // water trough
      g.rect(116, 566, 124, 30, 3);
      g.fill('#bfe3ee');
      g.rect(122, 566, 112, 8);
      g.fill(C.woodDark);
      g.rect(130, 596, 10, 8);
      g.rect(216, 596, 10, 8);
      g.rect(30, 540, 10, 62); // hitching rail
      g.rect(88, 540, 10, 62);
      g.rect(22, 546, 84, 9, 3);
      const t = L.triangle; // the post the dinner triangle hangs from
      g.rect(t.x + 30, t.top - 14, 10, streetY(t.x + 35) - t.top + 16);
      g.rect(t.x - 10, t.top - 8, 52, 8, 3);
    },

    drawTumbleweed(M) {
      const x = 250 - M.frame * 1.1;
      const y = streetY(0) - 15 - abs(sin(M.frame * 0.16)) * 12;
      push();
      translate(x, y);
      rotate(-M.frame * 0.09);
      noFill();
      stroke('#9a7440');
      strokeWeight(2);
      for (let i = 0; i < 6; i++) {
        rotate(PI / 6);
        ellipse(0, 0, 30, 14 + (i % 3) * 5);
      }
      pop();
    },

    drawAwning(M) {
      const a = L.awning;
      const wob = this.wob.awning;
      const n = 15;
      const pt = (i, drop) => {
        const x = lerp(a[0], a[2], i / n);
        const sag = wob * 9 * exp(-sq((x - this.wob.awningX) / 110)) * cos(M.frame * 1.3);
        return [x, lerp(a[1], a[3], i / n) - 6 + sag + drop];
      };
      push();
      this.outline(window);
      for (let i = 0; i < n; i++) {
        const flap = 6 * wob * sin(M.frame * 1.1 + i);
        const [x1, y1] = pt(i, 0);
        const [x2, y2] = pt(i + 1, 0);
        fill(i % 2 ? C.cream : C.red);
        beginShape();
        vertex(x1, y1);
        vertex(x2, y2);
        vertex(x2, y2 + 20);
        vertex((x1 + x2) / 2 + flap * 0.4, (y1 + y2) / 2 + 34 + flap);
        vertex(x1, y1 + 20);
        endShape(CLOSE);
      }
      strokeWeight(6);
      noFill();
      beginShape();
      for (let i = 0; i <= n; i++) vertex(...pt(i, 0));
      endShape();
      pop();
    },

    drawCactus(M) {
      const c = L.cactus;
      const base = streetY(c.x) + 2;
      push();
      translate(c.x, base);
      shearX(this.wob.cactus * 0.07 * sin(M.frame * 1.4)); // wobble about its foot
      this.outline(window);
      noFill(); // the arm
      stroke(C.ink);
      strokeWeight(32);
      const ay = c.top - base + 96;
      beginShape();
      vertex(-10, ay);
      vertex(-58, ay);
      vertex(-58, ay - 50);
      endShape();
      stroke(C.cactus);
      strokeWeight(26);
      beginShape();
      vertex(-10, ay);
      vertex(-58, ay);
      vertex(-58, ay - 50);
      endShape();
      this.outline(window);
      fill(C.cactus);
      rect(-c.w / 2 + 2, c.top - base, c.w - 4, base - c.top + 10, 26, 26, 0, 0);
      stroke(C.cactusDark);
      strokeWeight(2.5);
      for (const dx of [-12, 0, 12]) line(dx, c.top - base + 22, dx, -6);
      this.outline(window);
      fill('#ff7fa8'); // the flower
      for (let i = 0; i < 5; i++) circle(cos(i * 1.257) * 9, c.top - base - 4 + sin(i * 1.257) * 7, 13);
      fill('#ffe27a');
      circle(0, c.top - base - 4, 9);
      pop();
    },

    drawSnake(M) {
      const sp = this.spine;
      const n = sp.length;
      const W = this.wob;
      const riding = M.state === 'run' && this.landed && !this.hissed;
      // where the ball sits, the body squashes out a little
      const wAt = (i) => sp[i].w + (riding ? 8 * exp(-sq((M.x - sp[i].x) / 46)) : 0);
      const cy = (i) => sp[i].y - 7 + wAt(i) / 2 + 1;

      push();
      strokeCap(ROUND);
      // the rattle on the raised tail
      const shake = W.rattle;
      for (let k = 5; k >= 1; k--) {
        const j = shake * 6 * sin(M.frame * 3.1 + k * 1.3);
        stroke(C.ink);
        strokeWeight(2.5);
        fill(k % 2 ? '#f3e2b4' : '#dcc48a');
        ellipse(sp[0].x + k * 7 + j, cy(0) - k * 9 - 2 + j * 0.6, 16 - k * 1.4, 13 - k);
      }
      // body: dark outline first, then colour, then markings
      stroke(C.ink);
      for (let i = 0; i < n - 1; i++) {
        strokeWeight((wAt(i) + wAt(i + 1)) / 2 + 6);
        line(sp[i].x, cy(i), sp[i + 1].x, cy(i + 1));
      }
      stroke(C.snake);
      for (let i = 0; i < n - 1; i++) {
        strokeWeight((wAt(i) + wAt(i + 1)) / 2);
        line(sp[i].x, cy(i), sp[i + 1].x, cy(i + 1));
      }
      noStroke();
      fill(C.snakeMark);
      for (let i = 1; i < n - 1; i++) {
        const w = wAt(i);
        push();
        translate(sp[i].x, cy(i) - w * 0.12);
        rotate(atan2(sp[i + 1].y - sp[i - 1].y, sp[i + 1].x - sp[i - 1].x) + PI);
        quad(-w * 0.5, 0, 0, -w * 0.3, w * 0.5, 0, 0, w * 0.3);
        pop();
      }

      // the head, where the ball leaves
      const hx = sp[n - 1].x - 4;
      const hy = sp[n - 1].y - 7 + 21;
      const tongue = 12 + 30 * max(W.tongue, 0.5 + 0.5 * sin(M.frame * 0.35) > 0.93 ? 0.6 : 0);
      stroke('#d6303a');
      strokeWeight(4);
      noFill();
      line(hx - 30, hy + 6, hx - 30 - tongue, hy + 8);
      line(hx - 30 - tongue, hy + 8, hx - 38 - tongue, hy + 2);
      line(hx - 30 - tongue, hy + 8, hx - 38 - tongue, hy + 14);
      this.outline(window);
      fill(C.snake);
      ellipse(hx - 4, hy, 62, 40);
      noFill();
      strokeWeight(2.5);
      arc(hx - 14, hy + 4, 34, 16, 0.2, PI - 0.4); // the mouth
      fill(C.ink);
      noStroke();
      circle(hx - 30, hy - 3, 4);
      const big = 1 + 0.6 * W.eyes;
      for (const ex of [-14, 6]) {
        const ex0 = hx + ex;
        const ey0 = hy - 14;
        const d = atan2(M.y - ey0, M.x - ex0);
        this.outline(window);
        fill(255);
        circle(ex0, ey0, 18 * big);
        noStroke();
        fill(C.ink);
        circle(ex0 + cos(d) * 4 * big, ey0 + sin(d) * 4 * big, 8);
      }
      pop();
    },

    drawBarrels(M) {
      const br = L.barrels;
      const foot = streetY(br.x - 20) + 2;
      const h = (foot - br.top) / 3;
      push();
      translate(br.x + 8, foot);
      rotate(-this.wob.barrels * 0.05 * abs(sin(M.frame * 1.2))); // rocks back when hit
      for (let k = 0; k < 3; k++) {
        const y = -h * (k + 1);
        this.outline(window);
        fill(C.wood);
        rect(-50, y, 50, h, 12);
        strokeWeight(1.5);
        line(-36, y + 4, -36, y + h - 4);
        line(-14, y + 4, -14, y + h - 4);
        this.outline(window);
        fill('#5a4a40');
        rect(-52, y + 9, 54, 7, 2);
        rect(-52, y + h - 16, 54, 7, 2);
      }
      pop();
    },

    drawTriangle(M) {
      const r = this.tri;
      const top = L.triangle;
      const ex = r.position.x - sin(r.angle) * (r.len / 2);
      const ey = r.position.y + cos(r.angle) * (r.len / 2);
      push();
      stroke(C.ink);
      strokeWeight(2.5);
      line(top.x, top.top, lerp(top.x, ex, 0.55), lerp(top.top, ey, 0.55));
      translate(lerp(top.x, ex, 0.55), lerp(top.top, ey, 0.55));
      rotate(r.angle);
      noFill();
      strokeWeight(9);
      triangle(0, 0, -22, r.len * 0.45, 22, r.len * 0.45);
      stroke('#aeb6bd');
      strokeWeight(4.5);
      triangle(0, 0, -22, r.len * 0.45, 22, r.len * 0.45);
      pop();
    },

    drawBottle(b) {
      const w = L.bottleW;
      const h = L.bottleH;
      push();
      translate(b.position.x, b.position.y);
      rotate(b.angle);
      this.outline(window);
      fill('#c9a36a'); // cork
      rect(-4, -h / 2 - 5, 8, 8, 2);
      fill(C.glass[b.idx]);
      beginShape();
      vertex(-5, -h / 2);
      vertex(5, -h / 2);
      vertex(5, -h / 2 + 16);
      vertex(w / 2, -h / 2 + 26);
      vertex(w / 2, h / 2);
      vertex(-w / 2, h / 2);
      vertex(-w / 2, -h / 2 + 26);
      vertex(-5, -h / 2 + 16);
      endShape(CLOSE);
      strokeWeight(1.5);
      fill(C.cream);
      rect(-w / 2 + 2, 0, w - 4, 16, 1);
      noStroke();
      fill(C.ink);
      textAlign(CENTER, CENTER);
      textSize(8);
      textStyle(BOLD);
      text('XXX', 0, 8);
      fill(255, 255, 255, 150);
      rect(-w / 2 + 4, -h / 2 + 28, 3, 10, 2);
      pop();
    },

    drawFx(M) {
      push();
      for (const f of this.fx) {
        f.x += f.vx;
        f.y += f.vy;
        const c = color(f.col);
        if (f.kind === 'dust') {
          f.vx *= 0.9;
          f.vy = f.vy * 0.9 - 0.05;
          f.life -= 0.06;
          c.setAlpha(190 * f.life);
          noStroke();
          fill(c);
          circle(f.x, f.y, f.r * (2.2 - f.life));
        } else if (f.kind === 'shard') {
          f.vy += 0.7;
          f.a += f.spin;
          f.life -= 0.035;
          stroke(C.ink);
          strokeWeight(1.5);
          fill(c);
          push();
          translate(f.x, f.y);
          rotate(f.a);
          triangle(-f.r, f.r * 0.6, f.r, f.r * 0.4, 0, -f.r);
          pop();
        } else if (f.kind === 'star') {
          f.vx *= 0.86;
          f.vy *= 0.86;
          f.life -= 0.07;
          stroke(c);
          strokeWeight(3);
          const r = f.r * f.life;
          line(f.x - r, f.y, f.x + r, f.y);
          line(f.x, f.y - r, f.x, f.y + r);
        } else {
          f.vy += 0.4; // cactus spines
          f.life -= 0.05;
          stroke(C.ink);
          strokeWeight(2);
          line(f.x, f.y, f.x - f.vx * 1.2, f.y - f.vy * 1.2);
        }
      }
      pop();
      this.fx = this.fx.filter((f) => f.life > 0 && f.y < SPEC.H + 20);
    },

    // a soft shadow on whatever is under the ball
    drawShadow(M) {
      if (M.state !== 'run') return;
      const under = [topAt(L.slide, M.x), topAt(L.shelf, M.x), topAt(L.awning, M.x), this.snakeTop(M.x), streetY(M.x)]
        .filter((f) => f !== null && f > M.y)
        .sort((p, q) => p - q)[0];
      if (under === undefined) return;
      const gap = under - (M.y + SPEC.BALL_R);
      const k = constrain(1 - gap / 160, 0, 1);
      push();
      noStroke();
      fill(40, 20, 10, 90 * k);
      ellipse(M.x, under + 2, 40 * (0.5 + 0.5 * k), 9 * (0.5 + 0.5 * k));
      pop();
    },

    drawWords(M) {
      push();
      textFont('Georgia');
      textStyle(BOLD);
      textAlign(CENTER, CENTER);
      for (const w of this.words) {
        const age = M.frame - w.born;
        const grow = constrain(age / 4, 0, 1);
        const fade = constrain((26 - age) / 8, 0, 1);
        const c = color(w.col);
        c.setAlpha(255 * fade);
        const k = color(C.ink);
        k.setAlpha(255 * fade);
        push();
        translate(w.x, w.y - age * 1.2);
        rotate(w.tilt);
        scale(0.4 + 0.6 * grow + 0.25 * sin(grow * PI));
        textSize(w.size);
        stroke(k);
        strokeWeight(6);
        strokeJoin(ROUND);
        fill(c);
        text(w.txt, 0, 0);
        pop();
      }
      pop();
      this.words = this.words.filter((w) => M.frame - w.born < 26);
    },
  });
}
