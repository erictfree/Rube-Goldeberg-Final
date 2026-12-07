/* TITLE — Eric Freeman — "Wake Up, Ball"
 * The opening card: the ball is asleep on top of the course name. The letters
 * wake it with a wave, it hops along their heads, and slides off into the machine.
 */
{
  // ---------- layout: the numbers to tune (read them off the debug view) ----------
  const L = {
    letters: [
      { ch: 'A', x: 250, col: '#ff5d73' },
      { ch: 'E', x: 370, col: '#ffb000' },
      { ch: 'T', x: 490, col: '#2ec4b6' }, // the ball sleeps on this one
      { ch: '3', x: 670, col: '#4d9de0' },
      { ch: '5', x: 790, col: '#9b5de5' },
      { ch: '0', x: 910, col: '#f15bb5' },
      { ch: 'C', x: 1030, col: '#00a6e0' },
    ],
    top: 248, // the tops of the letters
    base: 370, // their baseline
    size: 170,
    sleepOn: 2, // which letter the ball starts on
    wake: 108, // frame the wave reaches the ball and tosses it
    hop: -7, // upward speed of each hop
    last: [2, -4], // the hop off the final letter
    slide: [1000, 500, 1190, 650],
    semester: 'Fall 2026',
    school: ['Department of Arts and Entertainment Technologies', 'The University of Texas at Austin'],
  };
  const C = { ink: '#2d2a32', orange: '#bf5700', paper: '#fff6dc' };
  const FONT = 'Arial Rounded MT Bold';

  registerScene({
    name: 'title',
    voice: 'pluck',
    seed: 350,
    pipe: { line: C.ink, weight: 4 },
    ball: { outline: C.ink },

    // ------------------------------------------------------------------ physics
    build(M) {
      this.awake = false;
      this.squash = L.letters.map(() => 0);
      this.stars = [];
      const home = L.letters[L.sleepOn];
      this.home = { x: home.x, y: L.top - SPEC.BALL_R - 1 };
      M.teleport(this.home.x, this.home.y, 0, 0); // the ball starts asleep on a letter, not in the pipe

      // The top of every later letter is a sensor pad that hops the ball on to the next one.
      this.pads = [];
      for (let i = L.sleepOn + 1; i < L.letters.length; i++) {
        const b = M.add(Bodies.rectangle(L.letters[i].x, L.top - 2, 90, 16, { isStatic: true, isSensor: true, label: 'pad' }));
        b.idx = i;
        this.pads.push(b);
      }
      M.wall(...L.slide, { label: 'slide' });
    },

    // the sideways speed that carries a hop exactly from letter i to the next one
    hopTo(i) {
      const flight = (2 * -L.hop) / (1000 / 3600); // time in the air, in 1/60 s (gravity is 1000 px/s²)
      return (L.letters[i + 1].x - L.letters[i].x) / flight;
    },

    hit(M, h) {
      const b = h.body;
      if (b.label === 'pad') {
        const last = b.idx === L.letters.length - 1;
        if (last) M.kick(L.last[0], L.last[1]);
        else M.kick(this.hopTo(b.idx), L.hop);
        this.squash[b.idx] = 1;
        M.note([72, 76, 79, 84][b.idx - L.sleepOn - 1], 0.5, 'bell');
        for (let i = 0; i < 10; i++) {
          const a = random(PI, TWO_PI);
          this.stars.push({ x: h.x, y: L.top, vx: cos(a) * random(2, 6), vy: sin(a) * random(2, 6), life: 1, col: L.letters[b.idx].col });
        }
      } else if (b.label === 'slide') {
        M.note(48, 0.4, 'thunk');
      }
    },

    // ------------------------------------------------------------------ drawing
    draw(M) {
      const S = SPEC;
      // the ball sleeps until the wave reaches it
      if (M.state === 'run' && !this.awake) {
        if (M.frame < L.wake) M.teleport(this.home.x, this.home.y, 0, 0);
        else {
          this.awake = true;
          M.kick(this.hopTo(L.sleepOn), L.hop);
          this.squash[L.sleepOn] = 1;
          M.note(60, 0.4, 'whoosh');
          M.note(67, 0.5, 'pluck');
        }
      }
      // sounds on the way in: one note as each letter pops up, and a ping when the ball notices
      L.letters.forEach((l, i) => {
        if (M.frame === 3 + i * 4) M.note([60, 62, 64, 67, 69, 72, 74][i], 0.35, 'pluck');
      });
      if (M.frame === L.wake - 20) M.note(84, 0.4, 'pluck');

      // paper, with soft shapes drifting behind
      background(C.paper);
      noStroke();
      for (let i = 0; i < 26; i++) {
        const x = (i * 197 + M.frame * (0.3 + (i % 3) * 0.2)) % (S.W + 120) - 60;
        const y = (i * 131) % S.H + sin(M.frame * 0.03 + i) * 10;
        const col = color(L.letters[i % 7].col);
        col.setAlpha(36);
        fill(col);
        if (i % 3 === 0) circle(x, y, 40 + (i % 5) * 12);
        else if (i % 3 === 1) rect(x, y, 34, 34, 8);
        else triangle(x, y - 22, x + 24, y + 18, x - 24, y + 18);
      }

      textAlign(CENTER, BASELINE);
      textFont(FONT);
      textStyle(BOLD);
      fill(C.ink);
      textSize(30);
      drawingContext.letterSpacing = '8px';
      text('RUBE GOLDBERG MACHINE', 640, 110);
      drawingContext.letterSpacing = '0px';

      // the orange swoosh: an underline that turns into the slide out
      stroke(C.orange);
      strokeWeight(14);
      strokeCap(ROUND);
      noFill();
      beginShape();
      vertex(440, 500);
      vertex(L.slide[0], L.slide[1]);
      vertex(L.slide[2], L.slide[3]);
      endShape();
      noStroke();
      fill(C.orange);
      textSize(72);
      text(L.semester, 640, 478);
      fill(C.ink);
      textSize(24);
      text(L.school[0], 600, 566);
      textSize(21);
      text(L.school[1], 600, 600);

      // the letters: each pops in, has a face, joins the wave, and squashes when landed on
      L.letters.forEach((l, i) => {
        const born = 3 + i * 4;
        const t = constrain((M.frame - born) / 8, 0, 1);
        if (t <= 0) return;
        const grow = t < 1 ? 1.2 * sin(t * HALF_PI * 1.25) : 1; // overshoots, then settles
        this.squash[i] *= 0.82;
        const sq = this.squash[i];
        // the wave: letters before the ball hop one after another, and the last hop tosses it
        const w = M.frame - (L.wake - (L.sleepOn - i) * 7) + 6;
        const hopUp = i <= L.sleepOn && w > 0 && w < 12 ? sin((w / 12) * PI) * 26 : 0;
        const bob = sin(M.frame * 0.12 + i) * 2;
        push();
        translate(l.x, L.base - hopUp + bob * (this.awake ? 1 : 0.4));
        scale(grow * (1 + sq * 0.16), grow * (1 - sq * 0.22));
        textSize(L.size);
        stroke(C.ink);
        strokeWeight(10);
        strokeJoin(ROUND);
        fill(0, 0, 0, 30);
        noStroke();
        text(l.ch, 8, 10); // a soft shadow
        stroke(C.ink);
        fill(l.col);
        text(l.ch, 0, 0);
        pop();
      });

      // a nightcap: it sits on the sleeping ball, and flies off when the ball is tossed
      {
        const since = this.awake ? M.frame - L.wake : 0;
        const cx = this.home.x - since * 3.2;
        const cy = this.home.y - SPEC.BALL_R - 2 - since * 7 + since * since * 0.32;
        if (cy < S.H + 40) {
          push();
          translate(cx, cy);
          rotate(-since * 0.22);
          stroke(C.ink);
          strokeWeight(3);
          strokeJoin(ROUND);
          fill('#4d9de0');
          beginShape();
          vertex(-17, 6);
          vertex(17, 6);
          bezierVertex(14, -18, 30, -26, 36, -8 + sin(M.frame * 0.15) * 3);
          bezierVertex(22, -14, 4, -20, -17, 6);
          endShape(CLOSE);
          fill('#ffffff');
          rect(-19, 2, 38, 9, 4);
          circle(37, -6 + sin(M.frame * 0.15) * 3, 12);
          pop();
        }
      }

      // while it sleeps: a few Z's; then a "!" when the wave is coming
      if (!this.awake) {
        textFont(FONT);
        if (M.frame < L.wake - 20) {
          for (let k = 0; k < 3; k++) {
            const p = ((M.frame * 0.025 + k / 3) % 1);
            fill(45, 42, 50, 255 * (1 - p));
            textSize(18 + p * 22);
            text('z', this.home.x + 24 + p * 46 + sin(p * 6 + k) * 6, this.home.y - 18 - p * 70);
          }
        } else {
          const p = constrain((M.frame - (L.wake - 20)) / 5, 0, 1);
          fill(C.orange);
          textSize(64 * p);
          text('!', this.home.x, this.home.y - 34);
        }
      }

      // stars from each landing
      for (const s of this.stars) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.3;
        s.life -= 0.05;
        push();
        translate(s.x, s.y);
        rotate(M.frame * 0.3);
        fill(s.col);
        stroke(C.ink);
        strokeWeight(2);
        beginShape();
        for (let k = 0; k < 10; k++) vertex(cos((k * PI) / 5) * (k % 2 ? 4 : 10) * s.life, sin((k * PI) / 5) * (k % 2 ? 4 : 10) * s.life);
        endShape(CLOSE);
        pop();
      }
      this.stars = this.stars.filter((s) => s.life > 0);
      noStroke();
    },
  });
}
