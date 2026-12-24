import * as THREE from 'three';
import {
  ROAD_WIDTH,
  SHOULDER_WIDTH,
  TOTAL_ROAD_SURFACE,
  SEGMENT_LENGTH,
  SEGMENT_COUNT
} from './constants.js';
import {
  createRoadTexture,
  createRoadRoughnessTexture,
  createGroundTexture,
  createSignTexture,
  createBuildingTexture,
  createSkyDomeTexture,
  createGlowTexture
} from './textures.js';

export class HighwayEnvironment {
  constructor(scene, maxAnisotropy = 8) {
    this.scene = scene;
    this.maxAnisotropy = maxAnisotropy;
    this.segments = [];
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.skyDome = null;
    this.sunDisc = null;
    this.checkpointArch = null;

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
    this.hemiLight = new THREE.HemisphereLight(0x88bbff, 0x444433, 0.8);
    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 2.6);
    this.sunLight.position.set(85, 130, -210);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    this.sunLight.shadow.camera.left = -28;
    this.sunLight.shadow.camera.right = 28;
    this.sunLight.shadow.camera.top = 28;
    this.sunLight.shadow.camera.bottom = -42;
    this.sunLight.shadow.bias = -0.0005;

    this.scene.add(this.ambientLight, this.hemiLight, this.sunLight);
    this.roadTexture = null;
    this.currentEnvId = null;
    this.currentTwoWay = null;
  }

  build(env, twoWay) {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.segments = [];

    this.currentEnvId = env.id;
    this.currentTwoWay = twoWay;
    const isNight = env.id === 'night';

    // Crisp distant fog so road stays razor clear far ahead
    this.scene.fog = new THREE.Fog(env.fogColor, env.fogNear, env.fogFar);
    this.scene.background = new THREE.Color(env.skyHorizon);

    if (this.skyDome) this.scene.remove(this.skyDome);
    const skyTex = createSkyDomeTexture(env.skyTop, env.skyMid, env.skyHorizon, env.id);
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(560, 32, 20),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(this.skyDome);

    if (this.sunDisc) this.scene.remove(this.sunDisc);
    const sunColor = env.id === 'night' ? '219,234,254' : env.id === 'sunset' ? '255,204,120' : '255,248,220';
    const sunSize = env.id === 'sunset' ? 110 : env.id === 'night' ? 42 : 76;
    const sunGlowTex = createGlowTexture(sunColor);
    this.sunDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(sunSize, sunSize),
      new THREE.MeshBasicMaterial({
        map: sunGlowTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false
      })
    );
    this.sunDisc.position.set(env.sunPos[0] * 1.65, env.sunPos[1] * 1.65, -480);
    this.scene.add(this.sunDisc);

    // Calibrated lighting
    this.ambientLight.color.set(env.ambientColor);
    this.ambientLight.intensity = env.ambientIntensity;
    this.hemiLight.color.set(env.hemiSky);
    this.hemiLight.groundColor.set(env.hemiGround);
    this.hemiLight.intensity = env.hemiIntensity;
    this.sunLight.color.set(env.sunColor);
    this.sunLight.intensity = env.sunIntensity;
    this.sunLight.position.set(...env.sunPos);

    // High-res asphalt + subtle glossy tire-track roughness map
    this.roadTexture = createRoadTexture({ twoWay, isNight, maxAnisotropy: this.maxAnisotropy });
    const roadRoughTex = createRoadRoughnessTexture(this.maxAnisotropy);
    const groundAccent = env.id === 'day' ? '#3d5930' : env.id === 'sunset' ? '#6b3f2a' : '#0b1220';
    const groundTex = createGroundTexture(env.groundColor, groundAccent, this.maxAnisotropy);
    const buildingTex = createBuildingTexture(isNight);

    const roadMat = new THREE.MeshStandardMaterial({
      map: this.roadTexture,
      roughnessMap: roadRoughTex,
      roughness: isNight ? 0.68 : 0.94,
      metalness: isNight ? 0.16 : 0.04,
      envMapIntensity: isNight ? 0.48 : 0.22
    });

    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.96,
      metalness: 0.02
    });

    const railMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x70829c : 0xa3b2c6,
      metalness: 0.78,
      roughness: 0.3,
      envMapIntensity: 1.0
    });

    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x2d3848,
      metalness: 0.7,
      roughness: 0.4
    });

    const lampColor = env.id === 'night' ? 0xfde68a : 0xffedd5;
    const lampMat = new THREE.MeshStandardMaterial({
      color: env.streetLightsOn ? lampColor : 0x64748b,
      emissive: env.streetLightsOn ? lampColor : 0x000000,
      emissiveIntensity: env.streetLightsOn ? (isNight ? 2.8 : 1.6) : 0
    });

    const glowTex = createGlowTexture(env.id === 'night' ? '253,230,138' : '255,220,175');
    const haloMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: isNight ? 0.56 : 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const signTextures = [
      createSignTexture('BAYSIDE', 'EXIT 24  •  1.5 KM', '#0f6a48'),
      createSignTexture('DOWNTOWN', 'SPEED LIMIT 120', '#1e40af'),
      createSignTexture('OCEAN HWY', 'KEEP RIGHT  •  ▲', '#0f6a48'),
      createSignTexture('AIRPORT', 'EXIT 31  •  4 KM', '#1d4ed8')
    ];

    const buildingMat = new THREE.MeshStandardMaterial({
      map: buildingTex,
      roughness: 0.48,
      metalness: 0.42,
      emissive: isNight ? 0x1c2b45 : 0x000000,
      emissiveIntensity: isNight ? 0.55 : 0
    });

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = new THREE.Group();
      const zCenter = SEGMENT_LENGTH - i * SEGMENT_LENGTH;
      seg.position.z = zCenter;

      const roadMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(TOTAL_ROAD_SURFACE, SEGMENT_LENGTH + 0.1),
        roadMat
      );
      roadMesh.rotation.x = -Math.PI / 2;
      roadMesh.receiveShadow = true;
      seg.add(roadMesh);

      [-1, 1].forEach((side) => {
        const terrain = new THREE.Mesh(new THREE.PlaneGeometry(180, SEGMENT_LENGTH + 0.2), groundMat);
        terrain.rotation.x = -Math.PI / 2;
        terrain.position.set(side * (TOTAL_ROAD_SURFACE / 2 + 90), -0.06, 0);
        terrain.receiveShadow = true;
        seg.add(terrain);

        // Metallic highway guardrails
        const railX = side * (ROAD_WIDTH / 2 + SHOULDER_WIDTH - 0.15);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, SEGMENT_LENGTH + 0.2), railMat);
        beam.position.set(railX, 0.72, 0);
        beam.castShadow = true;
        beam.receiveShadow = true;
        seg.add(beam);

        for (let pz = -SEGMENT_LENGTH / 2 + 4; pz < SEGMENT_LENGTH / 2; pz += 8) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.16), poleMat);
          post.position.set(railX, 0.42, pz);
          seg.add(post);
        }

        // Sleek street light poles every 40m
        for (let lz = -SEGMENT_LENGTH / 2 + 20; lz < SEGMENT_LENGTH / 2; lz += 40) {
          const poleX = side * (ROAD_WIDTH / 2 + SHOULDER_WIDTH + 0.55);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.6, 10), poleMat);
          pole.position.set(poleX, 3.8, lz);
          seg.add(pole);

          const arm = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 0.14), poleMat);
          arm.position.set(poleX - side * 1.15, 7.55, lz);
          seg.add(arm);

          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.32), lampMat);
          lamp.position.set(poleX - side * 2.15, 7.45, lz);
          seg.add(lamp);

          if (env.streetLightsOn) {
            const halo = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), haloMat);
            halo.position.set(poleX - side * 2.15, 7.25, lz);
            seg.add(halo);
          }
        }
      });

      // Crisp overhead highway sign gantries
      if (i % 3 === 1) {
        const gantry = new THREE.Group();
        const span = TOTAL_ROAD_SURFACE + 2.8;
        const trussL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 8.8, 0.55), poleMat);
        trussL.position.set(-span / 2, 4.4, 0);
        const trussR = trussL.clone();
        trussR.position.x = span / 2;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(span + 0.6, 0.6, 0.5), poleMat);
        bar.position.set(0, 8.5, 0);
        gantry.add(trussL, trussR, bar);

        const sTex = signTextures[i % signTextures.length];
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(8.8, 3.2),
          new THREE.MeshStandardMaterial({
            map: sTex,
            emissive: isNight ? 0x1d4034 : 0x000000,
            emissiveIntensity: isNight ? 0.62 : 0,
            roughness: 0.35
          })
        );
        sign.position.set(0, 8.2, 0.34);
        gantry.add(sign);
        seg.add(gantry);
      }

      this.populateProps(seg, env, buildingMat, i);

      this.group.add(seg);
      this.segments.push(seg);
    }

    // Time Attack Checkpoint Arch
    this.checkpointArch = new THREE.Group();
    const archSpan = TOTAL_ROAD_SURFACE + 1.2;
    const archMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 });
    const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8.5, 0.5), archMat);
    leftP.position.set(-archSpan / 2, 4.25, 0);
    const rightP = leftP.clone();
    rightP.position.x = archSpan / 2;
    const topP = new THREE.Mesh(
      new THREE.PlaneGeometry(archSpan, 1.8),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('CHECKPOINT', '+ TIME BONUS', '#d97706'),
        side: THREE.DoubleSide
      })
    );
    topP.position.set(0, 7.6, 0);
    this.checkpointArch.add(leftP, rightP, topP);
    this.checkpointArch.visible = false;
    this.scene.add(this.checkpointArch);
  }

  populateProps(seg, env, buildingMat, index) {
    const startX = TOTAL_ROAD_SURFACE / 2 + 4.5;

    if (env.id === 'day') {
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x70533b, roughness: 0.92 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x267838, roughness: 0.72, side: THREE.DoubleSide });

      [-1, 1].forEach((side) => {
        for (let k = 0; k < 4; k++) {
          const z = -SEGMENT_LENGTH / 2 + 10 + k * 20 + (Math.random() - 0.5) * 6;
          const x = side * (startX + 3 + Math.random() * 14);
          const h = 7.6 + Math.random() * 3.8;

          const palm = new THREE.Group();
          // Curved multi-segment palm trunk
          const lean = side * (0.04 + Math.random() * 0.08);
          const segs = 3;
          let cy = 0;
          let cx = 0;
          for (let s = 0; s < segs; s++) {
            const sh = h / segs;
            const rTop = 0.22 - s * 0.04;
            const rBot = 0.28 - s * 0.04;
            const tPart = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, sh + 0.1, 8), trunkMat);
            tPart.position.set(cx + lean * sh * 0.5, cy + sh / 2, 0);
            tPart.rotation.z = -lean * (s + 0.7);
            tPart.castShadow = true;
            palm.add(tPart);
            cy += sh * 0.96;
            cx += lean * sh * (s + 0.65);
          }

          // 8 lush arched palm fronds
          for (let f = 0; f < 8; f++) {
            const ang = (f / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
            const frondHolder = new THREE.Group();
            frondHolder.position.set(cx, cy, 0);
            frondHolder.rotation.y = ang;

            const frond = new THREE.Mesh(new THREE.ConeGeometry(0.72, 4.1, 5), leafMat);
            frond.scale.set(0.35, 1.0, 1.35);
            frond.rotation.z = -Math.PI / 2.05;
            frond.position.set(1.75, -0.35, 0);
            frondHolder.add(frond);
            palm.add(frondHolder);
          }
          palm.position.set(x, 0, z);
          seg.add(palm);
        }

        // Crisp distant coastal ridges kept well behind the palm strip
        if (index % 2 === 0) {
          const ridge = new THREE.Mesh(
            new THREE.ConeGeometry(34 + Math.random() * 18, 22 + Math.random() * 14, 7),
            new THREE.MeshStandardMaterial({ color: 0x4f7850, roughness: 0.95 })
          );
          ridge.scale.set(1.4, 0.95, 1.9);
          ridge.position.set(side * (102 + Math.random() * 24), 8, (Math.random() - 0.5) * 20);
          seg.add(ridge);
        }
      });
    } else if (env.id === 'sunset') {
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x9f4b32, roughness: 0.92 });
      const rockDarkMat = new THREE.MeshStandardMaterial({ color: 0x7a3724, roughness: 0.95 });
      const cactusMat = new THREE.MeshStandardMaterial({ color: 0x35693a, roughness: 0.85 });

      [-1, 1].forEach((side) => {
        for (let k = 0; k < 2; k++) {
          const mesaH = 18 + Math.random() * 28;
          const mesaW = 16 + Math.random() * 18;
          const mesa = new THREE.Mesh(
            new THREE.CylinderGeometry(mesaW * 0.65, mesaW, mesaH, 8),
            k === 0 ? rockMat : rockDarkMat
          );
          mesa.position.set(
            side * (42 + Math.random() * 40),
            mesaH / 2 - 1,
            -SEGMENT_LENGTH / 2 + 20 + k * 38 + (Math.random() - 0.5) * 14
          );
          seg.add(mesa);
        }

        for (let c = 0; c < 3; c++) {
          const cactus = new THREE.Group();
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 3.8, 8), cactusMat);
          stem.position.y = 1.9;
          cactus.add(stem);
          const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 1.4, 7), cactusMat);
          arm.position.set(0.52, 2.3, 0);
          arm.rotation.z = -0.6;
          cactus.add(arm);
          cactus.position.set(side * (startX + 4 + Math.random() * 12), 0, -SEGMENT_LENGTH / 2 + c * 26 + 10);
          seg.add(cactus);
        }
      });
    } else {
      // Crisp Midnight Express skyline
      [-1, 1].forEach((side) => {
        for (let b = 0; b < 3; b++) {
          const bw = 9 + Math.random() * 12;
          const bd = 10 + Math.random() * 14;
          const bh = 24 + Math.random() * 54;
          const tower = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), buildingMat);
          tower.position.set(
            side * (26 + b * 14 + Math.random() * 8),
            bh / 2 - 0.5,
            -SEGMENT_LENGTH / 2 + 12 + b * 24 + (Math.random() - 0.5) * 10
          );
          seg.add(tower);

          if (bh > 52) {
            const beacon = new THREE.Mesh(
              new THREE.SphereGeometry(0.42, 10, 10),
              new THREE.MeshBasicMaterial({ color: 0xef4444 })
            );
            beacon.position.set(tower.position.x, bh + 0.4, tower.position.z);
            seg.add(beacon);
          }
        }
      });
    }
  }

  update(scrollDelta) {
    const totalLen = SEGMENT_COUNT * SEGMENT_LENGTH;
    for (const seg of this.segments) {
      seg.position.z += scrollDelta;
      if (seg.position.z > SEGMENT_LENGTH + 30) {
        seg.position.z -= totalLen;
      }
    }
  }

  setCheckpointPosition(zPos, visible) {
    if (!this.checkpointArch) return;
    this.checkpointArch.visible = visible;
    this.checkpointArch.position.z = zPos;
  }
}
