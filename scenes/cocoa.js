/* COCOA — Lily Coan — "Santa's Cocoa"
 * In a snowy workshop, the ball sets off a candy-cane seesaw, a row of gifts,
 * a toy train and a peppermint wheel that together pour Santa a mug of hot cocoa.
 */
{
  // layout: every number you are likely to tune, in one place
  const L = {
    entryRamp: [30, 160, 250, 186],
    backstop: [318, 96, 318, 214],
    // candy-cane seesaw: pivot, arm lengths, resting angle (right end down), the stop under its left end, tooth length
    seesaw: { px: 330, py: 262, left: 140, right: 150, rest: 0.3, stopL: [196, 312], tooth: 34 },
    snowRamp: [410, 336, 560, 386],    // the snowball waits here behind the seesaw's tooth
    snowball: { r: 18 },
    shelf: [540, 460, 800, 460],       // the gifts stand here
    gifts: { x0: 622, n: 4, gap: 50, w: 12, h: 80 },
    curb: [548, 428, 548, 460],        // keeps the snowball on the shelf after it bounces back
    trainLip: [808, 460, 862, 460],
    trainTrack: [856, 461, 960, 492],
    buffer: [962, 450, 962, 494],      // the buffer stop at the end of the train's track
    train: { x: 856, w: 54, h: 22, cabW: 20, cabH: 40 },
    level2: [250, 345, 130, 378],      // under the seesaw, heading left
    leftWall: [52, 260, 52, 540],
    level3: [60, 480, 1000, 546],      // the long run back to the right
    // gingerbread gate: pinned at (x, y) with arms up and down. The ribbon ties to the top arm (tie: offset from the pin).
    // The post stops the top arm, so the ball cannot push the gate open.
    gate: { x: 515, y: 449, up: 45, down: 54, tie: -41, post: [504, 420] },
    endWall: [1050, 495, 1050, 590],   // stops the ball at the end of the long run
    level4: [1040, 598, 900, 614],     // heading left, briefly
    turnWall: [852, 590, 852, 690],
    level5: [858, 666, 1190, 714],     // the last run, steeply down into the lift
    // peppermint paddle wheel over the last run, and the cocoa pot it tips
    wheel: { x: 1120, y: 630, r: 40, paddles: 4, turn: 0 },
    pot: { px: 1150, py: 522, w: 40, h: 34, leverTip: [1141, 609], pourAt: 0.03 },  // pourAt: how far it must tip before cocoa flows
  };


  registerScene({
    name: 'cocoa',
    seed: 7,
    voice: 'bell',
    pipe: { line: '#f4f8ff', weight: 4 },
    ball: { outline: '#4a1e0e', rim: 'rgba(255,255,255,0.75)' },

    build(M) {
      this.walls = [];
      for (const k of ['entryRamp', 'backstop', 'snowRamp', 'shelf', 'curb', 'trainLip', 'trainTrack', 'buffer', 'level2', 'leftWall', 'level3', 'endWall', 'level4', 'turnWall', 'level5']) {
        const b = M.wall(...L[k]);
        b.key = k; // remembered so the drawing can tell rails from planks
        this.walls.push(b);
      }

      // 1. candy-cane seesaw: one body made of a plank and a downward tooth at its right end
      const s = L.seesaw;
      const plank = Bodies.rectangle(s.px + (s.right - s.left) / 2, s.py, s.left + s.right, 12);
      const tooth = Bodies.rectangle(s.px + s.right - 5, s.py + s.tooth / 2, 10, s.tooth);
      this.seesaw = Body.create({ parts: [plank, tooth], label: 'seesaw', friction: 0.05 });
      Body.setDensity(this.seesaw, 0.0006);
      // for drawing: where each part sits relative to the body's centre, before it is tipped
      const off = (part, body) => ({ x: part.position.x - body.position.x, y: part.position.y - body.position.y });
      this.sawLocal = { plank: { ...off(plank, this.seesaw), w: s.left + s.right, h: 12 }, tooth: { ...off(tooth, this.seesaw), w: 10, h: s.tooth } };
      Body.rotate(this.seesaw, s.rest, { x: s.px, y: s.py });
      M.add(this.seesaw);
      M.pin(this.seesaw, s.px, s.py);
      this.stop = M.add(Bodies.rectangle(s.stopL[0], s.stopL[1], 16, 14, { isStatic: true, label: 'stop' }));

      // 2. the snowball waits on its little ramp, just behind the tooth
      const sr = L.snowRamp;
      const toothLeft = Math.min(...tooth.vertices.map((v) => v.x));
      const sx = toothLeft - L.snowball.r - 1;
      const sy = lerp(sr[1], sr[3], (sx - sr[0]) / (sr[2] - sr[0])) - 6 - L.snowball.r - 1;
      this.snow = M.add(Bodies.circle(sx, sy, L.snowball.r, { density: 0.003, friction: 0, frictionStatic: 0, frictionAir: 0.001, restitution: 0.1, label: 'snowball' }));

      // 3. gift boxes stand on the shelf like dominoes
      const g = L.gifts;
      this.gifts = [];
      for (let i = 0; i < g.n; i++) {
        this.gifts.push(M.add(Bodies.rectangle(g.x0 + i * g.gap, L.shelf[1] - 6 - g.h / 2, g.w, g.h, { density: 0.001, friction: 0.1, label: 'gift' })));
      }

      // 4. the toy train waits on a flat lip, right at the top of its sloping track.
      //    Its tall cab at the back is what the last gift hits, so the gift pushes it forward over the edge.
      const t = L.train;
      const top = L.trainLip[1] - 6;
      const base = Bodies.rectangle(t.x, top - t.h / 2, t.w, t.h);
      const cab = Bodies.rectangle(t.x - t.w / 2 + t.cabW / 2, top - t.h - t.cabH / 2, t.cabW, t.cabH);
      this.train = Body.create({ parts: [base, cab], label: 'train', friction: 0.001, frictionStatic: 0.05 });
      Body.setDensity(this.train, 0.0015);
      M.add(this.train);
      this.trainLocal = { base: off(base, this.train), cab: off(cab, this.train) };
      this.trainBack = { x: t.x - t.w / 2 + 3, y: top - t.h / 2 }; // where the ribbon ties on, in the world

      // 5. the gingerbread gate hangs across the long run. The ball pushes its bottom right,
      //    which turns its top arm left into the post, so it stays shut.
      const gt = L.gate;
      this.gate = Bodies.rectangle(gt.x, gt.y + (gt.down - gt.up) / 2, 12, gt.up + gt.down, {
        density: 0.0005, restitution: 0, label: 'gate', collisionFilter: { category: 0x0008, mask: 0x0042 }, // touches only the ball and its post
      });
      M.add(this.gate);
      M.pin(this.gate, gt.x, gt.y);
      this.post = M.add(Bodies.rectangle(gt.post[0], gt.post[1], 8, 8, { isStatic: true, label: 'post', collisionFilter: { category: 0x0040, mask: 0x0008 } }));

      // 6. the ribbon: a taut tie from the gate's top arm to the back of the train.
      //    When the train runs down its track, it pulls the top arm right, which swings the gate's bottom up and back.
      this.gateEnd = { x: 0, y: gt.y + gt.tie - this.gate.position.y };
      this.trainEnd = { x: this.trainBack.x - this.train.position.x, y: this.trainBack.y - this.train.position.y };
      this.ribbon = M.add(Constraint.create({ bodyA: this.gate, pointA: this.gateEnd, bodyB: this.train, pointB: this.trainEnd, stiffness: 1 }));

      // 7. peppermint paddle wheel, pinned at its centre. Only the ball and the pot's lever can touch it.
      const w = L.wheel;
      const blades = [];
      for (let i = 0; i < w.paddles; i++) {
        const a = (i / w.paddles) * TWO_PI + w.turn;
        blades.push(Bodies.rectangle(w.x + Math.cos(a) * w.r / 2, w.y + Math.sin(a) * w.r / 2, w.r, 6, { angle: a }));
      }
      this.wheel = Body.create({ parts: blades, label: 'wheel', collisionFilter: { category: 0x0010, mask: 0x0022 } });
      Body.setDensity(this.wheel, 0.0006);
      M.add(this.wheel);
      M.pin(this.wheel, w.x, w.y);

      // 8. the cocoa pot hangs from a pin like a pendulum. A lever reaches down from it into the wheel's path,
      //    so when the wheel turns, a paddle lifts the lever and tips the pot to pour.
      const pt = L.pot;
      const potBody = Bodies.rectangle(pt.px, pt.py + 8 + pt.h / 2, pt.w, pt.h);
      const lx1 = pt.px - pt.w / 2 + 4, ly1 = pt.py + 8 + pt.h;
      const [lx2, ly2] = pt.leverTip;
      const lever = Bodies.rectangle((lx1 + lx2) / 2, (ly1 + ly2) / 2, 6, Math.hypot(lx2 - lx1, ly2 - ly1), { angle: Math.atan2(lx1 - lx2, ly2 - ly1) });
      this.pot = Body.create({ parts: [potBody, lever], label: 'pot', collisionFilter: { category: 0x0020, mask: 0x0010 } });
      Body.setDensity(this.pot, 0.0005);
      const at = (x, y) => ({ x: x - this.pot.position.x, y: y - this.pot.position.y });
      this.potLocal = { body: off(potBody, this.pot), l1: at(lx1, ly1), l2: at(lx2, ly2) };
      // start it hanging at rest: turn it so its centre of mass sits straight below the pin
      Body.rotate(this.pot, Math.atan2(this.pot.position.x - pt.px, this.pot.position.y - pt.py), { x: pt.px, y: pt.py });
      M.add(this.pot);
      M.pin(this.pot, pt.px, pt.py);

      // ---------- the look: everything from here on is drawing state. None of it touches the ball. ----------
      this.flakes = [];
      for (let i = 0; i < 150; i++) {
        this.flakes.push({ x: random(-20, SPEC.W + 20), y: random(SPEC.H), r: random(1.2, 3.4), v: random(0.5, 1.6), sway: random(6, 22), ph: random(TWO_PI), front: random() < 0.35 });
      }
      this.puffs = [];   // snow and sparkle bursts
      this.smoke = [];   // the train's smoke
      this.drops = [];   // cocoa on its way to the mug
      this.cocoa = 0;    // how full Santa's mug is, 0 to 1
      this.ev = {};      // the frame each big moment happened, so each plays its sound once
      this.giftDown = this.gifts.map(() => false);
      this.lastGift = -99;
      this.trainX0 = this.train.position.x;
      this.bg = this.makeBackground();
    },

    cleanup() {
      if (this.bg) this.bg.remove();
      this.bg = null;
    },

    /* ---------- colours ---------- */
    C: {
      skyTop: '#0d2244', skyBottom: '#4f7db3', hillFar: '#b9cde6', hillNear: '#e9f1fb', snow: '#fbfdff', snowShade: '#cfdcee',
      wood: '#9a6239', woodDark: '#5e3820', red: '#d62839', green: '#1f7a4d', gold: '#f2c14e', cream: '#fff6e5',
      cocoa: '#5a2f1b', copper: '#c0703f', gingerbread: '#b5672f', pine: '#1d4a47', skin: '#f6c9a8',
    },
    giftColors: ['#d62839', '#1f7a4d', '#3f6fd8', '#8e44ad'],

    /* The rolling snowy hills behind everything: the elves stand on this line. */
    hillY(x) {
      return 330 + 25 * Math.sin(x * 0.006) + 15 * Math.sin(x * 0.017 + 1);
    },

    /* Everything that never moves is painted once into an image when the scene starts. */
    makeBackground() {
      const C = this.C;
      const W = SPEC.W, H = SPEC.H;
      const g = createGraphics(W, H);
      g.pixelDensity(1);
      // twilight sky
      const top = color(C.skyTop), bottom = color(C.skyBottom);
      for (let y = 0; y < H; y += 2) {
        g.stroke(lerpColor(top, bottom, constrain(y / 520, 0, 1)));
        g.strokeWeight(2);
        g.line(0, y, W, y);
      }
      // stars
      g.noStroke();
      for (let i = 0; i < 110; i++) {
        g.fill(255, 255, 255, random(80, 230));
        g.circle(random(W), random(300), random(1, 2.6));
      }
      // moon with a soft glow
      for (let r = 90; r > 34; r -= 8) {
        g.fill(255, 248, 220, 10);
        g.circle(960, 72, r * 2);
      }
      g.fill('#fff8dc');
      g.circle(960, 72, 64);
      g.fill(230, 222, 190);
      g.circle(948, 64, 10);
      g.circle(972, 84, 7);
      // far hills
      g.fill(C.hillFar);
      g.beginShape();
      g.vertex(0, H);
      for (let x = 0; x <= W; x += 10) g.vertex(x, this.hillY(x));
      g.vertex(W, H);
      g.endShape(CLOSE);
      // pine trees on the hills
      const pine = (x, y, h) => {
        g.noStroke();
        g.fill(C.woodDark);
        g.rect(x - 3, y - 8, 6, 10);
        for (let k = 0; k < 3; k++) {
          const w = h * (0.55 - k * 0.12);
          const yy = y - 6 - k * h * 0.28;
          g.fill(C.pine);
          g.triangle(x - w, yy, x + w, yy, x, yy - h * 0.42);
          g.fill(C.snow);
          g.triangle(x - w * 0.35, yy - h * 0.27, x + w * 0.35, yy - h * 0.27, x, yy - h * 0.42);
        }
      };
      for (const [x, h] of [[30, 70], [90, 52], [390, 64], [470, 46], [620, 58], [760, 72], [930, 50], [990, 66], [1250, 60]]) pine(x, this.hillY(x) + 6, h);
      // a cosy cabin up on the hill
      const cx = 1040, cy = this.hillY(1040) + 4;
      g.fill('#7b4a2b');
      g.rect(cx - 70, cy - 70, 140, 70);
      g.stroke('#5e3820');
      g.strokeWeight(1.5);
      for (let y = cy - 62; y < cy; y += 10) g.line(cx - 70, y, cx + 70, y);
      g.noStroke();
      g.fill('#5e3820');
      g.rect(cx + 30, cy - 118, 18, 40);
      g.fill(C.snow);
      g.rect(cx + 27, cy - 122, 24, 7, 3);
      g.fill('#8f2d2d');
      g.triangle(cx - 88, cy - 68, cx + 88, cy - 68, cx, cy - 122);
      g.fill(C.snow);
      g.beginShape();
      g.vertex(cx - 92, cy - 66);
      g.vertex(cx, cy - 124);
      g.vertex(cx + 92, cy - 66);
      g.vertex(cx + 80, cy - 62);
      g.vertex(cx, cy - 112);
      g.vertex(cx - 80, cy - 62);
      g.endShape(CLOSE);
      for (const wx of [cx - 44, cx + 22]) {
        g.fill(255, 210, 120, 60);
        g.circle(wx + 11, cy - 38, 46);
        g.fill('#ffd46b');
        g.rect(wx, cy - 50, 22, 22, 2);
        g.stroke('#5e3820');
        g.strokeWeight(2);
        g.line(wx + 11, cy - 50, wx + 11, cy - 28);
        g.line(wx, cy - 39, wx + 22, cy - 39);
        g.noStroke();
      }
      // drifts of snow along the bottom, where the reindeer wait
      g.fill(C.hillNear);
      g.beginShape();
      g.vertex(0, H);
      for (let x = 0; x <= W; x += 10) g.vertex(x, 668 + 10 * Math.sin(x * 0.012) + (x > 640 ? (x - 640) * 0.08 : 0));
      g.vertex(W, H);
      g.endShape(CLOSE);
      // the sign: the scene's title and maker
      g.stroke(C.woodDark);
      g.strokeWeight(3);
      g.line(520, 0, 540, 30);
      g.line(760, 0, 740, 30);
      g.noStroke();
      g.fill(C.woodDark);
      g.rect(486, 26, 308, 66, 10);
      g.fill(C.wood);
      g.rect(492, 30, 296, 58, 8);
      g.fill(C.snow);
      g.rect(484, 22, 312, 10, 5);
      for (let x = 494; x < 790; x += 22) g.ellipse(x, 24, 18, 10);
      g.textFont('Georgia');
      g.textAlign(CENTER, CENTER);
      g.textStyle(BOLDITALIC);
      g.textSize(28);
      g.fill(C.cream);
      g.text("Santa's Cocoa", 640, 54);
      g.textStyle(NORMAL);
      g.textSize(13);
      g.fill('#ffe2b0');
      g.text('a winter machine by Lily Coan', 640, 78);
      return g;
    },

    /* A snow or sparkle burst, used whenever something gets hit. */
    burst(x, y, n, col, power = 1) {
      for (let i = 0; i < n; i++) {
        const a = random(PI, TWO_PI);
        const sp = random(1, 4) * power;
        this.puffs.push({ x, y, vx: cos(a) * sp, vy: sin(a) * sp, r: random(2, 5), life: 1, col });
      }
    },

    hit(M, h) {
      const p = constrain(h.speed / 8, 0.15, 1); // a tap is 0.15, a hard hit is 1
      if (h.label === 'seesaw') {
        M.note(74, 0.35 + 0.4 * p, 'bell');
        this.burst(h.x, h.y, 10, this.C.snow, 1.4);
      } else if (h.label === 'gate') {
        M.note(57, 0.3 + 0.3 * p, 'thunk');
        this.burst(h.x, h.y, 6, '#e7a96b');
      } else if (h.label === 'wheel') {
        M.note(81, 0.3 + 0.35 * p, 'pluck');
        this.burst(h.x, h.y, 8, '#ff5a6a');
      } else {
        M.note(43 + floor(p * 9), 0.18 + 0.45 * p, 'thunk');
        this.burst(h.x, h.y, floor(3 + 10 * p), this.C.snow, 0.6 + p);
      }
    },

    /* What the machine does on its own, frame by frame: sounds and reactions for each stage of the chain. */
    react(M) {
      const ev = this.ev;
      this.gifts.forEach((g, i) => {
        if (!this.giftDown[i] && g.angle > 0.6) {
          this.giftDown[i] = true;
          this.lastGift = M.frame;
          M.note(67 + i * 3, 0.45, 'pluck');
          this.burst(g.position.x + 20, g.position.y - 10, 8, this.giftColors[i]);
        }
      });
      if (ev.train === undefined && this.train.position.x > this.trainX0 + 4) {
        ev.train = M.frame;
        M.note(79, 0.5, 'bell'); // toot...
        M.note(43, 0.3, 'whoosh');
      }
      if (ev.train !== undefined && M.frame === ev.train + 6) M.note(76, 0.45, 'bell'); // ...toot!
      if (ev.gate === undefined && this.gate.angle > 0.8) {
        ev.gate = M.frame;
        M.note(84, 0.45, 'bell');
      }
      if (ev.wheel === undefined && Math.abs(this.wheel.angle) > 0.15) ev.wheel = M.frame;
      if (ev.pour === undefined && this.pot.angle > L.pot.pourAt) ev.pour = M.frame;
      if (ev.pour !== undefined) {
        const k = M.frame - ev.pour;
        if (k <= 9 && k % 3 === 0) M.note([72, 76, 79, 84][k / 3], 0.5, 'bell'); // a rising chime
        if (k >= 12 && k <= 33 && k % 3 === 0) M.note(k % 6 ? 93 : 96, 0.2, 'bell'); // sleigh bells
      }
      // the train puffs smoke while it moves
      const tv = Body.getSpeed(this.train);
      if (tv > 0.3 && M.frame % 2 === 0) {
        const st = this.local(this.train, this.trainLocal.base.x + 16, this.trainLocal.base.y - 30);
        this.smoke.push({ x: st.x, y: st.y, r: random(6, 10), life: 1, vx: random(-0.6, 0.2) });
      }
      // cocoa pours while the pot is tipped
      if (this.pot.angle > L.pot.pourAt) {
        const sp = this.spout();
        for (let i = 0; i < 3; i++) this.drops.push({ x: sp.x + random(-1.5, 1.5), y: sp.y, vx: random(0.2, 0.8), vy: random(0.5, 1.5) });
      }
    },

    /* A point given in a body's own (untipped) coordinates, turned into world coordinates. */
    local(body, lx, ly) {
      const c = Math.cos(body.angle), s = Math.sin(body.angle);
      return { x: body.position.x + c * lx - s * ly, y: body.position.y + s * lx + c * ly };
    },

    spout() {
      const b = this.potLocal.body;
      return this.local(this.pot, b.x + 38, b.y - 15);
    },

    mug: { x: 1182, y: 578 },

    /* A candy-cane stick: white with red diagonal stripes. */
    candy(cx, cy, w, h) {
      const ctx = drawingContext;
      push();
      translate(cx, cy);
      noStroke();
      fill(255);
      rect(-w / 2, -h / 2, w, h, Math.min(w, h) / 2);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w, h);
      ctx.clip();
      stroke(this.C.red);
      strokeWeight(4);
      const d = Math.max(w, h);
      for (let t = -d - 12; t < d + 12; t += 12) {
        if (w >= h) line(t, h / 2, t + h, -h / 2);
        else line(-w / 2, t, w / 2, t + w);
      }
      ctx.restore();
      pop();
    },

    drawWalls() {
      const C = this.C;
      for (const w of this.walls) {
        let { x1, y1, x2, y2 } = w.seg;
        if (x2 < x1) [x1, y1, x2, y2] = [x2, y2, x1, y1]; // draw left to right, so "up" is up
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const len = Math.hypot(x2 - x1, y2 - y1);
        push();
        translate((x1 + x2) / 2, (y1 + y2) / 2);
        rotate(ang);
        noStroke();
        if (w.key === 'trainTrack' || w.key === 'trainLip') {
          // rails on sleepers
          fill(C.woodDark);
          for (let x = -len / 2 + 4; x < len / 2; x += 12) rect(x, -2, 7, 8, 1);
          fill('#9aa6b8');
          rect(-len / 2, -6, len, 4, 2);
        } else {
          fill(C.woodDark);
          rect(-len / 2, -6, len, 12, 3);
          fill(C.wood);
          rect(-len / 2, -6, len, 7, 3);
          stroke(C.woodDark);
          strokeWeight(1);
          for (let x = -len / 2 + 30; x < len / 2 - 4; x += 36) line(x, -5, x, 5);
          noStroke();
          if (Math.abs(Math.cos(ang)) > 0.5) {
            // a soft cap of snow along the top
            fill(C.snow);
            rect(-len / 2 - 2, -10, len + 4, 6, 3);
            for (let i = 0, x = -len / 2 + 6; x < len / 2 - 4; i++, x += 22) ellipse(x, -9, 16 + 6 * Math.sin(i * 2.3), 7 + 2 * Math.sin(i * 1.7));
            // icicles underneath
            fill(225, 240, 255, 200);
            for (let i = 0, x = -len / 2 + 14; x < len / 2 - 8; i++, x += 31) triangle(x - 3, 6, x + 3, 6, x, 12 + 6 * Math.abs(Math.sin(i * 1.9)));
          }
        }
        pop();
        if (Math.abs(x2 - x1) < 1) {
          // snow on top of a post
          fill(C.snow);
          ellipse(x1, Math.min(y1, y2) - 3, 18, 9);
        }
      }
    },

    drawSeesaw() {
      const C = this.C;
      const s = this.seesaw;
      const L1 = this.sawLocal;
      push();
      translate(s.position.x, s.position.y);
      rotate(s.angle);
      this.candy(L1.tooth.x, L1.tooth.y, L1.tooth.w, L1.tooth.h);
      this.candy(L1.plank.x, L1.plank.y, L1.plank.w, L1.plank.h);
      pop();
      // its stand and pin
      noStroke();
      fill(C.woodDark);
      triangle(L.seesaw.px - 14, L.seesaw.py + 34, L.seesaw.px + 14, L.seesaw.py + 34, L.seesaw.px, L.seesaw.py);
      fill(C.gold);
      circle(L.seesaw.px, L.seesaw.py, 10);
      // the stop under its left end: a little wrapped box
      const b = this.stop.bounds;
      fill(C.green);
      rect(b.min.x, b.min.y, b.max.x - b.min.x, b.max.y - b.min.y, 2);
      fill(C.gold);
      rect(this.stop.position.x - 2, b.min.y, 4, b.max.y - b.min.y);
    },

    drawSnowball() {
      const p = this.snow.position;
      const r = L.snowball.r;
      noStroke();
      fill(this.C.snowShade);
      circle(p.x, p.y, r * 2);
      fill(this.C.snow);
      circle(p.x - 2, p.y - 2, r * 1.7);
      fill(255);
      circle(p.x - 6, p.y - 7, 6);
    },

    drawGifts() {
      const C = this.C;
      const g = L.gifts;
      this.gifts.forEach((b, i) => {
        push();
        translate(b.position.x, b.position.y);
        rotate(b.angle);
        noStroke();
        fill(this.giftColors[i]);
        rect(-g.w / 2 - 2, -g.h / 2, g.w + 4, g.h, 2);
        fill(255, 255, 255, 40);
        rect(-g.w / 2 - 2, -g.h / 2, 4, g.h);
        fill(C.gold);
        rect(-1.5, -g.h / 2, 3, g.h);
        rect(-g.w / 2 - 2, -12, g.w + 4, 3);
        // the bow
        ellipse(-5, -g.h / 2 - 3, 10, 7);
        ellipse(5, -g.h / 2 - 3, 10, 7);
        circle(0, -g.h / 2 - 2, 4);
        pop();
      });
    },

    drawTrain() {
      const C = this.C;
      const t = L.train;
      const T = this.trainLocal;
      push();
      translate(this.train.position.x, this.train.position.y);
      rotate(this.train.angle);
      noStroke();
      const bx = T.base.x, by = T.base.y;
      // smokestack and dome (just for looks)
      fill('#222831');
      rect(bx + 12, by - t.h / 2 - 18, 9, 18, 2);
      rect(bx + 9, by - t.h / 2 - 22, 15, 5, 2);
      fill(C.gold);
      ellipse(bx + 2, by - t.h / 2 - 2, 12, 10);
      // body
      fill(C.red);
      rect(bx - t.w / 2, by - t.h / 2, t.w, t.h, 4);
      fill(C.gold);
      rect(bx - t.w / 2, by + 2, t.w, 3);
      // cow catcher
      fill('#222831');
      triangle(bx + t.w / 2, by + t.h / 2 - 2, bx + t.w / 2, by - 2, bx + t.w / 2 + 10, by + t.h / 2 - 2);
      // cab
      fill(C.green);
      rect(T.cab.x - t.cabW / 2, T.cab.y - t.cabH / 2, t.cabW, t.cabH, 3);
      fill('#ffd46b');
      rect(T.cab.x - t.cabW / 2 + 4, T.cab.y - t.cabH / 2 + 6, t.cabW - 8, 12, 2);
      fill('#222831');
      rect(T.cab.x - t.cabW / 2 - 3, T.cab.y - t.cabH / 2 - 4, t.cabW + 6, 6, 2);
      // wheels, turning as it rolls
      const turn = (this.train.position.x - this.trainX0) / 7;
      for (const wx of [-18, 0, 18]) {
        push();
        translate(bx + wx, by + t.h / 2);
        rotate(turn);
        fill('#222831');
        circle(0, 0, 14);
        stroke(C.gold);
        strokeWeight(2);
        line(-5, 0, 5, 0);
        noStroke();
        pop();
      }
      pop();
    },

    drawRibbon() {
      const a = Constraint.pointAWorld(this.ribbon);
      const b = Constraint.pointBWorld(this.ribbon);
      stroke(this.C.red);
      strokeWeight(3);
      line(a.x, a.y, b.x, b.y);
      stroke(255, 255, 255, 120);
      strokeWeight(1);
      line(a.x, a.y - 1, b.x, b.y - 1);
      noStroke();
      fill(this.C.red);
      ellipse(a.x - 5, a.y - 3, 9, 6);
      ellipse(a.x + 5, a.y - 3, 9, 6);
    },

    drawGate() {
      const C = this.C;
      const gt = L.gate;
      const len = gt.up + gt.down;
      push();
      translate(this.gate.position.x, this.gate.position.y);
      rotate(this.gate.angle);
      noStroke();
      fill(C.gingerbread);
      rect(-8, -len / 2, 16, len, 7);
      noFill();
      stroke(C.snow);
      strokeWeight(2);
      beginShape();
      for (let y = -len / 2 + 6, i = 0; y < len / 2 - 4; y += 7, i++) vertex(i % 2 ? 4 : -4, y);
      endShape();
      noStroke();
      fill(C.red);
      circle(0, len / 2 - 12, 6);
      fill(C.green);
      circle(0, len / 2 - 24, 6);
      pop();
      fill(C.gold);
      circle(gt.x, gt.y, 9);
      // the stop post: a peppermint
      const p = this.post.position;
      fill(255);
      circle(p.x, p.y, 12);
      fill(C.red);
      arc(p.x, p.y, 12, 12, 0, HALF_PI);
      arc(p.x, p.y, 12, 12, PI, PI + HALF_PI);
    },

    drawWheel() {
      const C = this.C;
      const w = L.wheel;
      for (let i = 0; i < w.paddles; i++) {
        const a = this.wheel.angle + w.turn + (i / w.paddles) * TWO_PI;
        push();
        translate(w.x, w.y);
        rotate(a);
        this.candy(w.r / 2, 0, w.r, 8);
        pop();
      }
      // the peppermint hub
      push();
      translate(w.x, w.y);
      rotate(this.wheel.angle);
      noStroke();
      fill(255);
      circle(0, 0, 32);
      fill(C.red);
      for (let k = 0; k < 8; k += 2) arc(0, 0, 32, 32, (k * PI) / 4, ((k + 1) * PI) / 4);
      fill(C.gold);
      circle(0, 0, 7);
      pop();
    },

    drawPot() {
      const C = this.C;
      const pt = L.pot;
      const P = this.potLocal;
      // the hanger: a wooden arm from the lift tube with a rope down to the pin
      stroke(C.woodDark);
      strokeWeight(7);
      line(1208, 496, 1140, 496);
      strokeWeight(2);
      line(pt.px, 496, pt.px, pt.py);
      noStroke();
      fill(C.snow);
      rect(1138, 488, 72, 6, 3);
      push();
      translate(this.pot.position.x, this.pot.position.y);
      rotate(this.pot.angle);
      // the lever down to the wheel
      stroke(C.woodDark);
      strokeWeight(6);
      line(P.l1.x, P.l1.y, P.l2.x, P.l2.y);
      noStroke();
      fill(C.gold);
      circle(P.l2.x, P.l2.y, 9);
      // the pot
      const bx = P.body.x, by = P.body.y;
      fill(C.copper);
      quad(bx + 18, by - 6, bx + 38, by - 18, bx + 40, by - 13, bx + 20, by + 4); // spout
      rect(bx - 23, by - 18, 46, 36, 12);
      fill(255, 220, 180, 90);
      rect(bx - 17, by - 12, 8, 22, 4);
      fill('#8a4a26');
      arc(bx, by - 18, 30, 18, PI, TWO_PI);
      circle(bx, by - 28, 7);
      noFill();
      stroke('#8a4a26');
      strokeWeight(4);
      arc(bx - 24, by, 18, 22, HALF_PI, PI + HALF_PI);
      pop();
      fill(C.gold);
      noStroke();
      circle(pt.px, pt.py, 8);
    },

    drawCocoa(M) {
      const C = this.C;
      const m = this.mug;
      // drops of cocoa falling into the mug
      noStroke();
      fill(C.cocoa);
      for (const d of this.drops) {
        d.x += d.vx;
        d.y += d.vy;
        d.vy += 0.5;
        if (d.y > m.y - 10) {
          d.done = true;
          this.cocoa = Math.min(1, this.cocoa + 0.04);
        } else circle(d.x, d.y, 5);
      }
      this.drops = this.drops.filter((d) => !d.done);
      // the mug: white with a red stripe, held in Santa's mitten
      fill(255);
      rect(m.x - 11, m.y - 10, 22, 26, 4);
      noFill();
      stroke(255);
      strokeWeight(4);
      arc(m.x + 12, m.y + 3, 12, 14, -HALF_PI, HALF_PI);
      noStroke();
      fill(C.red);
      rect(m.x - 11, m.y + 4, 22, 4);
      if (this.cocoa > 0) {
        fill(C.cocoa);
        rect(m.x - 8, m.y - 7 + 14 * (1 - this.cocoa), 16, 14 * this.cocoa, 2);
      }
      if (this.cocoa > 0.7) {
        fill(255);
        circle(m.x - 3, m.y - 9, 6);
        circle(m.x + 3, m.y - 10, 5);
      }
      // steam once it is full enough
      if (this.cocoa > 0.4) {
        noFill();
        stroke(255, 255, 255, 120);
        strokeWeight(2);
        for (let k = 0; k < 2; k++) {
          beginShape();
          for (let i = 0; i < 6; i++) {
            const yy = m.y - 14 - i * 6;
            vertex(m.x - 4 + k * 8 + 3 * Math.sin(M.frame * 0.15 + i * 0.9 + k * 2), yy);
          }
          endShape();
        }
        noStroke();
      }
      fill(C.red);
      circle(m.x - 12, m.y + 4, 13); // Santa's mitten
      fill(255);
      rect(m.x - 22, m.y - 2, 8, 12, 3);
    },

    drawSanta(M) {
      const C = this.C;
      const x = 1092, y = 470;
      const happy = this.cocoa > 0.6;
      noStroke();
      // the arm reaching out to the mug
      stroke(C.red);
      strokeWeight(13);
      line(x + 26, y - 8, this.mug.x - 20, this.mug.y + 4);
      // the other arm waves once the mug is full
      const wave = happy ? Math.sin(M.frame * 0.4) * 0.5 : 0;
      push();
      translate(x - 28, y - 8);
      rotate(happy ? -2.2 + wave : 0.5);
      line(0, 0, 0, 40);
      noStroke();
      fill(C.red);
      circle(0, 44, 13);
      pop();
      noStroke();
      fill(C.red);
      ellipse(x, y + 18, 76, 88);
      fill('#222831');
      rect(x - 38, y + 22, 76, 10);
      fill(C.gold);
      rect(x - 7, y + 20, 14, 14, 2);
      fill(255);
      rect(x - 4, y - 24, 8, 78, 4);
      // head, beard and hat
      fill(C.skin);
      circle(x, y - 42, 38);
      fill(255);
      ellipse(x, y - 24, 46, 36);
      ellipse(x - 8, y - 34, 18, 9);
      ellipse(x + 8, y - 34, 18, 9);
      fill(happy ? '#ff7a8a' : '#f4a3a3');
      circle(x - 11, y - 42, 9);
      circle(x + 11, y - 42, 9);
      fill('#222831');
      if (happy) {
        // happy, closed eyes
        noFill();
        stroke('#222831');
        strokeWeight(2);
        arc(x - 7, y - 47, 7, 6, PI, TWO_PI);
        arc(x + 7, y - 47, 7, 6, PI, TWO_PI);
        noStroke();
      } else {
        circle(x - 7, y - 47, 4);
        circle(x + 7, y - 47, 4);
      }
      fill(C.red);
      triangle(x - 20, y - 56, x + 20, y - 56, x + 30, y - 88);
      fill(255);
      rect(x - 22, y - 62, 44, 10, 5);
      circle(x + 31, y - 88, 11);
      // ho ho ho!
      if (this.ev.pour !== undefined && M.frame > this.ev.pour + 10) {
        const k = constrain((M.frame - this.ev.pour - 10) / 6, 0, 1);
        push();
        translate(x - 70, y - 92);
        scale(Math.max(k, 0.01));
        fill(255);
        rect(-52, -18, 104, 34, 14);
        triangle(20, 14, 40, 14, 52, 30);
        fill(C.red);
        textFont('Georgia');
        textStyle(BOLDITALIC);
        textAlign(CENTER, CENTER);
        textSize(17);
        text('Ho ho ho!', 0, -1);
        pop();
      }
    },

    drawElf(x, yFeet, coat, cheer, M) {
      const C = this.C;
      const hop = cheer ? Math.abs(Math.sin(M.frame * 0.45)) * 10 : 0;
      const y = yFeet - hop;
      noStroke();
      fill('#2b1b10');
      ellipse(x - 5, y - 2, 9, 5);
      ellipse(x + 5, y - 2, 9, 5);
      fill(coat);
      triangle(x - 12, y - 4, x + 12, y - 4, x, y - 34);
      // arms: up when cheering
      stroke(coat);
      strokeWeight(4);
      if (cheer) {
        line(x - 5, y - 24, x - 14, y - 40);
        line(x + 5, y - 24, x + 14, y - 40);
      } else {
        line(x - 5, y - 24, x - 12, y - 12);
        line(x + 5, y - 24, x + 12, y - 12);
      }
      noStroke();
      fill(C.skin);
      circle(x, y - 38, 14);
      triangle(x - 6, y - 40, x - 13, y - 44, x - 6, y - 36);
      triangle(x + 6, y - 40, x + 13, y - 44, x + 6, y - 36);
      fill(C.red);
      triangle(x - 8, y - 42, x + 8, y - 42, x + 12, y - 58);
      fill(C.gold);
      circle(x + 12, y - 58, 5);
    },

    drawReindeer(x, yFeet, lead, hop) {
      const y = yFeet - hop;
      stroke('#5b3a24');
      strokeWeight(3);
      for (const lx of [-16, -9, 11, 18]) line(x + lx, y - 18, x + lx, y);
      noStroke();
      fill('#8b5a3c');
      ellipse(x, y - 24, 50, 22);
      fill('#f3e2c7');
      ellipse(x + 2, y - 19, 26, 9);
      fill('#8b5a3c');
      quad(x - 18, y - 30, x - 10, y - 30, x - 22, y - 50, x - 30, y - 46); // neck
      ellipse(x - 30, y - 50, 20, 14);
      ellipse(x - 39, y - 47, 12, 9);
      fill('#222831');
      circle(x - 31, y - 53, 3);
      // the lead reindeer's nose glows red; the other's is dark
      if (lead) {
        fill(255, 60, 60, 70);
        circle(x - 45, y - 47, 14);
        fill('#ff3b3b');
      } else fill('#3a2a20');
      circle(x - 45, y - 47, 6);
      stroke('#c9a77c');
      strokeWeight(2);
      line(x - 28, y - 56, x - 24, y - 72);
      line(x - 25, y - 66, x - 18, y - 70);
      line(x - 33, y - 56, x - 38, y - 72);
      line(x - 37, y - 66, x - 44, y - 69);
      noStroke();
    },

    drawSleigh() {
      const C = this.C;
      const x = 430, y = 676;
      noStroke();
      // the sack of toys
      fill('#a0522d');
      ellipse(x + 10, y - 50, 60, 46);
      fill(this.giftColors[2]);
      rect(x - 20, y - 74, 18, 18, 2);
      fill(this.giftColors[1]);
      rect(x + 18, y - 80, 16, 22, 2);
      fill(C.red);
      beginShape();
      vertex(x - 46, y - 44);
      vertex(x + 40, y - 44);
      vertex(x + 56, y - 66);
      vertex(x + 62, y - 30);
      vertex(x - 40, y - 18);
      endShape(CLOSE);
      fill(C.gold);
      rect(x - 44, y - 46, 98, 4, 2);
      noFill();
      stroke(C.gold);
      strokeWeight(4);
      line(x - 44, y - 6, x + 50, y - 6);
      arc(x - 44, y - 16, 20, 20, HALF_PI, PI + HALF_PI);
      line(x - 30, y - 18, x - 30, y - 6);
      line(x + 30, y - 22, x + 30, y - 6);
      // the reins to the reindeer
      stroke('#5b3a24');
      strokeWeight(2);
      line(x - 44, y - 34, 300, 646);
      noStroke();
    },

    draw(M) {
      const C = this.C;
      const W = SPEC.W, H = SPEC.H;
      if (M.state === 'run') this.react(M);
      image(this.bg, 0, 0);

      // chimney smoke from the cabin, drifting with the frame count
      noStroke();
      for (let k = 0; k < 7; k++) {
        const t = ((M.frame * 0.5 + k * 18) % 126) / 126;
        fill(235, 240, 250, 150 * (1 - t));
        circle(1079 + 24 * t + 6 * Math.sin(t * 8 + k), this.hillY(1040) - 118 - 110 * t, 10 + 22 * t);
      }
      // a string of twinkling lights across the top
      stroke('#1b2b40');
      strokeWeight(1.5);
      noFill();
      beginShape();
      for (let x = 60; x <= 1190; x += 20) vertex(x, 12 + 10 * Math.sin(((x - 60) / 1130) * PI * 5) ** 2);
      endShape();
      noStroke();
      const bulbs = ['#ff4d5e', '#ffd46b', '#4fd18b', '#5aa9ff'];
      for (let i = 0, x = 70; x < 1190; i++, x += 30) {
        if (x > 470 && x < 810) continue;
        const yy = 14 + 10 * Math.sin(((x - 60) / 1130) * PI * 5) ** 2;
        const glow = 0.55 + 0.45 * Math.sin(M.frame * 0.15 + i * 1.7);
        const col = color(bulbs[i % 4]);
        col.setAlpha(70 * glow);
        fill(col);
        circle(x, yy + 5, 16);
        col.setAlpha(255);
        fill(col);
        ellipse(x, yy + 5, 7, 9);
      }

      // snow behind the machine
      const flakes = (front) => {
        noStroke();
        for (const f of this.flakes) {
          if (f.front !== front) continue;
          const y = ((f.y + M.frame * f.v) % (H + 20)) - 10;
          const x = f.x + f.sway * Math.sin(M.frame * 0.025 + f.ph);
          fill(255, 255, 255, front ? 210 : 140);
          circle(x, y, f.r * (front ? 1.3 : 1));
        }
      };
      flakes(false);

      // the audience
      const ev = this.ev;
      const since = (k) => (ev[k] === undefined ? 999 : M.frame - ev[k]);
      this.drawElf(700, this.hillY(700), C.green, M.frame - this.lastGift < 24 || since('pour') < 60, M);
      this.drawElf(860, this.hillY(860), '#2f8f5b', since('train') < 40 || since('pour') < 60, M);
      const hopK = since('pour');
      const hop = (d) => (hopK >= d && hopK < d + 40 ? Math.abs(Math.sin((hopK - d) * 0.3)) * 9 : 0);
      this.drawSleigh();
      this.drawReindeer(170, 664, true, hop(0));
      this.drawReindeer(270, 662, false, hop(5));
      this.drawSanta(M);

      // the machine
      this.drawWalls();
      this.drawRibbon();
      this.drawSeesaw();
      this.drawSnowball();
      this.drawGifts();
      this.drawTrain();
      this.drawGate();
      this.drawPot();
      this.drawWheel();
      this.drawCocoa(M);

      // smoke and snow bursts
      for (const s of this.smoke) {
        s.x += s.vx;
        s.y -= 0.9;
        s.r += 0.5;
        s.life -= 0.025;
        fill(230, 236, 245, 170 * s.life);
        circle(s.x, s.y, s.r);
      }
      this.smoke = this.smoke.filter((s) => s.life > 0);
      for (const p of this.puffs) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.15;
        p.life -= 0.04;
        const col = color(p.col);
        col.setAlpha(255 * p.life);
        fill(col);
        circle(p.x, p.y, p.r * 2);
      }
      this.puffs = this.puffs.filter((p) => p.life > 0);

      // a soft shadow and glow under the ball; the template draws the ball itself on top
      if (M.state === 'run') {
        fill(255, 220, 160, 40);
        circle(M.x, M.y, 52);
      }
      flakes(true);
    },
  });
}
