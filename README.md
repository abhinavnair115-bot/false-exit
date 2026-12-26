# False Exit

A 7-level *Level Devil*–style troll precision platformer built with **HTML5 Canvas + Vite + Capacitor (Android)** — playable in the browser and automatically compiled into a downloadable **Android `.apk`** via GitHub Actions.

> **Design rule:** Every level teaches a rule, lets you feel smart, and then breaks it once. Respawns are instant and every trap is learnable.

## Download Android APK

1. Open the **Releases** tab on this repository (or the **Actions** tab → latest **Build Android APK** run → **Artifacts** → `false-exit-apk`).
2. Download `false-exit-debug.apk`.
3. On your Android device, open the file and allow installing unknown apps if prompted.

*(Every push to `main` automatically builds a fresh APK artifact via [`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml). Pushing a tag like `v1.0.0` attaches the APK directly to a GitHub Release.)*

## The 7 Levels

| # | Level | What lies to you |
|---|-------|------------------|
| 1 | **FIRST STEPS** | Fake gaps that stay safe until the **3rd time you trust them**, plus a **pit that slides under your jump** and only stops if you hesitate. |
| 2 | **TWO DOORS** | The **floor quietly scrolls backward only while you're in the air**. One spotless door is a trap; the **spike-covered door is real** (its spikes retract at the last second). |
| 3 | **UPSIDE DOWN** | **Gravity flips on your 2nd jump**, not your first. A harmless-looking **coin swaps Left & Right**. |
| 4 | **DON'T STOP** | **Standing still is deadly**. The **door runs away** — catch it only by **walking away from it**. |
| 5 | **FREEZE** | **Moving is deadly** (ride the ferry & obey the Watchful Eye). Reach the door and **it falls on you**. |
| 6 | **META** | That **lone spike that sat motionless for 5 straight levels finally moves**. The **Pause button drops to crush you** (and becomes a stepping stone). **Echo spikes copy your jumps with a 1-second delay**. |
| 7 | **LEVEL 7** | The **`LEVEL 7` text in the corner becomes a bridge platform you need**. Reaching the door pops a fake **`LEVEL COMPLETE` banner whose letters drop as hazards** before unlocking the real exit. |

## Controls

- **Desktop:** `A`/`D` or `←`/`→` to move · `W`/`↑`/`Space` to jump · `R` to retry · `P`/`Esc` to pause
- **Android / Touch:** On-screen thumb buttons (landscape locked & immersive fullscreen)

## Run & Build Locally

```bash
# Install dependencies
npm install

# Run in browser
npm run dev

# Build web bundle & sync Android project
npm run cap:sync

# Build Android debug APK locally (requires Java 21 + Android SDK)
npm run apk:debug
```

## Tech Stack

- **Game Engine:** Vanilla JS + HTML5 Canvas 2D (60fps fixed-timestep capped physics, coyote time, jump buffering, squash-and-stretch, procedural particle FX)
- **Audio:** Procedural Web Audio API synthesizer (zero external audio files)
- **Bundler:** Vite 6
- **Android Packaging:** Capacitor 7 (`com.falseexit.game`, landscape immersive fullscreen, API 23–35)
- **CI/CD:** GitHub Actions (`ubuntu-latest`, Java 21, Android SDK, automatic APK artifact + Release publishing)
