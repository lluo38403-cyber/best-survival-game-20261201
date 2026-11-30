// Emberfall Isle — island generation.
// A seed-grown island: water, beach, grass, forest, ponds, and the resource
// nodes the player lives off. Deterministic: the same seed grows the same isle.
(function () {
  'use strict';

  var EF = window.EF;
  var CFG = EF.CONFIG;

  // Tile codes.
  var T = {
    DEEP: 0,
    SHALLOW: 1,
    SAND: 2,
    GRASS: 3,
    FOREST: 4
  };

  function tileIndex(tx, ty) {
    return ty * CFG.worldTiles + tx;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Distance from the island centre, 0 at centre, 1 at the corner.
  function islandFalloff(tx, ty) {
    var cx = CFG.worldTiles / 2;
    var cy = CFG.worldTiles / 2;
    var dx = (tx - cx) / cx;
    var dy = (ty - cy) / cy;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function generate(seed) {
    var n = CFG.worldTiles;
    var tiles = new Uint8Array(n * n);
    var rng = EF.random.makeStream(seed);
    var nodes = [];
    var idCounter = 0;

    for (var ty = 0; ty < n; ty++) {
      for (var tx = 0; tx < n; tx++) {
        var fall = islandFalloff(tx, ty);
        var h = EF.random.fbm(seed + 7, tx / 13, ty / 13, 4);
        var m = EF.random.fbm(seed + 91, tx / 9 + 40, ty / 9 + 40, 3);
        // The island rises out of the sea; noise roughens the coastline.
        var height = h * 1.15 - fall * 0.85;
        var code;
        if (height < 0.16) code = T.DEEP;
        else if (height < 0.30) code = T.SHALLOW;
        else if (height < 0.38) code = T.SAND;
        else if (m > 0.58 && height > 0.44) code = T.FOREST;
        else code = T.GRASS;
        // A pond: a low, wet hollow well inside the island.
        if (code === T.GRASS && height < 0.44 && m > 0.72 && fall < 0.55) {
          code = T.SHALLOW;
        }
        tiles[tileIndex(tx, ty)] = code;
      }
    }

    // Resource nodes: trees in the forest, rocks on open grass, berry bushes
    // near the beach and meadow. Spawn clearing kept free of nodes.
    var cx = CFG.worldTiles / 2;
    var cy = CFG.worldTiles / 2;
    function farFromSpawn(tx, ty) {
      var dx = tx - cx;
      var dy = ty - cy;
      return dx * dx + dy * dy > 25;
    }
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        var code2 = tiles[tileIndex(x, y)];
        var px = (x + 0.5) * CFG.tileSize;
        var py = (y + 0.5) * CFG.tileSize;
        if (!farFromSpawn(x, y)) continue;
        if (code2 === T.FOREST && rng.chance(0.45)) {
          nodes.push(makeNode(idCounter++, 'tree', px + rng.range(-8, 8),
            py + rng.range(-8, 8), CFG.woodPerTree));
        } else if (code2 === T.GRASS && rng.chance(0.05)) {
          nodes.push(makeNode(idCounter++, 'rock', px, py, CFG.stonePerRock));
        } else if (code2 === T.GRASS && rng.chance(0.06)) {
          nodes.push(makeNode(idCounter++, 'bush', px, py, CFG.berriesPerBush));
        } else if (code2 === T.SAND && rng.chance(0.03)) {
          nodes.push(makeNode(idCounter++, 'bush', px, py, CFG.berriesPerBush));
        }
      }
    }
    // A few guaranteed starters near spawn so day one is never a long walk.
    var starters = [
      ['tree', 3, 2], ['tree', -3, 3], ['tree', 4, -2],
      ['rock', -4, -2], ['bush', 2, -4], ['bush', -2, 4]
    ];
    for (var s = 0; s < starters.length; s++) {
      var st = starters[s];
      nodes.push(makeNode(idCounter++, st[0],
        (cx + st[1]) * CFG.tileSize, (cy + st[2]) * CFG.tileSize,
        st[0] === 'tree' ? CFG.woodPerTree : st[0] === 'rock' ? CFG.stonePerRock : CFG.berriesPerBush));
    }

    // Player spawn: the grass tile nearest the centre.
    var spawn = { x: cx * CFG.tileSize, y: cy * CFG.tileSize };
    var best = Infinity;
    for (var sy = 0; sy < n; sy++) {
      for (var sx = 0; sx < n; sx++) {
        if (tiles[tileIndex(sx, sy)] !== T.GRASS && tiles[tileIndex(sx, sy)] !== T.FOREST) continue;
        var ddx = sx - cx;
        var ddy = sy - cy;
        var d = ddx * ddx + ddy * ddy;
        if (d < best) {
          best = d;
          spawn = { x: (sx + 0.5) * CFG.tileSize, y: (sy + 0.5) * CFG.tileSize };
        }
      }
    }

    return {
      tiles: tiles,
      nodes: nodes,
      spawn: spawn,
      nextNodeId: idCounter,
      size: CFG.worldSize,
      tilesWide: n
    };
  }

  function makeNode(id, kind, x, y, amount) {
    return {
      id: id,
      kind: kind,
      x: x,
      y: y,
      amount: amount,
      maxAmount: amount,
      alive: true,
      regrow: 0,
      shake: 0
    };
  }

  function tileAt(world, px, py) {
    var tx = Math.floor(px / CFG.tileSize);
    var ty = Math.floor(py / CFG.tileSize);
    if (tx < 0 || ty < 0 || tx >= world.tilesWide || ty >= world.tilesWide) return T.DEEP;
    return world.tiles[tileIndex(tx, ty)];
  }

  function isLand(world, px, py) {
    var t = tileAt(world, px, py);
    return t === T.SAND || t === T.GRASS || t === T.FOREST;
  }

  // Circle vs node collision radius, by kind.
  function nodeRadius(node) {
    if (node.kind === 'tree') return 15;
    if (node.kind === 'rock') return 16;
    return 12;
  }

  // Is a point walkable? Land, outside nodes and outside buildings.
  function isWalkable(world, buildings, px, py, radius) {
    if (!isLand(world, px, py)) return false;
    for (var i = 0; i < world.nodes.length; i++) {
      var node = world.nodes[i];
      if (!node.alive) continue;
      var dx = px - node.x;
      var dy = py - node.y;
      var rr = nodeRadius(node) + radius - 4;
      if (dx * dx + dy * dy < rr * rr) return false;
    }
    for (var b = 0; b < buildings.length; b++) {
      var bd = buildings[b];
      var bdx = px - bd.x;
      var bdy = py - bd.y;
      var br = bd.radius + radius - 6;
      if (bdx * bdx + bdy * bdy < br * br) return false;
    }
    return true;
  }

  // Try to move a circle; slide along blocked axes.
  function moveCircle(world, buildings, pos, dx, dy, radius) {
    var nx = pos.x + dx;
    var ny = pos.y + dy;
    if (isWalkable(world, buildings, nx, pos.y, radius)) pos.x = nx;
    if (isWalkable(world, buildings, pos.x, ny, radius)) pos.y = ny;
    pos.x = clamp(pos.x, radius, world.size - radius);
    pos.y = clamp(pos.y, radius, world.size - radius);
  }

  // Nearest living node of any kind (or one kind) within maxDist.
  function nearestNode(world, x, y, maxDist, kind) {
    var bestNode = null;
    var bestD = maxDist * maxDist;
    for (var i = 0; i < world.nodes.length; i++) {
      var node = world.nodes[i];
      if (!node.alive || node.amount <= 0) continue;
      if (kind && node.kind !== kind) continue;
      var dx = node.x - x;
      var dy = node.y - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        bestNode = node;
      }
    }
    return bestNode;
  }

  // Regrow harvested nodes over time (called once per step with dt).
  function updateNodes(world, dt) {
    for (var i = 0; i < world.nodes.length; i++) {
      var node = world.nodes[i];
      if (node.shake > 0) node.shake -= dt;
      if (!node.alive && node.regrow > 0) {
        node.regrow -= dt;
        if (node.regrow <= 0) {
          node.alive = true;
          node.amount = node.maxAmount;
        }
      }
    }
  }

  EF.world = {
    T: T,
    generate: generate,
    makeNode: makeNode,
    tileAt: tileAt,
    isLand: isLand,
    nodeRadius: nodeRadius,
    isWalkable: isWalkable,
    moveCircle: moveCircle,
    nearestNode: nearestNode,
    updateNodes: updateNodes
  };
})();
