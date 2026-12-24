import './style.css';
import { CARS, ENVIRONMENTS, GAME_MODES, PAINT_COLORS, UPGRADE_DEFS } from './game/constants.js';
import {
  loadSave,
  persistSave,
  getCarUpgrades,
  getUpgradeCost,
  getEffectiveCarSpecs
} from './game/storage.js';
import { SoundEngine } from './game/audio.js';
import { GameEngine } from './game/engine.js';

const save = loadSave();
const sound = new SoundEngine(save.muted);

// DOM references
const canvas = document.getElementById('game-canvas');
const speedLinesCanvas = document.getElementById('speed-lines');
const speedCtx = speedLinesCanvas.getContext('2d');

const screenMenu = document.getElementById('screen-menu');
const screenGarage = document.getElementById('screen-garage');
const screenHud = document.getElementById('screen-hud');
const screenPause = document.getElementById('screen-pause');
const screenGameover = document.getElementById('screen-gameover');

const cashValue = document.getElementById('cash-value');
const btnMute = document.getElementById('btn-mute');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const btnCamera = document.getElementById('btn-camera');
const btnPause = document.getElementById('btn-pause');

const modeSelector = document.getElementById('mode-selector');
const envSelector = document.getElementById('env-selector');
const menuBestScore = document.getElementById('menu-best-score');

// HUD elements
const hudScore = document.getElementById('hud-score');
const hudDist = document.getElementById('hud-dist');
const hudCash = document.getElementById('hud-cash');
const hudTimerWrap = document.getElementById('hud-timer-wrap');
const hudTimer = document.getElementById('hud-timer');
const hudSpeed = document.getElementById('hud-speed');
const hudNitroFill = document.getElementById('hud-nitro-fill');
const hudCombo = document.getElementById('hud-combo');
const badgeWrongWay = document.getElementById('badge-wrong-way');
const popupStack = document.getElementById('popup-stack');

// Garage preview state
let garageCarId = save.selectedCar;

// Radial speed lines state
const speedLines = Array.from({ length: 34 }, () => ({
  angle: Math.random() * Math.PI * 2,
  dist: 0.28 + Math.random() * 0.48,
  len: 0.14 + Math.random() * 0.22,
  alpha: 0.15 + Math.random() * 0.35
}));

function resizeSpeedLines() {
  speedLinesCanvas.width = window.innerWidth;
  speedLinesCanvas.height = window.innerHeight;
}
resizeSpeedLines();
window.addEventListener('resize', resizeSpeedLines);

function drawSpeedLines(speedKmh, nitroActive) {
  const w = speedLinesCanvas.width;
  const h = speedLinesCanvas.height;
  speedCtx.clearRect(0, 0, w, h);

  const intensity = Math.max(0, Math.min(1, (speedKmh - 165) / 145)) + (nitroActive ? 0.42 : 0);
  if (intensity <= 0.02) return;

  const cx = w / 2;
  const cy = h / 2;
  const maxR = Math.hypot(cx, cy);

  speedCtx.save();
  speedCtx.strokeStyle = nitroActive ? 'rgba(56, 189, 248, 0.72)' : 'rgba(248, 250, 252, 0.55)';
  speedCtx.lineWidth = nitroActive ? 2.2 : 1.4;

  for (const line of speedLines) {
    line.dist += 0.025 + intensity * 0.04;
    if (line.dist > 1.05) {
      line.dist = 0.24 + Math.random() * 0.25;
      line.angle = Math.random() * Math.PI * 2;
    }
    const r1 = line.dist * maxR;
    const r2 = (line.dist + line.len * (0.65 + intensity * 0.7)) * maxR;
    speedCtx.globalAlpha = Math.min(0.65, line.alpha * intensity);
    speedCtx.beginPath();
    speedCtx.moveTo(cx + Math.cos(line.angle) * r1, cy + Math.sin(line.angle) * r1);
    speedCtx.lineTo(cx + Math.cos(line.angle) * r2, cy + Math.sin(line.angle) * r2);
    speedCtx.stroke();
  }
  speedCtx.restore();
}

const engine = new GameEngine(canvas, sound, {
  onTelemetry(data) {
    hudScore.textContent = data.score.toLocaleString();
    hudDist.textContent = `${data.distanceKm.toFixed(2)} km`;
    hudCash.textContent = `$${data.cash.toLocaleString()}`;
    hudSpeed.textContent = Math.round(data.speedKmh);
    hudNitroFill.style.width = `${Math.max(0, Math.min(100, data.nitro))}%`;

    if (data.mode === 'time_attack') {
      hudTimerWrap.hidden = false;
      hudTimer.textContent = data.timeLeft.toFixed(1);
      hudTimer.classList.toggle('low', data.timeLeft < 10);
    } else {
      hudTimerWrap.hidden = true;
    }

    if (data.combo >= 2) {
      hudCombo.classList.remove('hidden');
      hudCombo.textContent = `×${data.combo}`;
    } else {
      hudCombo.classList.add('hidden');
    }

    badgeWrongWay.classList.toggle('hidden', !data.isWrongWay);
    drawSpeedLines(data.speedKmh, data.nitroActive);
  },

  onPopup({ text, sub, kind }) {
    const el = document.createElement('div');
    el.className = `hud-popup ${kind || ''}`;
    el.innerHTML = `<div>${text}</div><div class="hud-popup-sub">${sub || ''}</div>`;
    popupStack.appendChild(el);
    while (popupStack.children.length > 3) {
      popupStack.removeChild(popupStack.firstChild);
    }
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 1200);
  },

  onGameOver(summary) {
    speedCtx.clearRect(0, 0, speedLinesCanvas.width, speedLinesCanvas.height);
    save.cash += summary.cashEarned;
    const prevBest = save.bestScores[summary.mode] || 0;
    const isNewBest = summary.score > prevBest;
    if (isNewBest) {
      save.bestScores[summary.mode] = summary.score;
    }
    persistSave(save);
    updateCashUI();

    const modeObj = GAME_MODES.find((m) => m.id === summary.mode);
    document.getElementById('go-mode-label').textContent = modeObj ? modeObj.label.toUpperCase() : summary.mode;
    document.getElementById('go-reason').textContent = summary.reason;
    document.getElementById('go-score').textContent = summary.score.toLocaleString();
    document.getElementById('go-dist').textContent = `${summary.distanceKm.toFixed(2)} km`;
    document.getElementById('go-max-speed').textContent = `${summary.maxSpeedKmh} km/h`;
    document.getElementById('go-nearmiss').textContent = summary.nearMissCount;
    document.getElementById('go-cash').textContent = `+$${summary.cashEarned.toLocaleString()}`;
    document.getElementById('go-new-best').classList.toggle('hidden', !isNewBest);

    showScreen('gameover');
  }
});

function updateCashUI() {
  cashValue.textContent = Math.floor(save.cash).toLocaleString();
}

function updateMuteUI() {
  iconSoundOn.hidden = save.muted;
  iconSoundOff.hidden = !save.muted;
}

function showScreen(name) {
  screenMenu.classList.toggle('hidden', name !== 'menu');
  screenGarage.classList.toggle('hidden', name !== 'garage');
  screenHud.classList.toggle('hidden', name !== 'hud' && name !== 'pause');
  screenPause.classList.toggle('hidden', name !== 'pause');
  screenGameover.classList.toggle('hidden', name !== 'gameover');

  const inRace = name === 'hud' || name === 'pause';
  btnCamera.classList.toggle('hidden', !inRace);
  btnPause.classList.toggle('hidden', !inRace);

  if (name === 'menu') {
    menuBestScore.textContent = (save.bestScores[save.selectedMode] || 0).toLocaleString();
  }
}

function renderMenuSelectors() {
  modeSelector.innerHTML = '';
  GAME_MODES.forEach((m) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pill-btn ${save.selectedMode === m.id ? 'active' : ''}`;
    btn.innerHTML = `<span>${m.label}</span><span class="pill-bonus">${m.bonus}</span>`;
    btn.title = m.short;
    btn.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      save.selectedMode = m.id;
      persistSave(save);
      engine.setMode(m.id);
      menuBestScore.textContent = (save.bestScores[m.id] || 0).toLocaleString();
      renderMenuSelectors();
    });
    modeSelector.appendChild(btn);
  });

  envSelector.innerHTML = '';
  ENVIRONMENTS.forEach((env) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pill-btn ${save.selectedEnv === env.id ? 'active' : ''}`;
    btn.textContent = env.label;
    btn.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      save.selectedEnv = env.id;
      persistSave(save);
      engine.setEnvironment(env.id);
      renderMenuSelectors();
    });
    envSelector.appendChild(btn);
  });

  menuBestScore.textContent = (save.bestScores[save.selectedMode] || 0).toLocaleString();
}

function renderGarage() {
  const car = getEffectiveCarSpecs(garageCarId, save);
  const owned = save.ownedCars.includes(garageCarId);
  const equipped = save.selectedCar === garageCarId;

  document.getElementById('garage-car-cat').textContent = car.category.toUpperCase();
  document.getElementById('garage-car-name').textContent = car.name;

  // Stats bars
  ['speed', 'handling', 'braking', 'nitro'].forEach((k) => {
    document.getElementById(`stat-${k}-val`).textContent = car.stats[k];
    document.getElementById(`stat-${k}-bar`).style.width = `${car.stats[k]}%`;
  });

  // Paint swatches
  const paintRow = document.getElementById('paint-selector');
  paintRow.innerHTML = '';
  const currentPaint = save.carPaints[garageCarId] || car.defaultPaint;
  PAINT_COLORS.forEach((p) => {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = `paint-swatch ${currentPaint === p.id ? 'active' : ''}`;
    sw.style.backgroundColor = p.hex;
    sw.title = p.name;
    sw.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      save.carPaints[garageCarId] = p.id;
      persistSave(save);
      engine.setPaint(p.id);
      renderGarage();
    });
    paintRow.appendChild(sw);
  });

  // Upgrades
  const upList = document.getElementById('upgrades-list');
  upList.innerHTML = '';
  const upState = getCarUpgrades(save, garageCarId);
  UPGRADE_DEFS.forEach((def) => {
    const lvl = upState[def.id] || 0;
    const cost = getUpgradeCost(def.id, lvl);
    const item = document.createElement('div');
    item.className = 'upgrade-item';

    const dots = Array.from({ length: def.maxLevel }, (_, i) =>
      `<span class="upgrade-dot ${i < lvl ? 'filled' : ''}"></span>`
    ).join('');

    item.innerHTML = `
      <div class="upgrade-head">
        <span class="upgrade-name">${def.name}</span>
        <span class="upgrade-lvl">LV ${lvl}/${def.maxLevel}</span>
      </div>
      <div class="upgrade-dots">${dots}</div>
    `;

    const buyBtn = document.createElement('button');
    buyBtn.type = 'button';
    buyBtn.className = 'upgrade-buy';
    if (!owned) {
      buyBtn.textContent = 'OWN CAR FIRST';
      buyBtn.disabled = true;
    } else if (cost === null) {
      buyBtn.textContent = 'MAXED';
      buyBtn.disabled = true;
    } else {
      buyBtn.textContent = `UPGRADE  $${cost}`;
      buyBtn.disabled = save.cash < cost;
      buyBtn.addEventListener('click', () => {
        if (save.cash < cost) return;
        sound.unlock();
        sound.playPurchase();
        save.cash -= cost;
        upState[def.id] = lvl + 1;
        persistSave(save);
        updateCashUI();
        engine.previewCar(garageCarId, save);
        renderGarage();
      });
    }
    item.appendChild(buyBtn);
    upList.appendChild(item);
  });

  // Car carousel
  const carousel = document.getElementById('car-carousel');
  carousel.innerHTML = '';
  CARS.forEach((c) => {
    const isOwned = save.ownedCars.includes(c.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `car-tab ${garageCarId === c.id ? 'active' : ''}`;
    btn.innerHTML = `
      <div class="car-tab-name">${c.name}</div>
      <div class="car-tab-price">${isOwned ? (save.selectedCar === c.id ? 'EQUIPPED' : 'OWNED') : `$${c.price.toLocaleString()}`}</div>
    `;
    btn.addEventListener('click', () => {
      sound.unlock();
      sound.playClick();
      garageCarId = c.id;
      engine.previewCar(garageCarId, save);
      renderGarage();
    });
    carousel.appendChild(btn);
  });

  // Primary garage action button
  const actionBtn = document.getElementById('btn-car-action');
  actionBtn.onclick = null;
  if (!owned) {
    actionBtn.textContent = `BUY  $${car.price.toLocaleString()}`;
    actionBtn.disabled = save.cash < car.price;
    actionBtn.onclick = () => {
      if (save.cash < car.price) return;
      sound.unlock();
      sound.playPurchase();
      save.cash -= car.price;
      save.ownedCars.push(car.id);
      save.selectedCar = car.id;
      persistSave(save);
      updateCashUI();
      renderGarage();
    };
  } else if (!equipped) {
    actionBtn.textContent = 'SELECT CAR';
    actionBtn.disabled = false;
    actionBtn.onclick = () => {
      sound.unlock();
      sound.playClick();
      save.selectedCar = car.id;
      persistSave(save);
      renderGarage();
    };
  } else {
    actionBtn.textContent = 'RACE NOW';
    actionBtn.disabled = false;
    actionBtn.onclick = () => startRace();
  }
}

function startRace() {
  sound.unlock();
  sound.playClick();
  popupStack.innerHTML = '';
  badgeWrongWay.classList.add('hidden');
  engine.startRace(save);
  showScreen('hud');
}

function togglePause() {
  if (engine.state === 'playing') {
    engine.setState('paused');
    showScreen('pause');
  } else if (engine.state === 'paused') {
    engine.setState('playing');
    showScreen('hud');
  }
}

// Wire UI buttons
btnMute.addEventListener('click', () => {
  sound.unlock();
  save.muted = !save.muted;
  sound.setMuted(save.muted);
  persistSave(save);
  updateMuteUI();
});

btnCamera.addEventListener('click', () => {
  sound.unlock();
  sound.playClick();
  save.cameraMode = engine.cycleCamera();
  persistSave(save);
});

btnPause.addEventListener('click', () => {
  sound.unlock();
  sound.playClick();
  togglePause();
});

document.getElementById('btn-play').addEventListener('click', startRace);
document.getElementById('btn-open-garage').addEventListener('click', () => {
  sound.unlock();
  sound.playClick();
  garageCarId = save.selectedCar;
  engine.setState('garage');
  engine.previewCar(garageCarId, save);
  renderGarage();
  showScreen('garage');
});

document.getElementById('btn-garage-back').addEventListener('click', () => {
  sound.unlock();
  sound.playClick();
  engine.previewCar(save.selectedCar, save);
  engine.setState('menu');
  renderMenuSelectors();
  showScreen('menu');
});

document.getElementById('btn-resume').addEventListener('click', () => {
  sound.playClick();
  togglePause();
});

document.getElementById('btn-restart-pause').addEventListener('click', startRace);

document.getElementById('btn-menu-pause').addEventListener('click', () => {
  sound.playClick();
  speedCtx.clearRect(0, 0, speedLinesCanvas.width, speedLinesCanvas.height);
  engine.setState('menu');
  renderMenuSelectors();
  showScreen('menu');
});

document.getElementById('btn-go-retry').addEventListener('click', startRace);
document.getElementById('btn-go-garage').addEventListener('click', () => {
  sound.playClick();
  garageCarId = save.selectedCar;
  engine.setState('garage');
  engine.previewCar(garageCarId, save);
  renderGarage();
  showScreen('garage');
});
document.getElementById('btn-go-menu').addEventListener('click', () => {
  sound.playClick();
  engine.setState('menu');
  renderMenuSelectors();
  showScreen('menu');
});

// Keyboard controls
window.addEventListener('keydown', (e) => {
  sound.unlock();
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
    e.preventDefault();
  }
  if (code === 'ArrowLeft' || code === 'KeyA') engine.input.left = true;
  if (code === 'ArrowRight' || code === 'KeyD') engine.input.right = true;
  if (code === 'ArrowUp' || code === 'KeyW') engine.input.gas = true;
  if (code === 'ArrowDown' || code === 'KeyS') engine.input.brake = true;
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') engine.input.nitro = true;

  if (code === 'KeyC' && !e.repeat && engine.state === 'playing') {
    save.cameraMode = engine.cycleCamera();
    persistSave(save);
  }
  if ((code === 'KeyH' || code === 'KeyF') && !e.repeat) {
    engine.triggerHorn();
  }
  if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
    if (engine.state === 'playing' || engine.state === 'paused') {
      togglePause();
    }
  }
  if (code === 'KeyM' && !e.repeat) {
    save.muted = !save.muted;
    sound.setMuted(save.muted);
    persistSave(save);
    updateMuteUI();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') engine.input.left = false;
  if (code === 'ArrowRight' || code === 'KeyD') engine.input.right = false;
  if (code === 'ArrowUp' || code === 'KeyW') engine.input.gas = false;
  if (code === 'ArrowDown' || code === 'KeyS') engine.input.brake = false;
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') engine.input.nitro = false;
});

// Touch button bindings
function bindTouchHold(id, prop) {
  const el = document.getElementById(id);
  if (!el) return;
  const down = (e) => {
    e.preventDefault();
    sound.unlock();
    engine.input[prop] = true;
    el.classList.add('pressed');
  };
  const up = (e) => {
    e.preventDefault();
    engine.input[prop] = false;
    el.classList.remove('pressed');
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
}

bindTouchHold('touch-left', 'left');
bindTouchHold('touch-right', 'right');
bindTouchHold('touch-gas', 'gas');
bindTouchHold('touch-brake', 'brake');
bindTouchHold('touch-nitro', 'nitro');

const touchHorn = document.getElementById('touch-horn');
if (touchHorn) {
  touchHorn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.unlock();
    engine.triggerHorn();
    touchHorn.classList.add('pressed');
  });
  touchHorn.addEventListener('pointerup', () => touchHorn.classList.remove('pressed'));
  touchHorn.addEventListener('pointercancel', () => touchHorn.classList.remove('pressed'));
}

// Clear stuck inputs on tab switch
window.addEventListener('blur', () => {
  Object.keys(engine.input).forEach((k) => { engine.input[k] = false; });
});

// Boot!
updateCashUI();
updateMuteUI();
renderMenuSelectors();
engine.init(save);
showScreen('menu');
