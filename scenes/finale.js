/* FINALE — Eric Freeman — "Out With a Bang"
 * The last act under the big top: the ball pops its way through the balloons,
 * drops into the cannon, and is fired across the ring in a storm of confetti.
 */
{
  // ---------- layout: the numbers to tune (read them off the debug view) ----------
  const L = {
    slide: [40, 170, 400, 235],
    target: { x: 665, top: 300, bottom: 420, w: 50 }, // the bullseye that turns the ball back
    plank: [640, 400, 420, 450],
    cannon: { base: [190, 640], muzzle: [272, 524], fuse: 110, shot: [8.6, -14] }, // fuse in frames
    roll: { file: 'assets/drumrolll.mp3', peak: 6.3 }, // the recording's crescendo ends this many seconds in
    // Balloons sit on the path the ball takes. They are sensors, so popping them never changes that path.
    balloons: [
      [256, 182], [355, 203], [460, 228], [566, 289], [524, 377], [447, 411], // on the way in
      [422, 324], [575, 208], [676, 181], [776, 194], [876, 247], [975, 340], [1074, 472], // along the cannon shot
    ],
  };

  // ---------- the credits: edit the names here ----------
  const CREDITS = {
    delay: 5, // seconds after the BANG before they start to roll
    speed: 2.2, // pixels per frame
    course: 'FALL AET 350C 2026',
    school: ['Department of Arts and Entertainment Technologies', 'The University of Texas at Austin'],
    builders: [
      'Cameron Allison', 'Dana Cano', 'Nicholas Cantu', 'Lillian Coan', 'Ezra Estrada',
      'Alexa Field', 'Michael Game', 'Arielle Hernandez', 'Luna Hernandez', 'Heather Kim', 'Asher Kime',
      'Ozzie Lask', 'Rodolfo Martinez Martine', 'Eric Moczygemba', 'Stefany Ortiz', 'Marcelo Pacheco',
      'Leia Phillips', 'Hayden Porter', 'Daniel Portillo', 'Elena Salinas', 'Hudson Thomas', 'Hengyu Zhou',
    ],
    ta: 'Tanmayee Bharadwaj',
    professor: 'Eric Freeman, PhD',
    music: ["Rube's Wild Ride", 'Victory Lap!'],
    // the small print that rolls last, like the end of a film: [job, who or what did it]
    tech: [
      ['Programming Language', 'JavaScript'],
      ['Drawing and Animation', 'p5.js 1.11.11'],
      ['Physics Engine', 'Matter.js 0.20.0'],
      ['Sound Synthesis', 'p5.sound 0.4.2'],
      ['Audio Engine', 'Tone.js 15 · Web Audio API'],
      ['Rendering', 'HTML Canvas 2D'],
      ['Canvas', '1280 × 720 pixels'],
      ['Frame Rate', '30 frames per second'],
      ['Physics Step', '120 Hz, fixed'],
      ['Gravity', '1000 px/s²'],
      ['Ball Radius', '18 px'],
      ['Ball Friction', '0.00 (deliberately)'],
      ['Random Numbers', 'seeded; every run identical'],
      ['Musical Key', 'C major pentatonic'],
      ['Scenes', '#scenes'], // filled in with the number of scenes loaded
      ['Collision Filtering', 'M.ballOnly'],
      ['Teleportation', 'M.teleport()'],
      ['Local Server', 'python3 -m http.server'],
      ['Coding Partner', 'Claude'],
      ['Mascot Wrangling', 'Thunk Machine'],
      ['', ''],
      ['', 'No balls were harmed in the making of this machine.'],
      ['', 'Filmed on location in a web browser.'],
      ['', ''],
      ['Leading Role', 'One ball. It does all its own stunts.'],
      ['Ball Colour', '#FF5A36'],
      ['Ball Bounce', 'restitution 0.45'],
      ['Entry Speed', '420 px/s, heading right'],
      ['Entry Height', '120 px from the top'],
      ['Scene Length', '8 to 12 seconds'],
      ['Catch Zone', 'bottom right, 96 × 150 px'],
      ['Lift Speed', '24 px per frame'],
      ['Scene Change', 'a 14-frame slide'],
      ['Physics Steps', '4 per frame'],
      ['Collision Detection', 'separating axis theorem'],
      ['Sensors', 'isSensor: true'],
      ['Things That Stay Put', 'isStatic: true'],
      ['Hinges', 'Matter.Constraint'],
      ['Hit Cooldown', '6 frames per body'],
      ['Rolling Chatter', 'ignored below 0.8'],
      ['Note Voices', 'pluck · bell · thunk · whoosh · lift'],
      ['Oscillators', 'p5.Oscillator'],
      ['Background Music', 'HTMLAudioElement'],
      ['Drum Roll', 'drumrolll.mp3 (three Ls)'],
      ['Boom', 'boom.mp3'],
      ['Confetti', 'over the top, as requested'],
      ['Glows', 'createRadialGradient()'],
      ['Backdrops', 'createGraphics(), painted once'],
      ['Pixel Art', '320 × 180, noSmooth()'],
      ['Shadows', 'convex hulls, swept'],
      ['Private Randomness', 'a linear congruential generator'],
      ['Noise', 'noiseSeed()'],
      ['Clock', 'M.frame, never millis()'],
      ['Colour Space', 'sRGB'],
      ['Coordinate Origin', 'top left; y points down'],
      ['Angles', 'radians'],
      ['Semicolons', 'yes'],
      ['Indentation', 'two spaces'],
      ['Variables', 'const, mostly'],
      ['', ''],
      ['Build Step', 'none'],
      ['Bundler', 'none'],
      ['Framework', 'none'],
      ['Dependencies', 'three files in lib/'],
      ['Test Mode', 'the T key'],
      ['Debug View', 'the D key'],
      ['Restart', 'the space bar'],
      ['Stale Cache Cure', 'Cmd + Shift + R'],
      ['Port', '8766 (8765 was taken)'],
      ['Student Kit', 'student-kit.zip'],
      ['Scene Brief', 'brief.md'],
      ['', ''],
      ['Bugs Found', 'several'],
      ['Bugs Fixed', 'most of them'],
      ['Balls Stuck', 'STUCK: the ball stopped moving'],
      ['Balls Lost', 'LOST: the ball left the frame'],
      ['Function Shadowed', 'pop(), twice'],
      ['Aliens', 'five, all watching the ball'],
      ['Ghosts', 'four'],
      ['Pucks', 'one hundred'],
      ['Dominoes', 'a houseful'],
      ['Bottles Broken', 'every one'],
      ['Lasers', 'two gates and a great many bolts'],
      ['Boots', 'one'],
      ['Coffee', 'not tracked'],
      ['Sleep', 'see above'],
      ['', ''],
      ['', 'Any resemblance to working machinery is purely coincidental.'],
      ['', 'The ball will return.'],
      ['', 'Thank you for staying to the very end.'],
    ],
  };

  const PARTY = ['#ff3b6b', '#ffd23f', '#3ddc97', '#3fa7ff', '#b56bff', '#ff8a3d', '#ffffff'];
  const C = { ink: '#2b1840', red: '#e23a4e', cream: '#fff0cf', gold: '#ffd23f', sawdust: '#f2c26b', purple: '#6a2fb5', teal: '#19b5a5' };

  // a random-number generator of its own, so painting the tent leaves random() alone
  const makeRng = (seed) => () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  registerScene({
    name: 'finale',
    voice: 'pluck',
    seed: 2026,
    pipe: { line: C.ink, weight: 5 },
    samples: ['assets/boom.mp3', L.roll.file], // loaded ahead, so they play on time

    // ------------------------------------------------------------------ physics
    build(M) {
      this.loadedAt = -1; // frame the ball dropped into the cannon
      this.firedAt = -1; // BANG
      this.confetti = [];
      this.puffs = [];
      this.popped = 0;
      this.targetHit = -99;

      M.wall(...L.slide, { label: 'slide' });
      M.wall(...L.plank, { label: 'slide' });
      const t = L.target;
      M.add(Bodies.rectangle(t.x, (t.top + t.bottom) / 2, t.w, t.bottom - t.top, { isStatic: true, label: 'target' }));
      const c = L.cannon;
      M.add(Bodies.circle(c.muzzle[0], c.muzzle[1], 34, { isStatic: true, isSensor: true, label: 'muzzle' }));
      this.balloons = L.balloons.map(([x, y], i) => {
        const b = M.add(Bodies.circle(x, y, 20, { isStatic: true, isSensor: true, label: 'balloon' }));
        b.col = PARTY[i % 6];
        b.idx = i;
        return b;
      });
      if (!this.bg) this.paint(); // the tent is the same every run, so paint it once
    },

    // ---------------------------------------------------------------- reactions
    hit(M, h) {
      const b = h.body;
      const power = constrain(h.speed / 10, 0.15, 1); // 0.15 = a tap, 1 = a hard hit
      if (b.label === 'balloon') {
        if (b.gone) return;
        b.gone = true;
        const scale = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96, 98, 100];
        M.note(scale[this.popped % scale.length], 0.35 + 0.2 * power, 'pluck');
        M.note(100, 0.15, 'thunk'); // the pop
        this.popped++;
        this.burst(b.position.x, b.position.y, 14 + floor(16 * power), 5, [b.col, '#ffffff']);
      } else if (b.label === 'slide') {
        M.note(48, 0.3 + 0.5 * power, 'thunk');
        this.burst(h.x, h.y, 3 + floor(8 * power), 3);
      } else if (b.label === 'target') {
        M.note(84, 0.5, 'bell');
        M.note(72, 0.4, 'pluck');
        this.targetHit = M.frame;
        this.burst(h.x, h.y, 24, 6);
      } else if (b.label === 'muzzle' && this.loadedAt < 0) {
        this.loadedAt = M.frame;
        M.ballVisible = false; // down the barrel
        M.note(36, 0.7, 'thunk');
        M.note(48, 0.4, 'whoosh');
        // the music drops away and the drum roll takes over, timed so its crescendo ends on the BANG
        M.fadeMusic(0.05, 0.4);
        M.sample(L.roll.file, 1, L.roll.peak - L.cannon.fuse / SPEC.FPS);
      }
    },

    // n pieces of confetti thrown out from (x, y); dir and spread aim them
    burst(x, y, n, speed, cols = PARTY, dir = -HALF_PI, spread = PI) {
      for (let i = 0; i < n; i++) {
        const a = dir + random(-spread, spread);
        const v = speed * random(0.3, 1.2);
        this.confetti.push({
          x, y, vx: cos(a) * v, vy: sin(a) * v,
          w: random(6, 13), h: random(4, 9), rot: random(TWO_PI), spin: random(-0.3, 0.3),
          flip: random(TWO_PI), col: random(cols), ribbon: random() < 0.08,
        });
      }
    },

    // the cannon holds the ball while the fuse burns, then fires it
    cannon(M) {
      const c = L.cannon;
      if (M.state !== 'run' || this.loadedAt < 0 || this.firedAt >= 0) return;
      const t = M.frame - this.loadedAt;
      if (t < c.fuse) {
        M.teleport(c.muzzle[0], c.muzzle[1], 0, 0);
        if (t === 20 || t === 50 || t === 80) M.note(t === 80 ? 79 : 72, 0.5, 'pluck'); // 3... 2... 1...
        return;
      }
      // BANG
      this.firedAt = M.frame;
      M.ballVisible = true;
      M.teleport(c.muzzle[0], c.muzzle[1], c.shot[0], c.shot[1]);
      M.sample('assets/boom.mp3'); // the recorded boom...
      M.music("assets/Victory Lap!.mp3", 0.7); // ...and the celebration music, which loops from here on
      M.note(24, 1, 'thunk'); // a low thump underneath
      M.note(31, 0.8, 'thunk');
      const aim = atan2(c.shot[1], c.shot[0]);
      this.burst(c.muzzle[0], c.muzzle[1], 420, 26, PARTY, aim, 0.5); // out of the barrel
      this.burst(70, 690, 150, 24, PARTY, -1.1, 0.35); // and from both sides of the ring
      this.burst(1150, 560, 150, 22, PARTY, -2.0, 0.35);
      for (let i = 0; i < 14; i++) {
        this.puffs.push({ x: c.muzzle[0], y: c.muzzle[1], vx: cos(aim + random(-0.7, 0.7)) * random(2, 9), vy: sin(aim + random(-0.7, 0.7)) * random(2, 9), r: random(30, 70), life: 1 });
      }
    },

    // ------------------------------------------------------------------ drawing
    // the big top, painted once
    paint() {
      const S = SPEC;
      const rnd = makeRng(9);
      const g = (this.bg = createGraphics(S.W, S.H));
      g.pixelDensity(1);
      g.noStroke();
      const ax = S.W / 2;
      const ay = -260;
      for (let i = 0; i < 26; i++) {
        // tent stripes fanning out from the top of the pole
        const a0 = PI * 0.06 + (i / 26) * PI * 0.88;
        const a1 = PI * 0.06 + ((i + 1) / 26) * PI * 0.88;
        g.fill(i % 2 ? C.red : C.cream);
        g.triangle(ax, ay, ax + cos(a0) * 2200, ay + sin(a0) * 2200, ax + cos(a1) * 2200, ay + sin(a1) * 2200);
      }
      const ctx = g.drawingContext;
      const shade = ctx.createRadialGradient(ax, 250, 150, ax, 300, 900);
      shade.addColorStop(0, 'rgba(255,240,200,0.18)');
      shade.addColorStop(1, 'rgba(43,24,64,0.6)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, S.W, S.H);

      // bunting
      for (const [y0, sag, off] of [[34, 46, 0], [70, 58, 3]]) {
        g.stroke(C.ink);
        g.strokeWeight(2);
        g.noFill();
        g.beginShape();
        for (let x = 60; x <= 1200; x += 20) g.vertex(x, y0 + sag * sin(((x - 60) / 1140) * PI));
        g.endShape();
        g.noStroke();
        for (let x = 80, k = off; x < 1190; x += 44, k++) {
          const y = y0 + sag * sin(((x - 60) / 1140) * PI);
          g.fill(PARTY[k % 6]);
          g.triangle(x - 16, y, x + 16, y, x, y + 30);
        }
      }

      // the ring: sawdust, and a striped curb
      g.fill(C.sawdust);
      g.rect(0, 648, S.W, 80);
      g.fill(0, 0, 0, 24);
      for (let i = 0; i < 300; i++) g.ellipse(rnd() * S.W, 656 + rnd() * 60, 3 + rnd() * 7, 2);
      for (let x = 0; x < S.W; x += 60) {
        g.fill((x / 60) % 2 ? C.red : C.cream);
        g.rect(x, 636, 60, 18, 4);
      }
      g.stroke(C.ink);
      g.strokeWeight(3);
      g.line(0, 636, S.W, 636);
      g.noStroke();
    },

    // a thick striped plank along a wall line
    board(seg, a, b) {
      push();
      translate((seg[0] + seg[2]) / 2, (seg[1] + seg[3]) / 2);
      rotate(atan2(seg[3] - seg[1], seg[2] - seg[0]));
      const len = dist(seg[0], seg[1], seg[2], seg[3]);
      stroke(C.ink);
      strokeWeight(3);
      fill(a);
      rect(-len / 2, -6, len, 14, 5);
      noStroke();
      fill(b);
      for (let x = -len / 2 + 14; x < len / 2 - 20; x += 44) quad(x, -5, x + 18, -5, x + 10, 7, x - 8, 7);
      pop();
    },

    // The credits roll up the middle of the tent while the party carries on around them.
    drawCredits(M, since) {
      const S = SPEC;
      const t = since - CREDITS.delay * S.FPS;
      if (since < 0 || t < 0) return;
      // each line: [kind, text]; the kind sets its size, colour and the space it takes
      const lines = [['title', CREDITS.course]];
      for (const l of CREDITS.school) lines.push(['small', l]);
      lines.push(['gap'], ['head', 'STUDENTS']);
      for (const n of CREDITS.builders) lines.push(['name', n]);
      lines.push(['gap'], ['head', 'TA'], ['name', CREDITS.ta], ['gap'], ['head', 'PROFESSOR'], ['name', CREDITS.professor], ['gap'], ['head', 'MUSIC']);
      for (const m of CREDITS.music) lines.push(['name', m]);
      const style = {
        title: { size: 60, room: 76, col: C.gold },
        sub: { size: 34, room: 60, col: C.cream },
        small: { size: 22, room: 34, col: C.cream },
        head: { size: 26, room: 62, col: C.gold },
        name: { size: 40, room: 54, col: '#ffffff' },
        gap: { room: 56 },
      };
      const total = lines.reduce((sum, l) => sum + style[l[0]].room, 0);
      const fade = constrain(t / 24, 0, 1);
      noStroke();
      fill(43, 24, 64, 185 * fade); // a dark band so the names read against the stripes
      rect(310, -20, 660, S.H + 40);
      fill(C.gold);
      rect(310, -20, 6, S.H + 40);
      rect(964, -20, 6, S.H + 40);
      // one cycle: the names roll, Claude takes a bow, Thunk Machine stomps in, the small print rolls
      const rollFrames = ceil((total + S.H - 120) / CREDITS.speed); // until the last name has reached the top
      const bowFrames = 180;
      const thunkFrames = 190;
      const techSpeed = 1.8;
      const techFrames = ceil((CREDITS.tech.length * 26 + S.H + 60) / techSpeed);
      const tt = t % (rollFrames + bowFrames + thunkFrames + techFrames);
      if (tt >= rollFrames + bowFrames + thunkFrames) this.drawSmallPrint(M, (tt - rollFrames - bowFrames - thunkFrames) * techSpeed);
      else if (tt >= rollFrames + bowFrames) this.drawThunk(M, tt - rollFrames - bowFrames, thunkFrames);
      else if (tt >= rollFrames) this.drawClaude(M, tt - rollFrames, bowFrames);
      let y = S.H + 60 - tt * CREDITS.speed;
      textFont('Georgia');
      textStyle(BOLD);
      textAlign(CENTER, CENTER);
      strokeJoin(ROUND);
      for (const [kind, txt] of lines) {
        const st = style[kind];
        if (txt && y > -60 && y < S.H + 60) {
          textFont(kind === 'sub' || kind === 'small' ? 'Helvetica' : 'Georgia'); // Georgia's numerals sit low, so the course code uses Helvetica
          textSize(st.size);
          const maxW = 600; // keep every line inside the dark band (660 wide), with a margin
          if (textWidth(txt) > maxW) textSize(st.size * maxW / textWidth(txt));
          stroke(C.ink);
          strokeWeight(kind === 'head' || kind === 'small' ? 5 : 8);
          fill(st.col);
          text(txt, 640, y);
        }
        y += st.room;
      }
      noStroke();
    },

    // The small print: tiny two-column credits, job on the left and name on the right, like the end of a film.
    drawSmallPrint(M, scrolled) {
      const S = SPEC;
      textFont('Helvetica');
      noStroke();
      let y = S.H + 30 - scrolled;
      for (const [job, who] of CREDITS.tech) {
        if (y > -20 && y < S.H + 20) {
          textSize(14);
          if (job) {
            textStyle(NORMAL);
            textAlign(RIGHT, CENTER);
            fill(C.gold);
            text(job.toUpperCase(), 628, y);
            textStyle(BOLD);
            textAlign(LEFT, CENTER);
            fill('#ffffff');
            text(who === '#scenes' ? String(SCENES.length) : who, 652, y);
          } else {
            textStyle(ITALIC);
            textAlign(CENTER, CENTER);
            fill(C.cream);
            text(who, 640, y);
          }
        }
        y += 26;
      }
      textStyle(NORMAL);
    },

    // Thunk Machine's mascot: a black blob with two bright eyes. It runs on from the left,
    // jumps, lands with a THUNK that sends orange waves out, flexes, and runs off.
    drawThunk(M, k, n) {
      const orange = '#ff4d14';
      const runIn = constrain(k / 30, 0, 1);
      const runOut = constrain((k - (n - 30)) / 30, 0, 1);
      const x = lerp(240, 640, 1 - pow(1 - runIn, 2)) + 520 * runOut * runOut;
      const moving = runIn < 1 || runOut > 0;
      const jump = k >= 40 && k < 58 ? sin(((k - 40) / 18) * PI) * 120 : 0; // up, and down again
      const landed = k - 58; // frames since the THUNK
      if (k === 58) {
        M.note(31, 1, 'thunk');
        M.note(43, 0.6, 'thunk');
      }
      const squash = landed >= 0 && landed < 10 ? 0.22 * (1 - landed / 10) : 0;
      const bob = moving ? abs(sin(k * 0.6)) * 14 : 0;

      // the waves and dots its landing sets off
      if (landed >= 0 && runOut === 0) {
        const grow = constrain(landed / 14, 0, 1);
        noFill();
        stroke(orange);
        strokeWeight(2);
        for (const side of [-1, 1]) {
          for (let j = 0; j < 9; j++) {
            beginShape();
            for (let u = 0; u <= 1.001; u += 0.05) {
              const reach = u * 260 * grow;
              vertex(640 + side * (110 + reach), 430 - j * 5 - sin(u * 7 - M.frame * 0.25 + j * 0.12) * (26 + j * 2) * u - u * 60);
            }
            endShape();
          }
        }
        noStroke();
        fill(orange);
        for (let d = 0; d < 26; d++) {
          const a = d * 2.4;
          const r = (130 + ((d * 53) % 170)) * grow;
          circle(640 + cos(a) * r * 1.5, 420 + sin(a) * r * 0.8, 4 + (d % 4) * 2.5 + sin(M.frame * 0.3 + d) * 1.5);
        }
      }

      if (runIn >= 1 && runOut === 0 && landed > 6) {
        textFont('Georgia');
        textStyle(BOLD);
        textAlign(CENTER, CENTER);
        strokeJoin(ROUND);
        stroke(C.ink);
        strokeWeight(5);
        fill(C.gold);
        textSize(26);
        text('GUEST APPEARANCE BY', 640, 196);
        strokeWeight(8);
        fill('#ffffff');
        textSize(54);
        text('Thunk Machine', 640, 246);
        noStroke();
      }

      push();
      translate(x, 600 - jump - bob);
      scale(0.82 * (1 + squash), 0.82 * (1 - squash));
      const flex = landed > 10 && runOut === 0 ? sin(M.frame * 0.35) * 0.18 : 0;
      // arms, raised
      stroke('#0c0c0c');
      strokeWeight(64);
      strokeCap(ROUND);
      noFill();
      bezier(-100, -150, -150, -150, -170, -190 - flex * 60, -150, -235 - flex * 90);
      bezier(100, -150, 170, -150, 200, -210 + flex * 60, 170, -280 + flex * 90);
      // body and feet
      noStroke();
      fill('#0c0c0c');
      beginShape();
      vertex(-70, -330);
      bezierVertex(-20, -352, 80, -330, 110, -290);
      bezierVertex(140, -200, 150, -110, 130, -50);
      bezierVertex(150, -30, 150, 0, 120, 0);
      vertex(60, 0);
      bezierVertex(40, 0, 40, -40, 20, -42);
      vertex(-40, -42);
      bezierVertex(-60, -40, -60, 0, -90, 0);
      vertex(-150, 0);
      bezierVertex(-180, 0, -170, -40, -140, -56);
      bezierVertex(-150, -140, -130, -260, -70, -330);
      endShape(CLOSE);
      // eyes: two slanted white windows
      fill('#fbf8ee');
      const blink = k % 60 > 55 ? 0.15 : 1;
      push();
      translate(-20, -232);
      rotate(0.28);
      rect(-24, -15 * blink, 48, 30 * blink);
      pop();
      push();
      translate(66, -206);
      rotate(0.28);
      rect(-22, -14 * blink, 44, 28 * blink);
      pop();
      pop();
      noStroke();
    },

    // The last credit: Claude, the little blocky coral creature, walks on, bows, waves and leaves.
    // k counts frames since it came on; n is how long it has.
    drawClaude(M, k, n) {
      const U = 20; // one block of the creature, in pixels
      const walkIn = constrain(k / 36, 0, 1);
      const walkOut = constrain((k - (n - 34)) / 34, 0, 1);
      const x = lerp(1060, 640, 1 - pow(1 - walkIn, 2)) - 520 * walkOut * walkOut;
      const moving = walkIn < 1 || walkOut > 0;
      const stride = moving ? floor(k / 4) % 2 : 0; // which pair of legs is lifted
      const hop = moving ? abs(sin(k * 0.55)) * 10 : 0;
      const bow = k > 70 && k < 116 ? sin(((k - 70) / 46) * PI) : 0; // 0 = upright, 1 = deep bow
      const wave = k > 120 && k < n - 34;
      const blink = k % 48 > 44 || bow > 0.4; // eyes close for a blink, and for the bow

      textFont('Georgia');
      textStyle(BOLD);
      textAlign(CENTER, CENTER);
      strokeJoin(ROUND);
      if (walkIn >= 1 && walkOut === 0) {
        stroke(C.ink);
        strokeWeight(5);
        fill(C.gold);
        textSize(26);
        text('AND YOUR CODING PARTNER', 640, 210);
        strokeWeight(8);
        fill('#ffffff');
        textSize(54);
        text('Claude', 640, 262);
        if (k > 116) {
          textSize(30);
          fill(C.cream);
          text('thank you for a great semester!', 640, 640);
        }
      }

      push();
      translate(x, 560 - hop); // the ground under its feet
      rotate(-bow * 0.5); // the bow tips it forward
      translate(0, bow * U * 0.6);
      noStroke();
      const block = (cx, cy, w, h, col) => {
        fill(col);
        rect(cx * U, cy * U, w * U, h * U);
      };
      const coral = '#d97757';
      // legs: four of them, two lifted at a time when it walks
      [-4, -2, 1, 3].forEach((lx, i) => block(lx, -2, 1, moving && i % 2 === stride ? 1.4 : 2, coral));
      block(-4, -8, 8, 6, coral); // body
      block(-6, -6, 2, 2, coral); // left arm
      // right arm: it lifts and waggles to wave
      if (wave) block(4, floor(k / 5) % 2 ? -9 : -8, 2, 2, coral);
      else block(4, -6, 2, 2, coral);
      // eyes: square when open, a flat line when closed
      for (const ex of [-3, 2]) block(ex, blink ? -6.7 : -7, 1, blink ? 0.3 : 1, '#000000');
      pop();
      noStroke();
    },

    draw(M) {
      const S = SPEC;
      const c = L.cannon;
      this.cannon(M);
      const fuse = this.loadedAt >= 0 && this.firedAt < 0 ? (M.frame - this.loadedAt) / c.fuse : -1; // 0..1 while it burns
      const since = this.firedAt < 0 ? -1 : M.frame - this.firedAt; // frames since the BANG
      // after the BANG: confetti keeps falling from the roof
      if (since >= 0) {
        for (let i = 0; i < 7; i++) this.burst(random(S.W), -10, 1, 2, PARTY, HALF_PI, 0.6);
      }

      push();
      if (since >= 0 && since < 16) {
        const k = 16 * (1 - since / 16); // the whole tent shakes
        translate(random(-k, k), random(-k, k));
      }
      image(this.bg, 0, 0);

      // spotlights sweep the tent; after the BANG they go wild
      const ctx = drawingContext;
      ctx.globalCompositeOperation = 'lighter';
      noStroke();
      [[120, 0.55], [1160, PI - 0.55], [640, HALF_PI]].forEach(([x, a0], i) => {
        const a = a0 + sin(M.frame * (since >= 0 ? 0.22 : 0.05) + i * 2) * (since >= 0 ? 0.5 : 0.22);
        const col = color(since >= 0 ? PARTY[(i + floor(M.frame / 6)) % 6] : '#fff3c4');
        fill(red(col), green(col), blue(col), since >= 0 ? 46 : 26);
        triangle(x, -40, x + cos(a - 0.12) * 1100, -40 + sin(a - 0.12) * 1100, x + cos(a + 0.12) * 1100, -40 + sin(a + 0.12) * 1100);
      });
      ctx.globalCompositeOperation = 'source-over';

      // the crowd: quiet, then leaning in, then on their feet
      for (let i = 0; i < 46; i++) {
        const x = 14 + i * 28;
        const jump = since >= 0 ? abs(sin(M.frame * 0.5 + i * 1.7)) * 16 : fuse >= 0 ? fuse * 5 : 0;
        const y = 628 - (i % 3) * 7 - jump;
        fill(C.ink);
        circle(x, y, 26);
        rect(x - 15, y + 10, 30, 40, 8);
        if (since >= 0) {
          stroke(C.ink);
          strokeWeight(6);
          line(x - 12, y + 14, x - 20, y - 20 - jump * 0.4);
          line(x + 12, y + 14, x + 20, y - 20 - jump * 0.4);
          noStroke();
        }
      }

      // slide, plank, and the bullseye
      stroke(C.ink);
      strokeWeight(4);
      line(150, 196, 150, 640);
      line(330, 228, 330, 640);
      line(600, 414, 600, 640);
      noStroke();
      this.board(L.slide, '#3fa7ff', C.gold);
      this.board(L.plank, C.teal, '#ffffff');
      const t = L.target;
      const ring = constrain(1 - (M.frame - this.targetHit) / 20, 0, 1);
      stroke(C.ink);
      strokeWeight(3);
      fill(C.gold);
      rect(t.x - t.w / 2, t.top, t.w, 340, 6);
      [[56, C.red], [40, C.cream], [24, C.red], [9, C.gold]].forEach(([r, col]) => {
        fill(ring > 0 && floor(M.frame / 2) % 2 ? '#ffffff' : col);
        circle(t.x - t.w / 2, (t.top + t.bottom) / 2, (r + 10 * ring) * 2);
      });
      noStroke();

      // balloons
      for (const b of this.balloons) {
        if (b.gone) continue;
        const bob = sin(M.frame * 0.12 + b.idx) * 3;
        stroke(C.ink);
        strokeWeight(1.5);
        noFill();
        bezier(b.position.x, b.position.y + 24 + bob, b.position.x + 6, b.position.y + 44, b.position.x - 6, b.position.y + 60, b.position.x + 2, b.position.y + 78);
        strokeWeight(2.5);
        fill(b.col);
        ellipse(b.position.x, b.position.y + bob, 40, 48);
        triangle(b.position.x - 5, b.position.y + 27 + bob, b.position.x + 5, b.position.y + 27 + bob, b.position.x, b.position.y + 21 + bob);
        noStroke();
        fill(255, 255, 255, 170);
        ellipse(b.position.x - 9, b.position.y - 11 + bob, 9, 13);
      }

      // the cannon: it trembles while the fuse burns, and kicks back when it fires
      const aim = atan2(c.shot[1], c.shot[0]);
      const recoil = since >= 0 ? 34 * exp(-since * 0.25) : 0;
      const tremble = fuse >= 0 ? fuse * 4 : 0;
      push();
      translate(c.base[0] + random(-tremble, tremble) - cos(aim) * recoil, c.base[1] - 34 + random(-tremble, tremble) - sin(aim) * recoil);
      rotate(aim);
      stroke(C.ink);
      strokeWeight(4);
      fill(C.purple);
      const swell = fuse >= 0 ? 1 + 0.12 * fuse : 1;
      beginShape();
      vertex(-46, -40 * swell);
      vertex(118, -32);
      vertex(134, -40);
      vertex(150, -40);
      vertex(150, 40);
      vertex(134, 40);
      vertex(118, 32);
      vertex(-46, 40 * swell);
      bezierVertex(-80, 34 * swell, -80, -34 * swell, -46, -40 * swell);
      endShape(CLOSE);
      fill(C.gold);
      rect(-14, -40, 14, 80, 3);
      rect(96, -34, 12, 68, 3);
      noStroke();
      for (const [sx, sy] of [[34, -12], [62, 10], [20, 16]]) {
        push();
        translate(sx, sy);
        beginShape();
        for (let k = 0; k < 10; k++) vertex(cos((k * PI) / 5) * (k % 2 ? 5 : 12), sin((k * PI) / 5) * (k % 2 ? 5 : 12));
        endShape(CLOSE);
        pop();
      }
      // the fuse, with a spark running down it
      if (this.firedAt < 0) {
        stroke(C.ink);
        strokeWeight(3);
        noFill();
        const burnt = max(0, fuse);
        bezier(-70, 0, -96, -30, -110, 10, lerp(-140, -72, burnt), lerp(-34, -2, burnt));
        if (fuse >= 0) {
          noStroke();
          const fx = lerp(-140, -72, burnt);
          const fy = lerp(-34, -2, burnt);
          for (let k = 0; k < 7; k++) {
            fill(random(['#ffffff', C.gold, '#ff8a3d']));
            const a = random(TWO_PI);
            circle(fx + cos(a) * random(14), fy + sin(a) * random(14), random(3, 8));
          }
        }
      }
      pop();
      stroke(C.ink); // the carriage and its wheel
      strokeWeight(4);
      fill(C.red);
      circle(c.base[0], c.base[1] - 22, 84);
      fill(C.gold);
      circle(c.base[0], c.base[1] - 22, 22);
      strokeWeight(3);
      for (let k = 0; k < 8; k++) {
        const a = (k * PI) / 4 + recoil * 0.05;
        line(c.base[0] + cos(a) * 12, c.base[1] - 22 + sin(a) * 12, c.base[0] + cos(a) * 40, c.base[1] - 22 + sin(a) * 40);
      }
      noStroke();

      // the countdown
      if (fuse >= 0) {
        const tt = M.frame - this.loadedAt;
        const n = tt >= 80 ? 1 : tt >= 50 ? 2 : tt >= 20 ? 3 : 0;
        if (n) {
          const age = tt - [0, 80, 50, 20][n];
          textFont('Georgia');
          textStyle(BOLD);
          textAlign(CENTER, CENTER);
          textSize(150 - age * 2.5);
          stroke(C.ink);
          strokeWeight(12);
          strokeJoin(ROUND);
          fill(PARTY[n]);
          text(n, 900, 340);
          noStroke();
        }
      }

      // smoke
      for (const p of this.puffs) {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.9;
        p.vy = p.vy * 0.9 - 0.2;
        p.life -= 0.03;
        fill(255, 255, 255, 190 * p.life);
        circle(p.x, p.y, p.r * (2 - p.life));
      }
      this.puffs = this.puffs.filter((p) => p.life > 0);

      // BANG! a starburst at the muzzle
      if (since >= 0 && since < 22) {
        const k = since < 5 ? since / 5 : 1;
        push();
        translate(c.muzzle[0] + 150, c.muzzle[1] - 150);
        rotate(-0.2 + sin(since) * 0.05);
        scale(0.3 + 1.0 * k + 0.1 * sin(since * 1.4));
        stroke(C.ink);
        strokeWeight(5);
        strokeJoin(ROUND);
        for (const [r0, r1, col] of [[150, 235, '#ff8a3d'], [120, 190, C.gold]]) {
          fill(col);
          beginShape();
          for (let i = 0; i < 28; i++) vertex(cos((i * PI) / 14) * (i % 2 ? r0 : r1), sin((i * PI) / 14) * (i % 2 ? r0 : r1) * 0.72);
          endShape(CLOSE);
        }
        textFont('Georgia');
        textStyle(BOLD);
        textAlign(CENTER, CENTER);
        textSize(100);
        strokeWeight(10);
        fill(C.red);
        text('BANG!', 0, 4);
        pop();
        noStroke();
      }

      // the banner: the finale belongs to the whole class (THE END drops over it later)
      if (since < 30) {
        stroke(C.ink);
        strokeWeight(4);
        fill(C.cream);
        rect(410, 104, 460, 52, 10);
        triangle(410, 104, 380, 130, 410, 156);
        triangle(870, 104, 900, 130, 870, 156);
        noStroke();
        fill(C.red);
        textFont('Georgia');
        textStyle(BOLD);
        textAlign(CENTER, CENTER);
        textSize(26);
        text('AET 350C · THE GRAND FINALE', 640, 131);
      }

      // THE END drops in on a marquee of chasing bulbs
      if (since >= 14) {
        const drop = min(1, (since - 14) / 10);
        const y = lerp(-170, 44, 1 - pow(1 - drop, 3)) - 260 * constrain((since - CREDITS.delay * SPEC.FPS) / 24, 0, 1); // it lifts away for the credits
        stroke(C.ink);
        strokeWeight(5);
        fill(C.red);
        rect(360, y, 560, 112, 16);
        line(440, y, 440, -10);
        line(840, y, 840, -10);
        noStroke();
        for (let i = 0; i < 40; i++) {
          // bulbs round the edge
          const u = (i / 40) * 1296;
          const bx = u < 536 ? 372 + u : u < 648 ? 908 : u < 1184 ? 908 - (u - 648) : 372;
          const by = u < 536 ? y + 12 : u < 648 ? y + 12 + (u - 536) * 0.79 : u < 1184 ? y + 100 : y + 100 - (u - 1184) * 0.79;
          fill((i + floor(M.frame / 2)) % 3 === 0 ? '#ffffff' : C.gold);
          circle(bx, by, 9);
        }
        textFont('Georgia');
        textStyle(BOLD);
        textAlign(CENTER, CENTER);
        textSize(78);
        stroke(C.ink);
        strokeWeight(9);
        strokeJoin(ROUND);
        fill(C.gold);
        text('THE END', 640, y + 58);
        noStroke();
      }

      // confetti: each piece tumbles, flutters and falls
      for (const p of this.confetti) {
        p.x += p.vx;
        p.y += p.vy;
        p.vx = p.vx * 0.95 + sin(M.frame * 0.1 + p.flip) * 0.12;
        p.vy = p.vy * 0.95 + 0.22;
        p.rot += p.spin;
        p.flip += 0.3;
        push();
        translate(p.x, p.y);
        rotate(p.rot);
        fill(p.col);
        if (p.ribbon) {
          for (let k = 0; k < 5; k++) rect(k * 7 - 14, sin(p.flip + k) * 5, 8, 4);
        } else {
          rect(-p.w / 2, (-p.h / 2) * cos(p.flip), p.w, p.h * cos(p.flip));
        }
        pop();
      }
      this.confetti = this.confetti.filter((p) => p.y < S.H + 20 && p.x > -40 && p.x < S.W + 40);
      if (this.confetti.length > 1500) this.confetti.splice(0, this.confetti.length - 1500);

      this.drawCredits(M, since);

      // the flash
      if (since >= 0 && since < 6) {
        fill(255, 255, 255, 230 * (1 - since / 6));
        rect(-40, -40, S.W + 80, S.H + 80);
      }
      pop();
    },
  });
}
