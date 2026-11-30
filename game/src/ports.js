// Blacktide — ports and trade. One clear job: the three free ports of the
// Coral Sea, what each one pays and charges, and the trade-offs a captain
// weighs there. Prices differ by port on purpose: spice is cheap where it
// is landed and dear where it is wanted, so the sea rewards sailing more
// than one course. A full hold sails slower and a short crew loads slower
// (see ships.js), so every bargain here is cargo and crew weighed against
// speed and guns.

import { TRADE } from './config.js';

// One port per harbour island, matched to islands by their chart spot in
// world.js. spiceSell is what the port pays you per crate; spiceBuy is
// what you pay the port per crate.
export const PORTS = [
  {
    name: 'Port Saffron', islandSpot: 0,
    blurb: 'Spice lands here. It buys low and sells lower.',
    spiceSell: 30, spiceBuy: 22, balls: 18, rum: 14, crew: 30, repair: 20,
  },
  {
    name: 'Widow Rock Freeport', islandSpot: 2,
    blurb: 'A fair market, neither kind nor cruel.',
    spiceSell: 55, spiceBuy: 48, balls: 15, rum: 12, crew: 25, repair: 16,
  },
  {
    name: 'Dead Man\'s Chandlery', islandSpot: 4,
    blurb: 'Miners and gunners. Spice is gold here — powder is not.',
    spiceSell: 85, spiceBuy: 78, balls: 10, rum: 16, crew: 35, repair: 24,
  },
];

// The port whose harbour the ship rides in, or null on the open sea.
export function portNear(world, x, y) {
  for (const is of world.islands) {
    if (!is.port) continue;
    if (Math.hypot(x - is.x, y - is.y) < is.r + TRADE.portRange) return is.port;
  }
  return null;
}

// The trade menu as rows of text, so the overlay in main.js and the log
// lines never disagree about a price.
export function tradeMenuLines(game, port) {
  const p = game.player;
  return [
    { key: '1', label: `Sell all spice (${game.spice} crates)`, price: game.spice > 0 ? `+${game.spice * port.spiceSell} gold` : 'hold empty', can: game.spice > 0 },
    { key: '2', label: `Buy spice, 1 crate (hold ${game.spice}/${TRADE.holdCap})`, price: `${port.spiceBuy} gold`, can: game.gold >= port.spiceBuy && game.spice < TRADE.holdCap },
    { key: '3', label: `Buy cannonballs ×${TRADE.ballsPack}`, price: `${port.balls} gold`, can: game.gold >= port.balls },
    { key: '4', label: `Buy rum ×${TRADE.rumPack}`, price: `${port.rum} gold`, can: game.gold >= port.rum },
    { key: '5', label: `Hire crew ×${TRADE.crewPack} (now ${Math.ceil(p.crew)}/${p.maxCrew})`, price: `${port.crew} gold`, can: game.gold >= port.crew && p.crew < p.maxCrew },
    { key: '6', label: `Repair hull +${TRADE.repairPack} (now ${Math.ceil(p.hull)}/${p.maxHull})`, price: `${port.repair} gold`, can: game.gold >= port.repair && p.hull < p.maxHull },
  ];
}

// Do one trade. Returns a captain's-log line, or null when the bargain
// cannot be struck (the menu already greys those out).
export function doTrade(game, port, key) {
  const g = game;
  const p = g.player;
  if (key === '1' && g.spice > 0) {
    const gain = g.spice * port.spiceSell;
    g.gold += gain; g.score += gain;
    g.spice = 0;
    return `Sold the spice at ${port.name}: +${gain} gold. The ship rides higher already.`;
  }
  if (key === '2' && g.gold >= port.spiceBuy && g.spice < TRADE.holdCap) {
    g.gold -= port.spiceBuy; g.spice++;
    return `Took a crate of spice aboard (${g.spice}/${TRADE.holdCap}). She sails a touch heavier.`;
  }
  if (key === '3' && g.gold >= port.balls) {
    g.gold -= port.balls; p.balls += TRADE.ballsPack;
    return `Powder and shot aboard: +${TRADE.ballsPack} cannonballs.`;
  }
  if (key === '4' && g.gold >= port.rum) {
    g.gold -= port.rum; g.rum += TRADE.rumPack;
    return `Rum casks aboard: +${TRADE.rumPack}. The crew approves.`;
  }
  if (key === '5' && g.gold >= port.crew && p.crew < p.maxCrew) {
    g.gold -= port.crew; p.crew = Math.min(p.maxCrew, p.crew + TRADE.crewPack);
    return `${TRADE.crewPack} new hands sign on. The guns will load faster.`;
  }
  if (key === '6' && g.gold >= port.repair && p.hull < p.maxHull) {
    g.gold -= port.repair; p.hull = Math.min(p.maxHull, p.hull + TRADE.repairPack);
    return `Carpenters swarm the hull: +${TRADE.repairPack} hull.`;
  }
  return null;
}
