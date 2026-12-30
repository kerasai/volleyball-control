# Volleyball control app

Live-stream tool for one operator: score bug and graphics in OBS, phone scoring, camera switching, later instant replay.
Read `docs/spec.md` for what it must do and `docs/build-plan.md` for what is next.

## Working with the owner
- They run this during live matches while filming, and are not a full-time programmer. Explain at a high level, one step at a time.
- Ask one question at a time, with choices. Items marked "Default" in the spec are open to change; items marked "Decided" are theirs, so ask first.
- Things only they can check (OBS on their Mac, the iPhone, the keypad): say exactly what to do and what they should see.

## Commands
- `npm start` runs it, `npm run dev` restarts on server changes, `npm test` runs all tests.
- `node --test test/rules.test.js` runs just the match rules.

## How it fits together
- `shared/rules.js`: all match logic as pure functions. `apply(game, action, now)` changes the game; `expire(game, now)` takes down timed graphics. New behaviour starts here, with a test.
- `shared/look.js`: every shade and text colour, derived from two team colours. `shared/art.js`: built-in artwork. `server/art.js`: uploaded graphics, kept in `art/` and never committed.
- `server/app.js`: web server, WebSocket hub, PIN, saving. It holds the only real copy of the match.
- `server/obs.js`: OBS connection (obs-websocket v5, through obs-websocket-js).
- `public/overlay.*`: what viewers see. `public/phone.*`: scoring screen. `public/setup.*`: before the match. `public/link.js`: their shared reconnecting connection.
- `config.json` (OBS password, PIN) and `data/state.json` (the match) are created at run time and never committed.

Flow: a page sends `{do: 'point', k: 'a'}`, the server applies it, saves, and sends the whole state to every page. Pages only draw.

## Rules to keep
- The stream must survive anything: a phone, app or OBS failure never takes down the picture or loses the score.
- No press is ever queued while disconnected. A late point is worse than a missed one.
- Everything works with no internet: no CDN links, no web fonts from other sites.
- Teams are `a` and `b`, never left and right. Swapping sides changes only `setup.left`.
- Escape all typed text with `esc()`. Colours must come from `PALETTE`, since they go into styles.
- The overlay redraws a part only when its own content changes (`once()`), or animations restart mid-graphic.
- `SHOW` times in `rules.js` match animation lengths in `overlay.css` and `pulse()`. Change them together.
- Keep dependencies few. There is no build step.
