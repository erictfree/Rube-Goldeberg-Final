/* DUNGEON — Luna Hernandez — "The Vault Opens"
 * The ball wakes a magic rune and a stone knight; a cannon, a mace, a counterweight, a see-saw, gears and a drawbridge
 * each set off the next, a trap gate stops the knight, and the vault opens.
 */
{
  // layout: every number you are likely to tune, in one place
  const L = {
    rampA: [30, 168, 600, 246], // from the pipe, down to the right
    rune: { x: 260, y: 176, r: 20 }, // magic trigger, sits on ramp A
    rampB: [880, 350, 140, 392], // back to the left, very gentle
    buffer: [890, 236, 890, 356], // stone buffer that turns the ball around at the end of B
    wallL: [8, 392, 8, 600],
    // the trap on the bottom ramp: a raised drop-gate at x, and a pressure plate a little further on that drops it
    trap: { x: 400, w: 20, h: 96, rest: 549, plate: 470 },
    // the flipper ramp where the ball drops off ramp B: it starts tipped into a dead-end corner and the gears flip it
    diverter: { x: 100, y: 480, len: 160, a0: -0.28, a1: 0.11 },
    rampC1: [20, 596, 540, 622.6], // long, shallow run down to the pit...
    rampC2: [640, 627.7, 880, 640], // ...and the far side of it, leading to the vault
    bridge: { hx: 544, hy: 622.8, len: 100, up: -1.4835 }, // drawbridge: hinge point, length, angle while raised (about 85 degrees)
    pit: { x1: 540, x2: 642, top: 632, bottom: 690 },
    floor: [880, 640, 1000, 640], // flat floor in front of the vault
    rampD: [1000, 640, 1190, 704], // down into the catch
    shelfC: [575, 62, 700, 62], // the stone shelf the cannon stands on
    cannon: { x: 630, y: 34, len: 56, speed: 11 }, // barrel pivot, barrel length, muzzle speed
    mace: { px: 935, py: 40, hx: 785, hy: 36, r: 24, density: 0.012 }, // pivot, where the head is held up
    shelf: [960, 226, 1020, 226], // the counterweight sits on this
    block: { x: 990, y: 190, w: 60, h: 60, density: 0.01 },
    beam: { px: 1040, py: 520, len: 260, th: 14, rest: -0.17 }, // see-saw: right end up at rest
    gate: { x: 911, w: 28, h: 92 }, // hangs from the beam's left end
    stop: [1120, 587, 1190, 587], // the beam's right end lands on this
    lip: [1195, 400, 1195, 592], // keeps the block on the beam
    bell: { x: 985, y: 612, r: 30 },
    chest: { x: 1135, y: 660, r: 30 },
    lever: { x: 868, y: 520, len: 40 }, // the trip lever the rising gate pulls
    hook: { x: 576, y: 503 }, // the hook the drawbridge's chain is caught on
    window: { x: 690, y: 150 },
    sparkFrames: 16, // how long the magic takes to travel from the rune to the cannon
    fuseFrames: 10, // how long the fuse burns before the cannon fires
    tripFrames: 18, // how long the pulse takes to run down the chain to the drawbridge hook
    torches: [[115, 300], [470, 130], [560, 285], [330, 485], [700, 470], [1080, 110], [1010, 330]],
  };

  // where the raised drawbridge's tip is
  const TIP = {
    x: L.bridge.hx + L.bridge.len * Math.cos(L.bridge.up),
    y: L.bridge.hy + L.bridge.len * Math.sin(L.bridge.up),
  };
  const MUZZLE = { x: L.cannon.x + L.cannon.len, y: L.cannon.y };
  /* the clockwork. A gear's pitch radius is GM x its teeth, so gears with the same module mesh.
   * The beam turns gear 1; gear 1 turns gear 2; gear 2 turns gear 3; a sprocket on gear 3 drives a long chain
   * to a small sprocket on the left, which turns a crank; the crank pushes the flipper ramp over. */
  const GM = 1.8;
  const GEAR = { g1: { n: 20 }, g2: { n: 8 }, g3: { n: 6 } };
  GEAR.g1.x = L.beam.px;
  GEAR.g1.y = L.beam.py;
  GEAR.g2.x = GEAR.g1.x;
  GEAR.g2.y = GEAR.g1.y - GM * (GEAR.g1.n + GEAR.g2.n);
  GEAR.g3.x = GEAR.g1.x;
  GEAR.g3.y = GEAR.g2.y - GM * (GEAR.g2.n + GEAR.g3.n);
  const SPR = { drive: { x: GEAR.g3.x, y: GEAR.g3.y, r: 14 }, left: { x: 186, y: 428, r: 10.5 } };
  const CRANK = { r: 24, phi0: -1.9 }; // crank arm length, and its angle when the beam is at rest
  const PINION = { x: 879, y: 556, n: 8 }; // meshes with the rack on the gate's left edge
  const RACK_PITCH = 2 * Math.PI * GM;
  const RACK_PHASE = 4.27; // lines the rack's teeth up with the pinion's at rest
  const PSI_RANGE = 0.6; // how far the beam turns, from rest to fully tipped
  // gear B turns the opposite way to gear A. This works out where B's teeth must start so they fit A's gaps.
  const meshPhase = (rotA, na, alpha, nb) => {
    const uA = ((((alpha - rotA) / ((2 * Math.PI) / na)) % 1) + 1) % 1;
    const uB = ((((0.5 - uA) % 1) + 1) % 1);
    return alpha + Math.PI - uB * ((2 * Math.PI) / nb);
  };
  // the closed loop the chain follows round the two sprockets (clockwise): a polyline with its length
  const CHAIN = (() => {
    const c1 = SPR.drive;
    const c2 = SPR.left;
    const dx = c1.x - c2.x;
    const dy = c1.y - c2.y;
    const d = Math.hypot(dx, dy);
    const base = Math.atan2(c2.y - c1.y, c2.x - c1.x); // from the drive sprocket towards the left one
    const delta = Math.asin((c1.r - c2.r) / d);
    // the two outer tangent lines: their normals; "top" is the one pointing up (negative y)
    let nt = base + Math.PI / 2 - delta;
    let nb = base - Math.PI / 2 + delta;
    if (Math.sin(nt) > Math.sin(nb)) [nt, nb] = [nb, nt];
    nt = Math.atan2(Math.sin(nt), Math.cos(nt));
    nb = Math.atan2(Math.sin(nb), Math.cos(nb));
    const pts = [];
    const at = (c, a) => ({ x: c.x + c.r * Math.cos(a), y: c.y + c.r * Math.sin(a) });
    pts.push(at(c2, nt)); // along the top run, left to right...
    pts.push(at(c1, nt));
    // ...clockwise round the drive sprocket (its right-hand side), from the top tangent to the bottom one...
    const sw1 = nb - nt;
    for (let i = 1; i <= 18; i++) pts.push(at(c1, nt + (sw1 * i) / 18));
    pts.push(at(c2, nb)); // ...back along the bottom run, then round the left sprocket (its left side)
    const sw2 = nt + Math.PI * 2 - nb;
    for (let i = 1; i < 12; i++) pts.push(at(c2, nb + (sw2 * i) / 12));
    const cum = [0];
    for (let i = 1; i <= pts.length; i++) {
      const p = pts[i - 1];
      const q = pts[i % pts.length];
      cum.push(cum[i - 1] + Math.hypot(q.x - p.x, q.y - p.y));
    }
    return { pts, cum, total: cum[cum.length - 1] };
  })();
  // a point a distance s along the chain loop, and which way the chain is heading there
  const chainAt = (s) => {
    const { pts, cum, total } = CHAIN;
    s = ((s % total) + total) % total;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const p = pts[(i - 1) % pts.length];
    const q = pts[i % pts.length];
    const t = (s - cum[i - 1]) / Math.max(0.0001, cum[i] - cum[i - 1]);
    return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, a: Math.atan2(q.y - p.y, q.x - p.x) };
  };

  // the stone knight's plinth, on ramp A: his feet rest on the slab here until the rune wakes him
  const KNIGHT_HOME = { x: 120, y: 174.2 };
  const KNIGHT_SPEED = 14; // pixels per frame when he runs (a bit slower than the ball on the steep parts)
  const KNIGHT_GAP = 220; // he never gets closer than this, measured along the ball's path
  const KNIGHT_SCALE = 1.4; // he is drawn bigger than life next to the little ball

  // curves the magic and the pulse follow (four points each)
  const GROOVE = [[L.rune.x, L.rune.y], [380, 92], [520, 30], [L.cannon.x - 18, L.cannon.y - 14]];
  const TRIP = [[L.lever.x, L.lever.y], [800, 508], [650, 548], [L.hook.x, L.hook.y]];
  const bez = (path, t) => {
    const [a, b, c, d] = path;
    const u = 1 - t;
    return {
      x: u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
      y: u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
    };
  };
  // puddles on the floor, and the drips that fall into them: [x, y of the slab above, puddle y, offset]
  const PUDDLES = [[300, 704, 130], [455, 708, 90], [1060, 712, 110]];
  const DRIPS = [[300, 617, 702, 0], [455, 624, 706, 41]];

  /* ================================================================== static art
   * Everything in this section is made once, when the page loads, and shared by every restart.
   * It uses its own seeded generator, so it looks the same every time. */
  const rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const h2 = (x, y, s) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // value noise; px and py are the lattice sizes it repeats at (0 = never repeats)
  const vn = (x, y, s, px = 0, py = 0) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const wx = (i) => (px ? ((i % px) + px) % px : i);
    const wy = (j) => (py ? ((j % py) + py) % py : j);
    const a = h2(wx(xi), wy(yi), s);
    const b = h2(wx(xi + 1), wy(yi), s);
    const c = h2(wx(xi), wy(yi + 1), s);
    const d = h2(wx(xi + 1), wy(yi + 1), s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x, y, s, o = 3) => {
    let t = 0;
    let a = 0.5;
    let f = 1;
    let n = 0;
    for (let i = 0; i < o; i++) {
      t += a * vn(x * f, y * f, s + i * 17);
      n += a;
      a *= 0.5;
      f *= 2.03;
    }
    return t / n;
  };
  // tileable version: u and v run 0..1 across the tile
  const fbmTile = (u, v, cells, s, o = 3, cellsY = cells) => {
    let t = 0;
    let a = 0.5;
    let n = 0;
    for (let i = 0; i < o; i++) {
      const cx = cells * (1 << i);
      const cy = cellsY * (1 << i);
      t += a * vn(u * cx, v * cy, s + i * 13, cx, cy);
      n += a;
      a *= 0.5;
    }
    return t / n;
  };
  const sstep = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  const ART = { ready: false, alb: null, nrm: null, tex: {} };

  // the wall: a colour map and a normal map (which way each bit of stone faces), baked pixel by pixel
  function bakeWall() {
    const W = SPEC.W;
    const H = SPEC.H;
    const bh = 44;
    const bw = 92;
    const FY = 688; // the floor starts here
    const alb = new Uint8ClampedArray(W * H * 4);
    const hg = new Float32Array(W * H);
    // slow-changing noise is worked out on a coarse grid, then blended, which is much cheaper
    const CS = 4;
    const cw = ((W / CS) | 0) + 2;
    const ch = ((H / CS) | 0) + 2;
    const N1 = new Float32Array(cw * ch);
    const ST = new Float32Array(cw * ch);
    const MS = new Float32Array(cw * ch);
    for (let j = 0; j < ch; j++) {
      for (let i = 0; i < cw; i++) {
        const x = i * CS;
        const y = j * CS;
        N1[j * cw + i] = fbm(x * 0.035, y * 0.035, 21, 3);
        ST[j * cw + i] = sstep(0.55, 0.8, fbm(x * 0.012, y * 0.0035, 31, 3));
        MS[j * cw + i] = sstep(0.52, 0.68, fbm(x * 0.014, y * 0.014, 41, 3)) * sstep(160, 700, y);
      }
    }
    const cg = (A, x, y) => {
      const fx = x / CS;
      const fy = y / CS;
      const i = fx | 0;
      const j = fy | 0;
      const u = fx - i;
      const v = fy - j;
      const k = j * cw + i;
      return A[k] * (1 - u) * (1 - v) + A[k + 1] * u * (1 - v) + A[k + cw] * (1 - u) * v + A[k + cw + 1] * u * v;
    };
    const pal = [[140, 114, 104], [118, 114, 128], [150, 126, 100], [128, 106, 114]];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        let r;
        let g;
        let b;
        let hh;
        if (y < 16) {
          const n = cg(N1, x, y); // the dark stone cornice along the ceiling
          r = 26 + n * 20;
          g = 23 + n * 18;
          b = 32 + n * 22;
          hh = 0.25 + n * 0.2 - (y > 11 ? (y - 11) * 0.07 : 0);
        } else {
          const flo = y >= FY;
          const bH = flo ? 16 : bh;
          const bW = flo ? 110 : bw;
          const y0 = flo ? FY : 0;
          const row = Math.floor((y - y0) / bH);
          const off = row & 1 ? bW / 2 : 0;
          const px = x + off;
          const bx = Math.floor(px / bW);
          const lx = px - bx * bW;
          const ly = y - y0 - row * bH;
          const e0 = Math.min(lx, bW - lx, ly, bH - ly);
          const wob = (vn(x * 0.09, y * 0.09, 5) - 0.5) * 3.0;
          const bev = sstep(0, flo ? 3.5 : 6.5, e0 - 2 + wob);
          const id = h2(bx, row + (flo ? 97 : 0), 11);
          const p = pal[(id * 4) | 0];
          const n1 = cg(N1, x, y);
          const n2 = vn(x * 0.22, y * 0.22, 23);
          if (bev <= 0.02) {
            const m = 0.7 + 0.5 * n2; // mortar
            r = 30 * m;
            g = 27 * m;
            b = 30 * m;
            hh = 0;
          } else {
            const k = (0.72 + 0.55 * n1 + (n2 - 0.5) * 0.4 + (id - 0.5) * 0.18) * (0.55 + 0.45 * bev);
            r = p[0] * k;
            g = p[1] * k;
            b = p[2] * k;
            hh = bev + (n1 - 0.5) * 0.35 + (n2 - 0.5) * 0.18;
          }
          if (flo) {
            r *= 0.62;
            g *= 0.62;
            b *= 0.68;
          }
          const st = cg(ST, x, y); // water stains running down the wall
          if (st > 0) {
            const f = 1 - 0.38 * st;
            r *= f;
            g *= f;
            b *= f;
          }
          const ms = cg(MS, x, y); // moss, thickest low down
          if (ms > 0.02 && bev > 0.02) {
            const f = ms * (0.75 + 0.5 * n2);
            r += (44 - r) * f;
            g += (92 - g) * f;
            b += (44 - b) * f;
            hh += f * 0.22;
          }
        }
        const o = i * 4;
        alb[o] = r;
        alb[o + 1] = g;
        alb[o + 2] = b;
        alb[o + 3] = 255;
        hg[i] = hh;
      }
    }
    // cracks: a short wandering groove, dark and sunk into the stone
    const rg = rng(5);
    for (let c = 0; c < 26; c++) {
      let cx = rg() * W;
      let cy = 24 + rg() * (FY - 70);
      let ang = Math.PI / 2 + (rg() - 0.5) * 1.3;
      const steps = 16 + ((rg() * 14) | 0);
      for (let s = 0; s < steps; s++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const x = Math.round(cx) + dx;
            const y = Math.round(cy) + dy;
            if (x < 0 || y < 0 || x >= W || y >= H) continue;
            const i = y * W + x;
            hg[i] -= 0.5;
            alb[i * 4] *= 0.5;
            alb[i * 4 + 1] *= 0.5;
            alb[i * 4 + 2] *= 0.5;
          }
        }
        cx += Math.cos(ang) * 3.5;
        cy += Math.sin(ang) * 3.5;
        ang += (rg() - 0.5) * 0.9;
      }
    }
    // soot above every torch
    for (const t of L.torches) {
      for (let y = Math.max(16, t[1] - 240); y < t[1] - 26; y++) {
        for (let x = Math.max(0, t[0] - 100); x < Math.min(W, t[0] + 100); x++) {
          const dy = t[1] - 26 - y;
          const w = 26 + dy * 0.2;
          const dx = x - t[0];
          const s = Math.exp(-(dx * dx) / (w * w)) * Math.exp(-dy / 120) * 0.62;
          if (s < 0.01) continue;
          const o = (y * W + x) * 4;
          alb[o] *= 1 - s;
          alb[o + 1] *= 1 - s;
          alb[o + 2] *= 1 - s;
        }
      }
    }
    // puddles: flat, dark and bluish
    for (const [px, py, pw] of PUDDLES) {
      for (let y = py - 9; y <= py + 9; y++) {
        for (let x = Math.floor(px - pw / 2); x <= Math.ceil(px + pw / 2); x++) {
          const q = ((x - px) / (pw / 2)) ** 2 + ((y - py) / 7.5) ** 2;
          if (q >= 1 || x < 0 || x >= W || y < 0 || y >= H) continue;
          const i = y * W + x;
          const f = 1 - q * q;
          alb[i * 4] += (24 - alb[i * 4]) * f;
          alb[i * 4 + 1] += (38 - alb[i * 4 + 1]) * f;
          alb[i * 4 + 2] += (66 - alb[i * 4 + 2]) * f;
          hg[i] += (0.15 - hg[i]) * f;
        }
      }
    }
    // the normal map, from the slope of the height map
    const nrm = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) {
      const ym = Math.max(0, y - 1) * W;
      const yp = Math.min(H - 1, y + 1) * W;
      for (let x = 0; x < W; x++) {
        const xm = Math.max(0, x - 1);
        const xp = Math.min(W - 1, x + 1);
        const nx = (hg[y * W + xm] - hg[y * W + xp]) * 3.2;
        const ny = (hg[ym + x] - hg[yp + x]) * 3.2;
        const len = Math.sqrt(nx * nx + ny * ny + 1);
        const o = (y * W + x) * 4;
        nrm[o] = ((nx / len) * 0.5 + 0.5) * 255;
        nrm[o + 1] = ((ny / len) * 0.5 + 0.5) * 255;
        nrm[o + 2] = ((1 / len) * 0.5 + 0.5) * 255;
        nrm[o + 3] = 255;
      }
    }
    const toImage = (data) => {
      const img = createImage(W, H);
      img.drawingContext.putImageData(new ImageData(data, W, H), 0, 0);
      img.setModified(true);
      return img;
    };
    ART.alb = toImage(alb);
    ART.nrm = toImage(nrm);
  }

  // small tileable textures for stone, oak and iron, used as fill patterns for the machinery
  function bakeTextures() {
    const S = 256;
    const make = (fn) => {
      const c = document.createElement('canvas');
      c.width = S;
      c.height = S;
      const cx = c.getContext('2d');
      const id = cx.createImageData(S, S);
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const [r, g, b] = fn(x / S, y / S, x, y);
          const o = (y * S + x) * 4;
          id.data[o] = r;
          id.data[o + 1] = g;
          id.data[o + 2] = b;
          id.data[o + 3] = 255;
        }
      }
      cx.putImageData(id, 0, 0);
      return cx.createPattern(c, 'repeat');
    };
    ART.tex.stone = make((u, v, x, y) => {
      const n = fbmTile(u, v, 6, 3, 4);
      const vein = Math.abs(fbmTile(u, v, 3, 9, 3) - 0.5);
      const veinK = vein < 0.014 ? 1 - vein / 0.014 : 0;
      const sp = (h2(x, y, 7) - 0.5) * 22;
      const k = 0.66 + 0.7 * n;
      return [160 * k - veinK * 70 + sp, 153 * k - veinK * 70 + sp, 166 * k - veinK * 62 + sp];
    });
    ART.tex.wood = make((u, v, x, y) => {
      const n = fbmTile(u, v, 2, 4, 3, 36);
      const ring = Math.sin((v * 36 + n * 3) * Math.PI * 2) * 0.5 + 0.5;
      const k = 0.62 + 0.55 * n + 0.18 * ring;
      return [138 * k, 92 * k, 52 * k];
    });
    ART.tex.iron = make((u, v, x, y) => {
      const n = fbmTile(u, v, 40, 5, 2, 3);
      const rust = sstep(0.6, 0.74, fbmTile(u, v, 5, 8, 3));
      const k = 0.7 + 0.55 * n;
      const r = 66 * k;
      const g = 64 * k;
      const b = 74 * k;
      return [r + (160 * k - r) * rust, g + (82 * k - g) * rust, b + (36 * k - b) * rust];
    });
    // bright brushed steel for the knight's armour: fine streaks and a few scratches
    ART.tex.steel = make((u, v, x, y) => {
      const n = fbmTile(u, v, 64, 11, 2, 3);
      const scratch = h2(Math.floor(x / 3), Math.floor(y / 40), 3) > 0.93 ? 0.12 : 0;
      const k = 0.78 + 0.4 * n + scratch + (h2(x, y, 5) - 0.5) * 0.06;
      return [124 * k, 136 * k, 162 * k];
    });
    // woven red cloth for the tabard, cape and plume
    ART.tex.cloth = make((u, v, x, y) => {
      const weave = (x & 3) < 2 !== (y & 3) < 2 ? 1 : 0.86;
      const n = fbmTile(u, v, 9, 14, 3);
      const k = (0.78 + 0.42 * n) * weave;
      return [158 * k, 34 * k, 46 * k];
    });
  }

  function bakeArt() {
    if (ART.ready) return;
    bakeWall();
    bakeTextures();
    ART.ready = true;
  }

  /* ================================================================== the lighting shader
   * A fragment shader (it runs on the graphics card, once for every pixel) lights the wall using its normal
   * map, lights the machinery on top, casts soft shadows, and finishes with colour grading, a vignette and grain.
   * It draws into an off-screen WebGL layer, and the result is copied onto the scene's canvas. */
  const VERT = `
    precision highp float;
    attribute vec3 aPosition;
    varying vec2 vUV;
    void main() {
      vUV = aPosition.xy;
      gl_Position = vec4(aPosition.x * 2.0 - 1.0, 1.0 - aPosition.y * 2.0, 0.0, 1.0);
    }`;
  const FRAG = `
    precision highp float;
    varying vec2 vUV;
    uniform sampler2D uBg;
    uniform sampler2D uNrm;
    uniform sampler2D uObj;
    uniform vec2 uRes;
    uniform float uTime;
    uniform vec4 uLP[16];
    uniform vec3 uLC[16];
    uniform vec3 uAmb;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 px = vUV * uRes;
      vec3 bg = texture2D(uBg, vUV).rgb;
      vec3 nrm = normalize(texture2D(uNrm, vUV).xyz * 2.0 - 1.0);
      vec4 ob = texture2D(uObj, vUV);
      vec3 litWall = uAmb;
      vec3 litObj = uAmb;
      vec3 spec = vec3(0.0);
      vec2 toLight = vec2(0.0);
      for (int i = 0; i < 16; i++) {
        vec4 lp = uLP[i];
        if (lp.w > 0.001) {
          vec2 d2 = lp.xy - px;
          float d = length(d2);
          float att = max(1.0 - d / lp.z, 0.0);
          att = att * att;
          vec3 c = uLC[i] * lp.w * att;
          vec3 L = normalize(vec3(d2, 46.0));
          litWall += c * max(dot(nrm, L), 0.0);
          litObj += c * (0.55 + 0.45 * normalize(vec3(d2, 70.0)).z);
          // polished, slightly wet stone: a tight highlight where a bump faces the light
          vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
          spec += c * pow(max(dot(nrm, H), 0.0), 34.0) * 0.9;
          toLight += d2 / (d + 1.0) * att * lp.w;
        }
      }
      // soft shadows: the machinery darkens the wall behind it, on the side away from the light
      float sh = 0.0;
      float tl = length(toLight);
      if (tl > 0.01) {
        vec2 dir = toLight / tl;
        for (int k = 1; k <= 5; k++) {
          float s = float(k) * 7.0;
          sh += texture2D(uObj, (px + dir * s) / uRes).a * (1.0 - float(k) * 0.14);
        }
        sh = min(sh * 0.34, 1.0);
      }
      vec3 wall = bg * litWall * (1.0 - 0.55 * sh) + spec * (1.0 - 0.7 * sh);
      vec3 obj = ob.rgb * litObj * 0.92;
      vec3 col = mix(wall, obj, ob.a);
      // tone mapping keeps bright torch light from clipping
      col = col / (1.0 + col * 0.36);
      col = pow(col, vec3(0.82));
      // grade: shadows lean cool, highlights lean warm
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col * vec3(0.86, 0.94, 1.14), col * vec3(1.12, 1.0, 0.86), smoothstep(0.12, 0.6, lum));
      // vignette
      vec2 q = (vUV - 0.5) * vec2(1.0, 0.9);
      col *= clamp(1.0 - dot(q, q) * 0.95, 0.0, 1.0);
      // a touch more colour, then film grain
      col = mix(vec3(lum), col, 1.0);
      col += (hash(px + fract(uTime * 0.37) * 91.0) - 0.5) * 0.024;
      gl_FragColor = vec4(col, 1.0);
    }`;
  const FX = { tried: false, ok: false, pg: null, layer: null, sh: null };

  function initFX() {
    if (FX.tried) return;
    FX.tried = true;
    try {
      FX.pg = createGraphics(SPEC.W, SPEC.H, WEBGL);
      FX.pg.pixelDensity(1);
      FX.layer = createGraphics(SPEC.W, SPEC.H);
      FX.layer.pixelDensity(1);
      FX.sh = FX.pg.createShader(VERT, FRAG);
      FX.ok = true;
    } catch (e) {
      console.warn('dungeon: shaders are not available, so the scene uses its plain look —', e.message);
      FX.ok = false;
    }
  }

  /* ================================================================== the scene */
  registerScene({
    name: 'dungeon',
    seed: 7,
    voice: 'thunk',
    pipe: { line: '#4a4458', weight: 4 },
    ball: { outline: '#2a1208', rim: 'rgba(255,200,120,0.5)' },

    preload() {
      bakeArt();
    },

    /* ------------------------------------------------------------------ build */
    build(M) {
      bakeArt();
      initFX();
      this.walls = [
        M.wall(...L.rampA),
        M.wall(...L.rampB),
        M.wall(...L.buffer, { label: 'buffer' }),
        M.wall(...L.wallL),
        M.wall(...L.rampC1),
        M.wall(...L.rampC2),
        M.wall(...L.floor),
        M.wall(...L.rampD),
        M.wall(...L.shelfC),
        M.wall(...L.shelf),
        M.wall(...L.stop, { label: 'stop' }),
        M.wall(...L.lip),
      ];
      // moss spots for each slab, chosen once so they never move
      this.moss = this.walls.map(() =>
        Array.from({ length: 9 }, () => ({ t: random(0.05, 0.95), top: random() < 0.55, s: random(5, 15) }))
      );
      this.runeFrames = [-999]; // when the ball crossed the rune
      this.fired = false; // the cannon
      this.fireFrame = -999;
      this.cannonball = null;
      this.recoil = 0;
      this.latchHit = false; // the cannonball has struck the mace's latch plate
      this.latchGone = false;
      this.tripFrame = -999; // when the rising gate pulled the trip lever
      this.bridgeFree = false;
      this.flare = 0; // 1 right after a big impact, fading to 0: torches flare, banners shake
      this.batsFrame = -999;
      this.parts = [];
      this.trail = [];
      this.maceTrail = [];
      this.pairCool = new Map();
      this.bellFrame = -999;
      this.chestFrame = -999;
      this.lastGateY = null;

      // the rune and the two small payoff triggers are sensors: they notice the ball without bouncing it
      const sensor = (o, label) => M.add(Bodies.circle(o.x, o.y, o.r, { isStatic: true, isSensor: true, label }));
      sensor(L.rune, 'rune');
      sensor(L.bell, 'bell');
      sensor(L.chest, 'chest');

      // the mace: a heavy head on a rope pinned at the pivot. A second constraint, the latch, holds the
      // head up and out to the side. Removing the latch lets gravity swing it down (the stored energy).
      const m = L.mace;
      this.maceHead = Bodies.circle(m.hx, m.hy, m.r, {
        density: m.density,
        restitution: 0.1,
        frictionAir: 0.0005,
        label: 'mace',
        collisionFilter: { category: 0x0001, mask: 0x0001 }, // hits the block, walls and cannonball, never the ball
      });
      this.rope = Constraint.create({ pointA: { x: m.px, y: m.py }, bodyB: this.maceHead, length: Math.hypot(m.hx - m.px, m.hy - m.py), stiffness: 1 });
      this.latch = Constraint.create({ pointA: { x: m.hx, y: m.hy }, bodyB: this.maceHead, length: 0, stiffness: 1 });
      M.add(this.maceHead, this.rope, this.latch);

      // the counterweight block, resting near the edge of its shelf
      const b = L.block;
      this.block = M.add(
        Bodies.rectangle(b.x, b.y, b.w, b.h, { density: b.density, friction: 0.03, frictionStatic: 0.05, restitution: 0.05, label: 'block' })
      );

      // the flipper ramp: a stone plank that turns about its middle. The clockwork sets its angle each frame (see update()).
      const dv = L.diverter;
      this.diverter = Bodies.rectangle(dv.x, dv.y, dv.len, 12, { isStatic: true, friction: 0.05, label: 'wall', angle: dv.a0 });
      M.add(this.diverter);
      this.ambAng = 0; // the little clockwork on the right-hand wall
      // the knight: he follows the ball's own recorded path, so he never needs the physics
      this.path = []; // where the ball has been, once per frame, with the distance travelled so far
      this.pathS = 0;
      this.kn = {
        wake: -999, s: 0, v: 0, face: 1, phase: 0, lean: 0, pose: 'idle', x: KNIGHT_HOME.x, y: KNIGHT_HOME.y,
        stopFrame: -999, angryT: -1, land: 0, cape: 0, capeV: 0, plume: 0, plumeV: 0, eye: null, stomps: 0,
      };
      // the trap: a pressure plate just past a raised drop-gate. The ball trips it, and the gate slams shut behind the ball
      this.trapFrame = -999;
      this.trapFree = false;
      this.gate2Set = false;
      this.sStop = null;
      const tr = L.trap;
      this.gate2 = Bodies.rectangle(tr.x, tr.rest - tr.h / 2, tr.w, tr.h, {
        density: 0.002,
        inertia: Infinity,
        friction: 0,
        restitution: 0.05,
        label: 'gate2',
        collisionFilter: { category: 0x0010, mask: 0x0003 },
      });
      this.gate2Latch = Constraint.create({ pointA: { x: tr.x, y: tr.rest - tr.h / 2 }, bodyB: this.gate2, pointB: { x: 0, y: 0 }, length: 0, stiffness: 1 });
      M.add(this.gate2, this.gate2Latch);
      const plateY = L.rampC1[1] + ((tr.plate - L.rampC1[0]) * (L.rampC1[3] - L.rampC1[1])) / (L.rampC1[2] - L.rampC1[0]) - 24;
      M.add(Bodies.circle(tr.plate, plateY, 16, { isStatic: true, isSensor: true, label: 'plate' }));

      // the see-saw beam: pinned at its middle, resting with its right end up because the gate hangs from its left
      const bm = L.beam;
      this.beam = Bodies.rectangle(bm.px, bm.py, bm.len, bm.th, {
        angle: bm.rest,
        density: 0.0006,
        friction: 0.6,
        label: 'beam',
        collisionFilter: { category: 0x0008, mask: 0x0001 }, // meets the block and the stop, not the gate or ball
      });
      M.add(this.beam);
      M.pin(this.beam, bm.px, bm.py);

      // the portcullis: it cannot rotate (infinite inertia) and is hung from the beam's left end
      const g = L.gate;
      const floorTop = L.floor[1] - 6;
      this.gate = Bodies.rectangle(g.x, floorTop - g.h / 2, g.w, g.h, {
        density: 0.001,
        inertia: Infinity,
        friction: 0,
        label: 'gate',
        collisionFilter: { category: 0x0010, mask: 0x0003 },
      });
      this.gateRest = this.gate.position.y;
      this.link = Constraint.create({
        bodyA: this.beam,
        // Matter keeps this offset in the beam's orientation at the moment the constraint is made,
        // so it has to be turned by the beam's resting angle
        pointA: { x: (-bm.len / 2) * Math.cos(bm.rest), y: (-bm.len / 2) * Math.sin(bm.rest) },
        bodyB: this.gate,
        pointB: { x: 0, y: -g.h / 2 },
        length: 0,
        stiffness: 0.9,
      });
      M.add(this.gate, this.link);

      // the pit under the bottom ramp: if the drawbridge is not down, the ball drops in and stays there
      const p = L.pit;
      M.wall(p.x1, p.top, p.x1, p.bottom, { label: 'pit' });
      M.wall(p.x2, p.top, p.x2, p.bottom, { label: 'pit' });
      M.wall(p.x1, p.bottom, p.x2, p.bottom, { label: 'pit' });

      // the drawbridge: a plank hinged at its left end. It stands almost upright, held by a latch at its tip
      // (the same trick as the mace). Released, gravity swings it down onto a hidden stop, level with the ramp.
      const br = L.bridge;
      const cx = br.hx + (br.len / 2) * Math.cos(br.up);
      const cy = br.hy + (br.len / 2) * Math.sin(br.up);
      this.bridge = Bodies.rectangle(cx, cy, br.len, 12, {
        angle: br.up,
        density: 0.002,
        friction: 0.5,
        restitution: 0.1,
        label: 'bridge',
        collisionFilter: { category: 0x0020, mask: 0x0042 }, // meets the ball and its own stop, not the ramps
      });
      M.add(this.bridge);
      M.pin(this.bridge, br.hx, br.hy);
      this.bridgeLatch = Constraint.create({
        pointA: { x: TIP.x, y: TIP.y },
        bodyB: this.bridge,
        pointB: { x: TIP.x - cx, y: TIP.y - cy },
        length: 0,
        stiffness: 1,
      });
      M.add(this.bridgeLatch);
      // the stop sits just under the plank's far end when it is level; the ball never feels it
      M.add(Bodies.rectangle(br.hx + br.len - 24, br.hy + 12, 60, 12, {
        isStatic: true,
        label: 'bstop',
        collisionFilter: { category: 0x0040, mask: 0x0020 },
      }));

      // collisions between the machine's own parts: they make sound and dust (the template only reports the ball's)
      Events.on(M.engine, 'collisionStart', (ev) => this.partsHit(M, ev));
    },

    /* ------------------------------------------------------------------ the scene's own moving parts */
    // runs at the start of every draw(), before the physics moves
    update(M) {
      this.flare *= 0.93;
      this.recoil *= 0.86;
      // the gears turn the flipper ramp: how far the beam has tipped sets its angle, through the gear train and crank
      const tip = constrain((this.beam.angle - L.beam.rest) / PSI_RANGE, 0, 1);
      const dv = L.diverter;
      const dvAngle = lerp(dv.a0, dv.a1, tip);
      if (Math.abs(dvAngle - this.diverter.angle) > 1e-5) Body.setAngle(this.diverter, dvAngle);
      this.ambAng += 0.012 + 0.05 * this.flare; // the wall clockwork ticks over, and races when something heavy lands
      this.chase(M);
      // the cannon fires a fixed time after the magic reached its fuse
      const rf = this.runeFrames[0];
      if (!this.fired && rf >= 0 && M.frame >= rf + L.sparkFrames + L.fuseFrames) this.fire(M);
      if (this.cannonball && M.frame - this.fireFrame > 70) {
        Composite.remove(M.world, this.cannonball);
        this.cannonball = null;
      }
      // the pressure plate has been pressed: a moment later the pin lets go and the drop-gate falls
      if (this.trapFrame >= 0 && M.frame === this.trapFrame + 6) {
        M.note(78, 0.45, 'pluck'); // the cable snaps taut and the bolt is dragged out
        this.burst(L.trap.x + 36, 447, 8, [255, 200, 110], true);
      }
      if (!this.trapFree && this.trapFrame >= 0 && M.frame >= this.trapFrame + 8) {
        Composite.remove(M.world, this.gate2Latch);
        this.trapFree = true;
        M.note(40, 0.6, 'thunk');
        // the knight must stop in front of the gate: find where on the ball's path that is
        this.sStop = null;
        for (const p of this.path) {
          if (p.x >= L.trap.x - 40 && p.y > 560) {
            this.sStop = p.s;
            break;
          }
        }
      }
      // once the drop-gate has hit the ramp it stays put (the ramp slopes, and the gate would slide away)
      if (this.trapFree && !this.gate2Set) {
        const g2 = this.gate2;
        if (g2.position.y >= L.trap.rest - L.trap.h / 2 + 58 && Math.abs(g2.velocity.y) < 0.6) {
          Body.setStatic(g2, true);
          this.gate2Set = true;
        }
      }
      // the cannonball smashed the latch plate that held the mace up
      if (this.latchHit && !this.latchGone) {
        Composite.remove(M.world, this.latch);
        this.latchGone = true;
        M.note(38, 0.5, 'whoosh');
      }
      // the gate: its chain clanks while it is being hauled up, and at the top it trips the lever
      const gy = this.gate.position.y;
      const rise = this.gateRest - gy;
      if (this.lastGateY !== null) {
        const rising = this.lastGateY - gy;
        if (rising > 0.5 && M.frame % 5 === 0) M.note(52 + 2 * ((M.frame / 5) % 3), 0.2, 'pluck');
      }
      this.lastGateY = gy;
      if (this.tripFrame < 0 && rise >= 60) {
        this.tripFrame = M.frame;
        M.note(60, 0.5, 'pluck');
        M.note(48, 0.4, 'thunk');
        this.burst(L.lever.x, L.lever.y, 10, [255, 200, 110], true);
      }
      // the pulse has run down the chain to the hook: the drawbridge is let go
      if (!this.bridgeFree && this.tripFrame >= 0 && M.frame - this.tripFrame >= L.tripFrames) {
        Composite.remove(M.world, this.bridgeLatch);
        this.bridgeFree = true;
        M.note(36, 0.5, 'whoosh');
        M.note(46, 0.3, 'pluck'); // the chain's creak
        this.burst(L.hook.x, L.hook.y, 14, [255, 200, 110], true);
      }
    },

    // a point a distance s along the ball's recorded path
    pathAt(s) {
      const P = this.path;
      if (!P.length) return { x: KNIGHT_HOME.x, y: KNIGHT_HOME.y - 18 };
      if (s <= P[0].s) return P[0];
      if (s >= P[P.length - 1].s) return P[P.length - 1];
      let lo = 0;
      let hi = P.length - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (P[m].s <= s) lo = m;
        else hi = m;
      }
      const a = P[lo];
      const b = P[hi];
      const t = (s - a.s) / Math.max(1e-6, b.s - a.s);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    },

    // the knight wakes when the ball crosses the rune, then runs along the path the ball has already taken.
    // He speeds up and brakes like a body with weight, and a closed gate stops him for good.
    chase(M) {
      const kn = this.kn;
      if (M.state === 'run') {
        const last = this.path[this.path.length - 1];
        this.pathS += last ? Math.hypot(M.x - last.x, M.y - last.y) : 0;
        this.path.push({ x: M.x, y: M.y, s: this.pathS });
      }
      const rf = this.runeFrames[0];
      if (kn.wake < 0 && rf >= 0 && M.frame >= rf + 10) {
        kn.wake = M.frame;
        // his place on the path is wherever the ball passed his plinth
        let best = 1e9;
        for (const p of this.path) {
          const d = Math.hypot(p.x - KNIGHT_HOME.x, p.y - (KNIGHT_HOME.y - 24));
          if (d < best) {
            best = d;
            kn.s = p.s;
          }
        }
        M.note(81, 0.5, 'bell');
        M.note(45, 0.5, 'whoosh');
        this.burst(KNIGHT_HOME.x, KNIGHT_HOME.y - 44, 26, [130, 200, 255], true);
      }
      if (kn.wake < 0 || M.frame < kn.wake + 12) return;

      const blocked = this.trapFree && this.sStop !== null;
      let capS = M.state === 'run' ? this.pathS - KNIGHT_GAP : this.pathS; // stay behind the ball...
      if (blocked) capS = Math.min(capS, this.sStop); // ...and in front of a closed gate
      const gap = capS - kn.s;
      // speed up gently; brake so that he stops exactly at the cap
      const want = gap <= 0 ? 0 : Math.min(KNIGHT_SPEED, Math.sqrt(2 * 4.5 * gap));
      kn.v = Math.max(0, kn.v + constrain(want - kn.v, -4.5, 2.2));
      const ns = Math.min(kn.s + kn.v, Math.max(kn.s, capS));
      kn.phase += (ns - kn.s) / 10.5; // one full stride every 66 px, so his feet keep up with the ground
      kn.s = ns;

      const p = this.pathAt(kn.s);
      const a = this.pathAt(kn.s - 10);
      const b = this.pathAt(kn.s + 10);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 1.2) kn.face = dx > 0 ? 1 : -1;
      const steep = Math.abs(dy) / len > 0.78 && kn.v > 2;
      let pose = steep ? 'leap' : kn.v > 0.8 ? 'run' : 'idle';
      if (blocked) {
        if (kn.stopFrame >= 0 || (gap <= 1.5 && kn.v < 0.8)) {
          if (kn.stopFrame < 0) kn.stopFrame = M.frame;
          pose = 'angry';
        } else if (gap < 60 && kn.v > 3) {
          pose = 'skid';
        }
      }
      if (kn.pose === 'leap' && pose !== 'leap') kn.land = 7; // a little squash as he lands
      kn.land = Math.max(0, kn.land - 1);
      kn.pose = pose;
      kn.lean = steep ? 0 : constrain(Math.atan2(dy * kn.face, Math.abs(dx) + 0.001), -0.4, 0.4);
      kn.x = p.x;
      kn.y = p.y + SPEC.BALL_R; // his feet are where the ball touches the ground

      // the cape and the plume are springs: they lag behind him and whip about when he changes speed
      const speed = constrain(kn.v / KNIGHT_SPEED, 0, 1) + (pose === 'leap' ? 0.35 : 0);
      kn.capeV = (kn.capeV + (speed - kn.cape) * 0.2) * 0.74;
      kn.cape += kn.capeV;
      kn.plumeV = (kn.plumeV + (speed - kn.plume) * 0.32) * 0.68;
      kn.plume += kn.plumeV;

      kn.angryT = kn.stopFrame >= 0 ? M.frame - kn.stopFrame : -1;
      if (pose === 'angry') {
        const t = kn.angryT;
        if (t === 1) {
          M.note(29, 0.7, 'thunk'); // the roar
          M.note(33, 0.6, 'whoosh');
        }
        // a stomp is quiet and small: one soft thud for every second stomp, and a tiny puff of dust
        if (t > 2 && Math.sin(t * 0.55) * Math.sin((t - 1) * 0.55) <= 0) {
          kn.stomps += 1;
          if (kn.stomps % 2 === 0) M.note(31, 0.1, 'thunk');
          this.burst(kn.x + kn.face * 10, kn.y - 1, 2, [150, 142, 134], false);
        }
        if (t > 3 && M.frame % 3 === 0) {
          // a little steam from the sides of his helmet
          for (const side of [-1, 1]) {
            this.parts.push({ x: kn.x + side * 12, y: kn.y - 90, vx: side * random(0.4, 1.1), vy: random(-1.6, -0.7), life: 1, rate: 0.04, size: random(5, 9), col: [240, 240, 248], glowy: false, smoke: true });
          }
        }
      }
    },

    fire(M) {
      this.fired = true;
      this.fireFrame = M.frame;
      this.recoil = 1;
      this.flare = 1;
      const cb = Bodies.circle(MUZZLE.x + 6, MUZZLE.y, 8, {
        density: 0.03,
        restitution: 0.25,
        friction: 0,
        frictionAir: 0,
        label: 'cball',
        collisionFilter: { category: 0x0001, mask: 0x0001 }, // never touches the ball
      });
      M.add(cb);
      Body.setVelocity(cb, { x: L.cannon.speed, y: 0 });
      this.cannonball = cb;
      M.note(26, 1, 'thunk');
      M.note(38, 0.7, 'whoosh');
      for (let i = 0; i < 16; i++) {
        this.parts.push({ x: MUZZLE.x + random(-4, 8), y: MUZZLE.y + random(-5, 5), vx: random(0.5, 3.5), vy: random(-1.2, 0.4), life: 1, rate: random(0.012, 0.025), size: random(10, 24), col: [150, 142, 136], glowy: false, smoke: true });
      }
      this.burst(MUZZLE.x + 8, MUZZLE.y, 18, [255, 190, 90], true);
    },

    partsHit(M, ev) {
      for (const p of ev.pairs) {
        const A = p.bodyA.parent || p.bodyA;
        const B = p.bodyB.parent || p.bodyB;
        if (A === M.ball || B === M.ball) continue;
        const rel = Math.hypot(A.velocity.x - B.velocity.x, A.velocity.y - B.velocity.y);
        if (rel < 1.2) continue;
        const key = Math.min(A.id, B.id) * 10000 + Math.max(A.id, B.id);
        const last = this.pairCool.get(key);
        if (last !== undefined && M.frame - last < 8) continue;
        this.pairCool.set(key, M.frame);
        const labels = [A.label, B.label];
        const has = (l) => labels.includes(l);
        const s = p.collision.supports && p.collision.supports[0];
        const x = s ? s.x : A.position.x;
        const y = s ? s.y : A.position.y;
        const power = constrain(rel / 12, 0.2, 1);
        if (has('cball') && has('mace')) {
          this.latchHit = true;
          M.note(45, 0.9, 'thunk');
          M.note(88, 0.4, 'bell');
          this.burst(x, y, 22, [255, 200, 110], true);
          this.burst(x, y, 10, [150, 144, 160], false);
          this.flare = Math.max(this.flare, 0.6);
        } else if (has('mace') && has('block')) {
          M.note(34, 0.9, 'thunk');
          M.note(70, 0.35, 'bell');
          this.burst(x, y, 18, [255, 190, 90], true);
          this.burst(x, y, 10, [150, 144, 160], false);
          this.flare = 0.7;
          this.sift(880, 1180, 10);
        } else if (has('block') && has('beam')) {
          M.note(31, 1, 'thunk');
          M.note(43, 0.6, 'thunk');
          this.burst(x, y, 20, [160, 150, 140], false);
          this.flare = 1;
          this.sift(80, 1180, 26); // the whole room shakes: dust sifts down from the ceiling
        } else if (has('gate2') && has('wall')) {
          M.note(29, 1, 'thunk'); // the drop-gate slams shut
          M.note(41, 0.6, 'thunk');
          this.burst(x, y, 16, [165, 155, 145], false);
          this.flare = Math.max(this.flare, 0.6);
          this.sift(300, 520, 10);
        } else if (has('bridge') && has('bstop')) {
          M.note(33, 0.8, 'thunk');
          this.burst(x, y, 14, [160, 150, 140], false);
          this.flare = Math.max(this.flare, 0.5);
          this.sift(420, 760, 10);
        } else if (has('beam') && has('stop')) {
          M.note(36, 0.7, 'thunk');
          this.burst(x, y, 8, [160, 150, 140], false);
        } else if (has('block') && has('wall')) {
          M.note(38, 0.4 * power, 'thunk');
        }
      }
    },

    hit(M, h) {
      const power = constrain(h.speed / 12, 0.15, 1);
      if (h.label === 'rune') {
        this.runeFrames[0] = M.frame;
        this.batsFrame = M.frame; // the bats are woken by it
        M.note(76, 0.7, 'bell');
        M.note(83, 0.4, 'bell');
        this.burst(L.rune.x, L.rune.y, 20, [130, 200, 255], true);
      } else if (h.label === 'plate') {
        this.trapFrame = M.frame;
        M.note(88, 0.35, 'pluck'); // the click of the plate going down
        this.burst(L.trap.plate, h.y, 8, [255, 200, 110], true);
      } else if (h.label === 'bell') {
        this.bellFrame = M.frame;
        M.note(79, 0.8, 'bell');
        M.note(67, 0.45, 'bell');
      } else if (h.label === 'chest') {
        this.chestFrame = M.frame;
        [72, 76, 79, 84].forEach((n) => M.note(n, 0.45, 'bell')); // the notes of a chord, played together
        this.burst(L.chest.x, L.chest.y - 20, 26, [255, 215, 90], true);
      } else if (h.label === 'gate' || h.label === 'bridge') {
        M.note(45, 0.7, 'thunk'); // only if the chain failed and the ball met a closed gate or a raised bridge
      } else {
        M.note(h.label === 'buffer' ? 33 : 43 + 2 * floor(random(3)), 0.25 + 0.55 * power, 'thunk');
        this.burst(h.x, h.y, floor(4 + 8 * power), [150, 144, 160], false);
      }
    },

    /* ------------------------------------------------------------------ particles */
    burst(x, y, n, col, glowy) {
      for (let i = 0; i < n; i++) {
        const a = random(TWO_PI);
        const s = random(1, glowy ? 7 : 4);
        this.parts.push({ x, y, vx: cos(a) * s, vy: sin(a) * s - (glowy ? 1 : 0.5), life: 1, rate: random(0.03, 0.07), size: random(2, glowy ? 4.5 : 6), col, glowy });
      }
    },

    // dust sifting down from the ceiling between two x positions
    sift(x0, x1, n) {
      for (let i = 0; i < n; i++) {
        this.parts.push({ x: random(x0, x1), y: random(18, 40), vx: random(-0.3, 0.3), vy: random(0, 1), life: 1, rate: random(0.012, 0.025), size: random(2, 4.5), col: [170, 160, 150], glowy: false });
      }
    },

    /* ------------------------------------------------------------------ one frame */
    draw(M) {
      this.update(M);
      rectMode(CORNER);
      ellipseMode(CENTER);
      imageMode(CORNER);
      const W = SPEC.W;
      const H = SPEC.H;
      const ctx = drawingContext;
      let shaded = false;
      if (FX.ok) {
        try {
          // the machinery is drawn on a clear canvas, unshifted; the shader then lights it together with the wall
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, W, H);
          this.drawLit(M);
          const lc = FX.layer.drawingContext;
          lc.clearRect(0, 0, W, H);
          lc.drawImage(ctx.canvas, 0, 0);
          ctx.clearRect(0, 0, W, H);
          ctx.restore();
          this.shade(M);
          shaded = true;
        } catch (e) {
          console.warn('dungeon: the lighting shader failed, so the scene uses its plain look —', e.message);
          FX.ok = false;
        }
      }
      if (!shaded) {
        // plain look: the wall picture, darkened, with the machinery on top and glows for light
        image(ART.alb, 0, 0);
        noStroke();
        fill(0, 0, 0, 120);
        rect(0, 0, W, H);
        this.drawLit(M);
        for (let i = 0; i < L.torches.length; i++) {
          const t = L.torches[i];
          this.glow(this.warmSprite(), t[0], t[1] - 10, 250 + 40 * noise(M.frame * 0.12 + i * 17), 0.55);
        }
      }
      this.drawFx(M);
    },

    // the light sprite is only needed by the plain look and by a few glows, so it is made once and shared
    warmSprite() {
      return this.sprites().warm;
    },
    sprites() {
      if (!ART.spr) {
        const mk = (r, g, b) => {
          const c = document.createElement('canvas');
          c.width = 256;
          c.height = 256;
          const x = c.getContext('2d');
          const grad = x.createRadialGradient(128, 128, 0, 128, 128, 128);
          grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
          grad.addColorStop(0.25, `rgba(${r},${g},${b},0.5)`);
          grad.addColorStop(0.6, `rgba(${r},${g},${b},0.14)`);
          grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
          x.fillStyle = grad;
          x.fillRect(0, 0, 256, 256);
          return { elt: c };
        };
        ART.spr = { warm: mk(255, 150, 60), cool: mk(110, 170, 255), gold: mk(255, 205, 80) };
      }
      return ART.spr;
    },

    // every light the shader uses: x, y, radius, strength, and a colour
    lights(M) {
      const lp = new Float32Array(64);
      const lc = new Float32Array(48);
      let n = 0;
      const add = (x, y, r, s, c) => {
        if (n >= 16 || s <= 0) return;
        lp.set([x, y, r, s], n * 4);
        lc.set(c, n * 3);
        n++;
      };
      for (let i = 0; i < L.torches.length; i++) {
        const t = L.torches[i];
        const f = noise(M.frame * 0.12 + i * 17);
        add(t[0], t[1] - 14, 420 + 40 * f, 1.5 + 0.6 * f + 0.7 * this.flare, [1.0, 0.6, 0.28]);
      }
      add(L.window.x, L.window.y, 460, 0.9, [0.42, 0.58, 0.95]); // moonlight
      const rf = this.runeFrames[0];
      const hot = rf >= 0 ? constrain(1 - (M.frame - rf) / 40, 0, 1) : 0;
      add(L.rune.x, L.rune.y, 190, 0.5 + 1.4 * hot, [0.45, 0.72, 1.0]);
      const open = constrain((this.gateRest - this.gate.position.y) / 75, 0, 1);
      add(L.gate.x, 585, 250, 1.5 * open, [1.0, 0.8, 0.33]); // the vault
      const co = this.chestFrame < 0 ? 0 : constrain((M.frame - this.chestFrame) / 16, 0, 1);
      add(L.chest.x, 650, 210, 1.4 * co, [1.0, 0.8, 0.33]);
      if (M.state === 'run' && M.ballVisible) add(M.x, M.y, 230, 1.0, [1.0, 0.55, 0.25]); // the ball lights the wall as it rolls
      const kw = this.kn.wake >= 0 ? constrain(1 - (M.frame - this.kn.wake) / 18, 0, 1) : 0;
      add(KNIGHT_HOME.x, KNIGHT_HOME.y - 44, 300, 2.0 * kw, [0.5, 0.75, 1.0]); // the blue flash as he wakes
      const ff = this.fireFrame >= 0 ? constrain(1 - (M.frame - this.fireFrame) / 12, 0, 1) : 0;
      add(MUZZLE.x + 10, MUZZLE.y, 430, 2.6 * ff, [1.0, 0.76, 0.4]); // muzzle flash
      if (rf >= 0 && M.frame - rf < L.sparkFrames) {
        const p = bez(GROOVE, (M.frame - rf) / L.sparkFrames);
        add(p.x, p.y, 150, 1.1, [0.45, 0.72, 1.0]); // the spark
      }
      if (this.tripFrame >= 0 && M.frame - this.tripFrame < L.tripFrames) {
        const p = bez(TRIP, (M.frame - this.tripFrame) / L.tripFrames);
        add(p.x, p.y, 140, 1.0, [1.0, 0.76, 0.4]); // the pulse
      }
      return { lp, lc };
    },

    shade(M) {
      const W = SPEC.W;
      const H = SPEC.H;
      const { lp, lc } = this.lights(M);
      const pg = FX.pg;
      const sh = FX.sh;
      pg.shader(sh);
      sh.setUniform('uBg', ART.alb);
      sh.setUniform('uNrm', ART.nrm);
      sh.setUniform('uObj', FX.layer);
      sh.setUniform('uRes', [W, H]);
      sh.setUniform('uTime', M.frame / 30);
      sh.setUniform('uLP', Array.from(lp));
      sh.setUniform('uLC', Array.from(lc));
      sh.setUniform('uAmb', [0.34, 0.34, 0.4]);
      pg.noStroke();
      pg.rect(0, 0, W, H);
      image(pg, 0, 0);
    },

    /* ------------------------------------------------------------------ drawing helpers */
    // an additive glow, drawn from a pre-made light sprite
    glow(spr, x, y, r, a) {
      const c = drawingContext;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = constrain(a, 0, 1);
      c.drawImage(spr.elt, x - r, y - r, r * 2, r * 2);
      c.restore();
    },

    // a rectangle filled with one of the stone, wood or iron textures, shaded so it reads as a solid
    tex(pat, x, y, w, h, o = {}) {
      const c = drawingContext;
      c.save();
      const ox = o.ox || 0;
      const oy = o.oy || 0;
      c.translate(ox, oy);
      c.fillStyle = pat;
      c.fillRect(x - ox, y - oy, w, h);
      c.translate(-ox, -oy);
      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, `rgba(255,240,215,${o.hi === undefined ? 0.3 : o.hi})`);
      g.addColorStop(0.3, 'rgba(255,255,255,0)');
      g.addColorStop(0.75, 'rgba(0,0,0,0.06)');
      g.addColorStop(1, `rgba(0,0,12,${o.lo === undefined ? 0.5 : o.lo})`);
      c.fillStyle = g;
      c.fillRect(x, y, w, h);
      if (o.edge !== false) {
        c.strokeStyle = 'rgba(8,6,12,0.75)';
        c.lineWidth = 1.4;
        c.strokeRect(x + 0.7, y + 0.7, w - 1.4, h - 1.4);
      }
      c.restore();
    },

    // a shiny ball: used for the mace head, the cannonball and the bell's clapper
    metalBall(x, y, r, base) {
      const c = drawingContext;
      c.save();
      const g = c.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r * 1.05);
      g.addColorStop(0, `rgb(${base[0] + 110},${base[1] + 110},${base[2] + 110})`);
      g.addColorStop(0.35, `rgb(${base[0]},${base[1]},${base[2]})`);
      g.addColorStop(1, `rgb(${base[0] * 0.2},${base[1] * 0.2},${base[2] * 0.22})`);
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.6)';
      c.lineWidth = 1.2;
      c.stroke();
      c.restore();
    },

    slab(x1, y1, x2, y2, i, th = 12) {
      const ang = atan2(y2 - y1, x2 - x1);
      const len = dist(x1, y1, x2, y2);
      push();
      translate((x1 + x2) / 2, (y1 + y2) / 2);
      rotate(ang);
      noStroke();
      fill(0, 0, 0, 80);
      rect(-len / 2, th / 2, len, 9, 3);
      this.tex(ART.tex.stone, -len / 2, -th / 2, len, th, { ox: i * 53, oy: i * 29 });
      stroke(10, 8, 14, 170);
      strokeWeight(1.3);
      for (let x = -len / 2 + 40; x < len / 2 - 10; x += 74) line(x, -th / 2, x, th / 2);
      stroke(190, 180, 200, 70);
      strokeWeight(1);
      line(-len / 2 + 2, -th / 2 + 1.5, len / 2 - 2, -th / 2 + 1.5);
      pop();
    },

    // wedges of stone that look like they hold each long ramp into the wall
    corbels(w) {
      const s = w.seg;
      const len = dist(s.x1, s.y1, s.x2, s.y2);
      if (len < 140 || Math.abs(s.y2 - s.y1) > 0.45 * len) return;
      noStroke();
      const c = drawingContext;
      for (const t of [0.2, 0.5, 0.8]) {
        const x = lerp(s.x1, s.x2, t);
        const y = lerp(s.y1, s.y2, t) + 5;
        fill(0, 0, 0, 80);
        triangle(x - 12, y + 3, x + 16, y + 3, x + 2, y + 34);
        c.save();
        c.beginPath();
        c.moveTo(x - 13, y);
        c.lineTo(x + 13, y);
        c.lineTo(x, y + 30);
        c.closePath();
        c.clip();
        c.fillStyle = ART.tex.stone;
        c.fillRect(x - 14, y, 28, 31);
        const g = c.createLinearGradient(x - 13, 0, x + 13, 0);
        g.addColorStop(0, 'rgba(255,240,220,0.25)');
        g.addColorStop(1, 'rgba(0,0,10,0.5)');
        c.fillStyle = g;
        c.fillRect(x - 14, y, 28, 31);
        c.restore();
      }
    },

    mossOn(w, spots) {
      const s = w.seg;
      const ang = atan2(s.y2 - s.y1, s.x2 - s.x1);
      const nx = Math.sin(ang);
      const ny = -Math.cos(ang);
      noStroke();
      for (const m of spots) {
        const px = lerp(s.x1, s.x2, m.t);
        const py = lerp(s.y1, s.y2, m.t);
        const side = m.top ? 6 : -6;
        push();
        translate(px + nx * side, py + ny * side);
        rotate(ang);
        fill(52, 98, 50, 220);
        ellipse(0, 0, m.s * 1.7, m.s * 0.6);
        fill(96, 148, 80, 160);
        ellipse(-m.s * 0.2, m.top ? -1 : 1, m.s * 0.9, m.s * 0.3);
        pop();
      }
    },

    flame(x, y, w, h, sway) {
      beginShape();
      vertex(x - w / 2, y);
      bezierVertex(x - w / 2, y - h * 0.5, x - w * 0.15, y - h * 0.6, x + sway, y - h);
      bezierVertex(x + w * 0.15, y - h * 0.6, x + w / 2, y - h * 0.5, x + w / 2, y);
      bezierVertex(x + w / 4, y + w * 0.3, x - w / 4, y + w * 0.3, x - w / 2, y);
      endShape(CLOSE);
    },

    // a chain: links along a curve (curve = four points), with the same links alternating face-on and edge-on
    chainAlong(path, t0 = 0, t1 = 1, sag = 0) {
      const steps = 34;
      noFill();
      for (let i = 0; i < steps; i++) {
        const t = lerp(t0, t1, i / steps);
        const p = bez(path, t);
        const q = bez(path, Math.min(1, t + 0.01));
        const a = atan2(q.y - p.y, q.x - p.x);
        push();
        translate(p.x, p.y + Math.sin(t * Math.PI) * sag);
        rotate(a);
        stroke(26, 24, 30);
        strokeWeight(4.4);
        ellipse(0, 0, i % 2 ? 9 : 5, i % 2 ? 5 : 8);
        stroke(150, 144, 156);
        strokeWeight(2);
        ellipse(0, 0, i % 2 ? 9 : 5, i % 2 ? 5 : 8);
        pop();
      }
    },

    /* ------------------------------------------------------------------ pass 1: everything that takes light */
    drawLit(M) {
      this.decor(M);
      this.bats(M);
      for (let i = 0; i < L.torches.length; i++) this.torchBody(L.torches[i]);
      this.alcove(M);
      this.pit(M);
      this.walls.forEach((w, i) => {
        this.corbels(w);
        this.slab(w.seg.x1, w.seg.y1, w.seg.x2, w.seg.y2, i);
        this.mossOn(w, this.moss[i]);
      });
      this.cannonDraw(M);
      this.tripDraw(M);
      this.bridgeDraw(M);
      this.clockwork(M);
      this.trapDraw(M);
      this.knightDraw(M);
      this.beamAndGate(M);
      this.blockAndMace(M);
      this.bellDraw(M);
      this.chestDraw(M);
    },

    decor(M) {
      noStroke();
      // the plaque: the title and the maker's name, cut into stone
      push();
      translate(380, 62);
      fill(0, 0, 0, 100);
      rect(-166, -30, 340, 76, 8);
      this.tex(ART.tex.stone, -170, -36, 340, 72, { ox: 40, oy: 80, hi: 0.4 });
      fill(40, 36, 48);
      for (const [cx, cy] of [[-156, -22], [156, -22], [-156, 22], [156, 22]]) circle(cx, cy, 6);
      fill(150, 140, 160, 120);
      for (const [cx, cy] of [[-156, -22], [156, -22], [-156, 22], [156, 22]]) circle(cx - 1, cy - 1, 2);
      textAlign(CENTER, CENTER);
      textFont('Georgia');
      textStyle(BOLD);
      textSize(27);
      fill(235, 225, 200, 70);
      text('THE VAULT OPENS', 1, -7); // the lit lower lip of the cut letters
      fill(14, 12, 18);
      text('THE VAULT OPENS', 0, -9);
      textStyle(NORMAL);
      textSize(12);
      fill(235, 225, 200, 70);
      text('— LUNA HERNANDEZ —', 1, 17);
      fill(14, 12, 18);
      text('— LUNA HERNANDEZ —', 0, 16);
      pop();

      // the barred cell window: a stone frame, dark glass and iron bars
      push();
      translate(L.window.x, L.window.y - 30);
      fill(0, 0, 0, 90);
      rect(-44, -14, 88, 108, 44, 44, 4, 4);
      drawingContext.save();
      drawingContext.beginPath();
      drawingContext.roundRect(-44, -18, 88, 108, [44, 44, 4, 4]);
      drawingContext.clip();
      this.tex(ART.tex.stone, -44, -18, 88, 108, { ox: 90, oy: 20, edge: false });
      drawingContext.restore();
      fill(6, 8, 16);
      rect(-34, -10, 68, 92, 34, 34, 2, 2);
      for (let x = -20; x <= 20; x += 20) this.tex(ART.tex.iron, x - 3, -8, 6, 90, { edge: false, oy: x });
      this.tex(ART.tex.iron, -34, 24, 68, 6, { edge: false });
      pop();

      // hanging chains and shackles
      for (const [cx, len] of [[200, 120], [470, 70], [1100, 90]]) {
        const sw = Math.sin(M.frame * 0.02 + cx) * 3 * (1 + 3 * this.flare);
        noFill();
        for (let y = 0; y < len; y += 11) {
          const sx = cx + sw * (y / len);
          stroke(20, 18, 24);
          strokeWeight(4.4);
          ellipse(sx, y + 5, y % 22 ? 7 : 5, 12);
          stroke(140, 134, 148);
          strokeWeight(2);
          ellipse(sx, y + 5, y % 22 ? 7 : 5, 12);
        }
        noStroke();
        this.metalBall(cx + sw, len + 7, 7, [90, 86, 100]);
      }

      // skulls and bones in the dark corners
      for (const [sx, sy, s] of [[70, 700, 1], [112, 708, 0.8], [760, 706, 0.9], [804, 712, 0.75], [560, 710, 0.7]]) {
        push();
        translate(sx, sy);
        scale(s);
        stroke(150, 140, 120);
        strokeWeight(4);
        line(-28, 6, 22, 14);
        line(-24, 14, 26, 4);
        noStroke();
        const c = drawingContext;
        const g = c.createRadialGradient(-5, -12, 2, 0, -6, 17);
        g.addColorStop(0, '#f1e9d2');
        g.addColorStop(0.7, '#c9bea0');
        g.addColorStop(1, '#8a7f66');
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(0, -6, 15, 13, 0, 0, Math.PI * 2);
        c.fill();
        c.fillRect(-8, 3, 16, 9);
        fill(10, 8, 12);
        ellipse(-6, -7, 7, 8);
        ellipse(6, -7, 7, 8);
        triangle(0, -2, -2.5, 3, 2.5, 3);
        stroke(10, 8, 12, 160);
        strokeWeight(1);
        for (let k = -6; k <= 6; k += 4) line(k, 5, k, 11);
        pop();
      }

      // tattered banners hung from the underside of the middle ramp
      this.banner(M, 262, 392, 46, 100, 0);
      this.banner(M, 800, 362, 46, 106, 2);

      // a cobweb in the top left corner
      stroke(210, 210, 225, 80);
      strokeWeight(1);
      noFill();
      for (let r = 20; r <= 80; r += 20) arc(0, 0, r * 2, r * 2, 0, HALF_PI);
      for (let a = 0.1; a < HALF_PI; a += 0.38) line(0, 0, cos(a) * 82, sin(a) * 82);
    },

    banner(M, x, yTop, w, h, seed) {
      push();
      translate(x, yTop);
      noStroke();
      this.tex(ART.tex.iron, -w / 2 - 6, -3, w + 12, 6, { edge: false });
      fill(0, 0, 0, 70);
      beginShape();
      vertex(-w / 2 + 4, 2);
      vertex(w / 2 + 4, 2);
      vertex(w / 2 + 4, h);
      vertex(4, h - 16);
      vertex(-w / 2 + 4, h);
      endShape(CLOSE);
      const sway = Math.sin(M.frame * (0.04 + 0.25 * this.flare) + seed) * 3 * (1 + 3 * this.flare);
      const c = drawingContext;
      const g = c.createLinearGradient(-w / 2, 0, w / 2, 0);
      g.addColorStop(0, '#6e141c');
      g.addColorStop(0.5, '#9a2230');
      g.addColorStop(1, '#6e141c');
      c.fillStyle = g;
      beginShape();
      vertex(-w / 2, 0);
      vertex(w / 2, 0);
      vertex(w / 2 + sway * 0.4, h * 0.5);
      vertex(w / 2 + sway, h);
      vertex(sway * 0.5, h - 16);
      vertex(-w / 2 + sway, h);
      vertex(-w / 2 + sway * 0.4, h * 0.5);
      endShape(CLOSE);
      fill(60, 8, 14, 150);
      for (let k = 0; k < 4; k++) rect(-w / 2 + 4 + k * (w / 4.2), 0, 2, h * 0.85); // folds
      fill(226, 178, 68);
      translate(sway * 0.3, h * 0.38);
      this.flame(0, 14, 20, 30, 0);
      fill(122, 26, 34);
      this.flame(0, 12, 8, 14, 0);
      pop();
    },

    // bats asleep until the rune wakes them
    bats(M) {
      const since = M.frame - this.batsFrame;
      [[60, 24], [84, 24], [1140, 24], [1164, 24]].forEach(([x, y], k) => {
        noStroke();
        if (this.batsFrame < 0) {
          fill(18, 16, 24);
          ellipse(x, y + 8, 9, 14);
          triangle(x - 5, y + 2, x - 2, y + 6, x - 6, y + 12);
          triangle(x + 5, y + 2, x + 2, y + 6, x + 6, y + 12);
          fill(255, 80, 60);
          circle(x - 1.5, y + 11, 1.4);
          circle(x + 1.5, y + 11, 1.4);
        } else {
          const t = since / 100;
          if (t > 2.4) return;
          const dir = k % 2 ? 1 : -1;
          const px = x + dir * (160 + k * 55) * t * (x > 600 ? -1 : 1);
          const py = y + 12 + (60 + k * 22) * t + Math.sin(M.frame * 0.35 + k) * 9;
          const w = Math.sin(M.frame * 0.9 + k * 1.7) * 9;
          fill(18, 16, 24);
          ellipse(px, py, 9, 11);
          triangle(px - 3, py - 1, px - 24, py - w - 4, px - 14, py + 6);
          triangle(px + 3, py - 1, px + 24, py - w - 4, px + 14, py + 6);
          triangle(px - 3, py - 5, px - 1, py - 9, px + 1, py - 5);
        }
      });
    },

    torchBody(t) {
      const x = t[0];
      const y = t[1];
      noStroke();
      fill(0, 0, 0, 70);
      rect(x - 13, y + 27, 30, 6, 2);
      this.tex(ART.tex.iron, x - 14, y + 24, 28, 6, { edge: false });
      this.tex(ART.tex.iron, x - 3, y + 18, 6, 12, { edge: false });
      push();
      translate(x, y);
      this.tex(ART.tex.wood, -5, -4, 10, 28, { ox: x, edge: false });
      pop();
      const c = drawingContext;
      c.save();
      c.beginPath();
      c.moveTo(x - 12, y - 14);
      c.lineTo(x + 12, y - 14);
      c.lineTo(x + 7, y + 2);
      c.lineTo(x - 7, y + 2);
      c.closePath();
      c.clip();
      c.fillStyle = ART.tex.iron;
      c.fillRect(x - 14, y - 16, 28, 20);
      c.restore();
      fill(130, 124, 138);
      rect(x - 12, y - 15, 24, 2.5, 1);
      fill(255, 140, 50, 90); // the cup is full of glowing coals
      ellipse(x, y - 14, 18, 4);
    },

    alcove(M) {
      const x = L.gate.x;
      const open = constrain((this.gateRest - this.gate.position.y) / 75, 0, 1);
      noStroke();
      fill(6, 4, 9);
      rect(x - 46, 520, 92, 120, 46, 46, 0, 0);
      // the arch of stone round it
      const c = drawingContext;
      c.save();
      c.fillStyle = ART.tex.stone;
      c.fillRect(x - 58, 505, 12, 135);
      c.fillRect(x + 46, 505, 12, 135);
      c.beginPath();
      c.arc(x, 520, 58, Math.PI, Math.PI * 2);
      c.arc(x, 522, 46, Math.PI * 2, Math.PI, true);
      c.closePath();
      c.fill();
      const g = c.createLinearGradient(x - 58, 0, x + 58, 0);
      g.addColorStop(0, 'rgba(255,240,220,0.25)');
      g.addColorStop(0.5, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,10,0.45)');
      c.fillStyle = g;
      c.fillRect(x - 58, 462, 116, 178);
      c.restore();
      this.tex(ART.tex.stone, x - 6, 464, 12, 12, { edge: true, hi: 0.5 }); // keystone
      // a skull carved into the keystone
      fill(214, 206, 186);
      ellipse(x, 470, 15, 13);
      fill(16, 14, 18);
      circle(x - 3, 469, 4);
      circle(x + 3, 469, 4);
      // gold on the vault floor, only seen once the gate is up
      for (let i = 0; i < 9; i++) {
        this.metalBall(x - 34 + i * 8.5, 628 - (i % 3) * 3, 5.5, [210 * (0.2 + 0.8 * open) + 20, 160 * (0.2 + 0.8 * open) + 20, 40]);
      }
    },

    pit(M) {
      const p = L.pit;
      noStroke();
      fill(4, 3, 7);
      rect(p.x1 - 2, p.top - 8, p.x2 - p.x1 + 4, p.bottom - p.top + 14);
      for (let x = p.x1 + 10; x < p.x2 - 4; x += 15) {
        const c = drawingContext;
        const g = c.createLinearGradient(x - 6, 0, x + 6, 0);
        g.addColorStop(0, '#b8b2c4');
        g.addColorStop(0.5, '#6c667a');
        g.addColorStop(1, '#2c2834');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(x - 6, p.bottom - 3);
        c.lineTo(x + 6, p.bottom - 3);
        c.lineTo(x, p.bottom - 32);
        c.closePath();
        c.fill();
      }
      fill(214, 206, 186); // a bone or two among the spikes
      rect(p.x1 + 22, p.bottom - 7, 26, 4, 2);
      circle(p.x1 + 22, p.bottom - 6, 6);
    },

    /* the cannon: a bronze barrel on an oak carriage, standing on its stone shelf */
    cannonDraw(M) {
      const cn = L.cannon;
      const rc = this.recoil * 12;
      push();
      translate(cn.x, cn.y);
      noStroke();
      const c = drawingContext;
      // carriage
      push();
      translate(-rc * 0.3, 0);
      this.tex(ART.tex.wood, -26, 4, 54, 12, { ox: 30 });
      this.tex(ART.tex.wood, -22, 2, 6, 14, { edge: true });
      for (const wx of [-14, 16]) {
        c.save();
        c.translate(wx, 11);
        c.strokeStyle = '#151218';
        c.lineWidth = 3;
        c.fillStyle = ART.tex.wood;
        c.beginPath();
        c.arc(0, 0, 11, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.strokeStyle = '#2a2530';
        c.lineWidth = 1.6;
        for (let k = 0; k < 4; k++) {
          c.rotate(Math.PI / 4);
          c.beginPath();
          c.moveTo(-10, 0);
          c.lineTo(10, 0);
          c.stroke();
        }
        c.restore();
      }
      pop();
      // barrel: a tapered cylinder, shaded across its width
      push();
      translate(-rc, 0);
      const len = cn.len;
      const g = c.createLinearGradient(0, -11, 0, 11);
      g.addColorStop(0, '#f0c06a');
      g.addColorStop(0.3, '#b8802f');
      g.addColorStop(0.7, '#6d4616');
      g.addColorStop(1, '#2b1a08');
      c.fillStyle = g;
      c.strokeStyle = 'rgba(10,6,2,0.8)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-12, -11);
      c.lineTo(len - 4, -8);
      c.lineTo(len - 4, 8);
      c.lineTo(-12, 11);
      c.closePath();
      c.fill();
      c.stroke();
      fill(220, 170, 80);
      rect(len - 12, -10, 5, 20, 1);
      rect(14, -11, 4, 22, 1);
      fill(6, 4, 4);
      ellipse(len - 3, 0, 6, 12); // the bore
      this.metalBall(-14, 0, 6, [170, 120, 50]); // the breech knob
      pop();
      // the fuse and its touch-hole
      stroke(150, 130, 100);
      strokeWeight(2);
      noFill();
      bezier(-14, -9, -20, -16, -26, -14, -18, -14);
      pop();
      // powder barrels beside it
      for (const [bx, by] of [[596, 62]]) {
        push();
        translate(bx, by);
        noStroke();
        this.tex(ART.tex.wood, -9, -26, 18, 26, { ox: 20 });
        this.tex(ART.tex.iron, -10, -22, 20, 3, { edge: false });
        this.tex(ART.tex.iron, -10, -8, 20, 3, { edge: false });
        pop();
      }
    },

    /* the lever the rising gate pulls, and the chain that carries the pulse to the drawbridge hook */
    tripDraw(M) {
      const rise = constrain((this.gateRest - this.gate.position.y) / 60, 0, 1);
      const lv = L.lever;
      // the chain along the wall, sagging a little
      this.chainAlong(TRIP, 0, 1, 7);
      // iron wall hook the bridge's chain is caught on
      push();
      translate(L.hook.x, L.hook.y);
      noFill();
      stroke(20, 18, 24);
      strokeWeight(5);
      const open = this.bridgeFree ? 0.7 : 0;
      rotate(open);
      arc(0, 0, 18, 18, -0.3, PI + 0.3);
      stroke(150, 144, 156);
      strokeWeight(2);
      arc(0, 0, 18, 18, -0.3, PI + 0.3);
      pop();
      noStroke();
      // the bridge's tip chain, from the tip to the hook; it hangs loose once the hook has let go
      push();
      stroke(20, 18, 24);
      strokeWeight(4);
      if (!this.bridgeFree) line(TIP.x, TIP.y, L.hook.x - 4, L.hook.y + 6);
      pop();
      // the lever: a brass handle on an iron plate, lifted by a short chain from the gate
      push();
      translate(lv.x, lv.y);
      noStroke();
      this.tex(ART.tex.iron, -12, -8, 24, 16, { edge: true });
      rotate(-0.15 - rise * 1.0);
      const c = drawingContext;
      const g = c.createLinearGradient(0, -4, 0, 4);
      g.addColorStop(0, '#f0d080');
      g.addColorStop(0.5, '#b08430');
      g.addColorStop(1, '#4a3410');
      c.fillStyle = g;
      c.fillRect(0, -4, lv.len, 8);
      this.metalBall(lv.len, 0, 6, [200, 150, 60]);
      this.metalBall(0, 0, 5, [90, 86, 100]);
      pop();
      stroke(20, 18, 24);
      strokeWeight(2);
      const ang = -0.15 - rise;
      const lx = lv.x + Math.cos(ang) * lv.len;
      const ly = lv.y + Math.sin(ang) * lv.len;
      line(lx, ly, L.gate.x - 6, this.gate.position.y - L.gate.h / 2);
    },

    bridgeDraw(M) {
      const br = L.bridge;
      const b = this.bridge;
      push();
      translate(b.position.x, b.position.y);
      rotate(b.angle);
      noStroke();
      fill(0, 0, 0, 55);
      rect(-br.len / 2, 6, br.len, 5, 2);
      this.tex(ART.tex.wood, -br.len / 2, -6, br.len, 12, { ox: 33 });
      stroke(30, 18, 8, 190);
      strokeWeight(1);
      for (let x = -br.len / 2 + 20; x < br.len / 2; x += 20) line(x, -6, x, 6);
      noStroke();
      this.tex(ART.tex.iron, -br.len / 2, -7, 8, 14, { edge: true });
      this.tex(ART.tex.iron, br.len / 2 - 8, -7, 8, 14, { edge: true });
      this.metalBall(-br.len / 2 + 4, 0, 5.5, [80, 76, 90]);
      pop();
    },

    // the plinth, and the knight: a stone statue until the rune wakes him, then a knight in steel
    knightDraw(M) {
      const kn = this.kn;
      // the plinth he stands on, tilted to sit on ramp A
      push();
      translate(KNIGHT_HOME.x, KNIGHT_HOME.y + 1);
      rotate(Math.atan((L.rampA[3] - L.rampA[1]) / (L.rampA[2] - L.rampA[0])));
      noStroke();
      this.tex(ART.tex.stone, -22, -8, 44, 10, { ox: 12, oy: 70 });
      pop();
      const w = kn.wake >= 0 ? constrain((M.frame - kn.wake) / 14, 0, 1) : 0;
      if (kn.wake < 0 || M.frame < kn.wake + 12) {
        // still on the plinth: a statue, shaking off its stone as the blue light runs over it
        this.drawKnight(KNIGHT_HOME.x, KNIGHT_HOME.y - 1, {
          face: 1, pose: 'idle', phase: 0, lean: 0.136, w, t: M.frame, cape: 0, plume: 0, anger: 0, visor: 0, angryT: -1, land: 0,
        });
        kn.eye = w > 0 ? { x: KNIGHT_HOME.x + 10, y: KNIGHT_HOME.y - 91, w, red: 0 } : null;
      } else {
        const at = kn.pose === 'angry' ? kn.angryT : -1;
        const anger = at >= 0 ? constrain(at / 10, 0, 1) : 0;
        const visor = at >= 0 ? constrain((at - 2) / 5, 0, 1) : 0;
        this.drawKnight(kn.x, kn.y, {
          face: kn.face, pose: kn.pose, phase: kn.phase, lean: kn.lean, w: 1, t: M.frame,
          cape: kn.cape, plume: kn.plume, anger, visor, angryT: at, land: kn.land,
        });
        kn.eye = visor < 0.5 ? { x: kn.x + kn.face * 11, y: kn.y - 91 + (kn.pose === 'run' ? 3 : 0), w: 1, red: anger } : null;
      }
    },

    /* One knight, feet at (x, y). K carries everything that changes from frame to frame:
     *   face (1 = right, -1 = left), pose (idle, run, leap, skid or angry), phase (how far through his stride),
     *   lean, w (0 = stone statue ... 1 = steel), t (time), cape and plume (spring positions),
     *   anger (0..1: how red his face is), visor (0..1: how far it is raised), angryT (frames since he got angry), land.
     * Angles are measured from straight down, positive = forward. */
    drawKnight(x, y, K) {
      const c = drawingContext;
      const T = ART.tex;
      const w = K.w;
      const pose = K.pose;
      const anger = K.anger || 0;
      const visor = K.visor || 0;
      const s = Math.sin(K.phase);
      const co = Math.cos(K.phase);
      const at = K.angryT;

      // the pose
      let legA = 0.04;
      let legB = -0.04;
      let kA = 0.1;
      let kB = 0.1;
      let armS = 1.0; // the sword arm (near side)
      let kbS = 1.0;
      let armH = 0.9; // the shield arm (far side)
      let kbH = 1.2;
      let sword = 0.5;
      let bob = Math.sin(K.t * 0.08) * 0.5; // breathing
      let torso = 0.03;
      let shake = 0;
      if (pose === 'run') {
        legA = 0.9 * s;
        legB = -0.9 * s;
        kA = 0.18 + 1.05 * Math.max(0, co); // the knee only bends while the leg swings forward
        kB = 0.18 + 1.05 * Math.max(0, -co);
        armS = -0.95 * s + 0.5; // the arms swing against the legs
        armH = 0.95 * s + 0.5;
        kbS = 1.0;
        kbH = 1.0;
        sword = 0.95 + 0.25 * s;
        bob = -3.2 * Math.abs(s) + 1.5;
        torso = 0.16 + 0.04 * Math.cos(2 * K.phase);
      } else if (pose === 'leap') {
        legA = 1.0;
        legB = -0.8;
        kA = 0.6;
        kB = 1.1;
        armS = 2.5;
        kbS = 0.3;
        armH = 1.8;
        kbH = 0.5;
        sword = 1.5;
        torso = 0.28;
        bob = -2;
      } else if (pose === 'skid') {
        legA = 0.95;
        legB = 0.55;
        kA = 0.12;
        kB = 0.4;
        armS = 1.5;
        kbS = 0.6;
        armH = 1.2;
        kbH = 0.8;
        sword = 0.4;
        torso = -0.22;
        bob = 3;
      } else if (pose === 'angry') {
        const sp = Math.sin(at * 0.55);
        const ar = Math.sin(at * 1.9);
        legA = 0.06 + 0.3 * Math.max(0, sp); // he stamps one foot, then the other
        kA = 0.1 + 1.0 * Math.max(0, sp);
        legB = -0.06 + 0.3 * Math.max(0, -sp);
        kB = 0.1 + 1.0 * Math.max(0, -sp);
        armS = 2.0 + 0.3 * ar; // the sword is shaken in front of him, clear of his face
        kbS = 0.9;
        sword = 0.15 + 0.3 * Math.sin(at * 1.9 + 0.5);
        armH = 1.0 + 0.5 * Math.sin(at * 1.3); // a fist pumps
        kbH = 1.1;
        torso = 0.1 + 0.05 * Math.sin(at * 1.7);
        bob = 2.5 * Math.abs(Math.cos(at * 0.55)) - 1;
        shake = Math.sin(at * 2.3) * 1.4 * anger;
      }
      const squash = 1 - 0.12 * (K.land / 7);
      const goldCol = `rgb(${150 + 76 * w},${146 + 30 * w},${158 - 92 * w})`;

      c.save();
      c.fillStyle = 'rgba(0,0,0,0.3)';
      c.beginPath();
      c.ellipse(x, y + 1, 25, 4.5, 0, 0, Math.PI * 2);
      c.fill();
      c.translate(x + shake, y);
      c.rotate(K.face * K.lean * 0.5);
      c.scale(K.face * KNIGHT_SCALE, KNIGHT_SCALE * squash);
      // one light for the whole figure: bright up and to the front, dark down and behind
      const shade = c.createLinearGradient(-18, -74, 18, -2);
      shade.addColorStop(0, 'rgba(235,240,255,0.5)');
      shade.addColorStop(0.28, 'rgba(255,255,255,0.1)');
      shade.addColorStop(0.55, 'rgba(0,0,12,0.12)');
      shade.addColorStop(1, 'rgba(0,0,22,0.68)');

      // a filled outline: stone while he is a statue, then steel (or cloth, or gold) as the magic reaches him
      const paint = (pathFn, mat, o = {}) => {
        c.save();
        c.beginPath();
        pathFn();
        if (mat === 'cloth') {
          c.fillStyle = w < 1 ? T.stone : T.cloth;
          c.fill();
          if (w > 0 && w < 1) {
            c.globalAlpha = w;
            c.fillStyle = T.cloth;
            c.fill();
            c.globalAlpha = 1;
          }
        } else if (mat === 'gold') {
          c.fillStyle = goldCol;
          c.fill();
        } else if (mat === 'dark') {
          c.fillStyle = o.color || '#2a1c14';
          c.fill();
        } else {
          if (w < 1) {
            c.fillStyle = T.stone;
            c.fill();
          }
          if (w > 0) {
            c.globalAlpha = w;
            c.fillStyle = T.steel;
            c.fill();
            c.globalAlpha = 1;
          }
        }
        if (!o.flat) {
          c.fillStyle = shade;
          c.fill();
        }
        if (o.dark) {
          c.fillStyle = 'rgba(4,3,10,0.4)';
          c.fill();
        }
        c.lineWidth = o.lw || 1.1;
        c.strokeStyle = 'rgba(8,6,12,0.92)';
        c.stroke();
        c.restore();
      };
      // a rounded limb segment, with a thin highlight along its lit side
      const bone = (x1, y1, x2, y2, wd, dark) => {
        c.save();
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.strokeStyle = 'rgba(8,6,12,0.92)';
        c.lineWidth = wd + 2.2;
        c.stroke();
        c.lineWidth = wd;
        if (w < 1) {
          c.strokeStyle = T.stone;
          c.stroke();
        }
        if (w > 0) {
          c.globalAlpha = w;
          c.strokeStyle = T.steel;
          c.stroke();
          c.globalAlpha = 1;
        }
        c.strokeStyle = shade;
        c.stroke();
        const len = Math.hypot(x2 - x1, y2 - y1) || 1;
        const nx = -(y2 - y1) / len;
        const ny = (x2 - x1) / len;
        c.beginPath();
        c.moveTo(x1 + nx * wd * 0.22, y1 + ny * wd * 0.22);
        c.lineTo(x2 + nx * wd * 0.22, y2 + ny * wd * 0.22);
        c.strokeStyle = `rgba(255,255,255,${0.12 + 0.4 * w})`;
        c.lineWidth = wd * 0.25;
        c.stroke();
        if (dark) {
          c.beginPath();
          c.moveTo(x1, y1);
          c.lineTo(x2, y2);
          c.strokeStyle = 'rgba(4,3,10,0.4)';
          c.lineWidth = wd;
          c.stroke();
        }
        c.restore();
      };
      const flamePath = (fx, fy, fw, fh) => {
        c.moveTo(fx - fw / 2, fy);
        c.bezierCurveTo(fx - fw / 2, fy - fh * 0.5, fx - fw * 0.15, fy - fh * 0.6, fx, fy - fh);
        c.bezierCurveTo(fx + fw * 0.15, fy - fh * 0.6, fx + fw / 2, fy - fh * 0.5, fx + fw / 2, fy);
        c.bezierCurveTo(fx + fw / 4, fy + fw * 0.3, fx - fw / 4, fy + fw * 0.3, fx - fw / 2, fy);
        c.closePath();
      };
      const Hy = -30 + bob;
      const leg = (a, kb, far) => {
        const k1 = { x: Math.sin(a) * 15, y: Hy + Math.cos(a) * 15 }; // the knee
        const b = a - kb;
        const f = { x: k1.x + Math.sin(b) * 15, y: k1.y + Math.cos(b) * 15 }; // the ankle
        bone(0, Hy, k1.x, k1.y, 8.6, far); // cuisse
        bone(k1.x, k1.y, f.x, f.y, 6.6, far); // greave
        paint(() => c.arc(k1.x + 1.2, k1.y, 4.4, 0, Math.PI * 2), 'steel', { dark: far }); // knee cop
        paint(() => {
          c.moveTo(f.x - 3.6, f.y - 3);
          c.lineTo(f.x + 3, f.y - 3.6);
          c.lineTo(f.x + 11, f.y + 0.6);
          c.lineTo(f.x + 11, f.y + 3.2);
          c.lineTo(f.x - 3.6, f.y + 3.2);
          c.closePath();
        }, 'steel', { dark: far }); // sabaton
      };
      // an arm from the shoulder (0, -21): upper arm, elbow, forearm, gauntlet; returns the hand
      const arm = (a, kb, far) => {
        const e = { x: Math.sin(a) * 11, y: -21 + Math.cos(a) * 11 };
        const bAng = a + kb;
        const h = { x: e.x + Math.sin(bAng) * 10.5, y: e.y + Math.cos(bAng) * 10.5 };
        bone(0, -21, e.x, e.y, 6.4, far);
        bone(e.x, e.y, h.x, h.y, 5.6, far);
        paint(() => c.arc(e.x, e.y, 3.5, 0, Math.PI * 2), 'steel', { dark: far });
        paint(() => c.arc(h.x, h.y, 3.9, 0, Math.PI * 2), 'steel', { dark: far });
        return h;
      };

      // 1: the cape, behind everything. It streams out as he speeds up.
      const cp = K.cape;
      const wave = Math.sin(K.t * 0.45) * 2.2 * cp;
      c.save();
      c.translate(0, Hy);
      c.rotate(torso);
      paint(() => {
        c.moveTo(-1, -22);
        c.quadraticCurveTo(-7 - cp * 13, -14, -11 - cp * 25, 3 - cp * 9 + wave);
        c.quadraticCurveTo(-8 - cp * 10, 9 + wave * 0.3, -2, 1);
        c.closePath();
      }, 'cloth', { dark: true, lw: 1 });
      c.restore();

      // 2: the legs, the far one first
      leg(legB, kB, true);
      leg(legA, kA, false);

      // 3: the body, in a frame that tilts forward at the hip
      c.save();
      c.translate(0, Hy);
      c.rotate(torso);
      const hH = arm(armH, kbH, true);
      // the breastplate, its centre ridge, and the lames across his belly
      paint(() => {
        c.moveTo(-8, 3);
        c.lineTo(-9.5, -15);
        c.quadraticCurveTo(-8, -22, 0, -23.5);
        c.quadraticCurveTo(8, -23, 11, -19);
        c.lineTo(9.5, -7);
        c.lineTo(8, 3);
        c.closePath();
      }, 'steel');
      c.save();
      c.lineCap = 'round';
      c.strokeStyle = `rgba(255,255,255,${0.1 + 0.45 * w})`;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(2.2, -21);
      c.lineTo(2.6, -1);
      c.stroke();
      c.strokeStyle = 'rgba(8,6,12,0.55)';
      c.lineWidth = 0.9;
      for (const ly of [-9, -5.5]) {
        c.beginPath();
        c.moveTo(-8.6, ly);
        c.quadraticCurveTo(0.5, ly + 2.2, 10, ly);
        c.stroke();
      }
      c.restore();
      paint(() => c.ellipse(2.6, -24, 6.4, 3.2, 0, 0, Math.PI * 2), 'steel'); // the gorget
      // the tabard hangs from the belt and swings with his legs
      const sw = (legA - legB) * 3.2;
      paint(() => {
        c.moveTo(-8.3, -0.5);
        c.lineTo(8.6, -0.5);
        c.lineTo(11 + sw * 0.6, 18);
        c.lineTo(4 + sw * 0.3, 16);
        c.lineTo(0, 19);
        c.lineTo(-4 + sw * 0.3, 16.5);
        c.lineTo(-11 + sw * 0.6, 18);
        c.closePath();
      }, 'cloth');
      c.save();
      c.strokeStyle = goldCol;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-11 + sw * 0.6, 17.4);
      c.lineTo(-4 + sw * 0.3, 15.8);
      c.lineTo(0, 18.2);
      c.lineTo(4 + sw * 0.3, 15.4);
      c.lineTo(11 + sw * 0.6, 17.2);
      c.stroke();
      c.restore();
      paint(() => flamePath(1 + sw * 0.15, 13, 6.4, 11), 'gold', { lw: 0.8 }); // the same flame as on the banners
      paint(() => c.rect(-8.8, -3.6, 17.6, 3.6), 'dark', { color: '#2c1b12', flat: true }); // the belt
      paint(() => c.rect(2.8, -4.1, 4.4, 4.6), 'gold', { lw: 0.8 });
      paint(() => c.ellipse(0.5, -21.5, 7.6, 6.2, 0, 0, Math.PI * 2), 'steel'); // the pauldron
      c.save();
      c.strokeStyle = `rgba(255,255,255,${0.15 + 0.4 * w})`;
      c.lineWidth = 0.9;
      c.beginPath();
      c.arc(0.5, -21.5, 5.3, 3.3, 5.5);
      c.stroke();
      c.restore();
      // the shield, held up by the far hand
      c.save();
      c.translate(hH.x + 5, hH.y + 1);
      c.rotate(-0.12 + (pose === 'angry' ? Math.sin(at * 1.3) * 0.1 : 0));
      const shieldPath = () => {
        c.moveTo(-7, -10);
        c.lineTo(8, -10);
        c.lineTo(8, 3);
        c.quadraticCurveTo(7, 12, 0.5, 17);
        c.quadraticCurveTo(-6, 12, -7, 3);
        c.closePath();
      };
      paint(shieldPath, 'cloth');
      c.save();
      c.beginPath();
      shieldPath();
      c.lineWidth = 2.4;
      if (w < 1) {
        c.strokeStyle = T.stone;
        c.stroke();
      }
      c.globalAlpha = w;
      c.strokeStyle = T.steel;
      c.stroke();
      c.restore();
      paint(() => flamePath(0.5, 9, 5.5, 10), 'gold', { lw: 0.7 });
      paint(() => c.arc(0.5, -3, 2.6, 0, Math.PI * 2), 'gold', { lw: 0.8 });
      c.restore();

      // the head: a great helm, its plume, its visor, and a face behind the visor
      const hx = 3;
      const hy = -35;
      const pl = K.plume;
      const wave2 = Math.sin(K.t * 0.5 + 1) * 2.6 * pl;
      paint(() => {
        c.moveTo(hx - 1, hy - 11);
        c.bezierCurveTo(hx - 6 - pl * 8, hy - 22 - pl * 2, hx - 14 - pl * 18, hy - 16 + wave2, hx - 20 - pl * 22, hy - 7 + wave2 * 1.3);
        c.bezierCurveTo(hx - 13 - pl * 12, hy - 12, hx - 6, hy - 6, hx - 3, hy - 9);
        c.closePath();
      }, 'cloth', { lw: 0.9 });
      paint(() => {
        c.moveTo(hx - 9, hy + 10);
        c.lineTo(hx - 9, hy - 3);
        c.quadraticCurveTo(hx - 8.5, hy - 13, hx + 1, hy - 13);
        c.quadraticCurveTo(hx + 10, hy - 13, hx + 10.5, hy - 2);
        c.lineTo(hx + 10.5, hy + 10);
        c.closePath();
      }, 'steel');
      if (visor > 0.02) {
        // a furious red face with a scowling brow and clenched teeth
        c.save();
        c.fillStyle = `rgb(${(226 - 12 * anger) | 0},${(184 - 138 * anger) | 0},${(152 - 112 * anger) | 0})`;
        c.beginPath();
        c.moveTo(hx + 0.5, hy - 8);
        c.lineTo(hx + 10.5, hy - 8);
        c.lineTo(hx + 11.5, hy + 1);
        c.lineTo(hx + 10.5, hy + 9);
        c.quadraticCurveTo(hx + 5, hy + 12, hx + 0.5, hy + 9);
        c.closePath();
        c.fill();
        c.strokeStyle = 'rgba(8,6,12,0.85)';
        c.lineWidth = 0.9;
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.9)';
        c.beginPath();
        c.ellipse(hx + 7, hy - 1.6, 2.6, 2, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#c01818';
        c.beginPath();
        c.arc(hx + 7.9, hy - 1.4, 1.1, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#1a0a08';
        c.lineWidth = 1.8; // the brow slants down toward the nose
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(hx + 3.2, hy - 6.2);
        c.lineTo(hx + 10, hy - 2.8);
        c.stroke();
        c.fillStyle = '#f4f0e6'; // clenched teeth
        c.fillRect(hx + 4.6, hy + 4.2, 6, 3.4);
        c.strokeStyle = '#1a0a08';
        c.lineWidth = 0.7;
        c.strokeRect(hx + 4.6, hy + 4.2, 6, 3.4);
        c.beginPath();
        c.moveTo(hx + 6.6, hy + 4.2);
        c.lineTo(hx + 6.6, hy + 7.6);
        c.moveTo(hx + 8.6, hy + 4.2);
        c.lineTo(hx + 8.6, hy + 7.6);
        c.moveTo(hx + 4.6, hy + 5.9);
        c.lineTo(hx + 10.6, hy + 5.9);
        c.stroke();
        c.restore();
      }
      // the visor plate swings up on its hinge
      c.save();
      c.translate(hx + 0.5, hy - 9);
      c.rotate(-visor * 1.45);
      paint(() => {
        c.moveTo(0, 0);
        c.lineTo(10.5, 0);
        c.lineTo(10.9, 18);
        c.lineTo(0, 18);
        c.closePath();
      }, 'steel');
      c.fillStyle = '#07050a';
      c.fillRect(3, 6.4, 8, 2.4); // the eye slit
      for (const [hxp, hyp] of [[5.5, 12], [8, 12], [5.5, 14.6], [8, 14.6], [7, 16.8]]) {
        c.beginPath();
        c.arc(hxp, hyp, 0.7, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      paint(() => {
        c.moveTo(hx - 7, hy - 12);
        c.quadraticCurveTo(hx + 1, hy - 18, hx + 9, hy - 12);
        c.lineTo(hx + 9, hy - 10.5);
        c.lineTo(hx - 7, hy - 10.5);
        c.closePath();
      }, 'steel', { lw: 0.9 });

      // the near arm and the sword
      const hS = arm(armS, kbS, false);
      c.save();
      c.translate(hS.x, hS.y);
      c.rotate(sword);
      paint(() => c.rect(-1.3, -3, 2.6, 8), 'dark', { color: '#3a2418', flat: true }); // grip
      paint(() => c.arc(0, 6.4, 2.2, 0, Math.PI * 2), 'gold', { lw: 0.8 }); // pommel
      paint(() => c.rect(-5.6, -5.2, 11.2, 2.6), 'gold', { lw: 0.9 }); // cross-guard
      c.save();
      const bg = c.createLinearGradient(-2.6, 0, 2.6, 0);
      const bl = (a, b) => Math.round(a + (b - a) * w);
      bg.addColorStop(0, `rgb(${bl(190, 244)},${bl(186, 247)},${bl(198, 255)})`);
      bg.addColorStop(0.55, `rgb(${bl(150, 190)},${bl(146, 196)},${bl(160, 212)})`);
      bg.addColorStop(1, `rgb(${bl(100, 112)},${bl(96, 118)},${bl(110, 138)})`);
      c.fillStyle = bg;
      c.beginPath();
      c.moveTo(-2.4, -5.4);
      c.lineTo(2.4, -5.4);
      c.lineTo(1.3, -36);
      c.lineTo(0, -41);
      c.lineTo(-1.3, -36);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(8,6,12,0.85)';
      c.lineWidth = 0.9;
      c.stroke();
      c.strokeStyle = 'rgba(70,76,96,0.7)'; // the fuller
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(0, -7);
      c.lineTo(0, -33);
      c.stroke();
      if (w > 0.9) {
        // a glint travels up the blade now and then
        const gy = -6 - ((K.t * 2.1) % 90);
        if (gy > -38) {
          c.clip();
          c.fillStyle = 'rgba(255,255,255,0.75)';
          c.fillRect(-3, gy, 6, 3);
        }
      }
      c.restore();
      c.restore();

      c.restore(); // the body frame
      c.restore();
    },

    // the curve of the cable from the pressure plate up to the gate's bolt (it straightens as the plate is pressed)
    trapRope(M) {
      const tr = L.trap;
      const plateTop = L.rampC1[1] + ((tr.plate - L.rampC1[0]) * (L.rampC1[3] - L.rampC1[1])) / (L.rampC1[2] - L.rampC1[0]) - 6.2;
      const tight = this.trapFrame >= 0 ? constrain((M.frame - this.trapFrame) / 5, 0, 1) : 0;
      const pull = this.trapFrame >= 0 ? constrain((M.frame - this.trapFrame - 6) / 3, 0, 1) : 0;
      return [
        [tr.plate, plateTop - 4],
        [tr.plate + 24 - 22 * tight, 560 + 8 * (1 - tight)],
        [tr.x + 60 - 6 * tight, 470 + 22 * (1 - tight)],
        [tr.x + 30 + pull * 15, 447.2],
      ];
    },

    // the drop-gate on the bottom ramp, its guide rails, and the pressure plate that sets it off
    trapDraw(M) {
      const tr = L.trap;
      const c = drawingContext;
      const g = this.gate2;
      const floorY = L.rampC1[1] + ((tr.x - L.rampC1[0]) * (L.rampC1[3] - L.rampC1[1])) / (L.rampC1[2] - L.rampC1[0]) - 6;
      noStroke();
      // iron guide rails either side, and the stone cap above
      this.tex(ART.tex.iron, tr.x - 17, 452, 6, floorY - 452, { edge: true });
      this.tex(ART.tex.iron, tr.x + 11, 452, 6, floorY - 452, { edge: true });
      this.tex(ART.tex.stone, tr.x - 25, 440, 50, 14, { ox: 21, oy: 3, hi: 0.4 });
      // the gate: iron bars and spikes, hanging by a short chain until the pin lets go
      push();
      translate(g.position.x, g.position.y);
      fill(0, 0, 0, 70);
      rect(-9, -tr.h / 2, 18, tr.h);
      for (let bx = -6; bx <= 6; bx += 6) {
        this.tex(ART.tex.iron, bx - 1.8, -tr.h / 2, 3.6, tr.h - 6, { edge: false, ox: bx * 9 });
        const gx = c.createLinearGradient(bx - 1.8, 0, bx + 1.8, 0);
        gx.addColorStop(0, '#9a94a6');
        gx.addColorStop(1, '#2a2632');
        c.save();
        c.fillStyle = gx;
        c.beginPath();
        c.moveTo(bx - 1.8, tr.h / 2 - 6);
        c.lineTo(bx + 1.8, tr.h / 2 - 6);
        c.lineTo(bx, tr.h / 2 + 4);
        c.closePath();
        c.fill();
        c.restore();
      }
      this.tex(ART.tex.iron, -9, -tr.h / 2 + 12, 18, 4, { oy: 5 });
      this.tex(ART.tex.iron, -9, 8, 18, 4, { oy: 9 });
      this.tex(ART.tex.iron, -10, -tr.h / 2, 20, 6, { oy: 3 });
      pop();
      // what holds the gate up: a chain on a ring, and an iron bolt through the ring. The bolt is pulled out by a cable
      // that runs down to the pressure plate, so pressing the plate yanks the bolt and the gate falls.
      const pull = this.trapFrame >= 0 ? constrain((M.frame - this.trapFrame - 6) / 3, 0, 1) : 0; // the bolt slides out
      noStroke();
      this.tex(ART.tex.iron, tr.x + 8, 434, 14, 26, { edge: true }); // the bracket the bolt slides in
      if (!this.trapFree) {
        stroke(20, 18, 24);
        strokeWeight(3);
        line(tr.x, 452, tr.x, g.position.y - tr.h / 2);
        stroke(150, 144, 156);
        strokeWeight(1.2);
        line(tr.x - 0.8, 452, tr.x - 0.8, g.position.y - tr.h / 2);
        noStroke();
        this.metalBall(tr.x, 453, 4.5, [120, 116, 130]); // the ring on the bolt
      } else {
        // the chain has gone limp and rides down with the gate
        noFill();
        for (let k = 0; k < 3; k++) {
          stroke(20, 18, 24);
          strokeWeight(3);
          ellipse(tr.x + Math.sin(M.frame * 0.3 + k) * 1.5, g.position.y - tr.h / 2 - 4 - k * 7, 4, 8);
        }
        noStroke();
      }
      this.tex(ART.tex.iron, tr.x - 4 + pull * 15, 444.4, 32, 5.6, { edge: true, oy: 3 }); // the bolt
      this.metalBall(tr.x + 28 + pull * 15, 447.2, 3.6, [130, 126, 140]);
      // the cable from the bolt's end down to the plate, slack until the plate is pressed and then pulled taut
      const cb = this.trapRope(M);
      noFill();
      stroke(20, 12, 6);
      strokeWeight(4.4);
      bezier(cb[0][0], cb[0][1], cb[1][0], cb[1][1], cb[2][0], cb[2][1], cb[3][0], cb[3][1]);
      stroke(150, 104, 58);
      strokeWeight(2.4);
      bezier(cb[0][0], cb[0][1], cb[1][0], cb[1][1], cb[2][0], cb[2][1], cb[3][0], cb[3][1]);
      noStroke();
      // the pressure plate: a stone tile set into the ramp that sinks when the ball rolls over it
      const press = this.trapFrame >= 0 ? constrain((M.frame - this.trapFrame) / 4, 0, 1) : 0;
      const slope = Math.atan((L.rampC1[3] - L.rampC1[1]) / (L.rampC1[2] - L.rampC1[0]));
      const py = L.rampC1[1] + ((tr.plate - L.rampC1[0]) * (L.rampC1[3] - L.rampC1[1])) / (L.rampC1[2] - L.rampC1[0]) - 6.2;
      push();
      translate(tr.plate, py + 3 * press);
      rotate(slope);
      fill(0, 0, 0, 90);
      rect(-19, 0, 38, 3);
      this.tex(ART.tex.stone, -18, -3, 36, 5, { ox: 9, oy: 55, edge: true });
      fill(255, 170, 70, 70 + 150 * press);
      rect(-12, -2, 24, 1.5, 1);
      pop();
    },

    // the angry emote: a cartoon speech bubble with a furious red face pops up over the knight's head
    angryBubble(M) {
      const kn = this.kn;
      if (kn.pose !== 'angry' || kn.angryT < 0) return;
      const t = kn.angryT;
      const k = Math.min(1, t / 9);
      const grown = t < 9 ? 1 - Math.pow(1 - k, 3) * Math.cos(k * 9) : 1; // overshoot, like a cartoon pop
      const sc = Math.max(0.02, grown) * (1 + 0.035 * Math.sin(t * 0.9));
      push();
      translate(kn.x + kn.face * 8, kn.y - 168);
      rotate(Math.sin(t * 0.8) * 0.05);
      scale(sc);
      const ink = color(26, 18, 30);
      stroke(ink);
      strokeWeight(4);
      fill(255, 252, 246);
      triangle(-9, 30, 11, 30, -1, 50); // the bubble's tail points down at him
      circle(0, 0, 76);
      noStroke();
      fill(255, 252, 246);
      ellipse(1, 30, 18, 6);
      // the face
      stroke(ink);
      strokeWeight(3);
      fill(228, 52, 40);
      circle(0, 2, 54);
      noStroke();
      fill(255, 120, 100, 160);
      ellipse(-11, -8, 14, 8); // a shine on the forehead
      stroke(ink);
      strokeWeight(5.5);
      strokeCap(ROUND);
      line(-20, -14, -4, -6); // thick brows, slanting down toward the middle
      line(20, -14, 4, -6);
      noStroke();
      fill(255);
      ellipse(-10, 0, 14, 11);
      ellipse(10, 0, 14, 11);
      fill(20, 8, 10);
      circle(-8, 2, 6);
      circle(8, 2, 6);
      fill(228, 52, 40);
      triangle(-18, -5, -3, -1, -18, 0); // heavy lids
      triangle(18, -5, 3, -1, 18, 0);
      stroke(ink);
      strokeWeight(2);
      fill(255, 252, 246);
      rect(-13, 12, 26, 11, 3); // clenched teeth
      strokeWeight(1.6);
      line(-6.5, 12, -6.5, 23);
      line(0, 12, 0, 23);
      line(6.5, 12, 6.5, 23);
      line(-13, 17.5, 13, 17.5);
      // steam puffs on either side
      noStroke();
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const ph = (t * 0.07 + i * 0.34) % 1;
          fill(255, 255, 255, 235 * (1 - ph));
          circle(side * (36 + ph * 12), -16 - ph * 24 + i * 3, 11 + 10 * ph);
        }
      }
      // and the little red anger mark that pops out of his temple
      push();
      translate(30, -28);
      rotate(0.2);
      stroke(ink);
      strokeWeight(2);
      fill(236, 36, 36);
      const grow = 1 + 0.18 * Math.sin(t * 0.9);
      scale(grow);
      for (const r of [0, HALF_PI]) {
        push();
        rotate(r);
        beginShape();
        vertex(-8, -3);
        vertex(-3, -3);
        vertex(-3, -8);
        vertex(3, -8);
        vertex(3, -3);
        vertex(8, -3);
        vertex(8, 3);
        vertex(3, 3);
        vertex(3, 8);
        vertex(-3, 8);
        vertex(-3, 3);
        vertex(-8, 3);
        endShape(CLOSE);
        pop();
        break;
      }
      pop();
      pop();
    },

    // one cog: n teeth, pitch radius r, turned by rot. Tooth number k points at rot + k x (2 pi / n).
    gear(x, y, n, r, rot, o = {}) {
      const c = drawingContext;
      const tooth = r * 0.22;
      const rb = r - tooth * 0.55;
      const rt = r + tooth * 0.45;
      const w = (Math.PI * 2) / n;
      c.save();
      c.translate(x, y);
      c.fillStyle = 'rgba(0,0,0,0.38)';
      c.beginPath();
      c.arc(3, 4, rt, 0, Math.PI * 2);
      c.fill();
      c.rotate(rot);
      c.beginPath();
      for (let i = 0; i < n; i++) {
        const a = i * w;
        for (const [da, rr] of [[-0.5, rb], [-0.27, rb], [-0.17, rt], [0.17, rt], [0.27, rb]]) {
          c.lineTo(Math.cos(a + da * w) * rr, Math.sin(a + da * w) * rr);
        }
      }
      c.closePath();
      if (o.brass) {
        const g = c.createLinearGradient(-r, -r, r, r);
        g.addColorStop(0, '#f6dc8a');
        g.addColorStop(0.5, '#b88a30');
        g.addColorStop(1, '#4e3510');
        c.fillStyle = g;
      } else {
        c.fillStyle = ART.tex.iron;
      }
      c.fill();
      const sh = c.createRadialGradient(-r * 0.4, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
      sh.addColorStop(0, 'rgba(255,245,225,0.35)');
      sh.addColorStop(0.5, 'rgba(255,255,255,0)');
      sh.addColorStop(1, 'rgba(0,0,12,0.5)');
      c.fillStyle = sh;
      c.fill();
      c.strokeStyle = 'rgba(8,6,12,0.85)';
      c.lineWidth = 1.3;
      c.stroke();
      if (r >= 13) {
        c.fillStyle = 'rgba(6,5,10,0.92)';
        const holes = r >= 24 ? 6 : 5;
        for (let k = 0; k < holes; k++) {
          const a = (k / holes) * Math.PI * 2 + Math.PI / holes;
          c.beginPath();
          c.arc(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, r * 0.16, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.fillStyle = 'rgba(20,18,26,0.95)';
      c.beginPath();
      c.arc(0, 0, Math.max(3, r * 0.26), 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#b6b0c2';
      c.beginPath();
      c.arc(-0.5, -0.5, Math.max(1.6, r * 0.11), 0, Math.PI * 2);
      c.fill();
      c.restore();
    },

    // everything driven by the see-saw beam's turning: the gear stack, the chain, the crank, the flipper ramp,
    // plus the rack-and-pinion on the gate and the little clockwork on the right-hand wall
    clockwork(M) {
      const c = drawingContext;
      const psi = this.beam.angle - L.beam.rest; // 0 at rest, about 0.6 when the beam has tipped
      const { g1, g2, g3 } = GEAR;
      const rot1 = -HALF_PI + psi;
      const rot2_0 = meshPhase(-HALF_PI, g1.n, -HALF_PI, g2.n);
      const rot2 = rot2_0 - (psi * g1.n) / g2.n;
      const rot3_0 = meshPhase(rot2_0, g2.n, -HALF_PI, g3.n);
      const rot3 = rot3_0 + (psi * g1.n) / g3.n;

      // the flipper ramp and the stone post it turns on
      const dv = L.diverter;
      const da = this.diverter.angle;
      noStroke();
      this.tex(ART.tex.stone, dv.x - 11, dv.y + 6, 22, 600 - dv.y - 8, { ox: 31, oy: 11 });
      this.slab(dv.x - Math.cos(da) * dv.len / 2, dv.y - Math.sin(da) * dv.len / 2, dv.x + Math.cos(da) * dv.len / 2, dv.y + Math.sin(da) * dv.len / 2, 99);
      this.metalBall(dv.x, dv.y, 7, [90, 86, 100]);

      // the crank on the left sprocket, and the telescoping rod to the ramp's right end
      const crankAng = CRANK.phi0 + (psi * g1.n / g3.n) * (SPR.drive.r / SPR.left.r);
      const px = SPR.left.x + Math.cos(crankAng) * CRANK.r;
      const py = SPR.left.y + Math.sin(crankAng) * CRANK.r;
      const ex = dv.x + Math.cos(da) * (dv.len / 2 - 6);
      const ey = dv.y + Math.sin(da) * (dv.len / 2 - 6);
      const rodAng = Math.atan2(ey - py, ex - px);
      const rodLen = dist(px, py, ex, ey);
      push();
      translate(px, py);
      rotate(rodAng);
      this.tex(ART.tex.iron, 0, -2.5, rodLen, 5, { edge: false }); // the thin inner rod
      this.tex(ART.tex.iron, 0, -4.5, Math.min(rodLen, 36), 9, { edge: true }); // the sleeve it slides in
      pop();
      this.metalBall(ex, ey, 5, [110, 106, 120]);
      push();
      translate(SPR.left.x, SPR.left.y);
      rotate(crankAng);
      this.tex(ART.tex.iron, -4, -4, CRANK.r + 8, 8, { edge: true });
      pop();
      this.metalBall(px, py, 5.5, [180, 140, 60]);

      // the sprockets and the chain between them
      const rotL = (rot3 - rot3_0) * (SPR.drive.r / SPR.left.r);
      this.gear(SPR.left.x, SPR.left.y, 6, SPR.left.r, rotL, {});
      const advance = SPR.drive.r * (rot3 - rot3_0); // how far the chain has been drawn along
      const spacing = 8;
      const links = Math.floor(CHAIN.total / spacing);
      noFill();
      for (let pass = 0; pass < 2; pass++) {
        if (pass === 0) {
          stroke(14, 12, 18);
          strokeWeight(4.4);
        } else {
          stroke(168, 162, 176);
          strokeWeight(1.9);
        }
        for (let i = 0; i < links; i++) {
          const p = chainAt(i * spacing + advance);
          push();
          translate(p.x, p.y);
          rotate(p.a);
          ellipse(0, 0, i % 2 ? 9 : 5.5, i % 2 ? 4.5 : 7);
          pop();
        }
      }
      noStroke();
      this.gear(SPR.drive.x, SPR.drive.y, 9, SPR.drive.r, rot3 * 0.9, { brass: true });

      // the three gears on the beam's pivot, meshing: big, middle, small
      this.gear(g1.x, g1.y, g1.n, GM * g1.n, rot1, { brass: true });
      this.gear(g2.x, g2.y, g2.n, GM * g2.n, rot2, {});
      this.gear(g3.x, g3.y, g3.n, GM * g3.n, rot3, { brass: true });

      // the rack-and-pinion: the gate's rack turns the pinion, which turns a second gear
      const rise = this.gateRest - this.gate.position.y;
      const rotP = -rise / (GM * PINION.n);
      const nq = 11;
      const qx = PINION.x - GM * (PINION.n + nq);
      const rotQ = meshPhase(0, PINION.n, Math.PI, nq) - ((rotP) * PINION.n) / nq;
      this.gear(qx, PINION.y, nq, GM * nq, rotQ, { brass: true });
      this.gear(PINION.x, PINION.y, PINION.n, GM * PINION.n, rotP, {});

      // the little clockwork on the right-hand wall, always ticking over, racing when something heavy lands
      const a = this.ambAng;
      const A = { x: 1100, y: 262, n: 16 };
      const B = { n: 10 };
      const C = { n: 8 };
      const alphaAB = -0.5;
      B.x = A.x + GM * (A.n + B.n) * Math.cos(alphaAB);
      B.y = A.y + GM * (A.n + B.n) * Math.sin(alphaAB);
      const alphaBC = 0.85;
      C.x = B.x + GM * (B.n + C.n) * Math.cos(alphaBC);
      C.y = B.y + GM * (B.n + C.n) * Math.sin(alphaBC);
      const rotA = a;
      const rotB0 = meshPhase(0, A.n, alphaAB, B.n);
      const rotB = rotB0 - (a * A.n) / B.n;
      const rotC0 = meshPhase(rotB0, B.n, alphaBC, C.n);
      const rotC = rotC0 + (a * A.n) / C.n;
      this.gear(A.x, A.y, A.n, GM * A.n, rotA, {});
      this.gear(B.x, B.y, B.n, GM * B.n, rotB, { brass: true });
      this.gear(C.x, C.y, C.n, GM * C.n, rotC, {});
    },

    beamAndGate(M) {
      const bm = L.beam;
      const b = this.beam;
      noStroke();
      // the stone bracket the beam turns on, with an iron cog on the pivot that turns with the beam
      const c = drawingContext;
      c.save();
      c.beginPath();
      c.moveTo(bm.px - 24, bm.py + 44);
      c.lineTo(bm.px + 24, bm.py + 44);
      c.lineTo(bm.px, bm.py + 4);
      c.closePath();
      c.fillStyle = ART.tex.stone;
      c.fill();
      c.clip();
      const gg = c.createLinearGradient(bm.px - 24, 0, bm.px + 24, 0);
      gg.addColorStop(0, 'rgba(255,240,220,0.3)');
      gg.addColorStop(1, 'rgba(0,0,10,0.55)');
      c.fillStyle = gg;
      c.fillRect(bm.px - 24, bm.py, 48, 46);
      c.restore();
      // (the big gear on the beam's pivot is drawn by clockwork(), behind the beam)

      // the gate: iron bars with spikes along the bottom, and a toothed rack up its left edge
      const g = this.gate;
      push();
      translate(g.position.x, g.position.y);
      noStroke();
      fill(0, 0, 0, 70);
      rect(-22, -44, 44, 92);
      this.tex(ART.tex.iron, -27, -46, 6, 92, { edge: true });
      c.fillStyle = '#6a6474';
      for (let y = -46 + RACK_PHASE; y < 46; y += RACK_PITCH) {
        c.beginPath();
        c.moveTo(-27, y);
        c.lineTo(-33, y + RACK_PITCH * 0.22);
        c.lineTo(-33, y + RACK_PITCH * 0.5);
        c.lineTo(-27, y + RACK_PITCH * 0.72);
        c.closePath();
        c.fill();
      }
      for (let x = -17; x <= 17; x += 11.3) {
        this.tex(ART.tex.iron, x - 2.5, -46, 5, 84, { edge: false, ox: x * 7 });
        const gx = c.createLinearGradient(x - 2.5, 0, x + 2.5, 0);
        gx.addColorStop(0, '#9a94a6');
        gx.addColorStop(1, '#2a2632');
        c.fillStyle = gx;
        c.beginPath();
        c.moveTo(x - 2.5, 38);
        c.lineTo(x + 2.5, 38);
        c.lineTo(x, 51);
        c.closePath();
        c.fill();
      }
      this.tex(ART.tex.iron, -21, -34, 42, 6, { oy: 5 });
      this.tex(ART.tex.iron, -21, 8, 42, 6, { oy: 9 });
      this.tex(ART.tex.iron, -23, -48, 46, 8, { oy: 3 });
      pop();

      // the beam: oak planks with iron bands
      push();
      translate(b.position.x, b.position.y);
      rotate(b.angle);
      noStroke();
      fill(0, 0, 0, 60);
      rect(-bm.len / 2, bm.th / 2, bm.len, 7, 3);
      this.tex(ART.tex.wood, -bm.len / 2, -bm.th / 2, bm.len, bm.th, { ox: 14 });
      for (const x of [-118, -64, 64, 118]) this.tex(ART.tex.iron, x - 4, -bm.th / 2 - 2, 8, bm.th + 4, { edge: true });
      this.metalBall(0, 0, 7, [90, 86, 100]);
      this.metalBall(-bm.len / 2, 0, 6, [70, 66, 78]);
      pop();
    },

    blockAndMace(M) {
      // the counterweight block: carved stone
      const bl = this.block;
      push();
      translate(bl.position.x, bl.position.y);
      rotate(bl.angle);
      const w = L.block.w;
      const h = L.block.h;
      noStroke();
      fill(0, 0, 0, 80);
      rect(-w / 2 + 4, -h / 2 + 6, w, h, 5);
      this.tex(ART.tex.stone, -w / 2, -h / 2, w, h, { ox: 77, oy: 33, hi: 0.4 });
      stroke(10, 8, 14, 200);
      strokeWeight(2.4);
      noFill();
      rect(-w / 2 + 9, -h / 2 + 9, w - 18, h - 18, 3);
      stroke(190, 180, 200, 80);
      strokeWeight(1);
      rect(-w / 2 + 10, -h / 2 + 10, w - 18, h - 18, 3);
      // a full moon inlaid in the face of the block: a pale polished disc with dark seas and craters
      {
        const cx = drawingContext;
        const R = 15.5;
        cx.save();
        cx.scale(1.2, 1.2);
        // a soft shadow, then the disc itself, lit from the upper left
        cx.fillStyle = 'rgba(0,0,0,0.35)';
        cx.beginPath();
        cx.arc(1.4, 1.8, R, 0, Math.PI * 2);
        cx.fill();
        const disc = cx.createRadialGradient(-5, -6, 1.5, 0, 0, R);
        disc.addColorStop(0, '#f3efe2');
        disc.addColorStop(0.55, '#d4cebd');
        disc.addColorStop(1, '#8f897c');
        cx.fillStyle = disc;
        cx.beginPath();
        cx.arc(0, 0, R, 0, Math.PI * 2);
        cx.fill();
        cx.strokeStyle = 'rgba(14,12,20,0.9)';
        cx.lineWidth = 1.4;
        cx.stroke();
        // everything else is drawn inside the disc
        cx.beginPath();
        cx.arc(0, 0, R - 0.6, 0, Math.PI * 2);
        cx.clip();
        // the big dark seas
        cx.fillStyle = 'rgba(96,90,82,0.5)';
        for (const [sx, sy, sw, sh, sa] of [[-4.5, -3.5, 10, 6.5, -0.5], [5.5, 4.5, 8, 5, 0.4], [-7, 5.5, 5, 3.4, 0.2]]) {
          cx.beginPath();
          cx.ellipse(sx, sy, sw, sh, sa, 0, Math.PI * 2);
          cx.fill();
        }
        // craters: a dark bowl, a shaded upper-left wall, and a lit lower-right lip
        for (const [qx, qy, qr] of [[-6, -6, 3.6], [4, -8, 2.4], [7, 0, 4], [-8, 3, 2.8], [-1, 8, 2.2], [1, -1, 2.6], [9, -6, 1.5], [-3, 1, 1.7], [3, 7, 1.6], [-10, -1, 1.4]]) {
          cx.fillStyle = 'rgba(70,64,58,0.62)';
          cx.beginPath();
          cx.arc(qx, qy, qr, 0, Math.PI * 2);
          cx.fill();
          cx.lineWidth = Math.max(0.8, qr * 0.34);
          cx.strokeStyle = 'rgba(40,36,34,0.7)';
          cx.beginPath();
          cx.arc(qx, qy, qr, Math.PI * 0.85, Math.PI * 1.85);
          cx.stroke();
          cx.strokeStyle = 'rgba(255,252,240,0.8)';
          cx.beginPath();
          cx.arc(qx, qy, qr, Math.PI * -0.15, Math.PI * 0.85);
          cx.stroke();
        }
        // a little roughness across the disc
        for (let i = 0; i < 18; i++) {
          const ang = i * 2.399;
          const rad = 3 + ((i * 7) % 12);
          cx.fillStyle = i % 2 ? 'rgba(60,56,50,0.35)' : 'rgba(255,252,240,0.45)';
          cx.beginPath();
          cx.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, 0.55, 0, Math.PI * 2);
          cx.fill();
        }
        cx.restore();
      }
      pop();

      // the mace: bracket, latch plate, chain, motion smear, iron head with spikes
      const m = L.mace;
      const hd = this.maceHead;
      const hx = hd.position.x;
      const hy = hd.position.y;
      this.maceTrail.push({ x: hx, y: hy });
      if (this.maceTrail.length > 6) this.maceTrail.shift();
      noStroke();
      this.tex(ART.tex.iron, m.px - 22, 0, 44, 18, { edge: true });
      this.metalBall(m.px, m.py - 8, 7, [80, 76, 90]);
      // the latch plate: an iron plate with a rune, bolted beside the head until the cannonball breaks it
      if (!this.latchGone) {
        push();
        translate(m.hx - 36, m.hy);
        this.tex(ART.tex.iron, -6, -22, 12, 44, { edge: true });
        stroke(130, 200, 255, 200);
        strokeWeight(1.6);
        line(0, -12, 0, 12);
        line(-3, -4, 3, -4);
        noStroke();
        this.metalBall(0, -17, 2.5, [150, 146, 160]);
        this.metalBall(0, 17, 2.5, [150, 146, 160]);
        pop();
        stroke(30, 28, 34);
        strokeWeight(5);
        line(m.hx - 30, m.hy, m.hx - m.r, m.hy);
      }
      // chain
      const links = floor(dist(m.px, m.py, hx, hy) / 9);
      const ang = atan2(hy - m.py, hx - m.px);
      for (let i = 1; i < links; i++) {
        push();
        translate(m.px + cos(ang) * i * 9, m.py + sin(ang) * i * 9);
        rotate(ang);
        noFill();
        stroke(20, 18, 24);
        strokeWeight(4.4);
        ellipse(0, 0, i % 2 ? 10 : 6, i % 2 ? 5 : 8);
        stroke(150, 144, 156);
        strokeWeight(2);
        ellipse(0, 0, i % 2 ? 10 : 6, i % 2 ? 5 : 8);
        pop();
      }
      noStroke();
      this.maceTrail.forEach((p, i) => {
        fill(90, 86, 104, 24 * (i + 1) / this.maceTrail.length);
        circle(p.x, p.y, m.r * 2);
      });
      push();
      translate(hx, hy);
      rotate(hd.angle);
      fill(0, 0, 0, 80);
      circle(3, 4, m.r * 2);
      const c = drawingContext;
      for (let i = 0; i < 8; i++) {
        push();
        rotate((i * TWO_PI) / 8);
        const gs = c.createLinearGradient(-6, 0, 6, 0);
        gs.addColorStop(0, '#b0aab8');
        gs.addColorStop(1, '#2a2632');
        c.fillStyle = gs;
        c.beginPath();
        c.moveTo(-6, -m.r + 3);
        c.lineTo(6, -m.r + 3);
        c.lineTo(0, -m.r - 15);
        c.closePath();
        c.fill();
        pop();
      }
      this.metalBall(0, 0, m.r, [96, 92, 108]);
      this.metalBall(0, 0, 5, [50, 48, 58]);
      pop();
      if (this.cannonball) {
        const cb = this.cannonball.position;
        this.metalBall(cb.x, cb.y, 8, [70, 68, 80]);
      }
    },

    bellDraw(M) {
      const b = L.bell;
      const since = M.frame - this.bellFrame;
      const swing = since >= 0 && since < 60 ? Math.sin(since * 0.55) * Math.exp(-since / 14) * 0.5 : 0;
      push();
      translate(b.x, b.y - 52);
      stroke(20, 18, 24);
      strokeWeight(5);
      line(-24, -8, 0, -8);
      line(0, -8, 0, 0);
      rotate(swing);
      noStroke();
      fill(0, 0, 0, 60);
      ellipse(2, 34, 38, 8);
      const c = drawingContext;
      const g = c.createLinearGradient(-20, 0, 20, 0);
      g.addColorStop(0, '#6e4c14');
      g.addColorStop(0.25, '#f2d27a');
      g.addColorStop(0.55, '#c08a30');
      g.addColorStop(1, '#4a3008');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-8, 2);
      c.bezierCurveTo(-9, 18, -20, 24, -20, 34);
      c.lineTo(20, 34);
      c.bezierCurveTo(20, 24, 9, 18, 8, 2);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(40,24,4,0.8)';
      c.lineWidth = 1.4;
      c.stroke();
      this.metalBall(0, 37, 4.5, [120, 90, 30]);
      pop();
    },

    chestDraw(M) {
      const c0 = L.chest;
      const since = M.frame - this.chestFrame;
      const lid = this.chestFrame < 0 ? 0 : constrain(since / 16, 0, 1);
      const ease = 1 - Math.pow(1 - lid, 3);
      const slope = atan2(L.rampD[3] - L.rampD[1], L.rampD[2] - L.rampD[0]);
      push();
      translate(c0.x, c0.y + 16);
      rotate(slope);
      noStroke();
      fill(0, 0, 0, 70);
      rect(-34, 2, 72, 8, 3);
      this.tex(ART.tex.wood, -34, -26, 68, 28, { ox: 50 });
      this.tex(ART.tex.iron, -34, -26, 8, 28, { edge: true });
      this.tex(ART.tex.iron, 26, -26, 8, 28, { edge: true });
      this.metalBall(0, -14, 5.5, [214, 170, 60]);
      if (lid > 0) {
        for (let i = 0; i < 8; i++) this.metalBall(-24 + i * 7, -26 - (i % 3) * 2, 5.5, [240, 190, 60]);
      }
      push();
      translate(-34, -26);
      rotate(-ease * 1.25);
      this.tex(ART.tex.wood, 0, -16, 68, 16, { ox: 10 });
      this.tex(ART.tex.iron, 0, -16, 8, 16, { edge: true });
      this.tex(ART.tex.iron, 60, -16, 8, 16, { edge: true });
      this.metalBall(34, -6, 4.5, [214, 170, 60]);
      pop();
      pop();
    },

    /* ------------------------------------------------------------------ pass 2: light itself, drawn over the lit picture */
    drawFx(M) {
      const spr = this.sprites();
      const f = M.frame;
      // moonlight through the window, and the glass itself
      push();
      noStroke();
      drawingContext.save();
      drawingContext.globalCompositeOperation = 'lighter';
      fill(70, 100, 150, 24);
      quad(L.window.x - 28, L.window.y - 60, L.window.x + 28, L.window.y - 60, L.window.x - 170, L.window.y + 250, L.window.x - 310, L.window.y + 250);
      fill(60, 90, 150, 70);
      rect(L.window.x - 34, L.window.y - 38, 68, 92, 34, 34, 2, 2);
      drawingContext.restore();
      pop();
      this.glow(spr.cool, L.window.x, L.window.y - 20, 120, 0.3);

      // torch flames and their embers
      for (let i = 0; i < L.torches.length; i++) this.torchFire(M, L.torches[i], i);

      // the magic: groove, spark, rune
      this.magic(M);
      // the cannon's fuse and muzzle flash
      this.cannonFx(M);
      // the pulse running down the trip chain
      this.pulse(M);

      // the vault glow, and sparkles over its gold
      const open = constrain((this.gateRest - this.gate.position.y) / 75, 0, 1);
      this.glow(spr.gold, L.gate.x, 585, 120, 0.75 * open);
      if (open > 0.2) {
        for (let k = 0; k < 7; k++) {
          const tw = Math.abs(Math.sin(f * 0.17 + k * 1.9));
          const sx = L.gate.x - 36 + k * 12;
          const sy = 618 - ((k * 7) % 19);
          stroke(255, 240, 170, 255 * tw * open);
          strokeWeight(1.4);
          line(sx - 2 - 5 * tw, sy, sx + 2 + 5 * tw, sy);
          line(sx, sy - 2 - 5 * tw, sx, sy + 2 + 5 * tw);
        }
        noStroke();
      }

      // two eyes watch from the pit
      const p = L.pit;
      const blink = noise(f * 0.05) > 0.3 ? 1 : 0;
      noStroke();
      fill(255, 60, 40, 235 * blink);
      circle(p.x1 + 40, p.top + 18, 4.5);
      circle(p.x1 + 52, p.top + 18, 4.5);
      this.glow(spr.warm, p.x1 + 46, p.top + 18, 22, 0.35 * blink);

      // the bell's ring, and the chest's glow
      const bs = f - this.bellFrame;
      if (bs >= 0 && bs < 26) {
        noFill();
        stroke(255, 220, 120, 200 * (1 - bs / 26));
        strokeWeight(2);
        circle(L.bell.x, L.bell.y - 18, 20 + bs * 4);
      }
      if (this.chestFrame >= 0) {
        const ease = 1 - Math.pow(1 - constrain((f - this.chestFrame) / 16, 0, 1), 3);
        this.glow(spr.gold, L.chest.x, L.chest.y - 10, 110, 0.4 + 0.5 * ease);
      }

      // the knight's eyes, glowing blue as the rune's magic wakes him
      if (this.kn.eye) {
        const e = this.kn.eye;
        const rd = e.red || 0; // the glow turns from blue to red as he loses his temper
        this.glow(rd > 0.4 ? spr.warm : spr.cool, e.x, e.y, 20, 0.9 * e.w);
        noStroke();
        fill(lerp(180, 255, rd), lerp(225, 70, rd), lerp(255, 50, rd), 255 * e.w);
        rect(e.x - 3, e.y - 1.5, 7, 2.5, 1);
      }
      // the pressure plate glows amber once it has been pressed
      if (this.trapFrame >= 0) {
        const pr = constrain(1 - (M.frame - this.trapFrame) / 40, 0.15, 1);
        const pyy = L.rampC1[1] + ((L.trap.plate - L.rampC1[0]) * (L.rampC1[3] - L.rampC1[1])) / (L.rampC1[2] - L.rampC1[0]) - 8;
        this.glow(spr.warm, L.trap.plate, pyy, 36, 0.7 * pr);
        // a spark runs up the cable from the plate to the bolt
        const tp = (M.frame - this.trapFrame) / 6;
        if (tp >= 0 && tp < 1) {
          const cb = this.trapRope(M);
          const q = bez(cb, tp);
          noStroke();
          this.glow(spr.warm, q.x, q.y, 34, 1);
          fill(255, 240, 190);
          circle(q.x, q.y, 7);
        }
      }
      this.angryBubble(M);

      // the ball's own light, and a short ember trail
      if (M.state !== 'done') {
        this.trail.push({ x: M.x, y: M.y });
        if (this.trail.length > 10) this.trail.shift();
        noStroke();
        this.trail.forEach((q, i) => {
          const t = (i + 1) / this.trail.length;
          fill(255, 120, 40, 90 * t * t);
          circle(q.x, q.y, SPEC.BALL_R * 2 * (0.3 + 0.6 * t));
        });
        this.glow(spr.warm, M.x, M.y, 62, 0.4);
      }
      this.drips(M);
      this.mist(M);
      this.particles();
      this.dust(M);
    },

    torchFire(M, t, i) {
      const f = noise(M.frame * 0.12 + i * 17);
      const f2 = noise(M.frame * 0.2 + i * 31 + 100);
      const sway = (f2 - 0.5) * 9;
      const fz = 1 + 0.7 * this.flare; // flames leap up when something heavy lands
      const x = t[0];
      const y = t[1];
      noStroke();
      fill(255, 110, 25, 235);
      this.flame(x, y - 12, 24, (30 + 16 * f) * fz, sway);
      fill(255, 185, 55, 245);
      this.flame(x, y - 12, 16, (24 + 12 * f) * fz, sway * 0.8);
      fill(255, 238, 170, 250);
      this.flame(x, y - 12, 8, (14 + 8 * f2) * fz, sway * 0.5);
      this.glow(this.sprites().warm, x, y - 24, 42 * fz, 0.55);
      // rising embers, placed by a formula so they never need to remember anything
      for (let k = 0; k < 4; k++) {
        const ph = ((M.frame * 0.9 + k * 13 + i * 7) % 52) / 52;
        const ex = x + (noise(k * 3.1 + i, M.frame * 0.015) - 0.5) * 46 * ph;
        const ey = y - 24 - ph * 95;
        fill(255, 170 + 50 * ph, 60, 255 * (1 - ph));
        circle(ex, ey, 2.6 * (1 - ph) + 0.6);
      }
    },

    magic(M) {
      const rf = this.runeFrames[0];
      const since = M.frame - rf;
      const spr = this.sprites();
      push();
      // the inlaid plate under the rune
      const rp = L.rampA;
      const slope = Math.atan((rp[3] - rp[1]) / (rp[2] - rp[0]));
      const rampY = rp[1] + ((L.rune.x - rp[0]) * (rp[3] - rp[1])) / (rp[2] - rp[0]);
      push();
      translate(L.rune.x, rampY - 6 / Math.cos(slope));
      rotate(slope);
      noStroke();
      fill(26, 34, 62, 220);
      ellipse(0, 0, 66, 9);
      noFill();
      stroke(120, 190, 255, 130 + 60 * Math.sin(M.frame * 0.12));
      strokeWeight(1.6);
      ellipse(0, 0, 56, 6);
      pop();
      // the groove: a dotted line carved in the stone
      noFill();
      stroke(70, 100, 150, 140);
      strokeWeight(3);
      drawingContext.setLineDash([2, 9]);
      bezier(GROOVE[0][0], GROOVE[0][1], GROOVE[1][0], GROOVE[1][1], GROOVE[2][0], GROOVE[2][1], GROOVE[3][0], GROOVE[3][1]);
      drawingContext.setLineDash([]);
      const t = constrain(since / L.sparkFrames, 0, 1);
      if (rf >= 0 && since >= 0) {
        stroke(150, 210, 255, 230 * (1 - constrain((since - L.sparkFrames) / 30, 0, 1)));
        strokeWeight(3);
        drawingContext.shadowBlur = 14;
        drawingContext.shadowColor = '#7fc8ff';
        beginShape();
        for (let i = 0; i <= 24; i++) {
          const q = bez(GROOVE, (i / 24) * t);
          vertex(q.x, q.y);
        }
        endShape();
        drawingContext.shadowBlur = 0;
        if (t < 1) {
          const q = bez(GROOVE, t);
          noStroke();
          this.glow(spr.cool, q.x, q.y, 40, 1);
          fill(230, 245, 255);
          circle(q.x, q.y, 8);
        }
      }
      // the rune itself
      const hot = constrain(1 - since / 36, 0, 1) * (rf >= 0 ? 1 : 0);
      const r = L.rune;
      this.glow(spr.cool, r.x, r.y, 60 + 60 * hot, 0.5 + 0.5 * hot + 0.12 * sin(M.frame * 0.12));
      translate(r.x, r.y);
      noFill();
      stroke(150 + 100 * hot, 205 + 40 * hot, 255, 200 + 55 * hot);
      strokeWeight(2.5);
      circle(0, 0, r.r * 2);
      circle(0, 0, r.r * 1.35);
      rotate(M.frame * 0.02);
      triangle(0, -r.r * 0.55, r.r * 0.5, r.r * 0.35, -r.r * 0.5, r.r * 0.35);
      line(0, -r.r * 0.9, 0, r.r * 0.9);
      pop();
    },

    cannonFx(M) {
      const spr = this.sprites();
      const rf = this.runeFrames[0];
      noStroke();
      // the fuse burns after the magic reaches it
      if (rf >= 0 && !this.fired && M.frame - rf >= L.sparkFrames) {
        const fx = L.cannon.x - 18;
        const fy = L.cannon.y - 14;
        this.glow(spr.warm, fx, fy, 30 + 8 * Math.sin(M.frame), 0.9);
        fill(255, 230, 150);
        circle(fx, fy, 5);
        if (M.frame % 2 === 0) this.parts.push({ x: fx, y: fy, vx: random(-1, 1), vy: random(-2, -0.5), life: 1, rate: 0.08, size: 2.4, col: [255, 190, 80], glowy: true });
      }
      const ff = this.fireFrame >= 0 ? constrain(1 - (M.frame - this.fireFrame) / 8, 0, 1) : 0;
      if (ff > 0) {
        this.glow(spr.warm, MUZZLE.x + 14, MUZZLE.y, 90 * (0.6 + ff), ff);
        fill(255, 240, 180, 255 * ff);
        this.flame(MUZZLE.x + 8, MUZZLE.y, 18, 36 * ff, 0);
        push();
        translate(MUZZLE.x + 8, MUZZLE.y);
        rotate(HALF_PI);
        fill(255, 190, 80, 220 * ff);
        this.flame(0, 0, 22 * ff, 64 * ff, 0);
        pop();
      }
    },

    pulse(M) {
      if (this.tripFrame < 0) return;
      const since = M.frame - this.tripFrame;
      const t = constrain(since / L.tripFrames, 0, 1);
      if (t < 1) {
        const p = bez(TRIP, t);
        noStroke();
        this.glow(this.sprites().warm, p.x, p.y, 36, 1);
        fill(255, 240, 190);
        circle(p.x, p.y, 7);
        stroke(255, 200, 110, 220);
        strokeWeight(3);
        noFill();
        drawingContext.shadowBlur = 12;
        drawingContext.shadowColor = '#ffc46e';
        beginShape();
        for (let i = 0; i <= 20; i++) {
          const q = bez(TRIP, (i / 20) * t);
          vertex(q.x, q.y + Math.sin((i / 20) * Math.PI) * 7);
        }
        endShape();
        drawingContext.shadowBlur = 0;
      }
    },

    drips(M) {
      for (const [x, y0, y1, off] of DRIPS) {
        const ph = ((M.frame + off) % 80) / 80;
        if (ph < 0.55) {
          const q = ph / 0.55;
          const y = y0 + q * q * (y1 - y0);
          noStroke();
          fill(160, 200, 245, 210);
          ellipse(x, y, 3.4, 7);
        } else {
          const q = (ph - 0.55) / 0.45;
          noFill();
          stroke(160, 200, 245, 150 * (1 - q));
          strokeWeight(1.4);
          ellipse(x, y1, q * 44, q * 8);
        }
      }
    },

    // low mist drifting along the floor
    mist(M) {
      for (let i = 0; i < 5; i++) {
        const x = noise(i * 7.3, M.frame * 0.0035) * SPEC.W * 1.3 - 100;
        const y = 668 + noise(i * 3.1 + 20, M.frame * 0.004) * 40;
        this.glow(this.sprites().cool, x, y, 230, 0.06);
      }
    },

    particles() {
      noStroke();
      for (const p of this.parts) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.smoke ? -0.01 : p.glowy ? 0.08 : 0.22;
        p.vx *= 0.96;
        p.life -= p.rate;
        const a = constrain(p.life, 0, 1);
        if (p.smoke) {
          fill(p.col[0], p.col[1], p.col[2], 120 * a);
          circle(p.x, p.y, p.size * (2 - a));
        } else if (p.glowy) {
          fill(p.col[0], p.col[1], p.col[2], 255 * a);
          circle(p.x, p.y, p.size * (0.4 + a));
          this.glow(p.col[2] > 200 ? this.sprites().cool : this.sprites().warm, p.x, p.y, 14 * a + 4, 0.8 * a);
        } else {
          fill(p.col[0], p.col[1], p.col[2], 170 * a);
          circle(p.x, p.y, p.size * (1.4 - a * 0.6));
        }
      }
      this.parts = this.parts.filter((p) => p.life > 0);
    },

    dust(M) {
      noStroke();
      for (let i = 0; i < 38; i++) {
        const x = (i * 173 + M.frame * (0.15 + (i % 5) * 0.04)) % SPEC.W;
        const y = ((i * 97) % SPEC.H) + Math.sin(M.frame * 0.03 + i) * 12;
        fill(255, 220, 170, 26 + 20 * ((i % 3) / 2));
        circle(x, y, 1.4 + (i % 3) * 0.8);
      }
    },

    // the entry pipe and the lift, in riveted iron instead of thin lines
    drawPipes(M) {
      const S = SPEC;
      push();
      rectMode(CORNER);
      noStroke();
      const c = drawingContext;
      const y0 = S.ENTRY_Y - 26;
      const y1 = S.ENTRY_Y + 26;
      fill(10, 9, 14);
      rect(0, y0, S.PIPE_LIP, y1 - y0);
      c.save();
      c.fillStyle = ART.tex.iron;
      c.fillRect(0, y0 - 8, S.PIPE_LIP, 9);
      c.fillRect(0, y1 - 1, S.PIPE_LIP, 9);
      c.fillRect(S.PIPE_LIP - 4, y0 - 12, 10, y1 - y0 + 24);
      const g = c.createLinearGradient(0, y0 - 8, 0, y1 + 8);
      g.addColorStop(0, 'rgba(255,240,220,0.3)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.35)');
      g.addColorStop(1, 'rgba(255,240,220,0.2)');
      c.fillStyle = g;
      c.fillRect(0, y0 - 8, S.PIPE_LIP, y1 - y0 + 16);
      c.restore();
      fill(30, 28, 36);
      for (const rx of [8, 24, 38]) {
        circle(rx, y0 - 4, 4);
        circle(rx, y1 + 4, 4);
      }
      // the lift
      const xl = S.LIFT_X - 26;
      const xr = S.LIFT_X + 26;
      const top = S.ENTRY_Y - 26;
      fill(10, 9, 14);
      rect(xl, top, xr - xl, S.H - top);
      rect(xr, top, S.W - xr, 52);
      c.save();
      c.fillStyle = ART.tex.iron;
      c.fillRect(xl - 8, top - 8, S.W - xl + 8, 9);
      c.fillRect(xl - 8, top, 9, S.CATCH.y - top);
      c.fillRect(xr, S.ENTRY_Y + 25, S.W - xr, 9);
      c.fillRect(xr - 1, S.ENTRY_Y + 25, 9, S.H - S.ENTRY_Y - 25);
      c.restore();
      fill(120, 114, 134, 120);
      rect(xl - 8, top - 8, S.W - xl + 8, 2);
      rect(xl - 8, top, 2, S.CATCH.y - top);
      fill(30, 28, 36);
      for (let y = top + 24; y < S.CATCH.y; y += 60) {
        circle(xl - 3.5, y, 4);
        circle(xr + 3.5, y + 30, 4);
      }
      pop();
    },
  });
}
