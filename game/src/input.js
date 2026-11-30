// Emberfall Isle — input.
// Keyboard (WASD / arrows, E to eat, 1-4 to build, M to mute, R to restart)
// and mouse (click to move, gather, attack, build; hover shows the ghost).
// Translates screen pixels to world coordinates and hands the game actions.
(function () {
  'use strict';

  var EF = window.EF;
  var CFG = EF.CONFIG;

  var keys = { left: false, right: false, up: false, down: false };
  var mouse = { sx: 0, sy: 0, wx: 0, wy: 0, inside: false };

  function attach(canvas, state, hooks) {
    function toWorld(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      var sx = (clientX - rect.left) * (CFG.viewWidth / rect.width);
      var sy = (clientY - rect.top) * (CFG.viewHeight / rect.height);
      var cam = EF.render.cameraOf(state);
      return { sx: sx, sy: sy, wx: sx + cam.x, wy: sy + cam.y };
    }

    canvas.addEventListener('mousemove', function (e) {
      var p = toWorld(e.clientX, e.clientY);
      mouse.sx = p.sx;
      mouse.sy = p.sy;
      mouse.wx = p.wx;
      mouse.wy = p.wy;
      mouse.inside = true;
    });

    canvas.addEventListener('mouseleave', function () {
      mouse.inside = false;
    });

    canvas.addEventListener('click', function (e) {
      var p = toWorld(e.clientX, e.clientY);
      mouse.sx = p.sx;
      mouse.sy = p.sy;
      mouse.wx = p.wx;
      mouse.wy = p.wy;
      if (hooks.onClick) hooks.onClick(p);
    });

    window.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keys.left = true;
      else if (k === 'arrowright' || k === 'd') keys.right = true;
      else if (k === 'arrowup' || k === 'w') keys.up = true;
      else if (k === 'arrowdown' || k === 's') keys.down = true;
      else if (k === 'e') {
        if (state.status === 'playing') EF.game.eatBerry(state);
      } else if (k === 'm') {
        EF.audio.toggleMute();
      } else if (k === 'r') {
        if (state.status === 'won' || state.status === 'lost') {
          if (hooks.onRestart) hooks.onRestart();
        }
      } else if (k === 'escape') {
        state.selectedRecipe = null;
      } else if (k >= '1' && k <= '4') {
        if (state.status === 'playing') EF.craft.selectByKey(state, k);
      }
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].indexOf(k) >= 0) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', function (e) {
      var k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keys.left = false;
      else if (k === 'arrowright' || k === 'd') keys.right = false;
      else if (k === 'arrowup' || k === 'w') keys.up = false;
      else if (k === 'arrowdown' || k === 's') keys.down = false;
    });
  }

  // Decide what a click means, in priority order.
  function handleClick(state, p) {
    if (state.status === 'title') {
      EF.game.startGame(state);
      EF.audio.unlock();
      return;
    }
    if (state.status === 'won' || state.status === 'lost') return;
    // The build bar is screen space, not world space.
    var bar = buildBarHitLocal(state, p.sx, p.sy);
    if (bar) {
      EF.craft.selectRecipe(state, bar.id);
      return;
    }
    // A selected recipe: this click places it.
    if (state.selectedRecipe) {
      EF.craft.tryPlaceAt(state, p.wx, p.wy);
      return;
    }
    // A wolf near the click: swing the axe.
    var wolfNear = false;
    for (var i = 0; i < state.wolves.length; i++) {
      var w = state.wolves[i];
      var dx = w.x - p.wx;
      var dy = w.y - p.wy;
      if (dx * dx + dy * dy < 90 * 90) {
        wolfNear = true;
        break;
      }
    }
    if (wolfNear) {
      if (!EF.game.attackAt(state, p.wx, p.wy)) {
        state.moveTarget = { x: p.wx, y: p.wy };
      }
      return;
    }
    // A campfire or signal fire near the click: cook, or light it.
    for (var b = 0; b < state.buildings.length; b++) {
      var bd = state.buildings[b];
      var bdx = bd.x - p.wx;
      var bdy = bd.y - p.wy;
      if (bdx * bdx + bdy * bdy < (bd.radius + 26) * (bd.radius + 26)) {
        if (bd.kind === 'campfire') EF.game.cookAtFire(state, bd);
        else if (bd.kind === 'signal') EF.game.lightSignal(state, bd);
        else if (bd.kind === 'shelter') EF.game.toast(state, '庇护所：在附近缓慢回血');
        return;
      }
    }
    // A resource node near the click: walk over and gather it.
    var node = EF.world.nearestNode(state.world, p.wx, p.wy, 120);
    if (node) {
      state.gatherTarget = node;
      state.moveTarget = null;
      return;
    }
    // Otherwise: walk there.
    state.gatherTarget = null;
    state.moveTarget = { x: p.wx, y: p.wy };
  }

  function buildBarHitLocal(state, sx, sy) {
    var items = EF.craft.buildBar(state);
    var bw = 118;
    var gap = 8;
    var total = items.length * bw + (items.length - 1) * gap;
    var bx = (CFG.viewWidth - total) / 2;
    var by = CFG.viewHeight - 58;
    if (sy < by || sy > by + 46 || sx < bx || sx > bx + total) return null;
    var idx = Math.floor((sx - bx) / (bw + gap));
    if (idx < 0 || idx >= items.length) return null;
    return items[idx];
  }

  EF.input = {
    keys: keys,
    mouse: mouse,
    attach: attach,
    handleClick: handleClick
  };
})();
