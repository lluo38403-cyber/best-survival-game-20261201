// Emberfall Isle — staged screenshot scenes.
// ?shot=1..4 freezes the game into a composed moment for the screenshots:
// the simulation does not advance, only the flames and water shimmer move.
// Each scene is built from the real game state, so the shot is the game.
(function () {
  'use strict';

  var EF = window.EF;
  var CFG = EF.CONFIG;

  var activeShot = 0;

  function paramShot() {
    try {
      var m = /[?&]shot=(\d)/.exec(window.location.search);
      return m ? parseInt(m[1], 10) : 0;
    } catch (err) {
      return 0;
    }
  }

  function nearestTreeNear(state, x, y) {
    var best = null;
    var bestD = Infinity;
    for (var i = 0; i < state.world.nodes.length; i++) {
      var node = state.world.nodes[i];
      if (!node.alive || node.kind !== 'tree') continue;
      var dx = node.x - x;
      var dy = node.y - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  function addBuilding(state, kind, x, y) {
    var recipe = EF.game.recipeById(kind);
    state.buildings.push({
      id: state.buildings.length + 1,
      kind: kind,
      name: recipe ? recipe.name : kind,
      x: x,
      y: y,
      radius: recipe ? recipe.radius : 26,
      hp: kind === 'wall' ? 100 : Infinity,
      lit: kind === 'campfire',
      burn: 0
    });
    clearNodesNear(state, x, y, 70);
  }

  // Keep staged buildings and the ghost preview clear of trees and rocks,
  // so the shot shows the building, not a tree on top of it.
  function clearNodesNear(state, x, y, r) {
    for (var i = 0; i < state.world.nodes.length; i++) {
      var node = state.world.nodes[i];
      var dx = node.x - x;
      var dy = node.y - y;
      if (dx * dx + dy * dy < r * r) node.alive = false;
    }
  }

  function baseScene(state) {
    state.status = 'playing';
    state.messages = [];
    state.floaters = [];
    state.wolves = [];
    state.buildings = [];
    state.selectedRecipe = null;
    state.moveTarget = null;
    state.gatherTarget = null;
  }

  function applyShot(state, n) {
    activeShot = n;
    var p = state.player;
    var s = state.world.spawn;
    baseScene(state);
    if (n === 1) {
      // Day one, mid-morning: chopping a tree, campfire already built.
      state.day = 1;
      state.timeOfDay = 35;
      state.isNight = false;
      state.inv = { wood: 6, stone: 4, berry: 5, cooked: 1 };
      state.stats.gathered = 9;
      state.stats.built = 1;
      var tree = nearestTreeNear(state, s.x, s.y);
      if (tree) {
        p.x = tree.x - 46;
        p.y = tree.y + 30;
        p.dir = Math.atan2(tree.y - p.y, tree.x - p.x);
        p.chopNode = tree;
        tree.shake = 0.25;
      }
      addBuilding(state, 'campfire', s.x + 150, s.y + 60);
      state.messages.push({ text: '砍倒了一棵树！+3 木头', t: 4 });
      EF.game.floater(state, p.x + 30, p.y - 30, '+1 木头', '#c98d4b');
    } else if (n === 2) {
      // Night: wolves closing in on the campfire's ring of light.
      state.day = 2;
      state.timeOfDay = CFG.dayLength + 12;
      state.isNight = true;
      p.health = 78;
      p.hunger = 62;
      p.warmth = 58;
      state.inv = { wood: 4, stone: 2, berry: 3, cooked: 2 };
      state.stats.gathered = 18;
      state.stats.built = 1;
      addBuilding(state, 'campfire', s.x + 90, s.y + 40);
      p.x = s.x + 40;
      p.y = s.y + 90;
      p.dir = -0.6;
      var angles = [-2.4, -0.9, 0.7];
      var dists = [190, 205, 180];
      for (var i = 0; i < 3; i++) {
        var fx = s.x + 90;
        var fy = s.y + 40;
        state.wolves.push({
          x: fx + Math.cos(angles[i]) * dists[i],
          y: fy + Math.sin(angles[i]) * dists[i],
          hp: CFG.wolfHealth,
          biteCd: 0, chew: 0, chewTarget: null,
          state: 'hunt', seed: 0.2 + i * 0.33
        });
      }
      state.messages.push({ text: '夜里有 3 只狼靠近了岛……', t: 4 });
      state.messages.push({ text: '待在火光里，狼不敢靠近！', t: 4 });
    } else if (n === 3) {
      // Afternoon: a little base — walls, shelter, signal pyre, campfire.
      state.day = 3;
      state.timeOfDay = 62;
      state.isNight = false;
      state.inv = { wood: 12, stone: 6, berry: 4, cooked: 3 };
      state.stats.gathered = 27;
      state.stats.built = 4;
      addBuilding(state, 'campfire', s.x - 60, s.y + 70);
      addBuilding(state, 'shelter', s.x + 130, s.y + 90);
      addBuilding(state, 'signal', s.x + 150, s.y - 60);
      addBuilding(state, 'wall', s.x - 30, s.y - 70);
      addBuilding(state, 'wall', s.x + 30, s.y - 70);
      p.x = s.x + 10;
      p.y = s.y + 10;
      p.dir = -1.2;
      state.selectedRecipe = 'wall';
      clearNodesNear(state, s.x + 90, s.y - 70, 60);
      EF.input.mouse.wx = s.x + 90;
      EF.input.mouse.wy = s.y - 70;
      EF.input.mouse.sx = 640;
      EF.input.mouse.sy = 360;
      EF.input.mouse.inside = true;
      state.messages.push({ text: '木墙建好了！狼会被挡在外面', t: 4 });
    } else if (n === 4) {
      // Day five: the signal fire is lit, rescue is coming.
      state.day = 5;
      state.timeOfDay = 30;
      state.isNight = false;
      state.inv = { wood: 3, stone: 1, berry: 2, cooked: 4 };
      state.stats.gathered = 41;
      state.stats.wolvesRepelled = 6;
      state.stats.built = 5;
      addBuilding(state, 'campfire', s.x - 80, s.y + 80);
      addBuilding(state, 'shelter', s.x + 140, s.y + 100);
      addBuilding(state, 'signal', s.x + 60, s.y - 40);
      var sig = state.buildings[state.buildings.length - 1];
      sig.lit = true;
      // Stand off so the signal fire lands top-right of the victory screen,
      // clear of the centred text.
      p.x = s.x - 260;
      p.y = s.y + 140;
      p.dir = -0.6;
      state.status = 'won';
      state.winTimer = 0;
    }
  }

  EF.shots = {
    paramShot: paramShot,
    applyShot: applyShot,
    active: function () { return activeShot; }
  };
})();
