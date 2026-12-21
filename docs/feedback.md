# In-game feedback

Owner: "I need a simple system to give you feedback from within the game ... comment in game and send you both screenshot and comment directly", then "build the GitHub version with the share fallback". Build 1.2.6.113.

A report sent from the pause menu becomes a GitHub issue labelled `feedback`. It holds the comment, the screenshot, the context of the moment and the run's resume record, so the moment can be opened again exactly (`tools/feedback.mjs`). Only the owner sees the button: it shows on a device that holds the feedback key.

```
game (pause menu) ──POST /feedback──▶ Worker ──GitHub API──▶ issue + files on the `feedback` branch
                    (feedback key)           (GitHub token, a Worker secret)
```

## Setting it up (once)

1. **GitHub token.** On GitHub open **Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token**.
   - Repository access: **Only select repositories**, this one.
   - Permissions: **Contents: Read and write** and **Issues: Read and write**.
   - Copy the token once. Never paste it into a chat or a file in this repository.
2. **Worker secrets.** In Cloudflare open **Workers & Pages > feuervogel > Settings > Variables and Secrets** and add two of type **Secret**:
   - `GITHUB_TOKEN`: the token;
   - `FEEDBACK_KEY`: a key you choose, at least 12 characters, letters, digits and dashes.

   The deploy keeps them (secrets are never part of `wrangler.toml`). `FEEDBACK_REPO` and `FEEDBACK_BRANCH` may override the defaults (`mandelforce/feuervogel`, `feedback`).
3. **Deploy the Worker change** as usual (merge, then approve the deploy; `SETUP.md`).
4. **On each device you play on,** open the game once with `?fb=<your key>` at the end of the address, for example `https://mandelforce.github.io/feuervogel/?fb=...`. The key is kept on the device and taken out of the address bar. `?fb=off` forgets it.

Until steps 1 to 3 are done, Send says "Feedback is off on the server" and Share still works.

## Sending

Pause, then **Send feedback**:
- **The picture** is the paused frame without the pause dimming, at 3x (2x in the wide world). Tap it to mark a spot.
- **The kind** (Bug, Balance, Looks, Idea) is optional and becomes a second label.
- **The comment.** Ctrl+Enter sends; Escape goes back to the menu. Typing never reaches the game.
- **Send** posts it and shows the issue number.
  - Without a connection, or when the server fails, the report is kept on the device (the newest 3, `feuervogel-fbqueue`). It goes out at the next start or when the device is online again; the Worker never opens a second issue for a report it already has.
  - A wrong key or a server without the secrets says so and keeps nothing.
- **Share** hands the screenshot and the report (`<id>.png`, `<id>.json`, without the key) to the device's share sheet, for example into the Claude app. Where there is no share sheet both files are downloaded. It needs no server.

The game stays paused throughout. On the title screen, a report has no resume record.

## What a report holds

- **The issue:** the comment, the screenshot (with the mark), a table of the context, and links to the files.
- **The context:**
  - the build, the state and screen size, the device and the input;
  - in a run: the mode, the difficulty, the level and seed;
  - for a Daily Sortie: the date, kit, twist, flavour, light, sub and composer version;
  - the stretch under the screen's middle (`where`, with its chunk) and the encounter with its state;
  - a boss with its hit points, the frame and time, the score, lives, bombs, the weapon and the ship's position.
- **The files**, on the `feedback` branch under `<date>/<id>/`:
  - `shot.png`;
  - `report.json`: the id, time, kind, comment, context and the resume record (`resumeRecord()`, what `saveResume` keeps, with the snapshot taken as the game paused).

  The branch has no history of the game's own. It is made on first use with a README.

## Opening a report

```
node tools/feedback.mjs --list                  the open feedback issues
node tools/feedback.mjs 123 [--frames 300]      issue #123 (needs gh); or a report id (git only), or a .json from Share
node tools/feedback.mjs 123 --headed            a visible browser, the game running on from that moment
```

With the game served locally (`python3 -m http.server`; the tool needs the local test hook), the tool:
1. prints the comment and the context;
2. saves the screenshot that was sent;
3. opens a browser window whose playfield has the sender's height (a snapshot needs it within 24 px);
4. resumes the run from the record and saves what the game shows after the countdown (`resumed.png`). With `--frames N` it also saves the picture N frames later, with no input.

The output goes to `feedback-out/<id>/` (git-ignored). The snapshot needs the build that sent it: on another build the game restarts the stage instead, and the tool says it is not exact.

Working through reports: list them, open each, fix, and close the issue with the commit that fixes it.

## Found while building it, not changed

A resumed run shows a black screen through its whole three-second countdown. `resumeRun` starts a fade-in from black (`newGame`), but `update` returns during the countdown before the fade advances, so the picture only fades in once play has started again. The tool clears the fade before it draws.

`tests/resume-exact.mjs` (run by hand, not in CI) fails 6 of its cases, identically on main before this change: five differ by one to three decals right after the save (a decal not in the snapshot, or one too many), and `stage6-final` differs 180 frames after it. A report opened in a level that leaves decals may show a scorch mark or two fewer.

## Where it lives

- **Game** (`index.html`):
  - the `feedback` section after the pause menu's Freeze handler;
  - `resumeRecord()`, split out of `saveResume`;
  - `app.cleanShot` in `render` (the redraw without the dimming);
  - `KEY.fbKey`, `KEY.fbQueue`;
  - the panel `#fbPanel`.
- **Worker** (`worker.js`): `/feedback`, `handleFeedback`. `/feedback` answers any origin; the key is the gate.
- **Tests:**
  - `tests/worker.test.mjs`, the route against a fake GitHub: the key, the input checks, the commit, the issue, the branch on first use, a report sent twice, a branch that moved, a GitHub failure;
  - `tests/feedback.mjs`, the game against a fake address: the key, the panel, typing, the report, the server's answers, the queue, Share, the title screen, and an exact resume from the record. It runs in CI.
