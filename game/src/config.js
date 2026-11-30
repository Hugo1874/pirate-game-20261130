// Blacktide — tuning, names and constants. One clear job: every number the
// game balances on lives here, so a tweak never means hunting through code.

export const WORLD = {
  width: 3840,          // charted sea, in world units (the camera follows the ship)
  height: 2560,
  viewWidth: 1280,      // canvas size
  viewHeight: 800,
};

export const SHIP = {
  playerHull: 100,
  playerCrew: 24,
  playerBalls: 40,
  playerRum: 6,
  enemyHull: 55,
  enemyCrew: 14,
  maxSpeed: 210,        // world units per second at full sail
  turnRate: 1.9,        // radians per second at full rudder
  accel: 90,
  drag: 0.55,
  cannonRange: 430,     // the arc drawn on the water
  cannonArc: 1.15,      // radians of broadside spread, each side
  cannonDamage: 16,
  reloadSeconds: 1.6,
  ballSpeed: 520,
};

export const ECONOMY = {
  startGold: 50,
  sinkGold: 120,        // gold looted from a sunk enemy
  sinkScore: 250,
  barrelGold: 25,
  chestGold: 150,
  spiceValue: 40,
  winGold: 1000,        // gold that wins the game by wealth, alternate ending
  rumMorale: 25,        // morale restored by one rum ration
  rumCrewHeal: 2,
};

export const NAMES = {
  playerShip: 'The Gilded Gull',
  playerCaptain: 'Captain Mara Quinn',
  enemies: [
    { ship: 'The Barnacle', captain: 'Captain Rourke', sail: '#20242a' },
    { ship: 'The Widow\'s Wail', captain: 'Captain Inez Voss', sail: '#3a1d24' },
    { ship: 'The Salt Hound', captain: 'Captain Bram Tallow', sail: '#24382a' },
    { ship: 'The Drowned Choir', captain: 'Captain Anselm Grey', sail: '#2a2438' },
    { ship: 'The Copper Gull', captain: 'Captain Faye Okafor', sail: '#4a3418' },
  ],
  islands: ['Treasure Isle', 'Rum Cay', 'Widow Rock', 'Palm Shoal', 'Dead Man\'s Reef'],
};

export const WIN = {
  mapPieces: 3,         // pieces needed before the X on Treasure Isle can be dug
};

export const COLORS = {
  seaDeep: '#0e3a52',
  seaShallow: '#1b6b7a',
  chartLine: 'rgba(233, 214, 160, 0.16)',
  sand: '#d9c184',
  palm: '#2e7d4f',
  rock: '#5d5648',
  arc: 'rgba(255, 214, 90, 0.55)',
  arcFill: 'rgba(255, 214, 90, 0.10)',
  enemyArc: 'rgba(255, 90, 70, 0.35)',
};
