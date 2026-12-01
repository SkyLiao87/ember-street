const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Script, createContext } = require("node:vm");

const scripts = ["mobile/Resources/engine-host.js", "city.js", "world.js", "households.js", "equipment.js", "game.js"]
  .map(file => new Script(readFileSync(join(__dirname, "..", file), "utf8"), { filename: file }));

function launch(seed, oldRun) {
  const saves = new Map();
  if (oldRun) saves.set("ember-street.single.v1",JSON.stringify(oldRun));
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
    for (const script of scripts) script.runInContext(context);
    game = context.emberGame;
  }
  load();
  return {
    status: () => JSON.parse(game.status()),
    map: () => JSON.parse(game.view()),
    art: id => JSON.parse(game.cityArt(id)),
    saved: () => JSON.parse(saves.get("ember-street.single.v1")),
    detail: () => JSON.parse(game.details()),
    atlas: () => JSON.parse(game.atlas()),
    navigation: () => JSON.parse(game.mapState()),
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

test("the mobile controls connect the full campaign and reopen its saved result", () => {
  const game = launch();
  const { act, status, map, detail } = game;
  const visit = id => {
    act("visit", id);
    waitFor(game, () => map().place === id);
  };
  const equip = (id, tier) => act("upgrade", id, tier);
  function searchRoom() {
    for (let i=0; i<3; i++) {
      const before = status().searched;
      act("object","loot:"+i);
      waitFor(game, () => status().searched > before);
    }
  }
  function guard() {
    act("night");
    assert.equal(status().night, true);
    act("hold", true);
    for (let i=0; i<67 && status().night && !status().ending; i++) {
      if (status().life < 60) {
        if (status().wraps[2]) act("wrap",3);
        else act("heal",true);
      }
      game.advance(1);
    }
    act("hold", false);
  }

  act("reset");
  act("resume");
  visit("home");
  searchRoom();
  visit("clinic");
  act("object","npc");
  waitFor(game, () => status().prompt === "recruit");
  act("join");
  assert.equal(status().recruited, true);
  searchRoom();
  visit("garage");
  act("object","bench");
  waitFor(game, () => status().prompt === "move");
  act("move");
  assert.equal(detail().base,"garage");
  searchRoom();
  equip("door",2);
  equip("lamp",1);
  equip("club",2);
  game.advance(10);
  equip("door",3);
  game.advance(10);
  act("collect");
  game.relaunch();
  assert.equal(status().searched,9);
  guard();
  assert.equal(status().survived,1);

  act("event","supply");
  waitFor(game, () => status().prompt === "supply");
  act("share",true);
  act("event","unload");
  waitFor(game, () => detail().cart != null);
  visit("garage");
  equip("door",4);
  equip("lamp",2);
  game.advance(14);
  guard();
  assert.equal(status().survived,2);

  act("event","keybox");
  waitFor(game, () => status().part === "检修钥匙");
  act("event","damper");
  waitFor(game, () => status().part === "液压缓冲器");
  equip("brace",1);
  game.advance(9);
  assert.equal(detail().brace,"armed");
  guard();
  assert.equal(status().ending,"won");
  assert.equal(status().watchLabel,"翻看五家三夜记录");
  assert.equal(detail().watch.length,3);
  assert.equal(detail().watch.every(night => night.rows.length === 5),true);
  game.relaunch();
  assert.equal(status().ending,"won");
});

test("a first-night defeat records one night and starts a clean run", () => {
  const game = launch();
  game.act("resume");
  game.act("night");
  waitFor(game, () => Boolean(game.status().ending), 43);
  assert.equal(game.status().day,1);
  assert.equal(game.status().survived,0);
  assert.equal(game.status().watchLabel,"翻看五家一夜记录");
  assert.deepEqual(game.detail().watch.map(w => w.day),[1]);
  game.act("reset");
  game.act("resume");
  assert.equal(game.status().ending,null);
  assert.equal(game.status().day,1);
  assert.equal(game.status().life,100);
  assert.equal(game.detail().watch.length,0);
});

test("walking, atlas travel and new buildings share one continuous surface and campaign", () => {
  const game = launch(0x391fa20);
  const {act, status, map, detail, navigation} = game;
  act("resume");
  const start = detail().city;
  const east = start.tiles.find(t => t.x === 7 && t.y === 6);
  const parcel = map().parcels.find(t=>t.id===east.id);
  act("ground",{ x:parcel.x+5.1,y:parcel.y+5.25 });
  let before=map().player;
  for(let i=0;i<230 && map().target;i++) {
    game.advance(0.05);
    const frame=map();
    assert.equal(frame.place,"street");
    assert.ok(Math.hypot(frame.player.x-before.x,frame.player.y-before.y)<=0.179,"walking speed changed at a boundary");
    before=frame.player;
  }
  assert.ok(!map().target);
  assert.equal(detail().city.tiles.find(t=>t.current).id,east.id);
  assert.ok(map().outdoor && map().parcels.length>12 && game.art(east.id).scenery.length>=3);
  assert.ok(map().marks.every(m=>m.type!=="passage"));
  assert.ok(detail().city.tiles.find(t => t.id === east.id).visited);

  const target = detail().city.tiles.find(t => t.hops === 3);
  act("district", target.id);
  waitFor(game, () => !map().target && detail().city.tiles.find(t=>t.current).id===target.id, 33);
  const door = map().marks.find(m => m.type === "door" && m.site.startsWith(target.id+"-"));
  act("object", door.id);
  waitFor(game, () => map().place === door.site);
  assert.ok(!map().outdoor && ["home","clinic","garage"].includes(map().template));
  act("object", "loot:0");
  waitFor(game, () => status().searched === 1);
  act("object", "bench");
  waitFor(game, () => status().prompt === "move");
  act("move");
  act("mapSelect","home");
  assert.deepEqual([navigation().selected.x,navigation().selected.y],[door.x,door.y]);
  assert.equal(navigation().selected.id,"home");
  act("upgrade", "door", 2);
  assert.equal(status().queued, 1);
  assert.equal(detail().base, door.site);

  act("night");
  assert.equal(status().night, true);
  act("hold", true);
  game.advance(11);
  assert.equal(status().level, 2);
  assert.ok(status().defeated > 0);
  assert.ok(!status().ending);
  game.advance(33);
  act("hold", false);
  assert.equal(status().survived, 1);
  assert.equal(detail().watch[0].rows[0].endTier, 2);
  game.relaunch();
  assert.equal(detail().current, door.site);
  assert.equal(navigation().home.id,"home");
  assert.deepEqual([navigation().home.x,navigation().home.y],[door.x,door.y]);
  assert.equal(map().marks.find(m => m.id === "loot:0").empty, true);
  assert.deepEqual(detail().city.tiles.map(t => t.id), start.tiles.map(t => t.id));
  assert.equal(detail().city.tiles.find(t => t.current).id, target.id);

  act("district", "street");
  waitFor(game, () => !map().target && detail().city.tiles.find(t=>t.current).id==="street", 39);
  act("visit", "garage");
  waitFor(game, () => map().place === "garage");
  for (let i=0; i<3; i++) {
    act("object", "loot:"+i);
    waitFor(game, () => status().searched === i+2);
  }
  act("home");
  waitFor(game, () => map().place === door.site, 32);
  act("upgrade", "door", 3);
  act("upgrade", "lamp", 1);
  act("upgrade", "club", 2);
  game.advance(12);

  function watchDay(day) {
    act("night");
    assert.equal(status().night, true);
    act("hold", true);
    for (let second=0; second<61 && status().night && !status().ending; second++) {
      if (status().life<62) act("heal", true);
      game.advance(1);
    }
    act("hold", false);
    assert.equal(status().survived, day);
  }
  watchDay(2);
  act("event", "keybox");
  waitFor(game, () => status().part === "检修钥匙", 35);
  act("event", "damper");
  waitFor(game, () => status().part === "液压缓冲器", 32);
  act("home");
  waitFor(game, () => map().place === door.site, 45);
  act("upgrade", "brace", 1);
  game.advance(9);
  assert.equal(detail().brace, "armed");
  watchDay(3);
  assert.equal(status().ending, "won");
  assert.ok(detail().journal.some(row => row.includes("击退重躯")));
  act("reset");
  assert.notEqual(detail().city.tiles[0].id, start.tiles[0].id);
  assert.equal(detail().base, "home");
  assert.equal(detail().city.tiles.filter(t => t.visited).length, 1);
});

test("legacy district saves restore the player's absolute position and local cargo", () => {
  const seed=0x391fa20, old=launch(seed);
  old.act("resume");
  const run=old.saved(), target=old.detail().city.tiles.find(t=>t.x===7&&t.y===6);
  const origin=old.map().parcels.find(t=>t.id===target.id);
  delete run.citySurface;
  run.place=target.id;
  run.p={x:4.32,y:5.25,hp:77};
  run.cityVisits[target.id]=true;
  run.block.cart={place:target.id,x:4.69,y:5.25,wood:1,pushing:false};
  run.enemies=[{...run.enemies[0],place:target.id,x:8.64,y:6.25}];
  run.field.drops=[{id:"bolt-test",place:target.id,x:5.9,y:5.21,count:1}];

  const game=launch(seed,run);
  const frame=game.map(), state=game.status();
  assert.equal(frame.place,"street");
  assert.ok(Math.abs(frame.player.x-(origin.x+4.32))<0.0001);
  assert.equal(state.life,77);
  assert.equal(state.place,target.name);
  assert.equal(frame.cart.x,origin.x+4.69);
  assert.equal(frame.foes[0].x,origin.x+8.64);
  assert.equal(frame.marks.find(m=>m.id==="bolt-test").x,origin.x+5.9);
  game.relaunch();
  assert.deepEqual(game.map().player,frame.player);
  assert.equal(game.saved().citySurface,2);

  const bank=old.detail().city.tiles.find(t=>t.x===10 && !t.roads.includes("w"));
  run.place=bank.id;
  run.p={x:-0.35,y:5.25,hp:43};
  const atBank=launch(seed,run);
  assert.equal(atBank.status().place,bank.name);
  assert.equal(atBank.status().life,43);
  atBank.relaunch();
  assert.equal(atBank.status().place,bank.name);
});

test("a saved pin returns the player to the same point after loading in a building", () => {
  const game=launch(0x391fa20);
  const {act,navigation,map,status}=game;
  act("resume");
  act("mapOpen");
  assert.equal(navigation().home.id,"home");
  act("mapPin","   河岸补给点  ");
  const pin=navigation().pins[0];
  assert.equal(pin.name,"河岸补给点");
  assert.equal(game.saved().pins[0].x,map().player.x);
  act("mapSelect","home");
  act("mapRemove");
  act("mapPin","重复收藏");
  assert.deepEqual(navigation().pins,[pin]);
  assert.equal(navigation().selected.id,"home");
  const scale=2;
  act("mapSelect",{x:pin.x,y:pin.y-4/scale},scale);
  assert.equal(navigation().selected.id,pin.id);
  act("mapSelect",{x:navigation().home.x,y:navigation().home.y-4/scale},scale);
  assert.equal(navigation().selected.id,"home");
  act("visit","garage");
  waitFor(game,()=>map().place==="garage");
  game.relaunch();
  assert.deepEqual(navigation().pins,[pin]);
  act("mapOpen");
  act("mapSelect",pin.id);
  assert.equal(navigation().indoors,true);
  assert.ok(navigation().seconds>1);
  act("mapGo");
  assert.equal(status().routeName,pin.name);
  assert.equal(game.saved().routeGoal.id,pin.id);
  game.relaunch();
  act("resume");
  assert.equal(status().routeName,pin.name);
  waitFor(game,()=>map().place==="street");
  assert.ok(map().route.length>1);
  act("mapStop");
  assert.equal(map().route.length,0);
  assert.equal(game.saved().routeGoal,undefined);
  game.relaunch();
  act("resume");
  assert.equal(status().routeName,"");
  act("mapSelect",pin.id);
  act("mapGo");
  waitFor(game,()=>!status().routeName);
  assert.ok(Math.hypot(map().player.x-pin.x,map().player.y-pin.y)<0.08);
  assert.match(status().text,/已到达.*河岸补给点/);
  assert.equal(game.saved().routeGoal,undefined);
  act("mapSelect",pin.id);
  act("mapPin","回程补给点");
  assert.equal(navigation().pins[0].name,"回程补给点");
  act("mapRemove");
  game.relaunch();
  assert.equal(navigation().pins.length,0);
});

test("building touches and ground holds open their location menu without moving the player", () => {
  const game=launch(0x391fa20);
  const {act,map,detail,navigation,status}=game;
  act("resume");
  const before=map().player;
  const roof=game.art("street").scenery.find(part=>part.site==="clinic").faces
    .find(face=>face.points.every(p=>p[2]>2));
  const projected=roof.points.reduce((p,[x,y,z])=>({x:p.x+x-38*43*z/1921,y:p.y+y-51*43*z/1921}),{x:0,y:0});
  act("sceneTap",{x:projected.x/roof.points.length,y:projected.y/roof.points.length});
  assert.equal(status().prompt,"location");
  assert.equal(detail().location.site,"clinic");
  assert.deepEqual(map().player,before);
  act("locationSave","诊所入口");
  assert.equal(status().prompt,"");
  assert.equal(navigation().pins[0].name,"诊所入口");

  const ground={x:5.25,y:6.7};
  act("sceneHold",ground);
  assert.equal(status().prompt,"location");
  assert.equal(detail().location.site,null);
  assert.deepEqual(map().player,before);
  act("locationSave","");
  assert.deepEqual([navigation().pins[1].x,navigation().pins[1].y],[ground.x,ground.y]);

  act("sceneTap",ground);
  assert.equal(status().prompt,"");
  waitFor(game,()=>!map().target);
  assert.ok(Math.hypot(map().player.x-ground.x,map().player.y-ground.y)<0.01);
  act("sceneMark","door:clinic");
  assert.equal(detail().location.saved,true);
  act("locationEnter");
  waitFor(game,()=>map().place==="clinic");
  assert.equal(status().prompt,"");
  game.relaunch();
  assert.equal(navigation().pins.length,2);
});

test("the top-down map selects building doors and guides a saved position over a bridge", () => {
  const seed=0x391fa20, setup=launch(seed);
  setup.act("resume");
  const atlas=setup.atlas(), river=atlas.river;
  assert.equal(atlas.plots.length,507);
  const west=setup.detail().city.tiles.find(t=>t.x===9 && t.y>=4 && t.y<=8 && !t.roads.includes("e"));
  const y=atlas.y+(west.y+0.48)*atlas.h/13;
  const data=setup.saved();
  delete data.pins;
  data.p={x:river.x-0.7,y,hp:100};
  data.elapsed=133;
  const game=launch(seed,data);
  const {act,navigation,map,status}=game;
  act("mapOpen");
  assert.equal(navigation().pins.length,0);
  act("mapSelect","home");
  assert.ok(navigation().preview.length>1);
  act("mapSelect",{x:river.x+river.w/2,y});
  assert.equal(navigation().selected.blocked,true);
  assert.equal(navigation().seconds,null);
  assert.deepEqual(navigation().preview,[]);
  assert.equal(navigation().bounds,null);
  assert.match(navigation().message,/请选道路/);
  act("mapPin","水里");
  act("mapGo");
  assert.equal(navigation().pins.length,0);
  assert.equal(status().routeName,"");
  const plot=atlas.plots.find(p=>p.x>river.x+river.w && p.y>y-9 && p.y<y);
  act("mapSelect",{x:plot.x+plot.w/2,y:plot.y+plot.h/2});
  assert.match(navigation().selected.name,/门口$/);
  act("mapPin","东岸入口");
  const goal=navigation().selected;
  const preview=navigation().preview;
  const bounds=navigation().bounds;
  assert.ok(preview.length>2);
  assert.ok(preview.some(p=>Math.abs(p.y-y)>3));
  assert.equal(bounds.x,Math.min(...preview.map(p=>p.x)));
  assert.equal(bounds.y,Math.min(...preview.map(p=>p.y)));
  assert.ok(preview.every(p=>p.x<=bounds.x+bounds.w+1e-8 && p.y<=bounds.y+bounds.h+1e-8));
  act("mapGo");
  act("mapSelect",{x:river.x+river.w/2,y});
  act("mapGo");
  assert.equal(status().routeName,"东岸入口");
  let crossY;
  const middle=river.x+river.w/2;
  for(let i=0;i<1700 && status().routeName;i++) {
    const before=map().player;
    game.advance(0.05);
    const after=map().player;
    if (before.x<middle && after.x>=middle) crossY=after.y;
    if(i===12) {
      game.relaunch();
      act("resume");
      assert.equal(status().routeName,"东岸入口");
    }
  }
  assert.ok(Number.isFinite(crossY));
  assert.equal(status().night,true);
  assert.ok(atlas.roads.some(r=>middle>=r.x && middle<=r.x+r.w && crossY>=r.y && crossY<=r.y+r.h));
  assert.ok(Math.hypot(map().player.x-goal.x,map().player.y-goal.y)<0.08);
});

test("a loaded cart returns to base through dusk and resumes with its cargo after loading", () => {
  const seed=0x391fa20, start=launch(seed);
  start.act("resume");
  const run=start.saved(), atlas=start.atlas();
  run.day=3;
  run.elapsed=111;
  run.p={x:atlas.x+atlas.w/13*10+9.67,y:atlas.y+atlas.h/13*7+5.46,hp:100};
  run.block.cart={place:"street",x:run.p.x,y:run.p.y,wood:3,pushing:true};
  run.part="cart";
  const base=run.sites.home;
  base.levels.door=4;
  base.hp=base.max=190;

  const game=launch(seed,run);
  const {act,map,navigation,saved,status}=game;
  act("mapOpen");
  act("mapSelect","home");
  const preview=navigation();
  assert.ok(preview.seconds>35);
  assert.equal(preview.pushing,true);
  assert.match(preview.duskMessage,/24 秒，途中会天黑/);
  assert.equal(preview.homeAction,"回家卸车");
  act("home");
  assert.match(status().routeText,/回家.*旧公寓/);
  assert.equal(saved().routeGoal.enter,true);
  waitFor(game,()=>status().night,25);
  assert.ok(map().route.length>1);
  game.relaunch();
  act("resume");
  assert.equal(saved().routeGoal.enter,true);
  waitFor(game,()=>status().routeText==="正在门前卸车",30);
  assert.equal(saved().block.cart.wood,3);
  waitFor(game,()=>map().place==="home",5);
  assert.equal(saved().block.delivered,run.block.delivered+3);
  assert.equal(saved().block.cart.wood,0);
  assert.equal(saved().part,"carried");
  assert.equal(saved().routeGoal,undefined);
});

test("the base door can be a waypoint and unloading keeps its progress across dusk", () => {
  const seed=0x391fa20, start=launch(seed);
  start.act("resume");
  const run=start.saved(), home=start.navigation().home;
  run.p={x:home.x,y:home.y+1.1,hp:100};
  run.elapsed=133.5;
  run.block.cart={place:"street",x:run.p.x,y:run.p.y,wood:2,pushing:true};

  const game=launch(seed,run);
  const {act,map,navigation,saved,status}=game;
  act("mapOpen");
  act("mapSelect","home");
  assert.match(navigation().duskMessage,/卸车时会天黑/);
  act("mapGo");
  waitFor(game,()=>!status().routeName,2);
  assert.equal(map().place,"street");
  assert.equal(saved().block.cart.wood,2);
  act("home");
  assert.equal(status().routeText,"正在门前卸车");
  waitFor(game,()=>status().night,3);
  const remaining=saved().routeGoal.unloadLeft;
  assert.ok(remaining>0 && remaining<3);
  game.relaunch();
  act("resume");
  assert.ok(saved().routeGoal.unloadLeft<=remaining);
  waitFor(game,()=>map().place==="home",remaining+0.25);
  assert.equal(saved().block.delivered,run.block.delivered+2);
  assert.equal(saved().routeGoal,undefined);
});

test("the pickup can be repaired, burns fuel by distance, and can be recovered after running dry", () => {
  const seed=0x391fa20;
  const original=launch(seed);
  original.act("resume");
  const oldSave=original.saved();
  delete oldSave.transport;
  const game=launch(seed,oldSave);
  const {act,detail,map,navigation,saved,status}=game;
  act("resume");
  assert.equal(navigation().stations.length,9);
  assert.equal(detail().vehicle.oil,"0.0");

  act("visit","garage");
  waitFor(game,()=>map().place==="garage",15);
  act("object","vehicle-spares");
  waitFor(game,()=>detail().vehicle.battery===1,9);
  assert.equal(detail().vehicle.kits,1);
  assert.ok(!map().marks.some(m=>m.id==="vehicle-spares"));
  act("object","exit");
  waitFor(game,()=>map().place==="street");
  act("object","fuel:6:6:shop");
  waitFor(game,()=>detail().vehicle.fuel==="2.0");
  assert.equal(saved().transport.fuelTaken["fuel:6:6:shop"],2);
  const openPickup=()=>{
    act("vehicle","open");
    waitFor(game,()=>status().prompt==="vehicle",22);
  };
  openPickup();
  assert.equal(detail().vehicle.actions.find(a=>a.id==="board").blocked,"先安装备用电瓶");
  act("vehicle","battery");
  waitFor(game,()=>detail().vehicle.ready,4);
  openPickup();
  act("vehicle","refuel");
  waitFor(game,()=>detail().vehicle.oil==="2.0",4);
  openPickup();
  act("vehicle","repair");
  waitFor(game,()=>detail().vehicle.condition===99,5);
  openPickup();
  act("vehicle","board");
  assert.equal(status().driving,true);
  assert.equal(detail().vehicle.kits,0);
  assert.equal(detail().vehicle.battery,0);
  const start=map().player;
  const station=navigation().stations.find(o=>o.id==="fuel:2:6:station");
  act("mapSelect",station.id);
  assert.equal(navigation().driveShort,true);
  assert.match(navigation().fuelMessage,/预计耗油 2.0 L/);
  act("mapGo");
  game.advance(1);
  assert.ok(Math.hypot(map().player.x-start.x,map().player.y-start.y)>7);
  act("save");
  const underway=saved().transport.pickup;
  assert.ok(underway.fuel>1.5 && underway.fuel<1.65);
  game.relaunch();
  act("resume");
  assert.equal(status().driving,true);
  assert.ok(map().route.length>1);
  waitFor(game,()=>!status().driving,9);
  assert.equal(saved().transport.pickup.fuel,0);
  const parked=saved().transport.pickup;
  waitFor(game,()=>!status().routeName,25);
  assert.ok(Math.hypot(parked.x-map().player.x,parked.y-map().player.y)>15);
  act("object",station.id);
  waitFor(game,()=>Number(detail().vehicle.fuel)>=5);
  assert.equal(navigation().stations.find(o=>o.id===station.id).available,false);
  act("mapSelect","pickup");
  act("mapGo");
  waitFor(game,()=>!status().routeName,25);
  openPickup();
  act("vehicle","refuel");
  waitFor(game,()=>Number(detail().vehicle.oil)>=5,4);
  assert.equal(saved().transport.pickup.x,parked.x);
  assert.equal(saved().transport.pickup.y,parked.y);
  assert.equal(saved().transport.pickup.driving,false);
});

test("a crafted toolkit stays at the workbench until the player collects it", () => {
  const seed=0x391fa20, original=launch(seed);
  original.act("resume");
  const run=original.saved();
  run.bag.metal=2;
  run.bag.parts=1;
  const game=launch(seed,run);
  game.act("visit","home");
  waitFor(game,()=>game.map().place==="home");
  game.act("craft","toolkit");
  assert.equal(game.detail().jobs[0].name,"便携维修箱");
  game.act("object","exit");
  waitFor(game,()=>game.map().place==="street");
  waitFor(game,()=>game.saved().sites.home.toolkits===1,7);
  assert.equal(game.detail().vehicle.kits,0);
  game.act("home");
  waitFor(game,()=>game.map().place==="home");
  assert.equal(game.detail().vehicle.kits,1);
  assert.equal(game.saved().sites.home.toolkits,0);
});

test("a muffler uses base materials and is saved on the car after installation at a repair shop", () => {
  const seed=249741, fresh=launch(seed);
  fresh.act("resume");
  const opening=fresh.saved();
  opening.sites.home.materials={metal:2,parts:1};
  opening.transport.truck.fuel=10;
  delete opening.transport.mufflers;
  for (const id of ["truck","sedan","pickup"]) delete opening.transport[id].muffler;
  const game=launch(seed,opening), {act,status,saved,map,detail}=game;
  const point=()=>detail().vehicle;
  const install=()=>point().actions.find(a=>a.id==="muffler");
  const findTruck=()=>{
    act("findVehicle","truck");
    waitFor(game,()=>status().prompt==="vehicle");
    assert.equal(point().muffler,saved().transport.truck.muffler);
  };
  act("resume");
  act("visit","home");
  waitFor(game,()=>map().place==="home");
  act("craft","muffler");
  assert.equal(detail().jobs[0].duration,8);
  assert.deepEqual(saved().sites.home.materials,{metal:0,parts:0});
  assert.deepEqual(saved().bag,opening.bag);
  act("object","exit");
  waitFor(game,()=>map().place==="street");
  waitFor(game,()=>saved().sites.home.mufflers===1,9);
  assert.equal(point().mufflers,0);
  act("home");
  waitFor(game,()=>map().place==="home");
  assert.equal(point().mufflers,1);

  findTruck();
  assert.equal(point().noise,5);
  assert.match(install().blocked,/修车铺/);
  act("vehicle","muffler");
  assert.equal(point().mufflers,1);
  act("vehicle","board");
  act("visit","garage");
  waitFor(game,()=>map().place==="garage");
  act("object","exit");
  waitFor(game,()=>map().place==="street");
  findTruck();
  assert.equal(install().blocked,"");
  const parked=saved().transport.truck;
  act("vehicle","muffler");
  game.advance(2);
  game.relaunch();
  act("resume");
  findTruck();
  assert.equal(point().mufflers,1);
  assert.equal(point().muffler,false);
  act("vehicle","muffler");
  waitFor(game,()=>saved().transport.truck.muffler,5);
  game.relaunch();
  act("resume");
  findTruck();
  assert.equal(install(),undefined);
  assert.equal(point().mufflers,0);
  assert.equal(point().noise,2.5);
  for (const key of ["fuel","condition","wood"]) assert.equal(saved().transport.truck[key],parked[key]);
  assert.ok(["pickup","sedan"].every(id=>!saved().transport[id].muffler));
  act("vehicle","board");
  assert.match(status().drivingMode,/常速.*2\.5 格/);
  act("vehicle","quiet");
  assert.match(status().drivingMode,/低噪慢行.*1 格/);
});

test("three vehicles take the same route using their own tank and cargo limits", () => {
  const seed=0x3b4c60d1, fresh=launch(seed);
  fresh.act("resume");
  const opening=fresh.saved(), distances=[];
  const trials=[["sedan",4,3,0.03,2.5],["pickup",6,6,0.05,3.5],["truck",10,10,0.09,5]];
  for (const [id,tank] of trials) {
    Object.assign(opening.transport[id],{ready:true,fuel:tank,condition:100});
  }
  for (const [id,tank,capacity,rate,noise] of trials) {
    const game=launch(seed,opening), {act,status,saved,map,navigation}=game;
    const car=()=>saved().transport[id];
    const board=()=>{
      act("findVehicle",id);
      waitFor(game,()=>status().prompt==="vehicle");
      assert.equal(game.detail().vehicle.id,id);
      act("vehicle","board");
      assert.equal(status().driving,true);
    };
    board();
    const spec=navigation().vehicles.find(v=>v.id===id);
    assert.deepEqual([spec.tank,spec.capacity,spec.rate,spec.noise],[tank,capacity,(rate*10).toFixed(1),noise]);
    act("mapSelect","home");
    act("mapGo");
    waitFor(game,()=>!status().routeName);
    assert.deepEqual([car().x,car().y],[2.53,3.6]);
    const departure=car().fuel;
    act("block","pile-east");
    waitFor(game,()=>car().wood===capacity);
    assert.equal(saved().block.piles.east,17-capacity);
    assert.equal(saved().sites.home.stock,opening.sites.home.stock);
    game.relaunch();
    act("resume");
    assert.equal(car().wood,capacity);
    board();
    act("home");
    waitFor(game,()=>map().place==="home");
    const finish=saved();
    assert.equal(finish.sites.home.stock-opening.sites.home.stock,capacity);
    assert.equal(finish.block.freight.motor,capacity);
    assert.equal(car().wood,0);
    assert.equal(car().driving,false);
    distances.push((departure-car().fuel)/rate);
    for (const [other] of trials) {
      if (other!==id) assert.deepEqual(finish.transport[other],opening.transport[other]);
    }
  }
  assert.ok(distances[0]>18 && distances.every(distance=>Math.abs(distance-distances[0])<0.001));
});

test("quieter driving trades travel time for safer loading at the same warehouse", () => {
  const seed=249741, fresh=launch(seed);
  fresh.act("resume");
  const opening=fresh.saved(), truck=opening.transport.truck;
  Object.assign(truck,{fuel:10,x:8.57,y:8.59});
  Object.assign(opening.p,{x:truck.x,y:truck.y});
  delete truck.quiet; // Saves created before the driving modes start at normal speed.

  const run=quiet=>{
    const game=launch(seed,opening), {act,status,saved,map,navigation,detail}=game;
    act("resume");
    act("findVehicle","truck");
    act("vehicle","board");
    assert.match(status().drivingMode,/^常速/);
    game.advance(0.4);
    assert.equal(map().foes[0].sleep,true);
    if (quiet) {
      act("vehicle","quiet");
      game.relaunch();
      act("resume");
      assert.match(status().drivingMode,/^低噪慢行/);
    }
    act("ground",{x:8.87,y:8.71});
    game.advance(0.15);
    assert.equal(!!map().foes[0].engineTrace,!quiet);

    const depot=navigation().depots.find(o=>o.name==="铁轨 10-6货仓备料");
    act("mapSelect",depot.id);
    const seconds=navigation().seconds;
    act("mapGo");
    waitFor(game,()=>!status().routeName);
    const arrived=status().life;
    act("object",depot.id);
    assert.equal(!!detail().materials.danger,!quiet);
    act("fillMaterials");
    act("pack");
    waitFor(game,()=>saved().transport.depotTaken[depot.id],14);
    return {seconds,fuel:saved().transport.truck.fuel,hits:arrived-status().life,
      cargo:saved().transport.truck.materials};
  };
  const normal=run(false), quiet=run(true);
  assert.ok(quiet.seconds>normal.seconds);
  assert.ok(Math.abs(quiet.fuel-normal.fuel)<0.001);
  assert.ok(normal.hits>0);
  assert.equal(quiet.hits,0);
  assert.deepEqual(normal.cargo,quiet.cargo);
  assert.equal(Object.values(quiet.cargo).reduce((sum,n)=>sum+n,0),10);
});

test("an out-of-fuel sedan retains a damper until the player retrieves it", () => {
  const seed=0x3b4c60d1, fresh=launch(seed);
  fresh.act("resume");
  const opening=fresh.saved(), sedan=opening.transport.sedan;
  Object.assign(opening.p,{x:sedan.x,y:sedan.y});
  sedan.fuel=0.04;
  opening.part="carried";
  const game=launch(seed,opening), {act,status,saved,navigation}=game;
  const open=()=>{
    act("findVehicle","sedan");
    waitFor(game,()=>status().prompt==="vehicle");
  };
  open();
  act("vehicle","load");
  waitFor(game,()=>saved().part==="vehicle",5);
  assert.equal(navigation().vehicles.find(v=>v.id==="sedan").count,2);
  open();
  act("vehicle","board");
  act("mapSelect","home");
  act("mapGo");
  waitFor(game,()=>!status().driving,8);
  assert.equal(saved().transport.sedan.fuel,0);
  waitFor(game,()=>!status().routeName);
  game.relaunch();
  act("resume");
  assert.equal(saved().transport.sedan.damper,true);
  open();
  act("vehicle","take");
  waitFor(game,()=>saved().part==="carried",4);
  assert.equal(saved().transport.sedan.damper,false);
  assert.equal(navigation().vehicles.find(v=>v.id==="sedan").count,0);
});

test("warehouse materials use the truck's free slots and pay for a door from the base box", () => {
  const seed=249741, fresh=launch(seed);
  fresh.act("resume");
  const opening=fresh.saved();
  Object.assign(opening.transport.truck,{fuel:10,wood:2});
  const game=launch(seed,opening), {act,status,saved,map,navigation}=game;
  const depot=navigation().depots.find(o=>o.name==="铁轨 10-6货仓备料");
  const count=goods=>Object.values(goods).reduce((total,n)=>total+n,0);
  const board=()=>{
    act("findVehicle","truck");
    waitFor(game,()=>status().prompt==="vehicle");
    act("vehicle","board");
    assert.equal(status().driving,true);
  };
  board();
  act("mapSelect",depot.id);
  assert.match(navigation().depotMessage,/本车可装 8 件.*经货仓回家约 8.8 L/);
  act("mapGo");
  waitFor(game,()=>!status().routeName);
  act("object",depot.id);
  assert.equal(game.detail().materials.capacity,8);
  assert.equal(game.detail().materials.confirm,"装入货舱");
  assert.equal(status().driving,false);
  act("fillMaterials");
  act("pack");
  waitFor(game,()=>count(saved().transport.truck.materials)===8,12);
  const loaded=saved().transport.truck.materials;
  assert.deepEqual(saved().transport.depotTaken[depot.id],loaded);
  assert.deepEqual(saved().sites.home.materials,{});
  assert.equal(navigation().depots.find(o=>o.id===depot.id).count,2);
  game.relaunch();
  act("resume");
  assert.deepEqual(saved().transport.truck.materials,loaded);
  board();
  act("home");
  waitFor(game,()=>map().place==="home");
  const arrived=saved();
  assert.deepEqual(arrived.transport.truck.materials,{});
  assert.deepEqual(arrived.sites.home.materials,loaded);
  assert.equal(arrived.sites.home.stock,opening.sites.home.stock+2);
  assert.ok(arrived.block.events.some(e=>e.kind==="materialDeposit" && count(e.goods)===8));
  act("upgrade","door",2);
  waitFor(game,()=>saved().sites.home.levels.door===2);
  assert.equal(saved().sites.home.materials.wood,loaded.wood-2);
  assert.equal(saved().sites.home.materials.metal,loaded.metal-1);
  assert.deepEqual(saved().bag,arrived.bag);
});

test("warehouse stock persists when the player carries a two-item bag on foot", () => {
  const seed=249741, fresh=launch(seed);
  fresh.act("resume");
  const opening=fresh.saved(), depot=fresh.navigation().depots.find(o=>o.name==="铁轨 10-6货仓备料");
  Object.assign(opening.p,{x:depot.x,y:depot.y});
  const game=launch(seed,opening), {act,status,saved,map,navigation}=game;
  act("object",depot.id);
  assert.equal(game.detail().materials.capacity,2);
  assert.equal(game.detail().materials.confirm,"装入料袋");
  act("fillMaterials");
  act("pack");
  waitFor(game,()=>!!saved().transport.depotTaken[depot.id],6);
  assert.deepEqual(saved().block.materialBag,{parts:1,metal:1});
  game.relaunch();
  act("resume");
  assert.equal(navigation().depots.find(o=>o.id===depot.id).count,depot.count-2);
  act("object",depot.id);
  assert.equal(status().prompt,"");
  act("home");
  waitFor(game,()=>map().place==="home");
  assert.deepEqual(saved().sites.home.materials,{parts:1,metal:1});
  assert.deepEqual(saved().block.materialBag,{});
});
