/* OCEAN — Marcelo Pacheco — "Ski Trip Gone Wrong"
 * A boogie-boarding ball is towed by a boat until a swordfish snaps the rope. The wrecked boat shakes a boulder
 * loose, underwater currents steer it into a bubble volcano, and the eruption launches the dolphins who were
 * playing pong with the ball, which lets it escape to an octopus.
 */
{
  // ---------------------------------------------------------------------------
  // layout: every number you are likely to tune, in one place
  // ---------------------------------------------------------------------------
  const L = {
    surf: 240, // the waterline: 1/3 sky above, 2/3 sea below
    skim: [60, 246, 990, 246], // the (invisible) wall the board skims along; its top edge is the waterline

    boat: { x: 410, y: 226, w: 96, h: 30, v: 2.2 }, // start, size, speed (pixels per 1/60 s)
    gap: 190, // how far behind the boat the ball rides (centre to centre) while towed
    reef: { x: 960, w: 110, top: 244 }, // the rock shelf the boat crashes onto
    boulder: { x: 1048, r: 30 },
    volcano: { x: 890, w: 170, h: 80 }, // the bubble volcano on the seabed, under the right-hand dolphins

    // the swordfish: where it launches from (under the water), how fast (it leaps right to left), and where the rope is
    fish: { x0: 818, y0: 500, vx: -3.2, vy: -16, trigX: 620, ropeY: 228 },

    // the underwater currents that steer the boulder to the volcano: rectangle and push (in multiples of gravity)
    jets: [
      { x1: 860, x2: 1190, y1: 330, y2: 440, ax: -2.2, ay: 0 },
      { x1: 800, x2: 1000, y1: 480, y2: 600, ax: -1.0, ay: 0 },
    ],
    rock: { buoy: 0.5, drag: 0.992 }, // the boulder in water
    buoy: 0.985, // how much of gravity the water cancels for the ball (1 = floats)
    drag: 0.985, // water slows the ball by this much every physics step

    // the pong match. side = which school; order = whose turn it is; trig = how close the ball must be to wake them;
    // `to` is where each dolphin sends the ball; the last one (final) only plays once the volcano has erupted,
    // and sends the ball to the octopus
    dolphins: [
      { side: 'L', x: 430, y: 365, ang: 0, order: 0, speed: 6.5, trig: 300, to: [850, 360] },
      { side: 'R', x: 850, y: 355, ang: Math.PI, order: 1, speed: 8, trig: 100, to: [300, 360] },
      { side: 'L', x: 300, y: 360, ang: 0, order: 2, speed: 8, trig: 100, to: [880, 355] },
      { side: 'R', x: 880, y: 355, ang: Math.PI, order: 3, speed: 8, trig: 100, to: [300, 330] },
      { side: 'L', x: 240, y: 318, ang: 0.3, order: 4, speed: 6, trig: 380, to: [1030, 590], final: true },
    ],
    friends: [ // spectators for company: side, x, y, angle, size
      ['L', 150, 470, 0.1, 0.8], ['L', 330, 540, -0.15, 0.85],
      ['R', 770, 545, Math.PI - 0.15, 0.85], ['R', 985, 500, Math.PI + 0.15, 0.8],
    ],
    octo: { cx: 1130, cy: 640, hx: 1030, hy: 590, r: 38 }, // body centre, the catching hand, sensor radius
    throwV: { x: 9, y: -2 }, // how hard the octopus throws
    sign: { x: 120, y: 566, w: 440, h: 92 }, // the sunken name sign
  };

  const NAME = 'MARCELO PACHECO';
  const TAU = Math.PI * 2;

  const ss = (a, b, v) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const seabedY = (x) => 694 + 9 * Math.sin(x / 70) + 5 * Math.sin(x / 23);

  // ---------------------------------------------------------------------------
  // small painting helpers (they draw with the raw canvas context, so they work on the main
  // canvas and on an off-screen picture alike)
  // ---------------------------------------------------------------------------
  function rockShape(ctx, cx, by, w, h, sd, c1, c2, mossy) {
    const pts = [[cx - w / 2, by]];
    const n = 10;
    for (let i = 1; i < n; i++) {
      const a = Math.PI * (1 - i / n);
      pts.push([cx + Math.cos(a) * (w / 2) * (0.9 + 0.2 * noise(sd + i)), by - Math.sin(a) * h * (0.65 + 0.5 * noise(sd * 2 + i * 1.7))]);
    }
    pts.push([cx + w / 2, by]);
    const path = () => {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
    };
    const gr = ctx.createLinearGradient(cx - w / 2, by - h, cx + w / 2, by);
    gr.addColorStop(0, c1);
    gr.addColorStop(1, c2);
    ctx.fillStyle = gr;
    path();
    ctx.fill();
    ctx.save();
    path();
    ctx.clip();
    ctx.lineWidth = 2;
    for (let k = 1; k < 5; k++) { // strata
      ctx.strokeStyle = `rgba(20,24,34,${0.12 + 0.05 * (k % 2)})`;
      ctx.beginPath();
      const yy = by - (h * k) / 4.6;
      ctx.moveTo(cx - w / 2, yy + 6 * noise(sd + k));
      ctx.lineTo(cx + w / 2, yy - 8 * noise(sd + k + 9));
      ctx.stroke();
    }
    for (let k = 0; k < 7; k++) { // cracks
      ctx.strokeStyle = 'rgba(15,18,28,0.25)';
      ctx.lineWidth = 1.5;
      const x0 = cx - w / 2 + w * noise(sd + k * 3.1), y0 = by - h * 0.9 * noise(sd + k * 1.9 + 5);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + 8 * (noise(k + sd) - 0.5) * 4, y0 + 14 + 10 * noise(k * 2 + sd));
      ctx.stroke();
    }
    const hl = ctx.createLinearGradient(cx - w / 2, by - h, cx, by - h * 0.3);
    hl.addColorStop(0, 'rgba(255,255,255,0.32)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hl;
    ctx.fillRect(cx - w / 2, by - h, w, h);
    ctx.restore();
    if (mossy) {
      ctx.fillStyle = 'rgba(70,130,70,0.55)';
      for (let k = 0; k < 9; k++) {
        const p = pts[1 + Math.floor(noise(sd + k * 4) * (pts.length - 3))];
        ctx.beginPath();
        ctx.ellipse(p[0], p[1] + 2, 6 + 4 * noise(k + sd), 3.5, 0, 0, TAU);
        ctx.fill();
      }
    }
  }

  function branchCoral(ctx, x, y, ang, len, depth, col) {
    if (depth === 0) {
      ctx.fillStyle = col[1];
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, TAU);
      ctx.fill();
      return;
    }
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    ctx.strokeStyle = col[0];
    ctx.lineCap = 'round';
    ctx.lineWidth = depth * 2.2 + 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const spread = 0.4 + 0.3 * random();
    branchCoral(ctx, x2, y2, ang - spread, len * 0.72, depth - 1, col);
    branchCoral(ctx, x2, y2, ang + spread * (0.7 + random() * 0.5), len * 0.72, depth - 1, col);
    if (depth > 2 && random() < 0.5) branchCoral(ctx, x2, y2, ang + (random() - 0.5) * 0.3, len * 0.6, depth - 2, col);
  }

  function fanCoral(ctx, x, y, r, col) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    for (let i = 0; i < 17; i++) {
      const a = -Math.PI + 0.35 + (i / 16) * (Math.PI - 0.7);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * r * 0.5 + 6 * (random() - 0.5), y + Math.sin(a) * r * 0.5, x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.5;
    for (let k = 1; k < 5; k++) {
      ctx.beginPath();
      ctx.arc(x, y, (r * k) / 4.5, -Math.PI + 0.35, -0.35);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y + 10);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function brainCoral(ctx, x, y, r, c1, c2) {
    const gr = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 2, x, y, r);
    gr.addColorStop(0, c1);
    gr.addColorStop(1, c2);
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,20,30,0.28)';
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 11; k++) {
      ctx.beginPath();
      const a = Math.PI + 0.2 + random() * (Math.PI - 0.4);
      const rr = r * (0.3 + 0.6 * random());
      ctx.arc(x + Math.cos(a) * rr * 0.4, y + Math.sin(a) * rr * 0.3, 5 + 5 * random(), random() * 3, random() * 3 + 2.5);
      ctx.stroke();
    }
  }

  function anemone(ctx, x, y, col) {
    ctx.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      const a = -Math.PI / 2 + (i / 21 - 0.5) * 2.1;
      const l = 22 + 12 * random();
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + (i / 21 - 0.5) * 18, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * l, y + Math.sin(a) * l, 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(110,50,80,0.9)';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, 14, 6, 0, 0, TAU);
    ctx.fill();
  }

  function starfish(ctx, x, y, r, col) {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU - Math.PI / 2;
      const rr = i % 2 ? r * 0.42 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.75)';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      for (let k = 1; k < 4; k++) {
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 0.22 * k, y + Math.sin(a) * r * 0.22 * k, 1.4, 0, TAU);
        ctx.fill();
      }
    }
  }

  function shellShape(ctx, x, y, r) {
    const gr = ctx.createLinearGradient(x, y - r, x, y + r * 0.3);
    gr.addColorStop(0, '#ffe5cf');
    gr.addColorStop(1, '#e6a98f');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.quadraticCurveTo(x, y - r * 1.5, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,80,60,0.55)';
    ctx.lineWidth = 1.2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + i * r * 0.28, y - r * (0.95 - Math.abs(i) * 0.14));
      ctx.stroke();
    }
  }

  function palm(ctx, x, y, h, lean) {
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      ctx.strokeStyle = i % 2 ? '#6b4a2b' : '#7a553a';
      ctx.lineWidth = 7 - 3.5 * t;
      ctx.beginPath();
      ctx.moveTo(x + lean * t * t * h, y - h * t);
      ctx.lineTo(x + lean * ((i + 1) / 13) ** 2 * h, y - (h * (i + 1)) / 13);
      ctx.stroke();
    }
    const tx = x + lean * h, ty = y - h;
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * 0.95 + (i / 7) * Math.PI * 0.9 + 0.1;
      const l = 34 + 8 * noise(i + x);
      ctx.strokeStyle = i % 2 ? '#2f7d3d' : '#3f9a4a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * l * 0.6, ty + Math.sin(a) * l * 0.9 - 8, tx + Math.cos(a) * l, ty + Math.sin(a) * l * 0.5 + 12);
      ctx.stroke();
    }
  }

  function ridge(ctx, baseY, amp, col, off, x0, x1, step) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x0, baseY);
    for (let x = x0; x <= x1; x += step) {
      const e = ss(x0, x0 + (x1 - x0) * 0.3, x) * (1 - ss(x0 + (x1 - x0) * 0.7, x1, x));
      ctx.lineTo(x, baseY - amp * e * (0.5 + 0.8 * noise(off + x * 0.012)));
    }
    ctx.lineTo(x1, baseY);
    ctx.closePath();
    ctx.fill();
  }

  // a dolphin, facing +x. `t` animates the tail and flipper; one facing left is mirrored so it stays upright
  function dolphinArt(x, y, ang, sc, t) {
    push();
    translate(x, y);
    rotate(ang);
    if (Math.cos(ang) < 0) scale(1, -1);
    scale(sc);
    const ctx = drawingContext;
    const gr = ctx.createLinearGradient(0, -26, 0, 24);
    gr.addColorStop(0, '#2f5d8a');
    gr.addColorStop(0.42, '#6b9cc6');
    gr.addColorStop(0.6, '#b4cfe3');
    gr.addColorStop(1, '#eef5fa');
    ctx.lineJoin = 'round';
    ctx.save(); // tail fluke, behind the body
    ctx.translate(-60, -3);
    ctx.rotate(0.28 * Math.sin(t * 0.3));
    ctx.fillStyle = '#3f6e99';
    ctx.strokeStyle = '#27496b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.quadraticCurveTo(-10, -4, -30, -24);
    ctx.quadraticCurveTo(-22, -6, -20, 0);
    ctx.quadraticCurveTo(-24, 8, -30, 22);
    ctx.quadraticCurveTo(-10, 6, 4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = gr; // body
    ctx.strokeStyle = '#27496b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(68, 3);
    ctx.bezierCurveTo(60, -2, 52, -8, 45, -14);
    ctx.bezierCurveTo(30, -27, 6, -27, -14, -21);
    ctx.bezierCurveTo(-34, -15, -48, -9, -62, -6);
    ctx.lineTo(-62, 1);
    ctx.bezierCurveTo(-46, 6, -30, 14, -10, 19);
    ctx.bezierCurveTo(14, 23, 40, 19, 52, 11);
    ctx.bezierCurveTo(58, 9, 63, 6, 68, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; // sheen and scars
    ctx.beginPath();
    ctx.ellipse(8, -15, 36, 4.5, -0.08, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,60,90,0.25)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-14 + i * 9, -9 - i);
      ctx.lineTo(-8 + i * 9, -5 - i);
      ctx.stroke();
    }
    ctx.fillStyle = '#3d6a95'; // dorsal fin and flipper
    ctx.strokeStyle = '#27496b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -22);
    ctx.quadraticCurveTo(-2, -46, 16, -42);
    ctx.quadraticCurveTo(8, -32, 14, -25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.translate(20, 12);
    ctx.rotate(0.6 + 0.25 * Math.sin(t * 0.3 + 1));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(4, 18, -14, 30);
    ctx.quadraticCurveTo(-8, 14, -10, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(30,60,90,0.7)'; // face
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(66, 4);
    ctx.quadraticCurveTo(50, 9, 38, 5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(46, -13);
    ctx.quadraticCurveTo(52, -6, 58, -1);
    ctx.stroke();
    ctx.fillStyle = '#10202e';
    ctx.beginPath();
    ctx.arc(37, -4, 3.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(38, -5.2, 1.2, 0, TAU);
    ctx.fill();
    pop();
  }

  function swordfishArt(x, y, ang, t, alpha) {
    push();
    translate(x, y);
    rotate(ang);
    if (Math.cos(ang) < 0) scale(1, -1); // leaping leftwards: keep the belly down
    const ctx = drawingContext;
    ctx.globalAlpha = alpha;
    const gr = ctx.createLinearGradient(0, -22, 0, 20);
    gr.addColorStop(0, '#1e3d68');
    gr.addColorStop(0.5, '#4f7fb0');
    gr.addColorStop(0.68, '#c8d8e6');
    gr.addColorStop(1, '#f2f6fa');
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#183253';
    ctx.lineWidth = 2;
    ctx.save(); // tail
    ctx.translate(-66, 0);
    ctx.rotate(0.18 * Math.sin(t * 0.5));
    ctx.fillStyle = '#2a4f7c';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.quadraticCurveTo(-8, -6, -22, -30);
    ctx.quadraticCurveTo(-10, -4, -16, 0);
    ctx.quadraticCurveTo(-10, 4, -22, 30);
    ctx.quadraticCurveTo(-8, 6, 6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#2a4f7c'; // dorsal sail
    ctx.beginPath();
    ctx.moveTo(-6, -17);
    ctx.quadraticCurveTo(10, -50, 34, -40);
    ctx.quadraticCurveTo(22, -28, 26, -17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = gr; // body
    ctx.beginPath();
    ctx.moveTo(60, -2);
    ctx.bezierCurveTo(48, -16, 20, -22, -10, -17);
    ctx.bezierCurveTo(-34, -12, -52, -5, -68, -2);
    ctx.lineTo(-68, 2);
    ctx.bezierCurveTo(-52, 5, -34, 12, -10, 16);
    ctx.bezierCurveTo(20, 20, 48, 12, 60, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9fb3c6'; // the sword
    ctx.beginPath();
    ctx.moveTo(58, -3);
    ctx.lineTo(128, 0);
    ctx.lineTo(58, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; // stripes, gill, eye
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(-30 + i * 14, -12 + i * 0.6);
      ctx.quadraticCurveTo(-26 + i * 14, -2, -30 + i * 14, 6);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(20,40,70,0.6)';
    ctx.beginPath();
    ctx.arc(34, 0, 11, -1.3, 1.3);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(48, -3, 5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#10202e';
    ctx.beginPath();
    ctx.arc(49, -3, 3, 0, TAU);
    ctx.fill();
    pop();
  }

  /* A soft, puffy cloud painted once into its own little picture. */
  function makeCloud(w, h) {
    const c = createGraphics(w, h);
    c.pixelDensity(1);
    const ctx = c.drawingContext;
    const blobs = [];
    for (let i = 0; i < 16; i++) {
      const x = w * (0.18 + 0.64 * (i / 15)) + random(-14, 14);
      const peak = Math.sin((i / 15) * Math.PI);
      blobs.push([x, h * 0.7 - peak * h * 0.14 + random(-5, 5), 18 + peak * 20 + random(0, 10)]);
    }
    for (const pass of [0, 1, 2]) {
      for (const [x, y, r] of blobs) {
        const gr = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3 - pass * 3, 2, x, y, r);
        if (pass === 0) { gr.addColorStop(0, 'rgba(190,205,225,0.55)'); gr.addColorStop(1, 'rgba(190,205,225,0)'); }
        else if (pass === 1) { gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.7, 'rgba(250,252,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
        else { gr.addColorStop(0, 'rgba(255,255,255,0.65)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(x, y + (pass === 0 ? 8 : 0), r, 0, TAU);
        ctx.fill();
      }
    }
    return c;
  }

  // how strongly a current pushes at a point: full strength inside, fading at the edges
  function jetAt(j, x, y) {
    return ss(j.x1, j.x1 + 40, x) * (1 - ss(j.x2 - 40, j.x2, x)) * ss(j.y1, j.y1 + 30, y) * (1 - ss(j.y2 - 30, j.y2, y));
  }

  function lerpAngle(a, b, k) {
    const d = ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    return a + d * k;
  }

  registerScene({
    name: 'ocean',
    seed: 7,
    voice: 'bell',
    pipe: { line: '#12385f', weight: 4 },
    ball: { outline: '#12202f' },

    build(M) {
      this.parts = []; // spray and bubbles (cosmetic)
      this.cutFrame = -999; // the frame the swordfish snapped the rope
      this.boatHit = -999;
      this.rubble = null;
      this.erupted = false;
      this.eruptFrame = -999;
      this.caught = -999;
      this.thrown = false;
      this.holding = false;
      this.seq = 0; // whose turn it is in the pong match
      this.steer = null;
      this.hits = 0;
      this.pulse = { octo: 0 };
      this.hand = { x: L.octo.hx, y: L.octo.hy };
      this.handV = null;

      const bg = { category: 0x0008, mask: 0x0008 }; // background parts only touch each other, never the ball

      // --- the water: the board skims along this until the swordfish cuts the rope ---
      this.flat = M.wall(...L.skim, { label: 'water' });
      this.trig = M.add(Bodies.circle(L.fish.trigX, 224, 22, { isStatic: true, isSensor: true, label: 'swordTrig' }));

      // --- the boat, the reef and the boulder (background lane: they only touch each other) ---
      const bt = L.boat;
      this.boat = Bodies.rectangle(bt.x, bt.y, bt.w, bt.h, { label: 'boat', collisionFilter: bg, frictionAir: 0, friction: 0, density: 0.004 });
      Body.setInertia(this.boat, Infinity);
      const r = L.reef;
      this.reef = Bodies.rectangle(r.x + r.w / 2, r.top + 40, r.w, 80, { isStatic: true, label: 'reef', collisionFilter: bg });
      const bo = L.boulder;
      this.boulder = Bodies.circle(bo.x, r.top - bo.r - 1, bo.r, {
        label: 'boulder', collisionFilter: bg, density: 0.0015, restitution: 0.05, friction: 0.05, frictionAir: 0.004,
      });
      // --- the seabed and the bubble volcano the boulder is steered into ---
      const vo = L.volcano;
      const floorY = 696;
      this.seabed = Bodies.rectangle(640, floorY + 30, 1500, 60, { isStatic: true, label: 'seabed', collisionFilter: bg });
      this.volcano = Bodies.trapezoid(vo.x, floorY - vo.h / 2, vo.w, vo.h, 0.45, { isStatic: true, label: 'volcano', collisionFilter: bg });
      M.add(this.boat, this.reef, this.boulder, this.seabed, this.volcano);

      // --- the dolphins: heavy, they only touch the ball, and each waits for its turn in the match ---
      this.dols = L.dolphins.map((d, i) => {
        const body = Bodies.rectangle(d.x, d.y, 100, 34, {
          label: 'dolphin', chamfer: { radius: 15 }, collisionFilter: M.ballOnly, frictionAir: 0, friction: 0, restitution: 0.3,
        });
        Body.setMass(body, 40);
        Body.setInertia(body, Infinity);
        Body.setAngle(body, d.ang);
        body.dol = i;
        M.add(body);
        return { ...d, body, state: 'idle', hitFrame: -999, huntFrame: -999, vx: 0, vy: 0, air: false };
      });

      // --- the octopus: a sensor where its hand waits for the ball ---
      const o = L.octo;
      M.add(Bodies.circle(o.hx, o.hy, o.r, { isStatic: true, isSensor: true, label: 'octoHand' }));

      // --- the swordfish and the boogie board are plain animated objects (the ball never touches them) ---
      this.fish = { on: false, x: 0, y: 0, vx: 0, vy: 0, wet: true, age: 0, alpha: 0, gone: false, goneAge: 0 };
      this.board = { x: 120, y: 240, a: 0, vx: 0, vy: 0, va: 0, free: false };

      // --- pictures that are drawn once ---
      this.bg = createGraphics(SPEC.W, SPEC.H);
      this.bg.pixelDensity(1);
      this.paintBackground(this.bg);
      this.cloudImgs = [makeCloud(300, 120), makeCloud(240, 100), makeCloud(340, 130)];

      this.initAmbient();
      Events.on(M.engine, 'beforeUpdate', () => this.step(M));
      Events.on(M.engine, 'collisionStart', (e) => this.background(M, e));
    },

    cleanup() {
      if (this.bg) this.bg.remove();
      this.bg = null;
      for (const c of this.cloudImgs || []) c.remove();
      this.cloudImgs = null;
    },

    // everything that moves between the ball's own collisions happens here, once per physics step
    step(M) {
      const g = M.engine.gravity.y * M.engine.gravity.scale;
      const stepG = 0.1389; // gravity as a speed change per step, in the same units as the velocities below
      const b = M.ball;
      const boat = this.boat;
      const cut = this.cutFrame >= 0;

      // the boat drives at the rocks until it hits; afterwards it just bobs
      Body.applyForce(boat, boat.position, { x: 0, y: -boat.mass * g });
      if (this.boatHit < 0) {
        Body.setVelocity(boat, { x: L.boat.v, y: 0 });
      } else {
        Body.applyForce(boat, boat.position, { x: 0, y: -boat.mass * 0.00004 * (boat.position.y - L.boat.y) });
        const bv = Body.getVelocity(boat);
        Body.setVelocity(boat, { x: bv.x * 0.992, y: bv.y * 0.95 });
      }

      // the boulder sinks once it is under the surface, and the currents steer it toward the volcano
      const rk = this.boulder;
      if (rk.position.y > L.surf) {
        const v = Body.getVelocity(rk);
        Body.setVelocity(rk, { x: v.x * L.rock.drag, y: v.y * L.rock.drag });
        Body.applyForce(rk, rk.position, { x: 0, y: -rk.mass * g * L.rock.buoy });
        for (const j of L.jets) {
          const f = jetAt(j, rk.position.x, rk.position.y);
          if (f > 0) Body.applyForce(rk, rk.position, { x: rk.mass * g * j.ax * f, y: rk.mass * g * j.ay * f });
        }
      }

      // the tow: the rope pulls the ball so it trails the boat at the rope's length
      if (M.state === 'run' && !cut && b.position.y > 205) {
        const v = Body.getVelocity(b);
        const gap = boat.position.x - b.position.x;
        const target = L.boat.v + constrain(0.04 * (gap - L.gap), -2.2, 3.5);
        Body.setVelocity(b, { x: v.x + (target - v.x) * 0.2, y: v.y });
      }

      // the boogie board rides under the ball, then drifts free once the rope is cut
      const bd = this.board;
      if (!bd.free) {
        bd.x = b.position.x;
        bd.y = b.position.y + 23;
        bd.a = 0.05 * Math.sin(M.frame * 0.25);
        bd.vx = Body.getVelocity(b).x;
      } else {
        bd.x += bd.vx * 0.5;
        bd.y += bd.vy * 0.5;
        bd.a += bd.va * 0.5;
        if (bd.y > L.surf + 3) {
          bd.vy += -0.22;
          bd.vy *= 0.96;
          bd.vx *= 0.97;
        } else {
          bd.vy += stepG;
        }
        bd.va *= 0.97;
      }

      // the swordfish: appears in a cloud of bubbles, leaps from right to left through the gap between the
      // boat and the ball, cuts the rope with its sword, and dives away into another cloud of bubbles
      const f = this.fish;
      if (f.on) {
        f.age++;
        f.x += f.vx * 0.5;
        f.y += f.vy * 0.5;
        f.vy += stepG;
        f.alpha = f.gone ? Math.max(0, 1 - (f.age - f.goneAge) / 36) : Math.min(1, f.age / 28);
        if (!cut && f.vy < 0 && f.y < L.fish.ropeY) {
          this.cutFrame = M.frame;
          Composite.remove(M.world, this.flat); // with the rope gone, nothing holds the board up
          this.board.free = true;
          this.board.vy = -1.2;
          this.board.va = 0.05;
          M.note(88, 0.7, 'pluck');
          M.note(52, 0.6, 'thunk');
        }
        if (f.wet && f.y < L.surf) { f.wet = false; this.splash(f.x, L.surf, 14, 1.5); M.note(60, 0.4, 'whoosh'); }
        if (!f.wet && !f.gone && f.y > L.surf && f.vy > 0) {
          f.gone = true;
          f.goneAge = f.age;
          this.splash(f.x, L.surf, 16, 1.5);
          this.bubbleCloud(f.x, L.surf + 24, 26);
          M.note(48, 0.5, 'thunk');
        }
        if (f.gone && f.alpha <= 0) f.on = false;
      }

      this.stepDolphins(M);

      if (M.state !== 'run') return;

      if (this.steer) { // a dolphin's shot: keep the speed of the hit, but point it where the dolphin meant it to go
        const v = Body.getVelocity(b);
        const sp = constrain(Math.hypot(v.x, v.y), 8, 11);
        const dx = this.steer.to[0] - b.position.x, dy = this.steer.to[1] - b.position.y;
        const len = Math.hypot(dx, dy) || 1;
        Body.setVelocity(b, { x: (dx / len) * sp, y: (dy / len) * sp });
        this.steer = null;
      }

      if (this.holding) { // the octopus holds the ball in its hand
        Body.setVelocity(b, { x: this.handV ? this.handV.x : 0, y: this.handV ? this.handV.y : 0 });
        Body.setPosition(b, { x: this.hand.x, y: this.hand.y });
        return;
      }
      if (this.thrown) return;

      // water: buoyancy and drag (calmer once the match starts, so the ball can travel)
      const sub = ss(L.surf, L.surf + 20, b.position.y);
      if (sub <= 0) return;
      Body.applyForce(b, b.position, { x: 0, y: -b.mass * g * lerp(0.75, L.buoy, ss(L.surf + 20, 330, b.position.y)) * sub });
      const v = Body.getVelocity(b);
      const d = 1 - (1 - (this.hits > 0 ? 0.997 : L.drag)) * sub;
      Body.setVelocity(b, { x: v.x * d, y: v.y * d });
    },

    // the dolphins take turns: one wakes when the ball comes near, chases it, and bats it away.
    // When the volcano erupts, the right-hand school is flung out of the water.
    stepDolphins(M) {
      const b = M.ball;
      const bv = M.state === 'run' ? Body.getVelocity(b) : { x: 0, y: 0 };
      for (const d of this.dols) {
        const body = d.body;
        const bob = 5 * Math.sin(M.frame * 0.07 + d.order);
        if (d.state === 'launched') { // flung up by the eruption, and back down into the sea
          d.vy += 0.1389;
          const px = body.position.x + d.vx * 0.5, py = body.position.y + d.vy * 0.5;
          Body.setPosition(body, { x: px, y: py });
          Body.setVelocity(body, { x: 0, y: 0 });
          Body.setAngle(body, Math.atan2(d.vy, d.vx));
          if (!d.air && py < L.surf) { d.air = true; this.splash(px, L.surf, 18, 1.8); }
          if (d.air && py > L.surf && d.vy > 0) {
            d.air = false;
            this.splash(px, L.surf, 18, 1.8);
            M.note(45, 0.5, 'thunk');
            d.state = 'return';
          }
        } else if (d.state === 'idle') {
          Body.setVelocity(body, { x: 0, y: 0 });
          Body.setPosition(body, { x: d.x, y: d.y + bob });
          const near = Math.hypot(b.position.x - d.x, b.position.y - d.y) < d.trig;
          const mayPlay = d.final ? this.erupted : !this.erupted || d.side === 'L';
          if (this.seq === d.order && near && mayPlay && M.state === 'run' && this.cutFrame >= 0 && b.position.y > L.surf + 40) {
            d.state = 'hunt';
            d.huntFrame = M.frame;
            M.note(84, 0.35, 'pluck');
          }
        } else if (d.state === 'hunt') {
          let ax = b.position.x + bv.x * 3;
          const ay = b.position.y + bv.y * 3;
          if ((ax - body.position.x) * (b.position.x - body.position.x) < 0) ax = b.position.x; // never swim away from the ball
          const dx = ax - body.position.x, dy = ay - body.position.y;
          const len = Math.hypot(dx, dy) || 1;
          Body.setVelocity(body, { x: (dx / len) * d.speed, y: (dy / len) * d.speed });
          Body.setAngle(body, Math.atan2(dy, dx));
        } else if (d.state === 'after') {
          const v = Body.getVelocity(body);
          Body.setVelocity(body, { x: v.x * 0.985, y: v.y * 0.985 });
          if (M.frame - d.hitFrame > 14) d.state = 'return';
        } else if (d.state === 'return') {
          const dx = d.x - body.position.x, dy = d.y - body.position.y;
          Body.setVelocity(body, { x: dx * 0.04, y: dy * 0.04 });
          Body.setAngle(body, lerpAngle(body.angle, d.ang, 0.04));
          if (Math.hypot(dx, dy) < 6) d.state = 'used';
        } else {
          Body.setVelocity(body, { x: 0, y: 0 });
          Body.setPosition(body, { x: d.x, y: d.y + bob });
          Body.setAngle(body, lerpAngle(body.angle, d.ang, 0.05));
        }
      }
    },

    // the volcano erupts: a huge burst of bubbles, a shockwave, and the right-hand school is launched
    erupt(M) {
      const vo = L.volcano;
      const cx = vo.x, cy = 696 - vo.h;
      for (let i = 0; i < 120; i++) {
        const a = -Math.PI / 2 + (random() - 0.5) * 1.7;
        const sp = random(2, 11);
        this.parts.push({ x: cx + random(-22, 22), y: cy + random(-6, 6), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, kind: 'bubble', big: true, r: random(3, 13) });
      }
      for (let k = 0; k < 3; k++) this.rings.push({ x: cx, y: cy, born: M.frame + k * 4, big: true });
      M.note(31, 0.9, 'thunk');
      M.note(43, 0.7, 'whoosh');
      M.note(67, 0.5, 'bell');
      Body.setVelocity(this.boulder, { x: -3.5, y: -5 }); // the blast tosses the boulder aside
      let n = 0;
      for (const d of this.dols) {
        if (d.side !== 'R') continue;
        d.state = 'launched';
        d.body.collisionFilter = { category: 0x0010, mask: 0 };
        d.vx = [-1.4, 1.2][n % 2];
        d.vy = -(12 + n);
        d.air = false;
        n++;
      }
    },

    // collisions between background parts: boat -> boulder, boulder -> volcano
    background(M, e) {
      for (const p of e.pairs) {
        const a = p.bodyA.label, c = p.bodyB.label;
        const has = (x, y) => (a === x && c === y) || (a === y && c === x);
        if (has('boat', 'boulder') && this.boatHit < 0) {
          this.boatHit = M.frame;
          this.rubble = M.frame;
          M.note(36, 0.9, 'thunk');
          M.note(48, 0.6, 'thunk');
          this.splash(this.boulder.position.x - 30, L.surf, 22, 1.5);
        }
        if (has('boulder', 'volcano') && !this.erupted) {
          this.erupted = true;
          this.eruptFrame = M.frame;
          this.erupt(M);
        }
      }
    },

    hit(M, h) {
      const power = constrain(h.speed / 10, 0.15, 1);
      const k = h.label;
      if (k === 'swordTrig') {
        const f = this.fish;
        if (!f.on && this.cutFrame < 0) {
          Object.assign(f, { on: true, x: L.fish.x0, y: L.fish.y0, vx: L.fish.vx, vy: L.fish.vy, wet: true, age: 0, alpha: 0, gone: false });
          this.bubbleCloud(L.fish.x0, L.fish.y0, 26);
          M.note(79, 0.3, 'whoosh');
        }
      } else if (k === 'dolphin') {
        const d = this.dols[h.body.dol];
        if (d && d.state === 'hunt') {
          d.state = 'after';
          d.hitFrame = M.frame;
          d.body.collisionFilter = { category: 0x0010, mask: 0 }; // each dolphin only gets one hit
          this.seq++;
          this.hits++;
          this.steer = { to: d.to }; // the dolphin picks its shot: the ball is turned toward its target on the next step
          M.note(79 - this.hits * 2, 0.7, 'bell');
          M.note(86 - this.hits * 2, 0.5, 'bell');
          this.bubbleBurst(h.x, h.y, 16);
          this.rings.push({ x: h.x, y: h.y, born: M.frame });
        }
      } else if (k === 'octoHand') {
        if (this.caught < 0) {
          this.caught = M.frame;
          this.holding = true;
          this.pulse.octo = 1;
          M.note(55, 0.6, 'thunk');
          this.bubbleBurst(h.x, h.y, 12);
        }
      } else if (k === 'water') {
        M.note(60, 0.25 + 0.4 * power, 'thunk');
        this.splash(h.x, L.surf, 8, 0.9);
      }
    },

    // ---- the octopus's catch and throw, once per frame (magic: it always lands the ball in the catch zone) ----
    armUpdate(M) {
      const o = L.octo;
      if (this.caught < 0) {
        this.hand = { x: o.hx + 4 * Math.sin(M.frame * 0.1), y: o.hy + 6 * Math.sin(M.frame * 0.13) };
        this.handV = null;
        return;
      }
      if (this.thrown) return;
      const dt = M.frame - this.caught;
      const A = { x: o.hx, y: o.hy }; // where it caught the ball
      const W = { x: o.hx - 60, y: o.hy + 50 }; // wound back
      const R = { x: o.hx + 100, y: o.hy + 40 }; // the release point
      let p;
      if (dt < 6) p = A; // a moment to grip
      else if (dt < 18) p = { x: lerp(A.x, W.x, ss(6, 18, dt)), y: lerp(A.y, W.y, ss(6, 18, dt)) }; // wind up
      else if (dt < 23) p = { x: lerp(W.x, R.x, ss(18, 23, dt)), y: lerp(W.y, R.y, ss(18, 23, dt)) }; // whip
      else p = R;
      const prev = this.hand;
      this.handV = { x: (p.x - prev.x) / 2, y: (p.y - prev.y) / 2 };
      this.hand = p;
      if (dt >= 23) {
        this.holding = false;
        this.thrown = true;
        this.pulse.octo = 1;
        M.kick(L.throwV.x, L.throwV.y);
        M.note(67, 0.6, 'whoosh');
        M.note(79, 0.5, 'bell');
        this.bubbleBurst(p.x, p.y, 20);
      }
    },

    // ---------------------------------------------------------------- ambient life
    initAmbient() {
      this.rings = [];
      this.friends = L.friends.map(([side, x, y, a, sc], i) => ({ side, x, y, a, sc, vx: [-1, 1.3][i % 2], vy: -(10.5 + (i % 3)), air: false, back: false }));
      this.bubbles = [];
      for (let i = 0; i < 46; i++) this.bubbles.push({ x: random(0, SPEC.W), y: random(L.surf + 10, SPEC.H), r: random(2, 6), s: random(0.3, 1), ph: random(6.28) });
      this.school = [];
      for (let i = 0; i < 26; i++) this.school.push({ x: random(0, 1400), y: random(330, 560), sp: random(0.9, 1.5), ph: random(6.28), r: random(0.7, 1) });
      this.jellies = [[560, 480, 0], [140, 330, 2.1], [760, 560, 4]];
      this.kelp = [];
      for (const x of [20, 70, 640, 700, 1010, 1090, 1180, 1250]) this.kelp.push({ x, h: random(110, 220), ph: random(6.28), c: floor(random(3)) });
      this.bgFish = [];
      for (let i = 0; i < 6; i++) this.bgFish.push({ x: random(1400), y: random(280, 640), sp: random(0.4, 0.9), c: floor(random(3)) });
    },

    splash(x, y, n, power) {
      for (let i = 0; i < n; i++) {
        const a = random(-PI * 0.9, -PI * 0.1);
        const s = random(2, 7) * power;
        this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, kind: 'spray', r: random(2, 5) });
      }
    },

    // a soft cloud of bubbles, to hide something appearing or disappearing
    bubbleCloud(x, y, n) {
      for (let i = 0; i < n; i++) {
        const a = random(TWO_PI), d = random(0, 34);
        this.parts.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.8, vx: Math.cos(a) * random(0.2, 1.2), vy: Math.sin(a) * random(0.2, 1.2) - 0.4, life: random(0.8, 1.3), kind: 'bubble', r: random(4, 11) });
      }
      this.parts.push({ x, y, vx: 0, vy: -0.2, life: 1, kind: 'puff', r: 44 });
    },

    bubbleBurst(x, y, n) {
      for (let i = 0; i < n; i++) {
        const a = random(TWO_PI);
        const s = random(0.5, 3);
        this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.5, life: 1, kind: 'bubble', r: random(2, 6) });
      }
    },

    // ---------------------------------------------------------------- the picture that is painted once
    paintBackground(g) {
      const ctx = g.drawingContext;
      const W = SPEC.W, H = SPEC.H, S = L.surf;

      // sky
      let gr = ctx.createLinearGradient(0, 0, 0, S);
      gr.addColorStop(0, '#2c7fd0');
      gr.addColorStop(0.55, '#76bdf0');
      gr.addColorStop(0.88, '#cbeeff');
      gr.addColorStop(1, '#fff1d6');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, S + 4);
      gr = ctx.createRadialGradient(1040, 84, 4, 1040, 84, 270);
      gr.addColorStop(0, 'rgba(255,252,230,1)');
      gr.addColorStop(0.12, 'rgba(255,244,200,0.85)');
      gr.addColorStop(0.4, 'rgba(255,236,190,0.22)');
      gr.addColorStop(1, 'rgba(255,236,190,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(700, 0, 580, S);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 0.9 + 0.1;
        ctx.beginPath();
        ctx.moveTo(1040, 84);
        ctx.lineTo(1040 + Math.cos(a) * 600 - 14, 84 + Math.sin(a) * 600);
        ctx.lineTo(1040 + Math.cos(a) * 600 + 14, 84 + Math.sin(a) * 600);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; // thin high clouds
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.ellipse(random(0, W), random(10, 90), random(120, 260), random(3, 7), 0, 0, TAU);
        ctx.fill();
      }
      // far ridges, an island with palms, and a lighthouse
      ridge(ctx, S + 1, 52, '#8fb8d6', 3, 520, 940, 10);
      ridge(ctx, S + 1, 40, '#7aa7c9', 20, 700, 1180, 10);
      ridge(ctx, S + 1, 34, '#6e9cc0', 40, 80, 400, 8);
      ridge(ctx, S + 2, 22, '#5e8c68', 60, 130, 330, 6);
      palm(ctx, 190, S - 10, 44, 0.28);
      palm(ctx, 238, S - 8, 36, -0.22);
      palm(ctx, 280, S - 6, 30, 0.2);
      ctx.fillStyle = '#f5f1e6';
      ctx.fillRect(810, S - 62, 10, 52);
      ctx.fillStyle = '#d2453f';
      for (const y of [S - 54, S - 38, S - 22]) ctx.fillRect(810, y, 10, 8);
      ctx.fillStyle = '#3a3f4a';
      ctx.fillRect(807, S - 68, 16, 7);
      ctx.fillStyle = '#ffe58a';
      ctx.fillRect(811, S - 76, 8, 8);

      // sea
      gr = ctx.createLinearGradient(0, S, 0, H);
      gr.addColorStop(0, '#4ecbdc');
      gr.addColorStop(0.18, '#2fa6c9');
      gr.addColorStop(0.5, '#1b6fa6');
      gr.addColorStop(1, '#0a2a56');
      ctx.fillStyle = gr;
      ctx.fillRect(0, S, W, H - S);
      ctx.fillStyle = 'rgba(8,48,92,0.38)'; // far silhouettes for depth
      ctx.beginPath();
      ctx.moveTo(0, 640);
      for (let x = 0; x <= W; x += 20) ctx.lineTo(x, 575 - 80 * noise(x * 0.006 + 4) - 30 * noise(x * 0.02));
      ctx.lineTo(W, 700);
      ctx.lineTo(0, 700);
      ctx.fill();
      ctx.fillStyle = 'rgba(8,40,80,0.35)';
      ctx.beginPath();
      ctx.moveTo(0, 650);
      for (let x = 0; x <= W; x += 20) ctx.lineTo(x, 610 - 60 * noise(x * 0.008 + 40));
      ctx.lineTo(W, 700);
      ctx.lineTo(0, 700);
      ctx.fill();

      // seabed
      gr = ctx.createLinearGradient(0, 660, 0, H);
      gr.addColorStop(0, '#e4cf9c');
      gr.addColorStop(1, '#a8895a');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 10) ctx.lineTo(x, seabedY(x));
      ctx.lineTo(W, H);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,95,60,0.35)'; // sand ripples
      ctx.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        for (let x = 0; x <= W; x += 12) ctx.lineTo(x, seabedY(x) + 10 + k * 7 + 3 * Math.sin(x / 17 + k * 2));
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,248,220,0.45)';
      for (let i = 0; i < 90; i++) ctx.fillRect(random(0, W), random(700, H), 2, 1.5);

      // rocks and reef life on the seabed
      rockShape(ctx, 630, seabedY(630) + 6, 90, 46, 11, '#8a94a3', '#4a5568', true);
      rockShape(ctx, 1190, seabedY(1190) + 8, 110, 58, 14, '#8a94a3', '#46505f', true);
      rockShape(ctx, 760, seabedY(760) + 5, 70, 32, 17, '#98a1ae', '#505b6c', false);
      for (const [x, c1, c2] of [[600, '#ff7b8a', '#ffd0d6'], [665, '#ff9a5a', '#ffd9b8'], [1045, '#e86aa6', '#ffc2de']]) {
        branchCoral(ctx, x, seabedY(x) + 4, -Math.PI / 2, 26, 5, [c1, c2]);
      }
      fanCoral(ctx, 585, seabedY(585) + 4, 40, '#ee5a7c');
      brainCoral(ctx, 725, seabedY(725) + 6, 34, '#f0a15a', '#b05a32');
      brainCoral(ctx, 1060, seabedY(1060) + 6, 30, '#c97ad1', '#7a3a8c');
      anemone(ctx, 1000, seabedY(1000) + 4, '#ffb347');
      starfish(ctx, 690, seabedY(690) + 12, 14, '#ff8a3d');
      starfish(ctx, 1100, seabedY(1100) + 14, 11, '#e84a5f');
      starfish(ctx, 580, seabedY(580) + 14, 10, '#ffcf48');
      shellShape(ctx, 1010, seabedY(1010) + 14, 8);
      shellShape(ctx, 575, seabedY(575) + 12, 9);
      for (let i = 0; i < 16; i++) { // pebbles
        ctx.fillStyle = `hsl(${30 + 20 * random()},15%,${45 + 25 * random()}%)`;
        ctx.beginPath();
        ctx.ellipse(random(560, 1260), 706 + random(0, 14), random(4, 9), random(3, 5), 0, 0, TAU);
        ctx.fill();
      }

      // the sunken sign with the name
      const s = L.sign;
      g.push();
      g.noStroke();
      for (const px of [s.x + 54, s.x + s.w - 54]) { // posts, with grain and a barnacle crust
        g.fill(86, 58, 34);
        g.rect(px - 9, s.y + s.h - 6, 18, 710 - (s.y + s.h));
        g.fill(60, 40, 24, 120);
        for (let k = 0; k < 8; k++) g.rect(px - 7 + k * 2, s.y + s.h, 1.4, 700 - (s.y + s.h));
        g.fill(235, 230, 215, 200);
        for (let k = 0; k < 10; k++) g.circle(px + random(-8, 8), s.y + s.h + random(10, 36), random(3, 6));
      }
      g.translate(s.x + s.w / 2, s.y + s.h / 2);
      g.rotate(radians(-2.2));
      gr = ctx.createLinearGradient(0, -s.h / 2, 0, s.h / 2);
      gr.addColorStop(0, '#b27b49');
      gr.addColorStop(0.5, '#966032');
      gr.addColorStop(1, '#7c4d26');
      ctx.fillStyle = gr;
      ctx.strokeStyle = '#4a2c14';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(-s.w / 2, -s.h / 2, s.w, s.h, 10);
      ctx.fill();
      ctx.stroke();
      g.stroke(88, 56, 30, 150); // wood grain
      g.strokeWeight(1.5);
      g.noFill();
      for (let k = 0; k < 16; k++) {
        const y = -s.h / 2 + 6 + (k * (s.h - 12)) / 15;
        g.beginShape();
        for (let x = -s.w / 2 + 8; x < s.w / 2 - 8; x += 20) g.vertex(x, y + 2.2 * Math.sin(x * 0.05 + k));
        g.endShape();
      }
      g.stroke(60, 36, 18, 200); // plank seams
      g.strokeWeight(2.5);
      g.line(-s.w / 2 + 3, -s.h / 6, s.w / 2 - 3, -s.h / 6 + 1);
      g.line(-s.w / 2 + 3, s.h / 6, s.w / 2 - 3, s.h / 6 + 1);
      g.noStroke();
      for (const [nx, ny] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { // nails
        g.fill(50, 40, 34);
        g.circle(nx * (s.w / 2 - 16), ny * (s.h / 2 - 14), 8);
        g.fill(150, 130, 110);
        g.circle(nx * (s.w / 2 - 17), ny * (s.h / 2 - 15), 3);
      }
      g.textFont('Georgia');
      g.textStyle(BOLD);
      g.textAlign(CENTER, CENTER);
      let size = 40;
      g.textSize(size);
      while (g.textWidth(NAME) > s.w - 80 && size > 16) g.textSize(--size);
      g.fill(35, 20, 8, 210); // carved in
      g.text(NAME, 2, 5);
      g.fill(255, 227, 150);
      g.text(NAME, 0, 1);
      g.fill(255, 255, 255, 60);
      g.text(NAME, -1, -1);
      g.fill(235, 230, 215, 220); // barnacles on the frame
      for (let k = 0; k < 14; k++) g.circle(-s.w / 2 + 14 + k * 30 + random(-4, 4), s.h / 2 - 3 + random(-2, 2), random(3, 7));
      g.pop();
      ctx.strokeStyle = '#2b8f55'; // weed draped over the left corner
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (const dx of [0, 10, 21]) {
        ctx.beginPath();
        ctx.moveTo(s.x + 24 + dx, s.y - 8);
        ctx.quadraticCurveTo(s.x + 14 + dx, s.y + 18, s.x + 26 + dx, s.y + 40);
        ctx.stroke();
      }

      // the rock shelf the boat crashes onto
      const r = L.reef;
      rockShape(ctx, r.x + r.w / 2, r.top + 90, r.w + 30, 110, 31, '#9aa3b0', '#4a5466', true);
      rockShape(ctx, r.x + r.w + 40, r.top + 18, 70, 70, 36, '#a2abb8', '#515b6d', true);
      rockShape(ctx, r.x - 18, r.top + 14, 46, 46, 42, '#8f99a8', '#4b5568', false);
      rockShape(ctx, r.x + r.w + 94, r.top + 16, 58, 52, 47, '#a2abb8', '#515b6d', false);
      gr = ctx.createLinearGradient(0, S, 0, S + 120); // tint what is below the waterline
      gr.addColorStop(0, 'rgba(60,190,215,0.5)');
      gr.addColorStop(1, 'rgba(25,120,170,0.35)');
      ctx.fillStyle = gr;
      ctx.fillRect(r.x - 50, S, 300, 120);
      // the bubble volcano on the seabed
      const vo = L.volcano;
      const baseY = 696, topY = baseY - vo.h;
      const halfTop = (vo.w * (1 - 0.45)) / 2;
      gr = ctx.createLinearGradient(vo.x - vo.w / 2, 0, vo.x + vo.w / 2, 0);
      gr.addColorStop(0, '#6a5a5a');
      gr.addColorStop(0.45, '#4b3f48');
      gr.addColorStop(1, '#2d2630');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(vo.x - vo.w / 2 - 10, baseY + 8);
      ctx.quadraticCurveTo(vo.x - vo.w / 2 + 28, baseY - 18, vo.x - halfTop, topY);
      ctx.lineTo(vo.x + halfTop, topY);
      ctx.quadraticCurveTo(vo.x + vo.w / 2 - 28, baseY - 18, vo.x + vo.w / 2 + 10, baseY + 8);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(15,10,18,0.35)';
      ctx.lineWidth = 2;
      for (let k = 0; k < 9; k++) { // lava-rock ridges down the slopes
        const t = (k + 0.5) / 9;
        ctx.beginPath();
        ctx.moveTo(vo.x - halfTop + t * halfTop * 2, topY + 2);
        ctx.lineTo(vo.x + (t - 0.5) * (vo.w + 40) + 10 * Math.sin(k), baseY + 8);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(vo.x - vo.w / 2, topY, vo.w * 0.4, vo.h + 10);
      ctx.restore();
      gr = ctx.createRadialGradient(vo.x, topY, 2, vo.x, topY, 46); // a warm glow in the crater
      gr.addColorStop(0, 'rgba(255,214,140,0.95)');
      gr.addColorStop(1, 'rgba(255,120,60,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.ellipse(vo.x, topY - 4, 52, 22, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#1b1114';
      ctx.beginPath();
      ctx.ellipse(vo.x, topY, halfTop - 4, 9, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,190,110,0.8)';
      ctx.beginPath();
      ctx.ellipse(vo.x, topY + 1, halfTop - 14, 4.5, 0, 0, TAU);
      ctx.fill();
    },

    // ---------------------------------------------------------------- per-frame drawing
    draw(M) {
      const t = M.frame;
      const ctx = drawingContext;
      this.armUpdate(M);

      image(this.bg, 0, 0);

      [[0, 40, 0], [430, 22, 1], [780, 120, 2], [1120, 150, 1]].forEach(([x0, y0, k], i) => { // clouds drift slowly
        image(this.cloudImgs[k], ((x0 + t * (0.25 + i * 0.07)) % 1560) - 280, y0);
      });
      this.drawGulls(M);

      noStroke(); // light shafts and caustics
      for (let i = 0; i < 6; i++) {
        const x0 = 80 + i * 230 + 34 * Math.sin(t * 0.012 + i);
        const a = 0.06 + 0.03 * Math.sin(t * 0.03 + i * 2);
        const gr = ctx.createLinearGradient(0, L.surf, 0, 620);
        gr.addColorStop(0, `rgba(255,255,255,${a})`);
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.moveTo(x0, L.surf);
        ctx.lineTo(x0 + 80, L.surf);
        ctx.lineTo(x0 - 100, 640);
        ctx.lineTo(x0 - 230, 640);
        ctx.fill();
      }
      for (let i = 0; i < 28; i++) {
        const cx = ((noise(i * 3.1) * 1500 + t * 0.4) % 1400) - 60;
        fill(255, 255, 255, 9 + 6 * Math.sin(t * 0.06 + i));
        ellipse(cx, 270 + noise(i * 1.7 + 8) * 420, 70 + 30 * Math.sin(t * 0.04 + i), 14);
      }

      this.drawBackLife(M);
      this.drawJet(M);
      this.drawVolcano(M);

      this.drawBoulder(); // the chain: rocks, boat, board
      this.drawBoat(M);

      this.drawFriends(M);
      this.drawFish(M);
      this.drawOctopus(M);

      this.drawSurface(M); // the waterline over everything behind the ball
      this.drawBoardAndRope(M);
      this.drawWake(M);
      this.drawParts(M);
    },

    drawGulls(M) {
      const t = M.frame;
      stroke(250);
      strokeWeight(2.6);
      noFill();
      for (const gl of [[0, 150, 0.4], [200, 105, 0.3], [620, 70, 0.25]]) {
        const gx = ((gl[0] + t * gl[2] * 3) % 1400) - 60;
        const gy = gl[1] + 6 * Math.sin(t * 0.03 + gl[0]);
        const fl = Math.sin(t * 0.25 + gl[0]) * 6;
        bezier(gx - 14, gy - fl, gx - 7, gy - fl - 5, gx - 2, gy - 3, gx, gy + 2);
        bezier(gx, gy + 2, gx + 2, gy - 3, gx + 7, gy - fl - 5, gx + 14, gy - fl);
      }
    },

    drawBackLife(M) {
      const t = M.frame;
      const ctx = drawingContext;
      for (const k of this.kelp) { // kelp swaying with the current
        const col = [[34, 128, 78], [52, 150, 70], [22, 104, 92]][k.c];
        const base = seabedY(k.x) + 4;
        for (let blade = 0; blade < 3; blade++) {
          noFill();
          stroke(col[0] + blade * 10, col[1] + blade * 8, col[2] + blade * 6);
          strokeWeight(8 - blade * 1.5);
          strokeCap(ROUND);
          beginShape();
          for (let i = 0; i <= 10; i++) {
            const q = i / 10;
            vertex(k.x + blade * 9 + Math.sin(t * 0.05 + q * 3.2 + k.ph + blade) * 15 * q, base - k.h * (1 - blade * 0.15) * q);
          }
          endShape();
        }
      }
      noStroke(); // a school of small fish
      for (const f of this.school) {
        const x = ((f.x + t * f.sp) % 1500) - 110;
        const y = f.y + 16 * Math.sin(t * 0.05 + f.ph) + 40 * Math.sin((x + f.ph * 100) * 0.004);
        push();
        translate(x, y);
        fill(255, 205, 110, 170);
        ellipse(0, 0, 18 * f.r, 7 * f.r);
        fill(255, 150, 70, 170);
        triangle(-8 * f.r, 0, -15 * f.r, -4 * f.r, -15 * f.r, 4 * f.r);
        pop();
      }
      for (const f of this.bgFish) {
        const x = ((f.x + t * f.sp) % 1500) - 100;
        const y = f.y + 10 * Math.sin(t * 0.04 + f.x);
        const c = [[255, 120, 90], [255, 220, 80], [120, 220, 200]][f.c];
        push();
        translate(x, y);
        fill(c[0], c[1], c[2], 190);
        ellipse(0, 0, 40, 18);
        triangle(-16, 0, -30, -10, -30, 10);
        fill(255, 255, 255, 140);
        rect(2, -8, 4, 16);
        fill(20);
        circle(12, -2, 3.5);
        pop();
      }
      for (const [jx, jy, ph] of this.jellies) { // jellyfish
        const y = jy + 24 * Math.sin(t * 0.03 + ph);
        const pul = 1 + 0.12 * Math.sin(t * 0.12 + ph);
        const gr = ctx.createRadialGradient(jx, y - 6, 2, jx, y, 30);
        gr.addColorStop(0, 'rgba(255,230,255,0.85)');
        gr.addColorStop(1, 'rgba(210,120,235,0.45)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.ellipse(jx, y, 28 * pul, 22 / pul, 0, Math.PI, 0);
        ctx.quadraticCurveTo(jx + 18, y + 8, jx, y + 4);
        ctx.quadraticCurveTo(jx - 18, y + 8, jx - 28 * pul, y);
        ctx.fill();
        stroke(235, 170, 255, 150);
        strokeWeight(2);
        noFill();
        for (let i = -2; i <= 2; i++) {
          beginShape();
          for (let q = 0; q <= 8; q++) vertex(jx + i * 9 + Math.sin(t * 0.08 + q * 0.7 + i) * 5, y + 4 + q * 7);
          endShape();
        }
      }
      const tx = ((t * 0.5 + 300) % 1700) - 200, ty = 560 + 20 * Math.sin(t * 0.02); // a turtle glides by
      push();
      translate(tx, ty);
      noStroke();
      fill(110, 160, 90);
      ellipse(30, -4, 20, 12);
      ellipse(-6, 10, 26, 10 + 4 * Math.sin(t * 0.15));
      ellipse(10, -16, 28, 10 - 4 * Math.sin(t * 0.15));
      fill(86, 128, 64);
      ellipse(0, 0, 70, 44);
      fill(150, 110, 60);
      ellipse(0, -2, 58, 36);
      stroke(100, 70, 36);
      strokeWeight(1.6);
      noFill();
      for (const [px, py] of [[0, -2], [-16, -2], [16, -2], [-8, -12], [8, -12], [-8, 8], [8, 8]]) circle(px, py, 15);
      pop();
    },

    drawSurface(M) {
      const t = M.frame;
      noStroke();
      fill(70, 195, 216, 150);
      beginShape();
      vertex(0, L.surf + 14);
      for (let x = 0; x <= SPEC.W; x += 16) vertex(x, L.surf + 2 * Math.sin(x * 0.03 + t * 0.12) + 1.5 * Math.sin(x * 0.07 - t * 0.09));
      vertex(SPEC.W, L.surf + 14);
      endShape(CLOSE);
      noFill();
      for (let k = 0; k < 3; k++) {
        stroke(255, 255, 255, 190 - k * 55);
        strokeWeight(2.4 - k * 0.6);
        beginShape();
        for (let x = 0; x <= SPEC.W; x += 16) vertex(x, L.surf + k * 5 + 2 * Math.sin(x * 0.03 + t * 0.12 + k) + 1.5 * Math.sin(x * 0.07 - t * 0.09 + k));
        endShape();
      }
    },

    // the currents that steer the boulder: always flowing, so the audience can see where it will be carried
    drawJet(M) {
      const t = M.frame;
      for (const j of L.jets) {
        const w = j.x2 - j.x1, h = j.y2 - j.y1;
        noStroke();
        fill(255, 255, 255, 14);
        rect(j.x1, j.y1, w, h, 40);
        stroke(255, 255, 255, 120);
        strokeWeight(2.5);
        strokeCap(ROUND);
        const n = Math.floor((w * h) / 2300);
        const dir = Math.sign(j.ax) || 1;
        for (let i = 0; i < n; i++) {
          const k = noise(i * 7.1 + j.x1), k2 = noise(i * 3.3 + 50 + j.y1);
          const speed = 2.4 + 2.4 * k;
          const len = 28 + 34 * k2;
          const x = j.x1 + ((((k * w + dir * t * speed) % w) + w) % w);
          const y = j.y1 + 10 + k2 * (h - 20);
          line(x, y, x - dir * len, y);
        }
        stroke(255, 255, 255, 150);
        strokeWeight(3);
        noFill();
        const ax = dir < 0 ? j.x1 + 30 : j.x2 - 30, ay = (j.y1 + j.y2) / 2;
        line(ax, ay, ax - dir * 16, ay - 14);
        line(ax, ay, ax - dir * 16, ay + 14);
      }
    },

    // the volcano trickles bubbles all the time, and goes wild when it erupts
    drawVolcano(M) {
      const vo = L.volcano;
      const topY = 696 - vo.h;
      const since = M.frame - this.eruptFrame;
      if (M.frame % 5 === 0 || (this.erupted && since < 40 && M.frame % 2 === 0)) {
        this.parts.push({ x: vo.x + random(-20, 20), y: topY, vx: random(-0.3, 0.3), vy: -random(0.8, 1.8), life: 1.3, kind: 'bubble', r: random(2, 6) });
      }
      if (this.erupted && since < 14) {
        noStroke();
        fill(255, 240, 200, 120 * (1 - since / 14));
        ellipse(vo.x, topY, 150 * (1 + since / 6), 60 * (1 + since / 8));
      }
    },

    drawFriends(M) {
      const t = M.frame;
      const since = M.frame - this.eruptFrame;
      for (const f of this.friends) {
        let x = f.x, y = f.y + 6 * Math.sin(t * 0.06 + f.x), a = f.a;
        if (f.side === 'R' && this.erupted && !f.back) { // the eruption flings the spectators out of the sea too
          const u = since * 2; // time in 1/60 s
          x = f.x + f.vx * u;
          y = f.y + f.vy * u + 0.5 * 0.2778 * u * u;
          const vy = f.vy + 0.2778 * u;
          a = Math.atan2(vy, f.vx);
          if (!f.air && y < L.surf) { f.air = true; this.splash(x, L.surf, 12, 1.5); }
          if (f.air && y > L.surf && vy > 0) { f.air = false; f.back = true; f.x = x; f.y = Math.max(f.y, y); this.splash(x, L.surf, 12, 1.5); }
        }
        dolphinArt(x, y, a + 0.04 * Math.sin(t * 0.05 + f.y), f.sc, t + f.x);
      }
      for (const d of this.dols) dolphinArt(d.body.position.x, d.body.position.y, d.body.angle, 1, t + d.order * 5 + (d.state === 'hunt' || d.state === 'launched' ? t : 0));
    },

    drawBoulder() {
      const b = this.boulder;
      push();
      translate(b.position.x, b.position.y);
      rotate(b.angle);
      rockShape(drawingContext, 0, L.boulder.r, L.boulder.r * 2.2, L.boulder.r * 2.2, 77, '#a3adba', '#555f70', true);
      pop();
      if (this.rubble !== null && M.frame - this.rubble < 24) { // dust and pebbles at the crash
        const q = (M.frame - this.rubble) / 24;
        noStroke();
        for (let i = 0; i < 8; i++) {
          fill(180, 186, 196, 190 * (1 - q));
          circle(1040 + (i - 4) * 9 * (0.5 + q), 214 - q * 36 - 10 * (i % 3), 8 * (1 - q) + 3);
        }
      }
    },

    drawBoat(M) {
      const b = this.boat;
      const ctx = drawingContext;
      const crashed = this.boatHit >= 0;
      const dt = M.frame - this.boatHit;
      const shake = crashed ? Math.max(0, 1 - dt / 20) : 0;
      const w = L.boat.w, h = L.boat.h;
      push();
      translate(b.position.x + shake * 3 * Math.sin(M.frame * 2), b.position.y);
      rotate(crashed ? -0.13 * ss(0, 6, dt) + 0.05 * Math.sin(M.frame * 0.15) : 0.02 * Math.sin(M.frame * 0.3));
      noStroke();
      fill(60, 66, 76); // outboard motor
      rect(-w / 2 - 12, -h / 2 - 2, 14, 22, 3);
      fill(210, 60, 50);
      rect(-w / 2 - 14, -h / 2 - 6, 18, 8, 3);
      fill(50, 56, 66);
      rect(-w / 2 - 9, h / 2 - 2, 5, 14);
      let gr = ctx.createLinearGradient(0, -h / 2, 0, h / 2); // hull
      gr.addColorStop(0, '#ff6a58');
      gr.addColorStop(1, '#c4372e');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2);
      ctx.lineTo(w / 2 + 14, -h / 2);
      ctx.quadraticCurveTo(w / 2 + 6, h / 2 - 2, w / 2 - 10, h / 2);
      ctx.lineTo(-w / 2 + 10, h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f7f7f4';
      ctx.fillRect(-w / 2 + 2, -h / 2 + 5, w + 8, 5);
      ctx.fillStyle = '#233a5a';
      ctx.fillRect(-w / 2 + 8, h / 2 - 8, w - 16, 3);
      fill(250, 250, 245); // portholes
      for (const px of [-22, 0, 22]) circle(px, 2, 8);
      fill(110, 176, 220);
      for (const px of [-22, 0, 22]) circle(px, 2, 5.5);
      gr = ctx.createLinearGradient(0, -h / 2 - 26, 0, -h / 2); // cabin
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(1, '#d8dde6');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 14, -h / 2 - 26, 44, 26, [6, 8, 0, 0]);
      ctx.fill();
      fill(110, 190, 235);
      rect(-w / 2 + 20, -h / 2 - 20, 14, 11, 3);
      rect(-w / 2 + 38, -h / 2 - 20, 14, 11, 3);
      fill(255, 255, 255, 120);
      triangle(-w / 2 + 21, -h / 2 - 19, -w / 2 + 28, -h / 2 - 19, -w / 2 + 21, -h / 2 - 11);
      stroke(235); // bow rail
      strokeWeight(2);
      line(w / 2 - 20, -h / 2, w / 2 - 20, -h / 2 - 12);
      line(w / 2 - 20, -h / 2 - 12, w / 2 - 2, -h / 2 - 12);
      line(w / 2 - 2, -h / 2 - 12, w / 2 + 8, -h / 2);
      stroke(70); // flag
      strokeWeight(2);
      line(-w / 2 + 36, -h / 2 - 26, -w / 2 + 36, -h / 2 - 48);
      noStroke();
      fill(255, 214, 50);
      beginShape();
      vertex(-w / 2 + 36, -h / 2 - 48);
      vertex(-w / 2 + 36, -h / 2 - 35);
      for (let i = 0; i <= 6; i++) vertex(-w / 2 + 56 + 3 * Math.sin(M.frame * 0.4 + i), -h / 2 - 42 + (i - 3) * 1.4);
      endShape(CLOSE);
      pop();
      if (!crashed && M.frame % 2 === 0) this.parts.push({ x: b.position.x - w / 2 - 6, y: L.surf, vx: random(-2.5, -1), vy: random(-2.4, -0.6), life: 1, kind: 'spray', r: random(2, 4) });
    },

    drawBoardAndRope(M) {
      const b = this.board;
      const boat = this.boat;
      const ctx = drawingContext;
      const cut = this.cutFrame >= 0;
      if (M.state === 'run' || b.free) {
        push(); // the boogie board
        translate(b.x, b.y);
        rotate(b.a);
        const gr = ctx.createLinearGradient(-36, 0, 36, 0);
        gr.addColorStop(0, '#ffcf3d');
        gr.addColorStop(0.5, '#ff7e2e');
        gr.addColorStop(1, '#ff4f6a');
        ctx.fillStyle = gr;
        ctx.strokeStyle = '#7a2a1a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-38, -5, 76, 10, 5);
        ctx.fill();
        ctx.stroke();
        noStroke();
        fill(255, 255, 255, 190);
        rect(-24, -2, 14, 4, 2);
        rect(-4, -2, 14, 4, 2);
        rect(16, -2, 14, 4, 2);
        stroke(80, 30, 20);
        strokeWeight(2);
        noFill();
        arc(38, -2, 12, 12, -1.6, 1.6); // the tow loop
        pop();
        const sx = boat.position.x - L.boat.w / 2 - 12, sy = boat.position.y - 8;
        stroke(236, 214, 150);
        strokeWeight(3);
        noFill();
        if (!cut) { // the tow rope, taut or sagging
          const bx = b.x + 44, by = b.y - 2;
          const slack = Math.max(0, 125 - Math.hypot(sx - bx, sy - by));
          beginShape();
          for (let i = 0; i <= 14; i++) {
            const k = i / 14;
            vertex(lerp(bx, sx, k), lerp(by, sy, k) + Math.sin(k * PI) * (slack * 0.5 + 3));
          }
          endShape();
        } else { // the two cut ends: one whips behind the boat, the other trails the board
          const q = M.frame - this.cutFrame;
          beginShape();
          for (let i = 0; i <= 8; i++) {
            const k = i / 8;
            vertex(sx - k * 50, sy + k * k * Math.min(40, q * 3) + Math.sin(M.frame * 0.4 + k * 5) * 3 * (1 - k));
          }
          endShape();
          beginShape();
          for (let i = 0; i <= 6; i++) {
            const k = i / 6;
            vertex(b.x + 44 + k * 26, b.y - 2 + k * k * Math.min(26, q * 2));
          }
          endShape();
        }
      }
    },

    drawFish(M) {
      const f = this.fish;
      if (!f.on) return;
      swordfishArt(f.x, f.y, Math.atan2(f.vy, f.vx), M.frame, f.alpha);
      if (f.y < L.surf && !f.gone && M.frame % 2 === 0) this.parts.push({ x: f.x + random(-20, 20), y: f.y + random(-6, 10), vx: random(-1, 1), vy: random(0, 1.5), life: 0.8, kind: 'spray', r: random(1.5, 3) });
    },

    drawOctopus(M) {
      const o = L.octo;
      const t = M.frame;
      const ctx = drawingContext;
      const pulse = this.pulse.octo = this.pulse.octo * 0.9;
      const bob = 4 * Math.sin(t * 0.08);
      push();
      for (let i = 0; i < 6; i++) { // resting arms, curling over the seabed
        const sx = o.cx - 54 + i * 21;
        const pts = [];
        for (let q = 0; q <= 12; q++) {
          const k = q / 12;
          pts.push([sx + (i - 2.5) * 22 * k + Math.sin(t * 0.07 + i + k * 4) * 8 * k, o.cy + 36 + k * 58 + Math.sin(k * 5 + i) * 10 * k + bob * (1 - k)]);
        }
        this.tentacle(pts, 17, 5);
      }
      this.drawArm(M);
      const mx = o.cx, my = o.cy - 8 + bob * 0.4; // mantle
      const gr = ctx.createRadialGradient(mx - 20, my - 40, 6, mx, my, 74);
      gr.addColorStop(0, '#f08aa8');
      gr.addColorStop(0.5, '#d2527b');
      gr.addColorStop(1, '#8e2f58');
      ctx.fillStyle = gr;
      ctx.strokeStyle = '#6a2142';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(mx, my, 66 + 5 * pulse, 60 + 5 * pulse, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      noStroke();
      for (let i = 0; i < 26; i++) { // mottled skin
        const a = noise(i * 2.1) * TAU, r = 10 + noise(i * 5.7) * 44;
        fill(130, 36, 80, 70);
        circle(mx + Math.cos(a) * r * 0.9, my - 6 + Math.sin(a) * r * 0.85, 5 + 6 * noise(i * 1.3));
      }
      fill(255, 190, 210, 120);
      ellipse(mx - 22, my - 38, 40, 18);
      const ex = constrain((M.x - mx) / 160, -1, 1) * 4; // eyes follow the ball
      const ey = constrain((M.y - my) / 160, -1, 1) * 3;
      for (const dx of [-24, 18]) {
        const exx = mx + dx, eyy = my - 8;
        fill(235, 160, 90);
        ellipse(exx, eyy, 32, 34);
        fill(255, 245, 210);
        ellipse(exx, eyy, 25, 27);
        fill(18, 14, 20);
        ellipse(exx + ex, eyy + ey, 15, 7);
        fill(255);
        circle(exx + ex - 3, eyy + ey - 3, 3.5);
        fill(150, 50, 90);
        arc(exx, eyy - 1, 30, 30, PI + 0.7, TWO_PI - 0.7, CHORD);
      }
      pop();
    },

    tentacle(pts, w0, w1) {
      const ctx = drawingContext;
      ctx.lineCap = 'round';
      for (let i = 0; i < pts.length - 1; i++) {
        const k = i / (pts.length - 1);
        ctx.strokeStyle = i % 2 ? '#c3466f' : '#cd4f78';
        ctx.lineWidth = w0 + (w1 - w0) * k;
        ctx.beginPath();
        ctx.moveTo(pts[i][0], pts[i][1]);
        ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
        ctx.stroke();
      }
      noStroke();
      for (let i = 1; i < pts.length - 1; i++) { // suckers along the underside
        const k = i / (pts.length - 1);
        const dx = pts[i + 1][0] - pts[i - 1][0], dy = pts[i + 1][1] - pts[i - 1][1];
        const len = Math.hypot(dx, dy) || 1;
        const r = (w0 + (w1 - w0) * k) * 0.28;
        const sx = pts[i][0] - (dy / len) * r * 1.5, sy = pts[i][1] + (dx / len) * r * 1.5;
        fill(255, 200, 218, 200);
        circle(sx, sy, r * 1.3);
        fill(190, 80, 120, 200);
        circle(sx, sy, r * 0.6);
      }
    },

    drawArm(M) {
      const o = L.octo;
      const base = { x: o.cx - 56, y: o.cy + 10 };
      const h = this.hand;
      const mid = { x: (base.x + h.x) / 2 - 10, y: (base.y + h.y) / 2 + 36 };
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const k = i / 16;
        pts.push([
          (1 - k) * (1 - k) * base.x + 2 * (1 - k) * k * mid.x + k * k * h.x,
          (1 - k) * (1 - k) * base.y + 2 * (1 - k) * k * mid.y + k * k * h.y,
        ]);
      }
      this.tentacle(pts, 25, 9);
      noFill();
      stroke(205, 79, 120);
      strokeWeight(8);
      strokeCap(ROUND);
      if (!this.thrown) arc(h.x, h.y + 3, 58, 50, 0.3, PI - 0.3); // the curled tip, cupped under the ball
      else arc(h.x, h.y + 3, 36, 36, 0.3, PI + 0.6);
    },

    drawWake(M) {
      if (M.state !== 'run') return;
      if (M.y < L.surf + 6 && this.cutFrame < 0 && M.x > 100 && M.frame % 2 === 0) { // spray off the skimming board
        this.parts.push({ x: M.x - 40, y: L.surf, vx: random(-3.5, -1.2), vy: random(-3, -1), life: 1, kind: 'spray', r: random(2, 5) });
      }
      if (M.y > L.surf + 20 && !this.holding && M.frame % 3 === 0) this.parts.push({ x: M.x + random(-8, 8), y: M.y + random(-8, 8), vx: 0, vy: -0.8, life: 1, kind: 'bubble', r: random(2, 5) });
    },

    drawParts(M) {
      noFill();
      for (const b of this.bubbles) {
        b.y -= b.s;
        if (b.y < L.surf + 6) b.y = SPEC.H + 5;
        const bx = b.x + Math.sin(b.ph + M.frame * 0.05) * 6;
        stroke(255, 255, 255, 120);
        strokeWeight(1.5);
        circle(bx, b.y, b.r * 2);
        stroke(255, 255, 255, 200);
        strokeWeight(1.2);
        point(bx - b.r * 0.4, b.y - b.r * 0.4);
      }
      for (const p of this.parts) {
        if (p.kind === 'spray') {
          p.vy += 0.28;
          p.x += p.vx;
          p.y += p.vy;
          p.life -= 0.045;
          noStroke();
          fill(255, 255, 255, 230 * p.life);
          circle(p.x, p.y, p.r * 2);
          if (p.y > L.surf + 4 && p.vy > 0) p.life -= 0.2;
        } else if (p.kind === 'puff') { // a soft white cloud that swells and fades
          p.life -= 0.04;
          noStroke();
          fill(255, 255, 255, 120 * Math.max(0, p.life));
          circle(p.x, p.y, p.r * (2.4 - p.life));
        } else {
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= p.big ? 0.97 : 0.95;
          p.vy = p.big ? p.vy * 0.96 - 0.05 : p.vy - 0.04;
          p.life -= p.big ? 0.016 : 0.025;
          noFill();
          stroke(255, 255, 255, 200 * Math.min(1, p.life));
          strokeWeight(p.big ? 2.4 : 1.8);
          circle(p.x, p.y, p.r * 2);
          if (p.big) {
            noStroke();
            fill(255, 255, 255, 40 * Math.min(1, p.life));
            circle(p.x, p.y, p.r * 2);
          }
        }
      }
      this.parts = this.parts.filter((p) => p.life > 0 && p.y > -20);
      for (const r of this.rings) { // rings that pulse out where a dolphin hits the ball
        const q = (M.frame - r.born) / (r.big ? 26 : 16);
        if (q > 1 || q < 0) continue;
        noFill();
        stroke(255, 255, 255, 220 * (1 - q));
        strokeWeight(r.big ? 5 : 3);
        circle(r.x, r.y, 20 + (r.big ? 420 : 110) * (1 - Math.pow(1 - q, 2)));
      }
      this.rings = this.rings.filter((r) => M.frame - r.born <= 26);
    },
  });
}
