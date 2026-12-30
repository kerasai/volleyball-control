# Spec

Snapshot of what was agreed on 2026-12-29. "Decided" came from the owner. "Default" was proposed and is open to change.

## Scoring
Decided
- One press per point. A reason can be added afterwards: a list or custom text.
- Earned reasons: Ace, Kill, Block. Error reasons: Net, Out, Double, Lift, Service error, Serving fault, Out of rotation.
- A dead ball banner with custom text, for things like administrative timeouts.

Default
- USA Volleyball indoor rules: sets to 25, deciding set to 15, win by 2, two timeouts per set. All adjustable, plus an optional point cap.
- The serve marker follows whoever won the last point. First serve alternates each set and can be corrected.
- A set ends only after a confirm press. Undo steps back one action at a time.
- A reason can be added until the next point.

## Score bug
Decided
- One bar along the bottom, colorful, using both teams' colors. Names only, no logos or initials. Each team has a full and a short name.
- Before each match every team gets a primary and a secondary color from a fixed palette, to match jerseys. Everything else is derived from those.
- Swap left and right at setup or between sets, never on a camera switch.
- Shows the match length from setup, "Best of 3", between the set number and the points target. A single-set match leaves it out.
- Shows the points target, "First to 25", changing to "Win by 2" from 24–24.
- "Set point" and "Match point" tags are color coded and pulse only briefly.

## Graphics
Decided
- One team can be emphasized. Its own successes (ace, kill, block) get a nearly full-screen graphic. The other team's errors never do.
- Banners are color coded and do not name the team. An error shows above the team that made it, a success above the team that scored. For a custom reason the operator picks the team, or the big graphic when the emphasized team scored.
- Set and match wins get a graphic, big for the emphasized team, automatically on the winning point.
- Full-screen style is chosen per team: generic stripes, or a team design. The built-in design is a generic volleyball. Others are uploaded on the setup page and stay available for later matches.

## Before, between and after
Decided
- Panels over the live camera, not full screen. The phone offers them, nothing appears by itself, and the next point takes them down. The score bug hides while one is up.
- Before the match: both teams, a line set on the setup page, and a countdown to an optional start time.
- During warmups the score bug stays off. The phone picks what viewers see: the pregame panel, a strip with names and countdown, a clean picture, or the score bug. The first point brings the bug up.
- Between sets: every finished set's score, sets won, the next set and a countdown.
- After the match: the winner, every set's score and a closing line, set on the setup page. It stays until hidden or a new match starts.

Default
- The countdown is 3 minutes from confirming the set. 0 turns it off.

## Timeouts
Decided
- Every timeout shows a bar with a countdown, 1 minute by default and adjustable. The phone can clear it.
- When the emphasized team's opponent calls one, the phone offers a big timeout graphic, by choice each time. Never call it "forced" on screen.
- The team that called it keeps its normal timeout bar. Above it a large "Timeout" pulses in the emphasized team's colors and artwork, on 17 even quarter notes at 120 beats per minute, with no sound.
- Extra pulsing effects can be switched off one by one: edge glow, rings, stripes, score lighting up.

Default
- The bar also clears on the next point, or 3 seconds after 0:00.

## Controls
Decided
- The phone screen is an iPhone. A separate keypad does points, timeouts and cameras, and later replays. Cameras and replays need no on-screen buttons.

Default
- The keypad pairs to the phone and types ordinary keys, assigned on the setup page. Keys belong to a team, not a side.
- Tap a camera key for live. Later, hold it about 0.3 seconds for a replay.

## Replay (after version 1)
Decided
- The first replay press captures the 2 seconds before it on every camera, then plays the chosen camera at half speed.
- Presses for other cameras within about 10 seconds add their angle of the same moment, played back to back. The next press after that starts a new moment.
- Clip length, speed, window and per-camera offsets are set before the match and locked during it.

Default
- Afterwards the stream returns to the camera that was live. Choosing a live camera cancels the replay and its queue. A new moment replaces an older queue. Pressing the same camera twice plays it once. Gym sound and the score bug stay up.

## Still open
- Portrait or landscape on the phone. Both work now.
- Where the full name appears and where the short name.
- What viewers see during a replay: a tag, a wipe, or the camera name.
- Whether hold-to-replay is comfortable, or replays need their own keys.
- The match format played most, the Mac model and memory, the keypad and the travel router.
