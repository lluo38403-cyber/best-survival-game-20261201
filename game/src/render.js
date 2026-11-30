// Emberfall Isle — rendering.
// Everything the eye sees: terrain, nodes, buildings, creatures, firelight,
// night, and the HUD. Canvas 2D only, no images, no network.
(function () {
  'use strict';

  var EF = window.EF;
  var CFG = EF.CONFIG;
  var C = CFG.colors;

  var lightCanvas = null;
  var lightCtx = null;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // 0 = deep night, 1 = full day. Smooth at dawn and dusk.
  function daylight(state) {
    var t = state.timeOfDay;
    var day = CFG.dayLength;
    var night = CFG.nightLength;
    var blend = 12;
    if (t < blend) return t / blend;
    if (t < day - blend) return 1;
    if (t < day) return 1 - (t - (day - blend)) / blend;
    if (t < day + blend) return (t - day) / blend * 0.25;
    if (t < day + night - blend) return 0;
    return (day + night - t) / blend * 0.25;
  }

  function cameraOf(state) {
    var p = state.player;
    var x = clamp(p.x - CFG.viewWidth / 2, 0, CFG.worldSize - CFG.viewWidth);
    var y = clamp(p.y - CFG.viewHeight / 2, 0, CFG.worldSize - CFG.viewHeight);
    if (state.shake > 0) {
      x += (Math.random() - 0.5) * state.shake * 14;
      y += (Math.random() - 0.5) * state.shake * 14;
    }
    return { x: x, y: y };
  }

  function hashTile(tx, ty) {
    return EF.random.hash2(CFG.seed, tx, ty);
  }

  function drawTerrain(ctx, state, cam) {
    var ts = CFG.tileSize;
    var x0 = Math.max(0, Math.floor(cam.x / ts));
    var y0 = Math.max(0, Math.floor(cam.y / ts));
    var x1 = Math.min(CFG.worldTiles - 1, Math.ceil((cam.x + CFG.viewWidth) / ts));
    var y1 = Math.min(CFG.worldTiles - 1, Math.ceil((cam.y + CFG.viewHeight) / ts));
    var light = daylight(state);
    for (var ty = y0; ty <= y1; ty++) {
      for (var tx = x0; tx <= x1; tx++) {
        var code = state.world.tiles[ty * CFG.worldTiles + tx];
        var px = tx * ts - cam.x;
        var py = ty * ts - cam.y;
        var h = hashTile(tx, ty);
        var base;
        if (code === EF.world.T.DEEP) base = C.waterDeep;
        else if (code === EF.world.T.SHALLOW) base = C.waterShallow;
        else if (code === EF.world.T.SAND) base = C.sand;
        else if (code === EF.world.T.FOREST) base = C.forestFloor;
        else base = h > 0.5 ? C.grassA : C.grassB;
        ctx.fillStyle = base;
        ctx.fillRect(px, py, ts + 1, ts + 1);
        // Speckle: grass blades, sand grains, water shimmer.
        if (code === EF.world.T.DEEP || code === EF.world.T.SHALLOW) {
          var shimmer = Math.sin(state.time * 1.6 + (tx + ty) * 1.3) * 0.5 + 0.5;
          ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + shimmer * 0.08).toFixed(3) + ')';
          ctx.fillRect(px + 6 + h * 12, py + 8 + ((h * 37) % 14), 12, 2);
        } else if (code === EF.world.T.GRASS || code === EF.world.T.FOREST) {
          ctx.fillStyle = h > 0.66 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.06)';
          ctx.fillRect(px + 4 + h * 18, py + 6 + ((h * 53) % 16), 3, 6);
          ctx.fillRect(px + 10 + ((h * 29) % 14), py + 14 + h * 8, 3, 5);
        } else if (code === EF.world.T.SAND) {
          ctx.fillStyle = 'rgba(120,90,40,0.18)';
          ctx.fillRect(px + 5 + h * 16, py + 9 + ((h * 41) % 14), 2, 2);
          ctx.fillRect(px + 16 + h * 8, py + 5 + ((h * 23) % 18), 2, 2);
        }
        // Dry grass patches near the beach.
        if (code === EF.world.T.GRASS && h > 0.86) {
          ctx.fillStyle = C.grassDry;
          ctx.globalAlpha = 0.5;
          ctx.fillRect(px, py, ts + 1, ts + 1);
          ctx.globalAlpha = 1;
        }
      }
    }
    // Soft warm tint at golden hour.
    if (light > 0.55 && light < 1) {
      ctx.fillStyle = 'rgba(255, 170, 80,' + ((1 - light) * 0.10).toFixed(3) + ')';
      ctx.fillRect(0, 0, CFG.viewWidth, CFG.viewHeight);
    }
  }

  function drawTree(ctx, node, cam, time) {
    var x = node.x - cam.x;
    var y = node.y - cam.y;
    var sway = node.shake > 0 ? Math.sin(time * 40) * 3 * node.shake * 4 : Math.sin(time * 1.2 + node.id) * 1.2;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.treeTrunk;
    ctx.fillRect(x - 3, y - 6, 6, 18);
    ctx.fillStyle = C.treeLeaf;
    ctx.beginPath();
    ctx.arc(x + sway, y - 16, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.treeLeaf2;
    ctx.beginPath();
    ctx.arc(x - 7 + sway, y - 8, 10, 0, Math.PI * 2);
    ctx.arc(x + 8 + sway, y - 8, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(x - 4 + sway, y - 20, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRock(ctx, node, cam) {
    var x = node.x - cam.x;
    var y = node.y - cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.rock;
    ctx.beginPath();
    ctx.moveTo(x - 15, y + 8);
    ctx.lineTo(x - 10, y - 10);
    ctx.lineTo(x + 2, y - 16);
    ctx.lineTo(x + 14, y - 6);
    ctx.lineTo(x + 12, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.rockDark;
    ctx.beginPath();
    ctx.moveTo(x + 2, y - 16);
    ctx.lineTo(x + 14, y - 6);
    ctx.lineTo(x + 12, y + 8);
    ctx.lineTo(x - 2, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 10);
    ctx.lineTo(x + 2, y - 16);
    ctx.lineTo(x - 2, y - 4);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(ctx, node, cam, time) {
    var x = node.x - cam.x;
    var y = node.y - cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.berryLeaf;
    ctx.beginPath();
    ctx.arc(x - 7, y - 2, 9, 0, Math.PI * 2);
    ctx.arc(x + 7, y - 2, 9, 0, Math.PI * 2);
    ctx.arc(x, y - 9, 10, 0, Math.PI * 2);
    ctx.fill();
    if (node.amount > 0) {
      for (var i = 0; i < node.amount; i++) {
        var bx = x - 8 + i * 8 + Math.sin(node.id * 3 + i) * 2;
        var by = y - 6 + (i % 2) * 5;
        ctx.fillStyle = C.berryFruit;
        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(bx - 1, by - 1, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawFlame(ctx, x, y, scale, time, seed) {
    var f1 = Math.sin(time * 11 + seed) * 0.5 + 0.5;
    var f2 = Math.sin(time * 17 + seed * 2) * 0.5 + 0.5;
    var h = (26 + f1 * 10) * scale;
    ctx.fillStyle = C.fireEdge;
    ctx.beginPath();
    ctx.moveTo(x - 11 * scale, y);
    ctx.quadraticCurveTo(x - 12 * scale, y - h * 0.7, x - 2 * scale, y - h);
    ctx.quadraticCurveTo(x + 10 * scale, y - h * 0.6, x + 11 * scale, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.fireMid;
    ctx.beginPath();
    ctx.moveTo(x - 7 * scale, y);
    ctx.quadraticCurveTo(x - 7 * scale, y - h * 0.55, x, y - h * 0.72);
    ctx.quadraticCurveTo(x + 7 * scale, y - h * 0.5, x + 7 * scale, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.fireCore;
    ctx.beginPath();
    ctx.ellipse(x + (f2 - 0.5) * 3, y - h * 0.28, 3.4 * scale, (6 + f2 * 4) * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBuilding(ctx, b, cam, time) {
    var x = b.x - cam.x;
    var y = b.y - cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + b.radius * 0.7, b.radius, b.radius * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    if (b.kind === 'campfire') {
      // Stone ring.
      ctx.fillStyle = C.rock;
      for (var i = 0; i < 7; i++) {
        var a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crossed logs.
      ctx.strokeStyle = '#5d3d24';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 6);
      ctx.lineTo(x + 12, y - 6);
      ctx.moveTo(x + 12, y + 6);
      ctx.lineTo(x - 12, y - 6);
      ctx.stroke();
      if (b.lit) drawFlame(ctx, x, y + 2, 1, time, b.id);
    } else if (b.kind === 'wall') {
      // A short log wall; chewed walls lean and splinter.
      var lean = b.hp < 100 ? (100 - b.hp) / 100 * 0.12 : 0;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(lean);
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(-20, -16, 40, 26);
      ctx.fillStyle = '#8d6138';
      ctx.fillRect(-20, -16, 40, 5);
      ctx.fillRect(-20, -3, 40, 5);
      ctx.fillRect(-20, 10, 40, 5);
      ctx.strokeStyle = '#5d3d24';
      ctx.lineWidth = 2;
      for (var k = -12; k <= 12; k += 12) {
        ctx.beginPath();
        ctx.moveTo(x + k - x, -16);
        ctx.lineTo(x + k - x, 10);
        ctx.stroke();
      }
      ctx.restore();
      if (b.hp < 100) {
        ctx.fillStyle = '#ff7a7a';
        ctx.fillRect(x - 20, y - 24, 40 * (b.hp / 100), 4);
      }
    } else if (b.kind === 'shelter') {
      // A-frame hut of branches and leaves.
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath();
      ctx.moveTo(x - 30, y + 14);
      ctx.lineTo(x, y - 30);
      ctx.lineTo(x + 30, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C.treeLeaf;
      ctx.beginPath();
      ctx.moveTo(x - 26, y + 12);
      ctx.lineTo(x, y - 24);
      ctx.lineTo(x + 26, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2a1c10';
      ctx.beginPath();
      ctx.moveTo(x - 10, y + 14);
      ctx.lineTo(x, y - 8);
      ctx.lineTo(x + 10, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3d7d33';
      ctx.beginPath();
      ctx.arc(x - 14, y - 6, 7, 0, Math.PI * 2);
      ctx.arc(x + 12, y - 12, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.kind === 'signal') {
      // Tall pyre: stacked logs, unlit grey, lit with big flame + smoke.
      ctx.strokeStyle = '#5d3d24';
      ctx.lineWidth = 6;
      for (var j = 0; j < 4; j++) {
        var yy = y + 12 - j * 7;
        ctx.beginPath();
        ctx.moveTo(x - 18 + j * 2, yy);
        ctx.lineTo(x + 18 - j * 2, yy - 3);
        ctx.stroke();
      }
      ctx.fillStyle = '#8a6a45';
      ctx.fillRect(x - 22, y + 10, 44, 6);
      if (b.lit) {
        drawFlame(ctx, x, y + 4, 1.7, time, b.id * 3);
        // Smoke column.
        for (var s = 0; s < 5; s++) {
          var sy = y - 40 - s * 22 - ((time * 12 + s * 30) % 22);
          var sx = x + Math.sin(time * 0.9 + s * 1.7) * (6 + s * 4);
          ctx.fillStyle = 'rgba(220,220,220,' + (0.5 - s * 0.08).toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(sx, sy, 9 + s * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawPlayer(ctx, state, cam) {
    var p = state.player;
    var x = p.x - cam.x;
    var y = p.y - cam.y;
    var bob = p.moving ? Math.sin(state.time * 12) * 2 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 4);
    ctx.lineTo(x - 5, y + 12 + bob);
    ctx.moveTo(x + 4, y + 4);
    ctx.lineTo(x + 5, y + 12 - bob);
    ctx.stroke();
    // Body: orange jacket.
    ctx.fillStyle = C.playerJacket;
    ctx.beginPath();
    ctx.arc(x, y - 2 + bob * 0.4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c96a1e';
    ctx.fillRect(x - 11, y - 2 + bob * 0.4, 22, 4);
    // Head.
    ctx.fillStyle = C.playerSkin;
    ctx.beginPath();
    ctx.arc(x, y - 16 + bob * 0.4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3220';
    ctx.beginPath();
    ctx.arc(x, y - 19 + bob * 0.4, 8, Math.PI, Math.PI * 2);
    ctx.fill();
    // Axe: rests on the shoulder, swings on attack / chop.
    var arm = p.dir;
    var swing = 0;
    if (p.swing > 0) swing = Math.sin((1 - p.swing / CFG.axeCooldown) * Math.PI) * 1.4;
    else if (p.chopNode) swing = Math.sin(state.time * 9) * 0.5;
    var ax = Math.cos(arm + swing * 0.6 - 0.5);
    var ay = Math.sin(arm + swing * 0.6 - 0.5);
    var hx = x + ax * 14;
    var hy = y - 2 + ay * 14;
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + ax * 12, hy + ay * 12);
    ctx.stroke();
    ctx.fillStyle = '#b9bec8';
    ctx.beginPath();
    ctx.arc(hx + ax * 14, hy + ay * 14, 5, 0, Math.PI * 2);
    ctx.fill();
    // Facing tick.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(x + Math.cos(p.dir) * 6, y - 16 + Math.sin(p.dir) * 4, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWolf(ctx, w, cam, state) {
    var x = w.x - cam.x;
    var y = w.y - cam.y;
    var run = Math.sin(state.time * 14 + w.seed * 20) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = C.wolfFur;
    ctx.beginPath();
    ctx.ellipse(x, y, 17, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head toward the player.
    var ang = Math.atan2(state.player.y - w.y, state.player.x - w.x);
    var hx = x + Math.cos(ang) * 15;
    var hy = y + Math.sin(ang) * 6;
    ctx.fillStyle = C.wolfFurDark;
    ctx.beginPath();
    ctx.moveTo(hx - 4, hy - 6);
    ctx.lineTo(hx - 1, hy - 13);
    ctx.lineTo(hx + 3, hy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.wolfFur;
    ctx.beginPath();
    ctx.arc(hx, hy, 8, 0, Math.PI * 2);
    ctx.fill();
    // Snout.
    ctx.fillStyle = C.wolfFurDark;
    ctx.beginPath();
    ctx.arc(hx + Math.cos(ang) * 7, hy + Math.sin(ang) * 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Eyes glow at night, with a faint red halo so the threat reads in the dark.
    if (state.isNight) {
      var halo = ctx.createRadialGradient(x, y, 4, x, y, 34);
      halo.addColorStop(0, 'rgba(255, 60, 40, 0.16)');
      halo.addColorStop(1, 'rgba(255, 60, 40, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(hx + Math.cos(ang - 0.4) * 5, hy - 2, 2.2, 0, Math.PI * 2);
      ctx.arc(hx + Math.cos(ang + 0.4) * 5, hy - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#1c1c22';
      ctx.beginPath();
      ctx.arc(hx - 2, hy - 2, 1.5, 0, Math.PI * 2);
      ctx.arc(hx + 3, hy - 2, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Tail.
    ctx.strokeStyle = C.wolfFurDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 15, y - 2);
    ctx.quadraticCurveTo(x - 24, y - 6 + run, x - 22, y + 2);
    ctx.stroke();
    // Health pips when hurt.
    if (w.hp < CFG.wolfHealth) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 14, y - 20, 28, 4);
      ctx.fillStyle = '#ff5b5b';
      ctx.fillRect(x - 14, y - 20, 28 * (w.hp / CFG.wolfHealth), 4);
    }
    // Chewing a wall.
    if (w.chewTarget) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('咬！', x, y - 24);
    }
  }

  function drawFloaters(ctx, state, cam) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (var i = 0; i < state.floaters.length; i++) {
      var f = state.floaters[i];
      ctx.globalAlpha = clamp(f.t, 0, 1);
      ctx.fillStyle = f.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 3;
      var fx = f.x - cam.x;
      var fy = f.y - cam.y;
      ctx.strokeText(f.text, fx, fy);
      ctx.fillText(f.text, fx, fy);
    }
    ctx.globalAlpha = 1;
  }

  function drawGhost(ctx, state, cam, mouse) {
    if (!state.selectedRecipe || !mouse) return;
    var info = EF.craft.ghostInfo(state, mouse.wx, mouse.wy);
    if (!info) return;
    var x = mouse.wx - cam.x;
    var y = mouse.wy - cam.y;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = info.ok ? '#9fe08a' : '#ff6b6b';
    ctx.beginPath();
    ctx.arc(x, y, info.recipe.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = info.ok ? '#9fe08a' : '#ff6b6b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, info.recipe.radius, 0, Math.PI * 2);
    ctx.stroke();
    if (info.reason) {
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd9d9';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3;
      ctx.strokeText(info.reason, x, y - info.recipe.radius - 10);
      ctx.fillText(info.reason, x, y - info.recipe.radius - 10);
    }
  }

  function drawLighting(ctx, state, cam) {
    var light = daylight(state);
    if (light > 0.92) return;
    if (!lightCanvas) {
      lightCanvas = document.createElement('canvas');
      lightCanvas.width = CFG.viewWidth;
      lightCanvas.height = CFG.viewHeight;
      lightCtx = lightCanvas.getContext('2d');
    }
    var lctx = lightCtx;
    lctx.clearRect(0, 0, CFG.viewWidth, CFG.viewHeight);
    var darkness = (1 - light) * 0.62;
    lctx.fillStyle = 'rgba(6, 10, 34,' + darkness.toFixed(3) + ')';
    lctx.fillRect(0, 0, CFG.viewWidth, CFG.viewHeight);
    lctx.globalCompositeOperation = 'destination-out';
    // Holes of light: fires, the player, the moon's faint glow.
    var fires = EF.game.litFires(state);
    for (var i = 0; i < fires.length; i++) {
      var f = fires[i];
      var fx = f.x - cam.x;
      var fy = f.y - cam.y;
      var grad = lctx.createRadialGradient(fx, fy, 10, fx, fy, f.r);
      grad.addColorStop(0, 'rgba(0,0,0,0.95)');
      grad.addColorStop(0.6, 'rgba(0,0,0,0.55)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(fx, fy, f.r, 0, Math.PI * 2);
      lctx.fill();
    }
    var px = state.player.x - cam.x;
    var py = state.player.y - cam.y;
    var pgrad = lctx.createRadialGradient(px, py, 8, px, py, 90);
    pgrad.addColorStop(0, 'rgba(0,0,0,0.5)');
    pgrad.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = pgrad;
    lctx.beginPath();
    lctx.arc(px, py, 90, 0, Math.PI * 2);
    lctx.fill();
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
    // Warm fire glow on top of the dark.
    ctx.globalCompositeOperation = 'lighter';
    for (var j = 0; j < fires.length; j++) {
      var f2 = fires[j];
      var gx = f2.x - cam.x;
      var gy = f2.y - cam.y;
      var flick = 0.9 + Math.sin(state.time * 9 + j * 5) * 0.08;
      var ggrad = ctx.createRadialGradient(gx, gy, 8, gx, gy, f2.r * 0.85 * flick);
      ggrad.addColorStop(0, 'rgba(255, 150, 50, 0.20)');
      ggrad.addColorStop(0.55, 'rgba(255, 110, 30, 0.08)');
      ggrad.addColorStop(1, 'rgba(255, 110, 30, 0)');
      ctx.fillStyle = ggrad;
      ctx.beginPath();
      ctx.arc(gx, gy, f2.r * 0.85 * flick, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function bar(ctx, x, y, w, h, frac, fill, label, icon) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(frac, 0, 1)), h - 2, 4);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(icon + ' ' + label + ' ' + Math.round(frac * 100), x + 7, y + h - 5);
  }

  function drawHUD(ctx, state) {
    var p = state.player;
    // Top-left: vitals.
    ctx.fillStyle = C.hudPanel;
    ctx.beginPath();
    ctx.roundRect(14, 12, 250, 92, 10);
    ctx.fill();
    bar(ctx, 26, 22, 226, 18, p.health / CFG.playerMaxHealth, '#d94f4f', '血量', '♥');
    bar(ctx, 26, 46, 226, 18, p.hunger / CFG.playerMaxHunger, '#e08a2e', '饥饿', '◆');
    bar(ctx, 26, 70, 226, 18, p.warmth / CFG.playerMaxWarmth, '#4f9fd8', '体温', '▲');
    // Top-centre: day and time dial.
    ctx.fillStyle = C.hudPanel;
    ctx.beginPath();
    ctx.roundRect(CFG.viewWidth / 2 - 130, 12, 260, 44, 10);
    ctx.fill();
    var cyc = EF.game.cycleLength();
    var prog = state.timeOfDay / cyc;
    ctx.fillStyle = '#f2ead8';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('第 ' + state.day + ' 天  ' + (state.isNight ? '夜晚' : '白天'), CFG.viewWidth / 2, 32);
    // Sun / moon marker on the time line.
    ctx.fillStyle = state.isNight ? '#cdd8ff' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(CFG.viewWidth / 2 - 100 + 200 * prog, 46, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(CFG.viewWidth / 2 - 100, 46);
    ctx.lineTo(CFG.viewWidth / 2 + 100, 46);
    ctx.stroke();
    ctx.strokeStyle = state.isNight ? '#9fb4ff' : '#ffd23e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(CFG.viewWidth / 2 - 100, 46);
    ctx.lineTo(CFG.viewWidth / 2 - 100 + 200 * prog, 46);
    ctx.stroke();
    // Top-right: inventory and score.
    ctx.fillStyle = C.hudPanel;
    ctx.beginPath();
    ctx.roundRect(CFG.viewWidth - 264, 12, 250, 92, 10);
    ctx.fill();
    ctx.fillStyle = '#f2ead8';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('背包', CFG.viewWidth - 250, 32);
    ctx.font = '15px system-ui, sans-serif';
    // Coloured chips instead of emoji, so the HUD renders on any system.
    ctx.fillStyle = '#c98d4b';
    ctx.fillRect(CFG.viewWidth - 250, 44, 10, 10);
    ctx.fillStyle = '#f2ead8';
    ctx.fillText('木头 ' + state.inv.wood, CFG.viewWidth - 236, 54);
    ctx.fillStyle = '#cfcfd6';
    ctx.fillRect(CFG.viewWidth - 150, 44, 10, 10);
    ctx.fillStyle = '#f2ead8';
    ctx.fillText('石头 ' + state.inv.stone, CFG.viewWidth - 136, 54);
    ctx.fillStyle = '#d23c3c';
    ctx.fillRect(CFG.viewWidth - 250, 68, 10, 10);
    ctx.fillStyle = '#f2ead8';
    ctx.fillText('浆果 ' + state.inv.berry, CFG.viewWidth - 236, 78);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(CFG.viewWidth - 150, 68, 10, 10);
    ctx.fillStyle = '#f2ead8';
    ctx.fillText('烤浆果 ' + state.inv.cooked, CFG.viewWidth - 136, 78);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('分数 ' + EF.game.scoreOf(state), CFG.viewWidth - 14, 124);
    ctx.textAlign = 'left';
    // Bottom: build bar.
    var items = EF.craft.buildBar(state);
    var bw = 118;
    var gap = 8;
    var total = items.length * bw + (items.length - 1) * gap;
    var bx = (CFG.viewWidth - total) / 2;
    var by = CFG.viewHeight - 58;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var ix = bx + i * (bw + gap);
      ctx.fillStyle = it.selected ? 'rgba(255, 210, 62, 0.92)' : C.hudPanel;
      ctx.beginPath();
      ctx.roundRect(ix, by, bw, 46, 8);
      ctx.fill();
      ctx.fillStyle = it.selected ? '#222' : (it.affordable ? '#f2ead8' : '#9a9a92');
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('[' + it.key + '] ' + it.name, ix + 9, by + 18);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('木' + it.wood + (it.stone ? ' 石' + it.stone : ''), ix + 9, by + 36);
    }
    ctx.fillStyle = 'rgba(242,234,216,0.85)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD 移动 · 点击采集/攻击 · E 吃东西 · 1-4 建造 · M 静音',
      CFG.viewWidth / 2, CFG.viewHeight - 66);
    // Toasts.
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (var m = 0; m < state.messages.length; m++) {
      var msg = state.messages[m];
      var my = CFG.viewHeight - 120 - m * 26;
      ctx.globalAlpha = clamp(msg.t, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      var w = ctx.measureText(msg.text).width + 24;
      ctx.beginPath();
      ctx.roundRect(CFG.viewWidth / 2 - w / 2, my - 18, w, 24, 7);
      ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText(msg.text, CFG.viewWidth / 2, my);
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle(ctx, state) {
    ctx.fillStyle = 'rgba(6, 14, 10, 0.72)';
    ctx.fillRect(0, 0, CFG.viewWidth, CFG.viewHeight);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('Emberfall Isle', CFG.viewWidth / 2, 210);
    ctx.fillStyle = '#f2ead8';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('余烬岛 · 五日求生', CFG.viewWidth / 2, 258);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#d8d2bd';
    ctx.fillText('你流落到一座余烬小岛。白天砍树采石、摘浆果、盖篝火；', CFG.viewWidth / 2, 318);
    ctx.fillText('夜里狼群出没，躲进火光、筑起木墙，熬过 5 天，', CFG.viewWidth / 2, 346);
    ctx.fillText('点燃信号火堆，等待救援。', CFG.viewWidth / 2, 374);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#9fe08a';
    ctx.fillText('WASD / 方向键移动　·　鼠标点击采集与攻击　·　E 吃东西　·　1-4 建造', CFG.viewWidth / 2, 428);
    var pulse = 0.7 + Math.sin(state.time * 3) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('— 点击开始求生 —', CFG.viewWidth / 2, 500);
    ctx.globalAlpha = 1;
  }

  function drawEnd(ctx, state, won) {
    ctx.fillStyle = won ? 'rgba(10, 30, 16, 0.78)' : 'rgba(30, 8, 8, 0.78)';
    ctx.fillRect(0, 0, CFG.viewWidth, CFG.viewHeight);
    if (won) {
      // Let the lit signal fire shine through the overlay: glow, flame, smoke.
      var sig = null;
      for (var i = 0; i < state.buildings.length; i++) {
        if (state.buildings[i].kind === 'signal' && state.buildings[i].lit) sig = state.buildings[i];
      }
      if (sig) {
        var cam = cameraOf(state);
        var fx = sig.x - cam.x;
        var fy = sig.y - cam.y;
        var glow = ctx.createRadialGradient(fx, fy, 10, fx, fy, 260);
        glow.addColorStop(0, 'rgba(255, 170, 60, 0.55)');
        glow.addColorStop(0.5, 'rgba(255, 120, 40, 0.22)');
        glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(fx, fy, 260, 0, Math.PI * 2);
        ctx.fill();
        drawFlame(ctx, fx, fy + 4, 2.2, state.time, 7);
        for (var s = 0; s < 6; s++) {
          var sy = fy - 60 - s * 26 - ((state.time * 14 + s * 34) % 26);
          var sx = fx + Math.sin(state.time * 0.9 + s * 1.7) * (8 + s * 5);
          ctx.fillStyle = 'rgba(230,230,230,' + (0.55 - s * 0.08).toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(sx, sy, 11 + s * 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#ffd23e' : '#ff7a7a';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText(won ? '获救了！' : '你倒下了……', CFG.viewWidth / 2, 240);
    ctx.fillStyle = '#f2ead8';
    ctx.font = '20px system-ui, sans-serif';
    if (won) {
      ctx.fillText('信号火堆的浓烟引来了救援船。你活过了 ' + state.day + ' 天，离开了余烬岛。',
        CFG.viewWidth / 2, 300);
    } else {
      ctx.fillText('余烬岛的第 ' + state.day + ' 天夜里，你的求生之旅结束了。',
        CFG.viewWidth / 2, 300);
    }
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('存活 ' + (state.day - 1) + ' 天 · 采集 ' + state.stats.gathered + ' 次 · 击退狼 ' +
      state.stats.wolvesRepelled + ' 只 · 建造 ' + state.stats.built + ' 座',
      CFG.viewWidth / 2, 352);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('总分 ' + EF.game.scoreOf(state), CFG.viewWidth / 2, 410);
    ctx.fillStyle = '#d8d2bd';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('按 R 重新开始', CFG.viewWidth / 2, 470);
  }

  function drawScene(ctx, state, mouse) {
    var cam = cameraOf(state);
    drawTerrain(ctx, state, cam);
    // One painter pass: nodes, buildings, creatures sorted by y.
    var drawables = [];
    for (var i = 0; i < state.world.nodes.length; i++) {
      var node = state.world.nodes[i];
      if (!node.alive) continue;
      if (node.x < cam.x - 60 || node.x > cam.x + CFG.viewWidth + 60 ||
        node.y < cam.y - 60 || node.y > cam.y + CFG.viewHeight + 60) continue;
      drawables.push({ y: node.y, kind: 'node', node: node });
    }
    for (var b = 0; b < state.buildings.length; b++) {
      drawables.push({ y: state.buildings[b].y, kind: 'building', b: state.buildings[b] });
    }
    drawables.push({ y: state.player.y, kind: 'player' });
    for (var w = 0; w < state.wolves.length; w++) {
      drawables.push({ y: state.wolves[w].y, kind: 'wolf', w: state.wolves[w] });
    }
    drawables.sort(function (a, b) { return a.y - b.y; });
    for (var d = 0; d < drawables.length; d++) {
      var item = drawables[d];
      if (item.kind === 'node') {
        if (item.node.kind === 'tree') drawTree(ctx, item.node, cam, state.time);
        else if (item.node.kind === 'rock') drawRock(ctx, item.node, cam);
        else drawBush(ctx, item.node, cam, state.time);
      } else if (item.kind === 'building') {
        drawBuilding(ctx, item.b, cam, state.time);
      } else if (item.kind === 'player') {
        drawPlayer(ctx, state, cam);
      } else {
        drawWolf(ctx, item.w, cam, state);
      }
    }
    drawFloaters(ctx, state, cam);
    drawGhost(ctx, state, cam, mouse);
    drawLighting(ctx, state, cam);
    if (state.status === 'playing') drawHUD(ctx, state);
    if (state.status === 'title') drawTitle(ctx, state);
    if (state.status === 'won') drawEnd(ctx, state, true);
    if (state.status === 'lost') drawEnd(ctx, state, false);
  }

  EF.render = {
    drawScene: drawScene,
    daylight: daylight,
    cameraOf: cameraOf
  };
})();
