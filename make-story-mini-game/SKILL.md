---
name: make-story-mini-game
description: Makes a colourful, playable 3D mini game for the web from one moment of a game's story, and a gameplay video of it with sound. Includes a working three.js example (lane racer with swipe, keys and autopilot), an automatic tester, a frame-by-frame video recorder and a one-file web build. Use it when someone asks for a mini game from their story, a playable prototype, a playable ad style demo, or a gameplay video of a game that does not exist yet.
---

# Make a story mini game

Result: **one html file** that plays offline, and **one mp4** (1080x1920, with sound) of a full run.

`example/` is a complete game that works. **Copy it and change it. Do not start from an empty page.**
`reference/` has the two guides behind the 3D effects (AugmentClaude Team, MIT). Read parts 2-4 of `racing-game-graphics.md` and part 3 of `3d-car-builder.md` before changing the road, the light or the cars. The code at the end of both is already in `example/game/race.js` and `car.js`.

## Needs
Node 22 or newer, Google Chrome, ffmpeg, Python with numpy (for the sound mix), a real graphics card. In `example/`: `npm install` once.

## Steps

### 1. Pick the moment
Read the story script. Choose a moment with **a goal, a rival or a clock, and a clear win line**. Write down: who, where, the aim, 6-8 short lines of dialogue taken from the script, and the win line. Check what the story does not allow (for example no crash).

### 2. Turn it into one simple rule
- One thumb: swipe left, right, up. Arrow keys do the same.
- One big number that goes up (example: MINUTES SAVED, 0 to 12). The win line and the number must agree: 4 gates x 3 = 12.
- One meter that fills and gives a boost.
- One rival the player can see.
- 40-50 s: about 10 s of story, 30 s of play, 8 s of ending.

### 3. Change the example
| What | Where in `example/game/game.js` |
|---|---|
| Light and sky colours | `createRace(...)` near the top |
| Road shape and places (`G` gates, `TUN` tunnel, `FLOOD`, `FINISH`) | "the road" |
| Houses, signs, trees, lamps | "the city" |
| The player's vehicle, its text, the rival | `cars()` |
| Gates, traffic, tokens, the autopilot's way (`WAY`) | "the level" |
| Dialogue | `LINES`, and every `say(...)` |
| Speeds, boost, scoring | `step(dt)` |
| Camera | `view(dt,h)` |

Names, faces and the end card are in `hud.js`, colours of the overlay in `style.css`, sounds of the page in `sound.js`.

**All positions are metres along the road (`s`), not x.** The road starts at x = -60, so `s` is about x + 60. Mixing them up puts gates and cars in the wrong place.

### 4. Look early
Terminal 1: `npm run serve`. Terminal 2: `npm run stills -- a 2,8,12,20,30,40` makes `shots/a.jpg`, one picture with those seconds of the run. Look at it **before** building more. Fix the look first.
Colourful means: a coloured sky (violet to pink), bright walls, lit windows, neon, a wet road that mirrors it all, and a player in the strongest colour. Things that glow use colours above 1 (`HOT(color, 1.7)`).

### 5. Make the autopilot clean
`npm run sim` plays the whole run without pictures in seconds and lists every event. Wanted: `finish` and `end` are there, the full score, **no `bump`**. If it bumps, move the car or the entry in `WAY`, and run it again.

### 6. Test the real controls
`npm run controls` presses real keys and makes real swipes on the live page. All lines must say PASS and errors must be `none`. If the rules changed, change this test too.

### 7. Sound
- Music: put `intro.wav`, `race.wav`, `finish.wav` in `music/`. Use the game's own music, or music you have the right to use.
- Effects: `bash tools/make_sounds.sh` makes them with the earshot tool, or put your own wav files with the same names in `sounds/`.
- The game logs the time of every event, so `tools/mix.py` places each sound exactly.

### 8. Record
`npm run video` (or `npm run video -- 48 30` for a quick 30 fps test). It steps the game one frame at a time, so the video is smooth even on a slow PC. Two to four minutes on an RTX 3060. Output: `gameplay.mp4`.

### 9. Check the video yourself
Contact sheet: `ffmpeg -i gameplay.mp4 -vf "fps=1/2,scale=216:-1,tile=8x3" -frames:v 1 shots/run.jpg`. Look at the first frame (it is the thumbnail), each camera move, the finish and the last seconds. Loudness about -14 LUFS. Say what was not checked.

### 10. Give it
`npm run bundle` makes `Beat_the_GPS.html`: three.js, font and sounds inside one file. Run it **after** `npm run video`, because that step also makes the sounds for the page. `npm run onefile` tests it from disk. Send the mp4 and the html.

## Rules that keep it working
- Everything that moves reads the game clock (`q.t`), also the overlay. No CSS animations, no `Date.now()`, no `Math.random()` (use `R.random(seed)`). Otherwise the recorded parts do not fit together.
- The player is the first thing given to `race.add()`.
- A see-through rival: `race.add()` it with a solid material first, then swap the material.
- Recording runs three Chrome windows at once. Do not run other heavy work beside it.

## Faults we had, so look for them
| Seen | Fix |
|---|---|
| Collected tokens grew huge in front of the player | Shrink them on pick-up, collect them a little ahead of the car |
| Finish camera looked at an empty wall | Swing it round to look back at the arch and the confetti |
| The car left the picture while the camera swung | Move the camera's aim later than the camera |
| A lamp post wiped across the lens | Leave out posts where the camera passes |
| Tyre smoke looked dark red | Brighter `dust` colour in `createRace` |
| Traffic drove into the end shot | Stop and hide traffic after the finish |
| First video frame was smeared | The first 0.1 s is cut off (already in `video.mjs`) |
| Double-clicking `index.html` shows nothing | Browsers block that. Use the one-file build, or `npm run serve` |

## Limits
- This is a web prototype. Unity needs a rebuild in C#; only the level layout, timings, sounds and rules carry over.
- Phones need checking on a real phone; the effects are heavy.
