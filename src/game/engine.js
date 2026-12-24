import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  LANE_X,
  LANE_COUNT,
  ROAD_HALF_LIMIT,
  CARS,
  PAINT_COLORS,
  ENVIRONMENTS,
  TRAFFIC_TYPES,
  TRAFFIC_COLORS
} from './constants.js';
import { getEffectiveCarSpecs } from './storage.js';
import { buildPlayerCar, buildTrafficCar } from './cars.js';
import { HighwayEnvironment } from './environment.js';
import { ParticleSystem } from './particles.js';

export class GameEngine {
  constructor(canvas, sound, callbacks) {
    this.canvas = canvas;
    this.sound = sound;
    this.cb = callbacks || {};

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();

    // Generate crisp real-time environment reflections for clearcoat paint, chrome rims & glass
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.2, 680);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.environment = new HighwayEnvironment(this.scene, maxAniso);
    this.particles = new ParticleSystem(this.scene);

    // Dedicated studio lights active in the Garage showroom so night themes stay bright & crisp
    this.garageKeyLight = new THREE.PointLight(0xffffff, 0, 26, 1.2);
    this.garageKeyLight.position.set(4.5, 5.2, 5.2);
    this.garageRimLight = new THREE.PointLight(0xbae6fd, 0, 26, 1.2);
    this.garageRimLight.position.set(-5.0, 3.8, -5.0);
    this.scene.add(this.garageKeyLight, this.garageRimLight);

    // State
    this.state = 'menu'; // 'menu' | 'garage' | 'playing' | 'paused' | 'crashing' | 'gameover'
    this.mode = 'two_way';
    this.envSpec = ENVIRONMENTS[1];
    this.carSpec = CARS[0];
    this.paintSpec = PAINT_COLORS[0];
    this.cameraMode = 0;

    // Player physics
    this.player = null;
    this.playerX = LANE_X[2];
    this.playerVx = 0;
    this.speedKmh = 0;
    this.distanceM = 0;
    this.score = 0;
    this.runCash = 0;
    this.maxSpeedKmh = 0;
    this.nearMissCount = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.wrongWayTime = 0;
    this.isWrongWay = false;
    this.nitro = 100;
    this.nitroActive = false;
    this.highSpeedTime = 0;

    // Time attack
    this.timeLeft = 60;
    this.checkpointZ = -380;
    this.nextCheckpointDist = 900;

    // Input flags
    this.input = { left: false, right: false, gas: false, brake: false, nitro: false };
    this.hornCooldown = 0;
    this.highBeamTimer = 0;

    // Traffic pool
    this.traffic = [];
    this.spawnTimer = 0.6;
    this.totalTime = 0;
    this.crashTimer = 0;
    this.shakeAmount = 0;
    this.invulnTimer = 0;
    this.menuOrbitAngle = 0.52;
    this.policeFlashTime = 0;

    // Resize handling
    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    // Loop
    this._lastTs = 0;
    this._rafId = null;
    this._loop = (ts) => this.tick(ts);
  }

  init(save) {
    this.mode = save.selectedMode;
    this.envSpec = ENVIRONMENTS.find((e) => e.id === save.selectedEnv) || ENVIRONMENTS[1];
    this.cameraMode = save.cameraMode || 0;
    this.carSpec = getEffectiveCarSpecs(save.selectedCar, save);
    const paintId = save.carPaints[save.selectedCar] || this.carSpec.defaultPaint;
    this.paintSpec = PAINT_COLORS.find((p) => p.id === paintId) || PAINT_COLORS[0];

    this.environment.build(this.envSpec, this.mode === 'two_way');
    this.scene.environmentIntensity = this.envSpec.id === 'night' ? 0.45 : this.envSpec.id === 'sunset' ? 0.85 : 1.0;
    this.rebuildPlayer();
    this.playerX = LANE_X[2];
    this.player.root.position.set(this.playerX, 0, 0);
    this.speedKmh = 72; // gentle scenic cruise behind menu

    this._lastTs = performance.now();
    this._rafId = requestAnimationFrame(this._loop);
  }

  destroy() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    window.removeEventListener('resize', this._onResize);
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  rebuildPlayer() {
    if (this.player) {
      this.scene.remove(this.player.root);
    }
    this.player = buildPlayerCar(this.carSpec, this.paintSpec, this.envSpec.nightFactor);
    this.player.root.position.set(this.playerX, 0, 0);
    this.scene.add(this.player.root);
  }

  setEnvironment(envId) {
    const env = ENVIRONMENTS.find((e) => e.id === envId);
    if (!env) return;
    this.envSpec = env;
    this.environment.build(this.envSpec, this.mode === 'two_way');
    if (this.state !== 'garage') {
      this.scene.environmentIntensity = env.id === 'night' ? 0.45 : env.id === 'sunset' ? 0.85 : 1.0;
    }
    if (this.player) {
      this.player.setNightFactor(env.nightFactor);
    }
  }

  setMode(modeId) {
    this.mode = modeId;
    this.environment.build(this.envSpec, this.mode === 'two_way');
  }

  previewCar(carId, save) {
    this.carSpec = getEffectiveCarSpecs(carId, save);
    const paintId = save.carPaints[carId] || this.carSpec.defaultPaint;
    this.paintSpec = PAINT_COLORS.find((p) => p.id === paintId) || PAINT_COLORS[0];
    this.rebuildPlayer();
    this.player.root.position.set(this.state === 'garage' ? 0 : this.playerX, 0, 0);
  }

  setPaint(paintId) {
    const p = PAINT_COLORS.find((c) => c.id === paintId);
    if (!p) return;
    this.paintSpec = p;
    if (this.player) this.player.setPaint(p);
  }

  setState(newState) {
    this.state = newState;
    const isGarage = newState === 'garage';
    this.garageKeyLight.intensity = isGarage ? 42 : 0;
    this.garageRimLight.intensity = isGarage ? 28 : 0;
    this.scene.environmentIntensity = isGarage
      ? 1.15
      : (this.envSpec.id === 'night' ? 0.45 : this.envSpec.id === 'sunset' ? 0.85 : 1.0);
    if (isGarage) {
      this.clearTraffic();
      this.playerX = 0;
      this.player.root.position.set(0, 0, 0);
      this.player.bodyPivot.rotation.set(0, 0, 0);
      this.speedKmh = 0;
    } else if (newState === 'menu') {
      this.clearTraffic();
      this.playerX = LANE_X[2];
      this.player.root.position.set(this.playerX, 0, 0);
      this.speedKmh = 72;
    }
  }

  startRace(save) {
    this.mode = save.selectedMode;
    this.envSpec = ENVIRONMENTS.find((e) => e.id === save.selectedEnv) || ENVIRONMENTS[1];
    this.carSpec = getEffectiveCarSpecs(save.selectedCar, save);
    const paintId = save.carPaints[save.selectedCar] || this.carSpec.defaultPaint;
    this.paintSpec = PAINT_COLORS.find((p) => p.id === paintId) || PAINT_COLORS[0];

    this.environment.build(this.envSpec, this.mode === 'two_way');
    this.rebuildPlayer();
    this.clearTraffic();
    this.particles.clear();

    this.playerX = LANE_X[2];
    this.playerVx = 0;
    this.player.root.position.set(this.playerX, 0, 0);
    this.player.bodyPivot.rotation.set(0, 0, 0);

    this.speedKmh = 88;
    this.distanceM = 0;
    this.score = 0;
    this.runCash = 0;
    this.maxSpeedKmh = 88;
    this.nearMissCount = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.wrongWayTime = 0;
    this.isWrongWay = false;
    this.nitro = 100;
    this.nitroActive = false;
    this.highSpeedTime = 0;
    this.timeLeft = 65;
    this.nextCheckpointDist = 850;
    this.checkpointZ = -420;
    this.spawnTimer = 0.25;
    this.crashTimer = 0;
    this.shakeAmount = 0;
    this.invulnTimer = 1.0;

    // Seed initial traffic further ahead so the highway immediately feels alive
    this.spawnTrafficWave(-95);
    this.spawnTrafficWave(-155);
    this.spawnTrafficWave(-220);

    this.state = 'playing';
  }

  cycleCamera() {
    this.cameraMode = (this.cameraMode + 1) % 3;
    return this.cameraMode;
  }

  triggerHorn() {
    if (this.state !== 'playing' || this.hornCooldown > 0) return;
    this.hornCooldown = 0.55;
    this.highBeamTimer = 0.45;
    this.sound.playHorn();

    // Forward cars directly ahead politely nudge out of the lane if possible!
    for (const car of this.traffic) {
      if (car.oncoming) continue;
      if (car.z < -4 && car.z > -62 && Math.abs(car.x - this.playerX) < 2.2) {
        if (!car.changingLane) {
          const candidates = [];
          if (car.laneIndex > 0) candidates.push(car.laneIndex - 1);
          if (car.laneIndex < LANE_COUNT - 1) candidates.push(car.laneIndex + 1);
          const safe = candidates.filter((li) => this.isLaneClearForShift(li, car.z, car));
          if (safe.length > 0) {
            // Prefer moving away from center/player
            car.targetLane = safe[0];
            car.changingLane = true;
            car.blinkDir = car.targetLane < car.laneIndex ? -1 : 1;
            car.blinkTimer = 0.2;
          }
        }
      }
    }
  }

  clearTraffic() {
    for (const t of this.traffic) {
      this.scene.remove(t.mesh.root);
    }
    this.traffic = [];
    this.environment.setCheckpointPosition(-500, false);
  }

  pickTrafficType() {
    const totalW = TRAFFIC_TYPES.reduce((s, t) => s + t.weight, 0);
    let r = Math.random() * totalW;
    for (const t of TRAFFIC_TYPES) {
      r -= t.weight;
      if (r <= 0) return t;
    }
    return TRAFFIC_TYPES[0];
  }

  isLaneClearForShift(laneIndex, z, ignoreCar) {
    const tx = LANE_X[laneIndex];
    for (const other of this.traffic) {
      if (other === ignoreCar) continue;
      if (Math.abs(other.x - tx) < 2.2 && Math.abs(other.z - z) < 18) {
        return false;
      }
    }
    return true;
  }

  spawnTrafficWave(forcedZ = -285) {
    // Guarantee fairness: never block all 4 lanes within 38m window
    const occupied = new Set();
    for (const c of this.traffic) {
      if (Math.abs(c.z - forcedZ) < 42) {
        occupied.add(c.laneIndex);
      }
    }
    if (occupied.size >= LANE_COUNT - 1) return;

    const freeLanes = [];
    for (let i = 0; i < LANE_COUNT; i++) {
      if (!occupied.has(i)) freeLanes.push(i);
    }
    if (freeLanes.length === 0) return;

    const laneIndex = freeLanes[Math.floor(Math.random() * freeLanes.length)];
    const oncoming = this.mode === 'two_way' && laneIndex <= 1;
    const typeSpec = this.pickTrafficType();

    // Prevent giant buses/trucks from spawning back-to-back in same lane
    for (const other of this.traffic) {
      if (other.laneIndex === laneIndex && Math.abs(other.z - forcedZ) < 34) {
        return;
      }
    }

    const colorHex = TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];
    const mesh = buildTrafficCar(typeSpec, colorHex, this.envSpec.nightFactor, oncoming);
    const speedKmh = typeSpec.minSpeed + Math.random() * (typeSpec.maxSpeed - typeSpec.minSpeed);

    const x = LANE_X[laneIndex];
    mesh.root.position.set(x, 0, forcedZ);
    this.scene.add(mesh.root);

    this.traffic.push({
      mesh,
      typeSpec,
      laneIndex,
      targetLane: laneIndex,
      changingLane: false,
      blinkDir: 0,
      blinkTimer: 0,
      x,
      z: forcedZ,
      speedKmh,
      baseSpeedKmh: speedKmh,
      oncoming,
      nearMissed: false,
      laneChangeCooldown: 4 + Math.random() * 6
    });
  }

  tick(ts) {
    this._rafId = requestAnimationFrame(this._loop);
    const rawDt = Math.min(0.05, Math.max(0.001, (ts - this._lastTs) / 1000));
    this._lastTs = ts;
    this.totalTime += rawDt;
    this.policeFlashTime += rawDt;

    if (this.state === 'menu') {
      this.updateMenuCruise(rawDt);
    } else if (this.state === 'garage') {
      this.updateGarageShowroom(rawDt);
    } else if (this.state === 'playing') {
      this.updatePlaying(rawDt);
    } else if (this.state === 'crashing') {
      this.updateCrashing(rawDt);
    } else if (this.state === 'paused' || this.state === 'gameover') {
      this.particles.update(rawDt * 0.4);
      this.sound.updateContinuous({ active: false });
    }

    this.renderer.render(this.scene, this.camera);
  }

  updateMenuCruise(dt) {
    const scrollMs = 72 / 3.6;
    this.environment.update(scrollMs * dt);
    this.player.wheels.forEach((w) => { w.rotation.x -= (scrollMs * dt) / this.player.wheelR; });

    // Subtle scenic cruising weave
    const sway = Math.sin(this.totalTime * 0.55) * 1.4;
    this.player.root.position.set(LANE_X[2] + sway, 0, 0);
    this.player.bodyPivot.rotation.z = -Math.cos(this.totalTime * 0.55) * 0.025;

    // Cinematic front-rear hero orbit
    const angle = Math.sin(this.totalTime * 0.28) * 0.48 + 0.25;
    const dist = 7.4;
    this.camera.position.set(
      this.player.root.position.x + Math.sin(angle) * dist,
      2.6 + Math.sin(this.totalTime * 0.4) * 0.2,
      Math.cos(angle) * dist
    );
    this.camera.lookAt(this.player.root.position.x, 1.0, -3.5);
    this.camera.fov = 58;
    this.camera.updateProjectionMatrix();
    this.sound.updateContinuous({ active: false });
  }

  updateGarageShowroom(dt) {
    // Slowly rotate hero car on the highway showroom spotlight
    this.menuOrbitAngle += dt * 0.48;
    const dist = 6.9;
    this.player.root.position.set(0, 0, 0);
    this.player.bodyPivot.rotation.set(0, 0, 0);
    this.player.nitroFlames.forEach((f) => { f.visible = false; });

    this.camera.position.set(
      Math.sin(this.menuOrbitAngle) * dist,
      2.15,
      Math.cos(this.menuOrbitAngle) * dist
    );
    this.camera.lookAt(0, 0.85, 0);
    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();
    this.sound.updateContinuous({ active: false });
  }

  updatePlaying(dt) {
    const car = this.carSpec;
    if (this.hornCooldown > 0) this.hornCooldown -= dt;
    if (this.highBeamTimer > 0) this.highBeamTimer -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;

    // Nitro logic
    const wantsNitro = this.input.nitro && this.nitro > 4;
    this.nitroActive = wantsNitro && (this.speedKmh > 60 || this.input.gas);
    if (this.nitroActive) {
      this.nitro = Math.max(0, this.nitro - dt * 24);
    } else {
      this.nitro = Math.min(100, this.nitro + dt * 5.2 * (car.nitroRecharge || 1));
    }

    // Acceleration & braking
    const topBase = car.topSpeed;
    const topEffective = this.nitroActive ? topBase * (1.28 + (car.nitroPower - 1) * 0.25) : topBase;
    const accelRate = 48 * car.accel * (this.nitroActive ? 1.85 : 1.0);
    const brakeRate = 108 * car.braking;

    if (this.input.brake) {
      this.speedKmh = Math.max(26, this.speedKmh - brakeRate * dt);
      if (this.speedKmh > 75 && Math.random() < 0.35) {
        this.particles.spawnTireSmoke(this.player.root.position);
      }
    } else if (this.input.gas || this.nitroActive) {
      const curve = Math.max(0.28, 1 - (this.speedKmh / (topEffective + 35)) * 0.72);
      this.speedKmh = Math.min(topEffective, this.speedKmh + accelRate * curve * dt);
    } else {
      // Auto gentle cruise floor (just like Highway Racer Pro feel — coasting slows gently)
      const cruiseTarget = 95;
      if (this.speedKmh > cruiseTarget) {
        this.speedKmh = Math.max(cruiseTarget, this.speedKmh - 26 * dt);
      } else {
        this.speedKmh = Math.min(cruiseTarget, this.speedKmh + 22 * dt);
      }
    }

    // Smooth steering with velocity damping
    const steerDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const steerResponsiveness = 11.5 * car.handling * (0.78 + Math.min(0.45, this.speedKmh / 360));
    const targetVx = steerDir * steerResponsiveness;
    this.playerVx += (targetVx - this.playerVx) * Math.min(1, dt * 11);
    this.playerX += this.playerVx * dt;

    // Outer guard rail soft clamp with spark scrape
    if (this.playerX < -ROAD_HALF_LIMIT) {
      this.playerX = -ROAD_HALF_LIMIT;
      if (this.playerVx < -3) this.shakeAmount = Math.max(this.shakeAmount, 0.2);
      this.playerVx = 0;
    } else if (this.playerX > ROAD_HALF_LIMIT) {
      this.playerX = ROAD_HALF_LIMIT;
      if (this.playerVx > 3) this.shakeAmount = Math.max(this.shakeAmount, 0.2);
      this.playerVx = 0;
    }

    // Update player transform & body roll/pitch
    const speedMs = this.speedKmh / 3.6;
    this.player.root.position.set(this.playerX, 0, 0);
    const targetRoll = -this.playerVx * 0.011;
    const targetPitch = this.input.brake ? 0.032 : (this.nitroActive ? -0.028 : (this.input.gas ? -0.012 : 0));
    this.player.bodyPivot.rotation.z += (targetRoll - this.player.bodyPivot.rotation.z) * Math.min(1, dt * 10);
    this.player.bodyPivot.rotation.x += (targetPitch - this.player.bodyPivot.rotation.x) * Math.min(1, dt * 9);
    this.player.bodyPivot.rotation.y = -this.playerVx * 0.008;

    // Wheel spin & front steer angle
    const spin = (speedMs * dt) / this.player.wheelR;
    this.player.wheels.forEach((w) => { w.rotation.x -= spin; });
    this.player.frontWheelPivots.forEach((p) => { p.rotation.y = -this.playerVx * 0.022; });

    // Brake light flare & high-beam flash
    this.player.taillightMat.emissiveIntensity = this.input.brake ? 4.2 : (0.9 + this.envSpec.nightFactor * 0.9);
    this.player.tailPoolMat.opacity = this.input.brake ? 0.52 : (0.08 + this.envSpec.nightFactor * 0.18);
    if (this.highBeamTimer > 0) {
      this.player.headlightMat.emissiveIntensity = 5.5;
      this.player.headlightPool.material.opacity = 0.9;
      this.player.headlightBeam.intensity = 68;
    } else {
      this.player.setNightFactor(this.envSpec.nightFactor);
    }

    // Nitro flames flicker
    this.player.nitroFlames.forEach((f, idx) => {
      f.visible = this.nitroActive;
      if (this.nitroActive) {
        const flicker = 0.85 + Math.sin(this.totalTime * 65 + idx * 2) * 0.25;
        f.scale.set(0.95, flicker * 1.15, 0.95);
      }
    });

    // Scroll world
    this.environment.update(speedMs * dt);

    // Distance, score & speed bonuses
    const distStep = speedMs * dt;
    this.distanceM += distStep;
    this.maxSpeedKmh = Math.max(this.maxSpeedKmh, this.speedKmh);

    const modeMult = this.mode === 'two_way' ? 1.6 : this.mode === 'time_attack' ? 1.4 : this.mode === 'free_ride' ? 0.6 : 1.0;
    this.score += distStep * (0.8 + this.speedKmh / 150) * modeMult;

    if (this.speedKmh >= 130) {
      this.highSpeedTime += dt;
      this.runCash += dt * 3.5 * modeMult;
    }

    // Wrong way detection (Two-Way left lanes)
    this.isWrongWay = this.mode === 'two_way' && this.playerX < -0.25 && this.speedKmh >= 95;
    if (this.isWrongWay) {
      this.wrongWayTime += dt;
      this.score += dt * 140;
      this.runCash += dt * 12;
      this.nitro = Math.min(100, this.nitro + dt * 6);
    }

    // Combo timer decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    // Time Attack checkpoints
    if (this.mode === 'time_attack') {
      this.timeLeft -= dt;
      this.checkpointZ = -(this.nextCheckpointDist - this.distanceM);
      this.environment.setCheckpointPosition(this.checkpointZ, this.checkpointZ > -420 && this.checkpointZ < 30);

      if (this.distanceM >= this.nextCheckpointDist) {
        this.nextCheckpointDist += 950;
        this.timeLeft += 18;
        this.runCash += 120;
        this.score += 650;
        this.sound.playCheckpoint();
        this.cb.onPopup?.({ text: 'CHECKPOINT +18s', sub: '+$120', kind: 'checkpoint' });
      }
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.finishRun('TIME UP');
        return;
      }
    } else {
      this.environment.setCheckpointPosition(-500, false);
    }

    // Spawn traffic dynamically scaled by distance/difficulty
    this.spawnTimer -= dt;
    const difficulty = Math.min(1, this.distanceM / 6000);
    const minInterval = this.mode === 'two_way' ? 0.56 - difficulty * 0.2 : 0.68 - difficulty * 0.24;
    if (this.spawnTimer <= 0) {
      this.spawnTrafficWave(-270 - Math.random() * 60);
      this.spawnTimer = minInterval + Math.random() * 0.36;
    }

    // Update traffic cars
    this.updateTraffic(dt, speedMs);

    // Update particles & camera
    this.particles.update(dt);
    this.updateRaceCamera(dt);

    // Update continuous engine/wind/nitro audio
    this.sound.updateContinuous({
      active: true,
      speedKmh: this.speedKmh,
      topSpeedKmh: car.topSpeed,
      braking: this.input.brake,
      nitroActive: this.nitroActive,
      crashed: false
    });

    // Push HUD telemetry
    this.cb.onTelemetry?.({
      speedKmh: this.speedKmh,
      distanceKm: this.distanceM / 1000,
      score: Math.floor(this.score),
      cash: Math.floor(this.runCash),
      nitro: this.nitro,
      nitroActive: this.nitroActive,
      combo: this.combo,
      isWrongWay: this.isWrongWay,
      timeLeft: this.timeLeft,
      mode: this.mode,
      nearMissCount: this.nearMissCount
    });
  }

  updateTraffic(dt, playerSpeedMs) {
    const pW = this.carSpec.width * 0.78;
    const pL = this.carSpec.length * 0.80;
    const flashOn = Math.floor(this.policeFlashTime * 9) % 2 === 0;

    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const c = this.traffic[i];
      const carMs = c.speedKmh / 3.6;

      // Police roof flasher
      if (c.mesh.policeRed && c.mesh.policeBlue) {
        c.mesh.policeRed.emissiveIntensity = flashOn ? 4.5 : 0.3;
        c.mesh.policeBlue.emissiveIntensity = flashOn ? 0.3 : 4.5;
      }

      // Simple safe following distance for forward cars
      if (!c.oncoming) {
        let targetSpeed = c.baseSpeedKmh;
        let blocked = false;
        for (const other of this.traffic) {
          if (other === c || other.oncoming) continue;
          if (Math.abs(other.x - c.x) < 1.9 && other.z < c.z && (c.z - other.z) < 20) {
            targetSpeed = Math.min(targetSpeed, other.speedKmh - 2);
            blocked = true;
          }
        }
        c.speedKmh += (targetSpeed - c.speedKmh) * Math.min(1, dt * 3.2);
        c.mesh.tlMat.emissiveIntensity = blocked ? 3.2 : (0.75 + this.envSpec.nightFactor * 1.4);

        // Occasional lane change with blinking turn signals
        if (!c.changingLane && c.z < -45 && c.z > -190) {
          c.laneChangeCooldown -= dt;
          if (c.laneChangeCooldown <= 0 && Math.random() < 0.08) {
            const minLane = this.mode === 'two_way' ? 2 : 0;
            const cands = [];
            if (c.laneIndex > minLane) cands.push(c.laneIndex - 1);
            if (c.laneIndex < LANE_COUNT - 1) cands.push(c.laneIndex + 1);
            const valid = cands.filter((li) => this.isLaneClearForShift(li, c.z, c));
            if (valid.length > 0) {
              c.targetLane = valid[Math.floor(Math.random() * valid.length)];
              c.changingLane = true;
              c.blinkDir = c.targetLane < c.laneIndex ? -1 : 1;
              c.blinkTimer = 0.85; // telegraph before moving
            }
            c.laneChangeCooldown = 5 + Math.random() * 6;
          }
        }
      }

      if (c.changingLane) {
        const blinkVis = Math.floor(this.totalTime * 10) % 2 === 0 ? 1 : 0;
        c.mesh.blinkerMatL.opacity = c.blinkDir < 0 ? blinkVis : 0;
        c.mesh.blinkerMatR.opacity = c.blinkDir > 0 ? blinkVis : 0;
        if (c.blinkTimer > 0) {
          c.blinkTimer -= dt;
        } else {
          const targetX = LANE_X[c.targetLane];
          const dx = targetX - c.x;
          const step = Math.sign(dx) * Math.min(Math.abs(dx), dt * 3.4);
          c.x += step;
          if (Math.abs(targetX - c.x) < 0.08) {
            c.x = targetX;
            c.laneIndex = c.targetLane;
            c.changingLane = false;
            c.mesh.blinkerMatL.opacity = 0;
            c.mesh.blinkerMatR.opacity = 0;
          }
        }
      }

      // Advance relative to player
      const relMs = c.oncoming ? (playerSpeedMs + carMs) : (playerSpeedMs - carMs);
      c.z += relMs * dt;
      c.mesh.root.position.set(c.x, 0, c.z);

      const spin = (carMs * dt) / c.mesh.wheelR;
      c.mesh.wheels.forEach((w) => { w.rotation.x -= spin; });

      // Remove passed cars
      if (c.z > 28 || c.z < -390) {
        this.scene.remove(c.mesh.root);
        this.traffic.splice(i, 1);
        continue;
      }

      // Collision & Near-Miss detection
      const cW = c.typeSpec.width * 0.78;
      const cL = c.typeSpec.length * 0.80;
      const dxAbs = Math.abs(this.playerX - c.x);
      const dzAbs = Math.abs(c.z);
      const hitX = (pW + cW) / 2;
      const hitZ = (pL + cL) / 2;

      if (dxAbs < hitX && dzAbs < hitZ && this.invulnTimer <= 0) {
        // Collision!
        if (this.mode === 'free_ride') {
          this.handleFreeRideBounce(c);
        } else {
          this.triggerCrash(c);
          return;
        }
      } else if (!c.nearMissed && this.speedKmh >= 98 && dzAbs < hitZ + 2.4 && dxAbs < hitX + 1.55) {
        // Exciting close overtake / Near Miss!
        c.nearMissed = true;
        this.nearMissCount++;
        this.combo = Math.min(12, this.combo + 1);
        this.comboTimer = 3.2;

        const baseReward = c.oncoming ? 85 : 50;
        const cashBonus = Math.round(baseReward * (1 + (this.combo - 1) * 0.35));
        const scoreBonus = Math.round(cashBonus * 4);
        this.runCash += cashBonus;
        this.score += scoreBonus;
        this.nitro = Math.min(100, this.nitro + (c.oncoming ? 18 : 11));
        this.shakeAmount = Math.max(this.shakeAmount, 0.14);

        const pan = Math.max(-0.9, Math.min(0.9, (c.x - this.playerX) * 0.35));
        this.sound.playNearMiss(this.combo, pan);
        this.cb.onPopup?.({
          text: c.oncoming ? `CLOSE SHAVE ×${this.combo}` : `NEAR MISS ×${this.combo}`,
          sub: `+$${cashBonus}`,
          kind: c.oncoming ? 'oncoming' : 'nearmiss'
        });
      }
    }
  }

  handleFreeRideBounce(car) {
    this.sound.playCrash();
    this.particles.spawnCrashBurst({ x: (this.playerX + car.x) / 2, y: 0.4, z: car.z * 0.5 });
    this.shakeAmount = 0.55;
    this.invulnTimer = 1.2;
    this.speedKmh = Math.max(55, this.speedKmh * 0.55);
    const pushDir = this.playerX >= car.x ? 1 : -1;
    this.playerVx = pushDir * 8.5;
    this.combo = 0;
    this.cb.onPopup?.({ text: 'BUMP!', sub: 'FREE RIDE', kind: 'warn' });
  }

  triggerCrash(hitCar) {
    this.state = 'crashing';
    this.crashTimer = 0;
    this.shakeAmount = 0.95;
    this.nitroActive = false;
    this.player.nitroFlames.forEach((f) => { f.visible = false; });
    this.sound.playCrash();
    this.particles.spawnCrashBurst({
      x: (this.playerX + hitCar.x) / 2,
      y: 0.5,
      z: hitCar.z * 0.4
    });
    this.player.bodyPivot.rotation.z = (this.playerX < hitCar.x ? 1 : -1) * 0.24;
    this.player.bodyPivot.rotation.y = (this.playerX < hitCar.x ? -1 : 1) * 0.32;
    this.sound.updateContinuous({ active: false });
  }

  updateCrashing(dt) {
    this.crashTimer += dt;
    const slowFactor = Math.max(0.12, 1 - this.crashTimer * 1.1);
    const scrollMs = (this.speedKmh / 3.6) * slowFactor * 0.35;
    this.environment.update(scrollMs * dt);
    this.particles.update(dt * 0.65);

    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 1.1);
    const sx = (Math.random() - 0.5) * this.shakeAmount;
    const sy = (Math.random() - 0.5) * this.shakeAmount * 0.6;
    this.camera.position.set(this.playerX + 1.4 + sx, 3.2 + sy, 8.8 + this.crashTimer * 1.6);
    this.camera.lookAt(this.playerX, 0.9, -1.5);

    if (this.crashTimer >= 1.15) {
      this.finishRun('WRECKED');
    }
  }

  finishRun(reason) {
    this.state = 'gameover';
    this.sound.updateContinuous({ active: false });

    const finalScore = Math.floor(this.score);
    const finalCash = Math.floor(this.runCash + this.distanceM * 0.08);

    this.cb.onGameOver?.({
      reason,
      mode: this.mode,
      score: finalScore,
      distanceKm: this.distanceM / 1000,
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      nearMissCount: this.nearMissCount,
      wrongWayTime: this.wrongWayTime,
      cashEarned: finalCash
    });
  }

  updateRaceCamera(dt) {
    const speedNorm = Math.max(0, Math.min(1.25, (this.speedKmh - 60) / 260));
    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 2.8);
    const nitroShake = this.nitroActive ? 0.055 : 0;
    const sx = (Math.random() - 0.5) * (this.shakeAmount + nitroShake);
    const sy = (Math.random() - 0.5) * (this.shakeAmount + nitroShake) * 0.6;

    let targetFov = 60 + speedNorm * 17 + (this.nitroActive ? 9 : 0);
    let camX = this.playerX;
    let camY = 3.1;
    let camZ = 7.4;
    let lookZ = -26;
    let lookY = 1.05;

    if (this.cameraMode === 0) {
      // Dynamic Chase Cam
      camX = this.playerX * 0.88;
      camY = 3.05 + speedNorm * 0.15;
      camZ = 7.3 + (this.nitroActive ? 0.85 : 0) - speedNorm * 0.4;
      lookZ = -26;
      lookY = 1.0;
    } else if (this.cameraMode === 1) {
      // Hood / Bumper Cam (crisp open road view just over the hood lip)
      camX = this.playerX;
      camY = this.carSpec.height + 0.16;
      camZ = -this.carSpec.length * 0.28;
      lookZ = -56;
      lookY = 0.85;
      targetFov = 68 + speedNorm * 18 + (this.nitroActive ? 8 : 0);
    } else {
      // High Tactical Chase
      camX = this.playerX * 0.72;
      camY = 7.4;
      camZ = 10.6;
      lookZ = -22;
      lookY = 0.5;
      targetFov = 58 + speedNorm * 10;
    }

    this.camera.position.x += (camX - this.camera.position.x) * Math.min(1, dt * (this.cameraMode === 1 ? 26 : 9));
    this.camera.position.y += (camY - this.camera.position.y) * Math.min(1, dt * 8);
    this.camera.position.z += (camZ - this.camera.position.z) * Math.min(1, dt * 8);

    this.camera.position.x += sx;
    this.camera.position.y += sy;

    this.camera.lookAt(
      this.cameraMode === 1 ? this.playerX : this.playerX * 0.92,
      lookY,
      lookZ
    );

    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();
  }
}
