import { CARS, STORAGE_KEY, UPGRADE_DEFS } from './constants.js';

const DEFAULT_SAVE = {
  cash: 600,
  ownedCars: ['apex_gt'],
  selectedCar: 'apex_gt',
  carPaints: {
    apex_gt: 'red',
    viper_rs: 'cobalt',
    titan_suv: 'graphite',
    monza_v10: 'amber',
    phantom_hyper: 'white'
  },
  upgrades: {
    apex_gt: { engine: 0, brakes: 0, nitro: 0 }
  },
  selectedMode: 'two_way',
  selectedEnv: 'sunset',
  cameraMode: 0,
  muted: false,
  bestScores: {
    one_way: 0,
    two_way: 0,
    time_attack: 0,
    free_ride: 0
  }
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      carPaints: { ...DEFAULT_SAVE.carPaints, ...(parsed.carPaints || {}) },
      upgrades: { ...DEFAULT_SAVE.upgrades, ...(parsed.upgrades || {}) },
      bestScores: { ...DEFAULT_SAVE.bestScores, ...(parsed.bestScores || {}) }
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // ignore quota errors
  }
}

export function getCarUpgrades(save, carId) {
  if (!save.upgrades[carId]) {
    save.upgrades[carId] = { engine: 0, brakes: 0, nitro: 0 };
  }
  return save.upgrades[carId];
}

export function getUpgradeCost(upgradeId, currentLevel) {
  const def = UPGRADE_DEFS.find((u) => u.id === upgradeId);
  if (!def || currentLevel >= def.maxLevel) return null;
  return def.baseCost + currentLevel * def.stepCost;
}

export function getEffectiveCarSpecs(carId, save) {
  const car = CARS.find((c) => c.id === carId) || CARS[0];
  const up = getCarUpgrades(save, car.id);
  return {
    ...car,
    topSpeed: car.topSpeed + up.engine * 11,
    accel: car.accel + up.engine * 0.08,
    braking: car.braking + up.brakes * 0.12,
    handling: car.handling + up.brakes * 0.06,
    nitroPower: car.nitroPower + up.nitro * 0.09,
    nitroRecharge: 1 + up.nitro * 0.18,
    stats: {
      speed: Math.min(100, car.stats.speed + up.engine * 5),
      handling: Math.min(100, car.stats.handling + up.brakes * 3),
      braking: Math.min(100, car.stats.braking + up.brakes * 5),
      nitro: Math.min(100, car.stats.nitro + up.nitro * 5)
    }
  };
}
