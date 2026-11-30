// Emberfall Isle — sound.
// Every sound is synthesized with WebAudio: no audio files, no network.
// The context only starts after the player's first click (browser policy),
// and every call is guarded so a missing audio device never breaks the game.
(function () {
  'use strict';

  var EF = window.EF;

  var ctx = null;
  var master = null;
  var muted = false;
  var fireNodes = null;

  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch (err) {
      return false;
    }
  }

  function unlock() {
    if (ensure() && ctx.state === 'suspended') {
      ctx.resume().catch(function () { /* audio stays off */ });
    }
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  // One oscillator blip with an envelope.
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure() || muted) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch (err) {
      /* sound is decoration, never fatal */
    }
  }

  // Filtered noise burst (chops, sizzles, thuds).
  function noise(dur, filterFreq, vol, type, delay) {
    if (!ensure() || muted) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var filter = ctx.createBiquadFilter();
      filter.type = type || 'bandpass';
      filter.frequency.value = filterFreq;
      var g = ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.05);
    } catch (err) {
      /* sound is decoration, never fatal */
    }
  }

  var SOUNDS = {
    chop: function () {
      noise(0.09, 900, 0.5, 'bandpass');
      tone(140, 0.08, 'triangle', 0.35, 70);
    },
    hit: function () {
      tone(620, 0.07, 'square', 0.22, 320);
      noise(0.06, 2400, 0.3, 'highpass');
    },
    eat: function () {
      tone(520, 0.09, 'sine', 0.3, 700);
      tone(760, 0.1, 'sine', 0.25, 900, 0.09);
    },
    cook: function () {
      noise(0.35, 3200, 0.22, 'highpass');
      tone(220, 0.3, 'sine', 0.12, 330);
    },
    build: function () {
      tone(180, 0.08, 'triangle', 0.4, 120);
      tone(180, 0.08, 'triangle', 0.35, 120, 0.12);
      tone(240, 0.1, 'triangle', 0.3, 160, 0.24);
    },
    fire: function () {
      noise(0.5, 500, 0.35, 'lowpass');
      tone(90, 0.4, 'sawtooth', 0.12, 60);
    },
    growl: function () {
      tone(70, 0.9, 'sawtooth', 0.3, 48);
      tone(93, 0.9, 'sawtooth', 0.18, 60, 0.05);
    },
    bite: function () {
      tone(110, 0.14, 'square', 0.4, 55);
      noise(0.1, 300, 0.4, 'lowpass');
    },
    win: function () {
      var notes = [523, 659, 784, 1047];
      for (var i = 0; i < notes.length; i++) {
        tone(notes[i], 0.35, 'triangle', 0.3, null, i * 0.16);
      }
    },
    lose: function () {
      var notes = [392, 330, 262, 196];
      for (var i = 0; i < notes.length; i++) {
        tone(notes[i], 0.4, 'triangle', 0.28, null, i * 0.2);
      }
    }
  };

  function play(name) {
    if (muted) return;
    var fn = SOUNDS[name];
    if (fn) fn();
  }

  // A soft looping crackle while a campfire burns nearby. Started and
  // stopped by main.js; cheap, and silent when muted or unsupported.
  function setFireCrackle(on) {
    if (!ensure()) return;
    try {
      if (on && !fireNodes) {
        var len = ctx.sampleRate * 1.2;
        var buf = ctx.createBuffer(1, len, ctx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.25;
        var src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        var filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        var g = ctx.createGain();
        g.gain.value = muted ? 0 : 0.10;
        src.connect(filter);
        filter.connect(g);
        g.connect(master);
        src.start();
        fireNodes = { src: src, gain: g };
      } else if (!on && fireNodes) {
        fireNodes.src.stop();
        fireNodes.src.disconnect();
        fireNodes = null;
      }
    } catch (err) {
      fireNodes = null;
    }
  }

  EF.audio = {
    unlock: unlock,
    toggleMute: toggleMute,
    isMuted: function () { return muted; },
    play: play,
    setFireCrackle: setFireCrackle
  };
})();
