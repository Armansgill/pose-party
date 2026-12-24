# Pose Party handoff

Written 23 December 2026, late evening. The game lives in `C:\New folder\Gymnastics Game`. It is a plain HTML, CSS and JavaScript web app with no build step. The folder has no git commits yet, so there is no undo history; `backup-v1/` holds a copy of the first working version (24 poses, old look).

## Who owns which files

Two of us are editing this folder at the same time, so please stay on your side of this line and I will stay on mine.

**Arman (character and posing)**

| File | What it is |
|---|---|
| `js/poses.js` | The 30 poses: name, level, hold time, tip, and the joint positions of the figure. Also the 7 warm-up poses. |
| `js/figure.js` | The code that draws the gymnast from those joint positions. |
| `css/figure.css` | The figure's colours and the three drawing styles. |
| `art/` | Finished character images, and `art/art.js`, the list of which poses have one. |
| `_styles.html` | A preview page for checking poses. Not part of the game. |

**Claude (everything else)**

`index.html`, `css/style.css`, `js/app.js`, `js/tips.js`, `sw.js`, `manifest.webmanifest`, `icons/`, `audio/`.

If you need a change on my side (for example a new pose needs a voice line), tell me in the thread.

## How to see your work

A local server is already running on this laptop. Open these in Chrome or Edge:

- The game: `http://127.0.0.1:8765/index.html`
- Pose preview, all three styles: `http://127.0.0.1:8765/_styles.html`
- Preview chosen poses: `http://127.0.0.1:8765/_styles.html?ids=frog,scorpion,bridge`

If the server has stopped, run `python -m http.server 8765 --bind 127.0.0.1` inside the game folder. Refresh the page after each change. If the game shows old files, the offline cache is holding them: open DevTools, Application, Service workers, and tick "Update on reload".

## Two ways to change the character

### Way 1: drop in finished images (best if you draw, trace, render in Blender or generate art)

1. Make one image per pose and name it after the pose id, for example `art/star.png`.
2. Open `art/art.js` and add the id to the `ids` list. Set `ext` to the file type.
3. Refresh. That pose now shows your image everywhere: cards, the big pose card, the album, the diary, the how-to view. Poses that are not listed keep the drawn figure, so you can replace them one at a time and the game always works.

Image format:

- Square, 800 x 800 pixels is plenty. PNG or WebP with a **transparent background**, or SVG. One file type for all of them.
- Whole body in frame with a little margin. Put the floor at about 92% of the way down so the figures sit at the same height. Sitting and lying poses stay near the bottom; do not centre them vertically.
- No card, no background, no text. The game adds the coloured card and the name.
- Keep the same character, the same size and the same line weight across all poses, otherwise the album looks patchy.
- Keep files small (under about 150 KB each) because the tablet stores them for offline play.

Things that stop working for a pose once it uses an image: the "My gymnast" colour pickers (skin, hair, leotard) and the Sticker, Colour and Shadow style switch only affect drawn figures. A sticker she has not found yet is shown as a pale grey ghost of your image, which works automatically.

Warm-up figures can have art too. Their ids are `warm-stand`, `warm-armsUp`, `warm-armsSide`, `warm-reach`, `warm-fold`, `warm-marchL`, `warm-marchR`. Jumping jacks also uses `star`.

### Way 2: adjust the drawn figure

Each pose in `js/poses.js` is a set of points in a 200 x 200 box. x goes right, y goes **down**, and the floor is at y = 184.

| Key | Meaning |
|---|---|
| `h` | centre of the head |
| `n` | base of the neck (between the shoulders) |
| `p` | hips |
| `c` | optional bend point for an arched back (used in bridges) |
| `aL`, `aR` | each arm as `[elbow, hand]` |
| `lL`, `lR` | each leg as `[knee, foot]` |
| `v: 'f'` | she is seen from the front. Leave it out for a side view. |
| `face` | in a side view, which way flat feet point: 1 right, -1 left |

Other fields: `id` (also the file name of the voice line and art), `name`, `level` (1 easy, 2 medium, 3 hard), `secs` (starting hold time), `tip` (one line on the card), `mat: true` (shows the soft mat note).

Rough body sizes to keep her proportions the same: head to neck about 22, neck to hips about 52, upper arm 26, forearm 26, thigh 36, shin 34. A foot whose y is 174 or more under a fairly upright shin is drawn flat on the floor; any other foot is drawn with pointed toes.

The look itself (limb thickness, torso shape, head, bun, face) is in `poseFigure` in `js/figure.js`. Colours are CSS variables in `css/figure.css`: `--skin`, `--hair`, `--leo`, `--line`.

## The poses

Easy (8): `star`, `tuck`, `pike`, `straddle`, `butterfly`, `tree`, `lunge`, `arabesque`

Medium (12): `bridge`, `candle`, `vsit`, `splits`, `airplane`, `plank`, `crab`, `hollow`, `superman`, `sideplank`, `handstand`, `cartwheel`

Hard (10): `lsit`, `ybalance`, `bridgeleg`, `middlesplits`, `standsplit`, `scorpion`, `frog`, `forearm`, `strhand`, `hsplits`

Poses I think need the most work, worst first: `frog` (was a jumble; I changed the numbers but have not looked at the result), `scorpion` (odd but recognisable), `cartwheel` (a moving skill shown as one frame), `bridgeleg`, `forearm`. I have only eyeballed the others in a small gallery, not checked them against real reference photos.

Adding or renaming a pose needs three things: the entry in `js/poses.js` (yours), three how-to tips in `js/tips.js` (mine) and a voice line `audio/voice/<id>.mp3` (mine). Without the voice file the tablet's own voice reads the name, so nothing breaks. Tell me and I will add both.

## What is built

Working and tested in the first version: shuffle and deal animation, pick a card, flip, spoken pose name, 3-2-1 countdown, hold timer with ring, sticker album with bronze, silver and gold medals, diary by day, day streak, settings, first-run welcome that asks her name, music, recorded voice, offline play and install to home screen.

Added on the night of 23 December and tested in landscape and portrait:

- Difficulty picker on the home screen: Easy, Medium, Hard, Mix.
- Hold timer on or off. With it off she taps "I did it!".
- Hold times grow 2 seconds per completion and stop at a limit per pose (4 seconds above the start for short strength holds, 8 seconds for the rest).
- "I can't do this yet": swaps the cards with no penalty and saves the pose to a Learning tab in the album. Doing it later moves it to her stickers.
- "How to do it": the figure plus three short tips per pose.
- One-minute warm-up before the first medium or hard pose each day, with a Skip button and a switch in settings.
- Routine mode: pick 3, 4 or 5 cards and do them in a row.
- With a friend: two players take turns on one tablet, 1, 2 or 3 points by level.
- Gold cards: about one round in seven hides one. It gives a gold sticker and counts double with a friend.
- "My gymnast" in settings: skin, hair and leotard colour, and the three figure styles.

## Still to do (mine)

Nothing is open on my side. The cozy look, the 17 new voice lines, the new music (`audio/music-cozy.mp3`) and offline play are done and checked. When you add images to `art/`, tell me and I will add them to the offline list in `sw.js`; until then they only work while the tablet is online.

## Waiting on you

- Putting it on the tablet needs it published. Sign in to GitHub in the app's browser panel and I will publish it with GitHub Pages. I cannot type your password for you.
- Is the tablet Android or an iPad? It changes the install steps.
- The music was generated with "no vocals" in the prompt, but I cannot hear it. Please listen once.

## Not planned

No accounts, no server, no Supabase. Everything is saved on the tablet itself, so stickers earned on this laptop will not appear on the tablet. No 3D model: Blender is not installed on this laptop.
