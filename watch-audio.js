"use strict";

const WatchAudio = (() => {
  // CC0 foley from rubberduck (metal, wood and debris) and qubodup (bamboo and dull impact).
  const spans = {
    swing: [0, 0.118],
    hit: [0.16501, 0.13399],
    counter: [0.34601, 0.18],
    finish: [0.57302, 0.14299],
    heavyFinish: [0.76302, 0.22499],
    fall: [1.03501, 0.14499],
    heavyFall: [1.22701, 0.34],
    guard: [1.61401, 0.148],
    gate: [1.80902, 0.179],
    breach: [2.03503, 0.43],
    hurt: [2.51204, 0.18499],
    lan: [2.74404, 0.14],
    windup: [2.93104, 0.32],
    warning: [3.29805, 0.2],
    slam: [3.54506, 0.408],
    braceSlam: [4.00007, 0.308],
    bowRelease: [4.35508, 0.11],
    boltHit: [4.51209, 0.10401],
    tin: [4.66311, 0.32]
  };
  const raw = fetch("assets/watch-foley.mp3")
    .then(response => response.ok ? response.arrayBuffer() : null)
    .catch(() => null);
  const fallback = { bowRelease: "swing", boltHit: "hit", braceSlam: "slam", tin: "gate" };
  const noise = (at, life, low, high, gain, attack = 0.003, decay = 2.3) =>
    ({ at, life, low, high, gain, attack, decay, noise: true });
  const tone = (at, life, low, high, gain, attack = 0.004, decay = 2.4) =>
    ({ at, life, low, high, gain, attack, decay, noise: false });
  const cues = {
    siren: [tone(0, .94, 172, 301, .32, .19, .62), tone(.03, .86, 344, 602, .095, .18, .77),
      tone(.69, .86, 282, 161, .20, .15, .87), noise(.02, .44, 150, 730, .055, .09)],
    allClear: [tone(0, .37, 376, 365, .20, .024), tone(.43, .48, 261, 249, .18, .035)],

    swing: [noise(0, .092, 510, 3000, .48, .022), tone(.012, .059, 246, 128, .08)],
    hit: [noise(0, .065, 460, 4600, .69), tone(.006, .094, 208, 95, .30)],
    counter: [noise(0, .086, 680, 5100, .69), tone(.008, .13, 293, 111, .34), tone(.035, .082, 690, 352, .14)],
    finish: [noise(0, .104, 400, 3800, .58), tone(.008, .13, 164, 68, .36)],
    heavyFinish: [noise(0, .145, 320, 2910, .57), tone(.006, .18, 139, 50, .44)],
    fall: [noise(0, .097, 160, 810, .41), tone(.002, .105, 100, 56, .28)],
    heavyFall: [tone(0, .235, 106, 40, .54), noise(.012, .23, 150, 930, .49), noise(.093, .155, 210, 1080, .19)],
    guard: [noise(0, .087, 760, 3600, .50), tone(.008, .102, 436, 208, .23)],
    gate: [noise(0, .12, 230, 2580, .55), tone(.004, .14, 174, 76, .29)],
    breach: [noise(0, .15, 380, 4300, .63), tone(.012, .19, 112, 49, .41), noise(.055, .205, 650, 3800, .42)],
    hurt: [noise(0, .10, 350, 1710, .49), tone(.004, .15, 150, 65, .33)],
    lan: [noise(0, .073, 480, 2700, .51), tone(.008, .082, 305, 126, .21)],
    lamp: [tone(0, .17, 602, 311, .28), noise(0, .094, 1080, 4800, .49), tone(.06, .08, 806, 389, .13)],
    windup: [tone(0, .33, 96, 174, .43, .08, 1.1), noise(0, .23, 90, 870, .56, .036), tone(.136, .19, 242, 171, .22, .025)],
    warning: [tone(0, .13, 227, 360, .38), noise(0, .11, 340, 2030, .45), tone(.075, .13, 378, 219, .33)],
    slam: [tone(0, .38, 117, 39, .53), noise(0, .258, 110, 1980, .65), noise(.035, .31, 240, 1050, .42, .045)],
  };
  const threatHolds = { windup: 0.16, warning: 0.30, slam: 0.25, braceSlam: 0.22 };
  const weightedDefeats = new Set(["breach", "heavyFall", "heavyFinish"]);
  const variations = new Set(["swing", "hit", "gate", "finish", "fall", "boltHit"]);
  const limits = { gate: .09, guard: .09, fall: .055 };

  function sample(context, layers) {
    const rate = context.sampleRate, seconds = Math.max(...layers.map(l => l.at + l.life));
    const clip = context.createBuffer(1, Math.ceil(rate * seconds), rate), values = clip.getChannelData(0);
    let seed = 341039;
    for (const l of layers) {
      const start = Math.floor(l.at * rate), length = Math.floor(l.life * rate);
      const lo = 1 - Math.exp(-2 * Math.PI * l.low / rate), hi = 1 - Math.exp(-2 * Math.PI * l.high / rate);
      let slow = 0, fast = 0, phase = 0;
      for (let i = 0; i < length; i++) {
        const fraction = i / length;
        const gain = l.gain * Math.min(1, i / (l.attack * rate)) * (1 - fraction) ** l.decay;
        if (l.noise) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          const white = seed / 2147483648 - 1;
          slow += lo * (white - slow);
          fast += hi * (white - fast);
          values[start + i] += (fast - slow) * gain;
        } else {
          phase += 2 * Math.PI * (l.low + (l.high - l.low) * fraction) / rate;
          values[start + i] += (Math.sin(phase) + .16 * Math.sin(phase * 2)) * gain;
        }
      }
    }
    return clip;
  }

  function create(context) {
    const output = context.createGain(), ordinary = context.createGain(), defeats = context.createGain();
    output.gain.value = .83;
    ordinary.connect(output);
    defeats.connect(output);
    output.connect(context.destination);
    const clips = new Map(), last = new Map();
    let bank = null, variation = 0, priorityUntil = 0;
    raw.then(data => data && context.decodeAudioData(data.slice(0)))
      .then(decoded => { bank = decoded; }).catch(() => {});

    function protect(hold) {
      const now = context.currentTime;
      priorityUntil = Math.max(priorityUntil, now + hold);
      for (const [bus, level] of [[ordinary, .29], [defeats, .43]]) {
        bus.gain.cancelScheduledValues(now);
        bus.gain.setTargetAtTime(level, now, .008);
        bus.gain.setTargetAtTime(1, priorityUntil, .075);
      }
    }

    function play(cue, time, volume) {
      const previous = last.get(cue);
      if (limits[cue] && time >= previous && time - previous < limits[cue]) return false;
      last.set(cue, time);
      const span = bank && spans[cue];
      const hold = threatHolds[cue];
      const source = context.createBufferSource(), gain = context.createGain();
      if (span) source.buffer = bank;
      else {
        const key = fallback[cue] || cue;
        if (!clips.has(key)) clips.set(key, sample(context, cues[key]));
        source.buffer = clips.get(key);
      }
      if (variations.has(cue)) source.playbackRate.value = [1, .966, 1.039][variation++ % 3];
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(hold ? output : weightedDefeats.has(cue) ? defeats : ordinary);
      if (hold) protect(hold);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      if (span) source.start(context.currentTime, ...span);
      else source.start();
      return true;
    }
    function mute(muted) {
      output.gain.setTargetAtTime(muted ? 0 : .83, context.currentTime, .012);
    }
    return { output, play, mute };
  }
  return { create };
})();
