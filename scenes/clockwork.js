/* CLOCKWORK — Eric Freeman — "The Movement"
 * Inside a brass clock: the ball is carried over a turning wheel, waits for the
 * escapement to let it through, and strikes the hour on its way out.
 */
{
  // ---------- layout: the numbers to tune (read them off the debug view) ----------
  const L = {
    railA: [40, 172, 330, 215],
    wheel: { x: 450, y: 310, hub: 78, tip: 128, teeth: 8, toothW: 14, turn: 0.03, start: 0.47 }, // turn: radians per 1/60 s
    railB: [560, 410, 1040, 470],
    gate: { x: 960, gap: 60, rise: 50, period: 44, phase: -2.44, pivotY: 300 }, // the escapement: two pallets that take turns
    pierR: { x: 1120, top: 300, bottom: 600, w: 40 },
    railC: [1100, 540, 930, 575],
    stop: { x: 835, top: 500, bottom: 660, w: 30 },
    railD: [850, 640, 1190, 704],
    hammer: { x: 1010, top: 484 },
  };

  const C = {
    plate: '#2a190e',
    brassHi: '#fbe8a6',
    brass: '#d2a548',
    brassLow: '#8e6820',
    brassDark: '#4a340e',
    steelHi: '#c9ccd4',
    steel: '#6f737c',
    steelDark: '#25272c',
    ruby: '#b3132b',
    enamel: '#fbf3dc',
    blued: '#1c2740',
    ink: '#2a1a0c',
  };
  const LAMP = { x: 260, y: 90 }; // where the light comes from

  // a random-number generator of its own, so painting textures leaves random() alone
  const makeRng = (seed) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  registerScene({
    name: 'clockwork',
    voice: 'pluck',
    seed: 1759,
    pipe: { line: '#2a1a0c', weight: 4 },

    build(M) {
      this.glints = []; // sparks of light where the ball strikes metal
      this.minutes = 11 * 60 + 38; // the big dial: every impact moves it on
      this.shown = this.minutes;
      this.rung = -99; // frame the chime was last struck
      this.lastBeat = 0;
      this.rails = [L.railA, L.railB, L.railC, L.railD];
      for (const r of this.rails) M.wall(...r, { label: 'rail' });
      for (const p of [L.pierR, L.stop]) {
        M.add(Bodies.rectangle(p.x, (p.top + p.bottom) / 2, p.w, p.bottom - p.top, { isStatic: true, label: 'post' }));
      }

      // The wheel is one static body made of a hub and paddles. draw() turns it a little every frame.
      const w = L.wheel;
      const parts = [Bodies.circle(w.x, w.y, w.hub)];
      for (let i = 0; i < w.teeth; i++) {
        const a = (i / w.teeth) * TWO_PI;
        const r = (w.hub + w.tip) / 2 - 4;
        parts.push(Bodies.rectangle(w.x + cos(a) * r, w.y + sin(a) * r, w.tip - w.hub + 8, w.toothW, { angle: a }));
      }
      this.wheel = Body.create({ parts, isStatic: true, label: 'wheel' });
      Body.setAngle(this.wheel, w.start);
      M.add(this.wheel);

      // The escapement has two pallets, small static blocks that draw() lifts in turn:
      // the first lets the ball in, then drops behind it; the second lets it out half a beat later.
      this.pallets = [-1, 1].map((side) => {
        const b = M.add(Bodies.rectangle(L.gate.x - (side < 0 ? L.gate.gap : 0), 0, 16, 44, { isStatic: true, label: 'pallet' }));
        b.side = side;
        return b;
      });
      this.movePallets(M);

      const h = L.hammer;
      const len = map(h.x, L.railC[0], L.railC[2], L.railC[1], L.railC[3]) - 6 - h.top - 10;
      this.hammer = Bodies.rectangle(h.x, h.top + len / 2, 10, len, { density: 0.0004, frictionAir: 0.006, collisionFilter: M.ballOnly, label: 'hammer' });
      M.add(this.hammer);
      M.pin(this.hammer, h.x, h.top);
      this.hammer.len = len;
      if (!this.bg) this.paint(); // the back plate is the same every run, so paint it once
    },

    // 0 = the exit pallet is down (and the entry pallet up); 1 = the other way round
    beat(frame) {
      return 0.5 + 0.5 * sin((frame / L.gate.period) * TWO_PI + L.gate.phase);
    },
    movePallets(M) {
      const u = this.beat(M.frame);
      for (const b of this.pallets) {
        const x = b.position.x;
        const railTop = map(x, L.railB[0], L.railB[2], L.railB[1], L.railB[3]) - 6;
        const lift = L.gate.rise * (b.side > 0 ? u : 1 - u);
        Body.setPosition(b, { x, y: railTop - 26 - lift });
      }
    },

    // ---------------------------------------------------------------- reactions
    hit(M, h) {
      const b = h.body;
      const power = constrain(h.speed / 10, 0.12, 1); // 0.12 = a touch, 1 = a hard knock
      if (b.label === 'rail') {
        M.note(55, 0.2 + 0.4 * power, 'pluck');
        M.note(43, 0.2 + 0.4 * power, 'thunk');
      } else if (b.label === 'wheel') {
        M.note(64, 0.2 + 0.4 * power, 'thunk');
      } else if (b.label === 'pallet') {
        M.note(84, 0.25 + 0.3 * power, 'thunk');
      } else if (b.label === 'post') {
        M.note(36, 0.3 + 0.5 * power, 'thunk');
      } else if (b.label === 'hammer') {
        M.note(84, 0.3 + 0.4 * power, 'bell'); // the chime
        M.note(72, 0.2 + 0.3 * power, 'bell');
        this.rung = M.frame;
      } else return;
      this.minutes += 1 + floor(4 * power); // every knock moves the hands on
      for (let i = 0; i < 2 + floor(7 * power); i++) {
        const a = random(TWO_PI);
        this.glints.push({ x: h.x, y: h.y, vx: cos(a) * random(1, 5) * power, vy: sin(a) * random(1, 5) * power - 1, life: 1 });
      }
    },

    // ------------------------------------------------------------------ drawing
    // brass that looks lit from the lamp: a radial gradient centred towards the light
    brassFill(x, y, r) {
      const d = Math.hypot(LAMP.x - x, LAMP.y - y) || 1;
      const g = drawingContext.createRadialGradient(x + ((LAMP.x - x) / d) * r * 0.5, y + ((LAMP.y - y) / d) * r * 0.5, r * 0.05, x, y, r * 1.15);
      g.addColorStop(0, C.brassHi);
      g.addColorStop(0.35, C.brass);
      g.addColorStop(0.8, C.brassLow);
      g.addColorStop(1, C.brassDark);
      drawingContext.fillStyle = g;
    },
    shadowOn(blur = 16, off = 10) {
      drawingContext.shadowColor = 'rgba(0,0,0,0.55)';
      drawingContext.shadowBlur = blur;
      drawingContext.shadowOffsetX = off;
      drawingContext.shadowOffsetY = off * 1.3;
    },
    shadowOff() {
      drawingContext.shadowColor = 'rgba(0,0,0,0)';
      drawingContext.shadowBlur = 0;
      drawingContext.shadowOffsetX = drawingContext.shadowOffsetY = 0;
    },

    // a toothed gear with spoke openings, turned to `angle`
    gear(x, y, tip, teeth, angle, spokes = 5) {
      const ctx = drawingContext;
      const root = tip - Math.min(12, tip * 0.16);
      const step = TWO_PI / teeth;
      ctx.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a = angle + i * step;
        for (const [da, r] of [[0.0, root], [0.18, tip], [0.42, tip], [0.6, root]]) {
          const px = x + cos(a + da * step) * r;
          const py = y + sin(a + da * step) * r;
          if (i === 0 && da === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      }
      ctx.closePath();
      // the openings between the spokes are cut out of the same path
      const inner = root * 0.82;
      const hub = root * 0.3;
      for (let k = 0; k < spokes; k++) {
        const a0 = angle + (k / spokes) * TWO_PI + 0.16;
        const a1 = angle + ((k + 1) / spokes) * TWO_PI - 0.16;
        ctx.moveTo(x + cos(a0) * hub, y + sin(a0) * hub);
        ctx.arc(x, y, hub, a0, a1);
        ctx.arc(x, y, inner, a1, a0, true);
        ctx.closePath();
      }
      this.shadowOn();
      this.brassFill(x, y, tip);
      ctx.fill('evenodd');
      this.shadowOff();
      ctx.strokeStyle = C.brassDark;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      noStroke();
      const sg = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, hub * 0.6); // the steel arbor
      sg.addColorStop(0, C.steelHi);
      sg.addColorStop(1, C.steelDark);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(x, y, hub * 0.45, 0, TWO_PI);
      ctx.fill();
    },

    // a round brass rod between two points
    rod(x1, y1, x2, y2, w = 12) {
      const a = atan2(y2 - y1, x2 - x1) - HALF_PI;
      strokeCap(ROUND);
      this.shadowOn(12, 8);
      stroke(C.brassDark);
      strokeWeight(w);
      line(x1, y1, x2, y2);
      this.shadowOff();
      stroke(C.brass);
      strokeWeight(w - 4);
      line(x1, y1, x2, y2);
      stroke(C.brassHi);
      strokeWeight(2);
      const ox = cos(a) * (w * 0.2) * (cos(a) * -1 + sin(a) * -1 > 0 ? 1 : -1);
      const oy = sin(a) * (w * 0.2) * (cos(a) * -1 + sin(a) * -1 > 0 ? 1 : -1);
      line(x1 + ox, y1 + oy, x2 + ox, y2 + oy);
      noStroke();
    },

    post(p) {
      const ctx = drawingContext;
      const x = p.x - p.w / 2;
      const g = ctx.createLinearGradient(x, 0, x + p.w, 0);
      g.addColorStop(0, C.steelDark);
      g.addColorStop(0.3, C.steelHi);
      g.addColorStop(0.55, C.steel);
      g.addColorStop(1, C.steelDark);
      this.shadowOn();
      ctx.fillStyle = g;
      ctx.fillRect(x, p.top, p.w, p.bottom - p.top);
      this.shadowOff();
      for (const y of [p.top - 8, p.bottom]) {
        this.brassFill(p.x, y + 4, p.w);
        ctx.fillRect(x - 5, y, p.w + 10, 8);
      }
    },

    // the back plate: dark walnut, lamp light, and an engraved border
    paint() {
      const S = SPEC;
      const rnd = makeRng(11);
      const g = (this.bg = createGraphics(S.W, S.H));
      g.pixelDensity(1);
      g.background(C.plate);
      g.noFill();
      for (let i = 0; i < 900; i++) {
        // wood grain: long, slightly wavy streaks
        const y = rnd() * S.H;
        const x = rnd() * S.W - 200;
        const len = 200 + rnd() * 700;
        g.stroke(rnd() < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(150,90,40,0.10)');
        g.strokeWeight(0.6 + rnd() * 1.8);
        g.beginShape();
        for (let t = 0; t <= len; t += 40) g.vertex(x + t, y + sin((x + t) * 0.006 + y) * 5);
        g.endShape();
      }
      const ctx = g.drawingContext;
      const lamp = ctx.createRadialGradient(LAMP.x, LAMP.y, 40, LAMP.x, LAMP.y, 1050);
      lamp.addColorStop(0, 'rgba(255,196,120,0.42)');
      lamp.addColorStop(0.45, 'rgba(255,170,90,0.12)');
      lamp.addColorStop(1, 'rgba(0,0,0,0.5)');
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, S.W, S.H);
      g.stroke('rgba(210,165,72,0.5)'); // an engraved brass inlay
      g.strokeWeight(2);
      g.rect(18, 18, S.W - 36, S.H - 36, 14);
      g.strokeWeight(1);
      g.rect(26, 26, S.W - 52, S.H - 52, 10);
    },

    draw(M) {
      const w = L.wheel;
      const g = L.gate;
      if (M.state !== 'done') {
        Body.setAngle(this.wheel, this.wheel.angle + w.turn * 2); // two 1/60 s per frame
        this.wheel.anglePrev = this.wheel.angle - w.turn / 2; // so the physics knows how fast it turns
        this.movePallets(M);
        // the clock ticks on every half swing of the escapement
        const beat = floor((M.frame / g.period) * 2 + g.phase / PI + 0.5);
        if (beat !== this.lastBeat) {
          this.lastBeat = beat;
          if (M.state === 'run') M.note(beat % 2 ? 79 : 76, 0.12, 'thunk');
        }
      }
      const turn = this.wheel.angle;
      const u = this.beat(M.frame);
      image(this.bg, 0, 0);
      noStroke();

      // the going train, bottom left: three gears driven by the wheel
      this.gear(250, 545, 128, 36, turn * 0.5 + 0.05, 6);
      this.gear(424, 628, 62, 16, -turn * 1.125, 4);
      this.gear(96, 652, 54, 14, -turn * 1.286 + 0.2, 4);

      // the dial, top right: its hands jump on with every knock
      this.shown += (this.minutes - this.shown) * 0.35;
      const ctx = drawingContext;
      const dx = 850;
      const dy = 170;
      this.shadowOn(22, 12);
      this.brassFill(dx, dy, 128);
      circle(dx, dy, 256);
      this.shadowOff();
      const face = ctx.createRadialGradient(dx - 40, dy - 50, 10, dx, dy, 120);
      face.addColorStop(0, '#fffdf2');
      face.addColorStop(1, '#dccb9c');
      ctx.fillStyle = face;
      circle(dx, dy, 226);
      stroke(C.ink);
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TWO_PI;
        strokeWeight(i % 5 ? 1 : 3.5);
        line(dx + cos(a) * (i % 5 ? 104 : 94), dy + sin(a) * (i % 5 ? 104 : 94), dx + cos(a) * 108, dy + sin(a) * 108);
      }
      noStroke();
      fill(C.ink);
      textAlign(CENTER, CENTER);
      textFont('Georgia');
      textStyle(BOLD);
      textSize(17);
      text('AMARA OSEI', dx, dy + 44); // the fictional student who built this scene
      textStyle(ITALIC);
      textSize(11);
      text('clockmaker', dx, dy + 62);
      textStyle(NORMAL);
      strokeCap(ROUND);
      stroke(C.blued);
      const ha = (this.shown / 720) * TWO_PI - HALF_PI;
      const ma = (this.shown / 60) * TWO_PI - HALF_PI;
      strokeWeight(7);
      line(dx, dy, dx + cos(ha) * 58, dy + sin(ha) * 58);
      strokeWeight(4);
      line(dx, dy, dx + cos(ma) * 92, dy + sin(ma) * 92);
      noStroke();
      this.brassFill(dx, dy, 9);
      circle(dx, dy, 16);

      // a brass maker's plate
      this.shadowOn(10, 6);
      this.brassFill(620, 668, 150);
      rect(510, 646, 220, 44, 6);
      this.shadowOff();
      fill(C.brassDark);
      textStyle(BOLD);
      textSize(20);
      text('AMARA OSEI', 620, 662);
      textStyle(NORMAL);
      textSize(10);
      text('M A K E R   ·   N o. 7', 620, 680);
      for (const sx of [522, 718]) circle(sx, 668, 6);

      // the pendulum and anchor of the escapement, behind the rails
      const px = g.x - g.gap / 2;
      const swing = (u - 0.5) * 0.5;
      this.rod(1120, g.pivotY, px, g.pivotY, 10); // the bridge that carries the pivot
      stroke(C.steelDark);
      strokeWeight(4);
      const bx = px + sin(swing) * 250;
      const by = g.pivotY + cos(swing) * 250;
      line(px, g.pivotY, bx, by);
      noStroke();
      this.shadowOn();
      this.brassFill(bx, by, 30);
      circle(bx, by, 60);
      this.shadowOff();

      // posts, rails
      this.post(L.pierR);
      this.post(L.stop);
      for (const r of this.rails) this.rod(...r);

      // the wheel: a brass drum with steel paddles
      for (let i = 0; i < w.teeth; i++) {
        const a = turn + (i / w.teeth) * TWO_PI;
        push();
        translate(w.x, w.y);
        rotate(a);
        this.shadowOn(10, 6);
        fill(C.steelDark);
        rect(w.hub - 10, -w.toothW / 2, w.tip - w.hub + 10, w.toothW, 2);
        this.shadowOff();
        fill(C.steel);
        rect(w.hub - 10, -w.toothW / 2 + 2, w.tip - w.hub + 8, w.toothW - 5, 2);
        fill(C.steelHi);
        rect(w.hub - 6, -w.toothW / 2 + 3, w.tip - w.hub, 2);
        pop();
      }
      this.gear(w.x, w.y, w.hub + 4, 48, turn, 6);

      // the anchor arms and the two ruby pallets
      for (const b of this.pallets) {
        stroke(C.brassLow);
        strokeWeight(7);
        line(px, g.pivotY, b.position.x, b.position.y - 24);
        noStroke();
        this.shadowOn(8, 5);
        fill(C.ruby);
        rect(b.position.x - 8, b.position.y - 22, 16, 44, 3);
        this.shadowOff();
        fill(255, 190, 200, 170);
        rect(b.position.x - 5, b.position.y - 18, 3, 30, 2);
      }
      this.brassFill(px, g.pivotY, 11);
      circle(px, g.pivotY, 20);

      // the chime: a brass tube that rings and glows when struck
      const hm = this.hammer;
      const ring = constrain(1 - (M.frame - this.rung) / 24, 0, 1);
      push();
      translate(L.hammer.x, L.hammer.top);
      rotate(hm.angle);
      this.shadowOn(10, 6);
      const tube = ctx.createLinearGradient(-6, 0, 6, 0);
      tube.addColorStop(0, C.brassLow);
      tube.addColorStop(0.4, ring > 0 ? '#ffffff' : C.brassHi);
      tube.addColorStop(1, C.brassDark);
      ctx.fillStyle = tube;
      rect(-6, 0, 12, hm.len, 4);
      this.shadowOff();
      pop();
      if (ring > 0) {
        noFill();
        stroke(255, 240, 190, 160 * ring);
        strokeWeight(2);
        circle(hm.position.x, hm.position.y, 40 + (1 - ring) * 120);
        noStroke();
      }
      fill(C.steelHi);
      circle(L.hammer.x, L.hammer.top, 8);

      // the ball's soft shadow on the back plate
      if (M.state === 'run' && M.ballVisible) {
        const sx = (M.x - LAMP.x) * 0.03 + 10;
        const sy = (M.y - LAMP.y) * 0.03 + 12;
        fill(0, 0, 0, 60);
        ellipse(M.x + sx, M.y + sy, 44, 42);
        fill(0, 0, 0, 50);
        ellipse(M.x + sx, M.y + sy, 34, 32);
      }

      // glints
      for (const p of this.glints) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.15;
        p.life -= 0.07;
        stroke(255, 236, 170, 255 * p.life);
        strokeWeight(2);
        const r = 5 * p.life;
        line(p.x - r, p.y, p.x + r, p.y);
        line(p.x, p.y - r, p.x, p.y + r);
      }
      noStroke();
      this.glints = this.glints.filter((p) => p.life > 0);
    },
  });
}
