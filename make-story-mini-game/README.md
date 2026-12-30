# How to make your own story mini game

You need: Claude Code, Node 22 or newer, Google Chrome, ffmpeg, Python with numpy, and a PC with a graphics card.

1. Unzip. Put the folder `make-story-mini-game` in `C:\Users\<you>\.claude\skills\` (Mac: `~/.claude/skills/`).
2. Start a new Claude Code session in an empty folder.
3. Paste this, with your own words in the brackets:

> Use the make-story-mini-game skill. My story script is at [path]. Pick one moment that fits a mini game and tell me which one and why. Then build it for the web, bright and colourful, playable by swipe and arrow keys, and give me a 45 second gameplay video with sound. Use my music from [folder]. Do not change my game project.

4. When it shows the first pictures, say what you want different: colours, car, place, speed. Changes are cheap before the recording.
5. You get one html file to play and one mp4.

**To see the example first:** open a terminal in `example`, run `npm install`, then `npm run serve`, and open http://127.0.0.1:8126 in Chrome.

The example has no music or sound files inside. Add your own, see step 7 in `SKILL.md`.

Credits: the 3D road, light and car code is from the skills "Racing Game Graphics" and "3D Car Builder" by AugmentClaude Team (MIT licence). Font: Barlow Condensed (SIL Open Font License). Engine: three.js (MIT licence).
