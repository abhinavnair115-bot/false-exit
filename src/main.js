import './styles.css';
import { SoundEngine } from './audio.js';
import { FalseExitGame } from './game.js';
import { GameRenderer } from './renderer.js';
import { LEVEL_DEFS, WORLD_W, WORLD_H } from './levels.js';

const sound = new SoundEngine();
const canvas = document.getElementById('game-canvas');
const renderer = new GameRenderer(canvas);

// DOM Overlays & Controls
const titleOverlay = document.getElementById('title-overlay');
const levelsOverlay = document.getElementById('levels-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const fakeEndOverlay = document.getElementById('fake-end-overlay');
const fakeEndDeaths = document.getElementById('fake-end-deaths');
const victoryOverlay = document.getElementById('victory-overlay');
const hudUtility = document.getElementById('hud-utility');
const touchControls = document.getElementById('touch-controls');

const btnPlay = document.getElementById('btn-play');
const btnLevels = document.getElementById('btn-levels');
const btnLevelsClose = document.getElementById('btn-levels-close');
const btnResume = document.getElementById('btn-resume');
const btnRestart = document.getElementById('btn-restart');
const btnPauseLevels = document.getElementById('btn-pause-levels');
const btnMute = document.getElementById('btn-mute');
const btnPlayAgain = document.getElementById('btn-play-again');
const btnVictoryLevels = document.getElementById('btn-victory-levels');

const btnHudRestart = document.getElementById('btn-hud-restart');
const btnHudSound = document.getElementById('btn-hud-sound');
const btnHudPause = document.getElementById('btn-hud-pause');

const levelGrid = document.getElementById('level-grid');
const levelsGemBadge = document.getElementById('levels-gem-badge');
const pauseLevelLabel = document.getElementById('pause-level-label');
const statDeaths = document.getElementById('stat-deaths');
const statTime = document.getElementById('stat-time');
const statGems = document.getElementById('stat-gems');
const statLevels = document.getElementById('stat-levels');
const perLevelStats = document.getElementById('per-level-stats');

const touchLeft = document.getElementById('touch-btn-left');
const touchRight = document.getElementById('touch-btn-right');
const touchJump = document.getElementById('touch-btn-jump');
const arrowLeft = document.getElementById('touch-arrow-left');
const arrowRight = document.getElementById('touch-arrow-right');

let showLevelSelect = false;

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function renderLevelGrid(ui) {
  levelGrid.innerHTML = '';
  levelsGemBadge.textContent = `♦ ${ui.gemsFound.length} / 6`;

  LEVEL_DEFS.forEach((def, idx) => {
    // Hidden Bonus Level 16 ("THE SNAP") stays hidden until Level 15 is beaten!
    if (def.secret && !ui.level16Unlocked) {
      return;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      'level-tile' +
      (ui.cleared[idx] ? ' cleared' : '') +
      (def.secret ? ' secret-tile' : '');
    const deaths = ui.levelDeaths[idx] || 0;
    const hasGem = def.hiddenGem ? ui.gemsFound.includes(def.hiddenGem.id) : false;
    btn.innerHTML = `
      <span class="level-tile-num">${def.secret ? 'BONUS' : `LVL ${def.id}`}${hasGem ? ' ♦' : ''}</span>
      <span class="level-tile-name">${def.name}</span>
      <span class="level-tile-deaths">${ui.cleared[idx] ? '✓ cleared' : '•'} · ${deaths} ${deaths === 1 ? 'death' : 'deaths'}</span>
    `;
    btn.addEventListener('click', () => {
      sound.unlock();
      sound.click();
      showLevelSelect = false;
      game.startLevel(idx);
    });
    levelGrid.appendChild(btn);
  });
}

function syncUI(ui) {
  titleOverlay.classList.toggle('overlay-visible', ui.mode === 'title' && !showLevelSelect);
  levelsOverlay.classList.toggle('overlay-visible', showLevelSelect);
  pauseOverlay.classList.toggle('overlay-visible', ui.mode === 'paused' && !showLevelSelect);
  fakeEndOverlay.classList.toggle('overlay-visible', ui.mode === 'fake-end' && !showLevelSelect);
  victoryOverlay.classList.toggle('overlay-visible', ui.mode === 'victory' && !showLevelSelect);

  const inActivePlay = ui.mode === 'playing';
  hudUtility.classList.toggle('hidden', !inActivePlay);
  touchControls.classList.toggle('hidden', !inActivePlay);

  // On Level 6, the REAL pause button lives physically inside the canvas & can crush you!
  btnHudPause.classList.toggle('is-hidden-for-trap', ui.hasPauseTrap);

  pauseLevelLabel.textContent = `Level ${ui.levelDef.id} — ${ui.levelDef.name}`;
  fakeEndDeaths.textContent = `${ui.totalDeaths} ${ui.totalDeaths === 1 ? 'DEATH' : 'DEATHS'}`;
  btnMute.textContent = `SOUND: ${ui.muted ? 'OFF' : 'ON'}`;
  btnHudSound.innerHTML = ui.muted
    ? `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`
    : `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg>`;

  // Flip touch button arrows cheekily when coin/mirror swaps controls!
  touchLeft.classList.toggle('swapped', ui.controlsSwapped);
  touchRight.classList.toggle('swapped', ui.controlsSwapped);
  arrowLeft.textContent = ui.controlsSwapped ? '▶' : '◀';
  arrowRight.textContent = ui.controlsSwapped ? '◀' : '▶';

  if (showLevelSelect) {
    renderLevelGrid(ui);
  }

  if (ui.mode === 'victory') {
    statDeaths.textContent = String(ui.totalDeaths);
    statTime.textContent = formatTime(ui.runTime);
    statGems.textContent = `${ui.gemsFound.length} / 6`;
    const clearedCount = ui.cleared.filter(Boolean).length;
    statLevels.textContent = `${clearedCount} / ${LEVEL_DEFS.length}`;
    perLevelStats.innerHTML = LEVEL_DEFS.map(
      (def, idx) => `<span class="mini-stat">L${def.id}: ${ui.levelDeaths[idx]}</span>`
    ).join('');
  }
}

const game = new FalseExitGame(sound, {
  onStateChange: syncUI
});

// Wire Menu Buttons
btnPlay.addEventListener('click', () => {
  sound.unlock();
  sound.click();
  showLevelSelect = false;
  game.startNewGame();
});

btnLevels.addEventListener('click', () => {
  sound.unlock();
  sound.click();
  showLevelSelect = true;
  syncUI(game.getUIState());
});

btnLevelsClose.addEventListener('click', () => {
  sound.click();
  showLevelSelect = false;
  syncUI(game.getUIState());
});

btnResume.addEventListener('click', () => {
  sound.click();
  game.togglePause();
});

btnRestart.addEventListener('click', () => {
  sound.click();
  game.restartLevel();
});

btnPauseLevels.addEventListener('click', () => {
  sound.click();
  showLevelSelect = true;
  syncUI(game.getUIState());
});

btnMute.addEventListener('click', () => {
  sound.unlock();
  sound.toggleMute();
  syncUI(game.getUIState());
});

btnPlayAgain.addEventListener('click', () => {
  sound.unlock();
  sound.click();
  showLevelSelect = false;
  game.startNewGame();
});

btnVictoryLevels.addEventListener('click', () => {
  sound.click();
  showLevelSelect = true;
  syncUI(game.getUIState());
});

btnHudRestart.addEventListener('click', () => {
  sound.unlock();
  sound.click();
  game.restartLevel();
});

btnHudSound.addEventListener('click', () => {
  sound.unlock();
  sound.toggleMute();
  syncUI(game.getUIState());
});

btnHudPause.addEventListener('click', () => {
  sound.unlock();
  sound.click();
  game.togglePause();
});

// Click inside canvas (so Level 6's physical pause button actually works as a pause button!)
canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  const rect = canvas.getBoundingClientRect();
  const vx = ((e.clientX - rect.left) / rect.width) * WORLD_W;
  const vy = ((e.clientY - rect.top) / rect.height) * WORLD_H;
  if (game.handleCanvasPointer(vx, vy)) {
    sound.click();
  }
});

// Keyboard Controls
const keyMap = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump'
};

window.addEventListener('keydown', (e) => {
  sound.unlock();
  if (e.code in keyMap) {
    e.preventDefault();
    game.setInput(keyMap[e.code], true);
  } else if (e.code === 'KeyR' && game.mode === 'playing') {
    game.restartLevel();
  } else if ((e.code === 'KeyP' || e.code === 'Escape') && (game.mode === 'playing' || game.mode === 'paused')) {
    if (showLevelSelect) {
      showLevelSelect = false;
      syncUI(game.getUIState());
    } else {
      game.togglePause();
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code in keyMap) {
    game.setInput(keyMap[e.code], false);
  }
});

window.addEventListener('blur', () => {
  game.setInput('left', false);
  game.setInput('right', false);
  game.setInput('jump', false);
});

// Multi-touch safe pointer controls
function bindTouchButton(el, inputKey) {
  const activeIds = new Set();
  const update = () => {
    const active = activeIds.size > 0;
    el.classList.toggle('pressed', active);
    game.setInput(inputKey, active);
  };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.unlock();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    activeIds.add(e.pointerId);
    update();
  });
  const release = (e) => {
    activeIds.delete(e.pointerId);
    update();
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('lostpointercapture', release);
}

bindTouchButton(touchLeft, 'left');
bindTouchButton(touchRight, 'right');
bindTouchButton(touchJump, 'jump');

// Expose tiny debug hook for automated playtesting (no gameplay impact)
window.__falseExit = game;

// Crisp DPR sizing
function handleResize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = WORLD_W * dpr;
  canvas.height = WORLD_H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', handleResize);
handleResize();

// Initial UI sync & main loop
syncUI(game.getUIState());

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min((ts - lastTs) / 1000, 0.05);
  lastTs = ts;
  game.update(dt);
  renderer.draw(game);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
