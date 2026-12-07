/* MATCHPOINT — Ozzie Lask — "Match Point"
 * A 1950s exhibition table-tennis match shot like an action film: the camera chases the ball through
 * one long rally, whips round on every hit, and orbits LASK's winning smash in slow motion.
 *
 * How it works: the rally happens in a small 3D world (the ball flies under gravity and bounces on the
 * table), seen through a moving film camera; each frame the template's ball is placed where that camera
 * sees it. The shots are choreographed (each swing sends the ball to a chosen spot), which the brief
 * counts as magic. The point it wins sets off a real Matter.js chain on the scoreboard: the card flips
 * down -> it knocks out the counterweight's latch -> the falling weight pulls the bell rope -> ding.
 */
{
  // ---------- layout: the numbers you are likely to tune ----------
  // World units: x along the table (left player at -x), y up, z toward the audience.
  const L = {
    table: { x: 380, z: 210, top: 210 }, // half-length, half-width, height of the playing surface
    net: 40,
    g: 1800, // gravity, world units per second²
    bounce: 0.86, // how lively the table is
    reachX: 440, // where each player meets the ball
    playerX: 540,
    catchX: 205, // the server catches the ball from the pipe at this screen x
    hand: { x: -470, y: 300, z: 60 }, // ...and carries it here, above his flat paddle
    holdFrames: 10,
    padY: 262, // the paddle face he bounces it on
    // the rally: where each shot lands [x, z] and how long it flies (seconds); cam: the camera style for it
    shots: [
      { land: [-200, 30], t: 0.3, cam: 0 }, // serve: first bounce on his own side
      { land: [-260, -80], t: 0.62, cam: 0 },
      { land: [270, 110], t: 0.55, cam: 1 },
      { land: [-300, 60], t: 0.85, cam: 2 }, // a high lob, seen from above
      { land: [300, -120], t: 0.45, cam: 3 },
      { land: [-240, -40], t: 0.55, cam: 0 },
      { land: [250, 120], t: 0.6, cam: 1 },
      { land: [-280, 20], t: 0.7, cam: 3 },
      { land: [260, 60], t: 0.34, smash: true }, // the winner: slow motion, the camera orbits it
    ],
    slow: 0.13, // slow-motion speed
    lunge: { to: { x: 1240, y: 690 }, steps: 44 }, // the loser's touch sends it out of court, into the basket

    // the scoreboard chain (Matter bodies that only touch each other; drawn on the board in the background)
    card: { x: 600, y: 112, w: 46, h: 66, lean: 0.6 },
    latch: { x: 664, y: 126 },
    weight: { x: 720, y: 178, w: 22, h: 30 },
    bell: { x: 770, y: 104, arm: 50 },
    striker: { x: 796, y: 128 },
    board: { x: 500, y: 60, w: 330, h: 150, at: [0, 690, -950] }, // where the board hangs in the arena
  };

  const F0 = 1100; // camera focal length (pixels)
  const R = SPEC.BALL_R;
  const G = 0.0694; // Matter gravity per physics step, for the last flight into the basket
  const CHAIN = { category: 0x0020, mask: 0x0020 };
  const ease = (k) => k * k * (3 - 2 * k);
  const wob = (t, k) => Math.sin(t * 1.7 + k) * 0.6 + Math.sin(t * 3.1 + k * 2.3) * 0.4; // smooth, repeatable wobble

  // ---------- the film camera ----------
  function basis(c) {
    let fx = c.tx - c.px, fy = c.ty - c.py, fz = c.tz - c.pz;
    const fl = Math.hypot(fx, fy, fz);
    fx /= fl; fy /= fl; fz /= fl;
    let rx = -fz, rz = fx;
    const rl = Math.hypot(rx, rz);
    rx /= rl; rz /= rl;
    return { f: [fx, fy, fz], r: [rx, 0, rz], u: [-rz * fy, rz * fx - rx * fz, rx * fy] };
  }
  function project(c, x, y, z) {
    const B = c.B || (c.B = basis(c));
    const dx = x - c.px, dy = y - c.py, dz = z - c.pz;
    const xc = dx * B.r[0] + dz * B.r[2];
    const yc = dx * B.u[0] + dy * B.u[1] + dz * B.u[2];
    const zc = Math.max(1, dx * B.f[0] + dy * B.f[1] + dz * B.f[2]);
    const s = c.fl / zc;
    let sx = xc * s, sy = -yc * s;
    if (c.roll) {
      const co = Math.cos(c.roll), si = Math.sin(c.roll);
      [sx, sy] = [sx * co - sy * si, sx * si + sy * co];
    }
    return { x: 640 + sx, y: 360 + sy, s, z: zc };
  }
  function unproject(c, sx, sy, z0) {
    const B = c.B || (c.B = basis(c));
    let ox = sx - 640, oy = sy - 360;
    if (c.roll) {
      const co = Math.cos(-c.roll), si = Math.sin(-c.roll);
      [ox, oy] = [ox * co - oy * si, ox * si + oy * co];
    }
    const a = ox / c.fl, b = -oy / c.fl;
    const d = [B.f[0] + B.r[0] * a + B.u[0] * b, B.f[1] + B.u[1] * b, B.f[2] + B.r[2] * a + B.u[2] * b];
    const t = (z0 - c.pz) / d[2];
    return { x: c.px + d[0] * t, y: c.py + d[1] * t, z: z0 };
  }
  const cam = (px, py, pz, tx, ty, tz, roll = 0, fl = F0) => ({ px, py, pz, tx, ty, tz, roll, fl });
  const mixCam = (a, b, k) => cam(lerp(a.px, b.px, k), lerp(a.py, b.py, k), lerp(a.pz, b.pz, k), lerp(a.tx, b.tx, k), lerp(a.ty, b.ty, k), lerp(a.tz, b.tz, k), lerp(a.roll, b.roll, k), lerp(a.fl, b.fl, k));
  const ESTABLISH = cam(-60, 330, 1300, -60, 250, 0);
  const PUSH_IN = cam(-260, 330, 820, -430, 290, 0, -0.04);
  const FINAL = cam(330, 360, 1250, 430, 245, 0);

  // FISHEYE (used gently while the camera orbits the smash, with the ball at the centre of the lens)
  const FISHEYE = `
precision highp float;
varying vec2 vTexCoord;
uniform sampler2D tex0;
uniform vec2 canvasSize;
uniform float k;
void main() {
  vec2 uv = vTexCoord * 2.0 - 1.0;
  vec2 p = vec2(uv.x, uv.y * canvasSize.y / canvasSize.x);
  float r2 = dot(p, p);
  float f = 1.0 - k * 0.15 + k * r2 * 0.6;
  vec2 q = (uv * f + 1.0) * 0.5;
  vec3 c = (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) ? vec3(0.0) : texture2D(tex0, q).rgb;
  c *= 1.0 - 0.7 * k * smoothstep(0.3, 1.2, r2);
  gl_FragColor = vec4(c, 1.0);
}`;

  const LOOK = [
    // LASK: black polo, grey flannels, wire glasses, a wristwatch
    { shirt: '#161413', shirtLit: '#4a4540', pants: '#4f473b', pantsLit: '#7a6d58', pantsDark: '#352f27', skin: '#cfa07c', skinDark: '#8f6248', hair: '#0e0b09', glasses: true, watch: true },
    // VOSS: cream shirt under a maroon sweater vest, dark slacks, a pencil mustache
    { shirt: '#e6dcc6', shirtLit: '#fff6e2', pants: '#26221e', pantsLit: '#463f36', pantsDark: '#171513', skin: '#b98a68', skinDark: '#7a523c', hair: '#2a1b12', vest: '#5e2a22', vestLit: '#86402f', mustache: true },
  ];

  registerScene({
    name: 'matchpoint',
    timeout: 35, // runs past the usual 20 s cutoff; let the rally finish
    seed: 52,
    voice: 'pluck',
    pipe: { line: '#3a332b', weight: 3 },
    ball: { outline: '#3a1c0c', rim: 'rgba(255,230,190,0.35)' },

    build(M) {
      this.ev = {};
      this.mode = 'fly'; // fly -> hold -> pad -> rally -> slow -> won -> out
      this.shot = 0;
      this.hits = []; // {who, frame, at}
      this.marks = [];
      this.trail = [];
      this.b = null; // the ball in the 3D world
      this.pz = [0, 0]; // the players' sideways positions
      this.lastHit = -99;
      this.camNow = this.camNext = ESTABLISH;

      // the crowd: rows of people in the dark stands behind the table and at its ends
      this.crowd = [];
      for (let row = 0; row < 6; row++) {
        for (let i = 0; i < 46; i++) {
          const x = -1500 + i * 66 + (row % 2) * 33 + random(-12, 12);
          this.crowd.push({ x, y: 80 + row * 110, z: -760 - row * 150, tone: random(0.6, 1.1), w: random(0.9, 1.15) });
        }
      }

      // ---- the scoreboard chain ----
      const C = L.card;
      this.card = M.add(Bodies.rectangle(C.x, C.y + C.h / 2, C.w, C.h, { density: 0.002, frictionAir: 0.01, collisionFilter: CHAIN, label: 'card' }));
      M.pin(this.card, C.x, C.y);
      Body.rotate(this.card, Math.PI + C.lean, { x: C.x, y: C.y }); // flipped up over its hinge
      Body.setStatic(this.card, true); // held until the point is won
      this.latch = M.add(Bodies.rectangle(L.latch.x, L.latch.y, 10, 10, { isStatic: true, collisionFilter: CHAIN, label: 'latch' }));
      const W = L.weight;
      this.weight = M.add(Bodies.rectangle(W.x, W.y, W.w, W.h, { density: 0.01, collisionFilter: CHAIN, label: 'weight' }));
      Body.setStatic(this.weight, true);
      const B = L.bell;
      const cup = Bodies.rectangle(B.x, B.y + 24, 34, 34, { density: 0.002 });
      const crank = Bodies.rectangle(B.x - B.arm / 2, B.y, B.arm, 6, { density: 0.001 });
      this.bell = Body.create({ parts: [cup, crank], collisionFilter: CHAIN, frictionAir: 0.01, label: 'bell' });
      for (const p of this.bell.parts) p.collisionFilter = CHAIN;
      M.add(this.bell);
      M.pin(this.bell, B.x, B.y);
      this.rope = M.add(Constraint.create({ bodyA: this.bell, pointA: { x: B.x - B.arm - this.bell.position.x, y: B.y - this.bell.position.y }, bodyB: this.weight, pointB: { x: 0, y: -W.h / 2 }, stiffness: 0.9, length: W.y - W.h / 2 - B.y }));
      this.striker = M.add(Bodies.rectangle(L.striker.x, L.striker.y, 8, 30, { isStatic: true, collisionFilter: CHAIN, label: 'striker' }));
      Events.on(M.engine, 'collisionStart', (e) => {
        for (const p of e.pairs) {
          const a = p.bodyA.parent || p.bodyA;
          const b = p.bodyB.parent || p.bodyB;
          const is = (x, y) => (a === x && b === y) || (a === y && b === x);
          if (is(this.card, this.latch)) this.fire('latch', M);
          if (is(this.bell, this.striker)) this.fire('bell', M);
        }
      });
    },

    fire(stage, M) {
      if (this.ev[stage] !== undefined) return;
      this.ev[stage] = M.frame;
      if (stage === 'point') {
        Body.setStatic(this.card, false); // the scorer lets the card go: it flips down
        M.note(48, 0.5, 'whoosh');
      } else if (stage === 'latch') {
        Body.setStatic(this.weight, false); // knocked out: the weight drops and pulls the bell rope
        M.note(55, 0.4, 'thunk');
      } else if (stage === 'bell') {
        M.note(84, 0.8, 'bell');
        M.note(79, 0.5, 'bell');
      }
    },

    // ---------- the ball in 3D: gravity and the table ----------
    step(b, dt) {
      const T = L.table;
      b.vy -= L.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.y < T.top + R && b.vy < 0 && Math.abs(b.x) <= T.x && Math.abs(b.z) <= T.z) {
        b.y = 2 * (T.top + R) - b.y;
        b.vy = -L.bounce * b.vy;
        return true; // bounced
      }
      return false;
    },

    // where (and how many frames from now) the ball reaches a player's hitting line
    predict(who) {
      const b = { ...this.b };
      const scale = this.mode === 'slow' ? L.slow : 1;
      for (let f = 1; f <= 90; f++) {
        for (let k = 0; k < 4; k++) this.step(b, scale / 120);
        if ((who === 0 && b.x <= -L.reachX) || (who === 1 && b.x >= L.reachX)) return { frames: f, at: b };
      }
      return null;
    },

    play(M) {
      const S = L.shots[this.shot];
      const who = this.shot % 2;
      const b = this.b;
      const tx = S.land[0], ty = L.table.top + R, tz = S.land[1];
      b.vx = (tx - b.x) / S.t;
      b.vz = (tz - b.z) / S.t;
      b.vy = (ty - b.y) / S.t + 0.5 * L.g * S.t;
      this.hits.push({ who, frame: M.frame, at: { x: b.x, y: b.y, z: b.z }, smash: !!S.smash });
      this.lastHit = M.frame;
      M.note(S.smash ? 45 : 57 + 2 * who, S.smash ? 0.8 : 0.5, 'thunk'); // the crack of the paddle
      if (S.smash) {
        this.mode = 'slow';
        this.slowStart = M.frame;
      }
      this.shot++;
    },

    // physics-side work each frame (kept apart from drawing): moves the 3D ball, runs the camera,
    // and places the template's ball where the camera sees it on the next frame
    tick(M) {
      this.camNow = this.camNext;
      const H = L.hand;
      if (this.mode === 'fly' && M.x >= L.catchX) {
        this.mode = 'hold'; // caught in his hand
        this.t0 = M.frame;
        const p = unproject(this.camNow, M.x, M.y, H.z);
        this.b = { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0 };
        this.from = p;
        M.note(60, 0.3, 'thunk');
      }
      const b = this.b;
      if (this.mode === 'hold') {
        const k = Math.min(1, (M.frame - this.t0 + 1) / L.holdFrames);
        const e = ease(k);
        b.x = lerp(this.from.x, H.x, e);
        b.y = lerp(this.from.y, H.y, e);
        b.z = lerp(this.from.z, H.z, e);
        if (k >= 1) this.mode = 'pad';
      } else if (this.mode === 'pad') {
        // let it drop onto the flat paddle, bounce once, and serve as it falls back
        for (let k = 0; k < 4; k++) {
          b.vy -= L.g / 120;
          b.y += b.vy / 120;
          if (b.y < L.padY + R && b.vy < 0 && !this.padBounce) {
            b.y = 2 * (L.padY + R) - b.y;
            b.vy = -0.62 * b.vy;
            this.padBounce = M.frame;
            M.note(64, 0.3, 'pluck');
          }
        }
        if (this.padBounce && b.vy < 0 && b.y < H.y - 6) {
          this.mode = 'rally';
          this.play(M); // SERVE
        }
      } else if (this.mode === 'rally' || this.mode === 'slow' || this.mode === 'won') {
        const scale = this.mode === 'slow' ? L.slow : 1;
        for (let k = 0; k < 4; k++) {
          if (this.step(b, scale / 120)) {
            this.marks.push({ x: b.x, z: b.z, born: M.frame });
            M.note(76 + (b.x > 0 ? 2 : 0), 0.45, 'pluck'); // the "tock" of the bounce
            if (this.mode === 'slow' && b.x > 0) {
              this.mode = 'won'; // the smash lands: full speed again, and the point is won
              this.fire('point', M);
            }
          }
        }
        if (this.mode === 'rally') {
          const leftTurn = this.shot % 2 === 0;
          if (this.shot < L.shots.length && ((leftTurn && b.x <= -L.reachX && b.vx < 0) || (!leftTurn && b.x >= L.reachX && b.vx > 0))) this.play(M);
        }
      }
      for (const who of [0, 1]) {
        // the players shuffle sideways to meet the ball
        const want = b && (this.mode === 'rally' || this.mode === 'slow' || this.mode === 'won') ? constrain(b.z, -120, 120) * 0.8 : who === 0 && b ? b.z - 40 : 0;
        this.pz[who] = lerp(this.pz[who], want, 0.12);
      }

      // ---- the camera for the next frame ----
      const next = this.cameraFor(M);
      this.camNext = next;

      // ---- place the template's ball ----
      if (this.mode === 'won' && b.x >= L.reachX) {
        // the lunge: a fingertip touch off the paddle edge sends it out of court, into the basket
        this.mode = 'out';
        this.hits.push({ who: 1, frame: M.frame, at: { x: b.x, y: b.y, z: b.z }, lunge: true });
        M.note(52, 0.5, 'thunk');
        const q = project(next, b.x, b.y, b.z);
        const n = L.lunge.steps;
        const vx = (L.lunge.to.x - q.x) / n;
        const vy = (L.lunge.to.y - q.y - (G * n * (n + 1)) / 2) / n;
        M.teleport(q.x, q.y, vx * 2, vy * 2);
      } else if (b && this.mode !== 'out') {
        const q = project(next, b.x, b.y, b.z);
        M.teleport(q.x, q.y, 0, 0);
      }
    },

    // the shot list: which camera move plays when
    cameraFor(M) {
      const b = this.b;
      const f = M.frame + 1;
      if (this.mode === 'fly' || !b) return ESTABLISH;
      if (this.mode === 'hold' || this.mode === 'pad') return mixCam(ESTABLISH, PUSH_IN, ease(constrain((f - this.t0) / 34, 0, 1)));
      if (this.mode === 'won' || this.mode === 'out') return FINAL; // hard cut to the wide shot
      if (this.mode === 'slow') {
        // bullet time: the camera orbits the ball as it crawls across the table
        const k = constrain((f - this.slowStart) / 70, 0, 1);
        const a = lerp(-0.75, 0.85, ease(k));
        const r = lerp(620, 760, k);
        return cam(b.x + Math.sin(a) * r, b.y + 110 - 60 * k, b.z + Math.cos(a) * r, b.x, b.y, b.z, 0.06 * Math.sin(a), F0);
      }
      // the rally: chase the ball, leading it a little; the lag makes the camera whip round on each hit
      const style = L.shots[this.shot - 1].cam;
      const d = b.vx >= 0 ? 1 : -1;
      const since = f - this.lastHit;
      const punch = 1 - 0.12 * Math.exp(-since / 3); // a quick push in on the hit
      const shake = 10 * Math.exp(-since / 5);
      let want;
      if (style === 0) want = cam(b.x - d * 170, 340, b.z + 980, b.x + d * 150, b.y * 0.5 + 125, b.z * 0.6);
      else if (style === 1) want = cam(b.x - d * 260, 236, b.z + 820, b.x + d * 170, 270, b.z * 0.6, d * 0.05); // low, skimming the table
      else if (style === 2) want = cam(b.x - d * 90, 980, b.z + 760, b.x + d * 80, 230, b.z * 0.7); // high, looking down
      else want = cam(b.x - d * 120, 300, b.z + 760, b.x + d * 160, b.y * 0.6 + 100, b.z * 0.6, -d * 0.16); // close, tilted
      want.px += shake * wob(f * 0.9, 1);
      want.py += shake * wob(f * 0.9, 7);
      want.fl = F0 / punch;
      const prev = this.camNow;
      return mixCam(prev, want, since < 2 ? 0.22 : 0.3);
    },

    draw(M) {
      this.tick(M);
      this.render(M);
    },

    cleanup() {
      if (this.gBoard) this.gBoard.remove();
      this.gBoard = null;
    },

    // ============================================================ drawing
    render(M) {
      const c = this.camNow;
      const S = SPEC;
      background('#0a0806');
      this.drawFloor(c);
      this.drawCrowd(c, M);
      this.drawBoard(c, M);
      this.drawSpot(c);
      // the table and the players, far to near
      const items = [
        { z: project(c, 0, L.table.top, 0).z, draw: () => this.drawTable(c, M) },
        { z: project(c, -L.playerX, 300, this.pz[0]).z, draw: () => this.drawPlayer(c, M, 0) },
        { z: project(c, L.playerX, 300, this.pz[1]).z, draw: () => this.drawPlayer(c, M, 1) },
      ].sort((a, b) => b.z - a.z);
      for (const it of items) it.draw();
      if (this.mode === 'won' || this.mode === 'out') this.drawBasket();
      this.drawTrail(M);
      this.drawSpeed(M);
      this.grade(M);
      this.drawTitle(M);
      if (this.mode === 'slow') this.lens(0.5);
      this.drawCredit(M);
    },

    // a film credit that stays in the corner of the bottom letterbox bar for the whole scene
    drawCredit(M) {
      const a = constrain((M.frame - 60) / 16, 0, 1); // fades in as the big title fades out
      if (a <= 0) return;
      push();
      noStroke();
      textFont('Georgia');
      textAlign(LEFT, CENTER);
      drawingContext.letterSpacing = '3px';
      fill(239, 230, 210, 200 * a);
      textSize(13);
      text('MATCH POINT', 64, 698);
      fill(201, 176, 122, 190 * a);
      textStyle(ITALIC);
      text('a film by Ozzie Lask', 196, 698);
      textStyle(NORMAL);
      drawingContext.letterSpacing = '0px';
      textAlign(LEFT, BASELINE);
      pop();
    },

    // the floor: dark boards, with a pool of light under the table
    drawFloor(c) {
      noStroke();
      for (let k = 6; k >= 1; k--) {
        const rx = 260 + k * 120, rz = 180 + k * 85;
        fill(120, 84, 48, 9 + (6 - k) * 5);
        beginShape();
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * TWO_PI;
          const p = project(c, rx * Math.cos(a), 0, rz * Math.sin(a));
          vertex(p.x, p.y);
        }
        endShape(CLOSE);
      }
    },

    // the spotlight's beam through the haze, from high above the net
    drawSpot(c) {
      const top = project(c, 0, 1500, 0);
      noStroke();
      fill(255, 236, 200, 7);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TWO_PI, a2 = ((i + 1) / 24) * TWO_PI;
        const p = project(c, 640 * Math.cos(a), 0, 420 * Math.sin(a));
        const q = project(c, 640 * Math.cos(a2), 0, 420 * Math.sin(a2));
        triangle(top.x, top.y, p.x, p.y, q.x, q.y);
      }
    },

    drawCrowd(c, M) {
      noStroke();
      const list = [];
      for (const m of this.crowd) {
        const p = project(c, m.x, m.y, m.z);
        if (p.z > 60 && p.x > -100 && p.x < 1380 && p.y > -100 && p.y < 820) list.push({ m, p });
      }
      list.sort((a, b) => b.p.z - a.p.z);
      for (const { m, p } of list) {
        const lit = constrain(1 - Math.abs(m.x) / 1500, 0.15, 1) * m.tone;
        const v = 18 + 34 * lit;
        fill(v, v * 0.86, v * 0.72);
        const s = p.s;
        rect(p.x - 30 * s * m.w, p.y - 6 * s, 60 * s * m.w, 90 * s, 14 * s); // shoulders
        ellipse(p.x, p.y - 26 * s, 34 * s * m.w, 42 * s); // head
      }
    },

    // the scoreboard, with the real chain on it, hung high behind the table
    drawBoard(c, M) {
      const Bd = L.board;
      if (!this.gBoard) this.gBoard = createGraphics(Bd.w, Bd.h);
      const g = this.gBoard;
      g.clear();
      g.push();
      g.translate(-Bd.x, -Bd.y);
      g.noStroke();
      g.fill('#15110d');
      g.rect(Bd.x, Bd.y, Bd.w, Bd.h, 4);
      g.fill('#2a231b');
      g.rect(510, 70, 70, 90, 3);
      g.fill('#efe6d2');
      g.textFont('Georgia');
      g.textAlign(CENTER, CENTER);
      g.textSize(40);
      g.text('20', 545, 116);
      // LASK's own plate, under his flip card (the card falls over it showing 21)
      g.fill('#2a231b');
      g.rect(L.card.x - L.card.w / 2, L.card.y, L.card.w, L.card.h, 3);
      g.fill('#efe6d2');
      g.textSize(40);
      g.text('20', L.card.x, L.card.y + L.card.h / 2 + 2);
      // the players' names
      g.textFont('Georgia');
      g.textSize(15);
      g.fill('#c9b07a');
      g.text('VOSS', 545, 190);
      g.text('LASK', L.card.x, 190);
      const C = L.card;
      g.push();
      g.translate(this.card.position.x, this.card.position.y);
      g.rotate(this.card.angle);
      g.fill('#efe6d2');
      g.rect(-C.w / 2, -C.h / 2, C.w, C.h, 3);
      g.fill('#15110d');
      g.textSize(40);
      g.text(this.ev.point === undefined ? '' : '21', 0, 2);
      g.pop();
      g.fill(this.ev.latch === undefined ? '#8a7a5a' : '#4a4030');
      g.rect(L.latch.x - 5, L.latch.y - 5, 10, 10);
      g.push();
      g.translate(this.weight.position.x, this.weight.position.y);
      g.rotate(this.weight.angle);
      g.fill('#3a352e');
      g.rect(-L.weight.w / 2, -L.weight.h / 2, L.weight.w, L.weight.h, 2);
      g.pop();
      const a = Constraint.pointAWorld(this.rope), b = Constraint.pointBWorld(this.rope);
      g.stroke('#bfae8a');
      g.strokeWeight(1.5);
      g.line(a.x, a.y, b.x, b.y);
      g.noStroke();
      g.push();
      g.translate(L.bell.x, L.bell.y);
      g.rotate(this.bell.angle);
      g.fill('#c9a14a');
      g.quad(-12, 6, 12, 6, 20, 42, -20, 42);
      g.fill('#e6c46a');
      g.rect(-22, 40, 44, 5, 2);
      g.fill('#5a4a2a');
      g.rect(-L.bell.arm, -3, L.bell.arm, 6, 2);
      g.pop();
      g.fill('#5a4a2a');
      g.rect(L.striker.x - 4, L.striker.y - 15, 8, 30, 2);
      if (this.ev.bell !== undefined && M.frame - this.ev.bell < 20) {
        const age = M.frame - this.ev.bell;
        g.noFill();
        g.stroke(255, 220, 140, 200 * (1 - age / 20));
        g.strokeWeight(2);
        g.circle(L.bell.x, L.bell.y + 30, 40 + age * 6);
      }
      g.pop();
      const p = project(c, ...Bd.at);
      if (p.z < 60) return;
      const s = p.s * 1.6;
      image(g, p.x - (Bd.w / 2) * s, p.y - (Bd.h / 2) * s, Bd.w * s, Bd.h * s);
    },

    // the table in perspective: legs, sides, the green top with its lines, the net
    drawTable(c, M) {
      const T = L.table;
      const P = (x, y, z) => project(c, x, y, z);
      const quad3 = (pts) => {
        beginShape();
        for (const q of pts) {
          const p = P(...q);
          vertex(p.x, p.y);
        }
        endShape(CLOSE);
      };
      // legs and the shadow under the table
      noStroke();
      fill(0, 0, 0, 110);
      quad3([[-T.x - 30, 1, -T.z - 30], [T.x + 30, 1, -T.z - 30], [T.x + 30, 1, T.z + 30], [-T.x - 30, 1, T.z + 30]]);
      strokeCap(SQUARE);
      for (const lx of [-T.x + 50, T.x - 50]) {
        for (const lz of [-T.z + 40, T.z - 40]) {
          const a = P(lx, 0, lz), b = P(lx, T.top - 16, lz);
          stroke('#1a1410');
          strokeWeight(Math.max(2, 16 * a.s));
          line(a.x, a.y, b.x, b.y);
        }
      }
      noStroke();
      // the slab's edges (whichever face the camera)
      fill('#173a2e');
      if (c.pz > T.z) quad3([[-T.x, T.top, T.z], [T.x, T.top, T.z], [T.x, T.top - 16, T.z], [-T.x, T.top - 16, T.z]]);
      if (c.px > T.x) quad3([[T.x, T.top, T.z], [T.x, T.top, -T.z], [T.x, T.top - 16, -T.z], [T.x, T.top - 16, T.z]]);
      if (c.px < -T.x) quad3([[-T.x, T.top, T.z], [-T.x, T.top, -T.z], [-T.x, T.top - 16, -T.z], [-T.x, T.top - 16, T.z]]);
      if (c.py > T.top) {
        // the playing surface, brightest under the spotlight
        fill('#21563f');
        quad3([[-T.x, T.top, -T.z], [T.x, T.top, -T.z], [T.x, T.top, T.z], [-T.x, T.top, T.z]]);
        fill(255, 240, 200, 26);
        quad3([[-T.x * 0.6, T.top, -T.z * 0.7], [T.x * 0.6, T.top, -T.z * 0.7], [T.x * 0.6, T.top, T.z * 0.7], [-T.x * 0.6, T.top, T.z * 0.7]]);
        stroke(236, 230, 214, 220);
        strokeWeight(Math.max(1, 3 * P(0, T.top, 0).s));
        noFill();
        quad3([[-T.x, T.top, -T.z], [T.x, T.top, -T.z], [T.x, T.top, T.z], [-T.x, T.top, T.z]]);
        const m1 = P(-T.x, T.top, 0), m2 = P(T.x, T.top, 0);
        strokeWeight(Math.max(1, 1.5 * P(0, T.top, 0).s));
        line(m1.x, m1.y, m2.x, m2.y);
        noStroke();
        // bounce marks, and the ball's shadow
        for (const mk of this.marks) {
          const age = M.frame - mk.born;
          if (age > 12) continue;
          const p = P(mk.x, T.top + 0.5, mk.z);
          fill(255, 240, 210, 140 * (1 - age / 12));
          ellipse(p.x, p.y, 44 * p.s * (1 + age / 8), 12 * p.s * (1 + age / 8));
        }
        const b = this.b;
        if (b && Math.abs(b.x) <= T.x && Math.abs(b.z) <= T.z && this.mode !== 'out') {
          const p = P(b.x, T.top + 0.5, b.z);
          const h = constrain((b.y - T.top - R) / 300, 0, 1);
          fill(0, 0, 0, 120 * (1 - h));
          ellipse(p.x, p.y, 40 * p.s * (1 + h), 14 * p.s * (1 + h));
        }
      }
      // the net
      fill(240, 236, 226, 46);
      quad3([[0, T.top, -T.z - 15], [0, T.top + L.net, -T.z - 15], [0, T.top + L.net, T.z + 15], [0, T.top, T.z + 15]]);
      stroke(240, 236, 226, 40);
      strokeWeight(1);
      for (let z = -T.z; z <= T.z; z += 22) {
        const a = P(0, T.top, z), b = P(0, T.top + L.net, z);
        line(a.x, a.y, b.x, b.y);
      }
      stroke(240, 236, 226, 220);
      strokeWeight(Math.max(1.5, 4 * P(0, T.top, 0).s));
      const n1 = P(0, T.top + L.net, -T.z - 15), n2 = P(0, T.top + L.net, T.z + 15);
      line(n1.x, n1.y, n2.x, n2.y);
      noStroke();
    },

    // where a player's paddle is right now: ready, wind-up, the strike to the ball, follow-through
    paddleAt(M, who, base, face) {
      const ready = { x: base.x + face * 70, y: 292, z: base.z + 70 };
      const back = { x: base.x - face * 40, y: 340, z: base.z + 150 };
      const thru = { x: base.x + face * 150, y: 430, z: base.z - 40 };
      const mixP = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });
      const last = [...this.hits].reverse().find((h) => h.who === who);
      const t = last ? M.frame - last.frame : 99;
      if (last && t < 14) {
        const at = { x: last.at.x - face * 14, y: last.at.y, z: last.at.z };
        const big = last.smash || last.lunge ? 1.4 : 1;
        const thru2 = { x: thru.x + face * 40 * (big - 1), y: thru.y + 80 * (big - 1), z: thru.z };
        return t < 6 ? mixP(at, thru2, ease(t / 6)) : mixP(thru2, ready, ease((t - 6) / 8));
      }
      if (who === 0 && (this.mode === 'hold' || this.mode === 'pad')) return { x: L.hand.x + 8, y: L.padY - 4, z: L.hand.z };
      // the receiver: wind up as the ball comes, and meet it on the frame it arrives
      const receiving = (this.mode === 'rally' && this.shot % 2 === who) || ((this.mode === 'slow' || this.mode === 'won') && who === 1);
      if (receiving && this.b) {
        const p = this.predict(who);
        if (p) {
          const at = { x: p.at.x - face * 14, y: p.at.y, z: p.at.z };
          if (p.frames <= 7) return mixP(back, at, ease(1 - p.frames / 7));
          if (p.frames <= 20) return mixP(ready, back, ease((20 - p.frames) / 13));
        }
      }
      return ready;
    },

    // a painted player: body and head painted facing the table; the paddle arm reaches in 3D
    drawPlayer(c, M, who) {
      const face = who === 0 ? 1 : -1;
      const base = { x: face * -L.playerX, y: 0, z: this.pz[who] };
      const look = LOOK[who];
      const pd = this.paddleAt(M, who, base, face);
      const feet = project(c, base.x, 0, base.z);
      if (feet.z < 60) return;
      // which way is the table on screen? (mirror the painting if the camera sees him from the other side)
      const ahead = project(c, base.x + face * 100, 0, base.z);
      const mirror = ahead.x < feet.x ? -1 : 1;
      // body language: lean into the shot, crouch as the ball arrives, a big effort on the smash or the lunge
      const last = [...this.hits].reverse().find((h) => h.who === who);
      const t = last ? M.frame - last.frame : 99;
      const big = last && (last.smash || last.lunge);
      const lunge = last && last.lunge ? Math.exp(-Math.max(0, t) / 12) : 0;
      const strike = t < 12 ? Math.sin((t / 12) * PI) : 0;
      const pred = this.receiving(who) && this.b ? this.predict(who) : null;
      const coil = pred && pred.frames < 16 ? 1 - pred.frames / 16 : 0;
      const pose = {
        lean: 0.14 + 0.12 * strike + 0.08 * coil + 0.35 * lunge,
        crouch: Math.min(1, 0.25 + 0.55 * coil + 0.6 * strike * (big ? 1.4 : 1)),
        effort: Math.max(strike * (big ? 1 : 0.6), coil * 0.4),
        t: M.frame + who * 40,
      };
      // shadow on the floor
      noStroke();
      fill(0, 0, 0, 130);
      ellipse(feet.x, feet.y, 200 * feet.s, 38 * feet.s);
      push();
      translate(feet.x, feet.y);
      rotate(c.roll);
      scale(feet.s * mirror, feet.s);
      this.paintBody(look, pose, who);
      pop();
      // the paddle arm, from the shoulder to the paddle, in 3D
      const sx = base.x + face * (34 + 120 * Math.sin(pose.lean)), sy = 405 - 40 * pose.lean - 18 * pose.crouch;
      const sh = project(c, sx, sy, base.z + 22);
      const hp = project(c, pd.x - face * 24, pd.y - 6, pd.z);
      const pp = project(c, pd.x, pd.y, pd.z);
      const s = feet.s;
      const el = { x: (sh.x + hp.x) / 2, y: (sh.y + hp.y) / 2 + 28 * s };
      this.limb(sh, el, 40 * s, 32 * s, look.shirt, look.shirtLit); // sleeve
      const cuff = { x: lerp(sh.x, el.x, 0.62), y: lerp(sh.y, el.y, 0.62) };
      this.limb(cuff, el, 27 * s, 25 * s, look.skinDark, look.skin); // bare upper arm below the short sleeve
      stroke(look.shirtLit);
      strokeWeight(5 * s);
      const nx = -(el.y - sh.y), ny = el.x - sh.x, nl = Math.hypot(nx, ny) || 1;
      line(cuff.x + (nx / nl) * 17 * s, cuff.y + (ny / nl) * 17 * s, cuff.x - (nx / nl) * 17 * s, cuff.y - (ny / nl) * 17 * s); // the sleeve's hem
      noStroke();
      this.limb(el, hp, 26 * s, 18 * s, look.skinDark, look.skin); // forearm, tapering to the wrist
      if (look.watch) {
        const w = { x: lerp(el.x, hp.x, 0.82), y: lerp(el.y, hp.y, 0.82) };
        fill('#b08a3a');
        circle(w.x, w.y, 16 * s);
        fill('#efe6d2');
        circle(w.x, w.y, 9 * s);
      }
      // the paddle: wooden blade with red rubber, tilted along the swing
      const ang = Math.atan2(pp.y - hp.y, pp.x - hp.x) + HALF_PI;
      push();
      translate(pp.x, pp.y);
      rotate(ang);
      fill('#6a3e22');
      rect(-6 * s, -2 * s, 12 * s, 30 * s, 4 * s); // handle
      fill(255, 220, 170, 50);
      rect(-4 * s, 0, 3 * s, 26 * s, 2 * s);
      fill('#4a2a16');
      ellipse(0, -30 * s, 66 * s, 74 * s); // the wooden edge
      const ctx = drawingContext;
      const rg = ctx.createRadialGradient(-12 * s, -44 * s, 2 * s, 0, -30 * s, 36 * s);
      rg.addColorStop(0, '#e0453a');
      rg.addColorStop(1, '#8e1a14');
      ctx.fillStyle = rg;
      ellipse(-2 * s, -31 * s, 58 * s, 66 * s);
      pop();
      // the hand gripping the handle: fingers wrapped round, thumb along the blade
      push();
      translate(hp.x, hp.y);
      rotate(ang);
      fill(look.skinDark);
      ellipse(0, 4 * s, 26 * s, 30 * s);
      fill(look.skin);
      ellipse(-3 * s, 2 * s, 20 * s, 24 * s);
      fill(look.skinDark);
      for (let k = 0; k < 3; k++) ellipse(7 * s, (-4 + k * 7) * s, 9 * s, 7 * s); // knuckles
      fill(look.skin);
      ellipse(-6 * s, -12 * s, 9 * s, 18 * s); // thumb
      pop();
      // sweat flying off him on a big effort
      if (t < 14 && (big || strike > 0.5)) {
        const hd = project(c, base.x + face * 60, 490, base.z);
        fill(235, 240, 255, 200 * (1 - t / 14));
        for (let k = 0; k < 7; k++) {
          const a = -1.2 - k * 0.35;
          const r = (10 + t * (5 + k)) * hd.s;
          circle(hd.x - face * mirror * Math.cos(a) * r * 1.6, hd.y + Math.sin(a) * r + t * t * 0.4 * hd.s, (5 - k * 0.4) * hd.s);
        }
      }
    },

    // is this player about to receive the ball?
    receiving(who) {
      return (this.mode === 'rally' && this.shot % 2 === who) || ((this.mode === 'slow' || this.mode === 'won') && who === 1);
    },

    // a limb as a tapered, lit capsule from a to b (screen points)
    limb(a, b, wa, wb, col, lit) {
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
      const nx = -dy / l, ny = dx / l;
      noStroke();
      fill(col);
      beginShape();
      vertex(a.x + (nx * wa) / 2, a.y + (ny * wa) / 2);
      vertex(b.x + (nx * wb) / 2, b.y + (ny * wb) / 2);
      vertex(b.x - (nx * wb) / 2, b.y - (ny * wb) / 2);
      vertex(a.x - (nx * wa) / 2, a.y - (ny * wa) / 2);
      endShape(CLOSE);
      circle(a.x, a.y, wa);
      circle(b.x, b.y, wb);
      // the lit side (the spotlight is above)
      const up = ny < 0 ? 1 : -1;
      fill(lit);
      beginShape();
      vertex(a.x + up * nx * wa * 0.42, a.y + up * ny * wa * 0.42);
      vertex(b.x + up * nx * wb * 0.42, b.y + up * ny * wb * 0.42);
      vertex(b.x + up * nx * wb * 0.1, b.y + up * ny * wb * 0.1);
      vertex(a.x + up * nx * wa * 0.1, a.y + up * ny * wa * 0.1);
      endShape(CLOSE);
    },

    // the figure, in world units: feet at the origin, facing +x (toward the table), y up is negative
    paintBody(look, pose, who) {
      const ctx = drawingContext;
      const grad = (x1, y1, x2, y2, stops) => {
        const g = ctx.createLinearGradient(x1, y1, x2, y2);
        for (const [p, col] of stops) g.addColorStop(p, col);
        return g;
      };
      const breathe = 3 * Math.sin(pose.t * 0.22);
      const cr = pose.crouch;
      const hipY = -268 + 34 * cr;
      // a leg as a tapered trouser: hip, knee, ankle
      const leg = (hip, knee, ankle, col, lit) => {
        const pts = [hip, knee, ankle];
        const w = [54, 42, 36];
        const left = [], right = [];
        for (let i = 0; i < 3; i++) {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(2, i + 1)];
          const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
          const nx = -dy / l, ny = dx / l;
          left.push([pts[i][0] + (nx * w[i]) / 2, pts[i][1] + (ny * w[i]) / 2]);
          right.push([pts[i][0] - (nx * w[i]) / 2, pts[i][1] - (ny * w[i]) / 2]);
        }
        fill(col);
        beginShape();
        for (const p of left) vertex(...p);
        for (const p of right.reverse()) vertex(...p);
        endShape(CLOSE);
        // the lit front of the leg, and the pressed crease
        fill(lit);
        beginShape();
        vertex(...left[0]);
        vertex(...left[1]);
        vertex(...left[2]);
        vertex(lerp(left[2][0], ankle[0], 0.6), lerp(left[2][1], ankle[1], 0.6));
        vertex(lerp(left[1][0], knee[0], 0.6), lerp(left[1][1], knee[1], 0.6));
        vertex(lerp(left[0][0], hip[0], 0.6), lerp(left[0][1], hip[1], 0.6));
        endShape(CLOSE);
        stroke(0, 0, 0, 50);
        strokeWeight(2);
        line(knee[0] - 6, knee[1] - 10, knee[0] + 2, knee[1] + 8); // a fold at the knee
        noStroke();
        fill(col);
        rect(ankle[0] - 20, ankle[1] - 6, 40, 12, 3); // turned-up cuff
      };
      // a polished oxford shoe, toe toward +x
      const shoe = (x, y) => {
        fill('#0c0908');
        beginShape();
        vertex(x - 30, y);
        vertex(x - 28, y - 22);
        vertex(x + 8, y - 26);
        vertex(x + 36, y - 14);
        vertex(x + 42, y);
        endShape(CLOSE);
        fill(255, 240, 220, 55);
        ellipse(x + 22, y - 16, 22, 6);
      };
      noStroke();
      // back leg (in shadow), then the front leg
      leg([-16, hipY], [-56, -146 + 30 * cr], [-80, -34], look.pantsDark, look.pants);
      shoe(-82, 0);
      leg([18, hipY], [70 + 16 * cr, -152 + 34 * cr], [50, -34], look.pants, look.pantsLit);
      shoe(48, 0);

      push();
      translate(0, hipY);
      rotate(pose.lean * 0.6);
      translate(0, -hipY);
      const top = -438 + breathe + 18 * cr;
      // the free arm, behind the body, tucked for balance
      fill(look.skinDark);
      beginShape();
      vertex(-30, top + 26);
      vertex(-62, top + 92);
      vertex(-44, top + 136);
      vertex(-30, top + 132);
      vertex(-44, top + 94);
      vertex(-16, top + 36);
      endShape(CLOSE);
      fill(look.skinDark);
      ellipse(-38, top + 140, 22, 24); // the loose fist
      fill(look.shirt);
      ellipse(-28, top + 40, 40, 58); // its short sleeve
      // the torso: shoulders, chest, a little belly, tucked into the trousers
      ctx.fillStyle = grad(0, top, 0, hipY, [[0, look.shirtLit], [0.35, look.shirt], [1, look.shirt]]);
      beginShape();
      curveVertex(-34, hipY);
      curveVertex(-34, hipY);
      curveVertex(-48, top + 92);
      curveVertex(-34, top + 8);
      curveVertex(10, top - 6);
      curveVertex(56, top + 14);
      curveVertex(70, top + 70);
      curveVertex(52, top + 150);
      curveVertex(40, hipY);
      curveVertex(40, hipY);
      endShape(CLOSE);
      if (look.vest) {
        // a knitted sweater vest over the shirt, cut in a deep V
        ctx.fillStyle = grad(0, top, 0, hipY, [[0, look.vestLit], [1, look.vest]]);
        beginShape();
        curveVertex(-30, hipY - 4);
        curveVertex(-30, hipY - 4);
        curveVertex(-42, top + 92);
        curveVertex(-26, top + 22);
        curveVertex(8, top + 70);
        curveVertex(48, top + 26);
        curveVertex(62, top + 76);
        curveVertex(48, top + 150);
        curveVertex(36, hipY - 4);
        curveVertex(36, hipY - 4);
        endShape(CLOSE);
        stroke(0, 0, 0, 40);
        strokeWeight(2);
        for (let y = top + 110; y < hipY - 10; y += 14) line(-34, y, 44, y + 2); // knit ribs
        noStroke();
      } else {
        // a polo: open collar and a three-button placket
        fill(look.shirtLit);
        triangle(6, top + 2, 40, top + 6, 26, top + 44);
        fill(look.shirt);
        triangle(14, top + 6, 34, top + 8, 25, top + 34);
        fill(210, 200, 180, 170);
        for (let k = 0; k < 3; k++) circle(30 + k * 2, top + 52 + k * 20, 5);
      }
      // folds where the shirt is tucked, and the shadowed far side of the body
      stroke(0, 0, 0, 55);
      strokeWeight(3);
      noFill();
      bezier(-30, hipY - 8, -10, hipY - 30, 10, hipY - 20, 30, hipY - 10);
      bezier(-20, top + 90, -6, top + 120, -2, top + 160, -10, hipY - 30);
      noStroke();
      fill(0, 0, 0, 70);
      beginShape();
      curveVertex(-34, hipY);
      curveVertex(-34, hipY);
      curveVertex(-48, top + 92);
      curveVertex(-34, top + 10);
      curveVertex(-14, top + 4);
      curveVertex(-22, top + 92);
      curveVertex(-12, hipY);
      curveVertex(-12, hipY);
      endShape(CLOSE);
      // the belt
      fill('#1b130d');
      rect(-36, hipY - 10, 78, 14, 2);
      fill('#c4a35a');
      rect(30, hipY - 9, 10, 12, 2);
      // the paddle-arm's shoulder, under the sleeve
      fill(look.shirt);
      ellipse(44, top + 34, 50, 62);
      fill(look.shirtLit);
      arc(44, top + 34, 50, 62, PI * 1.1, PI * 1.85);
      // the neck
      fill(look.skinDark);
      quad(10, top + 4, 38, top + 2, 40, top - 30, 14, top - 30);
      fill(look.skin);
      quad(26, top + 2, 38, top + 2, 40, top - 28, 30, top - 28);
      this.paintHead(look, pose, who, 30, top - 58);
      // rim light from the spotlight along the shoulders
      stroke(255, 236, 200, 80);
      strokeWeight(4);
      noFill();
      bezier(-30, top + 12, -10, top - 4, 30, top - 2, 60, top + 18);
      noStroke();
      pop();
    },

    // the head in profile, facing +x: skull, jaw, nose, ear, an eye on the ball, slicked hair
    paintHead(look, pose, who, hx, hy) {
      const ctx = drawingContext;
      push();
      translate(hx, hy);
      rotate(-pose.lean * 0.45);
      // the skull and face, lit from above and in front
      const g = ctx.createLinearGradient(30, -40, -30, 40);
      g.addColorStop(0, look.skin);
      g.addColorStop(1, look.skinDark);
      ctx.fillStyle = g;
      beginShape();
      curveVertex(-36, 4);
      curveVertex(-36, 4);
      curveVertex(-30, -32);
      curveVertex(0, -46);
      curveVertex(30, -36);
      curveVertex(40, -16); // forehead
      curveVertex(42, -6); // brow
      curveVertex(42, 0); // bridge
      curveVertex(54, 14); // nose tip
      curveVertex(42, 18);
      curveVertex(44, 24); // lip
      curveVertex(40, 30);
      curveVertex(38, 40); // chin
      curveVertex(22, 46); // jaw
      curveVertex(-6, 36);
      curveVertex(-20, 26);
      curveVertex(-20, 26);
      endShape(CLOSE);
      // cheekbone and jaw in shadow, a sheen of sweat on the forehead
      fill(0, 0, 0, 20);
      ellipse(12, 24, 26, 16);
      fill(255, 245, 230, 60 + 60 * pose.effort);
      ellipse(28, -26, 18, 7);
      // the ear
      fill(look.skinDark);
      ellipse(-6, 6, 16, 26);
      fill(look.skin);
      ellipse(-4, 5, 8, 16);
      // the eye: white, iris on the ball, heavy lid, a determined brow
      fill(235, 228, 215);
      ellipse(30, -4, 13, 8);
      fill('#21150e');
      circle(33, -4, 6);
      stroke('#1a110b');
      strokeWeight(2.5);
      line(23, -8, 37, -9); // eyelid
      strokeWeight(5);
      line(20, -16 + 2 * pose.effort, 40, -14 - 2 * pose.effort); // brow
      noStroke();
      // the mouth: set, or open with effort
      fill('#5e2f25');
      if (pose.effort > 0.4) ellipse(38, 26, 10, 6 + 8 * pose.effort);
      else rect(32, 25, 10, 3, 1);
      if (look.mustache) {
        fill(look.hair);
        quad(32, 19, 46, 18, 46, 22, 32, 23);
      }
      // slicked-back hair, with the comb lines catching the light
      fill(look.hair);
      beginShape();
      curveVertex(-34, 12);
      curveVertex(-34, 12);
      curveVertex(-40, -18);
      curveVertex(-26, -44);
      curveVertex(4, -54);
      curveVertex(32, -46);
      curveVertex(44, -28);
      curveVertex(30, -32);
      curveVertex(4, -34);
      curveVertex(-12, -22);
      curveVertex(-14, 0);
      curveVertex(-16, 12);
      curveVertex(-16, 12);
      endShape(CLOSE);
      noFill();
      stroke(255, 236, 200, 34);
      strokeWeight(1.5);
      for (let k = 0; k < 3; k++) bezier(-26 + k * 5, -30 + k * 5, -10, -44 + k * 5, 12, -44 + k * 4, 28, -36 + k * 2);
      stroke(255, 236, 200, 110);
      strokeWeight(3);
      bezier(-36, -20, -30, -46, 0, -58, 30, -48); // rim light along the top of the head
      // a strand falls loose on the big shots
      if (pose.effort > 0.6) {
        stroke(look.hair);
        strokeWeight(3);
        bezier(30, -40, 40, -30, 38, -20, 44, -12);
      }
      noStroke();
      // sideburn
      fill(look.hair);
      rect(-4, -12, 8, 18, 3);
      if (look.glasses) {
        // round wire-rimmed glasses, catching the spotlight
        noFill();
        stroke('#c9b07a');
        strokeWeight(2.5);
        circle(31, -4, 22);
        line(20, -5, -4, -2);
        stroke(255, 255, 255, 120);
        strokeWeight(2);
        arc(31, -4, 16, 16, PI * 1.05, PI * 1.6);
        noStroke();
      }
      pop();
    },

    // the court-side ball basket the last ball flies into (under the template's lift)
    drawBasket() {
      noStroke();
      fill('#2a1a0e');
      rect(1190, 600, 90, 80, 6);
      stroke('#7a5a34');
      strokeWeight(2);
      for (let x = 1194; x < 1280; x += 10) line(x, 604, x + 4, 676);
      noStroke();
      fill('#120c07');
      ellipse(1235, 602, 94, 24);
      fill('#c9b07a');
      textFont('Georgia');
      textSize(11);
      textAlign(CENTER, CENTER);
      text('BALLS', 1235, 640);
      textAlign(LEFT, BASELINE);
    },

    // the ball's streak: drawn under it, longer the faster it moves on screen
    drawTrail(M) {
      if (this.mode === 'fly') return;
      this.trail.push({ x: M.x, y: M.y });
      if (this.trail.length > 8) this.trail.shift();
      noStroke();
      for (let i = 1; i < this.trail.length; i++) {
        const a = this.trail[i - 1], b = this.trail[i];
        if (Math.hypot(b.x - a.x, b.y - a.y) > 140) continue; // a cut, not a move
        const k = i / this.trail.length;
        stroke(255, 170, 90, 90 * k);
        strokeWeight(6 + 26 * k);
        line(a.x, a.y, b.x, b.y);
      }
      noStroke();
    },

    // whip-pan streaks across the frame when the camera swings fast
    drawSpeed(M) {
      const a = this.camPrev || this.camNow, b = this.camNow;
      this.camPrev = b;
      const v = Math.hypot(b.tx - a.tx, b.tz - a.tz);
      if (v < 18 || this.mode === 'won' || this.mode === 'out') return;
      const k = constrain((v - 18) / 60, 0, 1);
      stroke(255, 236, 210, 40 * k);
      strokeWeight(2);
      for (let i = 0; i < 26; i++) {
        const y = 60 + ((i * 97 + M.frame * 13) % 600);
        const x = (i * 211 + M.frame * 37) % 1400 - 60;
        line(x, y, x + 120 + 200 * k, y);
      }
      noStroke();
    },

    // film look: warm tint, vignette, grain, letterbox
    grade(M) {
      const S = SPEC;
      const ctx = drawingContext;
      noStroke();
      fill(255, 170, 90, 14);
      rect(0, 0, S.W, S.H);
      const v = ctx.createRadialGradient(640, 360, 240, 640, 360, 820);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, `rgba(0,0,0,${this.mode === 'slow' ? 0.9 : 0.72})`);
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, S.W, S.H);
      for (let i = 0; i < 220; i++) {
        fill(255, 240, 220, random(6, 20));
        rect(random(S.W), random(S.H), 2, 2);
      }
      fill(0);
      rect(0, 0, S.W, 44);
      rect(0, S.H - 44, S.W, 44);
    },

    // the opening title card, over the establishing shot
    drawTitle(M) {
      const t = M.frame;
      if (t > 84) return;
      const a = constrain(t / 10, 0, 1) * constrain((84 - t) / 18, 0, 1); // about 2.8 seconds on screen
      push();
      noStroke();
      textAlign(CENTER, CENTER);
      textFont('Georgia');
      fill(239, 230, 210, 235 * a);
      textSize(46);
      drawingContext.letterSpacing = '14px';
      text('MATCH POINT', 640, 584);
      drawingContext.letterSpacing = '4px';
      fill(201, 176, 122, 220 * a);
      textSize(15);
      textStyle(ITALIC);
      text('a film by Ozzie Lask', 640, 626);
      textStyle(NORMAL);
      drawingContext.letterSpacing = '0px';
      textAlign(LEFT, BASELINE);
      pop();
    },

    lens(k) {
      if (!this.fish) this.fish = createFilterShader(FISHEYE);
      this.fish.setUniform('k', k);
      filter(this.fish);
      fill(0);
      rect(0, 0, SPEC.W, 44);
      rect(0, SPEC.H - 44, SPEC.W, 44);
    },
  });
}
