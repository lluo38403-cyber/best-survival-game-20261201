// Emberfall Isle — configuration.
// One place for every tuning number, so the rest of the game never hard-codes
// a magic value. All times are seconds, all distances pixels, unless noted.
(function () {
  'use strict';

  var EF = (window.EF = window.EF || {});

  EF.CONFIG = {
    // Identity.
    gameName: 'Emberfall Isle',
    gameSubtitle: '余烬岛 · 五日求生',
    seed: 20261201,

    // Canvas (fixed internal resolution; CSS scales it to the window).
    viewWidth: 1280,
    viewHeight: 720,

    // World: a tile island. Tile 32px, 64x64 tiles => 2048x2048 world.
    tileSize: 32,
    worldTiles: 64,
    worldSize: 64 * 32,

    // Fixed-step simulation.
    stepHz: 60,
    stepDt: 1 / 60,

    // Day / night rhythm: 90s day + 45s night = 135s per day.
    dayLength: 90,
    nightLength: 45,
    winDay: 5,

    // Player.
    playerRadius: 14,
    playerSpeed: 185,
    playerMaxHealth: 100,
    playerMaxHunger: 100,
    playerMaxWarmth: 100,
    interactRange: 150,
    attackRange: 170,
    axeDamage: 26,
    axeCooldown: 0.45,

    // Needs drain (per second).
    hungerDrain: 100 / 240,
    warmthDrainNight: 100 / 120,
    warmthDrainDay: 0,
    warmthRegenNearFire: 14,
    healthDrainStarving: 2.2,
    healthDrainFreezing: 3.0,
    healthRegenShelter: 1.6,
    healthRegenFedDay: 0.5,

    // Gathering.
    chopTime: 0.55,
    woodPerTree: 3,
    stonePerRock: 3,
    berriesPerBush: 2,
    treeRespawnDay: 2,
    bushRegrowSeconds: 75,

    // Food.
    berryHunger: 14,
    cookedHunger: 32,

    // Wolves.
    wolfRadius: 13,
    wolfSpeed: 120,
    wolfHealth: 52,
    wolfBiteDamage: 9,
    wolfBiteCooldown: 1.1,
    wolfFearFireRadius: 230,
    wolfWallChewSeconds: 7,
    wolvesPerNightBase: 2,

    // Buildings.
    campfireLightRadius: 240,
    shelterHealRadius: 120,
    signalLightRadius: 300,

    // Recipes: key, name, costs, size.
    recipes: [
      { key: '1', id: 'campfire', name: '篝火', wood: 5, stone: 3, radius: 26,
        desc: '光与体温，可烤浆果' },
      { key: '2', id: 'wall', name: '木墙', wood: 4, stone: 0, radius: 18,
        desc: '挡住夜里的狼' },
      { key: '3', id: 'shelter', name: '庇护所', wood: 8, stone: 0, radius: 34,
        desc: '附近缓慢回血' },
      { key: '4', id: 'signal', name: '信号火堆', wood: 10, stone: 5, radius: 30,
        desc: '第 5 天点燃获救' }
    ],

    // Scoring.
    scorePerDay: 100,
    scorePerGather: 2,
    scorePerWolf: 25,
    scorePerBuild: 15,

    // Palette.
    colors: {
      grassA: '#5d9b4a',
      grassB: '#548f43',
      grassDry: '#8a9a4b',
      forestFloor: '#4a7d3c',
      sand: '#d9c27a',
      waterDeep: '#2a6ea6',
      waterShallow: '#4a97c4',
      rock: '#8d8d94',
      rockDark: '#6e6e75',
      treeTrunk: '#6b4a2f',
      treeLeaf: '#2f6b2a',
      treeLeaf2: '#3d7d33',
      berryLeaf: '#3a6b2f',
      berryFruit: '#d23c3c',
      playerJacket: '#e07b2e',
      playerSkin: '#e8b98a',
      wolfFur: '#6f6f78',
      wolfFurDark: '#55555e',
      fireCore: '#ffd23e',
      fireMid: '#ff8c2e',
      fireEdge: '#e2481f',
      hudPanel: 'rgba(12, 18, 12, 0.72)',
      hudText: '#f2ead8',
      nightTint: 'rgba(8, 12, 38, 0.55)'
    }
  };
})();
