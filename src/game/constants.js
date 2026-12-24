export const LANE_WIDTH = 3.8;
export const LANE_COUNT = 4;
export const ROAD_WIDTH = LANE_WIDTH * LANE_COUNT; // 15.2m
export const SHOULDER_WIDTH = 2.6;
export const TOTAL_ROAD_SURFACE = ROAD_WIDTH + SHOULDER_WIDTH * 2; // 20.4m
export const SEGMENT_LENGTH = 80;
export const SEGMENT_COUNT = 10; // 800m visible highway

// Lane X positions centered on road (leftmost = 0, rightmost = 3)
export const LANE_X = [
  -LANE_WIDTH * 1.5, // -5.7
  -LANE_WIDTH * 0.5, // -1.9
   LANE_WIDTH * 0.5, //  1.9
   LANE_WIDTH * 1.5  //  5.7
];

export const ROAD_HALF_LIMIT = ROAD_WIDTH / 2 - 0.95; // outer guard margin for player

export const PAINT_COLORS = [
  { id: 'red',      name: 'Racing Red',     hex: '#e02d3c', metalness: 0.72, roughness: 0.24 },
  { id: 'amber',    name: 'Solar Amber',    hex: '#f59e0b', metalness: 0.76, roughness: 0.22 },
  { id: 'white',    name: 'Glacier White',  hex: '#f1f5f9', metalness: 0.45, roughness: 0.18 },
  { id: 'graphite', name: 'Stealth Carbon', hex: '#28303d', metalness: 0.78, roughness: 0.28 },
  { id: 'cobalt',   name: 'Monaco Blue',    hex: '#2563eb', metalness: 0.78, roughness: 0.22 },
  { id: 'emerald',  name: 'British Green',  hex: '#0f766e', metalness: 0.76, roughness: 0.23 }
];

export const CARS = [
  {
    id: 'apex_gt',
    name: 'Apex GT',
    category: 'Sports Coupe',
    price: 0,
    topSpeed: 245,     // km/h (base)
    accel: 1.0,        // multiplier
    handling: 1.0,
    braking: 1.0,
    nitroPower: 1.0,
    defaultPaint: 'red',
    style: 'coupe',
    length: 4.5,
    width: 1.98,
    height: 1.32,
    stats: { speed: 68, handling: 76, braking: 72, nitro: 68 }
  },
  {
    id: 'viper_rs',
    name: 'Viper RS',
    category: 'Twin-Turbo Street',
    price: 1200,
    topSpeed: 272,
    accel: 1.16,
    handling: 1.12,
    braking: 1.12,
    nitroPower: 1.12,
    defaultPaint: 'cobalt',
    style: 'muscle',
    length: 4.65,
    width: 2.04,
    height: 1.30,
    stats: { speed: 78, handling: 82, braking: 78, nitro: 76 }
  },
  {
    id: 'titan_suv',
    name: 'Titan X8',
    category: 'Armored SUV',
    price: 2400,
    topSpeed: 262,
    accel: 1.08,
    handling: 0.96,
    braking: 1.04,
    nitroPower: 1.32,
    defaultPaint: 'graphite',
    style: 'suv',
    length: 4.9,
    width: 2.16,
    height: 1.78,
    stats: { speed: 74, handling: 68, braking: 74, nitro: 92 }
  },
  {
    id: 'monza_v10',
    name: 'Monza V10',
    category: 'Exotic Supercar',
    price: 4500,
    topSpeed: 305,
    accel: 1.34,
    handling: 1.28,
    braking: 1.26,
    nitroPower: 1.22,
    defaultPaint: 'amber',
    style: 'supercar',
    length: 4.62,
    width: 2.08,
    height: 1.18,
    stats: { speed: 90, handling: 92, braking: 88, nitro: 86 }
  },
  {
    id: 'phantom_hyper',
    name: 'Phantom Hyper',
    category: 'Aero Hypercar',
    price: 8500,
    topSpeed: 340,
    accel: 1.52,
    handling: 1.40,
    braking: 1.38,
    nitroPower: 1.36,
    defaultPaint: 'white',
    style: 'hypercar',
    length: 4.72,
    width: 2.12,
    height: 1.14,
    stats: { speed: 99, handling: 97, braking: 95, nitro: 95 }
  }
];

export const UPGRADE_DEFS = [
  { id: 'engine', name: 'Engine',  desc: 'Top speed & acceleration', baseCost: 350, stepCost: 420, maxLevel: 5 },
  { id: 'brakes', name: 'Brakes',  desc: 'Stopping power & control', baseCost: 280, stepCost: 340, maxLevel: 5 },
  { id: 'nitro',  name: 'Nitro',   desc: 'Boost power & recharge',   baseCost: 320, stepCost: 380, maxLevel: 5 }
];

export const GAME_MODES = [
  { id: 'one_way',     label: 'One Way',     short: '4 lanes forward traffic',           bonus: '1.0×' },
  { id: 'two_way',     label: 'Two Way',     short: 'Oncoming lanes & wrong-way cash',   bonus: '1.6×' },
  { id: 'time_attack', label: 'Time Attack', short: 'Beat the clock via checkpoints',    bonus: '1.4×' },
  { id: 'free_ride',   label: 'Free Ride',   short: 'Endless cruising, no crash stop',   bonus: '0.6×' }
];

export const ENVIRONMENTS = [
  {
    id: 'day',
    label: 'Coastal Day',
    skyTop: '#0e4f9c',
    skyMid: '#4f9fe2',
    skyHorizon: '#d6ecfb',
    fogColor: '#cce4f7',
    fogNear: 240,
    fogFar: 620,
    sunColor: '#fff8ea',
    sunIntensity: 2.65,
    ambientColor: '#e0f0ff',
    ambientIntensity: 0.65,
    hemiSky: '#7abfff',
    hemiGround: '#4a5d42',
    hemiIntensity: 0.85,
    groundColor: '#567846',
    roadTint: '#30363f',
    streetLightsOn: false,
    nightFactor: 0.0,
    sunPos: [85, 130, -210]
  },
  {
    id: 'sunset',
    label: 'Sunset Canyon',
    skyTop: '#1c2b59',
    skyMid: '#b55464',
    skyHorizon: '#ffb668',
    fogColor: '#e09166',
    fogNear: 210,
    fogFar: 590,
    sunColor: '#ffcb8c',
    sunIntensity: 2.5,
    ambientColor: '#ffd4b0',
    ambientIntensity: 0.56,
    hemiSky: '#f49773',
    hemiGround: '#4c3224',
    hemiIntensity: 0.72,
    groundColor: '#8c5539',
    roadTint: '#2b2f38',
    streetLightsOn: true,
    nightFactor: 0.4,
    sunPos: [16, 36, -240]
  },
  {
    id: 'night',
    label: 'Midnight Express',
    skyTop: '#050b16',
    skyMid: '#0d1c34',
    skyHorizon: '#1d3456',
    fogColor: '#122138',
    fogNear: 185,
    fogFar: 560,
    sunColor: '#90bcf7',
    sunIntensity: 1.05,
    ambientColor: '#4c6799',
    ambientIntensity: 0.58,
    hemiSky: '#355891',
    hemiGround: '#141c2c',
    hemiIntensity: 0.52,
    groundColor: '#151c28',
    roadTint: '#1f242f',
    streetLightsOn: true,
    nightFactor: 1.0,
    sunPos: [-65, 95, -210]
  }
];

export const TRAFFIC_TYPES = [
  { id: 'sedan',   width: 1.92, height: 1.44, length: 4.5,  minSpeed: 74, maxSpeed: 102, weight: 28 },
  { id: 'hatch',   width: 1.84, height: 1.46, length: 3.9,  minSpeed: 70, maxSpeed: 96,  weight: 18 },
  { id: 'coupe',   width: 1.98, height: 1.30, length: 4.4,  minSpeed: 98, maxSpeed: 132, weight: 12 },
  { id: 'suv',     width: 2.08, height: 1.78, length: 4.75, minSpeed: 78, maxSpeed: 108, weight: 16 },
  { id: 'van',     width: 2.12, height: 2.18, length: 5.2,  minSpeed: 68, maxSpeed: 92,  weight: 10 },
  { id: 'truck',   width: 2.48, height: 3.35, length: 8.8,  minSpeed: 60, maxSpeed: 78,  weight: 9  },
  { id: 'bus',     width: 2.52, height: 3.15, length: 10.6, minSpeed: 58, maxSpeed: 74,  weight: 5  },
  { id: 'police',  width: 1.98, height: 1.50, length: 4.65, minSpeed: 92, maxSpeed: 126, weight: 5  }
];

export const TRAFFIC_COLORS = [
  '#e2e8f0', '#cbd5e1', '#64748b', '#1e293b',
  '#b91c1c', '#d97706', '#1d4ed8', '#047857',
  '#94a3b8', '#f59e0b', '#334155', '#0284c7'
];

export const STORAGE_KEY = 'highway_racer_pro_3d_v1';
