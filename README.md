# Beat the GPS

A one-thumb taxi mini game for mobile games. The GPS says 52 minutes to the airport. Take the shortcuts and beat it.

## City, by night

| **Opening talk** | **Lane swipes** | **Shortcut gates** | **Near miss** |
| :---: | :---: | :---: | :---: |
| <img src="docs/images/opening-talk.jpg" width="200" alt="Opening talk"> | <img src="docs/images/lane-swipes.jpg" width="200" alt="Lane swipes"> | <img src="docs/images/shortcut-gates.jpg" width="200" alt="Shortcut gates"> | <img src="docs/images/near-miss.jpg" width="200" alt="Near miss"> |

## Tunnel to airport

| **Neon tunnel** | **Flooded street** | **Airport finish** | **End card** |
| :---: | :---: | :---: | :---: |
| <img src="docs/images/neon-tunnel.jpg" width="200" alt="Neon tunnel"> | <img src="docs/images/flooded-street.jpg" width="200" alt="Flooded street"> | <img src="docs/images/airport-finish.jpg" width="200" alt="Airport finish"> | <img src="docs/images/end-card.jpg" width="200" alt="End card"> |

## Before and after

| **Street** | **Tunnel** | **Flood** | **Finish** |
| :---: | :---: | :---: | :---: |
| **Before**<br><img src="docs/images/street-before.jpg" width="200" alt="Street, effects off"> | **Before**<br><img src="docs/images/tunnel-before.jpg" width="200" alt="Tunnel, effects off"> | **Before**<br><img src="docs/images/flood-before.jpg" width="200" alt="Flood, effects off"> | **Before**<br><img src="docs/images/finish-before.jpg" width="200" alt="Finish, effects off"> |
| **After**<br><img src="docs/images/street-after.jpg" width="200" alt="Street, effects on"> | **After**<br><img src="docs/images/tunnel-after.jpg" width="200" alt="Tunnel, effects on"> | **After**<br><img src="docs/images/flood-after.jpg" width="200" alt="Flood, effects on"> | **After**<br><img src="docs/images/finish-after.jpg" width="200" alt="Finish, effects on"> |

Before = the graphics effects switched off. After = switched on. It is the same game and the same moment of the run, not an older version. The effects are wet-road mirror, car reflections and paint sparkle, shadows, glow, haze, light rays, smoke, ripples, road depth, leaf light and motion blur.

## What is in it

- **The game:** a run of about 48 seconds, from the city to the airport. Three lanes, 4 shortcut gates, near misses, turbo boost, a tunnel, a flooded street and an end card. It also has an autopilot that plays by itself.
- **The skill:** `make-story-mini-game/` lets others make a mini game like this for their own game with Claude Code.

There is also a gameplay video: [docs/gameplay.mp4](docs/gameplay.mp4).

## How to open it

1. Download this folder (Code > Download ZIP) and unzip it.
2. Double-click `Beat_the_GPS.html`. It opens in Chrome, with no install and no internet.
3. Press **PLAY**, or **WATCH AUTOPILOT**.
4. Swipe or press ◀ ▶ to change lane. Swipe up or press ▲ to boost.

To change the code: run `npm install`, then `npm start`, and open http://127.0.0.1:8126. `npm run bundle` makes the one-file page again.

## How to add it to your mobile game

- **Quick way:** open `Beat_the_GPS.html` in a web view inside your game, in portrait (9:16).
- **Full way:** build it again in Unity (C#), using this one as the reference.
- **Make it yours:** names and faces are in `game/hud.js`, talk lines and signs in `game/game.js`, sounds in `game/audio/`. Then run `npm run bundle`.
- **A new mini game:** follow `make-story-mini-game/README.md`.

## Good to know

- Tested in Chrome on one Windows PC: keys, mouse swipes, boost, replay, autopilot and the one-file page. It ran at 60 fps at 540x960.
- Not tested yet: any phone, a web view, other browsers, a Mac, full-screen speed, and a fresh `npm install`.
- The game does not tell your app when the run ends or what the score is. That has to be added.
- The music is an original loop made for this game. The sound effects are made with [earshot](https://github.com/Leonxlnx/earshot) (MIT) from public domain (CC0) recordings.
- Credits: the road, light and car code is from the skills "Racing Game Graphics" and "3D Car Builder" by AugmentClaude Team (MIT). Engine: three.js (MIT). Font: Barlow Condensed (SIL Open Font License).
