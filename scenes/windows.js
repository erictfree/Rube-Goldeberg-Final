/* WINDOWS — fish — "Not Responding"
 * The ball knocks a cursor into a folder, the folder pops open a staircase of error
 * windows, and the ball bounces down them onto a loading bar that pushes it out.
 */
{
  // layout: every number you are likely to tune, in one place
  const L = {
    ramp: [40, 168, 330, 212], // from the pipe down to the cursor's ledge
    ledge: [330, 212, 440, 212],
    ramp2: [440, 216, 690, 226], // after the cursor: a gentle slope that only the ball feels
    cursor: { x: 395, y: 183, angle: 0 }, // where the cursor rests (centre of its body)
    folder: { x: 570, y: 290, w: 46, h: 42 }, // the cursor has to hit this
    // the staircase of error windows climbs right to left: window k has its top-left corner at
    // (x0 - k*dx, y0 + k*dy). Window 0 has an upright window at wallX that turns the ball round.
    stairs: { x0: 690, y0: 270, dx: 48, dy: 48, n: 4, w: 170, h: 120, wallX: 760, wallTop: 150 },
    popFrames: 6, // how long one window takes to pop open
    popGap: 1, // frames between one window finishing and the next starting
    shelf: { x1: 330, x2: 760, y: 566 }, // the shelf the recycle bin stands on (its top is y - 6)
    stop: { x: 358, y: 542, w: 56, h: 36 }, // the Dreams folder: the trash can leans on it
    can: { x: 420, y: 530, w: 44, h: 60 }, // the recycle bin
    canKick: { spin: 0.1, vx: 1.5 }, // the startle: how hard the bin is tipped over when the ball touches it
    canTip: 0.7, // once it has tipped this far (radians), it spills
    spill: { count: 40, perFrame: 3, speed: [6, 11] }, // the images that shoot out
    imageLife: 150, // frames before a spilled image is cleaned up
    track: { x1: 760, y1: 566, x2: 1200, y2: 624 }, // the loading bar: the shelf carries on, sloping gently down to the finish
    fill: { x: 800, w: 6, h: 70 }, // the invisible leading edge of the bar: where it starts
    // the leading edge speeds up from rest, never faster than the ball can roll downhill after it
    loadTime: 3.0, // seconds for the leading edge to cross the bar
    // the Scratch cat: it stands on the C:\ panel, jumps clear when the ball is coming, then patrols
    // the ramps from ARRIVALS.EXE to Error Log and back until the ball has gone (it never touches the ball)
    cat: { x: 345, size: 64, jumpAt: 190, jumpFrames: 30, jumpHeight: 90, speed: 4.5, from: 100, to: 660 },
    loadEnd: 1204, // where it finishes: the ball is 18 px behind it, past the catch line
  };

  // what each error window says: [title, message, icon]
  const WINDOW_TEXT = [
    ['Folder.exe', 'An error has occurred in your program.', 'x'],
    ['Warning', 'This folder is not responding.', 'warn'],
    ['Kiwi Exception 0E', 'A kiwi exception has occurred at 0028:C0011E36.', 'x'],
    ['Are you sure?', 'You have been here before.', 'info'],
  ];
  // the pop-up that stands on window 0
  const WALL_WINDOW = ['Application Error', 'Nervous_System has stopped responding.', 'x'];
  // notes: the window dings climb a scale; the loading bar ticks once per block
  const DING = [72, 74, 76, 79, 81];

  const trackY = (x) => L.track.y1 + ((x - L.track.x1) * (L.track.y2 - L.track.y1)) / (L.track.x2 - L.track.x1);
  const loadFrac = (t) => Math.min(1, (t / L.loadTime) * (t / L.loadTime)); // eases in from rest
  const S = L.stairs;
  const winX = (k) => S.x0 - k * S.dx;
  const winY = (k) => S.y0 + k * S.dy;
  // the walk of the cat: along the top of the three ramps (the line is 6 px above their centres)
  const CAT_PATH = [[40, 168], [330, 212], [440, 212], [440, 214], [690, 226]].map(([x, y]) => [x, y - 6]);
  const CAT_LEN = [0];
  for (let i = 1; i < CAT_PATH.length; i++) CAT_LEN.push(CAT_LEN[i - 1] + Math.hypot(CAT_PATH[i][0] - CAT_PATH[i - 1][0], CAT_PATH[i][1] - CAT_PATH[i - 1][1]));
  // where the point at distance d along the walk is, and which way the ground slopes there
  function catAt(d) {
    d = Math.max(0, Math.min(CAT_LEN[CAT_LEN.length - 1], d));
    let i = 1;
    while (i < CAT_PATH.length - 1 && d > CAT_LEN[i]) i++;
    const t = (d - CAT_LEN[i - 1]) / (CAT_LEN[i] - CAT_LEN[i - 1] || 1);
    const [x1, y1] = CAT_PATH[i - 1];
    const [x2, y2] = CAT_PATH[i];
    return { x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t, angle: Math.atan2(y2 - y1, x2 - x1) };
  }
  // the distance along the walk of the point with a given x
  function catDistanceAtX(x) {
    for (let i = 1; i < CAT_PATH.length; i++) {
      const [x1] = CAT_PATH[i - 1];
      const [x2] = CAT_PATH[i];
      if (x >= x1 && x <= x2 && x2 > x1) return CAT_LEN[i - 1] + ((x - x1) / (x2 - x1)) * (CAT_LEN[i] - CAT_LEN[i - 1]);
    }
    return 0;
  }
  const TRACK_ANGLE = Math.atan2(L.track.y2 - L.track.y1, L.track.x2 - L.track.x1);
  const TRACK_LEN = Math.hypot(L.track.x2 - L.track.x1, L.track.y2 - L.track.y1);
  const BAR_LEFT = 12; // where the progress bar starts, along the loading floor
  const SEG = 14; // width of one blue block

  // the cursor's arrow outline, and the convex body that stands in for it
  const ARROW = [[0, 0], [0, 38], [9, 30], [15, 44], [21, 41], [15, 28], [27, 28]];
  const HULL = [[0, 0], [0, 38], [15, 44], [21, 41], [27, 28]];
  const hullCentre = Matter.Vertices.centre(HULL.map(([x, y]) => ({ x, y })));

  /* ---------- Windows 98 drawing pieces. `g` is the canvas or a p5.Graphics. ---------- */
  const GREY = '#c0c0c0';

  function line1(g, x1, y1, x2, y2, col) {
    g.stroke(col);
    g.strokeWeight(1);
    g.line(x1, y1, x2, y2);
  }

  // a raised (or sunken) bevelled panel
  function bevel(g, x, y, w, h, sunken = false, face = GREY) {
    g.noStroke();
    g.fill(face);
    g.rect(x, y, w, h);
    const tl = sunken ? '#808080' : '#ffffff';
    const br = sunken ? '#ffffff' : '#000000';
    const itl = sunken ? '#000000' : '#dfdfdf';
    const ibr = sunken ? '#dfdfdf' : '#808080';
    line1(g, x, y + 0.5, x + w, y + 0.5, tl);
    line1(g, x + 0.5, y, x + 0.5, y + h, tl);
    line1(g, x, y + h - 0.5, x + w, y + h - 0.5, br);
    line1(g, x + w - 0.5, y, x + w - 0.5, y + h, br);
    line1(g, x + 1, y + 1.5, x + w - 1, y + 1.5, itl);
    line1(g, x + 1.5, y + 1, x + 1.5, y + h - 1, itl);
    line1(g, x + 1, y + h - 1.5, x + w - 1, y + h - 1.5, ibr);
    line1(g, x + w - 1.5, y + 1, x + w - 1.5, y + h - 1, ibr);
  }

  // a horizontal colour gradient filling a rectangle
  function gradRect(g, x, y, w, h, c0, c1) {
    const ctx = g.drawingContext;
    const gr = ctx.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, c0);
    gr.addColorStop(1, c1);
    ctx.fillStyle = gr;
    ctx.fillRect(x, y, w, h);
  }

  function vGradRect(g, x, y, w, h, c0, c1) {
    const ctx = g.drawingContext;
    const gr = ctx.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, c0);
    gr.addColorStop(1, c1);
    ctx.fillStyle = gr;
    ctx.fillRect(x, y, w, h);
  }

  // the little minimise / maximise / close buttons at the right of a title bar
  function titleButtons(g, right, y, h) {
    const bh = h - 6;
    for (let i = 0; i < 3; i++) {
      const bx = right - 4 - (3 - i) * 14 - (i === 2 ? -2 : 0);
      bevel(g, bx, y + 3, 13, bh);
      g.stroke(0);
      g.strokeWeight(1.5);
      if (i === 0) g.line(bx + 3, y + 3 + bh - 3, bx + 8, y + 3 + bh - 3);
      if (i === 1) {
        g.noFill();
        g.strokeWeight(1);
        g.rect(bx + 3, y + 5, 7, bh - 5);
      }
      if (i === 2) {
        g.line(bx + 3, y + 5, bx + 9, y + 3 + bh - 3);
        g.line(bx + 9, y + 5, bx + 3, y + 3 + bh - 3);
      }
    }
  }

  function titleBar(g, x, y, w, h, title, active) {
    g.noStroke();
    if (active) gradRect(g, x, y, w, h, '#000080', '#1084d0');
    else gradRect(g, x, y, w, h, '#808080', '#b5b5b5');
    g.fill(255);
    g.noStroke();
    g.textFont('Arial');
    g.textStyle(BOLD);
    g.textSize(11);
    g.textAlign(LEFT, CENTER);
    g.text(title, x + 5, y + h / 2 + 1);
    g.textStyle(NORMAL);
  }

  function errorIcon(g, x, y, kind) {
    // x, y is the icon's centre; about 26 px across
    g.strokeWeight(1.5);
    g.stroke(0);
    if (kind === 'warn') {
      g.fill('#ffe400');
      g.triangle(x, y - 13, x - 14, y + 11, x + 14, y + 11);
      g.noStroke();
      g.fill(0);
      g.rect(x - 1.5, y - 5, 3, 9);
      g.rect(x - 1.5, y + 6, 3, 3);
    } else if (kind === 'info') {
      g.fill('#2020ff');
      g.circle(x, y, 26);
      g.noStroke();
      g.fill(255);
      g.rect(x - 1.5, y - 2, 3, 9);
      g.rect(x - 1.5, y - 8, 3, 3);
    } else {
      g.fill('#ff1010');
      g.circle(x, y, 26);
      g.stroke(255);
      g.strokeWeight(3.5);
      g.line(x - 6, y - 6, x + 6, y + 6);
      g.line(x + 6, y - 6, x - 6, y + 6);
    }
  }

  // a whole error dialog with its top-left corner at (x, y)
  function drawDialog(g, x, y, w, h, spec, active) {
    g.noStroke();
    g.fill(0, 0, 0, 90);
    g.rect(x + 5, y + 5, w, h); // drop shadow
    bevel(g, x, y, w, h);
    titleBar(g, x + 3, y + 3, w - 6, 18, spec[0], active);
    titleButtons(g, x + w - 3, y + 3, 18);
    errorIcon(g, x + 28, y + 52, spec[2]);
    g.noStroke();
    g.fill(0);
    g.textFont('Arial');
    g.textSize(11);
    g.textAlign(LEFT, TOP);
    g.text(spec[1], x + 50, y + 34, w - 58, 50);
    bevel(g, x + w / 2 - 28, y + h - 30, 56, 21);
    g.noStroke();
    g.fill(0);
    g.textAlign(CENTER, CENTER);
    g.text('OK', x + w / 2, y + h - 19);
    g.noFill();
    g.stroke(0);
    g.drawingContext.setLineDash([1, 1]);
    g.strokeWeight(1);
    g.rect(x + w / 2 - 24.5, y + h - 26.5, 48, 13);
    g.drawingContext.setLineDash([]);
  }

  // a ramp drawn as a window title bar: its top edge is the surface the ball rolls on
  function slab(g, seg, title) {
    const [x1, y1, x2, y2] = seg;
    const len = Math.hypot(x2 - x1, y2 - y1);
    g.push();
    g.translate(x1, y1);
    g.rotate(Math.atan2(y2 - y1, x2 - x1));
    g.noStroke();
    g.fill(0, 0, 0, 80);
    g.rect(2, -4, len, 26);
    g.fill(GREY);
    g.rect(0, -6, len, 26);
    line1(g, 0, -5.5, len, -5.5, '#ffffff');
    line1(g, 0, 19.5, len, 19.5, '#000000');
    gradRect(g, 2, -3, len - 4, 17, '#000080', '#1084d0');
    if (len > 100) {
      g.fill(255);
      g.textFont('Arial');
      g.textStyle(BOLD);
      g.textSize(11);
      g.textAlign(LEFT, CENTER);
      g.text(title, 7, 6);
      g.textStyle(NORMAL);
      titleButtons(g, len - 1, -3, 17);
    }
    g.pop();
  }

  function drawFolder(g, x, y, selected) {
    g.stroke(0);
    g.strokeWeight(1.5);
    g.fill('#d4a800');
    g.rect(x - 23, y - 21, 20, 8, 2, 2, 0, 0); // the tab
    vGradRect(g, x - 23, y - 15, 46, 32, '#fff08a', '#e8b400');
    g.noFill();
    g.rect(x - 23, y - 15, 46, 32);
    g.stroke('#ffffcc');
    g.line(x - 21, y - 13, x + 21, y - 13);
    g.stroke('#a07000');
    g.line(x - 21, y + 15, x + 21, y + 15);
    // the label
    g.textFont('Arial');
    g.textSize(11);
    g.textAlign(CENTER, TOP);
    const label = 'New Folder';
    if (selected) {
      g.noStroke();
      g.fill('#000080');
      g.rect(x - 30, y + 21, 60, 15);
      g.fill(255);
    } else {
      g.noStroke();
      g.fill(0);
      g.text(label, x + 1, y + 23);
      g.fill(255);
    }
    g.text(label, x, y + 22);
  }

  function drawArrow(g, ox, oy) {
    g.stroke(0);
    g.strokeWeight(2);
    g.fill(255);
    g.strokeJoin(MITER);
    g.beginShape();
    for (const [x, y] of ARROW) g.vertex(x - ox, y - oy);
    g.endShape(CLOSE);
  }


  // the Windows picture-file icon: a page with a little landscape on it
  function drawImageIcon(g, size) {
    const h = size / 2;
    g.stroke(0);
    g.strokeWeight(1);
    g.fill(255);
    g.rect(-h, -h, size, size);
    g.noStroke();
    g.fill('#3a8cf0');
    g.rect(-h + 2, -h + 2, size - 4, size - 8);
    g.fill('#30b030');
    g.triangle(-h + 2, h - 6, -h + 7, h - 11, -h + 12, h - 6);
    g.triangle(-h + 7, h - 6, -h + 12, h - 9, size - h - 2, h - 6);
    g.fill('#ffe400');
    g.circle(h - 5, -h + 5, 4);
  }

  // the Windows Recycle Bin icon, centred on (0, 0): a wire basket of papers with the green
  // recycling arrows. The papers poking out disappear once it has spilled.
  function drawBin(g, w, h, full) {
    const top = -h / 2;
    if (full) {
      for (const [dx, rot, col] of [[-9, -0.3, '#ffffff'], [2, 0.05, '#f4f4f4'], [11, 0.3, '#ffffff']]) {
        g.push();
        g.translate(dx, top + 1);
        g.rotate(rot);
        g.stroke(0);
        g.strokeWeight(1);
        g.fill(col);
        g.rect(-7, -15, 14, 18);
        g.stroke('#808080');
        g.line(-4, -11, 4, -11);
        g.line(-4, -7, 4, -7);
        g.line(-4, -3, 4, -3);
        g.pop();
      }
    }
    // the basket
    g.stroke(0);
    g.strokeWeight(1.5);
    g.fill('#dfe9f2');
    g.quad(-w / 2 + 2, top + 6, w / 2 - 2, top + 6, w / 2 - 7, h / 2, -w / 2 + 7, h / 2);
    // the wire mesh
    g.stroke('#7a8794');
    g.strokeWeight(1);
    for (let i = 1; i < 5; i++) {
      const t = i / 5;
      g.line(-w / 2 + 2 + (w - 4) * t, top + 6, -w / 2 + 7 + (w - 14) * t, h / 2);
    }
    for (let j = 1; j < 5; j++) {
      const y = top + 6 + ((h / 2 - top - 6) * j) / 5;
      const inset = 2 + (5 * (y - top - 6)) / (h / 2 - top - 6);
      g.line(-w / 2 + inset, y, w / 2 - inset, y);
    }
    // the rim
    g.stroke(0);
    g.strokeWeight(1.5);
    g.fill('#b9c6d3');
    g.rect(-w / 2, top, w, 7, 2);
    g.stroke('#ffffff');
    g.strokeWeight(1);
    g.line(-w / 2 + 3, top + 1.5, w / 2 - 3, top + 1.5);
    // the green recycling arrows: three bent arrows chasing each other
    g.noStroke();
    g.fill('#10a010');
    for (let i = 0; i < 3; i++) {
      g.push();
      g.translate(0, 8);
      g.rotate((i * TWO_PI) / 3);
      g.triangle(-3, -9, 4, -9, 0, -14);
      g.rect(-1.5, -9, 3, 5);
      g.pop();
    }
  }

  // an icon's file name: white letters with a black shadow, as on the desktop
  function drawIconName(g, x, y, str) {
    g.noStroke();
    g.textFont('Arial');
    g.textSize(11);
    g.textAlign(CENTER, TOP);
    g.fill(0);
    g.text(str, x + 1, y + 1);
    g.fill(255);
    g.text(str, x, y);
  }

  // one desktop icon: a 32 px picture centred on cx, with its top at ty, and a label under it
  function desktopIcon(g, kind, cx, ty, label) {
    g.push();
    g.translate(cx, ty + 16); // the middle of the picture
    g.stroke(0);
    g.strokeWeight(1.2);
    const page = (tint) => {
      g.fill(255);
      g.beginShape();
      g.vertex(-10, -15);
      g.vertex(5, -15);
      g.vertex(10, -10);
      g.vertex(10, 15);
      g.vertex(-10, 15);
      g.endShape(CLOSE);
      g.fill('#c0c0c0');
      g.triangle(5, -15, 5, -10, 10, -10);
      if (tint) {
        g.noStroke();
        g.fill(tint);
        g.rect(-9, -13, 12, 5);
        g.stroke(0);
      }
    };
    if (kind === 'computer') {
      g.fill('#c8d8e8');
      g.rect(-14, -15, 28, 21);
      g.fill('#00a0a0');
      g.rect(-11, -12, 22, 14);
      g.fill('#c0c0c0');
      g.rect(-9, 8, 18, 5);
      g.rect(-13, 13, 26, 3);
    } else if (kind === 'network') {
      for (const [dx, dy] of [[-8, -4], [8, 4]]) {
        g.fill('#c8d8e8');
        g.rect(dx - 9, dy - 9, 18, 13);
        g.fill('#00a0a0');
        g.rect(dx - 7, dy - 7, 14, 9);
        g.fill('#c0c0c0');
        g.rect(dx - 6, dy + 5, 12, 3);
      }
      g.stroke('#000080');
      g.line(-8, 12, 8, 12);
    } else if (kind === 'folder') {
      g.fill('#d4a800');
      g.rect(-15, -12, 13, 6, 2, 2, 0, 0);
      g.fill('#ffe566');
      g.rect(-15, -8, 30, 22);
      g.stroke('#fff9c0');
      g.line(-13, -6, 13, -6);
    } else if (kind === 'doc') {
      page('#1040c0');
      g.stroke('#808080');
      for (let y = -2; y < 12; y += 4) g.line(-7, y, 7, y);
    } else if (kind === 'txt') {
      page(null);
      g.stroke('#808080');
      for (let y = -9; y < 12; y += 4) g.line(-7, y, 7, y);
    } else if (kind === 'exe') {
      g.fill('#c0c0c0');
      g.rect(-15, -13, 30, 26);
      g.noStroke();
      g.fill('#000080');
      g.rect(-14, -12, 28, 6);
      g.fill(255);
      g.rect(-13, -4, 26, 16);
      g.fill('#ff3030');
      g.rect(-9, 0, 7, 7);
      g.fill('#3050ff');
      g.rect(1, 0, 8, 7);
    } else if (kind === 'image') {
      g.scale(1.8);
      drawImageIcon(g, 14);
    } else if (kind === 'globe') {
      g.fill('#2060e0');
      g.circle(0, 0, 28);
      g.noStroke();
      g.fill('#30b030');
      g.ellipse(-5, -3, 10, 12);
      g.ellipse(6, 5, 8, 9);
      g.fill(255);
      g.textFont('Arial');
      g.textStyle(BOLD);
      g.textSize(18);
      g.textAlign(CENTER, CENTER);
      g.text('e', 0, 1);
      g.textStyle(NORMAL);
    } else if (kind === 'floppy') {
      g.fill('#2a3a90');
      g.rect(-14, -14, 28, 28);
      g.fill('#c8c8c8');
      g.rect(-8, -14, 16, 10);
      g.fill('#404040');
      g.rect(3, -13, 3, 7);
      g.fill(255);
      g.rect(-10, 1, 20, 12);
    } else if (kind === 'mail') {
      g.fill(255);
      g.rect(-15, -9, 30, 20);
      g.line(-15, -9, 0, 3);
      g.line(15, -9, 0, 3);
    } else if (kind === 'cd') {
      g.fill('#d8e0e8');
      g.circle(0, 0, 28);
      g.fill('#7090b0');
      g.circle(0, 0, 14);
      g.fill(255);
      g.circle(0, 0, 6);
    } else if (kind === 'printer') {
      g.fill(255);
      g.rect(-8, -14, 16, 11);
      g.fill('#c0c0c0');
      g.rect(-15, -4, 30, 14);
      g.fill(255);
      g.rect(-9, 5, 18, 9);
    } else if (kind === 'gear') {
      g.fill('#c0c0c0');
      for (let i = 0; i < 8; i++) {
        g.push();
        g.rotate((i * TWO_PI) / 8);
        g.rect(-3, -15, 6, 7);
        g.pop();
      }
      g.circle(0, 0, 22);
      g.fill('#00a0a0');
      g.circle(0, 0, 9);
    } else if (kind === 'paint') {
      g.fill('#f0e0b0');
      g.ellipse(0, 0, 32, 26);
      g.noStroke();
      for (const [x, y, c] of [[-8, -4, '#e02020'], [0, -8, '#2040e0'], [8, -3, '#20b020'], [6, 6, '#f0d000']]) {
        g.fill(c);
        g.circle(x, y, 6);
      }
    } else if (kind === 'cards') {
      g.fill(255);
      g.push();
      g.rotate(-0.25);
      g.rect(-13, -13, 17, 24);
      g.pop();
      g.rect(-2, -13, 17, 24);
      g.noStroke();
      g.fill('#e02020');
      g.quad(6.5, -6, 11, 0, 6.5, 6, 2, 0);
    } else if (kind === 'mine') {
      g.fill('#202020');
      g.circle(0, 0, 18);
      g.strokeWeight(2);
      for (let i = 0; i < 4; i++) {
        g.push();
        g.rotate((i * PI) / 4);
        g.line(-14, 0, 14, 0);
        g.pop();
      }
      g.noStroke();
      g.fill(255);
      g.circle(-3, -3, 4);
    } else if (kind === 'sad') {
      g.fill('#ffe030');
      g.circle(0, 0, 28);
      g.fill(0);
      g.noStroke();
      g.circle(-5, -4, 4);
      g.circle(5, -4, 4);
      g.noFill();
      g.stroke(0);
      g.strokeWeight(1.8);
      g.arc(0, 10, 14, 10, PI + 0.4, TWO_PI - 0.4);
    } else if (kind === 'eye') {
      g.fill(255);
      g.ellipse(0, 0, 32, 20);
      g.fill('#2060d0');
      g.circle(0, 0, 14);
      g.fill(0);
      g.circle(0, 0, 6);
    }
    g.pop();
    g.noStroke();
    g.textFont('Arial');
    g.textStyle(NORMAL);
    g.textSize(11);
    g.textAlign(CENTER, TOP);
    g.fill(0);
    g.text(label, cx + 1, ty + 37);
    g.fill(255);
    g.text(label, cx, ty + 36);
  }

  // what is on the desktop: [kind, label, x, y]
  const DESKTOP = [
    ['txt', 'untitled', 37, 20], ['image', 'fish.jpg', 107, 20], ['txt', 'level0', 177, 20],
    ['exe', 'exit.exe', 247, 20], ['folder', 'home', 317, 20], ['eye', 'blue_dog', 387, 20],
    ['computer', 'My Computer', 37, 312], ['folder', 'My Docs', 37, 400], ['network', 'Network', 37, 488], ['globe', 'Explorer', 37, 576],
    ['txt', 'Notepad', 107, 312], ['paint', 'Paint', 107, 400], ['mine', 'Mines', 107, 488], ['cards', 'Solitaire', 107, 576],
    ['mail', 'Mail', 177, 312], ['floppy', 'Floppy', 177, 400], ['folder', 'Photos', 177, 488], ['cd', 'Music', 177, 576],
    ['printer', 'Printers', 247, 312], ['gear', 'Control', 247, 400], ['folder', 'Games', 247, 488], ['exe', 'Setup', 247, 576],
    ['globe', 'Netscape', 1010, 30], ['mail', 'Outlook', 1010, 118], ['doc', 'letter.doc', 1010, 206], ['folder', 'Archive', 1010, 294],
    ['sad', ':(', 1080, 30], ['txt', 'help.txt', 1080, 118], ['image', 'soup.jpg', 1080, 206], ['exe', 'rooms.exe', 1080, 294],
    ['cd', 'Disc', 1150, 30], ['floppy', 'Backup', 1150, 118], ['folder', 'Pie_copy', 1150, 206], ['cards', 'Cards', 1150, 294],
  ];

  // the Bliss-style desktop, taskbar and the loading window: it never changes, so it is drawn once
  function paintBackdrop(g, bliss) {
    g.pixelDensity(1);
    // sky
    vGradRect(g, 0, 0, SPEC.W, SPEC.H, '#1550c8', '#9fd3f5'); // only seen if the photo fails to load
    // the photo fills the canvas; the top of the picture is cropped a little so the hill sits low
    if (bliss && bliss.width > 1) g.image(bliss, 0, 0, SPEC.W, SPEC.H, 0, 100, bliss.width, bliss.width * (SPEC.H / SPEC.W));
    // desktop icons
    g.textFont('Arial');
    g.textSize(11);
    g.textAlign(CENTER, TOP);
    const iconLabel = (x, y, s) => {
      g.noStroke();
      g.fill(0);
      g.text(s, x + 1, y + 1);
      g.fill(255);
      g.text(s, x, y);
    };
    for (const [kind, label, x, y] of DESKTOP) desktopIcon(g, kind, x, y, label);
    // the Dreams folder is solid: the recycle bin leans on it
    {
      const st = L.stop;
      g.stroke(0);
      g.strokeWeight(1.5);
      g.fill('#d4a800');
      g.rect(st.x - st.w / 2, st.y - st.h / 2 - 8, 22, 9, 2, 2, 0, 0);
      vGradRect(g, st.x - st.w / 2, st.y - st.h / 2, st.w, st.h, '#fff08a', '#e8b400');
      g.noFill();
      g.rect(st.x - st.w / 2, st.y - st.h / 2, st.w, st.h);
      iconLabel(st.x, st.y + st.h / 2 + 2, 'Dreams');
    }
    // taskbar
    bevel(g, 0, 684, SPEC.W, 36);
    bevel(g, 4, 688, 70, 28);
    g.noStroke();
    g.fill('#ff3030');
    g.rect(10, 694, 7, 7);
    g.fill('#30c030');
    g.rect(18, 694, 7, 7);
    g.fill('#3050ff');
    g.rect(10, 702, 7, 7);
    g.fill('#ffd000');
    g.rect(18, 702, 7, 7);
    g.fill(0);
    g.textStyle(BOLD);
    g.textSize(13);
    g.textAlign(LEFT, CENTER);
    g.text('Start', 32, 703);
    g.textStyle(NORMAL);
    bevel(g, 82, 690, 140, 24, true);
    g.fill(0);
    g.textSize(11);
    g.text('Folder.exe', 92, 703);
    bevel(g, 1130, 688, 90, 28, true);
    g.fill(0);
    g.textAlign(CENTER, CENTER);
    g.text('3:33 AM', 1175, 703);

    // the ramps, drawn as window title bars
    slab(g, L.ramp, 'ARRIVALS.EXE');
    slab(g, L.ledge, 'C:\\');
    slab(g, L.ramp2, 'Error Log');
    slab(g, [L.shelf.x1, L.shelf.y, L.shelf.x2, L.shelf.y], 'D:\\');

    // the loading window, laid along the sloping floor
    g.push();
    g.translate(L.track.x1, L.track.y1);
    g.rotate(TRACK_ANGLE);
    const x0 = -22;
    const w = TRACK_LEN + 14;
    g.noStroke();
    g.fill(0, 0, 0, 90);
    g.rect(x0 + 5, -95, w, 124);
    bevel(g, x0, -100, w, 124);
    titleBar(g, x0 + 3, -97, w - 6, 18, 'Loading...', true);
    titleButtons(g, x0 + w - 3, -97, 18);
    g.noStroke();
    g.fill(0);
    g.textFont('Arial');
    g.textSize(12);
    g.textAlign(LEFT, TOP);
    g.text('Loading WakeUp.exe', BAR_LEFT, -75);
    g.textSize(10);
    g.text('Please wait. Do not turn off your computer.', BAR_LEFT, -60);
    bevel(g, BAR_LEFT - 2, -8, TRACK_LEN - BAR_LEFT - 12, 28, true, '#ffffff');
    g.pop();
  }

  registerScene({
    name: 'windows',
    seed: 7,
    voice: 'pluck',
    pipe: { line: '#000000', weight: 4 },
    ball: { outline: '#000000' },


    // The entry pipe and the lift tube, drawn in a slowly turning rainbow instead of a plain line.
    // (This is the same shape the template draws; only the colour is ours.)
    drawPipes(M) {
      const S = SPEC;
      const r = 26;
      const ctx = drawingContext;
      const rainbow = (x0, y0, x1, y1) => {
        const gr = ctx.createLinearGradient(x0, y0, x1, y1);
        const turn = (M.frame * 3) % 360;
        for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, `hsl(${(turn + i * 60) % 360}, 100%, 55%)`);
        return gr;
      };
      push();
      noFill();
      strokeWeight(5);
      strokeCap(ROUND);
      strokeJoin(ROUND);
      // entry pipe: the colours run along its length
      stroke(0);
      ctx.strokeStyle = rainbow(0, 0, S.PIPE_LIP, 0);
      line(0, S.ENTRY_Y - r, S.PIPE_LIP, S.ENTRY_Y - r);
      line(0, S.ENTRY_Y + r, S.PIPE_LIP, S.ENTRY_Y + r);
      line(S.PIPE_LIP, S.ENTRY_Y - r - 7, S.PIPE_LIP, S.ENTRY_Y - r + 5);
      line(S.PIPE_LIP, S.ENTRY_Y + r - 5, S.PIPE_LIP, S.ENTRY_Y + r + 7);
      // lift tube: the colours run up its height
      const xl = S.LIFT_X - r;
      const xr = S.LIFT_X + r;
      stroke(0);
      ctx.strokeStyle = rainbow(0, S.H, 0, S.ENTRY_Y - r);
      beginShape();
      vertex(xl, S.CATCH.y);
      vertex(xl, S.ENTRY_Y - r);
      vertex(S.W, S.ENTRY_Y - r);
      endShape();
      beginShape();
      vertex(xr, S.H);
      vertex(xr, S.ENTRY_Y + r);
      vertex(S.W, S.ENTRY_Y + r);
      endShape();
      line(xl - 7, S.CATCH.y, xl + 5, S.CATCH.y);
      pop();
    },
    preload() {
      this.bliss = loadImage('assets/windows/bliss.png');
      this.catImage = loadImage('assets/windows/cat.png');
    },

    build(M) {
      this.clicked = false;
      this.clickFrame = 0;
      this.cursorGone = false;
      this.ghost = null;
      this.loading = false;
      this.touched = false;
      this.loadSteps = 0;
      this.segsDone = 0;
      this.chimed = false;
      this.fx = [];
      this.images = [];
      this.canHit = false;
      this.canKicked = false;
      this.spilled = false;
      this.spillStart = 0;
      this.spillCount = 0;
      this.lastImageNote = -99;
      this.folderKick = -99;
      this.catJump = -1; // the frame the cat jumped, once the ball is coming
      this.wins = [];
      for (let k = 0; k < S.n; k++) this.wins.push({ state: 0, t0: 0, done: 0, kick: -99 });

      // the static picture, made once
      this.bg = createGraphics(SPEC.W, SPEC.H);
      paintBackdrop(this.bg, this.bliss);

      M.wall(...L.ramp, { label: 'ramp' });
      M.wall(...L.ramp2, { label: 'ramp', collisionFilter: M.ballOnly });
      M.wall(...L.ledge, { label: 'ramp' });
      // the shelf and the loading bar's slope: spilled images bounce on these too
      M.wall(L.shelf.x1, L.shelf.y, L.shelf.x2, L.shelf.y, { label: 'floor' });
      M.wall(L.track.x1, L.track.y1, L.track.x2, L.track.y2, { label: 'track' });
      const st = L.stop;
      M.add(Bodies.rectangle(st.x, st.y, st.w, st.h, { isStatic: true, label: 'stop' }));

      // the cursor: light and free, so the ball's weight knocks it off the ledge
      this.cursor = Bodies.fromVertices(L.cursor.x, L.cursor.y, [HULL.map(([x, y]) => ({ x, y }))], {
        density: 0.0015,
        restitution: 0.2,
        friction: 0.05,
        label: 'cursor',
      });
      Body.setAngle(this.cursor, L.cursor.angle);
      M.add(this.cursor);

      // the folder: a sensor that only the cursor can trigger
      const f = L.folder;
      this.folder = Bodies.rectangle(f.x, f.y, f.w, f.h, {
        isStatic: true,
        isSensor: true,
        label: 'folder',
        collisionFilter: { category: 0x0008, mask: 0x0001 },
      });
      M.add(this.folder);

      // the recycle bin: light, free, and felt only by the ball and the floor
      const c = L.can;
      this.can = Bodies.rectangle(c.x, c.y, c.w, c.h, {
        density: 0.0006,
        friction: 0.2,
        restitution: 0.1,
        chamfer: { radius: 3 },
        label: 'can',
        collisionFilter: { category: 0x0040, mask: 0x0003 },
      });
      M.add(this.can);

      // The loading bar's leading edge: an invisible, heavy block that sits just ahead of the ball.
      // The slope pulls the ball against it; once the ball touches it, it slides forward, so the
      // ball rolls along with the bar. Only the ball can feel it.
      const fl = L.fill;
      this.fillX0 = fl.x;
      const rest = () => ({ x: fl.x + fl.w / 2, y: trackY(fl.x) - 6 - fl.h / 2 + 8 });
      this.fillBlock = Bodies.rectangle(rest().x, rest().y, fl.w, fl.h, {
        density: 0.1,
        inertia: Infinity,
        frictionAir: 0,
        restitution: 0.1,
        label: 'fill',
        collisionFilter: M.ballOnly,
      });
      M.add(this.fillBlock);

      Events.on(M.engine, 'collisionStart', (e) => {
        for (const p of e.pairs) {
          const a = p.bodyA.label;
          const b = p.bodyB.label;
          if (!this.clicked && ((a === 'cursor' && b === 'folder') || (a === 'folder' && b === 'cursor'))) {
            this.clicked = true;
            this.clickFrame = M.frame;
          }
        }
      });

      // These run in lock-step with the physics (120 steps a second), so they are the same every run.
      Events.on(M.engine, 'beforeUpdate', () => {
        // the bin's startle: one kick, the step after the ball touches it
        if (this.canHit && !this.canKicked) {
          this.canKicked = true;
          Body.setAngularVelocity(this.can, L.canKick.spin);
          Body.setVelocity(this.can, { x: L.canKick.vx, y: -1 });
        }
        // the loading bar's leading edge: still at 0% until the ball touches it
        if (!this.loading) {
          if (this.touched) this.loading = true;
          Body.setPosition(this.fillBlock, rest());
          Body.setVelocity(this.fillBlock, { x: 0, y: 0 });
          return;
        }
        this.loadSteps++;
        const t = this.loadSteps / 120;
        const face = this.fillX0 + loadFrac(t) * (L.loadEnd - this.fillX0);
        const cx = face + fl.w / 2;
        const cy = trackY(face) - 6 - fl.h / 2 + 8;
        const dx = cx - this.fillBlock.position.x;
        Body.setPosition(this.fillBlock, { x: cx - dx, y: cy });
        Body.setVelocity(this.fillBlock, { x: dx * 2, y: 0 }); // velocity is per 1/60 s; a step is 1/120 s
      });
    },

    cleanup() {
      if (this.bg) {
        this.bg.remove();
        this.bg = null;
      }
    },

    // little square pixels that fly out of an impact
    burst(x, y, n, colors, speed = 4) {
      for (let i = 0; i < n; i++) {
        const a = random(TWO_PI);
        const s = random(speed * 0.4, speed);
        this.fx.push({ x, y, vx: cos(a) * s, vy: sin(a) * s - 1.5, col: random(colors), born: this.now, life: 14 + floor(random(8)) });
      }
    },

    // one image file, shot out of the mouth of the bin
    shootImage(M) {
      const c = this.can;
      const a = c.angle;
      const half = L.can.h / 2;
      const along = random(-L.can.w / 3, L.can.w / 3);
      const x = c.position.x + sin(a) * half + cos(a) * along;
      const y = c.position.y - cos(a) * half + sin(a) * along;
      const dir = a - HALF_PI + random(-0.35, 0.25);
      const sp = random(L.spill.speed[0], L.spill.speed[1]);
      const body = Bodies.rectangle(x, y, 16, 16, {
        density: 0.0015,
        restitution: 0.5,
        friction: 0,
        frictionAir: 0.001,
        label: 'image',
        collisionFilter: { category: 0x0010, mask: 0x0003 },
      });
      Body.setVelocity(body, { x: cos(dir) * sp, y: sin(dir) * sp });
      Body.setAngularVelocity(body, random(-0.2, 0.2));
      M.add(body);
      this.images.push({ body, born: M.frame });
    },

    hit(M, h) {
      const power = constrain(h.speed / 10, 0.15, 1); // a tap is 0.15, a hard hit is 1
      this.now = M.frame;
      const gain = 0.25 + 0.5 * power;
      if (h.label === 'cursor') {
        M.note(79, 0.3 + 0.5 * power, 'pluck');
        M.note(55, 0.5, 'thunk');
        this.burst(h.x, h.y, 14, ['#ffffff', '#ffe400', '#000000'], 6);
      } else if (h.label === 'window') {
        const k = h.body.k;
        this.wins[k].kick = M.frame;
        M.note(43 + 3 * k, gain, 'thunk');
        if (power > 0.4) M.note(DING[k] + 12, 0.15 + 0.2 * power, 'bell');
        this.burst(h.x, h.y, 4 + floor(5 * power), ['#ff1010', '#ffffff', '#000080'], 3 + 3 * power);
      } else if (h.label === 'can') {
        this.canHit = true;
        M.note(45, 0.6, 'thunk');
        M.note(81, 0.4, 'bell');
        this.burst(h.x, h.y, 8, ['#ffffff', '#c0c0c0', '#1084d0'], 4);
      } else if (h.label === 'image') {
        // a flurry of these: keep the sound to a light tick
        if (M.frame - this.lastImageNote >= 2) {
          this.lastImageNote = M.frame;
          M.note(72 + 2 * floor(random(4)), 0.12 + 0.2 * power, 'pluck');
        }
        this.burst(h.x, h.y, 2, ['#ffffff', '#1084d0', '#30c030'], 3);
      } else if (h.label === 'fill') {
        this.touched = true;
        M.note(50, gain * 0.6, 'thunk');
      } else if (h.label === 'track' || h.label === 'floor') {
        M.note(40, gain * 0.8, 'thunk');
        this.burst(h.x, h.y, 3, ['#808080', '#ffffff'], 2);
      } else {
        // ramps, the ledge and the Dreams folder
        M.note(h.label === 'ramp' ? 38 : 45, gain * 0.7, 'thunk');
        this.burst(h.x, h.y, 3, ['#000080', '#ffffff'], 2);
      }
    },

    draw(M) {
      this.now = M.frame;
      // ---- the story: click, windows pop, the bin spills, loading ticks ----
      if (this.clicked && !this.cursorGone) {
        // the click: the cursor is removed and the folder is selected
        this.cursorGone = true;
        this.ghost = { x: this.cursor.position.x, y: this.cursor.position.y, angle: this.cursor.angle, born: M.frame };
        Composite.remove(M.world, this.cursor);
        this.folderKick = M.frame;
        M.note(96, 0.5, 'thunk'); // the click
        M.note(84, 0.5, 'pluck');
        this.burst(L.folder.x, L.folder.y, 12, ['#ffe400', '#ffffff', '#1084d0'], 5);
      }
      if (this.clicked) {
        for (let k = 0; k < S.n; k++) {
          const w = this.wins[k];
          const prev = k > 0 ? this.wins[k - 1] : null;
          if (w.state === 0) {
            // each window waits for the one before it, the first for the click
            const ready = prev ? prev.state === 2 && M.frame >= prev.done + L.popGap : M.frame >= this.clickFrame + 5;
            if (ready) {
              w.state = 1;
              w.t0 = M.frame;
              M.note(DING[k], 0.5, 'bell'); // the error ding
            }
          } else if (w.state === 1 && M.frame >= w.t0 + L.popFrames) {
            w.state = 2;
            w.done = M.frame;
            // the tread is the top edge of the window; window 0 also gets its upright window
            const x1 = winX(k);
            const x2 = k === 0 ? S.wallX : winX(k) + S.dx;
            const tread = M.wall(x1, winY(k) + 6, x2, winY(k) + 6, { label: 'window', collisionFilter: M.ballOnly });
            tread.k = k;
            if (k === 0) {
              const wall = M.wall(S.wallX, winY(0), S.wallX, S.wallTop, { label: 'window', collisionFilter: M.ballOnly });
              wall.k = 0;
            }
          }
        }
      }
      // the bin spills once it has tipped over: images shoot out of its mouth, a few every frame
      if (this.canKicked && !this.spilled && this.can.angle > L.canTip) {
        this.spilled = true;
        this.spillStart = M.frame;
        M.note(48, 0.6, 'whoosh');
      }
      if (this.spilled && this.spillCount < L.spill.count && M.frame >= this.spillStart) {
        for (let i = 0; i < L.spill.perFrame && this.spillCount < L.spill.count; i++) {
          this.shootImage(M);
          this.spillCount++;
        }
        M.note(60 + [0, 2, 4, 7, 9][this.spillCount % 5], 0.2, 'pluck');
      }
      // clean up old images
      this.images = this.images.filter((im) => {
        if (M.frame - im.born < L.imageLife && im.body.position.y < SPEC.H + 50) return true;
        Composite.remove(M.world, im.body);
        return false;
      });
      // the loading blocks tick as the bar fills
      const face = this.fillBlock.position.x - L.fill.w / 2;
      const along = (face - L.track.x1) / Math.cos(TRACK_ANGLE);
      const segs = max(0, floor((along - BAR_LEFT) / SEG));
      if (this.loading && segs > this.segsDone) {
        this.segsDone = segs;
        M.note(60 + [0, 2, 4, 7, 9][segs % 5] + 12 * (segs % 10 > 4 ? 1 : 0), 0.14, 'pluck');
      }
      const frac = this.loading ? (face - L.fill.x) / (L.loadEnd - L.fill.x) : 0;
      if (this.loading && frac > 0.995 && !this.chimed) {
        this.chimed = true;
        M.note(84, 0.6, 'bell');
        M.note(79, 0.5, 'bell');
      }

      // ---- the picture ----
      image(this.bg, 0, 0);

      // the folder
      push();
      const fa = M.frame - this.folderKick;
      const fs = fa >= 0 && fa < 8 ? 1 + 0.15 * sin((fa / 8) * PI) : 1;
      translate(L.folder.x, L.folder.y);
      scale(fs);
      drawFolder(window, 0, 0, this.clicked);
      pop();

      // the cat: waits on the C:\ panel, jumps when the ball is coming, then patrols the ramps
      {
        const C = L.cat;
        if (this.catJump < 0 && M.x > C.jumpAt) {
          this.catJump = M.frame;
          M.note(88, 0.3, 'pluck'); // the jump
        }
        const home = catDistanceAtX(C.x);
        const a = catDistanceAtX(C.from);
        const b = catDistanceAtX(C.to);
        let d = home;
        let lift = 0;
        let facing = 1;
        let tilt = 0;
        if (this.catJump >= 0) {
          const jf = M.frame - this.catJump;
          if (jf < C.jumpFrames) {
            lift = C.jumpHeight * sin((PI * jf) / C.jumpFrames); // up and back down in the same place
            tilt = -0.15 * sin((TWO_PI * jf) / C.jumpFrames);
          } else {
            // patrol: out to Error Log, back to ARRIVALS.EXE, and so on
            const span = b - a;
            const u = (home - a + C.speed * (jf - C.jumpFrames)) % (2 * span);
            d = u < span ? a + u : b - (u - span);
            facing = u < span ? 1 : -1;
          }
        }
        const at = catAt(d);
        const walking = this.catJump >= 0 && M.frame - this.catJump >= C.jumpFrames;
        const bob = walking ? 5 * abs(sin(M.frame * 0.55)) : 0;
        push();
        translate(at.x, at.y - lift - bob);
        rotate(at.angle * 0.7 * facing + tilt);
        scale(facing, 1);
        if (this.catImage && this.catImage.width > 1) image(this.catImage, -C.size / 2, -C.size * 0.96, C.size, C.size);
        pop();
      }

      // the error windows, back to front; the newest one is the active one
      let newest = -1;
      for (let k = 0; k < S.n; k++) if (this.wins[k].state > 0) newest = k;
      for (let k = 0; k < S.n; k++) {
        const w = this.wins[k];
        if (w.state === 0) continue;
        const u = w.state === 1 ? constrain((M.frame - w.t0 + 1) / L.popFrames, 0, 1) : 1;
        const s = 1 + 2.2 * pow(u - 1, 3) + 1.2 * pow(u - 1, 2); // eases out with a slight overshoot
        const dip = 3 * max(0, 1 - (M.frame - w.kick) / 6); // a landing presses the window down
        push();
        translate(winX(k) + S.w / 2, winY(k) + S.h / 2 + dip);
        scale(u < 1 ? s * u : 1);
        drawDialog(window, -S.w / 2, -S.h / 2, S.w, S.h, WINDOW_TEXT[k], k === newest);
        pop();
      }
      // the pop-up window that turns the ball round: it stands on top of window 0, and its left
      // edge is the wall the ball bounces off
      if (this.wins[0].state === 2) {
        const u = constrain((M.frame - this.wins[0].done + 1) / L.popFrames, 0, 1);
        const s = 1 + 2.2 * pow(u - 1, 3) + 1.2 * pow(u - 1, 2);
        const px = S.wallX - 6;
        const py = S.wallTop;
        const ph = winY(0) - S.wallTop;
        push();
        translate(px + S.w / 2, py + ph / 2);
        scale(u < 1 ? s * u : 1);
        drawDialog(window, -S.w / 2, -ph / 2, S.w, ph, WALL_WINDOW, false);
        pop();
      }

      // the loading bar: blue blocks behind the (invisible) leading edge
      {
        push();
        translate(L.track.x1, L.track.y1);
        rotate(TRACK_ANGLE);
        noStroke();
        fill('#000080');
        for (let i = 0; i < segs - 1; i++) rect(BAR_LEFT + i * SEG, -5, SEG - 2, 24); // the leading block is left out
        fill(0);
        textFont('Arial');
        textStyle(BOLD);
        textSize(12);
        textAlign(RIGHT, TOP);
        text(floor(5 + frac * 95) + '%', TRACK_LEN - 24, -75); // starts at 5%
        textStyle(NORMAL);
        pop();
      }

      // the recycle bin
      {
        const c = this.can;
        push();
        translate(c.position.x, c.position.y);
        rotate(c.angle);
        drawBin(window, L.can.w, L.can.h, !this.spilled);
        pop();
        drawIconName(window, c.position.x, L.shelf.y - 2, 'trash');
      }

      // the spilled image files
      for (const im of this.images) {
        const b = im.body;
        const age = M.frame - im.born;
        push();
        translate(b.position.x, b.position.y);
        rotate(b.angle);
        const fade = constrain((L.imageLife - age) / 20, 0, 1);
        drawingContext.globalAlpha = fade;
        drawImageIcon(window, 16);
        drawingContext.globalAlpha = 1;
        pop();
      }

      // the cursor, and after the click, a ripple and the busy hourglass
      if (!this.cursorGone) {
        push();
        translate(this.cursor.position.x, this.cursor.position.y);
        rotate(this.cursor.angle);
        drawArrow(window, hullCentre.x, hullCentre.y);
        pop();
      } else if (this.ghost) {
        const age = M.frame - this.ghost.born;
        const gx = L.folder.x - 6;
        const gy = L.folder.y - 8;
        if (age < 9) {
          push();
          translate(gx, gy);
          drawArrow(window, 0, 0);
          pop();
        }
        if (age < 12) {
          noFill();
          stroke(255, 255, 255, 255 * (1 - age / 12));
          strokeWeight(2);
          circle(L.folder.x, L.folder.y, 20 + age * 5);
        }
      }

      // pixels flying out of impacts
      noStroke();
      this.fx = this.fx.filter((p) => M.frame - p.born < p.life);
      for (const p of this.fx) {
        const age = M.frame - p.born;
        const x = p.x + p.vx * age;
        const y = p.y + p.vy * age + 0.35 * age * age;
        const a = 255 * (1 - age / p.life);
        const c = color(p.col);
        c.setAlpha(a);
        fill(c);
        rect(round(x / 2) * 2, round(y / 2) * 2, 4, 4);
      }
    },
  });
}
