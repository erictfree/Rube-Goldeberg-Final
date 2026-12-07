/* COUNTDOWN — Ozzie Lask — "Countdown"
 * The ball runs the launch checklist in a 1960s mission control room, is craned up into a Saturn-style
 * rocket, rides it to orbit on a shaking GoPro fisheye, then floats out and swings around the Moon.
 *
 * Chain: lever tips -> O2 tanks topple -> the last tank knocks the counterweight off its latch ->
 *        the weight sinks down its shaft, and its cable hoists the crane bucket (with the ball) up the
 *        launch tower -> the bucket gate opens, the ball rolls into the capsule: LIFTOFF ->
 *        in orbit the hatch opens, the ball floats out, and the Moon's gravity swings it to the exit.
 *
 * Three acts, one physical world: during the launch the ball is inside the rocket (hidden), still
 * rolling down a track behind the picture, so the whole screen is free to go fisheye and shake.
 */
{
  // ---------- layout: the numbers you are likely to tune ----------
  const L = {
    // ACT 1 — mission control (the building is a cutaway, x 0..712)
    walkway: [30, 162, 400, 218], // top floor, from the pipe
    lever: { x: 485, y: 236, len: 180, start: -0.12, end: 0.24 }, // 1. tipping lever (end: where its switch is)
    uturn: { x: 562, y: 260, r: 80, a0: -1.4, a1: Math.PI / 2, n: 16 }, // curved chute: turns the ball without losing speed
    ramp2: [562, 340, 190, 390], // middle floor, back to the left
    bumperL: { x: 104, top: 300, bottom: 480 },
    ramp3: [118, 440, 706, 500], // ground floor, out through the doorway
    shelf: [455, 156, 646, 156], // 2. O2 tanks stand here (dominoes)
    tanks: { x0: 470, gap: 56, n: 4, w: 10, h: 66, lean: 0.3 },
    weight: { x: 668, y: 138, w: 28, h: 40, stopY: 430, damping: 0.12 }, // 3. counterweight; damping: its shaft's brake
    hq: { w: 712, top: 70 },
    ground: 640,

    // the pad: a short chute from the doorway drops the ball into the crane bucket
    chute: [706, 500, 742, 506],
    bucket: { x: 742, w: 78, low: 590, high: 206, lip: 24, wall: 90, tilt: 0.06 }, // floor's left end x, its y at the bottom and the top
    rocket: { x: 900, w: 120, base: 640, h: 600 }, // centre x, width, base y, height (Earth view)
    board: { x: 846, y: 196 }, // sensor just inside the capsule hatch: the ball is aboard

    // ACT 2 — launch: the ball rolls this hidden zigzag inside the rocket while the GoPro plays
    hidden: [
      [824, 214, 1100, 240],
      [1156, 170, 1156, 300],
      [1144, 290, 910, 318],
      [846, 270, 846, 380],
      [860, 366, 1100, 392],
      [1156, 340, 1156, 460],
      [1144, 444, 910, 462],
      [930, 560, 150, 620], // long last run under the control room, to the airlock on the far left
    ],
    act: { ign: 18, launch: 180, out: 16 }, // frames: liftoff seen from the pad, the GoPro ride, the settle into orbit (cosmetic)

    // ACT 3 — orbit: the ball floats out of the capsule hatch, and the Moon pulls it around
    hatch: { x: 176, y: 594, at: { x: 170, y: 594 }, eject: { x: 1.3, y: -2.5 } }, // airlock sensor; at/eject: where it holds the ball and the push its spring gives
    moon: { x: 560, y: 430, r: 80, pull: 5000, reach: 600 }, // pull: strength of the Moon's gravity; reach: its sphere of influence
  };

  // collision categories: moving levers only touch the ball and their own stops
  const CAT_PART = 0x0008;
  const CAT_STOP = 0x0010;
  const PART = { category: CAT_PART, mask: 0x0002 | CAT_STOP };
  const STOP = { category: CAT_STOP, mask: CAT_PART };

  // GoPro lens: barrel distortion, a little colour fringing, dark corners
  const FISHEYE = `
precision highp float;
varying vec2 vTexCoord;
uniform sampler2D tex0;
uniform vec2 canvasSize;
uniform float k;
vec3 tap(vec2 uv, float f) {
  vec2 q = (uv * f + 1.0) * 0.5;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return vec3(0.0);
  return texture2D(tex0, q).rgb;
}
void main() {
  vec2 uv = vTexCoord * 2.0 - 1.0;
  vec2 p = vec2(uv.x, uv.y * canvasSize.y / canvasSize.x);
  float r2 = dot(p, p);
  float f = 1.0 - k + k * r2;            // centre magnified, edges squeezed
  float fr = f * (1.0 + 0.012 * k * r2);  // red and blue sampled slightly apart
  float fb = f * (1.0 - 0.012 * k * r2);
  vec3 c = vec3(tap(uv, fr).r, tap(uv, f).g, tap(uv, fb).b);
  c *= 1.0 - 0.6 * k / 0.42 * smoothstep(0.45, 1.3, r2);
  gl_FragColor = vec4(c, 1.0);
}`;

  registerScene({
    name: 'countdown',
    timeout: 60, // runs past the usual 20 s cutoff; let the launch finish
    seed: 7,
    voice: 'thunk',
    pipe: { line: '#9fd8ff', weight: 3, glow: '#3a9cff' }, // the shared pipes, styled as a glowing docking ring
    ball: { outline: '#2a1a12' },

    build(M) {
      this.ev = {}; // the frame each stage fired
      this.lift = 0; // 0 = bucket at the bottom, 1 = at the top
      this.trail = [];
      this.puffs = [];
      this.mine = []; // every body this scene adds, so orbit can clear the decks

      const add = (b) => {
        this.mine.push(b);
        return M.add(b);
      };
      const wall = (x1, y1, x2, y2, label) => {
        const w = M.wall(x1, y1, x2, y2, { label });
        this.mine.push(w);
        return w;
      };

      // ---- act 1: mission control ----
      this.hqWalls = [
        wall(...L.walkway, 'floor'),
        wall(...L.ramp2, 'floor'),
        wall(L.bumperL.x, L.bumperL.top, L.bumperL.x, L.bumperL.bottom, 'bumper'),
        wall(...L.ramp3, 'floor'),
        wall(...L.chute, 'floor'),
      ];
      const U = L.uturn;
      this.uturn = [];
      for (let i = 0; i < U.n; i++) {
        const a = U.a0 + ((U.a1 - U.a0) * i) / U.n;
        const b = U.a0 + ((U.a1 - U.a0) * (i + 1)) / U.n;
        this.uturn.push(wall(U.x + U.r * Math.cos(a), U.y + U.r * Math.sin(a), U.x + U.r * Math.cos(b), U.y + U.r * Math.sin(b), 'uturn'));
      }
      this.shelf = wall(...L.shelf, 'shelf');

      // 1. lever, and the switch its far end lands on
      this.lever = this.pivotPlank(M, L.lever, 'lever', 0.001);
      const lv = L.lever;
      const tipX = lv.x + (lv.len / 2) * Math.cos(lv.end);
      const tipY = lv.y + (lv.len / 2) * Math.sin(lv.end);
      this.leverSwitch = add(Bodies.rectangle(tipX, tipY + 12, 24, 10, { isStatic: true, collisionFilter: STOP, label: 'switch' }));

      // 2. tanks; tank 1 leans on a latch until the switch trips it
      const T = L.tanks;
      this.tanks = [];
      for (let i = 0; i < T.n; i++) {
        const t = Bodies.rectangle(T.x0 + i * T.gap, L.shelf[1] - 6 - T.h / 2, T.w, T.h, { density: 0.002, friction: 0.02, label: 'tank' });
        this.tanks.push(add(t));
      }
      const bx = T.x0 + T.w / 2, by = L.shelf[1] - 6; // rotate tank 1 about its bottom-right corner
      const cx = -T.w / 2, cy = -T.h / 2, c = Math.cos(T.lean), s = Math.sin(T.lean);
      Body.setAngle(this.tanks[0], T.lean);
      Body.setPosition(this.tanks[0], { x: bx + cx * c - cy * s, y: by + cx * s + cy * c });
      Body.setStatic(this.tanks[0], true);

      // 3. counterweight on its latch; it sinks down a braked shaft (frictionAir), so it lowers steadily
      const W = L.weight;
      this.weight = add(Bodies.rectangle(W.x, W.y, W.w, W.h, { density: 0.006, friction: 0, frictionStatic: 0, frictionAir: W.damping, label: 'weight' }));
      Body.setStatic(this.weight, true);
      this.weightStop = wall(W.x - 30, W.stopY, W.x + 30, W.stopY, 'weightStop');
      this.rail = wall(W.x + W.w / 2 + 8, W.y - 30, W.x + W.w / 2 + 8, W.stopY, 'rail');

      // the crane bucket: floor, a low back lip, and a tall gate on the rocket side (static parts the cable moves)
      const B = L.bucket;
      this.bucket = {
        floor: add(Bodies.rectangle(0, 0, B.w, 10, { isStatic: true, label: 'bucket' })),
        lip: add(Bodies.rectangle(0, 0, 8, B.lip, { isStatic: true, label: 'bucket' })),
        gate: add(Bodies.rectangle(0, 0, 8, B.wall, { isStatic: true, label: 'bucket' })),
      };
      this.placeBucket(0, 0);

      // boarding sensor inside the capsule hatch
      add(Bodies.rectangle(L.board.x, L.board.y, 16, 40, { isStatic: true, isSensor: true, label: 'board' }));

      // ---- act 2: the hidden track inside the rocket ----
      for (const h of L.hidden) wall(...h, 'inside');

      // ---- act 3: the hatch sensor where the ball floats out ----
      add(Bodies.rectangle(L.hatch.x, L.hatch.y, 16, 30, { isStatic: true, isSensor: true, label: 'hatch' }));

      // contacts between mechanism parts (the ball's own hits arrive in hit())
      Events.on(M.engine, 'collisionStart', (e) => {
        for (const p of e.pairs) {
          const a = p.bodyA.parent || p.bodyA;
          const b = p.bodyB.parent || p.bodyB;
          const is = (x, y) => (a === x && b === y) || (a === y && b === x);
          if (is(this.lever, this.leverSwitch)) this.fire('lever', M);
          for (let i = 1; i < this.tanks.length; i++) if (is(this.tanks[i - 1], this.tanks[i])) this.fire('tank' + i, M);
          if (is(this.tanks[this.tanks.length - 1], this.weight)) this.fire('weight', M);
        }
      });
    },

    // a plank pivoted at its centre, resting on a stop under its low (left) end
    pivotPlank(M, P, label, density) {
      const plank = Bodies.rectangle(P.x, P.y, P.len, 12, { density, friction: 0.02, collisionFilter: PART, label });
      Body.setAngle(plank, P.start);
      M.add(plank);
      M.pin(plank, P.x, P.y);
      const r = P.len / 2;
      const stop = M.add(Bodies.rectangle(P.x - r * Math.cos(P.start) + 10, P.y - r * Math.sin(P.start) + 12, 24, 10, { isStatic: true, collisionFilter: STOP }));
      this.mine.push(plank, stop);
      return plank;
    },

    // move the bucket: lift 0..1 sets its height, gate 0..1 slides the rocket-side gate up out of the way
    placeBucket(lift, gate) {
      const B = L.bucket;
      const y = lerp(B.low, B.high, lift); // floor height at its left end
      const fx = B.x + B.w / 2, fy = y + (B.w / 2) * Math.sin(B.tilt);
      const { floor, lip, gate: g } = this.bucket;
      Body.setPosition(floor, { x: fx, y: fy });
      Body.setAngle(floor, B.tilt);
      Body.setPosition(lip, { x: B.x + 4, y: y - B.lip / 2 });
      Body.setPosition(g, { x: B.x + B.w - 4, y: y + B.w * Math.sin(B.tilt) - B.wall / 2 - gate * (B.wall + 10) });
    },

    fire(stage, M) {
      if (this.ev[stage] !== undefined) return;
      this.ev[stage] = M.frame;
      if (stage === 'lever') {
        Body.setStatic(this.tanks[0], false); // the latch lets go
        M.note(60, 0.5, 'thunk');
      } else if (stage.startsWith('tank')) {
        M.note(62 + 3 * +stage.slice(4), 0.45, 'pluck');
      } else if (stage === 'weight') {
        Body.setStatic(this.weight, false); // the latch lets go and the weight starts to sink
        M.note(43, 0.6, 'thunk');
      } else if (stage === 'board') {
        M.ballVisible = false; // inside the capsule now
        M.note(72, 0.4, 'bell');
      } else if (stage === 'hatch') {
        M.ballVisible = true; // out of the airlock, into orbit
        M.engine.gravity.y = 0; // weightless from here on: only the Moon pulls
        // the airlock cycles (out of sight, inside the rocket): it seats the ball in the ejector, then the
        // spring pushes it out, so the space flight always starts the same way
        M.teleport(L.hatch.at.x, L.hatch.at.y, L.hatch.eject.x, L.hatch.eject.y);
        M.note(67, 0.35, 'whoosh');
      }
    },

    hit(M, h) {
      if (h.label === 'board' || h.label === 'hatch') return this.fire(h.label, M);
      if (h.body.isSensor || h.label === 'inside') return; // muffled inside the rocket, under the engines
      const power = constrain(h.speed / 10, 0.15, 1);
      M.note(h.label === 'bumper' || h.label === 'bucket' ? 55 : h.label === 'lever' ? 50 : 45, 0.2 + 0.4 * power, 'thunk');
      this.puffs.push({ x: h.x, y: h.y, born: M.frame, r: 8 + 22 * power });
    },

    // physics-side work each frame (kept apart from drawing)
    tick(M) {
      // the crane: the bucket rises as far as the counterweight has sunk (a 2:1 pulley), then the gate opens
      const W = L.weight;
      const f = constrain((this.weight.position.y - W.y) / (W.stopY - 20 - W.y - W.h / 2), 0, 1);
      if (f > 0.01 && this.ev.hoist === undefined) {
        this.ev.hoist = M.frame;
        M.note(48, 0.4, 'whoosh');
      }
      const lift = constrain(f / 0.9, 0, 1);
      const gate = constrain((f - 0.9) / 0.08, 0, 1);
      if (gate > 0 && this.ev.gate === undefined) {
        this.ev.gate = M.frame;
        M.note(64, 0.4, 'bell');
      }
      this.lift = lift;
      this.placeBucket(lift, gate);

      // orbit: once the ball is out of the hatch, clear away everything it rolled on, and let the Moon pull
      if (this.ev.hatch !== undefined) {
        if (!this.cleared) {
          for (const b of this.mine) Composite.remove(M.world, b);
          for (const c of Composite.allConstraints(M.world)) Composite.remove(M.world, c);
          this.cleared = true;
        }
        const Mo = L.moon;
        const dx = Mo.x - M.x, dy = Mo.y - M.y;
        const d = Math.hypot(dx, dy);
        const r = Math.max(d, Mo.r + 20);
        // Newton: the pull weakens with the square of the distance; beyond its reach the Moon is ignored
        const a = d < Mo.reach ? Mo.pull / (r * r) : 0;
        M.engine.gravity.x = (a * dx) / r;
        M.engine.gravity.y = (a * dy) / r;
      }
    },

    draw(M) {
      this.tick(M);
      this.render(M);
    },

    cleanup() {
      for (const k of ['gSky', 'gGround', 'gEarth', 'gSpace', 'gMoon']) {
        if (this[k]) this[k].remove();
        this[k] = null;
      }
    },

    // ============================================================ drawing
    render(M) {
      if (!this.gSky) this.prepArt();
      const A = L.act;
      const t = this.ev.board === undefined ? -1 : M.frame - this.ev.board; // frames since boarding
      if (t < A.ign) this.drawEarth(M, t);
      else if (t < A.ign + A.launch) this.drawLaunch(M, t - A.ign);
      else {
        const u = t - A.ign - A.launch;
        this.drawSpace(M, u);
        if (u < A.out) {
          // transition: the GoPro lens relaxes into the wide orbit shot
          const e = 1 - u / A.out;
          this.lens(0.42 * e * e);
          noStroke();
          fill(255, 150 * e * e * e);
          rect(0, 0, SPEC.W, SPEC.H);
        }
      }
      // launch rumble: low notes that fade as the air thins (cosmetic, timed from boarding)
      const T = A.ign + A.launch;
      if (t >= 6 && t < T && t % 6 === 0) M.note(36 + (t % 12 === 0 ? 0 : 7), 0.5 * (1 - t / T), 'whoosh');
      if (t === A.ign + Math.round(A.launch * 0.55)) M.note(31, 0.7, 'thunk'); // stage separation
    },

    lens(k) {
      if (!this.fish) this.fish = createFilterShader(FISHEYE); // made once, kept across restarts
      if (k <= 0.002) return;
      this.fish.setUniform('k', k);
      filter(this.fish);
    },

    // cylinder shading across a vertical surface: dark edges, a soft highlight left of centre
    shade(x, y, w, h, a = 1) {
      const ctx = drawingContext;
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, `rgba(0,0,0,${0.5 * a})`);
      g.addColorStop(0.28, `rgba(255,255,255,${0.22 * a})`);
      g.addColorStop(0.42, `rgba(255,255,255,${0.05 * a})`);
      g.addColorStop(0.8, `rgba(0,0,0,${0.18 * a})`);
      g.addColorStop(1, `rgba(0,0,0,${0.55 * a})`);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    },

    // draw a texture clipped to a smooth circle (so a small image can be stretched without jagged edges)
    disk(g, img, cx, cy, r) {
      const ctx = g.drawingContext;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      g.image(img, cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
    },

    vgrad(g, x, y, w, h, stops) {
      const ctx = g.drawingContext;
      const gr = ctx.createLinearGradient(0, y, 0, y + h);
      for (const [p, col] of stops) gr.addColorStop(p, col);
      ctx.fillStyle = gr;
      ctx.fillRect(x, y, w, h);
    },

    // ---------- baked artwork: drawn once per run into off-screen images ----------
    prepArt() {
      const S = SPEC;
      const R = L.rocket;
      // ACT 1 backdrop: dawn sky, hills, the pad, the crane tower, and the control room
      const g = (this.gSky = createGraphics(S.W, S.H));
      g.pixelDensity(1);
      this.vgrad(g, 0, 0, S.W, L.ground, [[0, '#15284a'], [0.45, '#456f9e'], [0.8, '#d9a77c'], [1, '#f6cf9a']]);
      const ctx = g.drawingContext;
      const sun = ctx.createRadialGradient(1120, 600, 10, 1120, 600, 420);
      sun.addColorStop(0, 'rgba(255,236,190,0.95)');
      sun.addColorStop(0.15, 'rgba(255,200,140,0.45)');
      sun.addColorStop(1, 'rgba(255,180,120,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, S.W, L.ground);
      g.noStroke();
      for (let i = 0; i < 9; i++) {
        g.fill(255, 220, 200, 40 + random(40));
        g.ellipse(random(700, S.W), random(60, 380), random(140, 320), random(8, 18)); // thin dawn clouds
      }
      g.fill('#5d6b7c');
      g.beginShape();
      g.vertex(0, L.ground);
      for (let x = 0; x <= S.W; x += 20) g.vertex(x, L.ground - 26 - 30 * noise(x * 0.004, 3));
      g.vertex(S.W, L.ground);
      g.endShape(CLOSE);
      this.vgrad(g, 0, L.ground, S.W, S.H - L.ground, [[0, '#4a4f45'], [1, '#262922']]);
      this.vgrad(g, 712, L.ground - 6, 400, 18, [[0, '#b9b6ad'], [1, '#7d7a72']]); // the pad
      g.fill('#1d1d1d');
      g.rect(R.x - 50, L.ground + 2, 100, 10); // flame trench
      // umbilical tower on the far side of the rocket
      const tx = R.x + R.w / 2 + 30;
      g.stroke('#a63b2a');
      g.strokeWeight(3);
      g.line(tx, R.base - R.h + 30, tx, R.base);
      g.line(tx + 30, R.base - R.h + 30, tx + 30, R.base);
      g.strokeWeight(1.5);
      for (let y = R.base - R.h + 30; y < R.base; y += 26) {
        g.line(tx, y, tx + 30, y + 26);
        g.line(tx + 30, y, tx, y + 26);
      }
      g.noStroke();
      g.fill('#f5d36b');
      g.circle(tx + 15, R.base - R.h + 22, 6); // warning beacon
      // the crane tower the bucket rides up, with its jib and pulley at the top
      const B = L.bucket;
      const c0 = B.x - 14, c1 = B.x + B.w + 14;
      g.stroke('#b8452f');
      g.strokeWeight(4);
      g.line(c0, 96, c0, L.ground);
      g.line(c1, 96, c1, L.ground);
      g.strokeWeight(1.5);
      for (let y = 100; y < L.ground; y += 34) {
        g.line(c0, y, c1, y + 34);
        g.line(c1, y, c0, y + 34);
        g.line(c0, y, c1, y);
      }
      g.strokeWeight(5);
      g.line(L.weight.x, 92, c1 + 10, 92); // jib reaching back over the control room roof
      g.noStroke();

      // the control room: a 1960s mission control, cut away to show inside
      const H = L.hq;
      this.vgrad(g, 0, H.top, H.w, L.ground - H.top, [[0, '#cbc4a8'], [1, '#a99f84']]);
      g.fill(0, 0, 0, 16);
      for (let x = 0; x < H.w; x += 48) g.rect(x, H.top, 2, L.ground - H.top); // wood-grain wall panels
      // big wall displays: a world map with the planned trajectory, and the status board
      g.fill('#1b2420');
      g.rect(150, 236, 300, 96, 4);
      g.fill('#17352c');
      g.rect(156, 242, 288, 84);
      g.stroke('#4fd18b');
      g.strokeWeight(1);
      for (let x = 156; x < 444; x += 24) g.line(x, 242, x, 326);
      for (let y = 242; y < 326; y += 21) g.line(156, y, 444, y);
      g.noFill();
      g.stroke('#ffd166');
      g.strokeWeight(2);
      g.beginShape();
      for (let x = 160; x < 440; x += 8) g.vertex(x, 284 + 30 * Math.sin((x - 160) * 0.025));
      g.endShape();
      g.noStroke();
      g.fill('#4fd18b');
      for (let i = 0; i < 7; i++) g.ellipse(180 + i * 40, 270 + 25 * noise(i, 4), 30, 14); // continents
      // ground floor: rows of consoles with glowing screens, dials and switches
      for (let x = 140; x < 650; x += 104) {
        this.vgrad(g, x, 560, 92, 80, [[0, '#8f8a73'], [1, '#5e5a4a']]);
        g.fill('#2a2d2a');
        g.quad(x - 4, 560, x + 96, 560, x + 88, 540, x + 4, 540); // sloped desk
        g.fill('#101512');
        g.rect(x + 14, 508, 64, 36, 3);
        g.fill('#7fe0a8');
        g.rect(x + 18, 512, 56, 28);
        g.fill(255, 255, 255, 110);
        for (let k = 0; k < 3; k++) g.rect(x + 22, 517 + k * 8, 18 + 26 * noise(x, k), 2);
        g.fill('#d9d2b6');
        for (let k = 0; k < 4; k++) g.circle(x + 16 + k * 20, 576, 11); // dials
        g.fill('#c0392b');
        for (let k = 0; k < 6; k++) g.rect(x + 12 + k * 13, 596, 6, 9, 1); // switches
      }
      // a mission patch
      g.fill('#1b2f5e');
      g.circle(80, 110, 54);
      g.fill('#f2f2ee');
      g.textFont('monospace');
      g.textSize(10);
      g.textAlign(CENTER, CENTER);
      g.text('COUNTDOWN', 80, 105);
      g.text('MISSION', 80, 118);
      g.textAlign(LEFT, BASELINE);
      // roof, the cut edge, and the outer wall with its doorway onto the pad
      this.vgrad(g, -4, H.top - 18, H.w + 14, 18, [[0, '#9aa0a8'], [1, '#6b7078']]);
      this.vgrad(g, H.w - 8, H.top, 16, 380, [[0, '#8a8f97'], [1, '#6b7078']]);
      this.vgrad(g, H.w - 8, 510, 16, L.ground - 510, [[0, '#8a8f97'], [1, '#6b7078']]);
      g.fill('#1a1a1a');
      g.textSize(13);
      g.text('MISSION CONTROL', 150, H.top - 5);
      // steel ramps: I-beams with a highlight and rivets
      const beam = (x1, y1, x2, y2) => {
        g.strokeCap(SQUARE);
        g.stroke('#4d535c');
        g.strokeWeight(12);
        g.line(x1, y1, x2, y2);
        g.stroke('#8f97a3');
        g.strokeWeight(2);
        g.line(x1, y1 - 5, x2, y2 - 5);
        g.noStroke();
        g.fill('#2b2f35');
        const n = Math.floor(Math.hypot(x2 - x1, y2 - y1) / 30);
        for (let i = 1; i < n; i++) g.circle(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n + 1, 3);
      };
      for (const w of [...this.hqWalls, this.shelf, this.weightStop, ...this.uturn]) beam(w.seg.x1, w.seg.y1, w.seg.x2, w.seg.y2);
      g.stroke('#4d535c');
      g.strokeWeight(6);
      g.line(this.rail.seg.x1, this.rail.seg.y1, this.rail.seg.x2, this.rail.seg.y2);
      g.noStroke();

      // ACT 2 ground seen from above: fields, a coast, roads and the launch site at the centre
      const gg = (this.gGround = createGraphics(256, 256));
      gg.pixelDensity(1);
      gg.loadPixels();
      for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
          const n = noise(x * 0.035, y * 0.035, 5);
          const coast = x + 40 * noise(y * 0.02, 1) > 190;
          const i = 4 * (y * 256 + x);
          const col = coast ? [24 + 20 * n, 70 + 40 * n, 120 + 40 * n] : [60 + 70 * n, 80 + 50 * n, 45 + 25 * n];
          gg.pixels[i] = col[0];
          gg.pixels[i + 1] = col[1];
          gg.pixels[i + 2] = col[2];
          gg.pixels[i + 3] = 255;
        }
      }
      gg.updatePixels();
      gg.stroke(200, 195, 180);
      gg.strokeWeight(1.5);
      gg.line(0, 140, 256, 120);
      gg.line(110, 0, 140, 256);
      gg.noStroke();
      gg.fill('#c9c5ba');
      gg.circle(128, 128, 22); // the pad
      gg.fill('#d9d6cf');
      gg.rect(100, 124, 14, 9); // the control room roof

      // Earth texture: ocean, continents, clouds, lit from the upper left
      const ge = (this.gEarth = createGraphics(256, 256));
      ge.pixelDensity(1);
      ge.loadPixels();
      for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
          const i = 4 * (y * 256 + x);
          const dx = (x - 128) / 128, dy = (y - 128) / 128;
          const land = noise(x * 0.02, y * 0.02, 11);
          const cloud = noise(x * 0.05, y * 0.012, 23);
          const lit = 1 - 0.55 * Math.max(0, dx * 0.6 + dy * 0.5);
          let col = land > 0.55 ? [70, 110, 60] : [18, 58, 128];
          if (land > 0.55 && land < 0.58) col = [160, 150, 110];
          if (cloud > 0.6) col = col.map((v) => v + (235 - v) * Math.min(1, (cloud - 0.6) * 4));
          ge.pixels[i] = col[0] * lit;
          ge.pixels[i + 1] = col[1] * lit;
          ge.pixels[i + 2] = col[2] * lit;
          ge.pixels[i + 3] = 255;
        }
      }
      ge.updatePixels();

      // Moon texture: grey highlands, dark maria, craters, a terminator shadow on the right
      const gm = (this.gMoon = createGraphics(256, 256));
      gm.pixelDensity(1);
      gm.loadPixels();
      for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
          const i = 4 * (y * 256 + x);
          const dx = (x - 128) / 128, dy = (y - 128) / 128;
          const n = noise(x * 0.03, y * 0.03, 40);
          const v = (n > 0.55 ? 95 : 175) + 40 * noise(x * 0.15, y * 0.15, 41);
          const lit = constrain(1.15 - Math.max(0, dx * 0.9 + 0.2) - 0.2 * (dx * dx + dy * dy), 0.12, 1);
          gm.pixels[i] = v * lit;
          gm.pixels[i + 1] = v * lit;
          gm.pixels[i + 2] = (v + 6) * lit;
          gm.pixels[i + 3] = 255;
        }
      }
      gm.updatePixels();
      gm.noStroke();
      for (let i = 0; i < 26; i++) {
        const cx = random(20, 236), cy = random(20, 236), cr = random(4, 22);
        gm.fill(0, 0, 0, 50);
        gm.circle(cx + cr * 0.12, cy + cr * 0.12, cr * 2);
        gm.fill(255, 255, 255, 28);
        gm.circle(cx - cr * 0.1, cy - cr * 0.1, cr * 1.7);
      }

      // ACT 3 backdrop: stars, a faint nebula, the curve of Earth, sunlight
      const gs = (this.gSpace = createGraphics(S.W, S.H));
      gs.pixelDensity(1);
      gs.background('#01030a');
      gs.noStroke();
      const sctx = gs.drawingContext;
      for (const [nx, ny, nr, col] of [[980, 160, 320, 'rgba(120,60,170,0.16)'], [1120, 260, 220, 'rgba(40,110,190,0.14)'], [260, 120, 260, 'rgba(170,70,110,0.10)']]) {
        const ng = sctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
        ng.addColorStop(0, col);
        ng.addColorStop(1, 'rgba(0,0,0,0)');
        sctx.fillStyle = ng;
        sctx.fillRect(0, 0, S.W, S.H);
      }
      for (let i = 0; i < 320; i++) {
        gs.fill(255, random(70, 255));
        gs.circle(random(S.W), random(S.H), random(0.6, 2.2));
      }
      const ex = 640, ey = 2010, er = 1360;
      const halo = sctx.createRadialGradient(ex, ey, er - 10, ex, ey, er + 70);
      halo.addColorStop(0, 'rgba(120,180,255,0.85)');
      halo.addColorStop(0.3, 'rgba(80,140,255,0.35)');
      halo.addColorStop(1, 'rgba(40,80,200,0)');
      sctx.fillStyle = halo;
      sctx.fillRect(0, 0, S.W, S.H);
      this.disk(gs, ge, ex, ey, er);
      const glare = sctx.createRadialGradient(1150, 70, 4, 1150, 70, 360);
      glare.addColorStop(0, 'rgba(255,250,235,0.9)');
      glare.addColorStop(0.08, 'rgba(255,240,210,0.35)');
      glare.addColorStop(1, 'rgba(255,240,210,0)');
      sctx.fillStyle = glare;
      sctx.fillRect(0, 0, S.W, S.H);
    },

    // ---------- act 1: the control room, the crane and the pad ----------
    drawEarth(M, ign) {
      // ign: -1 before boarding, then frames of ignition and liftoff on the pad
      const shake = ign > 0 ? 5 * (ign / L.act.ign) : 0;
      push();
      if (shake) translate((noise(M.frame * 0.9) - 0.5) * 2 * shake, (noise(50 + M.frame * 0.9) - 0.5) * 2 * shake);
      image(this.gSky, 0, 0);
      this.drawCountdownScreen(M);

      // the rocket: on the pad, then lifting off
      const R = L.rocket;
      const lift = ign > 8 ? 0.9 * (ign - 8) * (ign - 8) : 0;
      if (ign >= 0) this.drawFlame(R.x, R.base - 6 - lift, R.w * 0.7, 60 + ign * 10, M);
      push();
      translate(R.x, R.base - lift);
      this.drawSaturn(R.w, R.h, M);
      pop();
      if (ign < 2) {
        // the capsule hatch, open beside the top of the crane
        fill('#101215');
        rect(R.x - R.w * 0.34 - 2, L.board.y - 24, 16, 42, 3);
        fill(255, 220, 150, 70);
        rect(R.x - R.w * 0.34 + 1, L.board.y - 20, 10, 34);
      }

      // the moving parts
      this.drawLever();
      for (const tk of this.tanks) this.drawTank(tk);
      this.drawWeight();
      this.drawBucket();
      if (ign >= 0) this.drawPadSmoke(M, ign);
      this.drawPuffs(M);
      pop();
    },

    // a big status board counts down while the chain runs
    drawCountdownScreen(M) {
      const x = 480, y = 236, w = 150, h = 46;
      fill('#0d1116');
      rect(x - 4, y - 4, w + 8, h + 8, 4);
      fill('#1a0d06');
      rect(x, y, w, h);
      textFont('monospace');
      textAlign(CENTER, CENTER);
      fill('#ffb347');
      textSize(22);
      let msg = 'HOLD';
      if (this.ev.board !== undefined) msg = 'LIFTOFF';
      else if (this.ev.gate !== undefined) msg = 'T-1';
      else if (this.ev.hoist !== undefined) msg = 'T-' + max(2, 5 - floor((M.frame - this.ev.hoist) / 15));
      else if (this.ev.lever !== undefined) msg = 'ARMED';
      text(msg, x + w / 2, y + h / 2 + 1);
      textAlign(LEFT, BASELINE);
    },

    drawLever() {
      const b = this.lever;
      push();
      translate(b.position.x, b.position.y);
      rotate(b.angle);
      const w = L.lever.len;
      fill('#e9b12c');
      rect(-w / 2, -6, w, 12, 2);
      fill('#1c1c1c');
      for (let x = -w / 2 + 6; x < w / 2 - 8; x += 18) quad(x, -6, x + 8, -6, x + 2, 6, x - 6, 6); // hazard stripes
      this.shade(-w / 2, -6, w, 12, 0.4);
      fill('#555');
      circle(0, 0, 10);
      pop();
      const s = this.leverSwitch;
      fill('#a8202a');
      rect(s.position.x - 12, s.position.y - 5, 24, 10, 2);
      fill(this.ev.lever !== undefined ? '#ff5a5a' : '#6b1a1f');
      rect(s.position.x - 5, s.position.y - 9, 10, 5, 1);
    },

    drawTank(tk) {
      push();
      translate(tk.position.x, tk.position.y);
      rotate(tk.angle);
      const w = L.tanks.w + 4, h = L.tanks.h;
      noStroke();
      fill('#eeeeea');
      rect(-w / 2, -h / 2 + 6, w, h - 6, 5);
      fill('#2f8f5b');
      rect(-w / 2, -h / 2 + 6, w, 12, 5, 5, 0, 0); // green O2 shoulder
      this.shade(-w / 2, -h / 2 + 6, w, h - 6, 0.8);
      fill('#7d7d7d');
      rect(-2, -h / 2, 4, 7); // valve
      pop();
    },

    drawWeight() {
      const wt = this.weight;
      const W = L.weight;
      const B = L.bucket;
      const top = this.bucket.gate.position.y - B.wall / 2 - 30; // the bucket's hanger, above its gate
      const hx = B.x + B.w / 2;
      // cable: weight -> pulley on the roof -> along the jib -> crane pulley -> down to the bucket
      stroke('#1d1d1d');
      strokeWeight(2);
      line(wt.position.x, wt.position.y - W.h / 2, W.x, 92);
      line(W.x, 92, hx, 92);
      line(hx, 92, hx, max(top, 100));
      noStroke();
      for (const px of [W.x, hx]) {
        fill('#555b63');
        circle(px, 92, 14);
        fill('#2a2d31');
        circle(px, 92, 5);
      }
      push();
      translate(wt.position.x, wt.position.y);
      rotate(wt.angle);
      fill('#3a3f46');
      rect(-W.w / 2, -W.h / 2, W.w, W.h, 2);
      this.shade(-W.w / 2, -W.h / 2, W.w, W.h, 0.9);
      fill('#c9cdd3');
      textFont('monospace');
      textSize(10);
      textAlign(CENTER, CENTER);
      text('5T', 0, 2);
      textAlign(LEFT, BASELINE);
      pop();
      if (this.ev.weight === undefined) {
        fill('#a8202a'); // the latch holding it
        rect(W.x - W.w / 2 - 8, W.y - 4, 8, 8);
      }
    },

    // the crane bucket: a steel cage with a hanger bar, hazard-striped gate on the rocket side
    drawBucket() {
      const B = L.bucket;
      const { floor, lip, gate } = this.bucket;
      const y = floor.position.y;
      const hx = B.x + B.w / 2;
      stroke('#3b3f46');
      strokeWeight(2);
      line(B.x + 4, y - 4, hx, this.bucket.gate.position.y - B.wall / 2 - 30 + this.lift * 0);
      line(B.x + B.w - 4, y - 4, hx, this.bucket.gate.position.y - B.wall / 2 - 30);
      noStroke();
      for (const part of [floor, lip]) {
        fill('#6f757d');
        beginShape();
        for (const v of part.vertices) vertex(v.x, v.y);
        endShape(CLOSE);
      }
      push();
      translate(gate.position.x, gate.position.y);
      fill('#6f757d');
      rect(-4, -B.wall / 2, 8, B.wall, 2);
      fill('#e9b12c');
      for (let k = -B.wall / 2 + 4; k < B.wall / 2 - 8; k += 14) quad(-4, k, 4, k + 6, 4, k + 12, -4, k + 6);
      pop();
    },

    drawPadSmoke(M, ign) {
      const R = L.rocket;
      noStroke();
      for (let i = 0; i < 10; i++) {
        const side = i % 2 ? 1 : -1;
        const g = ign / L.act.ign;
        const x = R.x + side * (30 + i * 16 * g) + 10 * noise(i, M.frame * 0.05);
        const r = 30 + 70 * g * (0.6 + 0.4 * noise(i * 3));
        fill(235, 230, 222, 200);
        circle(x, R.base - 10 - 10 * noise(i + 9), r);
      }
    },

    drawPuffs(M) {
      noFill();
      for (const p of this.puffs) {
        const age = M.frame - p.born;
        if (age > 10) continue;
        const a = 1 - age / 10;
        stroke(255, 240, 200, 180 * a);
        strokeWeight(2);
        circle(p.x, p.y, p.r * 2 * (1.4 - a));
      }
      noStroke();
    },

    // a Saturn-style rocket, base at (0, 0), pointing up
    drawSaturn(w, h, M) {
      const s1 = h * 0.36, s2 = h * 0.27, s3 = h * 0.15, cap = h * 0.08;
      noStroke();
      fill('#2b2b2b');
      for (const ex of [-0.32, -0.11, 0.11, 0.32]) quad(ex * w - w * 0.05, -4, ex * w + w * 0.05, -4, ex * w + w * 0.08, 12, ex * w - w * 0.08, 12);
      fill('#202020');
      triangle(-w / 2, -s1 * 0.25, -w / 2 - w * 0.16, 0, -w / 2, 0);
      triangle(w / 2, -s1 * 0.25, w / 2 + w * 0.16, 0, w / 2, 0);
      // first stage with the black roll pattern
      fill('#f2f1ec');
      rect(-w / 2, -s1, w, s1);
      fill('#1a1a1a');
      rect(-w / 2, -s1 * 0.55, w / 2, s1 * 0.22);
      rect(0, -s1 * 0.33, w / 2, s1 * 0.33);
      rect(-w / 2, -s1, w, 7);
      this.drawFlag(-w * 0.2, -s1 * 0.85, w * 0.4);
      this.shade(-w / 2, -s1, w, s1);
      // second stage
      fill('#efeee9');
      rect(-w / 2, -s1 - s2, w, s2);
      fill('#1a1a1a');
      rect(-w / 2, -s1 - 14, w, 5);
      rect(-w / 2, -s1 - s2, w, 7);
      fill(0, 0, 0, 40);
      for (let y = -s1 - s2 + 20; y < -s1 - 14; y += 22) rect(-w / 2, y, w, 1); // panel lines
      fill('#1a1a1a');
      textFont('monospace');
      textSize(w * 0.12);
      textAlign(CENTER, CENTER);
      push();
      translate(0, -s1 - s2 * 0.5);
      rotate(-HALF_PI);
      text('U S A', 0, 0);
      pop();
      textAlign(LEFT, BASELINE);
      this.shade(-w / 2, -s1 - s2, w, s2);
      // taper and third stage
      fill('#ecebe6');
      quad(-w / 2, -s1 - s2, w / 2, -s1 - s2, w * 0.34, -s1 - s2 - 24, -w * 0.34, -s1 - s2 - 24);
      rect(-w * 0.34, -s1 - s2 - s3, w * 0.68, s3 - 24);
      fill('#1a1a1a');
      rect(-w * 0.34, -s1 - s2 - s3 + 18, w * 0.17, s3 * 0.4);
      this.shade(-w * 0.34, -s1 - s2 - s3, w * 0.68, s3 - 24);
      this.drawCapsule(0, -s1 - s2 - s3, w * 0.68, cap, h - (s1 + s2 + s3 + cap));
    },

    // the crew capsule: a cone with its escape tower, base centre at (x, y)
    drawCapsule(x, y, w, cap, tower) {
      fill('#d4d3cc');
      triangle(x - w / 2, y, x + w / 2, y, x, y - cap);
      fill(0, 0, 0, 60);
      triangle(x + w * 0.08, y, x + w / 2, y, x, y - cap);
      if (tower > 4) {
        stroke('#b03a2e');
        strokeWeight(2);
        line(x - 4, y - cap, x, y - cap - tower);
        line(x + 4, y - cap, x, y - cap - tower);
        noStroke();
      }
    },

    drawFlag(x, y, w) {
      const h = w * 0.6;
      fill('#f2f1ec');
      rect(x, y, w, h);
      fill('#b8312f');
      for (let i = 0; i < 7; i += 2) rect(x, y + (i * h) / 7, w, h / 7);
      fill('#2c3e8f');
      rect(x, y, w * 0.42, h * (4 / 7));
    },

    drawFlame(x, y, w, len, M) {
      const f = noise(M.frame * 0.4);
      const ctx = drawingContext;
      const g = ctx.createLinearGradient(0, y, 0, y + len);
      g.addColorStop(0, 'rgba(255,255,240,1)');
      g.addColorStop(0.25, 'rgba(255,210,110,0.95)');
      g.addColorStop(0.7, 'rgba(255,120,40,0.6)');
      g.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = g;
      noStroke();
      const L2 = len * (0.85 + 0.3 * f);
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.lineTo(x + w / 2, y);
      ctx.lineTo(x + w * 0.25, y + L2 * 0.6);
      ctx.lineTo(x, y + L2);
      ctx.lineTo(x - w * 0.25, y + L2 * 0.6);
      ctx.closePath();
      ctx.fill();
    },

    // ---------- act 2: the launch, through a GoPro on the rocket's side, looking down at Earth ----------
    drawLaunch(M, t) {
      const S = SPEC;
      const p = t / L.act.launch; // 0 just off the pad .. 1 in orbit
      const alt = p * p;
      const sep = 0.55; // stage separation
      const after = p > sep;
      const shake = (after ? 6 : 13) * (1 - 0.6 * p) + (Math.abs(p - sep) < 0.02 ? 14 : 0);
      const ctx = drawingContext;
      const N = { x: 760, y: 470 }; // the point straight below us
      push();
      translate((noise(M.frame * 1.3) - 0.5) * 2 * shake, (noise(70 + M.frame * 1.3) - 0.5) * 2 * shake);
      rotate((noise(140 + M.frame * 0.7) - 0.5) * 0.05 * (1 - p));

      // sky above the horizon: blue, then black
      ctx.fillStyle = lerpColor(color('#6d97c6'), color('#01030a'), constrain(alt * 2, 0, 1)).toString();
      ctx.fillRect(-60, -60, S.W + 120, S.H + 120);
      fill(255, 255 * constrain(alt * 2 - 0.5, 0, 1));
      noStroke();
      for (let i = 0; i < 80; i++) circle((i * 197) % S.W, (i * 89) % 260, 1.6);
      // Earth: a disk that shrinks as we climb, its edge appearing at the top as a curved horizon
      const er = lerp(4200, 900, constrain(alt * 1.15, 0, 1));
      const ey = N.y + lerp(3400, 520, constrain(alt * 1.15, 0, 1)) - er * 0.6;
      fill(120, 175, 255, 120 * alt);
      circle(N.x, ey, er * 2 + 40); // atmosphere
      this.disk(window, this.gEarth, N.x, ey, er);
      // the launch site and the land around it, shrinking straight below us
      const gs = 2600 / (1 + 14 * alt + 2 * p);
      this.disk(window, this.gGround, N.x, N.y, gs / 2);
      // the plume streaming down to the ground (thinner after staging)
      const ex = 170, eyy = 640;
      const sg = ctx.createLinearGradient(ex, eyy, N.x, N.y);
      sg.addColorStop(0, 'rgba(255,240,210,0.95)');
      sg.addColorStop(0.5, `rgba(240,236,228,${(after ? 0.3 : 0.75) - 0.3 * p})`);
      sg.addColorStop(1, 'rgba(230,226,220,0.0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(ex - 50, eyy + 60);
      ctx.lineTo(ex + 70, eyy - 30);
      ctx.lineTo(N.x + 30 * (1 - p), N.y + 8);
      ctx.lineTo(N.x - 10, N.y + 30 * (1 - p));
      ctx.closePath();
      ctx.fill();
      // clouds: we punch up through a layer (white-out), then it falls away below us
      if (p > 0.1) {
        const cp = (p - 0.1) / 0.9;
        const cs = 1 / (0.15 + 3.5 * cp);
        for (let i = 0; i < 18; i++) {
          const a = (i * 2.4) % TWO_PI;
          const d = (120 + (260 * ((i * 37) % 10)) / 10) * cs;
          const qx = N.x + Math.cos(a) * d * 1.6, qy = N.y + Math.sin(a) * d;
          const al = 200 * constrain(cp * 6, 0, 1);
          fill(170, 180, 200, al * 0.5);
          ellipse(qx + 10 * cs, qy + 14 * cs, 230 * cs, 100 * cs);
          fill(255, 255, 255, al);
          for (let k = 0; k < 4; k++) circle(qx + (k - 1.5) * 50 * cs, qy - (k % 2) * 18 * cs, (80 + 30 * (k % 2)) * cs);
        }
      }
      // stage separation: the spent first stage tumbles away toward Earth
      if (after) {
        const q = (p - sep) / (1 - sep);
        push();
        translate(lerp(200, N.x - 40, q), lerp(620, N.y, q));
        rotate(q * 2.2);
        scale(1 / (1 + 7 * q));
        fill('#e9e8e3');
        rect(-60, -140, 120, 280);
        fill('#1a1a1a');
        rect(-60, -40, 60, 60);
        rect(0, 20, 60, 120);
        this.shade(-60, -140, 120, 280);
        pop();
      }
      const whiteout = constrain(1 - Math.abs(p - 0.14) / 0.06, 0, 1);
      fill(255, 230 * whiteout);
      rect(-60, -60, S.W + 120, S.H + 120);

      // a snip of the rocket along the left edge: the hull the camera is bolted to
      this.drawHull(M, p, after);
      pop();

      this.lens(0.42);
      // camera boot flash, and the flash of the staging bolts
      const fl = max(t < 6 ? 1 - t / 6 : 0, constrain(1 - Math.abs(p - sep) / 0.02, 0, 1) * 0.8);
      if (fl > 0) {
        fill(255, 255 * fl);
        rect(0, 0, S.W, S.H);
      }
      this.drawHud(M, p, after);
    },

    drawHull(M, p, after) {
      const ctx = drawingContext;
      const top = [-80, 330], bot = [-20, 210], y0 = -60, y1 = 620;
      const g = ctx.createLinearGradient(-40, 0, 320, 0);
      g.addColorStop(0, '#6c6c68');
      g.addColorStop(0.45, '#f4f3ee');
      g.addColorStop(0.75, '#d6d5cf');
      g.addColorStop(1, '#8e8d88');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(top[0], y0);
      ctx.lineTo(top[1], y0);
      ctx.lineTo(bot[1], y1);
      ctx.lineTo(bot[0], y1);
      ctx.closePath();
      ctx.fill();
      const xAt = (side, y) => lerp(side ? top[1] : top[0], side ? bot[1] : bot[0], (y - y0) / (y1 - y0));
      fill(0, 0, 0, 50);
      for (let y = 40; y < 600; y += 60) quad(xAt(0, y), y, xAt(1, y), y, xAt(1, y + 2), y + 2, xAt(0, y + 2), y + 2);
      push();
      translate(lerp(xAt(0, 120), xAt(1, 120), 0.62), 120);
      rotate(0.18);
      this.drawFlag(-50, -30, 110);
      pop();
      // the engine bell and its flame (a smaller upper-stage engine after separation)
      const bw = after ? 60 : 100;
      fill('#2a2a2a');
      quad(160 - bw / 2, 600, 160 + bw / 2, 600, 160 + bw * 0.8, 660, 160 - bw * 0.8, 660);
      this.drawFlame(160, 650, bw * 1.1, after ? 110 : 160, M);
      // the GoPro mount bracket in the corner
      fill('#151515');
      quad(-60, 760, 60, 760, 150, 640, 100, 620);
    },

    drawHud(M, p, after) {
      const S = SPEC;
      push();
      noStroke();
      textFont('monospace');
      textSize(20);
      if (floor(M.frame / 8) % 2 === 0) {
        fill(230, 40, 40);
        circle(84, 74, 14);
      }
      fill(255);
      text('REC', 98, 81);
      text(`ALT ${(p * p * 190).toFixed(1)} km`, S.W - 300, 81);
      text(`${floor(400 + p * p * 27000)} km/h`, S.W - 300, 108);
      text(`T+${(2 + p * 520).toFixed(0)}s`, 98, S.H - 54);
      if (after && p < 0.7) {
        fill(255, 210, 80);
        text('STAGE SEP', S.W / 2 - 54, 81);
      }
      pop();
    },

    // ---------- act 3: orbit ----------
    drawSpace(M, u) {
      const S = SPEC;
      image(this.gSpace, 0, 0);
      noStroke();
      fill(255, 255, 255, 36);
      for (let i = 0; i < 5; i++) ellipse(((i * 300 + M.frame * 0.4) % 1600) - 160, 676 + i * 10, 260, 12); // cloud bands

      // the Moon, with a soft glow
      const Mo = L.moon;
      const ctx = drawingContext;
      const mg = ctx.createRadialGradient(Mo.x, Mo.y, Mo.r * 0.9, Mo.x, Mo.y, Mo.r * 1.6);
      mg.addColorStop(0, 'rgba(230,235,255,0.18)');
      mg.addColorStop(1, 'rgba(230,235,255,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(Mo.x - Mo.r * 2, Mo.y - Mo.r * 2, Mo.r * 4, Mo.r * 4);
      this.disk(window, this.gMoon, Mo.x, Mo.y, Mo.r);

      // the capsule at the airlock; its spent upper stage separates and burns away
      const C = L.hatch.at;
      const out = this.ev.hatch === undefined ? -1 : M.frame - this.ev.hatch; // frames since the ball floated out
      const drift = out > 0 ? out * 0.25 : 0;
      const sepT = max(0, u - L.act.out);
      push();
      translate(C.x - 60 - sepT * 0.5, C.y + 40 + sepT * 0.3);
      rotate(-0.5 - sepT * 0.002);
      fill('#e9e8e3');
      rect(-26, 0, 52, 120);
      fill('#1a1a1a');
      rect(-26, 30, 26, 40);
      this.shade(-26, 0, 52, 120);
      this.drawFlame(0, 120, 30, 50 + 20 * noise(M.frame * 0.5), M);
      pop();
      push();
      translate(C.x - 30 - drift, C.y + 18 + drift * 0.4);
      rotate(0.7);
      this.drawCapsule(0, 0, 60, 54, 0);
      fill('#3b3f46');
      rect(-30, 0, 60, 8, 2); // heat shield
      if (out >= 0) {
        // the open airlock and the spring ejector that pushed the ball out
        fill('#0c0f14');
        rect(4, -38, 14, 22, 2);
        stroke('#c9cdd3');
        strokeWeight(2);
        const ext = out < 6 ? out * 4 : 24;
        for (let k = 0; k < 4; k++) line(11 + (k % 2 ? -5 : 5), -38 - k * (ext / 4), 11 + (k % 2 ? 5 : -5), -38 - (k + 1) * (ext / 4));
        noStroke();
      }
      pop();

      // the ball's wake as it drifts (drawn under it)
      if (this.ev.hatch !== undefined && M.state === 'run') {
        this.trail.push({ x: M.x, y: M.y });
        if (this.trail.length > 22) this.trail.shift();
        for (let i = 0; i < this.trail.length; i++) {
          fill(255, 160, 100, 60 * (i / this.trail.length));
          circle(this.trail[i].x, this.trail[i].y, 6 + 20 * (i / this.trail.length));
        }
      }
    },
  });
}
