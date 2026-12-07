// Starlight Expedition — tuning, names and fiction in one place.
// Everything here is original: the Veil Reach, the survey vessel Kestrel,
// and the seven systems the player charts are invented for this game.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 5600;
export const WORLD_H = 3800;
export const STEP = 1 / 60;
export const BEST_KEY = 'starlight-expedition-best';
export const SHIP_NAME = 'SSV Kestrel';
export const REGION_NAME = 'the Veil Reach';

// Ship handling: thrust you can feel, drift you have to plan around.
export const SHIP_THRUST = 300;      // acceleration while thrusting, units/s^2
export const SHIP_MAX_SPEED = 430;    // soft cap, units/s
export const SHIP_DRAG = 0.10;        // gentle drag so a cut engine still glides
export const SHIP_TURN = 7.5;         // radians/s the nose chases the thrust direction
export const SHIP_RADIUS = 14;
export const FUEL_BURN_THRUST = 3.5;  // fuel per second under thrust
export const FUEL_BURN_IDLE = 0.25;   // life support, per second
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const SCAN_FUEL_COST = 2;
export const SCAN_RANGE = 170;        // must be this close to a planet to scan it
export const SCAN_TIME = 1.4;         // seconds a scan takes
export const DOCK_RANGE = 90;         // distance to a station that counts as docked
export const STAR_HEAT_RANGE = 130;   // closer than this to a star, the hull cooks
export const ASTEROID_HIT_DAMAGE = 12;

// The survey: seven systems, one beacon world each. Chart all seven, then
// bring the survey home to Meridian Gate to win.
export const SYSTEMS_TO_CHART = 7;
export const ARTIFACTS_TOTAL = 3;
export const CRYSTAL_FUEL = 15;       // fuel a Helium-3 pod restores
export const CRYSTAL_SALVAGE = 8;     // salvage a pod is worth
export const SCAN_SALVAGE = 40;       // salvage a first chart of a world pays
export const ARTIFACT_SALVAGE = 60;
export const CHART_SCORE = 100;
export const ARTIFACT_SCORE = 150;
export const WIN_BONUS_PER_FUEL = 2;  // victory bonus per fuel unit left

// The seven systems of the Veil Reach: position, star colour, and the worlds
// that orbit it. `beacon` marks the world whose scan charts the system.
export const SYSTEM_DEFS = [
  {
    name: 'Meridian', star: { color: '#ffd27a', radius: 46 },
    x: 700, y: 1900,
    worlds: [
      { name: 'Pyrrhos', kind: 'ember', color: '#e8632c', radius: 26, orbit: 240, speed: 0.020, angle: 0.6, beacon: true, blurb: 'Ember world, rivers of cooling basalt' },
      { name: 'Tess', kind: 'rocky', color: '#9a8f7a', radius: 16, orbit: 380, speed: 0.013, angle: 2.4, beacon: false, blurb: 'Dust plains and old impact glass' },
    ],
    station: true, // Meridian Gate, home port and refuel dock
  },
  {
    name: 'Alderfen', star: { color: '#ffb3c8', radius: 38 },
    x: 1750, y: 1050,
    worlds: [
      { name: 'Vireo', kind: 'jungle', color: '#3fae6a', radius: 24, orbit: 220, speed: 0.024, angle: 1.9, beacon: true, blurb: 'Canopy world, chlorophyll seas' },
      { name: 'Moth', kind: 'rocky', color: '#8d7fa8', radius: 13, orbit: 340, speed: 0.016, angle: 4.1, beacon: false, blurb: 'Tidally locked, one long dusk' },
    ],
    asteroids: { count: 14, orbit: 470, spread: 60 },
  },
  {
    name: 'Kessig Deep', star: { color: '#8fb8ff', radius: 42 },
    x: 2900, y: 2100,
    worlds: [
      { name: 'Nadir', kind: 'ocean', color: '#2f7fd0', radius: 27, orbit: 250, speed: 0.018, angle: 3.3, beacon: true, blurb: 'One ocean, no shore' },
      { name: 'Holloway', kind: 'ice', color: '#bfe6f2', radius: 18, orbit: 390, speed: 0.012, angle: 0.2, beacon: false, blurb: 'Ice caves that sing in the wind' },
      { name: 'Gallowglass', kind: 'gas', color: '#c98a4b', radius: 34, orbit: 520, speed: 0.008, angle: 5.0, beacon: false, blurb: 'Banded giant, storms wider than worlds' },
    ],
    asteroids: { count: 10, orbit: 610, spread: 50 },
  },
  {
    name: 'The Choir', star: { color: '#c9a7ff', radius: 36 },
    x: 4000, y: 950,
    worlds: [
      { name: 'Canticle', kind: 'crystal', color: '#7fe3d0', radius: 22, orbit: 230, speed: 0.022, angle: 5.5, beacon: true, blurb: 'Crystal spires that chime in starlight' },
      { name: 'Antiphon', kind: 'rocky', color: '#a89a6a', radius: 15, orbit: 360, speed: 0.014, angle: 1.1, beacon: false, blurb: 'Twin ridges, perfect echoes' },
    ],
    station: true, // Wayfarer Anchorage, the mid-reach refuel dock
  },
  {
    name: 'Emberwake', star: { color: '#ff9a5c', radius: 48 },
    x: 4900, y: 2050,
    worlds: [
      { name: 'Cinder', kind: 'ember', color: '#d84a1e', radius: 25, orbit: 260, speed: 0.019, angle: 2.8, beacon: true, blurb: 'Volcanic ash, harvestable heat' },
      { name: 'Soot', kind: 'rocky', color: '#6e6258', radius: 14, orbit: 400, speed: 0.011, angle: 0.9, beacon: false, blurb: 'Coal-dark, faintly warm' },
    ],
    asteroids: { count: 18, orbit: 500, spread: 70 },
  },
  {
    name: 'Thessaly', star: { color: '#ffe9a8', radius: 40 },
    x: 1900, y: 3050,
    worlds: [
      { name: 'Halcyon', kind: 'ocean', color: '#35b5a8', radius: 26, orbit: 240, speed: 0.021, angle: 4.4, beacon: true, blurb: 'Shallow turquoise seas, reef continents' },
      { name: 'Brine', kind: 'ice', color: '#9fd8e8', radius: 17, orbit: 370, speed: 0.013, angle: 2.0, beacon: false, blurb: 'Salt flats under a thin sky' },
    ],
  },
  {
    name: 'The Long Dark', star: { color: '#aab6ff', radius: 34 },
    x: 4300, y: 3200,
    worlds: [
      { name: 'Eventide', kind: 'ice', color: '#dfe9ff', radius: 23, orbit: 230, speed: 0.023, angle: 0.4, beacon: true, blurb: 'Aurora skies at the edge of the Reach' },
      { name: 'Gloam', kind: 'gas', color: '#7d6aa8', radius: 32, orbit: 380, speed: 0.010, angle: 3.0, beacon: false, blurb: 'Violet giant, slow lightning' },
    ],
    asteroids: { count: 12, orbit: 480, spread: 55 },
  },
];

// The three lost relics of the First Cartographers, hidden far from the lanes.
export const ARTIFACT_DEFS = [
  { name: 'Astrolabe of the First Cartographers', x: 950, y: 620, hint: 'a glint north of Meridian' },
  { name: 'The Silent Orrery', x: 3350, y: 2950, hint: 'something patient between Kessig Deep and Thessaly' },
  { name: 'Star-Chart of Unmade Roads', x: 5200, y: 1150, hint: 'a cold light east of the Choir' },
];
