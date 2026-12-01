"use strict";
globalThis.EmberNative = {
  install(game) { globalThis.emberGame = game; },
  sound(frequency, duration) { emberTone(frequency, duration); },
  foley(cue, volume) { emberFoley(cue, volume); },
  project(place, x, y) {
    // Combat feedback uses the same world axes as SpriteKit.
    return Street.outdoor(place) ? {x:51*x-38*y,y:17*x+25*y} : {x:69*x-55*y,y:24*x+35*y};
  },
};
const localStorage = {
  getItem(key) { return emberLoad(key); },
  setItem(key, value) { emberSave(key, value); }
};
