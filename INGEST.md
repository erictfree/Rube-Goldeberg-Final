# Ingesting a student scene

How to bring a finished scene from a student's project folder into this show. Each ingest is the same small job. Do it without asking for confirmation at each step, then report what was done.

## The request

It usually looks like "import ~/Downloads/<folder>/". The folder is a copy of the student kit: `index.html`, `machine.js`, `brief.md`, `lib/`, `scenes/`, and maybe `assets/`.

## Steps

1. **Find the scene file.** The scene is the one `scenes/*.js` that the student's `index.html` loads. Ignore the others: `ink.js` and `neon.js` are kit examples. If the user names a file that isn't there, use the one `index.html` loads and say so in the report.

   ```sh
   grep -n 'scenes/' ~/Downloads/<folder>/index.html
   ```

2. **Check for name clashes.** If `scenes/<name>.js` or `assets/<name>/` already exists here, stop and ask. Never overwrite another scene.

3. **Copy the scene.**

   ```sh
   cp ~/Downloads/<folder>/scenes/<name>.js scenes/
   ```

4. **Copy its assets.** Scenes keep their files in `assets/<name>/`. Copy that whole folder.

   ```sh
   cp -R ~/Downloads/<folder>/assets/<name> assets/
   ```

   Loose files at the top of the student's `assets/` are usually kit files (`Rube's Wild Ride.mp3`). Compare each one with `cmp` before copying, and skip it if it is identical to ours. If the scene uses a loose file we don't have, copy it in. If one has the same name as ours but different content, ask first.

5. **Add it to the show.** In `index.html`, add the scene's line directly after `title.js`. Each new scene goes first after the intro, so earlier imports move down one place. `finale.js` stays last.

   ```html
   <script src="scenes/title.js"></script>
   <script src="scenes/<name>.js"></script>   <!-- newest import -->
   <script src="scenes/reactor.js"></script>  <!-- earlier imports -->
   ...
   <script src="scenes/finale.js"></script>
   ```

6. **Check it runs on our engine.** The student's `machine.js` may differ from ours. Diff the two files, and confirm that every `M.something` the scene uses exists in our `machine.js`:

   ```sh
   diff ~/Downloads/<folder>/machine.js machine.js
   grep -o "M\.[a-zA-Z_]*" scenes/<name>.js | sort -u | while read m; do grep -q "\b${m#M.}\b" machine.js || echo "missing: $m"; done
   ```

   Report anything that matters. Don't change our `machine.js` to fit a scene unless the user asks.

   **Run time:** don't check it or report it, including the OUTSIDE/PASS readout or `MAX_SECONDS` differences. The one exception is a scene that runs longer than 20 seconds; mention that.

7. **Look at it if a browser is available.** Open `index.html?scene=<name>` through a local server (needed for image and sound files), and check that it plays and hands the ball on. If you can't run it, say so in the report.

8. **Commit and push.** The repo is https://github.com/erictfree/Rube-Goldeberg-Final (branch `main`, remote `origin`). Commit only that scene's files plus `index.html`, with a message such as `Add <name> scene`. Push only when the user says so.

## Report back

Keep it short:
- which scene file was taken (and why, if it wasn't the one named)
- which assets were copied and which were skipped as duplicates
- where it now sits in the order
- any engine differences (not run time unless over 20 s), and whether it was seen running

## Current order

Update this line with each ingest.

`title` → `countdown` → `kandinsky` → `cheeseworks` → `pinball` → `cocoa` → `kong` → `dungeon` → `matchpoint` → `hollow` → `ocean` → `eye` → `windows` → `reactor` → `finale`. The other scene files in `scenes/` are kept but not in the show.
