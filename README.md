# Class Rube Goldberg Machine — twelve-scene show

One ball travels through every student's scene. It enters from the pipe on the left and leaves through the lift on the right. Everything in between belongs to the student.

## Run it

Open `index.html` in a browser. No server or install is needed. The libraries are local, in `lib/`: p5.js 1.11.11, p5.sound 0.4.2, and Matter.js 0.20.0.

| URL | What it does |
| --- | --- |
| `index.html` | Plays every scene back to back, then stops on the last one (`SPACE` starts again; set `LOOP` in `SPEC` to loop). The next scene slides in as the ball crosses (`SLIDE_FRAMES` in `SPEC`) |
| `index.html?scene=ink` | Test mode: loops one scene with a timing readout and PASS or FAIL. Also on automatically when `index.html` loads only one scene. The scene loops into itself, so it shows both of its hand-offs |
| `index.html?scene=finale&end` | Jumps straight to the end of a scene and holds it there, still animating (the celebration screen) |
| `index.html?scene=ink&debug=1` | Adds physics outlines and the catch zone |

Keys: `T` switches test mode on or off for the scene now playing, the arrow keys step between scenes, `D` toggles the debug view, `SPACE` restarts, `M` turns the music on or off, and a click turns sound on. The debug view also shows the mouse coordinates, for placing things.

A scene that loads image or font files needs a local server, such as the Live Server extension in VS Code. Scenes drawn entirely in code also run straight from the file.

`brief.md` is the one document a scene builder needs. A student fills in the "My scene" section at the top and gives the whole file to their AI assistant; it holds the contract, the scene format, a starter scene that passes, and the definition of done.

The background music is `assets/Rube's Wild Ride.mp3`. It starts with the first click, loops, and keeps playing across scenes. Its file name and volume are `MUSIC` and `MUSIC_VOLUME` in `SPEC`. The montage tools do not add it to the rendered video yet.

The music is in C major, so `M.note()` moves every note to the nearest note of C major pentatonic (C D E G A). Scenes can ask for any pitch and still sound in tune. The key is `KEY` in `SPEC`.

## Handing it out

`student-kit/` (also zipped as `student-kit.zip`) is what a student gets. It holds `brief.md`, `machine.js`, `lib/`, the background music, an `index.html` with no scenes in it, and `ink.js` and `neon.js` in `scenes/` as examples to read. The examples are not loaded.

A student fills in "My scene" in `brief.md` and gives the file to their assistant, which writes `scenes/<name>.js` and adds its one line to `index.html`. Because theirs is then the only scene loaded, opening `index.html` loops it in test mode, with no address-bar options to learn. To collect a scene, take that one file (and its `assets/<name>/` folder, if any) and add its line to this folder's `index.html`.

If `machine.js` or `brief.md` changes here, rebuild the kit so the students' copies match.

## The shared spec

These live in `SPEC` at the top of `machine.js`.

| Setting | Value |
| --- | --- |
| Canvas | 1280 × 720 at 30 fps |
| Ball | Radius 18, colour `#FF5A36`, drawn by the template with an outline, a shine and a rolling stripe. A scene can adjust the finish with `ball: { outline, rim, shine, stripe }` but not the size or colour |
| Entry | Leaves the left pipe at y = 120, moving right at 7 px per 1/60 s |
| Exit | Deliver the ball into the catch zone at the bottom right (x > 1184, y > 570). The lift carries it up and fires it out at the entry height and speed |
| Length | The ball must leave the frame between 8 and 12 seconds |
| Physics | Fixed 120 Hz step, so every run of a scene is identical |

## Writing a scene

Copy `scenes/ink.js`, rename it, and add a `<script>` line for it in `index.html`. A scene is one object:

```js
registerScene({
  name: 'myscene',
  pipe: { line: '#141414', weight: 4 },   // how the template draws the pipes in your world
  preload() { /* optional: load images or fonts from assets/myscene/ */ },
  build(M) { /* add walls and bodies */ },
  draw(M)  { /* draw your world; the template draws the ball on top */ },
  hit(M, h) { /* the ball hit something: h.body, h.speed, h.x, h.y */ },
});
```

What `M` gives you:

- `M.wall(x1, y1, x2, y2)` adds a static wall or ramp between two points.
- `M.add(body)` adds any Matter.js body. `M.pin(body, x, y)` pins one so it can only rotate.
- `M.ballOnly` is a collision filter for parts only the ball should touch.
- `M.note(midi, gain, voice)` plays a note. Voices are `pluck`, `bell`, `thunk`, `whoosh`. The template plays them with p5.sound and logs every note, so scenes never touch the sound library themselves.
- `M.sample(file, volume)` plays a recorded sound once, and `M.music(file, volume)` swaps the looping background track until the next scene starts. Any scene may play its own sound files with `M.sample()`, from its `assets/<name>/` folder; `M.music()` and `M.fadeMusic()` change the shared soundtrack, so only the finale uses those.
- `M.teleport(x, y, vx, vy)` and `M.kick(vx, vy)` are for scenes that allow magic.
- `M.x`, `M.y`, `M.frame`, `M.seconds`, and `M.state` describe the run.

## The twelve scenes

- `scenes/title.js` is the opening card and must stay first in `index.html`: the ball is asleep in a nightcap on top of "AET 350C", the letters wake it with a wave, and it hops along their heads and slides off into the machine.
- `scenes/ink.js` uses plausible physics only: a marble run, a turnstile, and a harp of hanging rods. The ball draws its path, and each impact prints a spot of colour.
- `scenes/neon.js` allows one magic moment: the ball drops into a portal and comes out inside a pinball arena.
- `scenes/western.js` is a cartoon frontier town with plausible physics: the ball knocks bottles off the saloon balcony, bounces off a cactus, and rides a rattlesnake down to the street. The bottles use an extra collision category so that each one stands on its own coaster until it is knocked off.
- `scenes/arcade.js` is an 8-bit platform game with magic allowed: coins, springs that launch the ball, a gem crate, a slime, and a door that teleports. The whole picture is drawn at 320 × 180 and scaled up four times, and the coins are sensors placed on the ball's path.
- `scenes/kitchen.js` is a haunted kitchen in cut paper and moonlight, with magic allowed: the ball plays a rack of plates, is swallowed by a teapot (hidden with `M.ballVisible`, held, then spat out of the spout), and a ghost flicks it across the room with a spatula straight into the lift.
- `scenes/concrete.js` is a brutalist hall with plausible physics: a cantilevered ramp, a monumental stair and two hanging steel plates. Every block casts a shadow that is its own outline swept along the light, the sun moves during the run, and impacts leave cracks and dust that only glows inside the shaft of light.
- `scenes/clockwork.js` is the inside of a brass clock with plausible physics: a turning paddle wheel carries the ball over, a two-pallet escapement holds it for a beat, and it rings a chime. The wheel and pallets are static bodies that `draw()` moves a little every frame; the brass is drawn with canvas gradients and soft shadows.
- `scenes/blueprint.js` is an engineer's drawing with plausible physics: an inclined plane, a first-class lever held between two stops, and a bucket on a pulley that lowers the ball. The drawing plots the ball's path, shows its velocity as an arrow, and adds a numbered callout with the measured speed at every impact.
- `scenes/sumie.js` is an ink-wash garden with plausible physics: a bamboo chute, a shishi-odoshi that tips under the ball and knocks back on its stone, stepping stones and a temple bell. Washes are one shape painted many times with jittered edges; every impact leaves an ink bloom that is painted into the paper and stays.
- `scenes/glass.js` is a dark gallery of glass with plausible physics: a slab, a prism, a rippled tube, a lens and three hanging crystals. Light is drawn with additive blending; every piece throws a caustic on the far side from the ball, so the patches swing round as it passes, and the prism's spectrum flares when struck.
- `scenes/finale.js` is the last act, under a big top, with magic allowed: the ball pops a line of balloons, drops into a cannon, waits through a drum-roll fuse and a countdown, and is fired across the ring into the lift with a BANG, a storm of confetti and a THE END marquee. Keep it last in `index.html`.

Every scene carries the name of a fictional student, built into its own world: Maya Okafor signs the ink drawing, Jordan Reyes is a neon sign that lights letter by letter, Samuel Whitaker owns the general store, Priya Nair is typed in as Player 1, Noah Lindqvist has a plaque in the kitchen, Cy Mentz is cast into the concrete, Amara Osei is the clockmaker on the dial, Tomás Villareal signs the blueprint's TESTED BY stamp, Hana Fujimoto brushes her name on the ink painting, and Isabel Moreau has the museum placard. The title and the finale belong to the whole class and carry no student name.

The finale also holds the credits (`CREDITS` at the top of `scenes/finale.js`): they start five seconds after the BANG, roll over the celebration, then Claude takes a bow, Thunk Machine's mascot stomps in, and a block of small-print technical credits rolls (the `tech` list in `CREDITS`). The cannon's fuse plays `assets/drumrolll.mp3` with the main music faded down, then `assets/boom.mp3`, then `assets/Victory Lap!.mp3` on a loop. `M.fadeMusic(volume, seconds)` is the call that fades the music.

## Rendering a montage

```sh
npm install playwright
sh tools/montage.sh out ink neon
```

This films each scene frame by frame, rebuilds the soundtrack from the notes each scene logged, and writes `out/montage.mp4`. It needs Node, Playwright, ffmpeg, and Python with numpy. `node tools/probe.js ink` reports a scene's exit time without filming it. If a scene loads image files, serve the folder and point the tools at it, for example `BASE=http://localhost:5500 sh tools/montage.sh out ink neon`.

## Things the test turned up

- Matter.js friction is not physical. Any friction on the ball makes it crawl down ramps, so the template sets it to zero.
- The lift adds about one second to every clip.
- Small layout changes can strand the ball, so check the readout after every change.
