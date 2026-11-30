// Blacktide — the painter. One clear job: everything the eye sees. The
// charted sea, the compass rose, the islands, the ships under sail, the
// cannon arc on the water and the spray are all drawn here, on one canvas.

import { WORLD, COLORS, SHIP } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camera = { x: 0, y: 0 };
    this.cameraOffset = { x: 0, y: 0 };
    this.time = 0;
    this.shake = 0;         // camera kick from cannon fire and hits, decays away
  }

  follow(ship) {
    const kick = this.shake * 12;
    const cx = ship.x - WORLD.viewWidth / 2 + (this.cameraOffset?.x ?? 0) + (Math.random() - 0.5) * kick;
    const cy = ship.y - WORLD.viewHeight / 2 + (this.cameraOffset?.y ?? 0) + (Math.random() - 0.5) * kick;
    this.camera.x = Math.max(0, Math.min(WORLD.width - WORLD.viewWidth, cx));
    this.camera.y = Math.max(0, Math.min(WORLD.height - WORLD.viewHeight, cy));
  }

  toScreen(x, y) {
    return { x: x - this.camera.x, y: y - this.camera.y };
  }

  render(state) {
    const { world, player, enemies, balls, particles, pickups, mode } = state;
    const ctx = this.ctx;
    this.time += 1 / 60;
    this.shake = Math.max(0, this.shake - 0.06);
    this.follow(mode === 'duel' ? state.duelFocus : player);
    ctx.save();
    this.drawSea(world);
    this.drawChart(world);
    this.drawWhirlpool(world);
    for (const is of world.islands) this.drawIsland(is);
    for (const rk of world.rocks) this.drawRock(rk);
    for (const p of pickups) this.drawPickup(p);
    this.drawTreasureX(world);
    for (const e of enemies) if (e.alive || e.sinkTimer > 0) this.drawShip(e, world);
    if (player) this.drawShip(player, world);
    if (state.duelShip) this.drawShip(state.duelShip, world);
    if (player && player.alive) this.drawCannonArc(player, state.aimAngle, world);
    for (const b of balls) this.drawBall(b);
    for (const pt of particles) this.drawParticle(pt);
    this.drawHorizonEnemies(state);
    this.drawCompass(world);
    this.drawReticle(state);
    ctx.restore();
  }

  drawReticle(state) {
    // A gold aim reticle at the mouse, so the broadside has a visible target.
    const mouse = state.mouse;
    if (!mouse || !mouse.inside || state.mode === 'title') return;
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 214, 90, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mouse.x - 18, mouse.y); ctx.lineTo(mouse.x - 7, mouse.y);
    ctx.moveTo(mouse.x + 7, mouse.y); ctx.lineTo(mouse.x + 18, mouse.y);
    ctx.moveTo(mouse.x, mouse.y - 18); ctx.lineTo(mouse.x, mouse.y - 7);
    ctx.moveTo(mouse.x, mouse.y + 7); ctx.lineTo(mouse.x, mouse.y + 18);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 214, 90, 0.9)';
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawSea(world) {
    const ctx = this.ctx;
    const cam = this.camera;
    // Depth-shaded sea with a slow swell.
    const g = ctx.createLinearGradient(0, 0, 0, WORLD.viewHeight);
    g.addColorStop(0, '#155e75');
    g.addColorStop(1, '#0c3547');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WORLD.viewWidth, WORLD.viewHeight);
    // Shallow rings around islands, read from the chart.
    ctx.save();
    for (const is of world.islands) {
      const s = this.toScreen(is.x, is.y);
      if (s.x < -is.r * 2 || s.y < -is.r * 2 || s.x > WORLD.viewWidth + is.r * 2 || s.y > WORLD.viewHeight + is.r * 2) continue;
      const rg = ctx.createRadialGradient(s.x, s.y, is.r * 0.7, s.x, s.y, is.r * 1.7);
      rg.addColorStop(0, 'rgba(64, 164, 150, 0.30)');
      rg.addColorStop(1, 'rgba(64, 164, 150, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(s.x, s.y, is.r * 1.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // Wave flecks.
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) {
      const wx = ((i * 397 + this.time * 12) % (WORLD.viewWidth + 120)) - 60;
      const wy = (i * 173) % WORLD.viewHeight;
      ctx.beginPath();
      ctx.moveTo(wx, wy + Math.sin(this.time + i) * 3);
      ctx.quadraticCurveTo(wx + 14, wy - 4 + Math.sin(this.time + i) * 3, wx + 28, wy + Math.sin(this.time + i) * 3);
      ctx.stroke();
    }
    void cam;
  }

  drawChart(world) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = COLORS.chartLine;
    ctx.lineWidth = 1;
    const step = 160;
    const x0 = -this.camera.x % step, y0 = -this.camera.y % step;
    ctx.beginPath();
    for (let x = x0; x < WORLD.viewWidth; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.viewHeight); }
    for (let y = y0; y < WORLD.viewHeight; y += step) { ctx.moveTo(0, y); ctx.lineTo(WORLD.viewWidth, y); }
    ctx.stroke();
    // Dotted trade route across the chart.
    ctx.strokeStyle = 'rgba(233, 214, 160, 0.30)';
    ctx.setLineDash([2, 10]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    const a = this.toScreen(200, 2200), b = this.toScreen(3600, 500);
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  drawCompass(world) {
    const ctx = this.ctx;
    const cx = 84, cy = 84;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(10, 22, 30, 0.55)';
    ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b98a2f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
    // Wind arrow: the wind blows TOWARD windAngle.
    ctx.save();
    ctx.rotate(world.windAngle + Math.PI / 2);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(10, 6); ctx.lineTo(0, -2); ctx.lineTo(-10, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#f3e6c8';
    ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -48); ctx.fillText('S', 0, 48);
    ctx.fillText('E', 48, 0); ctx.fillText('W', -48, 0);
    ctx.font = '11px Georgia, serif';
    ctx.fillText('WIND', 0, 26);
    ctx.restore();
  }

  drawIsland(is) {
    const ctx = this.ctx;
    const s = this.toScreen(is.x, is.y);
    if (s.x < -is.r * 2 || s.y < -is.r * 2 || s.x > WORLD.viewWidth + is.r * 2 || s.y > WORLD.viewHeight + is.r * 2) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    // Sand, lumpy like a real chart island.
    ctx.fillStyle = COLORS.sand;
    ctx.beginPath();
    for (let i = 0; i <= is.bumps.length; i++) {
      const a = (i / is.bumps.length) * Math.PI * 2;
      const r = is.r * is.bumps[i % is.bumps.length];
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#a8873f'; ctx.lineWidth = 2; ctx.stroke();
    // Grass heart.
    ctx.fillStyle = '#7ba05b';
    ctx.beginPath(); ctx.arc(0, 0, is.r * 0.55, 0, Math.PI * 2); ctx.fill();
    // Palms.
    for (const p of is.palms) {
      const px = Math.cos(p.a) * p.d, py = Math.sin(p.a) * p.d;
      ctx.strokeStyle = '#6b4a26'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 4, py - 14); ctx.stroke();
      ctx.strokeStyle = COLORS.palm; ctx.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        const fa = -Math.PI / 2 + (k - 2) * 0.5;
        ctx.beginPath(); ctx.moveTo(px + 4, py - 14);
        ctx.quadraticCurveTo(px + 4 + Math.cos(fa) * 12, py - 14 + Math.sin(fa) * 8, px + 4 + Math.cos(fa) * 18, py - 14 + Math.sin(fa) * 14);
        ctx.stroke();
      }
    }
    // Name on the chart.
    ctx.fillStyle = 'rgba(20, 16, 8, 0.85)';
    ctx.font = 'italic 14px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(is.name, 0, is.r + 18);
    // A port island wears its harbour openly: rooftops on the shore and a
    // gold anchor with the port's name, so trade is found by sailing, not
    // by reading a manual.
    if (is.port) {
      for (let h = 0; h < 3; h++) {
        const hx = -is.r * 0.45 + h * is.r * 0.4, hy = is.r * 0.42;
        ctx.fillStyle = '#e8dcc0';
        ctx.fillRect(hx - 9, hy - 8, 18, 12);
        ctx.fillStyle = '#8a3b2a';
        ctx.beginPath(); ctx.moveTo(hx - 11, hy - 8); ctx.lineTo(hx, hy - 17); ctx.lineTo(hx + 11, hy - 8); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 14px Georgia, serif';
      ctx.fillText(`⚓ ${is.port.name}`, 0, is.r + 38);
      ctx.fillStyle = 'rgba(20, 16, 8, 0.85)';
      ctx.font = 'italic 11px Georgia, serif';
      ctx.fillText('press T to trade', 0, is.r + 54);
    }
    ctx.restore();
  }

  drawRock(rk) {
    const ctx = this.ctx;
    const s = this.toScreen(rk.x, rk.y);
    if (s.x < -60 || s.y < -60 || s.x > WORLD.viewWidth + 60 || s.y > WORLD.viewHeight + 60) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = COLORS.rock;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const r = rk.r * rk.bumps[i % 4];
      const px = Math.cos(a) * r, py = Math.sin(a) * r * 0.8;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    // Breakers around it.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(0, 0, rk.r + 8 + Math.sin(this.time * 2 + rk.x) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  drawWhirlpool(world) {
    const ctx = this.ctx;
    const s = this.toScreen(world.whirlpool.x, world.whirlpool.y);
    const r = world.whirlpool.r;
    if (s.x < -r * 2 || s.y < -r * 2 || s.x > WORLD.viewWidth + r * 2 || s.y > WORLD.viewHeight + r * 2) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.strokeStyle = 'rgba(200, 230, 255, 0.5)';
    for (let i = 0; i < 3; i++) {
      ctx.lineWidth = 2.5 - i * 0.6;
      ctx.beginPath();
      const rr = r * (0.9 - i * 0.25);
      for (let a = 0; a <= Math.PI * 4; a += 0.2) {
        const rad = rr * (1 - a / (Math.PI * 8));
        const px = Math.cos(a + this.time * 1.5) * rad, py = Math.sin(a + this.time * 1.5) * rad;
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPickup(p) {
    const ctx = this.ctx;
    const s = this.toScreen(p.x, p.y + Math.sin(p.bob) * 3);
    if (s.x < -40 || s.y < -40 || s.x > WORLD.viewWidth + 40 || s.y > WORLD.viewHeight + 40) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    if (p.kind === 'chest') {
      ctx.fillStyle = '#6b3a08';
      ctx.fillRect(-14, -8, 28, 16);
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(-14, -2, 28, 4);
      ctx.beginPath(); ctx.arc(0, -8, 6, Math.PI, 0); ctx.fillStyle = '#6b3a08'; ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('🗺', 0, -16);
    } else {
      ctx.fillStyle = p.kind === 'gold' ? '#c9922e' : p.kind === 'rum' ? '#5b2d1a' : p.kind === 'spice' ? '#8a5a2b' : '#3a3a3a';
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 13, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-11, -4); ctx.lineTo(11, -4); ctx.moveTo(-11, 4); ctx.lineTo(11, 4); ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(p.kind === 'gold' ? 'G' : p.kind === 'rum' ? 'R' : p.kind === 'spice' ? 'S' : '•', 0, 4);
    }
    ctx.restore();
  }

  drawTreasureX(world) {
    const ctx = this.ctx;
    const s = this.toScreen(world.treasureX.x, world.treasureX.y);
    if (s.x < -120 || s.y < -120 || s.x > WORLD.viewWidth + 120 || s.y > WORLD.viewHeight + 120) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const pulse = 26 + Math.sin(this.time * 2) * 3;
    ctx.beginPath();
    ctx.moveTo(-pulse, -pulse); ctx.lineTo(pulse, pulse);
    ctx.moveTo(pulse, -pulse); ctx.lineTo(-pulse, pulse);
    ctx.stroke();
    ctx.fillStyle = 'rgba(20,16,8,0.85)';
    ctx.font = 'italic 14px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('X marks the spot', 0, 48);
    ctx.restore();
  }

  drawShip(ship, world) {
    const ctx = this.ctx;
    const s = this.toScreen(ship.x, ship.y);
    if (s.x < -120 || s.y < -120 || s.x > WORLD.viewWidth + 120 || s.y > WORLD.viewHeight + 120) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    if (ship.shake > 0) ctx.translate((Math.random() - 0.5) * ship.shake * 6, (Math.random() - 0.5) * ship.shake * 6);
    // Wake foam.
    for (const w of ship.wake) {
      const ws = this.toScreen(w.x, w.y);
      ctx.fillStyle = `rgba(255,255,255,${Math.max(0, w.life * 0.25)})`;
      ctx.beginPath(); ctx.arc(ws.x - s.x, ws.y - s.y, 5 + (0.9 - w.life) * 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.rotate(ship.angle + Math.PI / 2);
    const sinking = !ship.alive ? Math.max(0, 1 - ship.sinkTimer / 2.2) : 0;
    ctx.globalAlpha = 1 - sinking * 0.8;
    ctx.scale(1, 1 - sinking * 0.35);
    // Hull: wooden, with deck planks and gun ports.
    ctx.fillStyle = '#5b3a1e';
    ctx.beginPath();
    ctx.moveTo(0, -46); ctx.quadraticCurveTo(20, -30, 18, 10); ctx.quadraticCurveTo(16, 40, 0, 46);
    ctx.quadraticCurveTo(-16, 40, -18, 10); ctx.quadraticCurveTo(-20, -30, 0, -46);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2e1c0c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 36, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(46, 28, 12, 0.6)'; ctx.lineWidth = 1;
    for (let y = -28; y <= 28; y += 8) { ctx.beginPath(); ctx.moveTo(-12, y); ctx.lineTo(12, y); ctx.stroke(); }
    // Gun ports along both broadsides.
    ctx.fillStyle = '#1a1a1a';
    for (const side of [-1, 1]) for (let y = -24; y <= 24; y += 12) {
      ctx.beginPath(); ctx.arc(side * 15, y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    // Bowsprit and stern castle.
    ctx.strokeStyle = '#4a2e14'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(0, -58); ctx.stroke();
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-13, 30, 26, 12);
    // Masts and sails, billowing with the wind.
    const billow = 1 + Math.sin(this.time * 2 + ship.id) * 0.04 + ship.speed / SHIP.maxSpeed * 0.12;
    for (const [my, w, h] of [[-26, 34, 30], [8, 40, 34]]) {
      ctx.fillStyle = '#3a2410';
      ctx.fillRect(-1.5, my - h / 2 - 6, 3, h + 12);
      ctx.fillStyle = ship.sailColor;
      ctx.beginPath();
      ctx.moveTo(-w / 2 * billow, my - h / 2);
      ctx.quadraticCurveTo(0, my - h / 2 - 6 * billow, w / 2 * billow, my - h / 2);
      ctx.lineTo(w / 2 * billow, my + h / 2);
      ctx.quadraticCurveTo(0, my + h / 2 + 5 * billow, -w / 2 * billow, my + h / 2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(60, 40, 16, 0.5)'; ctx.lineWidth = 1; ctx.stroke();
      // Sail stripes: the player's are crimson, the enemies' are their own.
      ctx.strokeStyle = ship.flagColor; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-w / 2 * billow + 2, my); ctx.lineTo(w / 2 * billow - 2, my); ctx.stroke();
    }
    // Flag at the stern.
    ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 42); ctx.lineTo(0, 56); ctx.stroke();
    ctx.fillStyle = ship.flagColor;
    ctx.beginPath(); ctx.moveTo(0, 42); ctx.lineTo(16, 46); ctx.lineTo(0, 50); ctx.closePath(); ctx.fill();
    // Muzzle flash when a broadside has just fired.
    if (ship.fireFlash > 0) {
      ctx.fillStyle = `rgba(255, 200, 80, ${ship.fireFlash * 0.8})`;
      ctx.beginPath(); ctx.arc(20, -10, 10 * ship.fireFlash, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-20, 10, 10 * ship.fireFlash, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // The gunner's ring (the captain's own ship only): a gold arc around
    // the hull that fills as the broadside reloads, so the next shot's
    // timing is read off the water, not guessed. Full and bright = ready.
    if (ship.isPlayer && ship.alive) {
      const frac = 1 - Math.max(0, ship.reload) / (ship.reloadTotal || ship.reloadMax);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.strokeStyle = 'rgba(10, 22, 30, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = frac >= 1 ? '#ffd76a' : 'rgba(255, 215, 106, 0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 56, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
      if (frac >= 1) {
        ctx.fillStyle = '#ffd76a';
        ctx.font = 'bold 10px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText('READY', 0, 68);
      }
      ctx.restore();
    }
    // Name and hull bar above the ship.
    if (ship.isEnemy || ship.isPlayer) {
      ctx.save();
      ctx.translate(s.x, s.y - 72);
      ctx.fillStyle = 'rgba(10, 22, 30, 0.7)';
      ctx.fillRect(-52, -22, 104, 20);
      ctx.fillStyle = ship.isEnemy ? '#f09a8a' : '#ffe9a8';
      ctx.font = 'bold 12px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(ship.name, 0, -8);
      ctx.fillStyle = '#3a2a14';
      ctx.fillRect(-48, -4, 96, 5);
      ctx.fillStyle = ship.hull / ship.maxHull > 0.5 ? '#58d68d' : ship.hull / ship.maxHull > 0.25 ? '#f0c94f' : '#e74c3c';
      ctx.fillRect(-48, -4, 96 * Math.max(0, ship.hull / ship.maxHull), 5);
      ctx.restore();
    }
  }

  drawCannonArc(ship, aimAngle, world) {
    const ctx = this.ctx;
    const s = this.toScreen(ship.x, ship.y);
    const range = SHIP.cannonRange;
    const side = Math.sin(aimAngle - ship.angle) >= 0 ? 1 : -1;
    // Broadside arc: the guns fire sideways, so the arc sits abeam.
    const center = ship.angle + side * Math.PI / 2;
    const half = SHIP.cannonArc / 2;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = COLORS.arcFill;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, range, center - half, center + half);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = COLORS.arc;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, range, center - half, center + half);
    ctx.stroke();
    ctx.setLineDash([]);
    // Range ticks along the arc.
    ctx.fillStyle = COLORS.arc;
    for (let i = 1; i <= 3; i++) {
      const a = center;
      const r = range * i / 4;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 3, 0, Math.PI * 2); ctx.fill();
    }
    // Aim line from the ship to the mouse.
    ctx.strokeStyle = 'rgba(255, 214, 90, 0.35)';
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(center) * range * 0.55, Math.sin(center) * range * 0.55);
    ctx.stroke();
    ctx.restore();
  }

  drawBall(b) {
    const ctx = this.ctx;
    const s = this.toScreen(b.x, b.y);
    if (s.x < -20 || s.y < -20 || s.x > WORLD.viewWidth + 20 || s.y > WORLD.viewHeight + 20) return;
    ctx.save();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 220, 130, 0.5)';
    ctx.beginPath(); ctx.moveTo(s.x - Math.cos(b.angle) * 22, s.y - Math.sin(b.angle) * 22); ctx.lineTo(s.x, s.y); ctx.stroke();
    ctx.restore();
  }

  drawParticle(pt) {
    const ctx = this.ctx;
    const s = this.toScreen(pt.x, pt.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    if (pt.kind === 'smoke') {
      ctx.fillStyle = '#b8b0a0';
      ctx.beginPath(); ctx.arc(s.x, s.y, pt.size * (1 + (1 - pt.life / pt.max)), 0, Math.PI * 2); ctx.fill();
    } else if (pt.kind === 'splash') {
      ctx.strokeStyle = '#cfe8f5';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s.x, s.y, pt.size, 0, Math.PI * 2); ctx.stroke();
    } else if (pt.kind === 'fire') {
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath(); ctx.arc(s.x, s.y, pt.size, 0, Math.PI * 2); ctx.fill();
    } else if (pt.kind === 'gold') {
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(pt.text, s.x, s.y);
    } else if (pt.kind === 'hit') {
      // Damage numbers: a hit should read at a glance, in blood red.
      ctx.fillStyle = '#ff6b57';
      ctx.strokeStyle = 'rgba(10, 22, 30, 0.8)';
      ctx.lineWidth = 3;
      ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
      ctx.strokeText(pt.text, s.x, s.y);
      ctx.fillText(pt.text, s.x, s.y);
    }
    ctx.restore();
  }

  drawHorizonEnemies(state) {
    // An enemy sail on the horizon: off-screen enemies show as a distant
    // sail and a red marker at the screen's edge, so the threat is visible.
    const ctx = this.ctx;
    for (const e of state.enemies) {
      if (!e.alive) continue;
      const s = this.toScreen(e.x, e.y);
      if (s.x > -80 && s.y > -80 && s.x < WORLD.viewWidth + 80 && s.y < WORLD.viewHeight + 80) continue;
      const ex = Math.max(24, Math.min(WORLD.viewWidth - 24, s.x));
      const ey = Math.max(24, Math.min(WORLD.viewHeight - 24, s.y));
      ctx.save();
      ctx.translate(ex, ey);
      ctx.fillStyle = 'rgba(10, 22, 30, 0.7)';
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e74c3c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#e8dcc0';
      ctx.beginPath();
      ctx.moveTo(-7, 8); ctx.quadraticCurveTo(0, -12, 7, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(-1, -14, 2, 8);
      ctx.fillStyle = '#f09a8a';
      ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('!', 0, -26);
      ctx.restore();
    }
  }

  // The captain's pocket chart, drawn into the panel's small canvas: the
  // whole Coral Sea at a glance — islands, gold ports, map chests, rival
  // sails, the X, and your own ship as a white arrow on her heading.
  drawMinimap(mm, state) {
    if (!mm || !state.world) return;
    const mctx = mm.getContext('2d');
    const W = mm.width, H = mm.height;
    const sx = W / WORLD.width, sy = H / WORLD.height;
    mctx.fillStyle = '#0e2f42';
    mctx.fillRect(0, 0, W, H);
    mctx.strokeStyle = 'rgba(233, 214, 160, 0.14)';
    mctx.lineWidth = 1;
    for (let gx = 0; gx <= 4; gx++) { mctx.beginPath(); mctx.moveTo(gx * W / 4, 0); mctx.lineTo(gx * W / 4, H); mctx.stroke(); }
    for (let gy = 0; gy <= 4; gy++) { mctx.beginPath(); mctx.moveTo(0, gy * H / 4); mctx.lineTo(W, gy * H / 4); mctx.stroke(); }
    for (const is of state.world.islands) {
      mctx.fillStyle = is.port ? '#d9c184' : '#8a7a4a';
      mctx.beginPath(); mctx.arc(is.x * sx, is.y * sy, Math.max(3, is.r * sx), 0, Math.PI * 2); mctx.fill();
      if (is.port) {
        mctx.fillStyle = '#ffd76a';
        mctx.font = 'bold 10px Georgia, serif'; mctx.textAlign = 'center';
        mctx.fillText('⚓', is.x * sx, is.y * sy - Math.max(3, is.r * sx) - 2);
      }
    }
    // The X, pulsing red.
    const tx = state.world.treasureX.x * sx, ty = state.world.treasureX.y * sy;
    mctx.strokeStyle = '#e74c3c'; mctx.lineWidth = 2;
    mctx.beginPath();
    mctx.moveTo(tx - 5, ty - 5); mctx.lineTo(tx + 5, ty + 5);
    mctx.moveTo(tx + 5, ty - 5); mctx.lineTo(tx - 5, ty + 5);
    mctx.stroke();
    // Map chests still adrift.
    mctx.fillStyle = '#ffd76a';
    for (const c of state.world.chests) {
      if (c.taken) continue;
      mctx.fillRect(c.x * sx - 2, c.y * sy - 2, 4, 4);
    }
    // Rival sails.
    for (const e of state.enemies) {
      if (!e.alive) continue;
      mctx.fillStyle = '#e74c3c';
      mctx.beginPath(); mctx.arc(e.x * sx, e.y * sy, 3.5, 0, Math.PI * 2); mctx.fill();
    }
    // Your own ship: a white arrow on her heading.
    const p = state.player;
    if (p) {
      mctx.save();
      mctx.translate(p.x * sx, p.y * sy);
      mctx.rotate(p.angle);
      mctx.fillStyle = '#ffffff';
      mctx.beginPath(); mctx.moveTo(7, 0); mctx.lineTo(-5, -4); mctx.lineTo(-5, 4); mctx.closePath(); mctx.fill();
      mctx.restore();
    }
    if (state.duelShip && state.duelShip.alive) {
      mctx.fillStyle = '#20242a';
      mctx.strokeStyle = '#e8dcc0'; mctx.lineWidth = 1;
      mctx.beginPath(); mctx.arc(state.duelShip.x * sx, state.duelShip.y * sy, 3.5, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
    }
    mctx.strokeStyle = '#b98a2f';
    mctx.strokeRect(0.5, 0.5, W - 1, H - 1);
  }
}
