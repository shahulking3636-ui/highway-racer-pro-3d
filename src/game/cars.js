import * as THREE from 'three';
import { createContactShadowTexture, createLightPoolTexture } from './textures.js';

let sharedShadowTex = null;
let sharedHeadlightPoolTex = null;
let sharedTaillightPoolTex = null;

function ensureSharedTextures() {
  if (!sharedShadowTex) sharedShadowTex = createContactShadowTexture();
  if (!sharedHeadlightPoolTex) sharedHeadlightPoolTex = createLightPoolTexture('255,248,224');
  if (!sharedTaillightPoolTex) sharedTaillightPoolTex = createLightPoolTexture('255,48,48');
}

function createWheel(radius, width, rimColor = 0xdbe4ef) {
  const wheelGroup = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15181d,
    roughness: 0.85,
    metalness: 0.06
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.2,
    metalness: 0.92,
    envMapIntensity: 1.3
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.55
  });

  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 24),
    tireMat
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  wheelGroup.add(tire);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width + 0.015, 20),
    new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.38, metalness: 0.72 })
  );
  rim.rotation.z = Math.PI / 2;
  wheelGroup.add(rim);

  // Machined alloy outer lip ring
  const lip = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.64, radius * 0.055, 8, 24),
    rimMat
  );
  lip.rotation.y = Math.PI / 2;
  lip.position.x = width / 2 + 0.005;
  wheelGroup.add(lip);

  const lipInner = lip.clone();
  lipInner.position.x = -(width / 2 + 0.005);
  wheelGroup.add(lipInner);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.04, 12),
    rimMat
  );
  hub.rotation.z = Math.PI / 2;
  wheelGroup.add(hub);

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.032, radius * 0.09, radius * 0.96),
      rimMat
    );
    spoke.rotation.x = angle;
    wheelGroup.add(spoke);
  }

  // Brake disc + caliper
  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.68, radius * 0.22, radius * 0.26),
    brakeMat
  );
  caliper.position.set(0, 0, radius * 0.38);
  wheelGroup.add(caliper);

  return wheelGroup;
}

function addShadowPlane(group, width, length) {
  ensureSharedTextures();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.32, length * 1.22),
    new THREE.MeshBasicMaterial({
      map: sharedShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);
  return shadow;
}

function addHeadlightPool(group, zFront, width, isNightFactor) {
  ensureSharedTextures();
  const mat = new THREE.MeshBasicMaterial({
    map: sharedHeadlightPoolTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.08 + isNightFactor * 0.56
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(width * 3.5, 19), mat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.045, zFront - 9.0);
  group.add(pool);
  return pool;
}

/**
 * Helper to create a smooth extruded car silhouette along the Z axis (front = -Z).
 */
function buildSculptedBodyGeometry(points, width, bevelSize = 0.07) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const innerWidth = Math.max(0.2, width - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerWidth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize: bevelSize * 0.85,
    bevelSegments: 3
  });
  // Rotate so shape X maps to world Z (front = -Z) and extrusion depth spans X centered at 0
  geo.translate(0, 0, -innerWidth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function getProfilePoints(style, length, height, clearance) {
  const hL = length / 2;
  const top = height;
  const hoodY = style === 'suv' ? clearance + 0.78 : style === 'hypercar' || style === 'supercar' ? clearance + 0.44 : clearance + 0.54;

  if (style === 'suv') {
    return [
      [-hL, clearance + 0.08],
      [ hL, clearance + 0.08],
      [ hL, top - 0.14],
      [ hL - 0.25, top],
      [-hL + 1.65, top],
      [-hL + 1.05, hoodY + 0.04],
      [-hL + 0.12, hoodY - 0.06],
      [-hL, clearance + 0.3]
    ];
  }
  if (style === 'hypercar') {
    return [
      [-hL, clearance + 0.06],
      [ hL, clearance + 0.08],
      [ hL, hoodY + 0.14],
      [ hL - 0.4, hoodY + 0.22],
      [ 0.65, top],
      [-0.45, top - 0.04],
      [-hL + 0.9, hoodY + 0.02],
      [-hL + 0.1, hoodY - 0.16],
      [-hL, clearance + 0.16]
    ];
  }
  if (style === 'supercar') {
    return [
      [-hL, clearance + 0.06],
      [ hL, clearance + 0.08],
      [ hL, hoodY + 0.16],
      [ hL - 0.5, hoodY + 0.22],
      [ 0.6, top],
      [-0.5, top - 0.02],
      [-hL + 1.0, hoodY + 0.02],
      [-hL + 0.12, hoodY - 0.12],
      [-hL, clearance + 0.2]
    ];
  }
  if (style === 'muscle') {
    return [
      [-hL, clearance + 0.08],
      [ hL, clearance + 0.08],
      [ hL, hoodY + 0.14],
      [ hL - 0.4, hoodY + 0.18],
      [ 0.72, top],
      [-0.38, top],
      [-hL + 1.25, hoodY + 0.04],
      [-hL + 0.1, hoodY - 0.05],
      [-hL, clearance + 0.24]
    ];
  }
  // Coupe / Sports default
  return [
    [-hL, clearance + 0.08],
    [ hL, clearance + 0.08],
    [ hL, hoodY + 0.12],
    [ hL - 0.48, hoodY + 0.18],
    [ 0.62, top],
    [-0.42, top],
    [-hL + 1.15, hoodY + 0.03],
    [-hL + 0.12, hoodY - 0.07],
    [-hL, clearance + 0.24]
  ];
}

/**
 * Builds a sleek sculpted clearcoat player vehicle with realistic reflections.
 */
export function buildPlayerCar(carSpec, paintSpec, nightFactor = 0.4) {
  ensureSharedTextures();
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paintSpec.hex),
    metalness: paintSpec.metalness,
    roughness: Math.max(0.18, paintSpec.roughness),
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.25
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x13161c,
    roughness: 0.45,
    metalness: 0.55
  });
  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b2029,
    roughness: 0.34,
    metalness: 0.48,
    clearcoat: 0.5,
    clearcoatRoughness: 0.22
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c1424,
    metalness: 0.9,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.6
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff8dc,
    emissiveIntensity: 1.8 + nightFactor * 2.2
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.05 + nightFactor * 1.1
  });

  const { style, width: w, length: l, height: h } = carSpec;
  const wheelR = style === 'suv' ? 0.43 : 0.36;
  const wheelW = style === 'suv' ? 0.31 : 0.28;
  const clearance = style === 'suv' ? 0.34 : 0.21;

  // Contact shadow
  addShadowPlane(root, w, l);

  // Sculpted beveled main body shell (Wait: shape X uses front=-hL so rotateY(-PI/2) aligns -hL to +Z or -Z? Verify!)
  // With rotateY(-Math.PI/2): (x, y, z) -> (-z, y, x). So shape X = -hL ends up at world Z = -hL (forward)!
  const profile = getProfilePoints(style, l, h, clearance);
  const bodyGeo = buildSculptedBodyGeometry(profile, w, 0.085);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyPivot.add(bodyMesh);

  // Lower dark aero wrap / splitter / diffuser
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.06, 0.08, 0.48),
    carbonMat
  );
  splitter.position.set(0, clearance + 0.06, -l / 2 + 0.14);
  bodyPivot.add(splitter);

  const skirts = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.08, 0.11, l * 0.56),
    carbonMat
  );
  skirts.position.set(0, clearance + 0.09, 0.05);
  bodyPivot.add(skirts);

  // Dark tinted wrap-around glass canopy inset cleanly over upper roofline
  const glassProfile = profile.map(([px, py]) => [
    px * 0.96,
    py > clearance + 0.62 ? py + 0.015 : py
  ]);
  const cabinInsetW = w * 0.84;
  const glassW = w * 0.94;
  const glassBand = new THREE.Mesh(
    new THREE.BoxGeometry(glassW, Math.max(0.28, (h - clearance) * 0.36), style === 'suv' ? l * 0.58 : l * 0.42),
    glassMat
  );
  glassBand.position.set(
    0,
    style === 'suv' ? h - 0.36 : h - 0.27,
    style === 'suv' ? 0.38 : 0.12
  );
  bodyPivot.add(glassBand);

  // Flush angled rear windshield glass visible sharply from Chase Cam
  const rwW = w * 0.80;
  const rwLen = style === 'suv' ? 0.46 : 0.92;
  const rearGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(rwW, rwLen),
    glassMat
  );
  if (style === 'suv') {
    rearGlass.position.set(0, h - 0.36, l / 2 + 0.055);
  } else {
    rearGlass.position.set(0, h - 0.24, 1.12);
    rearGlass.rotation.x = -1.02;
  }
  bodyPivot.add(rearGlass);

  // Sleek dark glossy roof insert for crisp sports-car two-tone silhouette
  const roofPanel = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.82, 0.03, style === 'suv' ? l * 0.52 : 1.05),
    glassMat
  );
  roofPanel.position.set(0, h + 0.075, style === 'suv' ? 0.32 : 0.12);
  bodyPivot.add(roofPanel);

  void glassProfile;
  void cabinInsetW;

  // Front grille & intake
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.58, 0.24, 0.14),
    trimMat
  );
  grille.position.set(0, clearance + 0.26, -l / 2 - 0.02);
  bodyPivot.add(grille);

  // Side mirrors
  const mirrorY = style === 'suv' ? clearance + 0.92 : clearance + 0.66;
  [-1, 1].forEach((side) => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.16), paintMat);
    mirror.position.set(side * (w / 2 + 0.08), mirrorY, -l * 0.14);
    bodyPivot.add(mirror);
  });

  // Rear diffuser + quad exhaust tips
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.18, 0.14), carbonMat);
  diffuser.position.set(0, clearance + 0.12, l / 2 + 0.02);
  bodyPivot.add(diffuser);

  [-0.5, -0.32, 0.32, 0.5].forEach((ex) => {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.062, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.94, roughness: 0.2 })
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, clearance + 0.12, l / 2 + 0.06);
    bodyPivot.add(pipe);
  });

  // Rear Aero Wing on sports/super/hyper cars
  if (style !== 'suv') {
    const wingY = style === 'hypercar' ? h + 0.14 : style === 'supercar' ? h + 0.04 : clearance + 0.92;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.065, 0.36), carbonMat);
    wing.position.set(0, wingY, l / 2 - 0.18);
    wing.castShadow = true;
    bodyPivot.add(wing);

    [-w * 0.48, w * 0.48].forEach((px) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.4), paintMat);
      ep.position.set(px, wingY - 0.02, l / 2 - 0.18);
      bodyPivot.add(ep);
    });

    const strutBaseY = clearance + 0.62;
    const strutH = Math.max(0.14, wingY - strutBaseY);
    [-w * 0.26, w * 0.26].forEach((px) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, strutH, 0.14), trimMat);
      strut.position.set(px, strutBaseY + strutH / 2, l / 2 - 0.2);
      bodyPivot.add(strut);
    });
  }

  // Nitro flames
  const nitroFlames = [];
  [-0.41, 0.41].forEach((ex) => {
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.45, 12), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(ex, clearance + 0.12, l / 2 + 0.78);
    flame.visible = false;
    bodyPivot.add(flame);

    const core = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, 0.86, 10),
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    core.position.y = -0.22;
    flame.add(core);
    nitroFlames.push(flame);
  });

  // Crisp LED headlight blades
  const hlY = style === 'suv' ? clearance + 0.56 : clearance + 0.36;
  [-w * 0.35, w * 0.35].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.085, 0.12), headlightMat);
    hl.position.set(hx, hlY, -l / 2 - 0.02);
    bodyPivot.add(hl);
  });

  // Crisp LED rear taillight bar
  const tlY = style === 'suv' ? clearance + 0.64 : clearance + 0.56;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.08, 0.09), taillightMat);
  bar.position.set(0, tlY, l / 2 + 0.04);
  bodyPivot.add(bar);

  // Clean metallic rear license plate
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.14, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.1 })
  );
  plate.position.set(0, clearance + 0.34, l / 2 + 0.045);
  bodyPivot.add(plate);

  // Headlight illumination pool & spotlight
  const headlightPool = addHeadlightPool(root, -l / 2, w, nightFactor);
  const headlightBeam = new THREE.SpotLight(0xfff6dd, nightFactor * 36, 46, Math.PI / 5, 0.55, 1.25);
  headlightBeam.position.set(0, hlY + 0.2, -l / 2);
  headlightBeam.target.position.set(0, 0, -l / 2 - 26);
  bodyPivot.add(headlightBeam);
  bodyPivot.add(headlightBeam.target);

  const tailPoolMat = new THREE.MeshBasicMaterial({
    map: sharedTaillightPoolTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.06 + nightFactor * 0.18
  });
  const tailPool = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.9, 4.4), tailPoolMat);
  tailPool.rotation.x = -Math.PI / 2;
  tailPool.rotation.z = Math.PI;
  tailPool.position.set(0, 0.04, l / 2 + 2.0);
  root.add(tailPool);

  // 4 rotating detailed alloy wheels
  const wheelZFront = -l * 0.31;
  const wheelZRear = l * 0.30;
  const wheelX = w / 2 - 0.01;
  const wheels = [];
  const frontWheelPivots = [];
  const rimCol = style === 'hypercar' || style === 'supercar' ? 0xe5e7eb : 0xcbd5e1;

  [
    { x: -wheelX, z: wheelZFront, front: true },
    { x:  wheelX, z: wheelZFront, front: true },
    { x: -wheelX, z: wheelZRear,  front: false },
    { x:  wheelX, z: wheelZRear,  front: false }
  ].forEach(({ x, z, front }) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, wheelR, z);
    const wheel = createWheel(wheelR, wheelW, rimCol);
    pivot.add(wheel);
    root.add(pivot);
    wheels.push(wheel);
    if (front) frontWheelPivots.push(pivot);
  });

  return {
    root,
    bodyPivot,
    wheels,
    frontWheelPivots,
    paintMat,
    headlightMat,
    taillightMat,
    headlightPool,
    headlightBeam,
    tailPoolMat,
    nitroFlames,
    wheelR,
    setPaint(spec) {
      paintMat.color.set(spec.hex);
      paintMat.metalness = spec.metalness;
      paintMat.roughness = Math.max(0.18, spec.roughness);
    },
    setNightFactor(nf) {
      headlightMat.emissiveIntensity = 1.6 + nf * 2.2;
      headlightPool.material.opacity = 0.06 + nf * 0.58;
      headlightBeam.intensity = nf * 36;
    }
  };
}

/**
 * Builds crisp, detailed traffic vehicles with glossy clearcoat paint & sculpted silhouettes.
 */
export function buildTrafficCar(typeSpec, colorHex, nightFactor = 0.4, oncoming = false) {
  ensureSharedTextures();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const { id, width: w, height: h, length: l } = typeSpec;
  const wheelR = id === 'truck' || id === 'bus' ? 0.50 : id === 'suv' || id === 'van' ? 0.41 : 0.34;
  const wheelW = 0.25;
  const clearance = id === 'truck' || id === 'bus' ? 0.44 : id === 'suv' ? 0.36 : 0.22;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: id === 'police' ? 0xf8fafc : id === 'bus' ? 0xeab308 : new THREE.Color(colorHex),
    metalness: id === 'truck' || id === 'bus' ? 0.22 : 0.56,
    roughness: id === 'truck' || id === 'bus' ? 0.46 : 0.26,
    clearcoat: id === 'truck' || id === 'bus' ? 0.2 : 0.85,
    clearcoatRoughness: 0.14
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.55, metalness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1526,
    metalness: 0.88,
    roughness: 0.1,
    clearcoat: 1.0,
    envMapIntensity: 1.4
  });
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3cf,
    emissiveIntensity: 0.9 + nightFactor * 2.4
  });
  const tlMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xdc2626,
    emissiveIntensity: 0.85 + nightFactor * 1.5
  });

  addShadowPlane(root, w, l);

  let policeRed = null;
  let policeBlue = null;

  if (id === 'truck') {
    const cabLen = 2.6;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 2.08, cabLen), paintMat);
    cab.position.set(0, clearance + 1.04, -l / 2 + cabLen / 2);
    cab.castShadow = true;
    body.add(cab);

    const wind = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.78, 0.14), glassMat);
    wind.position.set(0, clearance + 1.54, -l / 2 + 0.04);
    body.add(wind);

    const cargoLen = l - cabLen - 0.25;
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(w, h - clearance, cargoLen),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.16 })
    );
    cargo.position.set(0, clearance + (h - clearance) / 2, l / 2 - cargoLen / 2);
    cargo.castShadow = true;
    body.add(cargo);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.04, 0.24, cargoLen * 0.94),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35 })
    );
    stripe.position.set(0, clearance + 1.28, l / 2 - cargoLen / 2);
    body.add(stripe);
  } else if (id === 'bus') {
    const bodyH = h - clearance;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, l), paintMat);
    hull.position.set(0, clearance + bodyH / 2, 0);
    hull.castShadow = true;
    body.add(hull);

    const winBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, bodyH * 0.38, l * 0.94), glassMat);
    winBand.position.set(0, clearance + bodyH * 0.66, 0);
    body.add(winBand);

    [-2.4, 2.2].forEach((az) => {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 1.85), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }));
      ac.position.set(0, h + 0.12, az);
      body.add(ac);
    });
  } else if (id === 'van') {
    const bodyH = h - clearance;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, l), paintMat);
    hull.position.set(0, clearance + bodyH / 2, 0.1);
    hull.castShadow = true;
    body.add(hull);

    const wind = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, bodyH * 0.38, 0.14), glassMat);
    wind.position.set(0, clearance + bodyH * 0.68, -l / 2 + 0.08);
    body.add(wind);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, 0.36, 0.12), darkMat);
    grille.position.set(0, clearance + 0.42, -l / 2 - 0.01);
    body.add(grille);
  } else {
    // Sleek sculpted sedan / hatch / coupe / suv / police
    const style = id === 'suv' ? 'suv' : id === 'coupe' ? 'coupe' : 'muscle';
    const profile = getProfilePoints(style, l, h, clearance);
    const bodyGeo = buildSculptedBodyGeometry(profile, w, 0.075);
    const hull = new THREE.Mesh(bodyGeo, paintMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    body.add(hull);

    const glassBand = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.94, Math.max(0.28, (h - clearance) * 0.36), id === 'suv' || id === 'hatch' ? l * 0.58 : l * 0.42),
      glassMat
    );
    glassBand.position.set(0, id === 'suv' ? h - 0.36 : h - 0.28, id === 'suv' || id === 'hatch' ? 0.3 : 0.12);
    body.add(glassBand);

    if (id === 'police') {
      const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.54, l * 0.44), darkMat);
      sidePanel.position.set(0, clearance + 0.38, 0.05);
      body.add(sidePanel);

      const barY = h + 0.06;
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.24), darkMat);
      barBase.position.set(0, barY, 0.12);
      body.add(barBase);

      policeRed = new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff1122, emissiveIntensity: 3.4 });
      policeBlue = new THREE.MeshStandardMaterial({ color: 0x2288ff, emissive: 0x1166ff, emissiveIntensity: 0.4 });
      const rLight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.2), policeRed);
      rLight.position.set(-0.32, barY + 0.07, 0.12);
      body.add(rLight);
      const bLight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.2), policeBlue);
      bLight.position.set(0.32, barY + 0.07, 0.12);
      body.add(bLight);
    }
  }

  // Headlights & taillights
  const hlY = clearance + 0.38;
  [-w * 0.35, w * 0.35].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.1), hlMat);
    hl.position.set(lx, hlY, -l / 2 - 0.02);
    body.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.1), tlMat);
    tl.position.set(lx, hlY + 0.12, l / 2 + 0.03);
    body.add(tl);
  });

  // Blinkers
  const blinkerMatL = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0 });
  const blinkerMatR = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0 });
  const blL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), blinkerMatL);
  blL.position.set(-w * 0.46, hlY + 0.12, l / 2 + 0.045);
  body.add(blL);
  const blR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), blinkerMatR);
  blR.position.set(w * 0.46, hlY + 0.12, l / 2 + 0.045);
  body.add(blR);

  if (oncoming && nightFactor > 0.2) {
    addHeadlightPool(root, -l / 2, w * 0.92, nightFactor * 0.9);
  }

  const wheelZPositions = id === 'truck' || id === 'bus'
    ? [-l * 0.34, l * 0.14, l * 0.35]
    : [-l * 0.31, l * 0.31];
  const wheels = [];
  wheelZPositions.forEach((wz) => {
    [-w / 2 + 0.02, w / 2 - 0.02].forEach((wx) => {
      const wheel = createWheel(wheelR, wheelW, 0xa8b4c4);
      wheel.position.set(wx, wheelR, wz);
      root.add(wheel);
      wheels.push(wheel);
    });
  });

  if (oncoming) {
    root.rotation.y = Math.PI;
  }

  return {
    root,
    wheels,
    wheelR,
    blinkerMatL,
    blinkerMatR,
    policeRed,
    policeBlue,
    tlMat
  };
}
