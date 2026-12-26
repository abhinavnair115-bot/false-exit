# False Exit

A **15-level + secret bonus level** *Level Devil*–style troll precision platformer built with **HTML5 Canvas + Vite + Capacitor (Android)** — playable in the browser and automatically compiled into a downloadable **Android `.apk`** via GitHub Actions.

> **Design rule:** Every level teaches a rule, lets you feel smart, and then breaks it once. Respawns are instant and every trap is learnable.

## Download Android APK

1. Open the [**Releases**](https://github.com/abhinavnair115-bot/false-exit/releases) tab (latest: `v2.0.0`).
2. Download `false-exit-debug.apk`.
3. On your Android device, open the file and allow installing unknown apps if prompted.

*(Every push to `main` automatically builds a fresh APK artifact via [`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml). Pushing a tag like `v2.0.0` publishes the APK directly to GitHub Releases.)*

## All 16 Levels

| # | Level | What lies to you |
|---|-------|------------------|
| 1 | **FIRST STEPS** | Fake gaps safe twice, collapse on the 3rd trust · Sliding pit stops when you hesitate · Lone spike (`1/5`) |
| 2 | **TWO DOORS** | Floor scrolls backward *only* in midair · Real door is the spike-covered one (retracts last second) · Lone spike (`2/5`) |
| 3 | **UPSIDE DOWN** | Gravity flips on your **2nd jump** · Harmless coin swaps Left & Right · Lone spike (`3/5`) |
| 4 | **DON'T STOP** | Standing still is deadly · Door runs away until you walk away from it · Lone spike (`4/5`) |
| 5 | **FREEZE** | Moving is deadly (ferry + Watchful Eye) · Door falls on you · Lone spike (`5/5`) |
| 6 | **META** | Lone spike finally moves after 5 levels · Pause button drops to crush you & becomes a stepping stone · 1s echo spikes |
| 7 | **LEVEL 7** | Corner `LEVEL 7` badge becomes a bridge · Fake `LEVEL COMPLETE` banner drops letters as hazards |
| 8 | **TRUST ISSUES** | The fake gaps from earlier levels are now **REAL** pits |
| 9 | **COPYCAT** | Spikes repeat your moves **1.0 second** later across multi-tier jumps |
| 10 | **MIRROR** | Vertical mirror seam halfway across swaps Left and Right |
| 11 | **RUNAWAY DOOR** | Full arena showdown — door flees & vaults until you walk away from it |
| 12 | **UPSIDE DOWN** | Multi-pit ceiling/floor gravity flips (2nd jump flips!) |
| 13 | **DON'T STOP** | The floor itself **crumbles into dust** tile-by-tile if you stand still |
| 14 | **FAKE VICTORY** | Golden door triggers fake `LEVEL COMPLETE` banner whose letters rain down on you |
| 15 | **FINAL EXAM** | Short gauntlet mixing earlier traps + a new **Mimic Lunge Door** twist! Beating it triggers a fake **"THE END"** screen that snaps away after 3 seconds |
| 16 | **THE SNAP** *(Hidden Bonus)* | Stays hidden until Level 15 is beaten. Trigger The Snap to dust half the spikes and half the platforms — and hope your floor survives |

### "The Snap" Easter Egg
- **Trigger:** Find all **6 tiny hidden gems** tucked across Levels 1–6 — **OR** tap/click the **`LEVEL X`** badge in the top-left corner **6 times**.
- **Effect:** Finger-snap sound, white flash, and **half of the spikes and half of the platforms crumble into dust**.
- **Catch:** It's *Level Devil* — the floor you're standing on might be in the unlucky half!

## Controls

- **Desktop:** `A`/`D` or `←`/`→` to move · `W`/`↑`/`Space` to jump · `R` to retry · `P`/`Esc` to pause · Click `LEVEL X` badge 6× to Snap
- **Android / Touch:** On-screen thumb buttons (landscape locked & immersive fullscreen)

## Run & Build Locally

```bash
npm install
npm run dev        # Browser preview
npm run cap:sync   # Build web bundle & sync Android project
npm run apk:debug  # Compile debug APK locally (Java 21 + Android SDK)
```
