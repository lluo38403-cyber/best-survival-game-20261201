// Emberfall Isle — entry point.
// Fixed 60Hz simulation, render every animation frame. In screenshot mode
// (?shot=N) the simulation is frozen and only the flames shimmer, so the
// shot is one composed frame of the real game.
(function () {
  'use strict';

  var EF = window.EF;
  var CFG = EF.CONFIG;

  // Surface script errors where a headless check can read them.
  window.__EF_ERRORS = [];
  window.addEventListener('error', function (e) {
    window.__EF_ERRORS.push(String(e.message || e.error || 'error'));
  });

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var state = EF.game.newGame(CFG.seed);

  // Debug handle for headless play-tests (read-only from the console).
  window.__EF_STATE = state;

  // Screenshot staging: build the scene, then freeze the simulation.
  var shot = EF.shots.paramShot();
  if (shot >= 1 && shot <= 4) {
    EF.shots.applyShot(state, shot);
  }

  EF.input.attach(canvas, state, {
    onClick: function (p) {
      EF.input.handleClick(state, p);
    },
    onRestart: function () {
      // Replace the contents, not the object: input's closures keep the
      // same state reference.
      var fresh = EF.game.newGame(CFG.seed);
      var s2 = EF.shots.paramShot();
      if (s2 >= 1 && s2 <= 4) EF.shots.applyShot(fresh, s2);
      else EF.game.startGame(fresh);
      var keys = Object.keys(state);
      for (var i = 0; i < keys.length; i++) delete state[keys[i]];
      var freshKeys = Object.keys(fresh);
      for (var j = 0; j < freshKeys.length; j++) state[freshKeys[j]] = fresh[freshKeys[j]];
    }
  });

  var last = performance.now();
  var acc = 0;
  var STEP_MS = 1000 / CFG.stepHz;

  function frame(now) {
    var elapsed = Math.min(250, now - last);
    last = now;
    if (EF.shots.active()) {
      // Frozen scene: only the visual clock moves (flames, water, sway).
      state.time += elapsed / 1000;
    } else {
      acc += elapsed;
      var guard = 0;
      while (acc >= STEP_MS && guard < 5) {
        EF.game.gameStep(state, CFG.stepDt, EF.input.keys);
        acc -= STEP_MS;
        guard++;
      }
      if (guard >= 5) acc = 0;
    }
    // Fire crackle follows whether the player stands by a lit fire.
    try {
      var near = state.status === 'playing' &&
        EF.game.nearFire(state, state.player.x, state.player.y);
      EF.audio.setFireCrackle(near);
    } catch (err) {
      /* audio is decoration */
    }
    EF.render.drawScene(ctx, state, EF.input.mouse.inside ? EF.input.mouse : null);
    window.__shotReady = true;
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
