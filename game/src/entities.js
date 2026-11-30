// Emberfall Isle — entities and simulation.
// The whole game state lives in one object; gameStep advances it one fixed
// 60Hz step. No rendering here, no input here: pure rules.
(function () {
  'use strict';

  var EF = window.EF;
  var CFG = EF.CONFIG;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function dist(ax, ay, bx, by) {
    var dx = ax - bx;
    var dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function newGame(seed) {
    var world = EF.world.generate(seed);
    return {
      seed: seed,
      world: world,
      status: 'title',
      time: 0,
      day: 1,
      timeOfDay: 20,
      isNight: false,
      nightSpawned: false,
      player: {
        x: world.spawn.x,
        y: world.spawn.y,
        dir: 0,
        moving: false,
        health: CFG.playerMaxHealth,
        hunger: CFG.playerMaxHunger,
        warmth: CFG.playerMaxWarmth,
        swing: 0,
        swingAngle: 0,
        chop: 0,
        chopNode: null
      },
      inv: { wood: 0, stone: 0, berry: 0, cooked: 0 },
      buildings: [],
      wolves: [],
      stats: { gathered: 0, wolvesRepelled: 0, built: 0, cooked: 0, eaten: 0 },
      messages: [],
      floaters: [],
      selectedRecipe: null,
      moveTarget: null,
      gatherTarget: null,
      winTimer: -1,
      loseTimer: -1,
      shake: 0
    };
  }

  function cycleLength() {
    return CFG.dayLength + CFG.nightLength;
  }

  function isNightNow(state) {
    return state.timeOfDay >= CFG.dayLength;
  }

  function dayProgress(state) {
    return state.timeOfDay / cycleLength();
  }

  function toast(state, text) {
    state.messages.push({ text: text, t: 4 });
    if (state.messages.length > 3) state.messages.shift();
  }

  function floater(state, x, y, text, color) {
    state.floaters.push({ x: x, y: y, text: text, t: 1.1, color: color || '#fff' });
  }

  function scoreOf(state) {
    return (state.day - 1) * CFG.scorePerDay +
      state.stats.gathered * CFG.scorePerGather +
      state.stats.wolvesRepelled * CFG.scorePerWolf +
      state.stats.built * CFG.scorePerBuild;
  }

  function litFires(state) {
    var out = [];
    for (var i = 0; i < state.buildings.length; i++) {
      var b = state.buildings[i];
      if (b.kind === 'campfire' && b.lit) out.push({ x: b.x, y: b.y, r: CFG.campfireLightRadius });
      if (b.kind === 'signal' && b.lit) out.push({ x: b.x, y: b.y, r: CFG.signalLightRadius });
    }
    return out;
  }

  function nearFire(state, x, y) {
    var fires = litFires(state);
    for (var i = 0; i < fires.length; i++) {
      if (dist(x, y, fires[i].x, fires[i].y) < fires[i].r) return true;
    }
    return false;
  }

  function nearShelter(state, x, y) {
    for (var i = 0; i < state.buildings.length; i++) {
      var b = state.buildings[i];
      if (b.kind === 'shelter' && dist(x, y, b.x, b.y) < CFG.shelterHealRadius) return true;
    }
    return false;
  }

  // --- Actions (called from input) --------------------------------------

  function gatherNode(state, node) {
    var p = state.player;
    if (!node || !node.alive || node.amount <= 0) return false;
    if (dist(p.x, p.y, node.x, node.y) > CFG.interactRange) return false;
    node.amount -= 1;
    node.shake = 0.25;
    var what = '';
    var color = '#fff';
    if (node.kind === 'tree') {
      state.inv.wood += 1;
      what = '+1 木头';
      color = '#c98d4b';
    } else if (node.kind === 'rock') {
      state.inv.stone += 1;
      what = '+1 石头';
      color = '#cfcfd6';
    } else {
      state.inv.berry += 1;
      what = '+1 浆果';
      color = '#ff7a7a';
    }
    state.stats.gathered += 1;
    floater(state, node.x, node.y - 20, what, color);
    EF.audio.play('chop');
    if (node.amount <= 0) {
      node.alive = false;
      node.regrow = node.kind === 'bush' ? CFG.bushRegrowSeconds : 150;
      floater(state, node.x, node.y - 40,
        node.kind === 'tree' ? '树倒下了' : node.kind === 'rock' ? '石头采完了' : '浆果摘完了', '#e8e0c8');
    }
    return true;
  }

  function attackAt(state, wx, wy) {
    var p = state.player;
    if (p.swing > 0) return false;
    var best = null;
    var bestD = CFG.attackRange * CFG.attackRange;
    for (var i = 0; i < state.wolves.length; i++) {
      var w = state.wolves[i];
      var dx = w.x - p.x;
      var dy = w.y - p.y;
      var d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    if (!best) return false;
    // The click should be near the wolf, not across the map.
    if (dist(wx, wy, best.x, best.y) > 90) return false;
    p.swing = CFG.axeCooldown;
    p.swingAngle = Math.atan2(best.y - p.y, best.x - p.x);
    best.hp -= CFG.axeDamage;
    var kx = (best.x - p.x) / Math.max(1, dist(p.x, p.y, best.x, best.y));
    var ky = (best.y - p.y) / Math.max(1, dist(p.x, p.y, best.x, best.y));
    best.x += kx * 26;
    best.y += ky * 26;
    floater(state, best.x, best.y - 22, '-' + CFG.axeDamage, '#ffd23e');
    EF.audio.play('hit');
    if (best.hp <= 0) {
      state.wolves.splice(state.wolves.indexOf(best), 1);
      state.stats.wolvesRepelled += 1;
      floater(state, best.x, best.y - 30, '击退了狼！', '#ffd23e');
      toast(state, '击退了一只狼！(+25 分)');
    }
    return true;
  }

  function eatBerry(state) {
    var p = state.player;
    if (state.inv.cooked > 0) {
      state.inv.cooked -= 1;
      p.hunger = clamp(p.hunger + CFG.cookedHunger, 0, CFG.playerMaxHunger);
      state.stats.eaten += 1;
      floater(state, p.x, p.y - 30, '吃了烤浆果 +' + CFG.cookedHunger + ' 饱食', '#ffb347');
      EF.audio.play('eat');
      return true;
    }
    if (state.inv.berry > 0) {
      state.inv.berry -= 1;
      p.hunger = clamp(p.hunger + CFG.berryHunger, 0, CFG.playerMaxHunger);
      state.stats.eaten += 1;
      floater(state, p.x, p.y - 30, '吃了浆果 +' + CFG.berryHunger + ' 饱食', '#ff7a7a');
      EF.audio.play('eat');
      return true;
    }
    toast(state, '没有食物了，去摘些浆果吧');
    return false;
  }

  function cookAtFire(state, fire) {
    var p = state.player;
    if (state.inv.berry <= 0) {
      toast(state, '没有生浆果可以烤');
      return false;
    }
    if (dist(p.x, p.y, fire.x, fire.y) > CFG.interactRange + 40) {
      toast(state, '走近篝火再烤');
      return false;
    }
    state.inv.berry -= 1;
    state.inv.cooked += 1;
    state.stats.cooked += 1;
    floater(state, fire.x, fire.y - 34, '烤好了浆果', '#ffb347');
    EF.audio.play('cook');
    return true;
  }

  function recipeById(id) {
    for (var i = 0; i < CFG.recipes.length; i++) {
      if (CFG.recipes[i].id === id) return CFG.recipes[i];
    }
    return null;
  }

  function canPlace(state, recipe, x, y) {
    if (!EF.world.isLand(state.world, x, y)) return '只能建在陆地上';
    if (dist(x, y, state.player.x, state.player.y) > 260) return '离你太远了，走近一点';
    for (var i = 0; i < state.buildings.length; i++) {
      var b = state.buildings[i];
      if (dist(x, y, b.x, b.y) < b.radius + recipe.radius) return '这里太挤了';
    }
    var node = EF.world.nearestNode(state.world, x, y, recipe.radius + 10);
    if (node) return '这里有树/石头挡着';
    return null;
  }

  function placeBuilding(state, recipeId, x, y) {
    var recipe = recipeById(recipeId);
    if (!recipe) return false;
    var err = canPlace(state, recipe, x, y);
    if (err) {
      toast(state, err);
      return false;
    }
    if (state.inv.wood < recipe.wood || state.inv.stone < recipe.stone) {
      toast(state, '材料不够：需要 ' + recipe.wood + ' 木' +
        (recipe.stone ? ' + ' + recipe.stone + ' 石' : ''));
      return false;
    }
    state.inv.wood -= recipe.wood;
    state.inv.stone -= recipe.stone;
    state.buildings.push({
      id: state.buildings.length + 1,
      kind: recipe.id,
      name: recipe.name,
      x: x,
      y: y,
      radius: recipe.radius,
      hp: recipe.id === 'wall' ? 100 : Infinity,
      lit: recipe.id === 'campfire',
      burn: 0
    });
    state.stats.built += 1;
    floater(state, x, y - recipe.radius - 8, recipe.name + '建好了', '#9fe08a');
    EF.audio.play('build');
    if (recipe.id === 'signal') toast(state, '信号火堆建好了，第 5 天点燃它就能获救');
    return true;
  }

  function lightSignal(state, signal) {
    var p = state.player;
    if (signal.lit) return false;
    if (dist(p.x, p.y, signal.x, signal.y) > CFG.interactRange + 40) {
      toast(state, '走近信号火堆再点燃');
      return false;
    }
    signal.lit = true;
    EF.audio.play('fire');
    floater(state, signal.x, signal.y - 44, '信号火堆点燃了！', '#ffd23e');
    if (state.day >= CFG.winDay) {
      state.winTimer = 2.5;
      toast(state, '浓烟升起来了，救援正在赶来……');
    } else {
      toast(state, '信号火堆已点燃，熬到第 ' + CFG.winDay + ' 天就能获救');
    }
    return true;
  }

  // --- Wolves ------------------------------------------------------------

  function spawnWolves(state) {
    var count = Math.min(CFG.wolvesPerNightBase + state.day - 1, 6);
    var rng = EF.random.makeStream(state.seed + state.day * 7919 + 13);
    for (var i = 0; i < count; i++) {
      var ang = rng.angle();
      var d = 640;
      var x = state.player.x + Math.cos(ang) * d;
      var y = state.player.y + Math.sin(ang) * d;
      x = clamp(x, 40, state.world.size - 40);
      y = clamp(y, 40, state.world.size - 40);
      if (!EF.world.isLand(state.world, x, y)) {
        x = state.player.x + Math.cos(ang + 1.1) * d;
        y = state.player.y + Math.sin(ang + 1.1) * d;
      }
      state.wolves.push({
        x: x, y: y, hp: CFG.wolfHealth, biteCd: 0,
        chew: 0, chewTarget: null, state: 'hunt', seed: rng.next()
      });
    }
    toast(state, '夜里有 ' + count + ' 只狼靠近了岛……');
    EF.audio.play('growl');
  }

  function updateWolves(state, dt) {
    var p = state.player;
    var fires = litFires(state);
    for (var i = state.wolves.length - 1; i >= 0; i--) {
      var w = state.wolves[i];
      if (w.biteCd > 0) w.biteCd -= dt;
      var dPlayer = dist(w.x, w.y, p.x, p.y);

      if (!state.isNight) {
        // Dawn: wolves flee and count as repelled.
        var fx = w.x - p.x;
        var fy = w.y - p.y;
        var fl = Math.max(1, Math.sqrt(fx * fx + fy * fy));
        w.x += (fx / fl) * CFG.wolfSpeed * 1.4 * dt;
        w.y += (fy / fl) * CFG.wolfSpeed * 1.4 * dt;
        if (dPlayer > 700) {
          state.wolves.splice(i, 1);
          state.stats.wolvesRepelled += 1;
        }
        continue;
      }

      // Fire fear: a wolf will not step inside a campfire's light.
      var blockedByFire = false;
      for (var f = 0; f < fires.length; f++) {
        if (dist(w.x, w.y, fires[f].x, fires[f].y) < fires[f].r - 30) {
          blockedByFire = true;
          break;
        }
      }

      // A wall in the way: chew through it.
      var wall = null;
      for (var b = 0; b < state.buildings.length; b++) {
        var bd = state.buildings[b];
        if (bd.kind !== 'wall') continue;
        if (dist(w.x, w.y, bd.x, bd.y) < bd.radius + CFG.wolfRadius + 6) {
          wall = bd;
          break;
        }
      }

      if (wall) {
        w.chew += dt;
        w.chewTarget = wall;
        if (w.chew >= CFG.wolfWallChewSeconds) {
          state.buildings.splice(state.buildings.indexOf(wall), 1);
          floater(state, wall.x, wall.y - 20, '木墙被狼咬塌了！', '#ff7a7a');
          toast(state, '一只狼咬塌了你的木墙');
          w.chew = 0;
          w.chewTarget = null;
        }
        continue;
      }
      w.chew = 0;
      w.chewTarget = null;

      if (blockedByFire && dPlayer > 130) {
        // Circle the firelight, waiting for the player to step out.
        var ang = Math.atan2(w.y - p.y, w.x - p.x) + dt * 0.35;
        var R = CFG.campfireLightRadius - 10;
        var tx = p.x + Math.cos(ang) * R;
        var ty = p.y + Math.sin(ang) * R;
        w.x += (tx - w.x) * dt * 0.6;
        w.y += (ty - w.y) * dt * 0.6;
        continue;
      }

      // Hunt the player.
      var mx = p.x - w.x;
      var my = p.y - w.y;
      var ml = Math.max(1, Math.sqrt(mx * mx + my * my));
      var step = CFG.wolfSpeed * dt;
      var nx = w.x + (mx / ml) * step;
      var ny = w.y + (my / ml) * step;
      if (EF.world.isLand(state.world, nx, ny)) {
        w.x = nx;
        w.y = ny;
      } else {
        w.x += (mx / ml) * step * 0.3;
        w.y += (my / ml) * step * 0.3;
      }

      if (dPlayer < CFG.wolfRadius + CFG.playerRadius + 8 && w.biteCd <= 0) {
        w.biteCd = CFG.wolfBiteCooldown;
        p.health = clamp(p.health - CFG.wolfBiteDamage, 0, CFG.playerMaxHealth);
        state.shake = 0.3;
        floater(state, p.x, p.y - 30, '-' + CFG.wolfBiteDamage, '#ff6b6b');
        EF.audio.play('bite');
        if (p.health <= 0) {
          state.status = 'lost';
          state.loseTimer = 0;
        }
      }
    }
  }

  // --- Main step ----------------------------------------------------------

  function gameStep(state, dt, input) {
    if (state.status !== 'playing') return;
    state.time += dt;
    state.timeOfDay += dt;

    // Day / night transitions.
    if (state.timeOfDay >= cycleLength()) {
      state.timeOfDay -= cycleLength();
      state.day += 1;
      state.isNight = false;
      state.nightSpawned = false;
      toast(state, '第 ' + state.day + ' 天到了' +
        (state.day >= CFG.winDay ? '——点燃信号火堆，等待救援！' : ''));
      // A lit signal fire on day 5 wins the game.
      for (var s = 0; s < state.buildings.length; s++) {
        if (state.buildings[s].kind === 'signal' && state.buildings[s].lit) {
          state.winTimer = 2.5;
        }
      }
    }
    var night = isNightNow(state);
    if (night && !state.isNight) {
      state.isNight = true;
      if (!state.nightSpawned) {
        state.nightSpawned = true;
        spawnWolves(state);
      }
    } else if (!night) {
      state.isNight = false;
    }

    var p = state.player;
    if (p.swing > 0) p.swing -= dt;
    if (p.chop > 0) p.chop -= dt;
    if (state.shake > 0) state.shake -= dt;

    // Movement: keys, or a click-to-move target.
    var mx = 0;
    var my = 0;
    if (input) {
      if (input.left) mx -= 1;
      if (input.right) mx += 1;
      if (input.up) my -= 1;
      if (input.down) my += 1;
    }
    if (mx !== 0 || my !== 0) {
      state.moveTarget = null;
      var len = Math.sqrt(mx * mx + my * my);
      mx /= len;
      my /= len;
      p.dir = Math.atan2(my, mx);
      p.moving = true;
      EF.world.moveCircle(state.world, state.buildings, p,
        mx * CFG.playerSpeed * dt, my * CFG.playerSpeed * dt, CFG.playerRadius);
    } else if (state.moveTarget) {
      var tdx = state.moveTarget.x - p.x;
      var tdy = state.moveTarget.y - p.y;
      var td = Math.sqrt(tdx * tdx + tdy * tdy);
      if (td < 12) {
        state.moveTarget = null;
        p.moving = false;
      } else {
        p.dir = Math.atan2(tdy, tdx);
        p.moving = true;
        var sp = Math.min(CFG.playerSpeed * dt, td);
        EF.world.moveCircle(state.world, state.buildings, p,
          (tdx / td) * sp, (tdy / td) * sp, CFG.playerRadius);
      }
    } else {
      p.moving = false;
    }

    // Auto-gather: walk to a clicked node, then chop it.
    if (state.gatherTarget) {
      var node = state.gatherTarget;
      if (!node.alive || node.amount <= 0) {
        state.gatherTarget = null;
      } else {
        var nd = dist(p.x, p.y, node.x, node.y);
        if (nd > CFG.interactRange) {
          state.moveTarget = { x: node.x, y: node.y };
        } else {
          state.moveTarget = null;
          if (p.chop <= 0) {
            p.chop = CFG.chopTime;
            p.chopNode = node;
            gatherNode(state, node);
          }
        }
      }
    }

    // Needs.
    p.hunger = clamp(p.hunger - CFG.hungerDrain * dt, 0, CFG.playerMaxHunger);
    if (state.isNight) {
      if (nearFire(state, p.x, p.y)) {
        p.warmth = clamp(p.warmth + CFG.warmthRegenNearFire * dt, 0, CFG.playerMaxWarmth);
      } else {
        p.warmth = clamp(p.warmth - CFG.warmthDrainNight * dt, 0, CFG.playerMaxWarmth);
      }
    } else {
      p.warmth = clamp(p.warmth + 6 * dt, 0, CFG.playerMaxWarmth);
    }
    if (p.hunger <= 0) p.health -= CFG.healthDrainStarving * dt;
    if (p.warmth <= 0) p.health -= CFG.healthDrainFreezing * dt;
    if (nearShelter(state, p.x, p.y)) p.health += CFG.healthRegenShelter * dt;
    else if (!state.isNight && p.hunger > 50) p.health += CFG.healthRegenFedDay * dt;
    p.health = clamp(p.health, 0, CFG.playerMaxHealth);
    if (p.health <= 0 && state.status === 'playing') {
      state.status = 'lost';
      state.loseTimer = 0;
      EF.audio.play('lose');
    }

    // Win countdown once the signal fire is lit on day 5.
    if (state.winTimer > 0) {
      state.winTimer -= dt;
      if (state.winTimer <= 0) {
        state.status = 'won';
        EF.audio.play('win');
      }
    }

    EF.world.updateNodes(state.world, dt);
    updateWolves(state, dt);

    // Messages and floaters age out.
    for (var i = state.messages.length - 1; i >= 0; i--) {
      state.messages[i].t -= dt;
      if (state.messages[i].t <= 0) state.messages.splice(i, 1);
    }
    for (var j = state.floaters.length - 1; j >= 0; j--) {
      state.floaters[j].t -= dt;
      state.floaters[j].y -= 22 * dt;
      if (state.floaters[j].t <= 0) state.floaters.splice(j, 1);
    }
  }

  function startGame(state) {
    state.status = 'playing';
    toast(state, '欢迎来到余烬岛！白天采集，夜里小心狼群');
    toast(state, '点击树木、石头、浆果丛采集；按 1-4 建造');
  }

  EF.game = {
    newGame: newGame,
    startGame: startGame,
    gameStep: gameStep,
    isNightNow: isNightNow,
    dayProgress: dayProgress,
    cycleLength: cycleLength,
    toast: toast,
    floater: floater,
    scoreOf: scoreOf,
    litFires: litFires,
    nearFire: nearFire,
    nearShelter: nearShelter,
    gatherNode: gatherNode,
    attackAt: attackAt,
    eatBerry: eatBerry,
    cookAtFire: cookAtFire,
    placeBuilding: placeBuilding,
    lightSignal: lightSignal,
    recipeById: recipeById,
    canPlace: canPlace,
    spawnWolves: spawnWolves
  };
})();
