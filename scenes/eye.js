/* EYE — Hayden Porter — "The Dry Eye"
 * A giant, bloodshot eye peers through a hole in a homemade machine, which gives it the eye drops it needs.
 * Eye renderer adapted from the "EYE SEE YOU V3" p5 live project (Hayden_Porter_APC.json).
 *
 * The chain: the ball lands on a ruler-and-stir-stick lever -> its arm knocks over a row of wooden
 * blocks -> the last, tallest block is propping up an eye-drop bottle on a string; it topples ->
 * the bottle swings down like a pendulum and slams into a wooden peg, which squeezes it ->
 * one drop falls into the eye, which blinks and clears.
 */
{
  // ---------- layout: the numbers you are most likely to tune ----------
  const L = {
    eye: { x: 640, y: 492, scale: 270 }, // centre of the eye, and its half-width in pixels
    gaze: {
      maxX: 0.3,      // how far the iris can swing left/right (in eye half-widths)
      maxY: 0.15,     // ...and up/down. The lids limit this, so keep it smaller
      softX: 1.0,     // larger = needs the ball further away before the gaze reaches its limit
      softY: 0.6,
      follow: 0.07,   // seconds the eye takes to catch up to the ball (smaller = snappier)
    },
    // 1. bell crank: an L-shaped lever. The ball lands on the long left arm; the short
    //    arm hanging below the pivot swings right into the first domino.
    crank: { x: 280, y: 175, left: 160, down: 60, lip: 206, counter: { dx: 32, size: 24, density: 0.008 } },
    crankRest: { x: 268, y: 228, r: 6 },   // peg the hanging arm rests against
    crankStop: { x: 132, y: 232, r: 6 },   // peg that stops the long arm once it tips
    // 2. dominoes on a shelf
    shelf: { x1: 288, x2: 1050, y: 286 },  // y is the shelf's centre line; it is 12 thick
    domino: { first: 302, gap: 42, count: 15, w: 12, h: 66 },
    // 3. the post: one more, taller block at the end of the row. Its height is worked out so
    //    that its top just touches the raised bottle.
    post: { w: 12 },
    // 4. the eye-drop bottle on a string. It starts raised high on the right (start = degrees
    //    from hanging straight down), resting on the post. It hangs further out from the board
    //    than the shelf, so it swings past the blocks and only touches the post and the stop peg.
    bottle: {
      pivot: { x: 694, y: 140 }, string: 150, w: 44, len: 100, start: 84, density: 0.00004,
      stop: { x: 666, y: 342, r: 8 }, // the wooden peg it slams into, just left of hanging straight
    },
    // the ball's route down the left and back under the eye
    ramps: [
      [12, 300, 250, 340],    // catches the ball as it rolls off the lever
      [330, 430, 60, 478],    // back to the left
      [14, 600, 180, 642],    // a steep start for the last run...
      [180, 642, 1190, 702],  // ...under the eye and into the catch zone
    ],
    leftWall: { x: 6, top: 180, bottom: 640 },
    // the hole cut in the backboard that the eye peers through
    hole: { x: 640, y: 486, rx: 300, ry: 152 },
    bumper: { x: 302, top: 330, bottom: 412 }, // stops the ball at the end of the first ramp
    // the maker's label, a sticky note on the board (painted into the scene, lit like the rest)
    credit: { name: 'Hayden Porter', title: 'The Dry Eye', x: 1084, y: 440, size: 150, angle: 0.06 },
  };

  /* ---------- the eye renderer ----------
   * Ported from the live project. It draws straight onto p5's canvas with the Canvas 2D API
   * (gradients, clipping, cached layers). Expensive textures are built once and kept between
   * restarts in `motion`; per-run state (gaze, pupil, flush) is reset in build().
   * Everything here is deterministic: a fixed hash, never Math.random().
   */
  const EYE = {
    motion: {},
    lidDepth: 1,
    veinWidth: 1.65,
    veinAmount: 0.75,
    blinkAmount: 1,
    irisColor: [100, 115, 77], // muted hazel-green
    skinTone: [30, 19, 15],    // the skin just outside the lids, in the dim light behind the board

    hash(n) {
      const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    },
    smooth(v) {
      v = Math.max(0, Math.min(1, v));
      return v * v * (3 - 2 * v);
    },
    opening(c, top, bottom) {
      c.beginPath();
      c.moveTo(-1, 0.055);
      c.bezierCurveTo(-0.61, -top * 1.12, 0.36, -top * 1.23, 1, -0.015);
      c.bezierCurveTo(0.57, bottom * 1.2, -0.43, bottom * 1.12, -1, 0.055);
      c.closePath();
    },
    oval(c, x, y, rx, ry, color, angle = 0) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
      c.fill();
    },
    lidPoint(t, top, bottom, upper, offset = 0) {
      const u = 1 - t;
      const x1 = upper ? -0.61 : -0.43, x2 = upper ? 0.36 : 0.57;
      const y1 = upper ? -top * 1.12 : bottom * 1.12;
      const y2 = upper ? -top * 1.23 : bottom * 1.2;
      const x = -u * u * u + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t;
      const y = u * u * u * 0.055 + 3 * u * u * t * y1 + 3 * u * t * t * y2 - t * t * t * 0.015;
      const dx = 3 * u * u * (x1 + 1) + 6 * u * t * (x2 - x1) + 3 * t * t * (1 - x2);
      const dy = 3 * u * u * (y1 - 0.055) + 6 * u * t * (y2 - y1) + 3 * t * t * (-0.015 - y2);
      const length = Math.max(0.001, Math.hypot(dx, dy));
      const edge = Math.pow(Math.max(0, Math.sin(t * Math.PI)), 0.55);
      const sign = upper ? -1 : 1;
      return [x - sign * dy / length * offset * edge, y + sign * dx / length * offset * edge];
    },
    lidBand(c, top, bottom, upper, inner, outer) {
      const steps = 80;
      c.beginPath();
      for (let i = 0; i <= steps; i++) {
        const p = this.lidPoint(i / steps, top, bottom, upper, inner);
        if (i === 0) c.moveTo(...p); else c.lineTo(...p);
      }
      for (let i = steps; i >= 0; i--) c.lineTo(...this.lidPoint(i / steps, top, bottom, upper, outer));
      c.closePath(); c.fill();
    },
    cachedLayer(c, name, key, paint) {
      const s = this.motion;
      const resolution = s.layerResolution || 512;
      if (!s.layers) s.layers = {};
      let layer = s.layers[name];
      if (!layer || layer.canvas.width !== resolution) {
        const canvas = document.createElement('canvas');
        canvas.width = resolution; canvas.height = Math.round(resolution * 0.625);
        layer = s.layers[name] = { canvas, ink: canvas.getContext('2d'), key: null };
      }
      if (layer.key !== key) {
        const ink = layer.ink;
        ink.setTransform(1, 0, 0, 1, 0, 0); ink.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
        ink.setTransform(resolution / 2.56, 0, 0, resolution / 2.56, resolution / 2, resolution * 0.3125);
        paint(ink); layer.key = key;
      }
      c.drawImage(layer.canvas, -1.28, -0.8, 2.56, 1.6);
    },
    quant(v) {
      return Math.round(v * this.motion.geometrySteps) / this.motion.geometrySteps;
    },
    lidOcclusion(c, top, bottom, open) {
      top = this.quant(top); bottom = this.quant(bottom); open = this.quant(open);
      this.cachedLayer(c, 'shadow', [top, bottom, open].join(':'),
        (ink) => this.paintLidOcclusion(ink, top, bottom, open));
    },
    paintLidOcclusion(c, top, bottom, open) {
      for (const upper of [true, false]) {
        const depth = (upper ? 0.16 : 0.055) * open;
        const bands = 24;
        for (let band = 0; band < bands; band++) {
          const u = band / bands;
          c.fillStyle = 'rgba(21,15,13,' + ((upper ? 0.64 : 0.27) * Math.pow(1 - u, 2.2)) + ')';
          this.lidBand(c, top, bottom, upper, -u * depth, -(u + 1 / bands) * depth);
        }
      }
      for (const side of [-1, 1]) {
        const shade = c.createRadialGradient(side * 0.99, 0.035, 0.015, side * 0.99, 0.035, 0.29);
        shade.addColorStop(0, side < 0 ? 'rgba(47,20,17,0.40)' : 'rgba(47,20,17,0.58)');
        shade.addColorStop(0.40, 'rgba(60,29,24,0.24)');
        shade.addColorStop(1, 'rgba(60,29,24,0)');
        this.oval(c, side * 0.99, 0.035, 0.29, 0.29, shade);
      }
    },
    drawLids(c, top, bottom, open) {
      top = this.quant(top); bottom = this.quant(bottom); open = this.quant(open);
      this.cachedLayer(c, 'lids', [top, bottom, open, this.lidDepth].join(':'),
        (ink) => this.paintLids(ink, top, bottom, open));
    },
    paintLids(c, top, bottom, open) {
      for (const upper of [true, false]) {
        const thickness = (upper ? 0.10 : 0.075) * this.lidDepth;
        const bands = 48;
        for (let band = bands - 1; band >= 0; band--) {
          const u = band / bands;
          const bulge = Math.sin(Math.PI * Math.min(1, u / 0.85));
          const light = upper ? 0.20 + 0.27 * bulge : 0.32 + 0.42 * bulge;
          const fade = Math.pow(1 - u, 0.65);
          const sk = this.skinTone; // the outer edge of each lid melts into the skin around the eye
          const r = Math.round(sk[0] + (171 * light - sk[0]) * fade), g = Math.round(sk[1] + (111 * light - sk[1]) * fade), b = Math.round(sk[2] + (94 * light - sk[2]) * fade);
          c.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
          this.lidBand(c, top, bottom, upper, 0, (u + 1 / bands) * thickness);
        }
      }
      const wet = c.createLinearGradient(-1, 0, 1, 0);
      wet.addColorStop(0, 'rgba(175,105,88,0)');
      wet.addColorStop(0.19, 'rgba(211,161,134,0.32)');
      wet.addColorStop(0.42, 'rgba(247,211,175,0.68)');
      wet.addColorStop(0.65, 'rgba(184,131,105,0.25)');
      wet.addColorStop(1, 'rgba(156,94,78,0)');
      c.save(); c.globalAlpha = 0.18 + 0.82 * open; c.fillStyle = wet;
      this.lidBand(c, top, bottom, false, 0.002, 0.010);
      c.restore();
      c.save(); c.globalAlpha = open; c.lineCap = 'round';
      for (const segment of [[0.23, 0.38, 0.35], [0.42, 0.51, 0.53], [0.58, 0.66, 0.18]]) {
        c.beginPath();
        for (let i = 0; i <= 24; i++) {
          const t = segment[0] + (segment[1] - segment[0]) * i / 24;
          const p = this.lidPoint(t, top, bottom, false, -0.003);
          if (i === 0) c.moveTo(...p); else c.lineTo(...p);
        }
        c.strokeStyle = 'rgba(255,236,204,' + segment[2] + ')'; c.lineWidth = 0.002; c.stroke();
      }
      c.restore();
    },
    makeInnerCorner() {
      const width = 640, height = 440;
      const tissue = document.createElement('canvas'), fold = document.createElement('canvas');
      tissue.width = fold.width = width; tissue.height = fold.height = height;
      const tc = tissue.getContext('2d'), fc = fold.getContext('2d');
      const mound = tc.createImageData(width, height), plica = fc.createImageData(width, height);
      const over = (image, i, r, g, b, alpha) => {
        const before = image.data[i + 3] / 255, combined = alpha + before * (1 - alpha);
        if (combined <= 0) return;
        for (let channel = 0; channel < 3; channel++) {
          const color = channel === 0 ? r : channel === 1 ? g : b;
          image.data[i + channel] = (color * alpha + image.data[i + channel] * before * (1 - alpha)) / combined;
        }
        image.data[i + 3] = Math.round(combined * 255);
      };
      for (let py = 0; py < height; py++) for (let px = 0; px < width; px++) {
        const x = -1.015 + (px + 0.5) / width * 0.27, y = -0.05 + (py + 0.5) / height * 0.19;
        const i = (py * width + px) * 4;
        const lake = Math.exp(-Math.pow((x + 0.946) / 0.073, 2) - Math.pow((y - 0.049) / 0.051, 2)) * 0.24;
        over(mound, i, 101, 61, 55, lake);
        const v = (y - 0.048) / 0.044, u = (x + 0.918) / 0.075 + 0.055 * Math.sin(v * 2.8);
        const q = u * u + v * v;
        if (q < 1) {
          const z = Math.sqrt(1 - q), diffuse = Math.max(0, -u * 0.35 - v * 0.48 + z * 0.80);
          const light = 0.59 + 0.43 * diffuse;
          const grain = Math.sin(u * 39 + Math.sin(v * 18)) * Math.sin(v * 31 + u * 12) * 1.5;
          const alpha = 0.985 * this.smooth((1 - q) / 0.20);
          over(mound, i, 194 * light + grain, 123 * light + grain, 111 * light + grain, alpha);
        }
        const t = (y - 0.048) / 0.077, vertical = Math.pow(Math.max(0, 1 - t * t), 1.5);
        const center = -0.831 + 0.025 * Math.sqrt(Math.max(0, 1 - t * t));
        const d = (x - center) / 0.024;
        const body = 0.65 * Math.exp(-d * d * 1.8) * vertical;
        const light = 0.78 + 0.16 * Math.exp(-Math.pow((d + 0.18) / 0.55, 2));
        over(plica, i, 187 * light, 129 * light, 117 * light, body);
        const crease = 0.20 * Math.exp(-Math.pow((x - center + 0.014) / 0.005, 2)) * vertical;
        over(plica, i, 99, 61, 56, crease);
      }
      tc.putImageData(mound, 0, 0); fc.putImageData(plica, 0, 0);
      return { tissue, fold };
    },
    makeVessels() {
      const segments = [], radius = 1.12;
      const surface = (x, y) => {
        const distance = Math.hypot(x, y), factor = Math.min(1, radius * 0.999 / Math.max(0.001, distance));
        x *= factor; y *= factor;
        return [x, y, Math.sqrt(Math.max(0, radius * radius - x * x - y * y))];
      };
      const wrappedSurface = (u, v) => {
        const longitude = u / radius, latitude = v / radius;
        return [radius * Math.sin(longitude) * Math.cos(latitude),
          radius * Math.sin(latitude), radius * Math.cos(longitude) * Math.cos(latitude)];
      };
      const vessel = (x, y, angle, length, weight, depth, seed, map = surface) => {
        let previous = map(x, y);
        const direction = angle;
        for (let j = 1; j <= 25; j++) {
          const f = j / 25;
          const bend = Math.sin(f * 11 + seed) * 0.46 + Math.sin(f * 24 + seed * 2) * 0.28;
          angle += bend * 0.32;
          angle += Math.atan2(Math.sin(direction - angle), Math.cos(direction - angle)) * 0.055;
          x += Math.cos(angle) * length / 25; y += Math.sin(angle) * length / 25;
          const next = map(x, y);
          segments.push({ from: previous, to: next, width: weight * (1 - f * 0.67), depth });
          if (depth > 0 && (j === 9 || j === 17)) {
            const side = this.hash(seed + j) > 0.5 ? 1 : -1;
            vessel(x, y, angle + side * (0.38 + this.hash(seed + j * 3) * 0.6),
              length * (0.29 + this.hash(seed + j * 4) * 0.20), weight * 0.49, depth - 1, seed + j * 11, map);
          }
          previous = next;
        }
      };
      for (const side of [-1, 1]) {
        const count = side < 0 ? 18 : 12;
        for (let i = 0; i < count; i++) {
          const seed = i * 7 + (side < 0 ? 4 : 460), y = (this.hash(seed + 17) - 0.5) * 0.82;
          vessel(side * (0.90 + this.hash(seed + 41) * 0.14), y, Math.atan2(-y * 0.55, -side),
            0.42 + this.hash(seed + 72) * 0.48, 0.0013 + this.hash(seed + 89) * 0.0022, 3, seed);
        }
        const peripheralCount = side < 0 ? 14 : 8;
        for (let i = 0; i < peripheralCount; i++) {
          const seed = 1700 + i * 23 + (side < 0 ? 0 : 500), v = (this.hash(seed + 1) - 0.5) * 1.02;
          const u = side * (1.30 + this.hash(seed + 2) * 0.52);
          vessel(u, v, Math.atan2(-v * 0.5, -side), 0.42 + this.hash(seed + 3) * 0.42,
            0.0009 + this.hash(seed + 4) * 0.0016, 2, seed, wrappedSurface);
        }
      }
      for (let i = 0; i < 12; i++) {
        const seed = 3100 + i * 29, side = i % 2 ? 1 : -1;
        const u = (this.hash(seed + 1) - 0.5) * 2.35, v = side * (0.47 + this.hash(seed + 2) * 0.28);
        vessel(u, v, Math.atan2(-side, -u * 0.22), 0.29 + this.hash(seed + 3) * 0.28,
          0.0008 + this.hash(seed + 4) * 0.0012, 2, seed, wrappedSurface);
      }
      return segments;
    },
    drawVessels(c, s, gx, gy, amount) {
      gx = this.quant(gx); gy = this.quant(gy);
      c.save();
      c.globalAlpha *= Math.max(0, Math.min(1, amount));
      this.cachedLayer(c, 'vessels', [gx, gy, this.veinWidth].join(':'),
        (ink) => this.paintVessels(ink, s, gx, gy));
      c.restore();
    },
    paintVessels(c, s, gx, gy) {
      if (!s.vessels) s.vessels = this.makeVessels();
      const radius = 1.12, sy = Math.max(-0.95, Math.min(0.95, gx / radius));
      const cy = Math.sqrt(1 - sy * sy);
      const sp = Math.max(-0.95, Math.min(0.95, -gy / (radius * cy))), cp = Math.sqrt(1 - sp * sp);
      const project = ([x, y, z]) => {
        const rx = x * cy + z * sy, rz = z * cy - x * sy;
        return [rx, y * cp - rz * sp, y * sp + rz * cp];
      };
      const paths = Array.from({ length: 40 }, () => new Path2D());
      for (const segment of s.vessels) {
        const a = project(segment.from), b = project(segment.to);
        if (a[2] <= 0 || b[2] <= 0) continue;
        const projectedWidth = segment.width * (0.65 + 0.35 * Math.min(a[2], b[2]) / radius);
        const bucket = Math.min(9, Math.floor(projectedWidth / 0.0036 * 10));
        const path = paths[segment.depth * 10 + bucket];
        path.moveTo(a[0], a[1]); path.lineTo(b[0], b[1]);
      }
      c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
      for (let depth = 0; depth < 4; depth++) {
        for (let width = 0; width < 10; width++) {
          const lineWidth = (width + 0.5) * 0.0036 / 10 * this.veinWidth * (0.72 + 0.28 * depth / 3);
          const path = paths[depth * 10 + width];
          c.lineWidth = lineWidth * 1.45;
          c.strokeStyle = 'rgba(167,72,68,' + (0.08 + depth * 0.025) + ')';
          c.stroke(path);
          c.lineWidth = lineWidth;
          c.strokeStyle = 'rgba(123,36,42,' + (0.36 + depth * 0.11) + ')';
          c.stroke(path);
        }
      }
      c.restore();
    },
    makeBloodshot() {
      const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
      const ink = canvas.getContext('2d');
      ink.setTransform(512 / 2.16, 0, 0, 256 / 1.08, 256, 128);
      const wash = ink.createRadialGradient(0, 0.04, 0.18, 0, 0.04, 1.15);
      wash.addColorStop(0, 'rgba(190,63,66,0.10)');
      wash.addColorStop(0.65, 'rgba(185,49,55,0.36)');
      wash.addColorStop(1, 'rgba(177,40,48,0.72)');
      ink.fillStyle = wash; ink.fillRect(-1.08, -0.54, 2.16, 1.08);
      for (const side of [-1, 1]) {
        const edge = ink.createRadialGradient(side * 0.96, 0.04, 0.02, side * 0.96, 0.04, side < 0 ? 0.75 : 0.60);
        edge.addColorStop(0, side < 0 ? 'rgba(170,40,49,0.55)' : 'rgba(180,48,55,0.34)');
        edge.addColorStop(1, 'rgba(180,48,55,0)');
        ink.fillStyle = edge; ink.fillRect(-1.08, -0.54, 2.16, 1.08);
      }
      return canvas;
    },
    makeCornea() {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 600;
      const ctx = canvas.getContext('2d'), image = ctx.createImageData(600, 600);
      for (let y = 0; y < 600; y++) for (let x = 0; x < 600; x++) {
        const nx = (x - 299.5) / 279, ny = (y - 299.5) / 279, q = nx * nx + ny * ny;
        if (q >= 1) continue;
        const nz = Math.sqrt(1 - q);
        const light = Math.max(0, nx * (-0.25) + ny * (-0.32) + nz * 0.914);
        const broad = 0.012 * Math.pow(light, 10);
        const rx = 2 * nx * nz, ry = 2 * ny * nz, rz = 2 * nz * nz - 1;
        const pane = this.smooth((rx + 0.56) / 0.08) * this.smooth((-0.12 - rx) / 0.08)
          * this.smooth((ry + 0.66) / 0.08) * this.smooth((-0.23 - ry) / 0.08);
        const divider = 1 - 0.45 * Math.exp(-Math.pow((rx + 0.33) / 0.012, 2));
        const reflectedWindow = rz > 0 ? 0.19 * pane * divider : 0;
        const fresnel = Math.pow(1 - nz, 4);
        const edge = fresnel * 0.025 * Math.max(0, nx * 0.7 + ny * 0.25 + 0.12);
        const alpha = Math.min(0.24, broad + reflectedWindow + edge) * Math.min(1, (1 - q) * 90);
        const i = (y * 600 + x) * 4;
        image.data[i] = 216; image.data[i + 1] = 222; image.data[i + 2] = 223;
        image.data[i + 3] = Math.round(alpha * 255);
      }
      ctx.putImageData(image, 0, 0); return canvas;
    },
    makeSclera() {
      const buffer = document.createElement('canvas');
      buffer.width = 1600; buffer.height = 800;
      const c = buffer.getContext('2d');
      const tissue = c.createImageData(1600, 800);
      for (let py = 0; py < 800; py++) for (let px = 0; px < 1600; px++) {
        const nx = (px - 800) / 770, ny = (py - 400) / 770;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const diffuse = Math.max(0, nx * (-0.38) + ny * (-0.42) + nz * 0.824);
        const bounce = Math.max(0, nx * 0.52 + ny * 0.30 + nz * 0.30) * 0.065;
        const light = 0.23 + 0.79 * Math.pow(diffuse, 1.25) + bounce;
        const side = Math.pow(Math.min(1, Math.abs(nx)), 5);
        const warm = side * 8;
        const i = (py * 1600 + px) * 4;
        tissue.data[i] = Math.min(255, 241 * light + warm);
        tissue.data[i + 1] = Math.min(255, 232 * light - warm * 0.65);
        tissue.data[i + 2] = Math.min(255, 216 * light - warm);
        tissue.data[i + 3] = 255;
      }
      c.putImageData(tissue, 0, 0);
      c.translate(800, 400);
      c.scale(740, 740);
      for (let i = 0; i < 9000; i++) {
        const x = this.hash(i * 5 + 1) * 2.15 - 1.075;
        const y = this.hash(i * 5 + 2) * 1.06 - 0.53;
        this.oval(c, x, y, 0.0008 + this.hash(i * 5 + 3) * 0.003,
          0.0008, i % 2 ? 'rgba(111,65,55,0.045)' : 'rgba(255,249,220,0.13)');
      }
      return buffer;
    },
    // The iris texture is repainted only when the pupil size changes visibly; recent sizes are kept.
    irisTexture(s, pupil) {
      const R = 0.465, steps = 160, pixels = 640;
      const texturePupil = Math.round(pupil * steps) / steps;
      if (!s.irisCache) s.irisCache = new Map();
      const cached = s.irisCache.get(texturePupil);
      if (cached) return cached;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = pixels;
      const c = canvas.getContext('2d');
      c.setTransform(pixels, 0, 0, pixels, pixels / 2, pixels / 2);
      const iris = c.createRadialGradient(0, 0, texturePupil, 0, 0, R);
      iris.addColorStop(0, '#867044');
      iris.addColorStop(0.25, `rgb(${this.irisColor.join(',')})`);
      iris.addColorStop(0.75, '#536052');
      iris.addColorStop(1, '#242d26');
      this.oval(c, 0, 0, R, R, iris);
      const fibers = 720, fiberSteps = 15;
      for (let i = 0; i < fibers; i++) {
        const seed = this.hash(i + 11);
        const a = i * Math.PI * 2 / fibers;
        const bend = (this.hash(i + 990) - 0.5) * 0.07;
        c.beginPath();
        for (let j = 0; j <= fiberSteps; j++) {
          const f = j / fiberSteps;
          const r = texturePupil + (R - texturePupil) * f;
          const angle = a + Math.sin(f * 8 + seed * 12) * 0.013 + bend * Math.sin(f * Math.PI) + Math.sin(f * 32 + i) * 0.003;
          const x = Math.cos(angle) * r, y = Math.sin(angle) * r;
          if (j === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.strokeStyle = i % 3 === 0 ? `rgba(207,186,123,${0.13 + seed * 0.26})` : `rgba(23,36,27,${0.15 + seed * 0.34})`;
        c.lineWidth = 0.0006 + seed * 0.0019;
        c.stroke();
      }
      const crypts = 200;
      for (let i = 0; i < crypts; i++) {
        const a = i * Math.PI * 2 / crypts;
        const h = this.hash(i + 770);
        const r = texturePupil + (R - texturePupil) * (0.26 + 0.035 * Math.sin(a * 17) + h * 0.10);
        this.oval(c, Math.cos(a) * r, Math.sin(a) * r, 0.004 + h * 0.008, 0.0015 + h * 0.003, 'rgba(27,33,20,0.42)', a);
        this.oval(c, Math.cos(a) * (r + 0.007), Math.sin(a) * (r + 0.007), 0.003 + h * 0.006, 0.0012, 'rgba(210,183,108,0.35)', a);
      }
      for (let k = 0; k < 5; k++) {
        c.beginPath();
        for (let j = 0; j <= 300; j++) {
          const a = j * Math.PI * 2 / 300;
          const r = 0.355 + k * 0.016 + 0.003 * Math.sin(a * 13 + k) + 0.002 * Math.sin(a * 29);
          if (j % 57 === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.strokeStyle = 'rgba(24,34,25,0.16)'; c.lineWidth = 0.002; c.stroke();
      }
      // faint radial fibres (the adapted Radial Field patch)
      c.strokeStyle = 'rgba(205,180,110,0.06)';
      c.lineWidth = 0.0009;
      for (let i = 0; i < 128; i++) {
        const a = i * Math.PI * 2 / 128;
        const outer = 0.43 + 0.018 * Math.sin(i * 2.39);
        c.beginPath();
        c.moveTo(Math.cos(a) * (texturePupil + 0.016), Math.sin(a) * (texturePupil + 0.016));
        c.lineTo(Math.cos(a + 0.012) * outer, Math.sin(a + 0.012) * outer);
        c.stroke();
      }
      s.irisCache.set(texturePupil, canvas);
      while (s.irisCache.size > 24) s.irisCache.delete(s.irisCache.keys().next().value);
      return canvas;
    },

    /* Draw the eye. gx, gy: where the iris points, in eye half-widths. blink: 0 open to 1 shut.
     * pupil: pupil radius in eye units. flush: 0 to 1 redness of the white. */
    draw(c, { x, y, scale, gx, gy, blink, pupil, flush, wet = 0, ripple = null }) {
      const s = this.motion;
      s.layerResolution = scale < 90 ? 256 : scale < 200 ? 512 : scale < 400 ? 1024 : 2048;
      s.geometrySteps = s.layerResolution / 2.56;
      if (!s.sclera) s.sclera = this.makeSclera();
      if (!s.innerCorner) s.innerCorner = this.makeInnerCorner();
      if (!s.cornea) s.cornea = this.makeCornea();
      if (!s.bloodshot) s.bloodshot = this.makeBloodshot();

      const open = Math.max(0.003, 1 - blink);
      const top = (0.43 - gy * 0.55) * open; // the upper lid rises when the eye looks up
      const bottom = 0.32 * (1 - blink * 0.93);
      const closeBottom = bottom * (1 - blink);

      c.save();
      try {
        c.translate(x, y);
        c.scale(scale, scale);

        c.save();
        this.opening(c, top, closeBottom);
        c.clip();
        c.drawImage(s.sclera, -800 / 740, -400 / 740, 1600 / 740, 800 / 740);
        if (flush > 0.001) {
          c.save(); c.globalCompositeOperation = 'multiply'; c.globalAlpha *= Math.min(1, flush);
          c.drawImage(s.bloodshot, -1.08, -0.54, 2.16, 1.08); c.restore();
        }
        this.drawVessels(c, s, gx, gy, this.veinAmount + flush * 0.35);
        const exposure = Math.max(0, gx) * 0.10;
        c.drawImage(s.innerCorner.fold, -1.015 + exposure, -0.05, 0.27, 0.19);
        c.drawImage(s.innerCorner.tissue, -1.015, -0.05, 0.27, 0.19);

        c.save();
        c.translate(gx, gy);
        const irisScaleX = Math.sqrt(Math.max(0.65, 1 - gx * gx * 3.2));
        const irisScaleY = Math.sqrt(Math.max(0.75, 1 - gy * gy * 3.2));
        c.scale(irisScaleX, irisScaleY);
        const R = 0.465;
        const edge = c.createRadialGradient(0, 0, 0.425, 0, 0, 0.49);
        edge.addColorStop(0, 'rgba(52,56,39,0.6)');
        edge.addColorStop(0.7, 'rgba(42,45,34,0.38)');
        edge.addColorStop(1, 'rgba(65,70,46,0)');
        this.oval(c, 0, 0, 0.49, 0.49, edge);
        c.drawImage(this.irisTexture(s, pupil), -0.5, -0.5, 1, 1);

        c.save(); c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.clip();
        const limbus = c.createRadialGradient(0, 0, 0.365, 0, 0, 0.474);
        limbus.addColorStop(0, 'rgba(11,19,16,0)');
        limbus.addColorStop(0.65, 'rgba(11,19,16,0.16)');
        limbus.addColorStop(1, 'rgba(11,19,16,0.69)');
        c.fillStyle = limbus; c.fillRect(-0.5, -0.5, 1, 1);
        const recess = c.createLinearGradient(-0.12, -0.46, 0.13, 0.42);
        recess.addColorStop(0, 'rgba(12,18,14,0.48)');
        recess.addColorStop(0.45, 'rgba(12,18,14,0.12)');
        recess.addColorStop(1, 'rgba(12,18,14,0)');
        c.fillStyle = recess; c.fillRect(-0.5, -0.5, 1, 1);
        const caustic = c.createRadialGradient(0.10, 0.22, 0.03, 0.10, 0.18, 0.31);
        caustic.addColorStop(0, 'rgba(222,204,137,0.16)');
        caustic.addColorStop(0.5, 'rgba(222,204,137,0.055)');
        caustic.addColorStop(1, 'rgba(222,204,137,0)');
        c.fillStyle = caustic; c.fillRect(-0.5, -0.5, 1, 1); c.restore();

        this.oval(c, 0, 0, pupil, pupil, '#020303');

        c.save(); c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.clip();
        c.drawImage(s.cornea, -0.5 - gx * 0.55, -0.5 - gy * 0.55, 1, 1);
        if (wet > 0.001) {
          // a fresh film of liquid: stronger reflections and a soft wet glint
          c.globalAlpha = Math.min(1, wet);
          c.drawImage(s.cornea, -0.5 - gx * 0.55, -0.5 - gy * 0.55, 1, 1);
          const glint = c.createRadialGradient(-0.15, -0.2, 0, -0.15, -0.2, 0.22);
          glint.addColorStop(0, 'rgba(255,255,255,0.28)');
          glint.addColorStop(1, 'rgba(255,255,255,0)');
          this.oval(c, -0.15, -0.2, 0.22, 0.22, glint);
          c.globalAlpha = 1;
        }
        if (ripple && ripple.a > 0.01) {
          // rings spreading from where the drop landed
          c.lineWidth = 0.005;
          for (const [k, f] of [[1, 1], [0.6, 0.7]]) {
            c.strokeStyle = `rgba(255,255,255,${ripple.a * f})`;
            c.beginPath(); c.arc(ripple.x, ripple.y, ripple.r * k, 0, Math.PI * 2); c.stroke();
          }
        }
        c.restore();
        c.restore();

        this.lidOcclusion(c, top, closeBottom, open);
        c.restore(); // end the eye-opening clip before drawing the lids around it
        this.drawLids(c, top, closeBottom, open);
      } finally { c.restore(); }
    },
  };

  // A dry eye blinks often; once the drop is in, it gives one long, slow blink.
  function blinkCurve(t, start, close, reopen) {
    const b = t - start;
    if (b < 0 || b >= close + reopen) return 0;
    return b < close ? EYE.smooth(b / close) : 1 - EYE.smooth((b - close) / reopen);
  }

  /* =====================================================================================
   * THE LOOK: a homemade machine screwed to a varnished plywood backboard.
   *
   * Materials are rendered, not just coloured. Each wood texture gets a height map (grain
   * lines sit slightly lower, pores are tiny pits), and every pixel is then lit from the lamp
   * up and to the left: a diffuse term for the shape and a specular term for the varnish
   * sheen. Metals use banded reflections of the room. Every object casts two shadows: a tight
   * dark contact shadow and a wide soft one. All of it is painted once into offscreen canvases
   * (in preload, before the show starts) and reused, so each frame only composites images.
   * None of it touches the physics.
   * ===================================================================================== */
  const SHADOWS = [
    { dx: 2, dy: 3, blur: 2, alpha: 0.55 },   // contact shadow, right against the board
    { dx: 9, dy: 13, blur: 11, alpha: 0.42 }, // soft shadow, thrown further by the lamp
  ];
  const norm3 = (v) => { const n = Math.hypot(v[0], v[1], v[2]); return [v[0] / n, v[1] / n, v[2] / n]; };
  const LIGHT = norm3([-0.45, -0.55, 0.70]);               // direction towards the lamp
  const HALF = norm3([LIGHT[0], LIGHT[1], LIGHT[2] + 1]);  // halfway between lamp and camera

  const fract = (v) => v - Math.floor(v);
  const hash2 = (x, y, s) => fract(Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453);
  function vnoise(x, y, s) {
    const ix = Math.floor(x), iy = Math.floor(y);
    let u = x - ix, v = y - iy;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = hash2(ix, iy, s), b = hash2(ix + 1, iy, s), c = hash2(ix, iy + 1, s), d = hash2(ix + 1, iy + 1, s);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  function fbm(x, y, s, oct = 4) {
    let n = 0, amp = 0.5, tot = 0;
    for (let o = 0; o < oct; o++) { n += amp * vnoise(x, y, s + o * 17); tot += amp; x *= 2.03; y *= 2.03; amp *= 0.5; }
    return n / tot;
  }
  function makeCanvas(w, h) {
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(w); cv.height = Math.ceil(h);
    return cv;
  }

  /* Light a surface from its colour (alb, 3 floats a pixel) and height map (hgt), per pixel. */
  function shade(W, H, alb, hgt, o) {
    const cv = makeCanvas(W, H), c = cv.getContext('2d'), img = c.createImageData(W, H), d = img.data;
    const bump = o.bump || 1.5, shine = o.shine || 30, gl = o.gloss || 0.2, amb = o.amb ?? 0.45;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const xl = x > 0 ? i - 1 : i, xr = x < W - 1 ? i + 1 : i, yu = y > 0 ? i - W : i, yd = y < H - 1 ? i + W : i;
      let nx = (hgt[xl] - hgt[xr]) * bump, ny = (hgt[yu] - hgt[yd]) * bump, nz = 1;
      const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
      let L = LIGHT, Hv = HALF;
      if (o.lamp) { // a lamp close to the surface: its direction changes across it
        L = norm3([o.lamp.x - x * o.lamp.k, o.lamp.y - y * o.lamp.k, o.lamp.z]);
        Hv = norm3([L[0], L[1], L[2] + 1]);
      }
      const diff = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      const gloss = o.glossMap ? o.glossMap[i] : 1;
      const spec = Math.pow(Math.max(0, nx * Hv[0] + ny * Hv[1] + nz * Hv[2]), shine) * gl * gloss;
      const lit = amb + (1 - amb) * diff * 1.2;
      d[i * 4] = Math.min(255, alb[i * 3] * lit + 255 * spec);
      d[i * 4 + 1] = Math.min(255, alb[i * 3 + 1] * lit + 240 * spec);
      d[i * 4 + 2] = Math.min(255, alb[i * 3 + 2] * lit + 215 * spec);
      d[i * 4 + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    return cv;
  }

  /* Wood: growth rings stretched along x, bent around knots, with pores, figure and uneven varnish. */
  function wood(w, h, o) {
    const W = Math.ceil(w), H = Math.ceil(h), N = W * H;
    const s = o.seed || 1, ring = o.ring || 6, wave = o.wave || 14;
    const knots = [];
    for (let i = 0; i < (o.knots || 0); i++) {
      knots.push({ x: hash2(i, 1, s) * W, y: (0.15 + 0.7 * hash2(i, 2, s)) * H, r: (o.knotR || 5) * (0.6 + 0.8 * hash2(i, 3, s)) });
    }
    const alb = new Float32Array(N * 3), hgt = new Float32Array(N), glossMap = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let yy = y, knot = 0;
      for (const k of knots) {
        const dx = (x - k.x) / 3, dy = y - k.y, dd = dx * dx + dy * dy, rr = k.r * k.r;
        yy += dy * rr * 2.5 / (dd + rr); // the grain bends around the knot
        knot = Math.max(knot, Math.exp(-dd / rr));
      }
      const n = fbm(x / (o.stretch || 160), yy / (ring * 4), s);
      let g = 0.5 + 0.5 * Math.sin((yy + n * wave) / ring * Math.PI * 2);
      g = g * g * (0.65 + 0.35 * fbm(x / 30, yy / 3, s + 13, 2)); // soft late-wood bands, broken up along their length
      const pore = vnoise(x / 7, y * 1.2, s + 9); // pores are tiny streaks along the grain, seen as colour only
      const tone = fbm(x / 500, y / 60, s + 5, 3);
      const streak = fbm(x / 900, y / 4, s + 21, 2); // long mineral streaks along the grain
      const k = Math.max(0, Math.min(1, 0.16 + 0.42 * g + 0.05 * pore + 0.5 * (tone - 0.5) + 0.3 * (streak - 0.5) + 0.8 * knot));
      const i = y * W + x;
      for (let ch = 0; ch < 3; ch++) alb[i * 3 + ch] = o.light[ch] + (o.dark[ch] - o.light[ch]) * k;
      hgt[i] = -0.12 * g + 0.25 * knot + 1.4 * fbm(x / 140, y / 40, s + 3, 3); // varnished: smooth, with only a gentle wave
      glossMap[i] = 0.5 + fbm(x / 140, y / 45, s + 7, 3); // the varnish is never perfectly even
    }
    return shade(W, H, alb, hgt, { ...o, glossMap });
  }

  // a fine noise tile for film grain
  function grainTile() {
    const cv = makeCanvas(256, 256), c = cv.getContext('2d'), img = c.createImageData(256, 256), d = img.data;
    for (let i = 0; i < 256 * 256; i++) {
      const v = 128 + (hash2(i % 256, Math.floor(i / 256), 77) - 0.5) * 160;
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    return cv;
  }

  // the skin around the eye, seen dimly through the hole: brow ridge above, cheek below
  function paintSkin() {
    const E = L.eye, Hh = L.hole;
    const x0 = Math.floor(Hh.x - Hh.rx - 8), y0 = Math.floor(Hh.y - Hh.ry - 8);
    const W = Math.ceil(Hh.rx * 2 + 16), H = Math.ceil(Hh.ry * 2 + 16), N = W * H;
    const alb = new Float32Array(N * 3), hgt = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ex = (x + x0 - E.x) / E.scale, ey = (y + y0 - E.y) / E.scale, i = y * W + x;
      const socket = -0.5 * Math.exp(-(ex * ex / 1.3 + ey * ey / 0.2));
      const brow = 0.7 * Math.exp(-Math.pow((ey + 0.62 + 0.12 * ex * ex) / 0.17, 2)) * Math.exp(-ex * ex / 2.5);
      const cheek = 0.22 * Math.exp(-Math.pow((ey - 0.66) / 0.22, 2)) * Math.exp(-Math.pow((ex + 0.15) / 1.1, 2));
      const crease = -0.12 * Math.exp(-Math.pow((ey + 0.40 + 0.25 * ex * ex) / 0.03, 2)) * Math.exp(-ex * ex / 0.9);
      const pores = 0.012 * vnoise((x + x0) / 1.2, (y + y0) / 1.2, 41) + 0.02 * fbm((x + x0) / 9, (y + y0) / 9, 43, 3);
      hgt[i] = (socket + brow + cheek + crease) * 60 + pores * 60;
      const flush = 0.5 + 0.5 * fbm((x + x0) / 60, (y + y0) / 60, 45, 3);
      alb[i * 3] = 150 + 20 * flush; alb[i * 3 + 1] = 96 + 6 * flush; alb[i * 3 + 2] = 78;
    }
    const cv = shade(W, H, alb, hgt, { bump: 0.3, shine: 14, gloss: 0.06, amb: 0.18 });
    // behind the board it is dim: darken it overall and towards the edge of the hole
    const c = cv.getContext('2d');
    c.globalCompositeOperation = 'multiply';
    const g = c.createRadialGradient(E.x - x0, E.y - y0, E.scale * 0.6, E.x - x0, E.y - y0, E.scale * 1.15);
    g.addColorStop(0, 'rgb(72,72,72)'); g.addColorStop(0.55, 'rgb(30,30,30)'); g.addColorStop(1, 'rgb(6,6,6)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    return { cv, x0, y0 };
  }

  // a sprite: a canvas with its origin in the middle, plus its two blurred shadows
  function withShadows(cv) {
    return SHADOWS.map((S) => {
      const sh = makeCanvas(cv.width, cv.height), s = sh.getContext('2d');
      s.filter = `blur(${S.blur}px)`;
      s.drawImage(cv, 0, 0);
      s.filter = 'none';
      s.globalCompositeOperation = 'source-in';
      s.fillStyle = `rgba(0,0,0,${S.alpha})`;
      s.fillRect(0, 0, sh.width, sh.height);
      return sh;
    });
  }
  function makeSprite(w, h, paint) {
    const pad = 16;
    const cv = makeCanvas(w + pad * 2, h + pad * 2), c = cv.getContext('2d');
    c.translate(cv.width / 2, cv.height / 2);
    paint(c);
    return { cv, sh: withShadows(cv) };
  }
  function drawSprite(c, spr, x, y, angle, shadow) {
    const imgs = shadow === null ? [spr.cv] : [spr.sh[shadow]];
    const off = shadow === null ? { dx: 0, dy: 0 } : SHADOWS[shadow];
    c.save();
    c.translate(x + off.dx, y + off.dy);
    c.rotate(angle);
    for (const img of imgs) c.drawImage(img, -img.width / 2, -img.height / 2);
    c.restore();
  }

  /* ---------- small hardware ---------- */
  // a countersunk Phillips screw, sunk into the wood
  function screw(c, x, y, r, seed, brass) {
    c.fillStyle = 'rgba(15,8,3,0.55)'; // the dark gap of the countersink
    c.beginPath(); c.arc(x + 0.3, y + 0.4, r + 0.9, 0, Math.PI * 2); c.fill();
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.45, 0, x, y, r * 1.05);
    if (brass) { g.addColorStop(0, '#fffbe6'); g.addColorStop(0.18, '#f1d27a'); g.addColorStop(0.55, '#a07a26'); g.addColorStop(0.8, '#5a400e'); g.addColorStop(1, '#c79f45'); }
    else { g.addColorStop(0, '#ffffff'); g.addColorStop(0.2, '#d4d4d0'); g.addColorStop(0.6, '#77746e'); g.addColorStop(0.85, '#3d3a35'); g.addColorStop(1, '#8e8b85'); }
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    const a = hash2(seed, 3, 9) * Math.PI;
    const w = Math.max(0.7, r * 0.26), len = r * 0.62;
    for (const [col, ox, oy] of [['rgba(255,255,255,0.45)', 0.35, 0.45], ['rgba(20,16,10,0.9)', 0, 0]]) {
      c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'butt';
      for (const b of [a, a + Math.PI / 2]) {
        c.beginPath();
        c.moveTo(x + ox - Math.cos(b) * len, y + oy - Math.sin(b) * len);
        c.lineTo(x + ox + Math.cos(b) * len, y + oy + Math.sin(b) * len);
        c.stroke();
      }
    }
  }

  // brushed steel: fine streaks along one direction under a soft reflection
  function brushed(c, x, y, w, h, seed) {
    const g = c.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#f2f3f2'); g.addColorStop(0.15, '#c3c6c6'); g.addColorStop(0.5, '#8a8e90'); g.addColorStop(0.85, '#5b5f61'); g.addColorStop(1, '#3a3d3f');
    c.fillStyle = g; c.fillRect(x, y, w, h);
    for (let i = 0; i < h * 3; i++) {
      const yy = y + hash2(i, 1, seed) * h, a = 0.05 + 0.1 * hash2(i, 2, seed);
      c.fillStyle = hash2(i, 3, seed) > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
      c.fillRect(x + hash2(i, 4, seed) * w * 0.3, yy, w * (0.4 + 0.6 * hash2(i, 5, seed)), 0.5);
    }
  }

  // a wooden strip: its texture, rounded edges catching the light, and screws
  function plank(c, x1, y1, x2, y2, th, tex, seed, screws = true) {
    const len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1);
    c.save(); c.translate(x1, y1); c.rotate(ang);
    const sx = Math.floor(hash2(seed, 7, 1) * Math.max(1, tex.width - len));
    const sy = Math.floor(hash2(seed, 8, 1) * Math.max(1, tex.height - th));
    c.drawImage(tex, sx, sy, len, th, 0, -th / 2, len, th);
    edgeLight(c, 0, -th / 2, len, th);
    c.fillStyle = 'rgba(255,225,180,0.22)'; c.fillRect(0, -th / 2, 1.5, th);        // sawn end facing the lamp
    c.fillStyle = 'rgba(40,18,5,0.5)'; c.fillRect(len - 2, -th / 2, 2, th);          // sawn end in shade
    c.strokeStyle = 'rgba(20,9,3,0.55)'; c.lineWidth = 0.7; c.strokeRect(0, -th / 2, len, th);
    if (screws) for (const s of [14, len - 14]) screw(c, s, 0, 2.7, seed + s);
    c.restore();
  }
  // sanded edges: a dark roll at the very edge, a bright glint just inside the top, shade below
  function edgeLight(c, x, y, w, h) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(30,15,5,0.35)');
    g.addColorStop(0.07, 'rgba(255,244,222,0.6)');
    g.addColorStop(0.2, 'rgba(255,244,222,0.1)');
    g.addColorStop(0.55, 'rgba(0,0,0,0)');
    g.addColorStop(0.85, 'rgba(0,0,0,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0.62)');
    c.fillStyle = g; c.fillRect(x, y, w, h);
  }

  // the jigsaw-cut hole in the backboard; dx, dy shift it (for the inside wall of the cut)
  function holePath(c, dx = 0, dy = 0) {
    const h = L.hole;
    c.beginPath();
    for (let i = 0; i <= 160; i++) {
      const a = i / 160 * Math.PI * 2;
      const wob = 1 + 0.012 * Math.sin(a * 5 + 1.3) + 0.007 * Math.sin(a * 13 + 0.4) + 0.003 * Math.sin(a * 37);
      const x = h.x + dx + Math.cos(a) * h.rx * wob, y = h.y + dy + Math.sin(a) * h.ry * wob;
      if (i) c.lineTo(x, y); else c.moveTo(x, y);
    }
    c.closePath();
  }

  const ART = {}; // everything painted once and kept between restarts

  function paintMaterials() {
    if (ART.pine) return;
    const lit = { bump: 1.6, shine: 28, gloss: 0.22 };
    ART.board = wood(SPEC.W, SPEC.H, {
      light: [92, 62, 40], dark: [34, 21, 13], ring: 16, wave: 220, stretch: 480, seed: 3, knots: 3, knotR: 11,
      bump: 1.1, shine: 18, gloss: 0.16, amb: 0.4, lamp: { x: 470, y: 40, z: 900, k: 1 },
    });
    ART.pine = wood(1400, 48, { light: [224, 180, 126], dark: [150, 98, 50], ring: 4.5, wave: 10, stretch: 220, seed: 11, knots: 7, knotR: 4, ...lit });
    ART.birch = wood(220, 18, { light: [240, 220, 176], dark: [196, 160, 110], ring: 3, wave: 6, stretch: 300, seed: 21, ...lit });
    ART.block = wood(100, 240, { light: [228, 188, 134], dark: [166, 112, 60], ring: 3.2, wave: 8, stretch: 140, seed: 31, knots: 2, knotR: 3, ...lit });
    ART.grain = grainTile();
    ART.skin = paintSkin();
  }

  /* ---------- the backboard and everything screwed to it that never moves ---------- */
  function paintStatic(scene) {
    const W = SPEC.W, H = SPEC.H;
    const cv = makeCanvas(W, H), c = cv.getContext('2d');
    c.drawImage(ART.board, 0, 0);
    // the lamp's pool of light falls off towards the corners
    const lamp = c.createRadialGradient(470, 110, 0, 470, 110, 1250);
    lamp.addColorStop(0, 'rgba(255,210,150,0.10)');
    lamp.addColorStop(0.35, 'rgba(0,0,0,0)');
    lamp.addColorStop(1, 'rgba(0,0,0,0.6)');
    c.fillStyle = lamp; c.fillRect(0, 0, W, H);
    // where two sheets of plywood meet: a hairline gap with a lit edge, screwed down along it
    c.fillStyle = 'rgba(0,0,0,0.65)'; c.fillRect(985, 0, 1.5, H);
    c.fillStyle = 'rgba(255,215,170,0.10)'; c.fillRect(986.5, 0, 1, H);
    for (const y of [36, 250, 470, 690]) { screw(c, 974, y, 3.4, y, false); screw(c, 997, y + 14, 3.4, y + 1, false); }
    // faint pencil layout lines left from building it
    c.strokeStyle = 'rgba(190,190,185,0.13)'; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(270, 268); c.lineTo(1060, 269.2); c.stroke();
    for (let i = 0; i <= L.domino.count; i++) { c.beginPath(); c.moveTo(302 + i * 42, 262); c.lineTo(302 + i * 42 + 0.4, 274); c.stroke(); }
    // the arc the bottle was meant to swing through, drawn round the hook with a pencil on a string
    const BP = L.bottle.pivot, br = L.bottle.string + L.bottle.len;
    c.beginPath(); c.arc(BP.x, BP.y, br, 0.08, 1.62); c.stroke();

    // cut the hole the eye looks through
    c.save(); c.globalCompositeOperation = 'destination-out'; holePath(c); c.fill(); c.restore();
    // the inside wall of the cut, seen at the bottom right: the plies of the plywood, lit by the lamp
    const plies = ['#c9a06c', '#8f6a42', '#d3ab76', '#7f5c37', '#c49a66', '#94704a'];
    const depth = { x: -7, y: -8 };
    c.save();
    holePath(c); c.clip();
    plies.forEach((col, i) => { c.fillStyle = col; holePath(c, depth.x * i / plies.length, depth.y * i / plies.length); c.fill(); });
    c.globalCompositeOperation = 'destination-out';
    holePath(c, depth.x, depth.y); c.fill();
    c.globalCompositeOperation = 'source-atop'; // shade the wall: darker where it turns away from the lamp
    const wallShade = c.createLinearGradient(L.hole.x - L.hole.rx, L.hole.y - L.hole.ry, L.hole.x + L.hole.rx * 0.6, L.hole.y + L.hole.ry);
    wallShade.addColorStop(0, 'rgba(0,0,0,0.75)'); wallShade.addColorStop(1, 'rgba(0,0,0,0.05)');
    c.fillStyle = wallShade; c.fillRect(0, 0, W, H);
    c.restore();
    c.strokeStyle = 'rgba(255,236,205,0.5)'; c.lineWidth = 1; holePath(c); c.stroke(); // sanded arris catching light
    c.strokeStyle = 'rgba(25,14,6,0.8)'; c.lineWidth = 0.6; holePath(c, 0.6, 0.6); c.stroke();

    // shadows of all the fixed parts, cast only onto the board (not into the hole)
    const sil = makeCanvas(W, H), s = sil.getContext('2d');
    s.fillStyle = '#000'; s.strokeStyle = '#000';
    const segs = [...scene.ramps, ...scene.walls, scene.shelf].map((b) => b.seg);
    for (const g of segs) { s.lineWidth = 12; s.lineCap = 'butt'; s.beginPath(); s.moveTo(g.x1, g.y1); s.lineTo(g.x2, g.y2); s.stroke(); }
    for (const p of scene.pegs) { s.beginPath(); s.arc(p.position.x, p.position.y, 6, 0, Math.PI * 2); s.fill(); }
    for (const bx of [320, 614, 940]) { s.beginPath(); s.moveTo(bx - 4, 292); s.lineTo(bx + 26, 292); s.lineTo(bx + 1, 326); s.lineTo(bx - 4, 326); s.fill(); }
    s.fillRect(1204, 250, 64, 8); s.fillRect(1204, 470, 64, 8); s.fillRect(14, 86, 8, 68); // pipe clamps
    s.lineWidth = 3; s.strokeRect(1210, 94, 52, 700); s.strokeRect(-10, 94, 56, 52);        // the tubes, faintly
    for (const S of SHADOWS) {
      c.save();
      c.globalCompositeOperation = 'source-atop';
      c.globalAlpha = S.alpha;
      c.filter = `blur(${S.blur}px)`;
      c.drawImage(sil, S.dx, S.dy);
      c.restore();
    }

    // brushed-steel shelf brackets
    for (const bx of [320, 614, 940]) {
      c.save();
      c.beginPath();
      c.moveTo(bx - 4, 292); c.lineTo(bx + 26, 292); c.lineTo(bx + 26, 296.5); c.lineTo(bx + 1.5, 326); c.lineTo(bx - 4, 326);
      c.closePath(); c.clip();
      brushed(c, bx - 4, 292, 31, 34, bx);
      const g = c.createLinearGradient(bx - 4, 0, bx + 27, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.25)'); g.addColorStop(0.3, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
      c.fillStyle = g; c.fillRect(bx - 4, 292, 31, 34);
      c.restore();
      c.strokeStyle = 'rgba(20,20,20,0.6)'; c.lineWidth = 0.7;
      c.beginPath(); c.moveTo(bx - 4, 292); c.lineTo(bx + 26, 292); c.lineTo(bx + 26, 296.5); c.lineTo(bx + 1.5, 326); c.lineTo(bx - 4, 326); c.closePath(); c.stroke();
      screw(c, bx - 1, 318, 2, bx, false);
    }
    // the ball's route: pine strips screwed to the board
    let seed = 1;
    for (const r of scene.ramps) plank(c, r.seg.x1, r.seg.y1, r.seg.x2, r.seg.y2, 12, ART.pine, seed++);
    for (const wl of scene.walls) plank(c, wl.seg.x2, wl.seg.y2, wl.seg.x1, wl.seg.y1, 12, ART.pine, seed++); // drawn upwards so the lit edge is on the left
    // the shelf, with a brass pin in front of each block for it to tip over
    const sh = scene.shelf.seg;
    plank(c, sh.x1, sh.y1, sh.x2, sh.y2, 12, ART.pine, 40, false);
    for (const r of scene.ridges) {
      const p = r.position;
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(p.x - 1, p.y + 1.6, 4, 1.2);
      const g = c.createLinearGradient(p.x - 2, 0, p.x + 2, 0);
      g.addColorStop(0, '#fff2c2'); g.addColorStop(0.4, '#d9b257'); g.addColorStop(1, '#6a4c10');
      c.fillStyle = g; c.fillRect(p.x - 1.4, p.y - 2, 2.8, 4);
      c.fillStyle = '#e8c870'; c.beginPath(); c.ellipse(p.x, p.y - 2.2, 2.3, 0.9, 0, 0, Math.PI * 2); c.fill();
    }
    // brass screws the lever rests against
    for (const p of scene.pegs) screw(c, p.position.x, p.position.y, 6, p.id, true);

    // things that stand well out from the board throw longer, softer shadows
    const far = (paint, dx, dy, blur, alpha) => {
      c.save(); c.filter = `blur(${blur}px)`; c.globalAlpha = alpha; c.translate(dx, dy); paint(); c.restore();
    };
    // the stop peg: a length of dowel glued into the board, seen end-on
    const T = L.bottle.stop;
    far(() => { c.fillStyle = '#000'; c.beginPath(); c.arc(T.x, T.y, T.r + 1, 0, Math.PI * 2); c.fill(); }, 16, 21, 5, 0.5);
    far(() => { c.fillStyle = '#000'; c.beginPath(); c.arc(T.x, T.y, T.r, 0, Math.PI * 2); c.fill(); }, 4, 5, 1.5, 0.5);
    c.fillStyle = '#6e4a26'; c.beginPath(); c.arc(T.x + 1.2, T.y + 1.6, T.r, 0, Math.PI * 2); c.fill(); // its side, going back to the board
    const eg = c.createRadialGradient(T.x - 2, T.y - 2, 0, T.x, T.y, T.r);
    eg.addColorStop(0, '#e9c995'); eg.addColorStop(0.75, '#c49a62'); eg.addColorStop(1, '#8a6236');
    c.fillStyle = eg; c.beginPath(); c.arc(T.x, T.y, T.r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(110,70,30,0.35)'; c.lineWidth = 0.4; // end-grain rings, off centre
    for (let r = 1.2; r < T.r; r += 1.3) { c.beginPath(); c.arc(T.x + 0.8, T.y + 0.6, r, 0, Math.PI * 2); c.stroke(); }
    c.strokeStyle = 'rgba(255,240,210,0.6)'; c.lineWidth = 0.7;
    c.beginPath(); c.arc(T.x, T.y, T.r - 0.4, Math.PI * 0.95, Math.PI * 1.6); c.stroke();

    // the hook block: a pine block screwed to the board, standing out so the bottle clears the shelf
    const bw = 20, bh = 30, bx0 = BP.x - bw / 2, by0 = BP.y - 22;
    far(() => { c.fillStyle = '#000'; c.fillRect(bx0, by0, bw, bh); }, 13, 17, 6, 0.55);
    far(() => { c.fillStyle = '#000'; c.fillRect(bx0, by0, bw, bh); }, 3, 4, 1.5, 0.55);
    c.save(); c.beginPath(); c.roundRect(bx0, by0, bw, bh, 2); c.clip();
    c.drawImage(ART.block, 30, 40, bw, bh, bx0, by0, bw, bh);
    edgeLight(c, bx0, by0, bw, bh);
    c.restore();
    c.strokeStyle = 'rgba(30,15,5,0.6)'; c.lineWidth = 0.6; c.beginPath(); c.roundRect(bx0, by0, bw, bh, 2); c.stroke();
    screw(c, BP.x, by0 + 7, 2.6, 77, false);

    // the maker's label: a sticky note with the title and name written on in marker
    paintCredit(c);
    return cv;
  }

  /* ---------- handwriting ----------
   * Each letter is one or more pen strokes, as points on a small grid: the baseline is y = 0,
   * small letters reach y = -5, capitals and tall letters y = -9, tails hang to y = +4.
   * w is how much room the letter takes. Only the letters the note needs are here: to write
   * other words, add their letters the same way. */
  const HAND = {
    T: { w: 6, s: [[[0, -9], [6, -9.3]], [[3, -9.2], [3.2, 0]]] },
    H: { w: 5.4, s: [[[0, -9], [0.1, 0]], [[5.2, -9.3], [5, 0]], [[0, -4.4], [5.1, -4.8]]] },
    D: { w: 5.8, s: [[[0, -9], [0, 0]], [[0, -9.1], [2.6, -8.9], [4.9, -7.4], [5.5, -4.5], [4.8, -1.5], [2.5, 0], [0, 0.1]]] },
    E: { w: 5.2, s: [[[5, -9.2], [0, -9], [0, 0], [5.1, 0.1]], [[0, -4.6], [4, -4.7]]] },
    P: { w: 5, s: [[[0, -9], [0, 0.2]], [[0, -9.1], [3, -9], [4.8, -7.8], [4.8, -6], [3.2, -4.6], [0, -4.5]]] },
    a: { w: 4.5, s: [[[3.8, -3.8], [2.8, -5], [1.2, -4.9], [0.1, -3.3], [0.2, -1.1], [1.4, 0], [2.8, -0.3], [3.8, -2]], [[3.9, -5.1], [3.9, -1], [4.4, 0]]] },
    b: { w: 4.5, s: [[[0, -9.5], [0, 0]], [[0, -3], [1.3, -4.8], [3.2, -5], [4.3, -3.3], [4, -1.2], [2.5, 0], [0.8, -0.3], [0, -1]]] },
    d: { w: 4.5, s: [[[3.8, -3.8], [2.8, -5], [1.2, -4.9], [0.1, -3.3], [0.2, -1.1], [1.4, 0], [2.8, -0.3], [3.8, -2]], [[3.9, -9.6], [3.9, -1], [4.4, 0]]] },
    e: { w: 4.5, s: [[[0.3, -2.6], [4, -2.8], [3.8, -4.5], [2, -5.2], [0.3, -4], [0, -1.8], [1.2, -0.1], [3, 0], [4.2, -0.8]]] },
    h: { w: 4.5, s: [[[0, -9.5], [0, 0]], [[0, -3.5], [1.5, -5], [3.5, -5], [4.2, -3.5], [4.2, 0]]] },
    n: { w: 4.3, s: [[[0, -5], [0, 0]], [[0, -3.5], [1.4, -5], [3.2, -5], [4, -3.6], [4, 0]]] },
    o: { w: 4.4, s: [[[2.2, -5], [0.6, -4.2], [0, -2.4], [0.7, -0.5], [2.2, 0], [3.8, -0.8], [4.3, -2.6], [3.6, -4.4], [2.2, -5], [1.5, -4.7]]] },
    r: { w: 3.5, s: [[[0, -5], [0, 0]], [[0, -3], [1, -4.6], [2.4, -5.1], [3.4, -4.6]]] },
    t: { w: 3.6, s: [[[1.6, -8], [1.5, -1], [2.3, 0], [3.4, -0.3]], [[0, -5], [3.4, -5.2]]] },
    y: { w: 4.2, s: [[[0, -5], [0.3, -2], [1.5, -0.5], [3, -0.8], [3.8, -2.5]], [[3.9, -5], [3.8, 2], [3, 3.8], [1.4, 4.2], [0.2, 3.2]]] },
  };
  // Write text centred on (cx, y) with a felt marker, u pixels per grid step. Every point wobbles,
  // the letters lean forward, the baseline wanders, and the pen presses harder on some strokes.
  // Returns the width written.
  function penWrite(c, text, cx, y, u, seed, ink) {
    const gap = 1.1, chars = [...text];
    const width = chars.reduce((sum, ch) => sum + (HAND[ch] ? HAND[ch].w : 2.6) + gap, -gap) * u;
    let x = cx - width / 2;
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    chars.forEach((ch, i) => {
      const g = HAND[ch];
      if (!g) { x += (2.6 + gap) * u; return; }
      const drift = (hash2(i, seed, 1) - 0.5) * 0.9 + Math.sin(i * 0.7 + seed) * 0.4; // baseline wandering
      const grow = 0.92 + 0.16 * hash2(i, seed, 2);                                    // some letters bigger
      g.s.forEach((stroke, k) => {
        const pts = stroke.map(([px, py], j) => {
          const jx = (hash2(i * 7 + k, j, seed) - 0.5) * 0.5, jy = (hash2(i * 7 + k, j + 40, seed) - 0.5) * 0.5;
          const gy = (py + jy) * grow;
          return { x: x + (px + jx - gy * 0.16) * u, y: y + (gy + drift) * u }; // lean forward
        });
        const trace = () => {
          c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
          for (let j = 1; j < pts.length - 1; j++) {
            c.quadraticCurveTo(pts[j].x, pts[j].y, (pts[j].x + pts[j + 1].x) / 2, (pts[j].y + pts[j + 1].y) / 2);
          }
          const last = pts[pts.length - 1]; c.lineTo(last.x, last.y);
        };
        const press = u * (0.62 + 0.22 * hash2(i, k, seed + 5));
        c.save(); c.filter = `blur(${u * 0.35}px)`; c.strokeStyle = 'rgba(16,16,34,0.3)'; c.lineWidth = press * 1.5; trace(); c.stroke(); c.restore(); // bleed
        c.strokeStyle = ink; c.lineWidth = press; trace(); c.stroke();
        c.strokeStyle = 'rgba(16,16,34,0.25)'; c.lineWidth = press * 0.45; trace(); c.stroke(); // wetter ink down the middle
      });
      x += (g.w + gap) * u;
    });
    c.restore();
    return width;
  }

  // A yellow sticky note, written on in marker. It is stuck down along the top only, so the
  // bottom curls up off the board: the shadow gets wider and softer towards the bottom.
  // The writing is drawn as pen strokes (see HAND), so it looks the same on every computer.
  function paintCredit(c) {
    const K = L.credit, S = K.size;
    const curl = 7; // how far the bottom corners lift
    c.save();
    c.translate(K.x, K.y); c.rotate(K.angle);
    const x0 = -S / 2, y0 = -S / 2;
    const note = (lift) => { // the outline; the bottom edge bows as it curls up
      c.beginPath();
      c.moveTo(x0, y0); c.lineTo(x0 + S, y0);
      c.lineTo(x0 + S + lift * 0.15, y0 + S - lift * 0.3);
      c.quadraticCurveTo(0, y0 + S + lift * 0.25, x0 - lift * 0.1, y0 + S - lift * 0.5);
      c.closePath();
    };
    // shadows: a tight one where it touches, and a soft one that spreads under the lifted bottom
    const shadow = (dx, dy, blur, alpha, grow) => {
      c.save(); c.filter = `blur(${blur}px)`; c.fillStyle = `rgba(0,0,0,${alpha})`;
      c.beginPath();
      c.moveTo(x0 + dx * 0.3, y0 + dy * 0.3); c.lineTo(x0 + S + dx * 0.3, y0 + dy * 0.3);
      c.lineTo(x0 + S + dx + grow, y0 + S + dy + grow);
      c.quadraticCurveTo(dx, y0 + S + dy + grow * 1.6, x0 + dx - grow * 0.4, y0 + S + dy + grow);
      c.closePath(); c.fill(); c.restore();
    };
    shadow(1.5, 2, 1.5, 0.5, 0);
    shadow(6, 9, 7, 0.45, curl);
    shadow(12, 18, 16, 0.3, curl * 1.6);

    c.save(); note(curl); c.clip();
    c.fillStyle = '#f2dc5d'; c.fillRect(x0 - 10, y0 - 10, S + 20, S + 20);
    for (let i = 0; i < 500; i++) { // paper fibres
      c.fillStyle = `rgba(${hash2(i, 3, 9) > 0.5 ? '255,250,210' : '150,120,20'},${0.04 + 0.06 * hash2(i, 4, 9)})`;
      c.fillRect(x0 + hash2(i, 5, 9) * S, y0 + hash2(i, 6, 9) * S, 0.5 + 1.5 * hash2(i, 7, 9), 0.5);
    }
    // the glue strip along the top is a touch darker and flatter
    c.fillStyle = 'rgba(140,110,10,0.10)'; c.fillRect(x0, y0, S, S * 0.16);
    // lit from the lamp at the top left; the curled bottom turns towards the light and brightens
    const lg = c.createLinearGradient(x0, y0, x0 + S, y0 + S);
    lg.addColorStop(0, 'rgba(255,250,220,0.18)'); lg.addColorStop(0.7, 'rgba(60,40,0,0.12)'); lg.addColorStop(1, 'rgba(40,25,0,0.3)');
    c.fillStyle = lg; c.fillRect(x0 - 10, y0 - 10, S + 20, S + 20);
    const cg = c.createLinearGradient(0, y0 + S * 0.7, 0, y0 + S + curl);
    cg.addColorStop(0, 'rgba(0,0,0,0)'); cg.addColorStop(0.6, 'rgba(70,45,0,0.18)'); cg.addColorStop(1, 'rgba(255,248,200,0.35)');
    c.fillStyle = cg; c.fillRect(x0 - 10, y0 + S * 0.7, S + 20, S * 0.3 + curl + 10);

    // handwriting: real pen strokes, not a font (see HAND below), so no two letters are alike
    const ink = 'rgba(16,16,34,0.86)';
    const title = penWrite(c, K.title, 0, y0 + S * 0.22, S * 0.0145, 11, ink);
    c.strokeStyle = 'rgba(16,16,34,0.8)'; c.lineWidth = S * 0.013; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-title / 2 - 3, y0 + S * 0.285); c.quadraticCurveTo(0, y0 + S * 0.305, title / 2 + 5, y0 + S * 0.27); c.stroke();
    penWrite(c, 'by', -S * 0.02, y0 + S * 0.43, S * 0.0135, 21, ink);
    const [first, ...rest] = K.name.split(' ');
    penWrite(c, first, -S * 0.03, y0 + S * 0.68, S * 0.022, 31, ink);
    if (rest.length) penWrite(c, rest.join(' '), S * 0.05, y0 + S * 0.92, S * 0.022, 41, ink);
    c.restore();

    // a faint lit rim along the curled bottom edge
    c.strokeStyle = 'rgba(255,250,215,0.5)'; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(x0 + S + curl * 0.15, y0 + S - curl * 0.3); c.quadraticCurveTo(0, y0 + S + curl * 0.25, x0 - curl * 0.1, y0 + S - curl * 0.5); c.stroke();
    c.restore();
  }

  // the brass cup hook the string hangs from (drawn over the string's loop)
  function drawHook(c) {
    const P = L.bottle.pivot;
    c.save();
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 2.6; c.filter = 'blur(1.5px)';
    c.beginPath(); c.moveTo(P.x + 4, P.y - 2); c.lineTo(P.x + 4, P.y + 4); c.arc(P.x + 7, P.y + 4, 3, Math.PI, 0, true); c.stroke();
    c.filter = 'none';
    for (const [col, wdt] of [['#4f370b', 2.6], ['#d9b55c', 1.6], ['#fff2c2', 0.5]]) {
      c.strokeStyle = col; c.lineWidth = wdt;
      c.beginPath(); c.moveTo(P.x, P.y - 8); c.lineTo(P.x, P.y); c.arc(P.x + 3, P.y, 3, Math.PI, 0, true); c.lineTo(P.x + 6, P.y - 2); c.stroke();
    }
    c.fillStyle = '#b98c2e'; c.beginPath(); c.ellipse(P.x, P.y - 8, 3, 1.2, 0, 0, Math.PI * 2); c.fill(); // its collar
    c.restore();
  }

  // the board's edge casts a shadow into the hole, over the top and left of the eye
  function paintHoleShade() {
    const cv = makeCanvas(SPEC.W, SPEC.H), c = cv.getContext('2d');
    c.save();
    holePath(c); c.clip();
    c.filter = 'blur(16px)';
    c.translate(11, 14);
    c.lineWidth = 56; c.strokeStyle = 'rgba(0,0,0,0.9)';
    holePath(c); c.stroke();
    c.restore();
    return cv;
  }

  // the camera: a soft vignette, applied over everything each frame
  function paintVignette() {
    const cv = makeCanvas(SPEC.W, SPEC.H), c = cv.getContext('2d');
    const g = c.createRadialGradient(560, 300, 250, 640, 360, 820);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = g; c.fillRect(0, 0, SPEC.W, SPEC.H);
    return cv;
  }

  /* ---------- the moving parts ---------- */
  function paintCrank(crank) {
    // a wooden ruler and a paint stirrer, joined with duct tape, weighted with a big hex nut
    const C = L.crank, o = crank.position;
    const left = C.x - C.left - o.x, right = C.x + C.counter.dx + C.counter.size / 2 - o.x;
    const top = C.y - 17 - o.y, bottom = C.y + C.down - o.y;
    const w = Math.max(-left, right) * 2, h = Math.max(-top, bottom) * 2;
    return makeSprite(w, h, (c) => {
      const ax = C.x - o.x, ay = C.y - o.y; // pivot, relative to the centre of mass
      // ruler: from the far left end to under the nut
      const rx0 = ax - C.left, rlen = C.left + C.counter.dx;
      c.drawImage(ART.birch, 10, 3, rlen, 10, rx0, ay - 5, rlen, 10);
      c.fillStyle = 'rgba(25,18,10,0.85)';
      for (let i = 0; i * 4 < rlen - 4; i++) {
        const tick = i % 10 === 0 ? 4.5 : i % 5 === 0 ? 3.2 : 2;
        c.fillRect(rx0 + 3 + i * 4, ay - 4.5, 0.55, tick);
      }
      c.font = '4px sans-serif'; c.textBaseline = 'top';
      for (let i = 1; i * 40 < rlen - 10; i++) c.fillText(String(i), rx0 + 3 + i * 40 - 1, ay - 0.3);
      edgeLight(c, rx0, ay - 5, rlen, 10);
      c.strokeStyle = 'rgba(30,15,5,0.5)'; c.lineWidth = 0.6; c.strokeRect(rx0, ay - 5, rlen, 10);
      // stir stick hanging down from the pivot, with a rounded end
      const sx = ax - 5, sy = ay - 4, sl = C.down + 4;
      c.save();
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 10, sy); c.lineTo(sx + 10, sy + sl - 5);
      c.quadraticCurveTo(sx + 10, sy + sl, sx + 5, sy + sl); c.quadraticCurveTo(sx, sy + sl, sx, sy + sl - 5); c.closePath();
      c.clip();
      c.save(); c.translate(sx + 10, sy); c.rotate(Math.PI / 2); c.drawImage(ART.birch, 70, 4, sl, 10, 0, 0, sl, 10); c.restore();
      const g = c.createLinearGradient(sx, 0, sx + 10, 0);
      g.addColorStop(0, 'rgba(30,15,5,0.3)'); g.addColorStop(0.1, 'rgba(255,244,222,0.55)'); g.addColorStop(0.3, 'rgba(255,244,222,0.05)');
      g.addColorStop(0.75, 'rgba(0,0,0,0.15)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
      c.fillStyle = g; c.fillRect(sx, sy, 10, sl);
      c.restore();
      // hex nut, seen from the side: three faces, each reflecting the room differently
      const nx = ax + C.counter.dx - C.counter.size / 2, ny = ay - C.counter.size / 2, ns = C.counter.size;
      const faces = [[0.28, ['#f4f6f7', '#c9cdcf', '#9aa0a4']], [0.44, ['#a9aeb2', '#6f757a', '#868b8f']], [0.28, ['#5e6367', '#33373a', '#4b5054']]];
      let fx = nx;
      faces.forEach(([fw, cols], i) => {
        const g2 = c.createLinearGradient(0, ny, 0, ny + ns);
        g2.addColorStop(0, cols[0]); g2.addColorStop(0.55, cols[1]); g2.addColorStop(1, cols[2]);
        c.fillStyle = g2; c.fillRect(fx, ny, ns * fw, ns);
        if (i) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(fx, ny, 0.6, ns); }
        fx += ns * fw;
      });
      for (let i = 0; i < 40; i++) { // machining marks
        c.fillStyle = `rgba(${hash2(i, 1, 4) > 0.5 ? '255,255,255' : '0,0,0'},0.08)`;
        c.fillRect(nx, ny + hash2(i, 2, 4) * ns, ns, 0.4);
      }
      c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(nx, ny, ns, 1);      // chamfer catching the lamp
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(nx, ny + ns - 1.4, ns, 1.4);
      // duct tape wrapped around the joint, and over the nut
      const tape = (tx, ty, tw, th) => {
        c.save();
        c.beginPath(); c.moveTo(tx, ty);
        for (let i = 0; i <= 6; i++) c.lineTo(tx + tw * i / 6, ty + (i % 2 ? 1 : 0));
        c.lineTo(tx + tw, ty + th);
        for (let i = 6; i >= 0; i--) c.lineTo(tx + tw * i / 6, ty + th - (i % 2 ? 1 : 0));
        c.closePath(); c.clip();
        const g3 = c.createLinearGradient(0, ty, 0, ty + th);
        g3.addColorStop(0, '#d7dadb'); g3.addColorStop(0.2, '#a9adaf'); g3.addColorStop(0.6, '#8d9193'); g3.addColorStop(1, '#55595b');
        c.fillStyle = g3; c.fillRect(tx, ty, tw, th);
        c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 0.4; // the cloth weave and creases
        for (let i = 0; i < tw; i += 1.3) { c.beginPath(); c.moveTo(tx + i, ty); c.lineTo(tx + i + 2, ty + th); c.stroke(); }
        c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(tx + tw * 0.3, ty); c.lineTo(tx + tw * 0.45, ty + th); c.stroke();
        c.restore();
      };
      tape(ax - 9, ay - 8, 18, 17);
      tape(nx - 7, ay - 7, 10, 14);
      // a little wooden stop glued to the ruler
      c.drawImage(ART.pine, 300, 12, 8, 12, C.lip - o.x - 4, ay - 17, 8, 12);
      edgeLight(c, C.lip - o.x - 4, ay - 17, 8, 12);
      c.strokeStyle = 'rgba(30,15,5,0.5)'; c.lineWidth = 0.6; c.strokeRect(C.lip - o.x - 4, ay - 17, 8, 12);
    });
  }

  function paintBlock(i, h) {
    const D = { w: L.domino.w, h: h || L.domino.h };
    return makeSprite(D.w, D.h, (c) => {
      c.save();
      c.beginPath(); c.roundRect(-D.w / 2, -D.h / 2, D.w, D.h, 1.6); c.clip();
      c.rotate(Math.PI / 2); // grain runs the long way
      const sx = Math.floor(hash2(i, 1, 5) * (ART.block.width - D.h - 1)), sy = Math.floor(hash2(i, 2, 5) * (ART.block.height - D.w - 1));
      c.drawImage(ART.block, sx, sy, D.h, D.w, -D.h / 2, -D.w / 2, D.h, D.w);
      c.rotate(-Math.PI / 2);
      c.fillStyle = `rgba(${hash2(i, 3, 5) > 0.5 ? '255,230,190' : '60,30,10'},${0.05 + 0.1 * hash2(i, 4, 5)})`; // no two blocks the same
      c.fillRect(-D.w / 2, -D.h / 2, D.w, D.h);
      // rounded sanded edges: lit on the left, rolling into shade on the right
      const g = c.createLinearGradient(-D.w / 2, 0, D.w / 2, 0);
      g.addColorStop(0, 'rgba(30,15,5,0.3)'); g.addColorStop(0.1, 'rgba(255,244,222,0.55)'); g.addColorStop(0.3, 'rgba(255,244,222,0.05)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.1)'); g.addColorStop(1, 'rgba(0,0,0,0.6)');
      c.fillStyle = g; c.fillRect(-D.w / 2, -D.h / 2, D.w, D.h);
      c.fillStyle = 'rgba(255,230,190,0.35)'; c.fillRect(-D.w / 2, -D.h / 2, D.w, 1.4); // top end grain catching the light
      c.fillStyle = 'rgba(50,25,8,0.45)'; c.fillRect(-D.w / 2, D.h / 2 - 2, D.w, 2);
      c.restore();
      c.strokeStyle = 'rgba(30,15,5,0.55)'; c.lineWidth = 0.6;
      c.beginPath(); c.roundRect(-D.w / 2, -D.h / 2, D.w, D.h, 1.6); c.stroke();
    });
  }

  function paintBottle() {
    // a white plastic eye-drop bottle, hung upside down: nozzle at the bottom, label upside down
    // Designed at 30 x 70 and drawn scaled up to the real bottle's size, so it stays sharp.
    const len = 70, P = { bulbW: 30 }, S = L.bottle.len / len;
    const cv = makeCanvas(Math.ceil(64 * S), Math.ceil((len + 24) * S)), c = cv.getContext('2d');
    c.translate(32 * S, (len + 10) * S); // origin at the nozzle tip
    c.scale(S, S);
    const hw = P.bulbW / 2;
    const outline = () => {
      c.beginPath();
      c.moveTo(-4.5, -16); c.bezierCurveTo(-hw, -20, -hw, -26, -hw, -30);
      c.lineTo(-hw, -len + 3); c.quadraticCurveTo(-hw, -len, -hw + 3, -len);
      c.lineTo(hw - 3, -len); c.quadraticCurveTo(hw, -len, hw, -len + 3);
      c.lineTo(hw, -30); c.bezierCurveTo(hw, -26, hw, -20, 4.5, -16);
      c.closePath();
    };
    // translucent white plastic: light passes through the middle, the edges look thicker and greyer
    const plastic = (r) => {
      const g = c.createLinearGradient(-r, 0, r, 0);
      g.addColorStop(0, 'rgba(120,124,126,0.95)'); g.addColorStop(0.12, 'rgba(214,217,216,0.96)');
      g.addColorStop(0.3, 'rgba(248,248,245,0.93)'); g.addColorStop(0.6, 'rgba(236,237,233,0.92)');
      g.addColorStop(0.88, 'rgba(178,182,181,0.95)'); g.addColorStop(1, 'rgba(96,100,102,0.97)');
      return g;
    };
    c.fillStyle = plastic(hw); outline(); c.fill();
    c.save(); outline(); c.clip();
    // the liquid inside shows through, settled down by the nozzle
    c.fillStyle = 'rgba(140,182,210,0.2)'; c.fillRect(-hw, -44, P.bulbW, 30);
    c.fillStyle = 'rgba(110,150,180,0.4)'; c.fillRect(-hw, -44.5, P.bulbW, 0.8);
    // label, printed for a bottle standing on its base, so it reads upside down here
    c.fillStyle = '#fafaf7'; c.fillRect(-hw, -62, P.bulbW, 26);
    c.fillStyle = '#1b6896'; c.fillRect(-hw, -62, P.bulbW, 7);
    c.fillStyle = '#5ab5d8'; c.fillRect(-hw, -55, P.bulbW, 1.1);
    c.save(); c.rotate(Math.PI);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffffff'; c.font = 'bold 4.2px sans-serif'; c.fillText('LUBRICANT', 0, 58.5);
    c.fillStyle = '#1b4a68'; c.font = 'bold 6px sans-serif'; c.fillText('EYE', 0, 49); c.fillText('DROPS', 0, 43.5);
    c.font = '3.4px sans-serif'; c.fillStyle = '#4a5a64'; c.fillText('15 mL · sterile', 0, 38.6);
    c.restore();
    // cylinder shading over everything, so the label wraps around, plus a glossy vertical highlight
    const g = c.createLinearGradient(-hw, 0, hw, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.42)'); g.addColorStop(0.18, 'rgba(0,0,0,0.05)'); g.addColorStop(0.26, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.31, 'rgba(255,255,255,0.08)'); g.addColorStop(0.7, 'rgba(0,0,0,0.06)'); g.addColorStop(0.9, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = g; c.fillRect(-hw, -len, P.bulbW, len);
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(-0.3, -len, 0.6, len); // mould seam
    c.restore();
    c.strokeStyle = 'rgba(50,52,54,0.5)'; c.lineWidth = 0.6; outline(); c.stroke();
    // the base (pointing up), with its moulded ring
    c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(-hw + 3, -len + 0.3, P.bulbW - 6, 0.9);
    // ribbed collar and the nozzle
    c.fillStyle = plastic(6); c.fillRect(-6, -20, 12, 5);
    c.fillStyle = 'rgba(0,0,0,0.2)'; for (let i = -5; i < 6; i += 1.6) c.fillRect(i, -20, 0.6, 5);
    c.fillStyle = plastic(4.5);
    c.beginPath(); c.moveTo(-4.5, -15); c.lineTo(4.5, -15); c.lineTo(1.4, -0.6); c.quadraticCurveTo(0, 0.6, -1.4, -0.6); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(50,52,54,0.45)'; c.lineWidth = 0.5; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(-2.6, -14, 0.8, 11);
    // a band of masking tape round the base, where the string is tied on
    c.save();
    c.beginPath(); c.rect(-hw - 0.6, -len - 0.5, P.bulbW + 1.2, 8); c.clip();
    c.fillStyle = 'rgba(226,208,160,0.93)'; c.fillRect(-hw - 1, -len - 1, P.bulbW + 2, 10);
    for (let i = 0; i < 40; i++) { // the crinkled paper texture
      c.fillStyle = `rgba(${hash2(i, 1, 4) > 0.5 ? '255,250,230' : '120,100,60'},${0.1 + 0.1 * hash2(i, 2, 4)})`;
      c.fillRect(-hw + hash2(i, 3, 4) * P.bulbW, -len + hash2(i, 4, 4) * 7.5, 0.5 + hash2(i, 5, 4) * 2, 0.4);
    }
    const tg = c.createLinearGradient(-hw, 0, hw, 0);
    tg.addColorStop(0, 'rgba(0,0,0,0.4)'); tg.addColorStop(0.25, 'rgba(255,255,255,0.15)'); tg.addColorStop(0.7, 'rgba(0,0,0,0.05)'); tg.addColorStop(1, 'rgba(0,0,0,0.45)');
    c.fillStyle = tg; c.fillRect(-hw - 1, -len - 1, P.bulbW + 2, 10);
    c.restore();
    c.strokeStyle = 'rgba(120,96,50,0.6)'; c.lineWidth = 0.4;
    c.beginPath(); c.moveTo(-hw + 0.5, -len + 7.5); c.lineTo(-hw + 9, -len + 7.2); c.lineTo(-hw + 11, -len + 8.4); c.lineTo(hw - 0.5, -len + 7.6); c.stroke(); // torn edge
    // the twine knotted round the tape
    c.strokeStyle = '#7a5a34'; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(-hw - 0.4, -len + 4); c.quadraticCurveTo(0, -len + 5.2, hw + 0.4, -len + 4); c.stroke();
    c.fillStyle = '#6a4c2a'; c.beginPath(); c.ellipse(0, -len + 3, 2, 1.6, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(230,200,150,0.5)'; c.lineWidth = 0.35;
    for (let x = -hw; x < hw; x += 1.6) { c.beginPath(); c.moveTo(x, -len + 3.6); c.lineTo(x + 0.8, -len + 4.6); c.stroke(); }
    return { cv, sh: withShadows(cv), ox: 32 * S, oy: (len + 10) * S, len: len * S };
  }

  // a clear drop of liquid: it refracts the dark board, so it shows a dark rim, a bright core and a glint
  function drawDrop(c, x, y, r, stretch) {
    const ry = r * stretch;
    c.save();
    c.beginPath();
    c.moveTo(x, y - ry * 1.5);
    c.bezierCurveTo(x + r * 0.5, y - ry * 0.7, x + r, y - ry * 0.2, x + r, y + ry * 0.15);
    c.arc(x, y + ry * 0.15, r, 0, Math.PI);
    c.bezierCurveTo(x - r, y - ry * 0.2, x - r * 0.5, y - ry * 0.7, x, y - ry * 1.5);
    c.closePath();
    const g = c.createRadialGradient(x + r * 0.15, y + ry * 0.35, 0, x, y, r * 1.7);
    g.addColorStop(0, 'rgba(255,245,225,0.75)'); g.addColorStop(0.35, 'rgba(170,200,215,0.35)'); g.addColorStop(0.8, 'rgba(25,30,35,0.7)'); g.addColorStop(1, 'rgba(10,12,15,0.9)');
    c.fillStyle = g; c.fill();
    c.fillStyle = 'rgba(255,255,255,0.97)';
    c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.15, r * 0.22, r * 0.32, -0.4, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  // a length of garden twine: a dark core with a lighter twist running along it
  function drawTwine(c, x1, y1, x2, y2, shadow) {
    c.save();
    c.lineCap = 'round';
    if (shadow) {
      c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1.6; c.filter = 'blur(2.5px)';
      c.beginPath(); c.moveTo(x1 + shadow.dx, y1 + shadow.dy); c.lineTo(x2 + shadow.dx, y2 + shadow.dy); c.stroke();
      c.restore();
      return;
    }
    c.strokeStyle = '#5c4126'; c.lineWidth = 1.7;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.strokeStyle = '#b8935c'; c.lineWidth = 0.8; c.setLineDash([1.6, 1.4]);
    c.beginPath(); c.moveTo(x1 - 0.3, y1 - 0.3); c.lineTo(x2 - 0.3, y2 - 0.3); c.stroke();
    c.restore();
  }

  const SFX = {
    knock: 'assets/eye/knock.wav',   // the ball on the pine strips
    clacks: ['assets/eye/clack1.wav', 'assets/eye/clack2.wav', 'assets/eye/clack3.wav'], // blocks toppling
    creak: 'assets/eye/creak.wav',   // the post straining under the bottle
    whoosh: 'assets/eye/whoosh.wav', // the bottle swinging down
    squish: 'assets/eye/squish.wav', // the bottle slamming into the peg
    drip: 'assets/eye/drip.wav',     // the drop landing in the eye
    blink: 'assets/eye/blink.wav',   // the slow, relieved blink
  };

  registerScene({
    name: 'eye',
    seed: 1,
    voice: 'thunk',
    // sound effects, made for this scene (wood, air, plastic and water modelled in code)
    samples: Object.values(SFX).flat(),
    pipe: { line: '#c8d6dc', weight: 3 },
    ball: { outline: '#5e1b08', rim: false },

    preload() {
      paintMaterials(); // the slow per-pixel work, done once before the show starts
    },

    build(M) {
      // ---- per-run state, reset on every restart ----
      this.gx = 0;
      this.gy = 0;
      this.pupil = 0.155;
      this.startle = 0;      // jumps when the ball hits something hard; widens the pupil
      this.squeezeAt = null; // frame the bottle hit the stop peg
      this.dropAt = null;    // frame the drop reached the eye
      this.drop = null;
      this.splash = [];      // droplets thrown up when the drop lands
      this.clacked = new Set();
      this.creaked = false;  // the post has started to strain
      this.blinked = false;  // the relieved blink has been heard

      // ---- the ball's route ----
      this.ramps = L.ramps.map((r) => M.wall(...r, { label: 'ramp' }));
      const w = L.leftWall;
      const b = L.bumper;
      this.walls = [M.wall(w.x, w.top, w.x, w.bottom, { label: 'wall' }), M.wall(b.x, b.top, b.x, b.bottom, { label: 'wall' })];

      // ---- 1. the bell crank ----
      const C = L.crank;
      const arm = Bodies.rectangle(C.x - C.left / 2, C.y, C.left, 10, { density: 0.001 });
      const hang = Bodies.rectangle(C.x, C.y + C.down / 2, 10, C.down, { density: 0.001 });
      const counter = Bodies.rectangle(C.x + C.counter.dx, C.y, C.counter.size, C.counter.size, { density: C.counter.density });
      const lip = Bodies.rectangle(C.lip, C.y - 11, 8, 12, { density: 0.001 }); // keeps the ball out on the long arm
      this.crank = Body.create({ parts: [arm, hang, counter, lip], label: 'crank', friction: 0.3, frictionAir: 0.01 });
      M.add(this.crank);
      M.pin(this.crank, C.x, C.y);
      this.pegs = [L.crankRest, L.crankStop].map((p) =>
        M.add(Bodies.circle(p.x, p.y, p.r, { isStatic: true, label: 'peg' }))
      );

      // ---- 2. dominoes (wooden blocks) on a shelf ----
      const S = L.shelf, D = L.domino;
      this.shelf = M.wall(S.x1, S.y, S.x2, S.y, { label: 'shelf', friction: 1, frictionStatic: 2 });
      const shelfTop = S.y - 6;
      this.dominoes = [];
      this.ridges = [];
      for (let i = 0; i < D.count; i++) {
        const d = Bodies.rectangle(D.first + i * D.gap, shelfTop - D.h / 2, D.w, D.h, {
          density: 0.001, friction: 0.02, frictionStatic: 0, frictionAir: 0, restitution: 0, label: 'domino',
        });
        // a small pin on the shelf in front of each block: it pivots on it instead of sliding
        this.ridges.push(M.add(Bodies.rectangle(D.first + i * D.gap + D.w / 2 + 2, shelfTop - 2, 4, 4, { isStatic: true, label: 'ridge' })));
        // Matter makes bodies 4x harder to turn than real ones, for stability. Real dominoes need
        // their true rotational inertia (m(w² + h²)/12) to topple at a believable speed.
        Body.setInertia(d, d.mass * (D.w * D.w + D.h * D.h) / 12);
        d.art = i; // which painted block it uses
        this.dominoes.push(M.add(d));
      }

      // ---- 3 + 4. the bottle on its string, propped up high by the post ----
      // Two strings run in a V from the hook to the two corners of the bottle's base. A triangle
      // can't change shape, so the bottle swings as one stiff pendulum. It starts swung up to the right.
      const B = L.bottle, BP = B.pivot;
      const phi = B.start * Math.PI / 180;
      const filter = { category: 0x0010, mask: 0x0020 }; // swings in front of everything but the post and the stop
      this.bottle = Bodies.rectangle(BP.x, BP.y + B.string + B.len / 2, B.w, B.len, {
        density: B.density, label: 'bottle', friction: 0.6, frictionAir: 0.002, restitution: 0.05,
        collisionFilter: filter,
      });
      this.bottleBody = this.bottle;
      Body.rotate(this.bottle, -phi, { x: BP.x, y: BP.y });
      // Where the post must reach: the underside of the raised bottle, straight above the post.
      const u = { x: Math.sin(phi), y: Math.cos(phi) }, n = { x: -Math.cos(phi), y: Math.sin(phi) };
      const base = { x: BP.x + u.x * B.string, y: BP.y + u.y * B.string };
      const postX = D.first + D.count * D.gap;
      const along = (postX - base.x - n.x * B.w / 2) / u.x;
      const postH = shelfTop - (base.y + u.y * along + n.y * B.w / 2) - 0.5;
      this.post = Bodies.rectangle(postX, shelfTop - postH / 2, L.post.w, postH, {
        density: 0.001, friction: 0.02, frictionStatic: 0, frictionAir: 0, restitution: 0, label: 'post',
        collisionFilter: { category: 0x0020, mask: 0xFFFFFFFF },
      });
      Body.setInertia(this.post, this.post.mass * (L.post.w ** 2 + postH ** 2) / 12);
      this.post.h = postH;
      this.ridges.push(M.add(Bodies.rectangle(postX + L.post.w / 2 + 2, shelfTop - 2, 4, 4, { isStatic: true, label: 'ridge' })));
      M.add(this.post);
      M.add(this.bottle);
      this.strings = [-1, 1].map((side) => {
        const local = { x: side * B.w / 2, y: -B.len / 2 }, a = this.bottle.angle;
        const pointB = { x: local.x * Math.cos(a) - local.y * Math.sin(a), y: local.x * Math.sin(a) + local.y * Math.cos(a) };
        const p = this.bottle.position;
        return M.add(Constraint.create({
          pointA: { x: BP.x, y: BP.y }, bodyB: this.bottle, pointB,
          length: Math.hypot(p.x + pointB.x - BP.x, p.y + pointB.y - BP.y), stiffness: 1,
        }));
      });
      this.stop = M.add(Bodies.circle(B.stop.x, B.stop.y, B.stop.r, {
        isStatic: true, label: 'stop', collisionFilter: { category: 0x0020, mask: 0xFFFFFFFF },
      }));
      this.releasedAt = null; // frame the post fell away and the swing began

      // Mechanism-to-mechanism contacts (the template's hit() only reports the ball's).
      Events.on(M.engine, 'collisionStart', (ev) => {
        for (const pair of ev.pairs) {
          const a = pair.bodyA.parent || pair.bodyA, b = pair.bodyB.parent || pair.bodyB;
          const has = (label) => a.label === label || b.label === label;
          // each block clacks into the next, a little higher each time
          if (has('domino') && (a.label === b.label || has('post'))) {
            const key = Math.min(a.id, b.id) + ':' + Math.max(a.id, b.id);
            if (!this.clacked.has(key)) {
              this.clacked.add(key);
              M.note(64 + this.clacked.size * 2, 0.1, 'thunk');
              // three slightly different clacks, taken in turn, so the run doesn't sound like a loop
              M.sample(SFX.clacks[this.clacked.size % 3], 0.32 + 0.08 * hash2(this.clacked.size, 1, 6));            }
          }
          if (has('bottle') && has('stop') && this.squeezeAt === null) {
            this.squeezeAt = M.frame;
            M.sample(SFX.squish, 0.75);
            M.note(40, 0.45, 'thunk');
            // the knock squeezes one drop out of the nozzle
            const tip = this.nozzle(4);
            this.drop = M.add(Bodies.circle(tip.x, tip.y, 5, {
              label: 'drop', frictionAir: 0, collisionFilter: { category: 0x0008, mask: 0 },
            }));
            Body.setVelocity(this.drop, { x: 0, y: 2 });
          }
        }
      });

      // compose the fixed parts once; they are kept for every restart after
      paintMaterials();
      if (!ART.static) {
        ART.static = paintStatic(this);
        ART.holeShade = paintHoleShade();
        ART.vignette = paintVignette();
        ART.crank = paintCrank(this.crank);
        ART.blocks = this.dominoes.map((d, i) => paintBlock(i));
        ART.post = paintBlock(D.count, postH);
        ART.bottle = paintBottle();
        ART.ballShadow = makeSprite(SPEC.BALL_R * 2, SPEC.BALL_R * 2, (c) => {
          c.fillStyle = '#000'; c.beginPath(); c.arc(0, 0, SPEC.BALL_R, 0, Math.PI * 2); c.fill();
        });
      }
    },

    // a point on the bottle's axis, measured from its middle (+ towards the nozzle)
    axisPoint(d) {
      const p = this.bottleBody.position, a = this.bottle.angle;
      return { x: p.x - d * Math.sin(a), y: p.y + d * Math.cos(a) };
    },
    nozzle(extra = 0) { return this.axisPoint(L.bottle.len / 2 + extra); },

    hit(M, h) {
      const power = constrain(h.speed / 10, 0.15, 1);
      M.note(h.label === 'crank' ? 64 : 48, 0.15 + 0.25 * power, 'thunk');
      M.sample(SFX.knock, 0.2 + 0.55 * power); // a hard landing knocks louder than a light touch      this.startle = Math.max(this.startle, power);
    },

    draw(M) {
      const dt = 1 / SPEC.FPS;
      const t = M.seconds;
      const c = drawingContext;
      const E = L.eye, G = L.gaze;

      // ---- the post has tipped far enough to let the bottle go ----
      if (!this.creaked && this.post.angle > 0.03) { // the bottle's weight leans back on it
        this.creaked = true;
        M.sample(SFX.creak, 0.45);
      }
      if (this.releasedAt === null && this.post.angle > 0.25) {
        this.releasedAt = M.frame;
        M.sample(SFX.whoosh, 0.6);
      }

      // ---- the drop falls; when it reaches the eye's surface it is gone, and the eye reacts ----
      const surfaceY = E.y - 0.1 * E.scale;
      if (this.drop && this.drop.position.y >= surfaceY) {
        this.dropX = this.drop.position.x;
        Composite.remove(M.world, this.drop);
        this.drop = null;
        this.dropAt = M.frame;
        M.sample(SFX.drip, 0.7);
        M.note(84, 0.35, 'bell');
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI / 2 + (i - 3) * 0.42;
          const sp = 2.2 + 1.4 * hash2(i, 5, 2);
          this.splash.push({ x: this.dropX, y: surfaceY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 1 + 1.2 * hash2(i, 6, 2) });
        }
      }
      const sinceDrop = this.dropAt === null ? -1 : (M.frame - this.dropAt) / SPEC.FPS;
      const relief = sinceDrop < 0 ? 0 : 1 - Math.exp(-sinceDrop / 1.2); // 0 sore -> 1 soothed
      if (!this.blinked && sinceDrop >= 0.1) { this.blinked = true; M.sample(SFX.blink, 0.35); }
      // ---- where to look: the ball, except while the drop is coming ----
      let lookX = M.x, lookY = M.y;
      if (this.releasedAt !== null && this.squeezeAt === null) { // watching the bottle swing down
        lookX = this.bottleBody.position.x; lookY = this.bottleBody.position.y;
      } else if (this.squeezeAt !== null && sinceDrop < 0.4) {   // then the drop
        const tip = this.nozzle();
        lookX = this.drop ? this.drop.position.x : tip.x;
        lookY = this.drop ? this.drop.position.y : tip.y;
      }
      const dx = (lookX - E.x) / E.scale;
      const dy = (lookY - E.y) / E.scale;
      const wantX = G.maxX * dx / Math.hypot(dx, G.softX);
      const wantY = G.maxY * dy / Math.hypot(dy, G.softY);
      const k = 1 - Math.exp(-dt / G.follow);
      this.gx += (wantX - this.gx) * k;
      this.gy += (wantY - this.gy) * k;

      this.startle *= Math.exp(-dt / 0.5);
      const wantPupil = 0.155 + 0.07 * this.startle + 0.003 * Math.sin(t * 0.73);
      this.pupil += (wantPupil - this.pupil) * (1 - Math.exp(-dt / 0.12));

      // ---- lids: squinting and blinking while sore; one long blink when the drop lands ----
      let blink = 0.16 * (1 - relief); // the sore eye squints
      if (sinceDrop < 0) {
        for (const s of [1.4, 2.9, 4.1, 5.0, 5.9]) blink = Math.max(blink, blinkCurve(t, s, 0.07, 0.18));
      } else {
        blink = Math.max(blink, blinkCurve(sinceDrop, 0.05, 0.12, 0.45));
      }

      // ---- 1. the face behind the board: skin, then the eye ----
      background(0);
      c.drawImage(ART.skin.cv, ART.skin.x0, ART.skin.y0);
      const gx = this.gx + 0.0018 * Math.sin(t * 2.3), gy = this.gy + 0.0012 * Math.sin(t * 1.9);
      let ripple = null;
      if (sinceDrop >= 0 && sinceDrop < 0.8) {
        ripple = {
          x: (this.dropX - E.x) / E.scale - gx, y: (surfaceY - E.y) / E.scale - gy,
          r: 0.02 + 0.22 * sinceDrop, a: 0.7 * (1 - sinceDrop / 0.8),
        };
      }
      EYE.draw(c, {
        x: E.x, y: E.y, scale: E.scale, gx, gy, blink,
        pupil: Math.max(0.10, Math.min(0.29, this.pupil)),
        flush: 0.85 * (1 - relief),
        wet: relief, ripple,
      });
      c.drawImage(ART.holeShade, 0, 0);

      // ---- 2. the board and its fixed parts ----
      c.drawImage(ART.static, 0, 0);

      // ---- 3. moving parts: both shadow layers first, then the parts ----
      const parts = [
        [ART.crank, this.crank],
        ...this.dominoes.map((d) => [ART.blocks[d.art], d]),
        [ART.post, this.post],
      ];
      for (const layer of [1, 0]) for (const [spr, body] of parts) drawSprite(c, spr, body.position.x, body.position.y, body.angle, layer);
      for (const [spr, body] of parts) drawSprite(c, spr, body.position.x, body.position.y, body.angle, null);
      // the bolt the lever turns on, with a washer
      c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.arc(L.crank.x + 1.5, L.crank.y + 2, 9, 0, Math.PI * 2); c.fill();
      const wsh = c.createRadialGradient(L.crank.x - 3, L.crank.y - 3, 0, L.crank.x, L.crank.y, 9);
      wsh.addColorStop(0, '#f4f4f2'); wsh.addColorStop(0.6, '#9a9c9c'); wsh.addColorStop(1, '#4a4c4c');
      c.fillStyle = wsh; c.beginPath(); c.arc(L.crank.x, L.crank.y, 8.5, 0, Math.PI * 2); c.fill();
      screw(c, L.crank.x, L.crank.y, 5, 4, false);

      // ---- 4. the bottle on its string. It is further from the board than the blocks, so its
      //      shadow falls further away and softer. It squashes flat for a moment on the peg. ----
      let squash = 0;
      if (this.squeezeAt !== null) {
        const f = M.frame - this.squeezeAt;
        squash = 0.02 + 0.11 * Math.exp(-f / 4) * (f < 2 ? f / 2 : 1);
      }
      const BA = ART.bottle, ang = this.bottle.angle, bp = this.bottleBody.position;
      const hook = { x: L.bottle.pivot.x + 3, y: L.bottle.pivot.y + 3 };
      const ends = this.strings.map((s) => ({ x: bp.x + s.pointB.x, y: bp.y + s.pointB.y }));
      const far = (o) => ({ dx: o.dx * 1.7, dy: o.dy * 1.7 });
      for (const e of ends) drawTwine(c, hook.x, hook.y, e.x, e.y, far(SHADOWS[1]));
      for (const layer of [1, 0, null]) {
        const off = layer === null ? { dx: 0, dy: 0 } : far(SHADOWS[layer]);
        c.save();
        c.translate(bp.x + off.dx, bp.y + off.dy);
        c.rotate(ang);
        c.scale(1 - squash, 1 + squash * 0.35); // pressed in from the side
        c.translate(0, L.bottle.len / 2);         // the sprite's origin is the nozzle tip
        c.drawImage(layer === null ? BA.cv : BA.sh[layer], -BA.ox, -BA.oy);
        c.restore();
      }
      for (const e of ends) drawTwine(c, hook.x, hook.y, e.x, e.y, null);
      drawHook(c);
      // after the squeeze a little bead is left hanging from the nozzle
      if (this.squeezeAt !== null && M.frame - this.squeezeAt > 12) {
        const tip = this.nozzle(2);
        drawDrop(c, tip.x, tip.y, Math.min(2, (M.frame - this.squeezeAt - 12) * 0.08), 1);
      }      if (this.drop) {
        const v = Math.max(1, this.drop.velocity.y);
        drawDrop(c, this.drop.position.x, this.drop.position.y, 4.2, Math.min(1.8, 1 + v * 0.06));
      }
      // tiny droplets thrown up off the eye
      for (const s of this.splash) { s.vy += 0.35; s.x += s.vx; s.y += s.vy; }
      this.splash = this.splash.filter((s) => s.y < surfaceY + 30);
      for (const s of this.splash) drawDrop(c, s.x, s.y, s.r, 1);

      // ---- 5. the ball's own shadow on the board (the template draws the ball on top) ----
      if (M.ballVisible && M.state !== 'done') {
        for (const layer of [1, 0]) drawSprite(c, ART.ballShadow, M.x, M.y, 0, layer);
      }
    },

    // clear plastic tubing in place of the template's line pipes, at exactly the same place,
    // then the camera's vignette and film grain over the whole frame
    drawPipes(M) {
      const c = drawingContext, S = SPEC, r = 26;
      const xl = S.LIFT_X - r, xr = S.LIFT_X + r, top = S.ENTRY_Y - r, bot = S.ENTRY_Y + r;
      c.save();
      c.fillStyle = 'rgba(190,215,228,0.07)';
      c.fillRect(-10, top, S.PIPE_LIP + 10, r * 2);
      c.beginPath(); c.moveTo(xl, S.CATCH.y); c.lineTo(xl, top); c.lineTo(S.W, top); c.lineTo(S.W, bot);
      c.lineTo(xr, bot); c.lineTo(xr, S.H); c.lineTo(xl, S.H); c.closePath(); c.fill();
      const wall = (pts) => {
        for (const [col, wdt] of [['rgba(0,0,0,0.5)', 4.5], ['rgba(215,232,240,0.55)', 2], ['rgba(255,255,255,0.7)', 0.6]]) {
          c.strokeStyle = col; c.lineWidth = wdt; c.lineJoin = 'round';
          c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
        }
      };
      wall([[-10, top], [S.PIPE_LIP, top]]);
      wall([[-10, bot], [S.PIPE_LIP, bot]]);
      wall([[xl, S.CATCH.y], [xl, top], [S.W + 5, top]]);
      wall([[xr, S.H + 5], [xr, bot], [S.W + 5, bot]]);
      c.strokeStyle = 'rgba(255,255,255,0.32)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, top + 6); c.lineTo(S.PIPE_LIP - 4, top + 6); c.stroke();
      c.beginPath(); c.moveTo(xl + 7, S.CATCH.y - 10); c.lineTo(xl + 7, top + 10); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 6;
      c.beginPath(); c.moveTo(xr - 10, S.H); c.lineTo(xr - 10, bot + 8); c.stroke();
      c.fillStyle = 'rgba(225,240,248,0.55)';
      c.fillRect(S.PIPE_LIP - 3, top - 4, 4, 8); c.fillRect(S.PIPE_LIP - 3, bot - 4, 4, 8);
      c.fillRect(xl - 4, S.CATCH.y - 2, 8, 4);
      for (const y of [250, 470]) {
        brushed(c, xl - 6, y, xr - xl + 12, 8, y);
        screw(c, xl - 2, y + 4, 2.2, y, false); screw(c, xr + 2, y + 4, 2.2, y + 1, false);
      }
      c.save(); c.translate(22, top - 8); c.rotate(Math.PI / 2); brushed(c, 0, 0, r * 2 + 16, 8, 3); c.restore();
      screw(c, 18, top - 4, 2.2, 7, false); screw(c, 18, bot + 4, 2.2, 8, false);
      // the camera
      c.drawImage(ART.vignette, 0, 0);
      c.globalCompositeOperation = 'overlay';
      c.globalAlpha = 0.09;
      c.fillStyle = c.createPattern(ART.grain, 'repeat');
      c.translate((M.frame * 73) % 256, (M.frame * 151) % 256); // fresh grain each frame, the same on every run
      c.fillRect(-256, -256, S.W + 512, S.H + 512);
      c.restore();
    },
  });
}
