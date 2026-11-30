// Blacktide — the charted sea. One clear job: the world itself. Islands,
// rocks, the whirlpool, the wind, drifting barrels and the treasure X are
// all placed here, from a seed, and never move unless the game moves them.

import { WORLD, NAMES, COLORS } from './config.js';
import { mulberry32, range, pick } from './random.js';
import { PORTS } from './ports.js';

export class World {
  constructor(seed) {
    this.rng = mulberry32(seed);
    this.windAngle = -Math.PI / 2;       // blowing from the north at first
    this.windStrength = 1;
    this.windTimer = 0;
    this.islands = [];
    this.rocks = [];
    this.barrels = [];
    this.chests = [];
    this.whirlpool = { x: WORLD.width * 0.72, y: WORLD.height * 0.68, r: 120 };
    this.treasureX = { x: WORLD.width * 0.82, y: WORLD.height * 0.22 };
    this.buildIslands();
    this.buildRocks();
    this.buildPickups();
  }

  buildIslands() {
    // Treasure Isle first: the big one, top-right, where the X is buried.
    this.islands.push(this.makeIsland(this.treasureX.x, this.treasureX.y, 190, 'Treasure Isle', true));
    const spots = [
      [0.16, 0.20, 130], [0.38, 0.78, 150], [0.58, 0.30, 110],
      [0.30, 0.52, 90], [0.86, 0.60, 120], [0.12, 0.82, 95],
    ];
    // Island names are drawn without replacement: a chart that names two
    // islands alike is a chart no captain trusts.
    const namePool = NAMES.islands.filter((n) => n !== 'Treasure Isle');
    for (const [fx, fy, r] of spots) {
      const idx = Math.floor(this.rng() * namePool.length);
      const name = namePool.splice(idx, 1)[0] ?? 'Unnamed Shoal';
      this.islands.push(this.makeIsland(WORLD.width * fx, WORLD.height * fy, r, name, false));
    }
    // Three of the harbour islands hold free ports (see ports.js): the
    // island after Treasure Isle in this list is spots[0], and so on.
    for (const port of PORTS) {
      const island = this.islands[port.islandSpot + 1];
      if (island) island.port = { ...port, island };
    }
  }

  makeIsland(x, y, r, name, treasure) {
    const bumps = [];
    const n = 9;
    for (let i = 0; i < n; i++) bumps.push(range(this.rng, 0.78, 1.22));
    const palms = [];
    const count = Math.floor(range(this.rng, 3, 6));
    for (let i = 0; i < count; i++) {
      palms.push({ a: this.rng() * Math.PI * 2, d: range(this.rng, 0.1, 0.55) * r });
    }
    return { x, y, r, name, treasure, bumps, palms };
  }

  buildRocks() {
    for (let i = 0; i < 26; i++) {
      let x, y, ok = false, tries = 0;
      while (!ok && tries++ < 40) {
        x = range(this.rng, 120, WORLD.width - 120);
        y = range(this.rng, 120, WORLD.height - 120);
        ok = this.islands.every((is) => Math.hypot(x - is.x, y - is.y) > is.r + 90);
      }
      this.rocks.push({ x, y, r: range(this.rng, 14, 30), bumps: [1, 0.8, 1.1, 0.9] });
    }
  }

  buildPickups() {
    for (let i = 0; i < 14; i++) {
      this.barrels.push(this.spawnBarrel());
    }
    // Three floating chests: each holds a map piece.
    for (let i = 0; i < 3; i++) {
      this.chests.push({
        x: range(this.rng, 300, WORLD.width - 300),
        y: range(this.rng, 300, WORLD.height - 300),
        taken: false, bob: this.rng() * Math.PI * 2,
      });
    }
  }

  spawnBarrel() {
    let x, y, ok = false, tries = 0;
    while (!ok && tries++ < 40) {
      x = range(this.rng, 150, WORLD.width - 150);
      y = range(this.rng, 150, WORLD.height - 150);
      ok = this.islands.every((is) => Math.hypot(x - is.x, y - is.y) > is.r + 60);
    }
    const kinds = ['gold', 'gold', 'balls', 'rum', 'spice'];
    return { x, y, kind: pick(this.rng, kinds), bob: this.rng() * Math.PI * 2, drift: range(this.rng, -6, 6) };
  }

  update(dt) {
    // The wind slowly veers, so no course stays perfect for long.
    this.windTimer += dt;
    if (this.windTimer > 14) {
      this.windTimer = 0;
      this.windAngle += range(this.rng, -0.5, 0.5);
      this.windStrength = range(this.rng, 0.7, 1.3);
    }
    for (const b of this.barrels) {
      b.x += b.drift * dt;
      b.bob += dt * 2;
      if (b.x < 80) b.x = 80; if (b.x > WORLD.width - 80) b.x = WORLD.width - 80;
    }
    for (const c of this.chests) c.bob += dt * 1.5;
  }

  windLabel() {
    const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
    // windAngle is the direction the wind blows TOWARD; label where it comes FROM.
    const from = (this.windAngle + Math.PI + Math.PI / 8) % (Math.PI * 2);
    const idx = Math.floor(from / (Math.PI / 4)) % 8;
    const strength = this.windStrength > 1.15 ? 'Strong breeze' : this.windStrength < 0.85 ? 'Light airs' : 'Breeze';
    return `${strength} from the ${dirs[idx]}`;
  }

  onLand(x, y, margin = 0) {
    return this.islands.some((is) => Math.hypot(x - is.x, y - is.y) < is.r * 0.82 + margin);
  }

  hitRock(x, y, r) {
    return this.rocks.find((rk) => Math.hypot(x - rk.x, y - rk.y) < rk.r + r);
  }

  nearTreasureX(x, y) {
    return Math.hypot(x - this.treasureX.x, y - this.treasureX.y) < 150;
  }

  chartDepth(x, y) {
    // Shallow water rings the islands: the chart shows it as pale blue.
    let shallow = 0;
    for (const is of this.islands) {
      const d = Math.hypot(x - is.x, y - is.y);
      if (d < is.r * 1.6) shallow = Math.max(shallow, 1 - (d - is.r) / (is.r * 0.6));
    }
    return Math.min(1, Math.max(0, shallow));
  }

  get colors() { return COLORS; }
}
