const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = ["city.js","world.js"].map(file=>readFileSync(join(__dirname,"..",file),"utf8")).join("\n");
const world = vm.runInNewContext(source + "\nStreet");
const city = vm.runInNewContext(source + "\nCity");
const { launch } = require("./game-run.cjs");

test("the outdoor surface exceeds a hundred West Banks and connects all 507 buildings across roads and bridges", () => {
  const roadSignatures = new Set();
  for (const seed of [0, 1, 42, 100, 0x391fa20, 0xffffffff]) {
    world.setCity(seed);
    const map=city.make(seed);
    assert.equal(map.tiles.length,169);
    assert.equal(map.rooms.size + world.buildings.length,507);
    const localTypes = new Set(Array.from(map.rooms.values(),b=>b.name));
    assert.equal(localTypes.size,12);
    const graph=city.survey(seed,"street",{},"street");
    assert.ok(graph.tiles.every(t=>Number.isInteger(t.hops)));
    roadSignatures.add(graph.tiles.map(t=>t.roads.join("")).join(","));

    // This dry strip is over 100x the original street's bounding rectangle when summed across the city.
    const width=16.23-0.30, depth=9.62-3.49;
    for (const tile of map.tiles.filter(t=>!t.hub)) {
      for (const x of [0.30,16.23]) for (const y of [3.49,9.62]) {
        const p=city.point(tile,{x,y});
        assert.ok(city.walkable(seed,p.x,p.y),tile.name);
      }
      const anchor=city.point(tile,city.junction);
      for (const building of tile.buildings) {
        const mark=world.gate(building.id);
        const route=world.path("street",anchor,mark);
        assert.ok(route.length, tile.name);
        assert.ok(world.dist(route.at(-1),mark)<0.01, tile.name);
      }
      for (const neighbor of Object.values(tile.links)) {
        const across=city.crossing(tile,map.places.get(neighbor));
        assert.equal(city.tileAt(seed,across.x,across.y).id,neighbor);
        assert.ok(world.path("street",anchor,across).length);
      }
    }
    assert.ok((map.tiles.length-1)*width*depth/(17.05*4.02) > 100);
    const canal=map.tiles.filter(t=>t.x===9);
    assert.equal(canal.filter(t=>t.links.e).length,3);
    for(const tile of canal) {
      const other=map.tiles[tile.y*city.size+10];
      const bridge=city.crossing(tile,other);
      assert.equal(city.walkable(seed,bridge.x,bridge.y),!!tile.links.e);
    }
  }
  assert.equal(roadSignatures.size,6);
});

test("every scheduled arrival has a walkable route to each shelter", () => {
  for (const [night, times] of world.spawnTimes.entries()) {
    for (const [index, time] of times.entries()) {
      assert.ok(time > (times[index - 1] ?? 0) && time < world.nights[night]);
      for (const site of world.buildings) {
        const heavy = night === 2 && index === 6;
        const start = world.nightSpawn(index, heavy ? site : null);
        assert.ok(world.walkable("street", start.x, start.y));
        const target = world.slamPoint(site.id, "street", "street");
        const route = world.path("street", start, target);
        assert.ok(route.length && world.dist(route.at(-1), target) < 0.01, site.name);
        if (heavy) assert.ok(world.dist(start, target) < 9, site.name);
      }
    }
  }
});

test("loading halfway through a windup preserves its warning, single impact and recovery", () => {
  let enemy = {}; // Earlier saves have no attack timers.
  assert.equal(world.advanceSlam(enemy, 0.05, false), "");
  assert.equal(world.advanceSlam(enemy, 0.05, true), "windup");
  world.advanceSlam(enemy, 0.7, true);
  enemy = JSON.parse(JSON.stringify(enemy));
  assert.ok(enemy.windup > 1);
  let hits = 0;
  while (enemy.windup > 0) if (world.advanceSlam(enemy, 0.05, true) === "impact") hits++;
  assert.equal(hits, 1);
  assert.equal(enemy.recovery, world.heavyAttack.recovery);
  while (enemy.recovery > 0) assert.equal(world.advanceSlam(enemy, 0.05, true), "");
  assert.equal(world.advanceSlam(enemy, 0.05, true), "windup");
});

test("rebuild alarms grow in three spaced bursts, keep the opening nights and cap endless pressure", () => {
  for (const [day,total] of [[1,6],[2,11],[3,16],[4,19],[7,22],[8,24],[11,27],[12,29],[15,32],[21,38],[23,40],[70,40]]) {
    const s={day,phase:"day",campaign:{mode:day>15 ? "endless" : "story",completedDay:15,finalArmed:day===15}};
    const times=world.waveTimes(s);
    assert.equal(times.length,total);
    assert.deepEqual(times,world.waveTimes({...s,phase:"night",watchPattern:2}));
    if (day<=3) assert.deepEqual(times,world.spawnTimes[day-1]);
    else {
      assert.equal(times[0],6);
      assert.ok(times.at(-1)<world.nightLength(s)-8);
      const gaps=Array.from(times).slice(1).map((time,i)=>time-times[i]);
      assert.ok(gaps.every(n=>n>0));
      assert.equal(gaps.filter(n=>n>=16).length,2);
    }
    const kinds=Array.from(times,(_,i)=>world.waveKind(s,i));
    assert.equal(kinds.filter(kind=>kind==="heavy").length,Number(world.bossNight(s)));
  }
  const campaign={finalArmed:true};
  assert.deepEqual([3,7,11,15,20,70].map(day=>world.bruteHealth({day,campaign})),[28,32,36,40,44,44]);
  const oldNight={day:15,campaign,phase:"night"};
  assert.equal(world.waveTimes(oldNight).length,27);
  assert.equal(world.bruteHealth(oldNight),28);
  assert.equal(Array.from(world.waveTimes(oldNight),(_,i)=>world.waveKind(oldNight,i)).filter(kind=>kind==="fast").length,9);
});

test("extra sleepers stay on the verges, away from arrivals, and do not duplicate on reload", () => {
  const seed=192;
  const start=launch(seed);
  start.act("newCampaign");
  const initial=start.saved(), map=city.make(initial.citySeed);
  function visit(day,tile,spawn) {
    const run=JSON.parse(JSON.stringify(initial));
    run.day=day;
    run.enemies=[];
    run.p={...run.p,...city.point(tile,spawn)};
    const g=launch(seed,run);
    g.act("resume");
    const move=dx=>{g.act("sceneTap",{x:run.p.x+dx,y:run.p.y});g.advance(.45);g.act("save");};
    move(.5);
    const foes=g.saved().enemies;
    assert.equal(g.saved().cityHazards[tile.id],day);
    for (const foe of foes.slice(1)) {
      assert.ok(foe.sleep && foe.day);
      assert.ok(foe.y-tile.origin.y>=8);
      assert.ok(Math.hypot(foe.x-run.p.x,foe.y-run.p.y)>3.7);
    }
    g.relaunch();g.act("resume");move(-.5);
    assert.deepEqual(g.saved().enemies.map(e=>e.id),foes.map(e=>e.id));
    return foes.length;
  }
  const industrial=map.tiles.find(t=>!t.hub && t.variant===0 && t.zone===3);
  const quiet=map.tiles.find(t=>!t.hub && t.variant===3);
  const avenue={x:8.35,y:5.25};
  assert.equal(visit(1,industrial,avenue),1);
  assert.equal(visit(4,industrial,avenue),2);
  assert.equal(visit(12,industrial,avenue),3);
  assert.equal(visit(15,quiet,avenue),1);
  assert.equal(visit(15,industrial,{x:13.8,y:8.7}),2);
});

test("the watch forecast counts the actual powered street diversions across a midwatch reload", () => {
  const seed=192, start=launch(seed);
  start.act("newCampaign");
  const run=start.saved();
  run.day=15;run.place=run.base;
  Object.assign(run.p,{x:2.24,y:4.7});
  run.campaign.finalArmed=true;
  run.campaign.projects.power=true;
  run.campaign.power="street";
  run.sites[run.base].hp=run.sites[run.base].max=500;
  run.field.clubLevel=4;
  const game=launch(seed,run);
  game.act("resume");
  const forecast=game.detail().watchForecast;
  assert.equal(forecast.reduce((sum,g)=>sum+g.count,0),32);
  assert.equal(forecast.find(g=>g.id==="heavy").count,1);
  game.act("night");game.act("hold",true);game.advance(20);
  game.relaunch();game.act("resume");game.act("hold",true);game.advance(161);
  game.act("save");
  const night=game.saved();
  assert.equal(night.ending,"won");
  assert.equal(night.waveIndex,32);
  assert.equal(night.campaign.diverted-(run.campaign.diverted||0),forecast.find(g=>g.id==="diverted").count);
});
