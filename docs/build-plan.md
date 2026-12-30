# Build plan

Finish and check each step before starting the next.

## 1. Score bug on the real Mac
Built. Still to check with the owner's own gear:
- [ ] `npm start` runs on the Mac and OBS shows the overlay with a transparent background (README steps 1 to 6)
- [ ] The big graphics and the 17-beat timeout run smoothly in OBS at 60 fps
- [ ] The iPhone connects, and one-handed presses are comfortable
- [ ] Close and reopen the app mid-set: the score comes back

## 2. Camera switching
Built, and tested against OBS 30 on Linux with two empty scenes. Still to check:
- [ ] Each camera key switches the real scene, and the phone shows the right live camera
- [ ] Restart OBS: the app reconnects by itself

## 3. Keypad
- [ ] The keypad pairs to the iPhone and its keys work on the scoring page while it is open
- [ ] It still works after 10 idle minutes, and with the on-screen keyboard closed
- [ ] Practice match, recording only, before the first real stream

## 4. Replay test, before writing any replay code
Install the Replay Source plugin (https://obsproject.com/forum/resources/replay-source.686). Point two cameras at one running clock at 60 fps and see whether both angles freeze on the same moment.

Known facts:
- The plugin empties a camera's buffer when its replay loads, so load every camera on the first press.
- obs-websocket can trigger a named source's hotkey with `TriggerHotkeyByName` and `contextName`, and reports `MediaInputPlaybackEnded`.
- It holds raw video in memory. Estimate: 0.5 GB per 1080p60 camera for 2 seconds, and about double while a replay is loaded.
- 30 fps cameras look choppy at half speed.

If the angles do not line up, a custom OBS plugin is the fallback. Decide that with the owner.

## 5. Replay
Queue, 10-second window and replay graphic, per the spec. Camera keys then act on release: a short tap goes live, a hold replays. Measure the clip from the moment the key went down.

## Later ideas
- Save teams (names, colors, artwork) and pick them from a list
- More team artwork
- Start the app by double-clicking an icon instead of using Terminal
