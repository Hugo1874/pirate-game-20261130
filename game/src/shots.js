// Blacktide — staged scenes for screenshots. One clear job: put the game in
// a photogenic state for each screenshot the entry hands in. These scenes
// are the game's own code rendering its own state; nothing here is drawn by
// hand outside the game. Run with `?shot=start|battle|treasure|victory`.

import { SHIP, ECONOMY, WIN } from './config.js';

export function stageShot(game, name, ui) {
  const g = game;
  const player = g.player;
  const enemy = g.enemies.find((e) => e.alive) ?? g.enemies[0];

  if (name === 'start') {
    // Title over a charted sea: the Gilded Gull at anchor, a sail on the
    // horizon, the crew panel already filled in. The camera sits left of the
    // ship so she shows beside the title card, not behind it.
    ui.showTitle();
    ui.renderer.cameraOffset = { x: 340, y: 0 };    if (enemy) {
      enemy.x = player.x + 1050;
      enemy.y = player.y - 420;
    }
    return;
  }

  if (name === 'battle') {
    document.getElementById('overlay').innerHTML = '';
    g.state = 'playing';
    player.x = 1900; player.y = 1300; player.angle = -Math.PI / 2; player.speed = 120;
    player.hull = 82; player.morale = 78;
    g.gold = 340; g.sunk = 1; g.score = 420; g.mapPieces = 1;
    player.balls = 28; g.rum = 4; g.spice = 2;
    if (enemy) {
      enemy.x = player.x + 330; enemy.y = player.y + 60;
      enemy.angle = Math.PI / 2 + 0.4;
      enemy.hull = 34; enemy.speed = 90;
    }
    const second = g.enemies[1];
    if (second) { second.x = player.x + 1500; second.y = player.y - 900; }
    // The aim sits on the enemy, so the arc on the water points at her.
    g.aimAngle = Math.atan2(enemy.y - player.y, enemy.x - player.x);
    // Two cannonballs already flying down the arc.
    const fireAngle = player.angle + Math.PI / 2;
    for (const t of [120, 240]) {
      g.balls.push({
        x: player.x + Math.cos(fireAngle) * t,
        y: player.y + Math.sin(fireAngle) * t,
        angle: fireAngle, speed: SHIP.ballSpeed, range: SHIP.cannonRange,
        travelled: t, damage: SHIP.cannonDamage, from: player,
      });
    }
    g.particles.push(
      { kind: 'smoke', x: player.x + 30, y: player.y, size: 14, life: 1.0, max: 1.4 },
      { kind: 'smoke', x: player.x + 44, y: player.y + 12, size: 10, life: 0.8, max: 1.4 },
      { kind: 'fire', x: enemy.x - 20, y: enemy.y + 10, size: 9, life: 0.9, max: 1.4 },
      { kind: 'splash', x: enemy.x + 60, y: enemy.y - 40, size: 12, life: 0.7, max: 1.4 },
    );
    ui.updateHud();
    return;
  }

  if (name === 'treasure') {
    // The map is whole, the X is under the bow, the crew is ready to dig.
    document.getElementById('overlay').innerHTML = '';
    g.state = 'playing';
    g.mapPieces = WIN.mapPieces;
    g.gold = 640; g.sunk = 2; g.score = 890; g.spice = 4;
    player.balls = 22; g.rum = 3;
    player.x = g.world.treasureX.x + 10;
    player.y = g.world.treasureX.y + 235;
    player.angle = -Math.PI / 2 + 0.5;
    player.speed = 40;
    if (enemy) { enemy.x = player.x - 800; enemy.y = player.y + 500; }
    g.aimAngle = Math.atan2(g.world.treasureX.y - player.y, g.world.treasureX.x - player.x);
    g.particles.push(
      { kind: 'gold', text: '+150 gold', x: player.x + 90, y: player.y - 110, size: 0, life: 1.4, max: 1.4 },
      { kind: 'gold', text: 'Map piece 3 of 3!', x: player.x, y: player.y - 140, size: 0, life: 1.4, max: 1.4 },
    );
    const toastEl = document.getElementById('toast');
    toastEl.textContent = 'The map is whole! Dig at the X (E).';
    toastEl.style.display = 'block';
    ui.updateHud();
    return;
  }

  if (name === 'victory') {
    // The chest is open on Treasure Isle and the crew counts its gold.
    document.getElementById('overlay').innerHTML = '';
    g.state = 'victory';
    g.mapPieces = WIN.mapPieces;
    g.gold = 1140; g.sunk = 3; g.score = 1650;
    player.x = g.world.treasureX.x - 100;
    player.y = g.world.treasureX.y + 200;
    player.angle = -Math.PI / 2;
    player.speed = 0;
    ui.renderer.cameraOffset = { x: 340, y: 0 };
    g.particles.push(
      { kind: 'gold', text: '+500 gold', x: player.x + 40, y: player.y - 70, size: 0, life: 1.4, max: 1.4 },
    );
    ui.showEnd(true, 'The chest is yours — 500 gold and the Coral Sea at your feet!');
    ui.updateHud();
    return;
  }

  // Unknown shot: fall back to the title.
  ui.showTitle();
}
