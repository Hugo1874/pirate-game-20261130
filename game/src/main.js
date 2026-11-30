// Blacktide — the captain's chair. One clear job: the game loop, the states
// (title, sailing, paused, victory, defeat), the rules that join the other
// files together, and the panel on the side of the screen.

import { WORLD, SHIP, ECONOMY, NAMES, WIN, TRADE } from './config.js';
import { mulberry32, hashSeed, pick } from './random.js';
import { World } from './world.js';
import { Ship } from './ships.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';
import { stageShot } from './shots.js';
import { portNear, tradeMenuLines, doTrade } from './ports.js';

const params = new URLSearchParams(location.search);
const seed = hashSeed(params.get('seed') ?? 'blacktide-1');
const shotName = params.get('shot');

const canvas = document.getElementById('sea');
const overlay = document.getElementById('overlay');
const toastEl = document.getElementById('toast');
const logEl = document.getElementById('log');

export const game = {
  mode: 'solo',           // 'solo' or 'duel'
  state: 'title',         // title | playing | paused | trading | victory | defeat
  port: null,             // the port whose harbour we ride in, while trading
  portToastFor: null,     // port name the "press T" hint last showed for
  world: null,
  player: null,
  duelShip: null,
  enemies: [],
  balls: [],
  particles: [],
  gold: ECONOMY.startGold,
  rum: SHIP.playerRum,
  spice: 0,
  mapPieces: 0,
  sunk: 0,
  score: 0,
  duelScore: [0, 0],
  aimAngle: 0,
  spawnTimer: 6,
  rng: mulberry32(seed),
  frozen: false,          // screenshot staging: render, do not simulate
  time: 0,
};

const input = new Input(canvas);
const renderer = new Renderer(canvas);

function log(msg, cls = '') {
  const div = document.createElement('div');
  if (cls) div.className = cls;
  div.textContent = msg;
  logEl.prepend(div);
  while (logEl.children.length > 6) logEl.lastChild.remove();
}

let toastTimer = null;
function toast(msg, ms = 2600) {
  toastEl.textContent = msg;
  toastEl.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, ms);
}

function newWorld() {
  game.world = new World(seed);
  game.enemies = [];
  game.balls = [];
  game.particles = [];
  game.gold = ECONOMY.startGold;
  game.rum = SHIP.playerRum;
  game.spice = 0;
  game.mapPieces = 0;
  game.sunk = 0;
  game.score = 0;
  game.duelScore = [0, 0];
  game.spawnTimer = 5;
  game.port = null;
  game.portToastFor = null;
  game.rng = mulberry32(seed);
  const px = WORLD.width * 0.45, py = WORLD.height * 0.55;
  game.player = new Ship({
    x: px, y: py, angle: -Math.PI / 2, hull: SHIP.playerHull, crew: SHIP.playerCrew,
    name: NAMES.playerShip, captain: NAMES.playerCaptain, isPlayer: true,
    balls: SHIP.playerBalls, sailColor: '#e8dcc0', flagColor: '#c0392b', morale: 80,
  });
  game.duelShip = null;
  if (game.mode === 'duel') {
    game.duelShip = new Ship({
      x: px + 500, y: py - 200, angle: Math.PI / 2, hull: SHIP.playerHull, crew: SHIP.playerCrew,
      name: 'The Black Wake', captain: 'Captain Two', isPlayer: false,
      balls: Infinity, sailColor: '#20242a', flagColor: '#111111', morale: 80,
    });
  }
  spawnEnemy(true);
  spawnEnemy(true);
  log(`Weigh anchor! ${NAMES.playerCaptain} takes the helm.`);
  log('Three map pieces lie in the Coral Sea. Find them, then dig at the X.');
}

function spawnEnemy(initial = false) {
  const used = new Set(game.enemies.map((e) => e.name));
  const def = NAMES.enemies.find((n) => !used.has(n.ship)) ?? pick(game.rng, NAMES.enemies);
  // Enemies arrive over the horizon: far from the player, at the world's edge.
  const edge = Math.floor(game.rng() * 4);
  const m = 160;
  let x, y;
  if (edge === 0) { x = game.rng() * WORLD.width; y = m; }
  else if (edge === 1) { x = game.rng() * WORLD.width; y = WORLD.height - m; }
  else if (edge === 2) { x = m; y = game.rng() * WORLD.height; }
  else { x = WORLD.width - m; y = game.rng() * WORLD.height; }
  if (!initial) {
    // Keep the arrival a sail on the horizon, not on top of the player.
    const d = Math.hypot(x - game.player.x, y - game.player.y);
    if (d < 700) { x = game.player.x + 900; y = game.player.y; }
  }
  const enemy = new Ship({
    x, y, angle: Math.atan2(game.player.y - y, game.player.x - x),
    hull: SHIP.enemyHull, crew: SHIP.enemyCrew, name: def.ship, captain: def.captain,
    isEnemy: true, ai: 'hunter', sailColor: def.sail, flagColor: '#111111', morale: 70,
  });
  game.enemies.push(enemy);
  if (!initial) log(`${def.ship} sighted on the horizon!`, 'bad');
  return enemy;
}

function addParticles(kind, x, y, n, text = '') {
  for (let i = 0; i < n; i++) {
    game.particles.push({
      kind, text,
      x: x + (game.rng() - 0.5) * 40, y: y + (game.rng() - 0.5) * 40,
      size: kind === 'gold' ? 0 : 6 + game.rng() * 10,
      life: kind === 'gold' ? 1.4 : 0.7 + game.rng() * 0.5,
      max: 1.4,
    });
  }
}

function fireShip(ship, aimAngle) {
  const ball = ship.fire(aimAngle);
  if (!ball) return;
  // Broadside: the shot leaves from the side nearest the aim.
  const side = Math.sin(aimAngle - ship.angle) >= 0 ? 1 : -1;
  const fireAngle = ship.angle + side * Math.PI / 2 + (game.rng() - 0.5) * 0.14;
  ball.angle = fireAngle;
  ball.x = ship.x + Math.cos(ship.angle + side * Math.PI / 2) * 24;
  ball.y = ship.y + Math.sin(ship.angle + side * Math.PI / 2) * 24;
  ball.travelled = 0;
  game.balls.push(ball);
  addParticles('smoke', ball.x, ball.y, 3);
  if (ship.isPlayer) { sfx.cannon(); renderer.shake = Math.min(1, renderer.shake + 0.45); }
  else sfx.enemyCannon();
}

function updatePlaying(dt) {
  const g = game;
  g.time += dt;
  g.world.update(dt);
  // The hold's weight rides on the player's ship (see ships.js).
  g.player.cargoCrates = g.spice;

  // A port on the bow: say so once, so trade is discovered by sailing.
  const port = portNear(g.world, g.player.x, g.player.y);
  if (port && g.portToastFor !== port.name) {
    g.portToastFor = port.name;
    toast(`⚓ ${port.name} — press T to trade.`, 3200);
  } else if (!port) g.portToastFor = null;

  // Aim: the mouse over the sea, or the nearest enemy when the mouse is idle.
  const mouse = input.mouse;
  if (mouse.inside) {
    const wx = mouse.x + renderer.camera.x, wy = mouse.y + renderer.camera.y;
    g.aimAngle = Math.atan2(wy - g.player.y, wx - g.player.x);
  } else if (g.enemies.some((e) => e.alive)) {
    const e = g.enemies.find((e) => e.alive);
    g.aimAngle = Math.atan2(e.y - g.player.y, e.x - g.player.x);
  }

  // Player helm.
  const helm = input.p1();
  g.player.update(dt, helm, g.world);
  if (helm.fire) fireShip(g.player, g.aimAngle);

  // Duel: the second captain sails with the arrow keys.
  if (g.mode === 'duel' && g.duelShip) {
    const h2 = input.p2();
    g.duelShip.update(dt, h2, g.world);
    if (h2.fire) {
      const aim = Math.atan2(g.player.y - g.duelShip.y, g.player.x - g.duelShip.x);
      fireShip(g.duelShip, aim);
    }
  }

  // Enemy captains hunt.
  for (const e of g.enemies) {
    if (!e.alive) continue;
    const prey = g.mode === 'duel' && g.duelShip && g.duelShip.alive && g.rng() < 0.5 ? g.duelShip : g.player;
    const h = e.hunterHelm(dt, prey, g.world, g.rng);
    e.update(dt, h, g.world);
    if (h.fire) fireShip(e, e.aimAngle);
  }

  // Cannonballs fly, splash, and hit.
  for (const b of [...g.balls]) {
    b.x += Math.cos(b.angle) * b.speed * dt;
    b.y += Math.sin(b.angle) * b.speed * dt;
    b.travelled += b.speed * dt;
    let dead = b.travelled > b.range;
    if (!dead) {
      for (const target of [g.player, g.duelShip, ...g.enemies]) {
        if (!target || !target.alive || target === b.from) continue;
        if (Math.hypot(b.x - target.x, b.y - target.y) < 36) {
          target.damage(b.damage, 'cannon');
          // A hit costs hands as well as hull: fewer crew, slower guns.
          if (target.crew > 0) target.crew = Math.max(0, target.crew - Math.round(b.damage / 8));
          addParticles('fire', b.x, b.y, 4);
          addParticles('smoke', b.x, b.y, 3);
          addParticles('hit', b.x, b.y - 18, 1, `-${b.damage}`);
          sfx.hit();
          if (target === g.player) { renderer.shake = Math.min(1, renderer.shake + 0.6); log('Hit! The hull shudders and hands are lost.', 'bad'); }
          if (!target.alive) onShipSunk(target, b.from);
          dead = true;
          break;
        }
      }
    }
    if (dead) {
      if (b.travelled > b.range) addParticles('splash', b.x, b.y, 2);
      g.balls.splice(g.balls.indexOf(b), 1);
    }
  }

  // Ships that collide scrape hulls.
  const ships = [g.player, g.duelShip, ...g.enemies].filter(Boolean);
  for (let i = 0; i < ships.length; i++) {
    for (let j = i + 1; j < ships.length; j++) {
      const a = ships[i], b = ships[j];
      if (!a.alive || !b.alive) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < 70 && d > 0.1) {
        const push = (70 - d) / 2;
        a.x -= dx / d * push; a.y -= dy / d * push;
        b.x += dx / d * push; b.y += dy / d * push;
        a.damage(3, 'collision'); b.damage(3, 'collision');
      }
    }
  }

  // Pickups: barrels and map chests.
  for (const barrel of [...g.world.barrels]) {
    if (Math.hypot(barrel.x - g.player.x, barrel.y - g.player.y) < 46) {
      collectBarrel(barrel);
      g.world.barrels.splice(g.world.barrels.indexOf(barrel), 1);
      g.world.barrels.push(g.world.spawnBarrel());
    }
  }
  for (const chest of g.world.chests) {
    if (!chest.taken && Math.hypot(chest.x - g.player.x, chest.y - g.player.y) < 52) {
      chest.taken = true;
      g.mapPieces++;
      g.gold += ECONOMY.chestGold;
      g.score += 150;
      addParticles('gold', chest.x, chest.y, 1, `+${ECONOMY.chestGold} gold`);
      sfx.coin();
      log(`Map piece ${g.mapPieces} of ${WIN.mapPieces}! The chart grows clearer.`, 'gold');
      if (g.mapPieces >= WIN.mapPieces) {
        toast('The map is whole! Sail to the X on Treasure Isle and dig (E).', 5000);
        log('All three pieces! Dig at the X on Treasure Isle.', 'good');
      }
    }
  }

  // Digging for the treasure.
  if (input.wasPressed('KeyE')) {
    if (g.mapPieces >= WIN.mapPieces && g.world.nearTreasureX(g.player.x, g.player.y)) {
      g.gold += 500;
      g.score += 1000;
      sfx.dig(); sfx.victory();
      endGame(true, 'The chest is yours — 500 gold and the Coral Sea at your feet!');
    } else if (g.world.nearTreasureX(g.player.x, g.player.y)) {
      toast(`The X is here, but the map is incomplete (${g.mapPieces}/${WIN.mapPieces} pieces).`);
    }
  }

  // Wealth wins too: a captain rich enough retires in glory.
  if (g.gold >= ECONOMY.winGold) endGame(true, 'A thousand gold! The crew retires rich — the sea is yours.');

  // Rum ration: morale and a little crew back.
  if (input.wasPressed('KeyR')) {
    if (g.rum > 0 && (g.player.morale < 100 || g.player.crew < SHIP.playerCrew)) {
      g.rum--;
      g.player.morale = Math.min(100, g.player.morale + ECONOMY.rumMorale);
      g.player.crew = Math.min(SHIP.playerCrew, g.player.crew + ECONOMY.rumCrewHeal);
      sfx.pickup();
      log('Rum ration shared. The crew sings again.', 'good');
    } else if (g.rum <= 0) toast('No rum left in the hold!');
  }

  // Enemy reinforcements keep the sea dangerous.
  g.spawnTimer -= dt;
  const aliveEnemies = g.enemies.filter((e) => e.alive).length;
  if (g.spawnTimer <= 0 && aliveEnemies < 3) {
    spawnEnemy();
    g.spawnTimer = 12 + g.rng() * 8;
  }
  g.enemies = g.enemies.filter((e) => e.alive || e.sinkTimer > 0);

  // Particles fade.
  for (const pt of g.particles) pt.life -= dt;
  g.particles = g.particles.filter((pt) => pt.life > 0);

  // Slow morale sag on a long, quiet voyage; battle keeps it honest.
  if (g.time % 20 < dt) g.player.morale = Math.max(40, g.player.morale - 1);

  // Defeat: the Gilded Gull goes down (solo only; a duel ship respawns).
  if (g.mode === 'solo' && !g.player.alive && g.state === 'playing') {
    endGame(false, 'The Gilded Gull goes down. The Coral Sea keeps its secrets… for now.');
  }
}

function onShipSunk(target, by) {
  const g = game;
  sfx.sink();
  addParticles('splash', target.x, target.y, 6);
  addParticles('smoke', target.x, target.y, 5);
  if (target.isEnemy) {
    g.sunk++;
    g.gold += ECONOMY.sinkGold;
    g.score += ECONOMY.sinkScore;
    addParticles('gold', target.x, target.y, 1, `+${ECONOMY.sinkGold} gold`);
    log(`${target.name} sinks! ${target.captain} strikes the colours. +${ECONOMY.sinkGold} gold.`, 'gold');
    if (g.rng() < 0.5) { g.player.balls += 10; log('Salvaged 10 cannonballs from the wreck.', 'good'); }
  } else if (g.mode === 'duel') {
    const winner = target === g.player ? 1 : 0;
    g.duelScore[winner]++;
    log(`${target.name} sinks! ${winner === 0 ? 'Red' : 'Black'} takes the round.`, 'gold');
    if (g.duelScore[winner] >= 3) {
      endGame(true, `${winner === 0 ? 'Captain Mara Quinn' : 'Captain Two'} takes the duel, ${g.duelScore[winner]} — ${g.duelScore[1 - winner]}!`);
    } else {
      setTimeout(() => { if (g.state === 'playing') respawnDuelShip(target); }, 1800);
    }
  }
}

function respawnDuelShip(ship) {
  ship.alive = true;
  ship.hull = ship.maxHull;
  ship.sinkTimer = 0;
  ship.speed = 0;
  ship.x = WORLD.width * (ship === game.player ? 0.45 : 0.55);
  ship.y = WORLD.height * 0.55;
}

function collectBarrel(barrel) {
  const g = game;
  sfx.pickup();
  if (barrel.kind === 'gold') { g.gold += ECONOMY.barrelGold; g.score += 25; log(`Fished up a barrel: +${ECONOMY.barrelGold} gold.`, 'gold'); }
  else if (barrel.kind === 'balls') { g.player.balls += 12; log('Fished up a powder barrel: +12 cannonballs.', 'good'); }
  else if (barrel.kind === 'rum') { g.rum += 2; log('Fished up a rum barrel: +2 rum.', 'good'); }
  else if (barrel.kind === 'spice') {
    if (g.spice >= TRADE.holdCap) { g.gold += ECONOMY.barrelGold; log('Hold full of spice — the crate is sold off for gold instead.', 'gold'); }
    else { g.spice++; g.score += ECONOMY.spiceValue; log(`Fished up a spice crate (${g.spice}/${TRADE.holdCap}). She sails a touch heavier.`, 'gold'); }
  }
}

function endGame(won, message) {
  game.state = won ? 'victory' : 'defeat';
  if (won) sfx.victory(); else sfx.defeat();
  showEnd(won, message);
}

function showEnd(won, message) {
  const g = game;
  overlay.innerHTML = `
    <div class="card">
      <h1>${won ? '🏴‍☠️ VICTORY!' : '⚓ THE SEA TAKES YOU'}</h1>
      <h2>${won ? 'The Coral Sea is yours, Captain.' : 'Davy Jones keeps the ledger.'}</h2>
      <p>${message}</p>
      <p class="big">Gold ${g.gold} · Ships sunk ${g.sunk} · Map ${g.mapPieces}/${WIN.mapPieces} · Score ${g.score}</p>
      <p class="small">Press <b>R</b> to set sail again, or <b>1</b> for a new solo voyage.</p>
    </div>`;
}

function showTitle() {
  game.state = 'title';
  overlay.innerHTML = `
    <div class="card">
      <h1>BLACKTIDE</h1>
      <h2>Captain of the Coral Sea</h2>
      <p>You are <b>Captain Mara Quinn</b> of <b>The Gilded Gull</b>. Three pieces of a
      treasure map drift in the Coral Sea, and rival captains hunt the same waters.
      Sink them, fish up their gold, piece the map together — then dig at the X on
      Treasure Isle. Or grow rich enough to retire: <b>1,000 gold</b> wins the sea.</p>
      <p class="big">Press <b>ENTER</b> — set sail alone &nbsp;·&nbsp; Press <b>2</b> — duel a friend</p>
      <p class="small">W/S sails · A/D rudder · Mouse aims the broadside · Click or Space fires ·
      E digs · R shares the rum · P pauses · M mutes</p>
      <p class="small">Three ports fly the gold ⚓ — spice is cheap at Port Saffron and dear at
      Dead Man's Chandlery. Press <b>T</b> in a harbour to trade: a full hold sails slower,
      and a thin crew loads the guns slower.</p>
      <p class="small">Mind the rocks, the whirlpool — and the sail on the horizon.</p>
    </div>`;
}

function showTrade() {
  const g = game;
  const port = g.port;
  if (!port) return;
  const rows = tradeMenuLines(g, port).map((r) => `
    <p style="text-align:left;${r.can ? '' : 'opacity:.45'}"><b>${r.key}</b> — ${r.label}
    <span style="float:right;color:#ffd76a">${r.price}</span></p>`).join('');
  overlay.innerHTML = `
    <div class="card">
      <h1 style="font-size:34px">⚓ ${port.name}</h1>
      <h2>${port.blurb}</h2>
      <p class="big">Your purse: ${g.gold} gold · Spice sells here at ${port.spiceSell} a crate</p>
      ${rows}
      <p class="small">A full hold sails slower; a thin crew loads slower. Buy and sell with <b>1–6</b> ·
      <b>T</b> or <b>Esc</b> puts back to sea.</p>
    </div>`;
}

function closeTrade() {
  game.state = 'playing';
  game.port = null;
  overlay.innerHTML = '';
}

function showPause() {
  overlay.innerHTML = `
    <div class="card">
      <h1>BECALMED</h1>
      <h2>The sea waits. The crew holds its breath.</h2>
      <p class="big">Press <b>P</b> to sail on.</p>
    </div>`;
}

function startGame(mode) {
  ensureAudio();
  game.mode = mode;
  overlay.innerHTML = '';
  newWorld();
  game.state = 'playing';
  updateHud();
}

function updateHud() {
  const g = game;
  const p = g.player;
  if (!p) return;
  const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  set('hullText', `${Math.max(0, Math.ceil(p.hull))} / ${p.maxHull}`);
  const hullFrac = Math.max(0, p.hull / p.maxHull);
  const hullBar = document.getElementById('hullBar');
  hullBar.style.width = `${hullFrac * 100}%`;
  hullBar.style.background = hullFrac > 0.5
    ? 'linear-gradient(90deg, #1e8449, #58d68d)'
    : hullFrac > 0.25 ? 'linear-gradient(90deg, #b7791f, #f0c94f)' : 'linear-gradient(90deg, #c0392b, #e74c3c)';
  set('crewText', `${Math.max(0, Math.ceil(p.crew))} souls`);
  const moraleWord = p.morale >= 75 ? 'Steady' : p.morale >= 55 ? 'Wavering' : 'Mutinous';
  set('moraleText', moraleWord);
  document.getElementById('moraleBar').style.width = `${p.morale}%`;
  set('goldText', `${g.gold}`);
  set('ballsText', `${p.balls === Infinity ? '∞' : p.balls}`);
  set('rumText', `${g.rum}`);
  set('spiceText', `${g.spice}`);
  set('mapText', `${g.mapPieces} / ${WIN.mapPieces}`);
  set('sunkText', `${g.sunk}`);
  set('scoreText', `${g.score}`);
  set('windText', g.world.windLabel());
  const arrow = document.getElementById('windArrow');
  arrow.style.transform = `rotate(${g.world.windAngle + Math.PI / 2}rad)`;
  // The captain's orders: the win condition, always on the panel, in
  // words that change as the voyage does.
  if (g.mode === 'duel') {
    set('objectiveText', `Sink the Black Wake three times to take the duel — Red ${g.duelScore[0]} · Black ${g.duelScore[1]}.`);
  } else if (g.mapPieces >= WIN.mapPieces) {
    set('objectiveText', 'The map is whole! Sail to the ✕ on Treasure Isle and dig (E) — or reach 1,000 gold.');
  } else {
    set('objectiveText', `Recover the treasure map: ${g.mapPieces}/${WIN.mapPieces} pieces. Gold chests adrift carry them — or reach 1,000 gold and retire rich.`);
  }
  set('goldGoalText', `${g.gold} / ${ECONOMY.winGold} gold`);
  renderer.drawMinimap(document.getElementById('minimap'), {
    world: g.world, player: g.player, duelShip: g.duelShip, enemies: g.enemies,
  });
}

// ---- main loop ----

let last = performance.now();
let hudTimer = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  if (game.frozen) {
    renderer.render({
      world: game.world, player: game.player, duelShip: game.duelShip,
      enemies: game.enemies, balls: game.balls, particles: game.particles,
      pickups: [...game.world.barrels, ...game.world.chests.filter((c) => !c.taken).map((c) => ({ ...c, kind: 'chest' }))],
      mode: game.mode, duelFocus: game.player, aimAngle: game.aimAngle, mouse: input.mouse,
    });
    return;
  }
  if (game.state === 'playing') updatePlaying(dt);
  hudTimer += dt;
  if (hudTimer > 0.12) { hudTimer = 0; updateHud(); }
  renderer.render({
    world: game.world, player: game.player, duelShip: game.duelShip,
    enemies: game.enemies, balls: game.balls, particles: game.particles,
    pickups: [...game.world.barrels, ...game.world.chests.filter((c) => !c.taken).map((c) => ({ ...c, kind: 'chest' }))],
    mode: game.mode, duelFocus: game.player, aimAngle: game.aimAngle, mouse: input.mouse,
  });
}

function handleKeys() {
  // In port, the number keys strike bargains and T / Esc puts to sea.
  if (game.state === 'trading') {
    if (input.wasPressed('KeyT') || input.wasPressed('Escape')) { closeTrade(); return; }
    for (const n of [1, 2, 3, 4, 5, 6]) {
      if (input.wasPressed(`Digit${n}`)) {
        const line = doTrade(game, game.port, String(n));
        if (line) { log(line, 'gold'); sfx.coin(); }
        showTrade();
        updateHud();
        return;
      }
    }
    return;
  }
  if (input.wasPressed('KeyT') && game.state === 'playing') {
    const port = portNear(game.world, game.player.x, game.player.y);
    if (port) {
      game.port = port;
      game.state = 'trading';
      showTrade();
      return;
    }
    toast('No port in reach — sail to an island flying the gold ⚓.');
  }
  if (input.wasPressed('Enter')) {
    ensureAudio();
    if (game.state === 'title') startGame('solo');
  }
  if (input.wasPressed('Digit1')) { if (game.state === 'title' || game.state === 'victory' || game.state === 'defeat') startGame('solo'); }
  if (input.wasPressed('Digit2')) { if (game.state === 'title' || game.state === 'victory' || game.state === 'defeat') startGame('duel'); }
  if (input.peek('KeyR') && (game.state === 'victory' || game.state === 'defeat')) {
    input.consume('KeyR');
    startGame(game.mode);
  }
  if (input.wasPressed('KeyP')) {
    if (game.state === 'playing') { game.state = 'paused'; showPause(); }
    else if (game.state === 'paused') { game.state = 'playing'; overlay.innerHTML = ''; }
  }
  if (input.wasPressed('KeyM')) {
    ensureAudio();
    const muted = toggleMute();
    toast(muted ? 'Sound off.' : 'Sound on.');
  }
}

setInterval(handleKeys, 50);

// ---- boot ----

newWorld();
if (shotName) {
  stageShot(game, shotName, { log, toast, showEnd, showTitle, showTrade, updateHud, renderer });
  game.frozen = true;
  updateHud();
  requestAnimationFrame(frame);
} else {
  showTitle();
  requestAnimationFrame(frame);
}
