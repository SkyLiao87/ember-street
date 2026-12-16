const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Script, createContext } = require("node:vm");

const scripts = ["mobile/Resources/engine-host.js", "city.js", "world.js", "households.js", "equipment.js", "survival.js", "campaign.js", "game.js"]
  .map(file => new Script(readFileSync(join(__dirname, "..", file), "utf8"), { filename: file }));
const languageCatalog=new Script(readFileSync(join(__dirname,"..","localization.js"),"utf8")+"\nGameText");

function launch(seed, oldRun, language, {civic=false}={}) {
  const saves = new Map();
  const classicKey="ember-street.single.v1", campaignKey="ember-street.rebuild.v1";
  if (oldRun) {
    saves.set(oldRun.campaign ? campaignKey : classicKey,JSON.stringify(oldRun));
    if (oldRun.campaign) saves.set(classicKey+".slot","campaign");
  }
  let nextSeed = seed;
  let game;
  function load() {
    const context = createContext({
      emberLoad: key => saves.get(key) ?? null,
      emberSave: (key, value) => saves.set(key, value),
      emberTone() {},
      emberFoley() {}
    });
    if (seed !== undefined) context.Math = Object.create(Math, {
      random: {value: () => (nextSeed++ >>> 0) / 0x100000000}
    });
    if (language) languageCatalog.runInContext(context).setLanguage(language);
    for (const [i,script] of scripts.entries()) {
      script.runInContext(context);
      // The browser feature can be exercised via engine steps without pretending
      // the current native client has the new controls.
      if(i===0 && civic) context.EmberNative.civicQA=true;
    }
    game = context.emberGame;
  }
  load();
  return {
    status: () => JSON.parse(game.status()),
    map: () => JSON.parse(game.view()),
    art: id => JSON.parse(game.cityArt(id)),
    saved: (key) => JSON.parse(saves.get(key || (saves.get(classicKey+".slot")==="campaign" ? campaignKey : classicKey)) || "null"),
    detail: () => JSON.parse(game.details()),
    atlas: () => JSON.parse(game.atlas()),
    navigation: (includeFuelOptions=false) => JSON.parse(game.mapState(includeFuelOptions)),
    act: (name, value, extra) => game.action(name, value, extra),
    advance(seconds) {
      for (let i=0; i<Math.round(seconds*20); i++) game.step(0.05);
    },
    relaunch() {
      game.action("save");
      load();
    }
  };
}

function waitFor(game, ready, seconds = 22) {
  for (let i=0; i<=seconds*5; i++) {
    if (ready()) return;
    game.advance(0.2);
  }
  assert.fail(JSON.stringify(game.status()));
}

module.exports={launch,waitFor};
