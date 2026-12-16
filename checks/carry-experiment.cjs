// Optional isolated balance experiment. Never edits the working tree or a save.
// Optimistic ceiling: allow loaded timber to move at full walking speed all
// the way home, without changing normal walking, clock, loading or damage.
const assert=require("node:assert/strict");
const fs=require("node:fs"), os=require("node:os"), path=require("node:path");
const standard=require("./game-run.cjs");
const root=fs.mkdtempSync(path.join(os.tmpdir(),"ember-carry-"));
try {
  for (const file of ["mobile/Resources/engine-host.js","city.js","world.js","households.js",
                      "equipment.js","survival.js","campaign.js","game.js","localization.js","checks/game-run.cjs"]) {
    const copy=path.join(root,file);
    fs.mkdirSync(path.dirname(copy),{recursive:true});
    let body=fs.readFileSync(path.resolve(__dirname,"..",file),"utf8");
    if (file==="game.js") {
      const token="    return s.block.haul>0 || s.part===";
      assert.equal(body.split(token).length,2);
      body=body.replace(token,"    if (s.block.haul>0) return 3.55;\n"+token);
    }
    fs.writeFileSync(copy,body);
  }
  const fast=require(path.join(root,"checks","game-run.cjs"));
  const runs=[];
  for(const seed of [777,68610430,371178793]){
    for(const route of ["shortcut","outer"]){
      for(const engine of [standard,fast]){
        const game=engine.launch(seed);
        const {act,status,saved,map}=game;
        act("resume");
        if(route==="shortcut")act("object","pile-west");
        else act("outerWalk");
        engine.waitFor(game,()=>status().timber===2);
        act("save");
        const load=saved();
        act("home");
        engine.waitFor(game,()=>map().place==="home");
        act("save");
        const home=saved();
        assert.equal(home.sites.home.stock,5);
        assert.equal(home.block.delivered,2);
        runs.push({seed:home.citySeed, route, fast:engine===fast, pick:+load.elapsed.toFixed(2),
          hpOut:load.p.hp, home:+home.elapsed.toFixed(2), hpIn:home.p.hp});
      }
    }
  }
  console.table(runs);
} finally {
  fs.rmSync(root,{recursive:true,force:true});
}
