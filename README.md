# Volleyball control app

Keeps score, draws the score bug and graphics in OBS, and switches cameras. You run it from a phone and a small keypad.

## Set it up once

1. **Install Node.js** 22 or newer on the Mac: https://nodejs.org (choose the LTS installer).
2. **Open Terminal in this folder** and run `npm install`, then `npm start`. It prints the addresses and a PIN. If macOS asks whether Node may accept incoming connections, choose Allow, or the phone can't reach it.
3. **Turn on OBS remote control:** in OBS, Tools > WebSocket Server Settings > Enable WebSocket server. Copy the password (Show Connect Info) into `obsPassword` in `config.json`, then stop the app with Control-C and run `npm start` again.
4. **Make one OBS scene per camera.**
5. **Add the score bug:** in the first scene, add a Browser source with the address `http://localhost:4400/overlay`, width 1920, height 1080. Leave "Shutdown source when not visible" and "Refresh browser when scene becomes active" unchecked. In every other camera scene choose Add Existing and pick the same source. Keep it at the top of the list.
6. **Open the setup page** at `http://localhost:4400/setup` and match each camera to its scene.
7. **On the iPhone,** join the same network as the Mac, open the Phone address, enter the PIN, then Share > Add to Home Screen for a full-screen page. Set Settings > Display & Brightness > Auto-Lock to Never during matches.

## Every match

Run `npm start`, open the setup page, set names and colors, choose the emphasized team, add a start time if you want a countdown, then Start new match. The phone offers a graphic before the match, between sets and after it.

## Team graphics

On the setup page, under a team, upload an SVG or PNG (up to 5 MB, ideally with a transparent background). It stays in the Full-screen graphic list for later matches. The files live in the `art` folder, which Git ignores, so keep your own backup.

## Working on it with Claude Code

Open Claude Code in this folder. It reads `CLAUDE.md` by itself. A good first message:

> Read docs/spec.md and docs/build-plan.md. Help me get step 1 running on this Mac with my OBS, one step at a time, and check each step works before moving on.

Then work down `docs/build-plan.md`. Run `git init` first if you want to be able to go back to earlier versions, or ask Claude Code to do it.

## If something goes wrong

| Problem | Try |
|---|---|
| Phone can't open the page | Same network? Gym Wi-Fi often blocks this, so use the travel router. Check the Mac's firewall allows Node. |
| Phone shows OBS in red | Is OBS open, with its WebSocket server on and the right password in `config.json`? The score bug works without it. |
| Forgot the PIN | It is in `config.json`, and printed each time the app starts. |
| App closed mid-match | Run `npm start`. The score comes back. |
