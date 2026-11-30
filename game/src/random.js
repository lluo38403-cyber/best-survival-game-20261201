// Emberfall Isle — seeded randomness.
// One deterministic stream per seed: mulberry32 for sequences, plus a small
// value-noise field for the island shape. Same seed => same island, every run.
(function () {
  'use strict';

  var EF = window.EF;

  // mulberry32: a tiny, fast, seedable PRNG.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Hash two integers into a stable 0..1 value (for noise lattice points).
  function hash2(seed, x, y) {
    var h = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function smooth(t) {
    return t * t * (3 - 2 * t);
  }

  // 2D value noise in 0..1, sampled at any (x, y).
  function valueNoise(seed, x, y) {
    var xi = Math.floor(x);
    var yi = Math.floor(y);
    var xf = x - xi;
    var yf = y - yi;
    var a = hash2(seed, xi, yi);
    var b = hash2(seed, xi + 1, yi);
    var c = hash2(seed, xi, yi + 1);
    var d = hash2(seed, xi + 1, yi + 1);
    var u = smooth(xf);
    var v = smooth(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  // Fractal noise: several octaves of value noise, still 0..1.
  function fbm(seed, x, y, octaves) {
    var total = 0;
    var amp = 0.5;
    var freq = 1;
    var norm = 0;
    for (var i = 0; i < octaves; i++) {
      total += amp * valueNoise(seed + i * 101, x * freq, y * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return total / norm;
  }

  // A stream object with the helpers the game uses.
  function makeStream(seed) {
    var next = mulberry32(seed);
    return {
      next: next,
      range: function (lo, hi) {
        return lo + next() * (hi - lo);
      },
      int: function (lo, hi) {
        return lo + Math.floor(next() * (hi - lo + 1));
      },
      pick: function (arr) {
        return arr[Math.floor(next() * arr.length)];
      },
      chance: function (p) {
        return next() < p;
      },
      angle: function () {
        return next() * Math.PI * 2;
      }
    };
  }

  EF.random = {
    mulberry32: mulberry32,
    hash2: hash2,
    valueNoise: valueNoise,
    fbm: fbm,
    makeStream: makeStream
  };
})();
