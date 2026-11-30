// Blacktide — ships. One clear job: how a ship sails, turns, fires and
// sinks. The player's ship, the enemy sloops and the duel's second ship are
// all the same class; only the helm differs.

import { SHIP, WORLD, TRADE } from './config.js';

let nextId = 1;

export class Ship {
  constructor(opts) {
    this.id = nextId++;
    this.x = opts.x; this.y = opts.y;
    this.angle = opts.angle ?? -Math.PI / 2;  // bow direction
    this.speed = 0;
    this.sailTrim = 0;        // 0 furled .. 1 full sail
    this.hull = opts.hull;
    this.maxHull = opts.hull;
    this.crew = opts.crew;
    this.maxCrew = opts.crew;
    this.cargoCrates = 0;     // spice aboard (player only; main.js keeps it current)
    this.name = opts.name;
    this.captain = opts.captain ?? '';
    this.sailColor = opts.sailColor ?? '#e8dcc0';
    this.flagColor = opts.flagColor ?? '#c0392b';
    this.isPlayer = !!opts.isPlayer;
    this.isEnemy = !!opts.isEnemy;
    this.balls = opts.balls ?? Infinity;
    this.reload = 0;
    this.reloadMax = SHIP.reloadSeconds;
    this.morale = opts.morale ?? 80;
    this.alive = true;
    this.sinkTimer = 0;
    this.shake = 0;
    this.wake = [];
    this.ai = opts.ai ?? null;   // 'hunter' for enemy captains
    this.aiTimer = 0;
    this.fireFlash = 0;
    this.score = 0;
  }

  get bowX() { return this.x + Math.cos(this.angle) * 34; }
  get bowY() { return this.y + Math.sin(this.angle) * 34; }

  windFactor(world) {
    // Sailing with the wind is fast; straight into it, the ship barely moves.
    const diff = Math.abs(((this.angle - world.windAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const withWind = Math.cos(diff);   // 1 with the wind, -1 against it
    return 0.35 + 0.65 * ((withWind + 1) / 2);
  }

  update(dt, helm, world) {
    if (!this.alive) {
      if (this.sinkTimer > 0) this.sinkTimer -= dt;
      return;
    }
    this.reload = Math.max(0, this.reload - dt);
    this.fireFlash = Math.max(0, this.fireFlash - dt * 4);
    this.shake = Math.max(0, this.shake - dt * 6);
    // Rudder only bites while the ship has way on.
    const way = Math.min(1, Math.abs(this.speed) / 60 + 0.25);
    this.angle += helm.rudder * SHIP.turnRate * way * dt * (this.speed < 0 ? -1 : 1);
    // A laden ship is a slow ship: every spice crate in the hold costs
    // top speed, so cargo is weighed against speed on every course.
    const cargoFactor = 1 - TRADE.cargoDragPerCrate * (this.cargoCrates || 0);
    const target = helm.sail * SHIP.maxSpeed * this.windFactor(world) * world.windStrength * cargoFactor;
    const accel = target > this.speed ? SHIP.accel : SHIP.accel * 1.6;
    this.speed += Math.max(-accel * dt, Math.min(accel * dt, target - this.speed));
    this.speed *= Math.max(0, 1 - SHIP.drag * dt * 0.4);
    const nx = this.x + Math.cos(this.angle) * this.speed * dt;
    const ny = this.y + Math.sin(this.angle) * this.speed * dt;
    // Islands and rocks stop a ship dead and cost hull.
    if (world.onLand(nx, ny, 6)) {
      this.speed *= -0.25;
      this.damage(2, 'rocks');
    } else if (world.hitRock(nx, ny, 22)) {
      this.speed *= -0.3;
      this.damage(4, 'rocks');
    } else {
      this.x = Math.max(40, Math.min(WORLD.width - 40, nx));
      this.y = Math.max(40, Math.min(WORLD.height - 40, ny));
    }
    // Whirlpool drags a careless captain under.
    const wd = Math.hypot(this.x - world.whirlpool.x, this.y - world.whirlpool.y);
    if (wd < world.whirlpool.r + 60) {
      const pull = (1 - wd / (world.whirlpool.r + 60)) * 60 * dt;
      this.x += (world.whirlpool.x - this.x) / wd * pull;
      this.y += (world.whirlpool.y - this.y) / wd * pull;
      if (wd < world.whirlpool.r * 0.5) this.damage(8 * dt, 'whirlpool');
    }
    // Wake foam, for the renderer's trail.
    this.wake.push({ x: this.x - Math.cos(this.angle) * 30, y: this.y - Math.sin(this.angle) * 30, life: 0.9 });
    if (this.wake.length > 26) this.wake.shift();
    for (const w of this.wake) w.life -= dt;
    this.wake = this.wake.filter((w) => w.life > 0);
  }

  damage(amount, cause) {
    if (!this.alive) return 0;
    this.hull -= amount;
    this.shake = 1;
    if (this.hull <= 0) {
      this.hull = 0;
      this.alive = false;
      this.sinkTimer = 2.2;
    }
    return amount;
  }

  canFire() { return this.alive && this.reload <= 0 && this.balls > 0; }

  fire(aimAngle) {
    if (!this.canFire()) return null;
    // Guns are loaded by hands: a full crew reloads fast, a crew thinned
    // by battle loads slowly — crew trades directly against guns.
    const crewFrac = this.maxCrew > 0 ? Math.max(0, this.crew) / this.maxCrew : 1;
    const crewScale = 1.3 - 0.6 * crewFrac;
    this.reload = this.reloadMax * crewScale * (this.morale >= 50 ? 1 : 1.35);
    this.reloadTotal = this.reload;   // the renderer reads the ring off this
    if (this.balls !== Infinity) this.balls--;
    this.fireFlash = 1;
    return {
      x: this.x, y: this.y,
      angle: aimAngle,
      speed: SHIP.ballSpeed,
      range: SHIP.cannonRange,
      damage: SHIP.cannonDamage,
      from: this,
    };
  }

  // Enemy helm: chase the prey, keep a broadside distance, fire on the turn.
  hunterHelm(dt, prey, world, rng) {
    this.aiTimer -= dt;
    if (this.aiTimer <= 0) {
      this.aiTimer = 0.5 + rng() * 0.5;
      const dx = prey.x - this.x, dy = prey.y - this.y;
      const dist = Math.hypot(dx, dy);
      const toPrey = Math.atan2(dy, dx);
      // Broadside: the guns point sideways, so sail to keep the prey abeam.
      const want = dist > 380 ? toPrey : toPrey + Math.PI / 2 * (this.id % 2 ? 1 : -1);
      let diff = ((want - this.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this._helm = {
        sail: dist > 500 ? 1 : 0.7,
        rudder: Math.abs(diff) < 0.15 ? 0 : (diff > 0 ? 1 : -1),
        fire: false,
      };
      // Fire when the prey sits inside the broadside arc.
      const rel = ((Math.atan2(dy, dx) - this.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const abeam = Math.abs(Math.abs(rel) - Math.PI / 2) < SHIP.cannonArc / 2 + 0.25;
      if (abeam && dist < SHIP.cannonRange && this.canFire()) {
        this._helm.fire = true;
        this._aim = Math.atan2(dy, dx);
      }
    }
    return this._helm ?? { sail: 0.7, rudder: 0, fire: false };
  }

  get aimAngle() { return this._aim ?? this.angle; }
}
