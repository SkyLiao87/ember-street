const { test } = require("node:test");
const assert = require("node:assert/strict");
const {launch,waitFor}=require("./game-run.cjs");

function approachMark(game,id,[x,y]) {
  const visible=()=>game.map().marks.some(mark=>mark.id===id);
  if (!visible()) {
    game.act("sceneTap",{x,y});
    waitFor(game,visible);
  }
}
const roomLoot={
  home:[[1.1,1.35],[5.55,1.15],[6.98,3.68]],
  clinic:[[1.3,1.2],[6.65,1.25],[7.3,4.1]],
  garage:[[1.45,1.28],[6.05,1.2],[7.18,3.72]],
};

test("repeated taps keep cabinet progress while choosing another cabinet changes targets", () => {
  const game=launch();
  game.act("edition","daylight");
  game.act("resume");
  game.act("visit","home");
  waitFor(game,()=>game.map().place==="home");
  game.act("sceneMark","loot:0");
  waitFor(game,()=>game.map().search>0);
  game.advance(0.35);
  const progress=game.map().search;
  game.act("object","loot:0");
  assert.equal(game.map().search,progress);
  game.act("sceneMark","loot:1");
  assert.equal(game.map().search,null);
  waitFor(game,()=>game.status().searched===1);
  assert.deepEqual(game.saved().sites.home.looted,[false,true,false]);
});

for (const [site,corner,wall,door,inside] of [
  ["home",[5.32,2.55],[5.38,2.25],[6.05,2.76],[6.04,1.76]],
  ["clinic",[7.05,2.84],[6.95,2.46],[6.08,2.84],[6.29,1.78]],
  ["garage",[5.54,2.62],[5.66,2.28],[6.54,2.53],[6.38,1.76]],
]) test(site+" hides cupboard art and actions behind a wall and keeps the search across editions", () => {
  const g=launch(413,undefined,"en");
  g.act("resume"); g.act("visit",site);
  waitFor(g,()=>g.map().place===site);
  const targets=()=>g.map().marks.filter(m=>m.type==="loot").map(m=>m.id);
  const walk=(x,y)=>{
    g.act("sceneTap",{x,y});
    waitFor(g,()=>Math.hypot(g.map().player.x-x,g.map().player.y-y)<.02);
  };
  assert.deepEqual(targets(),[]);
  assert.ok(g.map().hallPools.some(pool=>pool.color===(site==="clinic" ? "cold":"bulb")));
  g.act("sceneMark","loot:1"); g.advance(.3);
  assert.equal(g.map().target,undefined);
  walk(...corner);
  const position=g.map().player;
  g.act("sceneTap",{x:wall[0],y:wall[1]});
  assert.deepEqual([g.map().player.x,g.map().player.y],[position.x,position.y]);
  assert.ok(!targets().includes("loot:1"));
  g.act("sceneMark","loot:1"); assert.equal(g.map().search,null);
  walk(...door); walk(...inside);
  assert.deepEqual(targets(),["loot:1"]);
  assert.equal(g.map().marks.find(m=>m.id==="loot:1").cupboard,site==="home" ? "wrap" : "plain");
  g.act("sceneMark","loot:1");g.advance(.4);
  const searching=g.map(), day=g.status().day;
  assert.ok(searching.search>0);
  g.act("edition","daylight");
  assert.equal(g.map().hallPools,null);assert.equal(targets().length,3);
  assert.deepEqual(g.map().player,searching.player);assert.equal(g.map().search,searching.search);
  g.act("edition","evernight");
  waitFor(g,()=>g.status().searched===1);
  assert.deepEqual(g.saved().sites[site].looted,[false,true,false]);
  const bag=g.status().bag;
  g.act("edition","daylight");g.relaunch();
  assert.ok(g.map().daylight);assert.deepEqual(g.status().bag,bag);
  assert.equal(g.status().day,day);assert.deepEqual(g.map().player,searching.player);
  assert.equal(g.map().marks.find(m=>m.id==="loot:1").cupboard,"empty");
  assert.equal(g.map().marks.find(m=>m.id==="loot:0").cupboard,site==="clinic" ? "medical" : "plain");
});

test("a lured infected and its overhead cue appear together at the street corner, with the same run in daylight", () => {
  const fresh=launch(413);fresh.act("resume");const run=fresh.saved();
  const foe=run.enemies[0], location={x:4.53,y:2.38};
  Object.assign(run.p,{x:3.2,y:3.55});Object.assign(foe,location,{sleep:false});
  run.field.lure={place:"street",...location,until:run.elapsed+12,targets:[foe.id]};
  const g=launch(413,run);g.act("resume");
  const aim=()=>{const p=g.map().player;g.act("sceneAim",{x:location.x-p.x,y:location.y-p.y});};
  aim();const behind=g.map();
  assert.deepEqual(behind.foes,[]);assert.ok(behind.marks.some(m=>m.id==="door:home"));
  g.act("edition","daylight");assert.deepEqual(g.map().player,behind.player);
  assert.equal(g.map().foes[0].followingTin,true);assert.equal(g.map().foes[0].id,foe.id);
  g.act("edition","evernight");assert.deepEqual(g.map().foes,[]);
  g.act("ground",{x:4.48,y:3.75});waitFor(g,()=>Math.abs(g.map().player.x-4.48)<.02);
  g.act("sceneAim",{x:1,y:.3});const corner=g.map();assert.deepEqual(corner.foes,[]);
  aim();assert.equal(g.map().foes[0].followingTin,true);assert.equal(g.map().player.x,corner.player.x);
  g.act("sceneAim",{x:-1,y:1});assert.deepEqual(g.map().foes,[]);
  g.relaunch();assert.equal(g.saved().enemies[0].hp,foe.hp);assert.deepEqual(g.saved().field.lure.targets,[foe.id]);
});

test("hidden side stock rejects taps, becomes loot at the shelf and stays carried across editions", () => {
  const first=launch(413);
  first.act("resume");first.advance(12);first.act("save");
  const run=first.saved();
  const g=launch(undefined,{...run,place:"annex",block:{...run.block,inside:"qiao"},p:{...run.p,x:2.24,y:4.68}});
  g.act("resume");
  const targets=()=>g.map().marks.filter(m=>m.storageArt);
  const walk=(x,y)=>{
    g.act("sceneTap",{x,y});
    waitFor(g,()=>Math.hypot(g.map().player.x-x,g.map().player.y-y)<.02);
  };
  assert.equal(g.map().place,"annex-qiao");assert.deepEqual(targets(),[]);
  walk(5.3,3.94);
  for (const [id,x] of [["qiao-materials",4.758],["shelf",5.368]]) {
    g.act("sceneTap",{x,y:3.68});
    assert.deepEqual(targets(),[]);
    g.act("sceneMark",id);g.act("object",id);
    assert.equal(g.map().search,null);assert.equal(g.map().target,undefined);
  }
  walk(6.8,3.99);walk(6.78,2.58);walk(6.05,2.2);
  assert.deepEqual(targets().map(m=>m.id),["shelf"]);
  const before=run.block.people.qiao.stock;
  g.act("sceneMark","shelf");
  waitFor(g,()=>g.saved().block.takenHere===3);
  const spot=g.map().player;
  const checkStock=()=>{
    assert.equal(g.saved().block.haul,3);
    assert.equal(g.saved().block.people.qiao.stock,before-3);
    assert.equal(targets().find(m=>m.id==="shelf").storageArt,"side-rack-"+(before-3));
    assert.deepEqual(g.map().player,spot);
  };
  g.act("edition","daylight");checkStock();
  assert.deepEqual(targets().map(m=>m.id),["shelf","qiao-materials"]);
  g.relaunch();checkStock();
  g.act("edition","evernight");assert.deepEqual(targets().map(m=>m.id),["shelf"]);
  const old=g.saved();
  const migrated=launch(undefined,{...old,p:{...old.p,x:5.1,y:3.68}});
  assert.equal(migrated.map().place,"annex-qiao");assert.equal(migrated.map().player.x,5.1);
  assert.ok(Math.abs(migrated.map().player.y-3.68)>.15);
  migrated.act("save");assert.equal(migrated.saved().block.haul,3);
});

test("the daily crate can be reached from another room and only pays once before dusk", () => {
  const first=launch();
  first.act("resume");
  const saved=first.saved();
  for (const [day,destination] of [[2,"clinic"],[3,"garage"]]) {
    const game=launch(undefined,{...saved,day,place:"home",p:{...saved.p,x:2.24,y:4.75}});
    game.act("resume");
    const bag=game.status().bag;
    const {cargo}=game.detail().cache;
    game.act("event","salvage");
    waitFor(game,()=>game.map().place===destination && game.map().search>0);
    game.advance(1);
    const progress=game.map().search;
    game.act("event","salvage");
    game.act("sceneMark","salvage");
    assert.equal(game.map().search,progress);
    waitFor(game,()=>!game.detail().cache,3.2);
    game.act("event","salvage");
    game.advance(4.5);
    for (const [key,count] of Object.entries(cargo)) assert.equal(game.status().bag[key],bag[key]+count);
    game.relaunch();
    assert.equal(game.detail().cache,null);
  }
  const late=launch(undefined,{...saved,day:2,place:"clinic",elapsed:133,p:{...saved.p,x:4.97,y:3.48}});
  late.act("resume");
  late.act("event","salvage");
  assert.notEqual(late.map().search,null);
  late.advance(5);
  assert.equal(late.status().night,true);
  assert.equal(late.saved().salvaged?.[2],undefined);
  assert.equal(late.status().bag.parts,saved.bag.parts);
});

test("choosing a crate in your base during unloading keeps the load and the next stop", () => {
  const first=launch();
  first.act("resume");
  const run=first.saved(), gate=first.map().marks.find(mark=>mark.id==="door:clinic");
  run.day=2;
  run.base="clinic";
  run.p={...run.p,x:gate.x,y:gate.y};
  run.block.cart={place:"street",x:gate.x,y:gate.y,wood:2,pushing:true};
  const game=launch(undefined,run);
  game.act("home");
  game.advance(1);
  const progress=game.map().search;
  game.act("event","salvage");
  game.act("visit","clinic");
  assert.ok(progress>0);
  assert.equal(game.map().search,progress);
  game.relaunch();
  game.act("resume");
  waitFor(game,()=>Boolean(game.saved().salvaged?.[2]));
  assert.equal(game.saved().block.delivered,run.block.delivered+2);
  assert.equal(game.status().bag.parts,run.bag.parts+1);
});

test("the mobile engine completes the classic three-night mode and reopens its saved result", () => {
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
      approachMark(game,"loot:"+i,roomLoot[map().place][i]);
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
  approachMark(game,"bench",[3.1,1.22]);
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
  waitFor(game, () => status().part === "缓冲器存放在东街修车铺");
  equip("brace",1);
  game.advance(9);
  assert.equal(detail().brace,"armed");
  guard();
  assert.equal(status().ending,"won");
  assert.equal(status().watchLabel,"翻看五家三轮记录");
  assert.equal(detail().watch.length,3);
  assert.equal(detail().watch.every(night => night.rows.length === 5),true);
  game.relaunch();
  assert.equal(status().ending,"won");
});

test("the West Street shortcut and outer path lead to different risks for the same bundle", () => {
  const game=launch(777);
  game.act("resume");
  assert.ok(game.status().outerWalk);
  game.act("sceneMark","pile-west");
  waitFor(game,()=>game.status().timber===2);
  assert.ok(game.status().life<100);
  assert.equal(game.status().lastHit,null);
  waitFor(game,()=>!!game.status().ending,35);
  const {clock,lastHit}=game.status();
  assert.equal(clock,"10:50");
  assert.equal(lastHit.source,"感染者咬伤 −5");
  assert.equal(lastHit.location,"西街木堆");
  assert.equal(lastHit.health,"体力 5 → 0");
  assert.match(lastHit.tip,/沿外侧/);
  game.relaunch();
  assert.deepEqual(game.status().lastHit,lastHit);
  assert.equal(lastHit.clock,"10:50");
  const changed=game.saved();
  changed.elapsed=0;
  Object.assign(changed.p,{x:9.5,y:5});
  const resumed=launch(777,changed);
  assert.notEqual(resumed.status().clock,lastHit.clock);
  assert.deepEqual(resumed.status().lastHit,lastHit);
  const legacy=game.saved();
  const {clock:oldClock,location:oldLocation,tip:oldTip,who:oldWho,...legacyHit}=legacy.lastHit;
  assert.deepEqual(launch(777,{...legacy,lastHit:legacyHit}).status().lastHit,lastHit);
  delete legacy.lastHit;
  assert.equal(launch(777,legacy).status().lastHit,null);
  for (const mode of ["reset","newCampaign"]) {
    game.act(mode);game.act("resume");
    assert.equal(game.status().lastHit,null);
    game.act("outerWalk");
    assert.equal(game.map().route.length,3);
    waitFor(game,()=>game.status().timber===2);
    game.act("home");
    waitFor(game,()=>game.map().place==="home");
    assert.equal(game.status().life,100);
    assert.equal(game.saved().block.delivered,2);
    assert.equal(game.status().goal,"搜一处柜子");
  }
});

test("the first outing only sends the player to Lan when she can join", () => {
  const game=launch(72);
  game.act("resume");
  const run=game.saved();
  run.scavenged=1;
  run.sites.home.looted[0]=true;
  const goal=()=>launch(72,run).status().goal;
  assert.equal(goal(),"到诊所寻找阿岚");
  run.bag.food=0;
  assert.equal(goal(),"先找到一份罐头");
  run.bag.food=1;
  run.block.people.lan.mode="going";
  assert.equal(goal(),"阿岚外出了");
  run.block.people.lan.mode="home";
  assert.equal(goal(),"到诊所寻找阿岚");
});

test("only fatal hits survive rescue, including overkill, the Brute and a named porter", () => {
  const g=launch(777);
  g.act("resume");
  const street=g.saved();
  street.day=2;
  street.p.hp=4;
  Object.assign(street.delivery,{status:"seized",chaseUntil:12,pursuers:[
    {resident:"du",x:street.p.x,y:street.p.y,place:"street",cd:0}
  ]});
  const chase=launch(777,street);
  chase.act("resume");chase.advance(.1);
  assert.equal(chase.status().lastHit.source,"搬运工追击 · 阿渡 −6");
  assert.equal(chase.status().lastHit.health,"体力 4 → 0");
  assert.equal(chase.status().exposure,0);

  g.act("newCampaign");g.act("object","pile-west");
  waitFor(g,()=>g.status().ending==="hurt",40);
  assert.ok(g.status().lastHit);
  g.relaunch();g.act("campaign","retry");
  assert.equal(g.status().ending,null);
  assert.equal(g.status().lastHit,null);
  g.act("night");
  for (const kind of ["runner","slam","rescue"]) {
    const run=g.saved();
    run.p.hp=4;
    if (kind==="rescue") run.block.people.man.trust=2;
    const slam=kind==="slam";
    run.enemies=[{...run.enemies[0],x:run.p.x,y:run.p.y,cd:0,elite:slam,fast:!slam,windup:slam ? .01 : 0}];
    const watch=launch(777,run);
    watch.act("resume");watch.advance(.1);
    if (kind==="rescue") {
      assert.equal(watch.status().life,22);
      assert.equal(watch.status().lastHit,null);
      assert.equal(watch.saved().lastHit,undefined);
    } else {
      assert.equal(watch.status().lastHit.source,slam ? "重躯砸击 −18" : "快袭感染者咬伤 −6");
      assert.equal(watch.status().exposure>0,!slam);
      watch.relaunch();
      assert.equal(watch.status().ending,"hurt");
    }
  }
});

test("a first-night defeat records one night and starts a clean run", () => {
  const game = launch();
  game.act("resume");
  game.act("night");
  waitFor(game, () => Boolean(game.status().ending), 43);
  assert.equal(game.status().day,1);
  assert.equal(game.status().survived,0);
  assert.equal(game.status().watchLabel,"翻看五家一轮记录");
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
  const layout=map().template;
  assert.ok(!map().marks.some(m=>m.type==="loot"));
  approachMark(game,"loot:0",roomLoot[layout][0]);
  act("object", "loot:0");
  waitFor(game, () => status().searched === 1);
  approachMark(game,"bench",{home:[2.68,1.1],clinic:[2.55,1.25],garage:[3.1,1.22]}[layout]);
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
  approachMark(game,"loot:0",roomLoot[layout][0]);
  assert.equal(map().marks.find(m => m.id === "loot:0").empty, true);
  assert.deepEqual(detail().city.tiles.map(t => t.id), start.tiles.map(t => t.id));
  assert.equal(detail().city.tiles.find(t => t.current).id, target.id);

  act("district", "street");
  waitFor(game, () => !map().target && detail().city.tiles.find(t=>t.current).id==="street", 39);
  act("visit", "garage");
  waitFor(game, () => map().place === "garage");
  for (let i=0; i<3; i++) {
    approachMark(game,"loot:"+i,roomLoot.garage[i]);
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
  game.act("save");
  assert.equal(game.saved().enemies[0].x,origin.x+8.64);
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

test("suggested map addresses follow the language, and typed names remain literal",()=>{
  const seed=0x391fa20, game=launch(seed);
  game.act("resume");game.act("sceneMark","door:clinic");game.act("locationSave","");
  const start=game.saved(),pin=start.pins[0];
  assert.equal(pin.autoName,true);
  delete pin.autoName; // An address saved before automatic names were identified.
  start.pins.push({...pin,id:"pin-999",autoName:false});
  const english=launch(seed,start,"en");
  assert.deepEqual(english.navigation().pins.map(p=>p.name),["Birch Clinic entrance","白桦诊所门口"]);
  english.act("mapSelect",pin.id);
  assert.equal(english.navigation().selected.name,"Birch Clinic entrance");
  english.act("mapPin","Birch Clinic entrance");
  assert.equal(english.saved().pins[0].autoName,true);
  const chinese=launch(seed,english.saved(),"zh-Hans");
  assert.equal(chinese.navigation().pins[0].name,"白桦诊所门口");
  english.act("mapPin","食品柜");
  assert.equal(english.navigation().pins[0].name,"食品柜");
  assert.equal(english.saved().pins[0].autoName,false);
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
  assert.match(preview.duskMessage,/24 秒，途中会响警报/);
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
  assert.equal(saved().part,"stored");
  assert.equal(saved().partSite,"home");
  assert.equal(saved().routeGoal,undefined);
  const night=saved().block.history.at(-1);
  const arrivals=night.nightLoads.filter(load=>load.owner==="player");
  assert.equal(arrivals.length,1);
  assert.equal(arrivals[0].carrier,"手推车");
  assert.equal(arrivals[0].timber,3);
  assert.equal(arrivals[0].damper,true);
  assert.equal(night.freight.cart,0);
  game.relaunch(); act("resume");
  assert.deepEqual(saved().block.history.at(-1).nightLoads,night.nightLoads);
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
  assert.match(navigation().duskMessage,/卸车时会响警报/);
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
    act("save");assert.equal(saved().enemies[0].sleep,true);
    if (quiet) {
      act("vehicle","quiet");
      game.relaunch();
      act("resume");
      assert.match(status().drivingMode,/^低噪慢行/);
    }
    act("ground",{x:8.87,y:8.71});
    game.advance(0.15);
    act("save");assert.equal(!!saved().enemies[0].engineTrace,!quiet);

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

test("the vehicle shortcut resumes through the apartment exit and on the street, or can be cancelled", () => {
  const seed=2376371943, fresh=launch(seed);
  fresh.act("resume");
  const run=fresh.saved(), cargo={wood:1,metal:1,parts:1};
  run.place="home";
  Object.assign(run.p,{x:2.76,y:1.44});
  Object.assign(run.transport.sedan,{x:8.35,y:-27.67,fuel:0,materials:cargo});
  run.transport.fuel=6;
  const game=launch(seed,run);
  game.act("resume");
  game.act("findVehicle","sedan");
  assert.equal(game.saved().routeGoal?.serviceId,"sedan");
  assert.equal(game.map().place,"home");
  game.relaunch();
  game.act("resume");
  waitFor(game,()=>game.map().place==="street");
  game.advance(1.5);
  game.act("save");
  const street=game.saved();
  assert.equal(street.routeGoal.serviceId,"sedan");
  game.relaunch();
  game.act("resume");
  game.act("mapOpen");
  assert.equal(game.navigation().selected.serviceId,"sedan");
  waitFor(game,()=>game.status().prompt==="vehicle");
  assert.equal(game.detail().vehicle.id,"sedan");
  assert.deepEqual(game.saved().transport.sedan.materials,cargo);
  assert.equal(game.saved().routeGoal,undefined);

  const stopped=launch(seed,street);
  stopped.act("resume");
  stopped.act("mapStop");
  stopped.relaunch();
  stopped.act("resume");
  stopped.advance(2);
  assert.deepEqual([stopped.map().player.x,stopped.map().player.y],[street.p.x,street.p.y]);
  assert.equal(stopped.saved().routeGoal,undefined);
  assert.equal(stopped.status().routeName,"");
});

test("driving to another parked vehicle still opens the chosen vehicle and parks the first", () => {
  const seed=2376371943, fresh=launch(seed);
  fresh.act("resume");
  const run=fresh.saved(), truck=run.transport.truck;
  Object.assign(truck,{driving:true,fuel:4,wood:1});
  Object.assign(run.p,{x:truck.x,y:truck.y});
  const game=launch(seed,run);
  game.act("resume");
  game.act("findVehicle","sedan");
  game.advance(.2);
  game.relaunch();
  game.act("resume");
  waitFor(game,()=>game.status().prompt==="vehicle",8);
  assert.equal(game.detail().vehicle.id,"sedan");
  assert.equal(game.status().driving,false);
  assert.equal(game.saved().transport.truck.wood,1);
});

test("resuming fuel and vehicle routes keeps the sedan cargo parked until unloading at home", () => {
  function resumeDuringTransfer(game) {
    waitFor(game,()=>game.map().search!==null);
    game.advance(.8);
    const progress=game.map().search;
    assert.ok(progress>.25 && progress<.75);
    game.relaunch();
    game.act("resume");
    assert.equal(game.map().search,progress);
  }
  const seed=2376371943, fresh=launch(seed);
  fresh.act("resume");
  const opening=fresh.saved(), sedan=opening.transport.sedan;
  const cargo={wood:1,metal:1,parts:1}, station=fresh.navigation().stations.find(v=>v.id==="fuel:6:6:station");
  sedan.materials={...cargo};
  opening.routeGoal={x:station.x,y:station.y,name:station.name,serviceId:station.id};
  const onFoot=launch(seed,opening);
  assert.equal(onFoot.detail().vehicle.id,"sedan","an older save finds the loaded car");
  onFoot.act("resume");
  onFoot.advance(.2);
  onFoot.act("save");
  onFoot.relaunch();
  onFoot.act("resume");
  resumeDuringTransfer(onFoot);
  assert.equal(onFoot.saved().transport.fuel,0);
  waitFor(onFoot,()=>onFoot.saved().transport.fuel>0);
  const atPump=onFoot.saved();
  assert.equal(atPump.transport.fuelTaken[station.id],atPump.transport.fuel);
  assert.equal(atPump.routeGoal,undefined);
  assert.deepEqual(atPump.transport.sedan.materials,cargo);
  assert.deepEqual([atPump.transport.sedan.x,atPump.transport.sedan.y],[sedan.x,sedan.y]);
  assert.deepEqual(atPump.sites.home.materials,{});
  atPump.routeGoal={x:sedan.x,y:sedan.y,name:"小轿车",serviceId:"sedan"};
  const returning=launch(seed,atPump);
  returning.act("resume");
  waitFor(returning,()=>returning.status().prompt==="vehicle");
  assert.equal(returning.detail().vehicle.id,"sedan");
  assert.equal(returning.saved().transport.sedan.fuel,0);
  returning.act("vehicle","refuel");
  resumeDuringTransfer(returning);
  assert.equal(returning.saved().transport.sedan.fuel,0);
  assert.equal(returning.saved().transport.fuel,atPump.transport.fuel);
  waitFor(returning,()=>returning.saved().transport.sedan.fuel===4);
  assert.equal(returning.saved().transport.fuel,atPump.transport.fuel-4);
  returning.act("findVehicle","sedan");
  returning.act("vehicle","board");
  returning.act("home");
  waitFor(returning,()=>returning.status().routeText==="正在门前卸车");
  returning.advance(.9);
  returning.act("save");
  const atGate=returning.saved(), progress=returning.map().search;
  assert.equal(atGate.routeGoal.vehicleId,"sedan");
  assert.deepEqual(atGate.transport.sedan.materials,cargo);
  assert.deepEqual(atGate.sites.home.materials,{});
  const onFootAtGate=launch(seed,atGate);
  onFootAtGate.act("resume");
  onFootAtGate.act("vehicle","park");
  assert.equal(onFootAtGate.status().driving,false);
  assert.equal(onFootAtGate.map().search,progress);
  assert.equal(onFootAtGate.saved().routeGoal.enter,false);
  onFootAtGate.relaunch();
  onFootAtGate.act("resume");
  assert.equal(onFootAtGate.map().search,progress);
  onFootAtGate.advance(3.2);
  assert.equal(onFootAtGate.map().place,"street");
  assert.deepEqual(onFootAtGate.saved().sites.home.materials,cargo);
  assert.equal(onFootAtGate.saved().block.events.filter(e=>e.kind==="materialDeposit").length,1);
  const cancelled=launch(seed,atGate);
  cancelled.act("resume");
  cancelled.act("mapStop");
  cancelled.relaunch();
  cancelled.act("resume");
  cancelled.advance(3.2);
  assert.equal(cancelled.map().place,"street");
  assert.equal(cancelled.map().search,null);
  assert.deepEqual(cancelled.saved().transport.sedan.materials,cargo);
  assert.deepEqual(cancelled.saved().sites.home.materials,{});
  returning.relaunch();
  returning.act("resume");
  assert.equal(returning.map().search,progress);
  waitFor(returning,()=>returning.map().place==="home");
  assert.deepEqual(returning.saved().sites.home.materials,cargo);
  assert.deepEqual(returning.saved().transport.sedan.materials,{});
  assert.equal(returning.saved().block.events.filter(e=>e.kind==="materialDeposit").length,1);
  returning.relaunch();
  returning.act("resume");
  assert.equal(returning.detail().vehicle.id,"sedan","the last vehicle remains selected after unloading");
});

test("unloading a parked car by hand resumes outside and never credits a different car", () => {
  const seed=2376372044, fresh=launch(seed);
  fresh.act("resume");
  const run=fresh.saved(), gate=fresh.navigation().home, cargo={wood:1,metal:1,parts:1};
  Object.assign(run.p,{x:gate.x,y:gate.y+.35});
  Object.assign(run.transport.sedan,{x:gate.x,y:gate.y+.2,materials:cargo});
  Object.assign(run.transport.truck,{x:gate.x,y:gate.y,wood:3});
  const game=launch(seed,run);
  game.act("resume");
  game.act("findVehicle","sedan");
  game.act("vehicle","unload");
  game.advance(1.2);
  game.act("save");
  const halfway=game.saved(), progress=game.map().search;
  assert.equal(halfway.routeGoal?.vehicleId,"sedan");
  assert.equal(halfway.routeGoal.enter,false);
  assert.equal(game.status().routeText,"正在门前卸车");
  assert.deepEqual(halfway.sites.home.materials,{});
  assert.deepEqual(halfway.transport.sedan.materials,cargo);
  game.relaunch();
  game.act("resume");
  assert.equal(game.map().search,progress);
  game.advance(1.9);
  assert.equal(game.map().place,"street");
  assert.deepEqual(game.saved().sites.home.materials,cargo);
  assert.deepEqual(game.saved().transport.sedan.materials,{});
  assert.equal(game.saved().transport.truck.wood,3);
  game.relaunch();
  game.act("resume");
  game.advance(3.2);
  assert.equal(game.saved().block.events.filter(e=>e.kind==="materialDeposit").length,1);

  const cancelled=launch(seed,halfway);
  cancelled.act("resume");
  cancelled.act("mapStop");
  cancelled.relaunch();
  cancelled.act("resume");
  cancelled.advance(3.2);
  assert.equal(cancelled.map().search,null);
  assert.deepEqual(cancelled.saved().transport.sedan.materials,cargo);
  assert.deepEqual(cancelled.saved().sites.home.materials,{});

  const moved=structuredClone(halfway);
  moved.transport.sedan.y=gate.y+3;
  const stale=launch(seed,moved);
  stale.act("resume");
  stale.advance(3.2);
  assert.equal(stale.map().search,null);
  assert.equal(stale.saved().routeGoal,undefined);
  assert.equal(stale.saved().transport.truck.wood,3);
  assert.deepEqual(stale.saved().transport.sedan.materials,cargo);
  assert.deepEqual(stale.saved().sites.home.materials,{});
});

test("the siren keeps a parked sedan unloading, while defending cancels the saved job", () => {
  const seed=2376372044, fresh=launch(seed);
  fresh.act("resume");
  const run=fresh.saved(), {x,y}=fresh.navigation().home, cargo={wood:1,metal:1,parts:1};
  run.elapsed=134.2;
  Object.assign(run.p,{x,y});
  Object.assign(run.transport.sedan,{x,y,materials:cargo});
  const game=launch(seed,run);
  game.act("resume");
  game.act("findVehicle","sedan");
  game.act("vehicle","unload");
  game.advance(1);
  assert.equal(game.status().night,true);
  assert.ok(game.map().search>.3);
  game.act("hold",true);
  assert.equal(game.map().search,null);
  assert.match(game.status().text,/挥击打断卸货/);
  assert.equal(game.saved().routeGoal,undefined);

  const resumed=launch(seed,game.saved());
  resumed.act("resume");
  resumed.advance(3.2);
  assert.deepEqual(resumed.saved().transport.sedan.materials,cargo);
  assert.deepEqual(resumed.saved().sites.home.materials,{});
  resumed.act("findVehicle","sedan");
  resumed.act("vehicle","unload");
  resumed.advance(3.2);
  assert.deepEqual(resumed.saved().sites.home.materials,cargo);
  assert.equal(resumed.saved().block.events.filter(e=>e.kind==="materialDeposit").length,1);
});

test("the parked sedan's return estimate follows the car, the current base and both fuel supplies", () => {
  const seed=2376371943, fresh=launch(seed);
  fresh.act("resume");
  const opening=fresh.saved(), sedan=opening.transport.sedan;
  Object.assign(sedan,{x:8.35,y:-27.6671084661,fuel:0,materials:{wood:1,metal:1,parts:1}});
  opening.transport.fuel=1;
  const plan=()=>launch(seed,opening).navigation().parkedFuel.find(p=>p.id==="sedan");
  const first=plan();
  assert.equal(first.need.toFixed(2),"1.08");
  assert.equal(first.shortage.toFixed(2),"0.08");
  assert.equal(first.refillOnRoute,false);
  assert.equal(first.repair,false);
  Object.assign(opening.p,{x:sedan.x,y:sedan.y});
  assert.deepEqual(plan(),first);
  const atCar=launch(seed,opening);
  atCar.act("resume");
  atCar.act("findVehicle","sedan");
  waitFor(atCar,()=>atCar.status().prompt==="vehicle");
  atCar.act("vehicle","refuel");
  waitFor(atCar,()=>atCar.saved().transport.sedan.fuel===1);
  assert.deepEqual(atCar.navigation().parkedFuel.find(p=>p.id==="sedan"),{...first,tankFuel:1});

  sedan.fuel=1;
  assert.equal(plan().shortage,0);
  sedan.fuel=2;
  assert.equal(plan(),undefined);
  sedan.fuel=0;
  opening.base="clinic";
  assert.notEqual(plan().need.toFixed(2),"1.08");
  opening.base="home";
  sedan.condition=.1;
  assert.equal(plan().repair,true);
  const gate=fresh.navigation().home;
  Object.assign(sedan,{x:gate.x,y:gate.y+2,condition:100,fuel:.04});
  assert.equal(plan(),undefined,"the car can reach the unloading area on the fuel in its tank");
});

test("the roadside map compares reachable fuel stocks and remembers cans near the stranded car", () => {
  const seed=2376372044, fresh=launch(seed);
  fresh.act("resume");
  const run=fresh.saved(), sedan=run.transport.sedan;
  Object.assign(sedan,{x:8.35,y:-27.92817,materials:{wood:1,metal:1,parts:1}});
  Object.assign(run.p,{x:sedan.x,y:sedan.y});
  const station="fuel:6:2:station", wreck="fuel:6:4:wreck";
  const choices=game=>game.navigation(true).fuelOptions;
  const stocked=choices(launch(seed,run));
  assert.deepEqual(stocked.stops.map(o=>[o.id,o.stock,o.remaining]),[[station,5,0]]);
  run.transport.fuelTaken[station]=3.92; // 1.08 L reaches the unloading area.
  assert.deepEqual(choices(launch(seed,run)).stops.map(o=>[o.id,o.remaining]),[[station,0]]);

  run.transport.fuelTaken[station]=4;
  const low=launch(seed,run);
  const [enough,nearby]=choices(low).stops;
  assert.deepEqual([enough.id,enough.stock,enough.remaining,enough.oneStop],[wreck,2,0,true]);
  assert.equal(nearby.id,station);
  assert.equal(nearby.remaining.toFixed(2),"0.09");
  assert.ok(enough.seconds>nearby.seconds);
  low.act("mapSelect",station);
  assert.equal(choices(low).afterPickup.toFixed(2),"0.09");
  assert.deepEqual(choices(low).stops.map(o=>o.id),[wreck]);

  const scarce=structuredClone(run);
  for (const stop of low.navigation().stations) scarce.transport.fuelTaken[stop.id]=10;
  for (const mark of low.map().marks.filter(o=>o.id.startsWith("fuel:"))) scarce.transport.fuelTaken[mark.id]=10;
  scarce.transport.fuelTaken[station]=4;
  assert.deepEqual(choices(launch(seed,scarce)).stops.map(o=>o.id),[station]);
  scarce.transport.fuelTaken[station]=5;
  assert.deepEqual(choices(launch(seed,scarce)).stops,[]);

  // The truck at the same spot needs more fuel than the sedan.
  Object.assign(run.transport.truck,{x:sedan.x,y:sedan.y,wood:1});
  const twoCars=launch(seed,run);
  twoCars.act("mapSelect","truck");
  twoCars.act("mapSelect",station);
  assert.ok(choices(twoCars).afterPickup>2);
  assert.ok(choices(twoCars).stops[0].stock>2);

  const pump=low.navigation().stations.find(o=>o.id===station);
  Object.assign(run.p,{x:pump.x,y:pump.y});
  run.transport.fuelTaken[station]=5;
  run.transport.fuel=1;
  const atPump=launch(seed,run);
  atPump.act("mapSelect","sedan");
  assert.deepEqual(choices(atPump).stops.map(o=>[o.id,o.remaining]),[[wreck,0]]);
  run.transport.fuel=1.08;
  const atGateRange=launch(seed,run);
  atGateRange.act("mapSelect","sedan");
  assert.equal(choices(atGateRange).needsFuel,false);
  assert.deepEqual(choices(atGateRange).stops,[]);
});

test("walking away cancels a saved fill and an empty station cannot repeat a collection", () => {
  const seed=2376371943, fresh=launch(seed);
  fresh.act("resume");
  const run=fresh.saved(), sedan=run.transport.sedan;
  Object.assign(run.p,{x:sedan.x,y:sedan.y});
  run.transport.fuel=2;
  const game=launch(seed,run);
  game.act("resume");
  game.act("findVehicle","sedan");
  game.act("vehicle","refuel");
  game.advance(.8);
  game.relaunch();
  game.act("resume");
  assert.ok(game.map().search>.25);
  game.act("ground",{x:sedan.x,y:sedan.y+.4});
  game.advance(.2);
  game.relaunch();
  game.act("resume");
  game.advance(3);
  game.act("save");
  assert.equal(game.saved().fuelWork,undefined);
  assert.equal(game.saved().transport.sedan.fuel,0);
  assert.equal(game.saved().transport.fuel,2);

  const station=fresh.navigation().stations.find(v=>v.id==="fuel:6:6:station");
  Object.assign(run.p,{x:station.x,y:station.y});
  run.transport.fuelTaken[station.id]=Number(station.stock);
  run.fuelWork={id:station.id,remaining:.5};
  const empty=launch(seed,run);
  empty.act("resume");
  assert.equal(empty.map().search,null);
  assert.equal(empty.saved().fuelWork,undefined);
  assert.equal(empty.saved().transport.fuel,2);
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
  const quote=navigation().depotMessage;
  assert.match(quote,/本车可装 8 件.*经货仓回家约 8.8 L/);
  act("mapPin","我的钢材仓");
  const pin=saved().pins[0];
  assert.equal(navigation().depotMessage,quote);
  act("mapSelect",{x:depot.x+.1,y:depot.y});
  assert.equal(navigation().depotMessage,"");
  act("mapSelect",pin.id);
  assert.equal(navigation().depotMessage,quote);
  act("mapGo");
  // A route saved before the warehouse fix only has the pin coordinates and name.
  const earlier=saved();
  delete earlier.routeGoal.depotId;
  const resumed=launch(seed,earlier);
  resumed.act("resume");
  resumed.act("mapOpen");
  assert.equal(resumed.navigation().selected.name,pin.name);
  assert.equal(resumed.navigation().depotMessage,quote);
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
  act("mapSelect",pin.id);
  const remaining=navigation().depotMessage;
  act("mapSelect",depot.id);
  assert.equal(remaining,navigation().depotMessage);
  assert.ok(remaining && remaining!==quote);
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

test("the first apartment stays unlit beyond the work light in both phases and a fitted porch lamp follows the base", () => {
  const opening=launch(141);
  opening.act("newCampaign");
  opening.act("resume");
  opening.act("visit","home");
  waitFor(opening,()=>opening.map().place==="home");
  const frame=opening.map(), roomLamp=frame.lights.find(l=>l.kind==="amber");
  assert.deepEqual(frame.lights.map(l=>l.kind),["hand","amber"]);
  assert.equal(frame.lights[0].x,frame.player.x);
  assert.notEqual(roomLamp.y,frame.player.y);
  opening.act("night");
  assert.equal(opening.status().night,true);
  assert.deepEqual(opening.map().lights,[frame.lights[0],roomLamp]);
  opening.act("save");
  const upgraded=opening.saved();
  upgraded.sites.home.lamp=true;
  const restored=launch(141,upgraded);
  restored.act("resume");
  assert.deepEqual(restored.map().lights.filter(l=>l.kind==="amber").map(l=>l.y),[roomLamp.y,5.08]);
  assert.equal(restored.status().night,true);
});

test("resuming an older journal updates its clock language and keeps a player-named pin", () => {
  const first=launch(142);
  first.act("resume"); first.act("save");
  const old=first.saved();
  old.journal=["第 1 天 · 白昼来临",{day:1,zh:"守过第一夜",en:"Supplies returned"}];
  old.pins=[{id:"pin-1",name:"白昼来临",x:old.p.x,y:old.p.y,autoName:false}];
  const restored=launch(142,old);
  restored.act("resume"); restored.act("save");
  assert.equal(restored.detail().journal[0],"第 1 轮 · 警报解除");
  assert.equal(restored.detail().journal[1],"第 1 轮 · 守过第一轮尸潮");
  assert.equal(restored.saved().pins[0].name,"白昼来临");
});
