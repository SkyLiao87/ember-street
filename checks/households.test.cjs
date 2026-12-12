const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

const source = ["city.js","world.js", "equipment.js", "households.js"].map(file => readFileSync(join(__dirname, "..", file), "utf8"));
const [S, H, G, V, City] = vm.runInNewContext(source.join("\n") + "\n;[Street, Households, Gear, Transport, City]");
function opening() {
  const s = S.fresh();
  H.initialize(s);
  return s;
}
function advance(s, seconds) {
  const stop = s.elapsed + seconds;
  while (s.elapsed < stop - 0.00001) {
    const dt = Math.min(0.04, stop - s.elapsed);
    s.elapsed += dt;
    H.tick(s, dt, () => {});
  }
}
function allWood(s) {
  const b = s.block;
  return Object.values(b.piles).reduce((a,n) => a + n, 0) + b.haul + (b.cart?.wood || 0) +
    Object.values(s.sites).reduce((a,h) => a + h.stock, 0) +
    Object.values(b.people).reduce((n,a) => n + a.stock + a.pack, 0);
}

test("the street lamp clips its cone and nearby spill against seeded building footprints across a district edge", () => {
  const s=opening();
  const room=City.buildingsIn(City.make(s.citySeed).tiles.find(t=>t.x===6 && t.y===4))[0];
  assert.ok(S.hasHandLamp("street"));
  const lot=City.district(room.district), left=lot.origin.x+room.x, top=lot.origin.y+room.y, bottom=top+room.d;
  const front=lot.origin.x+room.x+room.w;
  const face=(x,y,target)=>Object.assign(s.p,{x,y,lampAngle:Math.atan2(target.y-y,target.x-x)});
  const enemy={id:75,place:"street",x:front+.24,y:bottom-.75,hp:2}, fx={place:"street",targetId:75,targetPlace:"street",...enemy};
  s.place="street";s.enemies=[enemy];
  face(front-.70,bottom+.25,enemy);
  assert.ok(S.dist(s.p,enemy)<2);
  assert.equal(S.visibleFoes(s).length,0);assert.equal(S.visibleEffect(s,fx),false);
  const polygon=S.hallPools(s).find(l=>l.color==="beam");
  assert.ok(polygon.points.slice(1).every(([x,y])=>!(x>left+.0001 && x<front-.0001 && y>top+.0001 && y<bottom-.0001)));
  face(front+.26,bottom+.25,enemy);
  assert.equal(S.visibleFoes(s)[0],enemy);assert.ok(S.visibleEffect(s,fx));
  s.p.lampAngle+=Math.PI;assert.equal(S.visibleFoes(s).length,0);
  // Two points straddle a corner within the near light. A wall must still win.
  enemy.x=front+.18;enemy.y=bottom-.28;face(front-.28,bottom+.18,enemy);
  assert.equal(S.streetVisible(s,enemy),false);
  const p={x:front-.7,y:lot.origin.y+City.bounds.north-.08};
  assert.notEqual(City.tileAt(s.citySeed,p.x,p.y).id,lot.id);
  assert.ok(City.buildingWalls(s.citySeed,p,4).some(([x,y,bx,by])=>x===left && y===top && bx===front && by===top));
  enemy.x=front+.24;enemy.y=top+.95;face(p.x,p.y,enemy);
  assert.ok(S.dist(s.p,enemy)<4);assert.equal(S.streetVisible(s,enemy),false);
  try { S.setEdition("daylight");assert.equal(S.visibleFoes(s)[0],enemy);assert.equal(S.hallPools(s),null); }
  finally { S.setEdition("evernight"); }
});

test("every generated room uses the walls of its floor plan for lamp discovery", () => {
  const s=opening(), examples=new Map();
  for (const room of City.make(s.citySeed).rooms.values()) examples.set(room.type,room);
  assert.equal(examples.size,12);
  const corners={home:[5.32,2.55],clinic:[7.05,2.84],garage:[5.54,2.62]};
  const doorways={home:[6.04,1.76],clinic:[6.29,1.78],garage:[6.38,1.76]};
  for (const room of examples.values()) {
    s.place=room.id;
    s.sites[room.id]=S.newSite(room);
    const cabinets=H.objects(s).filter(mark=>mark.type==="loot");
    const back=cabinets[1];
    const faceFrom=([x,y])=>Object.assign(s.p,{x,y,lampAngle:Math.atan2(back.y-y,back.x-x)});
    faceFrom([2.24,4.75]);
    assert.ok(S.hallPools(s)?.length,room.type);
    assert.ok(cabinets.every(c=>!S.hallVisible(s,c)),room.type);
    faceFrom(corners[room.layout]);
    assert.equal(S.hallVisible(s,back),false,room.type);
    faceFrom(doorways[room.layout]);
    assert.ok(S.hallVisible(s,back),room.type);
    assert.ok(back.cupboard);
    try {
      S.setEdition("daylight");
      faceFrom(corners[room.layout]);
      assert.ok(cabinets.every(c=>S.hallVisible(s,c)),room.type);
    } finally { S.setEdition("evernight"); }
  }
});

test("each private storeroom occludes both stock targets and draws its owner's actual inventory", () => {
  const s=opening();
  s.place="annex";
  for (const id of Object.keys(H.homes)) {
    s.block.inside=id;
    const owner=s.block.people[id];
    const stockMarks=()=>H.objects(s).filter(o=>o.storageArt);
    const [rack,bin]=stockMarks();
    assert.equal(bin.owner,id);
    assert.equal(bin.id,id+"-materials");
    assert.equal(rack.storageArt,"side-rack-"+Math.min(6,owner.stock));
    for (const m of [rack,bin]) {
      Object.assign(s.p,{x:5.3,y:3.94,lampAngle:Math.atan2(m.y-3.94,m.x-5.3)});
      assert.ok(S.dist(s.p,m)<2.27);
      assert.equal(S.hallVisible(s,m),false,id);
      Object.assign(s.p,{x:m.x+.16,y:m.y+.1});
      assert.equal(S.hallVisible(s,m),true,id);
    }
    owner.stock=0;owner.workshop.stock={parts:2};
    assert.deepEqual(Array.from(stockMarks(),m=>m.storageArt),["side-rack-0","side-bin-4"]);
  }
});

test("a shared delivery unlocks the physical cart once, with both kinds of cargo surviving storage and relocation", () => {
  let s = opening();
  s.day = 2;
  for (const status of ["waiting", "hauling", "gone", "seized"]) {
    s.delivery.status = status;
    H.offerCart(s);
    assert.equal(s.block.cart, undefined);
  }
  // A pre-cart save which already delivered the crates earns the same loan.
  delete s.block.freight;
  s.delivery.status = "shared"; s.elapsed = 28;
  H.initialize(s);
  assert.ok(s.block.freight.partial);
  assert.equal(H.hitchCart(s), false);
  Object.assign(s.p, {x: s.block.cart.x, y: s.block.cart.y});
  assert.ok(H.hitchCart(s));
  const initial = allWood(s);
  assert.equal(H.collect(s, "east"), 2);
  H.parkCart(s);
  s.day = 3; H.dawn(s);
  s.part = "carried";
  assert.equal(H.collect(s, "west"), 0);
  assert.ok(H.hitchCart(s));
  assert.equal(s.part, "cart");
  assert.equal(H.collect(s, "east"), 2);
  assert.equal(H.collect(s, "east"), 0);
  assert.equal(s.block.haul, 0);
  H.parkCart(s);
  s = JSON.parse(JSON.stringify(s)); H.initialize(s);
  assert.equal(s.block.cart.wood, 4);
  s.base = "clinic"; s.place = "clinic";
  assert.equal(H.deposit(s), 0);
  assert.equal(H.unloadCart(s), false);
  assert.equal(s.block.freight.part, null);
  s.place = "street";
  assert.ok(H.hitchCart(s));
  Object.assign(s.p, {x: S.byId.home.door, y: 3.6});
  assert.equal(H.unloadCart(s), false);
  s.p.x = S.byId.clinic.door;
  assert.ok(H.unloadCart(s));
  assert.equal(H.unloadCart(s), false);
  assert.equal(s.part, "stored");
  assert.equal(s.partSite, "clinic");
  assert.equal(s.sites.home.stock, 3);
  assert.equal(s.sites.clinic.stock, 4);
  assert.equal(s.block.delivered, 4);
  assert.equal(s.block.freight.cart, 4);
  assert.equal(s.block.freight.part, "cart");
  assert.equal(allWood(s), initial);
});

test("the damper stays at its receiving address until collected or fitted", () => {
  let s=opening();
  G.initialize(s); V.initialize(s);
  const gate=S.gate("home"), car=V.get(s,"sedan");
  Object.assign(s.p,gate);
  Object.assign(car,gate,{wood:1,damper:true,ready:true});
  s.part="vehicle";
  assert.ok(V.unload(s,car));
  assert.equal(V.used(car),0);
  assert.equal(H.woodRoom(s),3);
  assert.ok(V.blocked(s,car,"load"));
  assert.ok(G.hasDamper(s,s.sites.home));
  assert.equal(H.takeStoredDamper(s),false);

  s=JSON.parse(JSON.stringify(s)); H.initialize(s); G.initialize(s); V.initialize(s);
  s.base=s.place="clinic";
  assert.match(G.blocked(s,s.sites.clinic,"brace",1,true),/旧公寓/);
  assert.equal(H.takeStoredDamper(s),false);
  s.place="home"; s.block.haul=1;
  assert.equal(H.takeStoredDamper(s),false);
  s.block.haul=0;
  assert.ok(H.takeStoredDamper(s));
  assert.equal(H.takeStoredDamper(s),false);
  assert.equal(s.part,"carried");
  assert.equal(s.partSite,undefined);
  assert.equal(H.woodRoom(s),0);
  s.place="clinic"; H.deposit(s);
  assert.equal(s.partSite,"clinic");
  assert.equal(s.block.freight.part,"motor");
  assert.ok(G.order(s,s.sites.clinic,"brace",1,true));
  assert.equal(s.part,"used"); assert.equal(s.partSite,undefined);
  assert.equal(G.order(s,s.sites.clinic,"brace",1,true),false);
  assert.equal(H.takeStoredDamper(s),false);
});

test("time away from a guarded warehouse and undelivered freight do not count in the daylight receipt", () => {
  const s = opening();
  s.place = "garage";
  advance(s, 2);
  const away = s.block.freight.vacant;
  assert.ok(Math.abs(away - 2) < 0.001);
  s.recruited = true;
  H.assign(s, true);
  advance(s, 8);
  assert.ok(H.onPost(s));
  const guardedAt = s.block.freight.vacant;
  assert.ok(guardedAt > away);
  advance(s, 3);
  assert.equal(s.block.freight.vacant, guardedAt);
  s.phase = "night"; s.elapsed = 0; H.dusk(s);
  advance(s, 1);
  const night = s.block.history.at(-1);
  assert.equal(night.freight.vacant, guardedAt);
  assert.equal(night.freight.cart, 0);
  s.day = 2; s.phase = "day"; H.dawn(s);
  assert.equal(s.block.freight.vacant, 0);
  assert.equal(night.freight.vacant, guardedAt);
});

test("siren deliveries count only unloaded goods at the receiving house", () => {
  const s=opening(); G.initialize(s); V.initialize(s);
  s.block.freight.foot=2; s.phase="night"; s.elapsed=0; H.dusk(s);
  const watch=s.block.history.at(-1), car=V.get(s,"sedan"), gate=S.gate("home");
  Object.assign(car,gate,{wood:1,damper:true,ready:true}); s.part="vehicle";
  assert.equal(H.deliveredTimber(watch,"player"),2);
  Object.assign(s.p,gate);
  assert.ok(V.unload(s,car)); assert.equal(V.unload(s,car),"");
  assert.equal(H.deliveredTimber(watch,"player"),3);
  assert.equal(watch.freight.motor,0); assert.equal(watch.freight.part,null);
  assert.equal(watch.nightLoads[0].carrier,"小轿车"); assert.equal(watch.nightLoads[0].damper,true);
  assert.ok(G.order(s,s.sites.home,"brace",1,true));
  assert.equal(watch.nightLoads.length,1);
  s.base=s.place="clinic"; s.block.haul=2; H.deposit(s);
  assert.equal(watch.nightLoads.at(-1).site,"clinic");
  assert.equal(H.deliveredTimber(watch,"player"),3);
  delete watch.nightLoads;
  assert.equal(H.deliveredTimber(watch,"player"),2);
  s.block.haul=1; H.deposit(s);
  assert.equal(watch.partialNightLoads,true);
  H.closeWatch(s); H.noteFreight(s,"player","foot",1);
  assert.equal(watch.nightLoads.length,1);
});

test("a load belongs to precisely one pile, carrier or physical store, including after a save or interception", () => {
  let s = opening();
  const total = allWood(s);
  advance(s, 14);
  const qiao = s.block.people.qiao;
  assert.ok(H.away(qiao));
  s.block.piles.west = 1;
  const finiteTotal = total - 14;
  assert.equal(H.collect(s, "west"), 1);
  assert.equal(H.collect(s, "west"), 0);
  s.place = "annex"; s.block.inside = "qiao";
  assert.equal(H.collect(s), 2);
  assert.equal(H.collect(s), 0);
  assert.equal(allWood(s), finiteTotal);
  s = JSON.parse(JSON.stringify(s)); H.initialize(s);
  H.leaveRoom(s, true);
  assert.equal(s.block.people.qiao.stock, 5);
  assert.equal(s.block.haul, 1);
  assert.equal(s.block.stolen, 0);
  s.place = "clinic";
  assert.equal(H.deposit(s), 0);
  s.base = "clinic";
  assert.equal(H.deposit(s), 1);
  assert.equal(H.deposit(s), 0);
  assert.equal(s.sites.home.stock, 3);
  assert.equal(s.sites.clinic.stock, 1);
  assert.equal(allWood(s), finiteTotal);
});

test("all four residents carry public goods home; an empty player house can be raided and the raid can be interrupted", () => {
  const atHome = opening();
  advance(atHome, 134);
  assert.equal(atHome.block.lost, 0);
  for (const a of Object.values(atHome.block.people)) {
    assert.equal(a.mode, "home");
    assert.equal(a.carriedHome, 2);
    assert.equal(a.stock, H.homes[a.id].stock + 2);
  }
  const s = opening(), total = allWood(s);
  s.place = "garage"; advance(s, 43);
  assert.equal(s.block.people.du.mode, "taking");
  assert.equal(s.sites.home.stock, 3);
  const moved = JSON.parse(JSON.stringify(s));
  moved.base = "clinic";
  advance(moved, 12);
  assert.equal(moved.block.lost, 0);
  const caught = JSON.parse(JSON.stringify(s));
  caught.place = "home"; advance(caught, 15);
  assert.equal(caught.block.lost, 0);
  advance(s, 7);
  assert.equal(s.block.people.du.pack, 2);
  assert.equal(s.sites.home.stock, 1);
  advance(s, 84);
  assert.equal(s.block.lost, 2);
  assert.equal(s.block.people.du.stock, H.homes.du.stock + 4);
  assert.equal(allWood(s), total);
});

test("five separate gates use their own stock, spent wood is recorded once across reload", () => {
  let s = opening();
  advance(s, 134);
  s.block.people.qiao.stock = 3;
  s.elapsed = 0; s.phase = "night"; H.dusk(s);
  assert.equal(Object.keys(s.block.history[0].gates).length, 5);
  assert.ok(H.absorb(s, "player"));
  advance(s, 19);
  const reloaded = JSON.parse(JSON.stringify(s)); H.initialize(reloaded);
  advance(s, 24); H.closeWatch(s);
  advance(reloaded, 24); H.closeWatch(reloaded); H.closeWatch(reloaded);
  assert.equal(JSON.stringify(s.block.history), JSON.stringify(reloaded.block.history));
  const gates = s.block.history[0].gates;
  assert.equal(gates.player.spent, 1);
  assert.equal(gates.player.endStock, 2);
  assert.equal(gates.qiao.spent, 3);
  assert.equal(gates.qiao.tier, 2);
  assert.equal(gates.man.tier, 2);
  assert.equal(gates.qiao.endHp, gates.qiao.hp - 8);
  assert.equal(gates.lan.endHp, H.homes.lan.hp);
});

test("each side door and both piles connect to all possible player bases and the private shelf is reachable", () => {
  const s = opening();
  const doors = H.objects(s).filter(o => ["side","pile","materials"].includes(o.type));
  assert.equal(doors.length, 7);
  for (const b of S.buildings) for (const o of doors) {
    assert.ok(S.walkable("street", o.x, o.y));
    const path = S.path("street", { x: b.door, y: 3.67 }, o);
    assert.ok(path.length && S.dist(path.at(-1), o) < 0.01);
  }
  s.block.inside = "qiao"; s.place = "annex";
  const [shelf, exit, bin] = H.objects(s);
  assert.ok(S.path("annex", exit, shelf).length);
  assert.ok(S.walkable("annex",bin.x,bin.y));
  assert.ok(S.path("annex",exit,bin).length);
  assert.deepEqual(Array.from(H.objects(s), o=>o.type), ["shelf","exit","materials"]);
  s.block.inside="du";
  const shed=H.objects(s);
  assert.deepEqual(Array.from(shed,o=>o.id),["shelf","exit","du-materials"]);
  assert.ok(S.path("annex",exit,shed[2]).length);
});

test("a recruited keeper must reach the door, stops a raid once and misses her own scheduled search", () => {
  const s = opening(), originalWood = allWood(s);
  assert.equal(H.assign(s, true), false);
  s.place = "garage";
  s.recruited = true;
  assert.ok(H.assign(s, true));
  assert.equal(H.assign(s, true), false);
  advance(s, 0.4);
  assert.equal(H.onPost(s), false);
  advance(s, 4);
  assert.ok(H.onPost(s));
  advance(s, 50);
  assert.equal(s.block.lastGuardStop.resident, "du");
  assert.equal(s.block.lost, 0);
  assert.equal(s.sites.home.stock, 3);
  assert.equal(s.block.people.lan.trips, 1);
  assert.ok(H.assign(s, false));
  assert.equal(H.onPost(s), false);
  advance(s, 80);
  assert.equal(s.block.people.lan.mode, "home");
  assert.equal(s.block.people.lan.gathered, 1);
  assert.equal(allWood(s), originalWood);
  s.phase = "night"; s.elapsed = 0; H.dusk(s);
  assert.equal(s.block.history[0].guardStopped, "du");
  assert.equal(H.assign(s, true), false);
});

test("loads survive dispatch and reload, relocation requires a new walk and dusk sends the keeper home", () => {
  let s = opening();
  const wood = allWood(s);
  delete s.block.post; delete s.block.lastGuardStop;
  H.initialize(s);
  assert.equal(s.block.post, null);
  s.recruited = true;
  const lan = s.block.people.lan, home = H.entrance("lan");
  Object.assign(lan, { x: 11.75, y: 7.05, pack: 1, mode: "returning" });
  lan.path = S.path("street", lan, home);
  s.block.piles.east--;
  assert.ok(H.assign(s, true));
  advance(s, 0.8);
  assert.equal(lan.pack, 1);
  assert.equal(lan.mode, "returning");
  const loaded = JSON.parse(JSON.stringify(s)); H.initialize(loaded);
  advance(s, 15); advance(loaded, 15);
  assert.deepEqual(JSON.parse(JSON.stringify(s.block)), JSON.parse(JSON.stringify(loaded.block)));
  s = loaded;
  assert.ok(H.onPost(s));
  assert.equal(s.block.people.lan.stock, H.homes.lan.stock + 1);
  s.base = "garage";
  const start = { x: s.block.people.lan.x, y: s.block.people.lan.y };
  assert.ok(H.assign(s, true));
  assert.equal(S.dist(start, s.block.people.lan), 0);
  assert.equal(H.onPost(s), false);
  advance(s, 12);
  assert.ok(H.onPost(s));
  s.phase = "night"; s.elapsed = 0; H.dusk(s);
  assert.equal(s.block.post, null);
  assert.equal(s.block.people.lan.mode, "returning");
  advance(s, 12);
  assert.equal(s.block.people.lan.mode, "home");
  const spent = Object.values(s.block.history[0].gates).reduce((n,g) => n + g.spent, 0);
  assert.equal(allWood(s) + spent, wood);
});

test("ordering a keeper during a raid cannot recover cargo already carried away", () => {
  const s = opening();
  s.place = "garage"; s.recruited = true; s.elapsed = 45; s.block.attempted = true;
  Object.assign(s.block.people.du, { x: S.byId.home.door, y: 3.74, mode: "taking", raidBase: "home", wait: 0.25 });
  H.assign(s, true);
  advance(s, 0.4);
  assert.equal(s.sites.home.stock, 1);
  assert.equal(s.block.people.du.pack, 2);
  advance(s, 10);
  assert.ok(H.onPost(s));
  assert.equal(s.block.lastGuardStop, null);
  assert.equal(s.block.lost, 2);
});

test("a tin opens a side door only after its owner walks away; the return can reclaim just this visit's haul", () => {
  const s = opening(), total = allWood(s), joe = s.block.people.qiao;
  const heard = H.investigate(s, { x: 11.2, y: 5.8 });
  assert.deepEqual(Array.from(heard, a => a.id), ["du", "qiao"]);
  assert.equal(joe.inquiry.resume.mode, "home");
  assert.equal(H.away(joe), false);
  advance(s, 1.5);
  assert.ok(H.away(joe));
  s.block.piles.west--; s.block.haul = 1;
  s.place = "annex"; s.block.inside = "qiao";
  assert.equal(H.collect(s), 2);
  const notices = [];
  for (let i = 0; i < 300 && !H.headingHome(joe); i++) {
    s.elapsed += 0.04;
    H.tick(s, 0.04, msg => notices.push(msg));
  }
  assert.ok(notices.some(msg => msg.includes("老乔正在折返")));
  assert.ok(H.away(joe));
  const restored = JSON.parse(JSON.stringify(s)); H.initialize(restored);
  advance(restored, 2.8); advance(s, 2.8);
  assert.deepEqual(JSON.parse(JSON.stringify(s.block)), JSON.parse(JSON.stringify(restored.block)));
  assert.equal(H.away(joe), false);
  assert.equal(H.collect(s), 0);
  assert.equal(H.leaveRoom(s, true), "qiao");
  assert.equal(H.leaveRoom(s, true), null);
  assert.equal(s.block.haul, 1);
  assert.equal(s.block.stolen, 0);
  assert.equal(joe.stock, H.homes.qiao.stock);
  assert.equal(allWood(s), total);
});

test("redirecting a second tin preserves the interrupted search and credits the resident's delivery only at home", () => {
  const s = opening(), joe = s.block.people.qiao, startWood = allWood(s);
  const pile = H.piles.east;
  Object.assign(joe, { mode: "search", trips: 1, source: "east", wait: 2.5, x: pile.x, y: pile.y });
  H.investigate(s, { x: 12.8, y: 5.4 }); advance(s, 1);
  H.investigate(s, { x: 11.4, y: 5.8 });
  assert.equal(joe.inquiry.resume.mode, "search");
  assert.equal(joe.inquiry.resume.x, pile.x);
  let steps = 0;
  while (joe.inquiry && steps++ < 400) advance(s, 0.04);
  assert.equal(joe.mode, "search");
  assert.equal(joe.wait, 2.5);
  assert.equal(joe.pack, 0);
  advance(s, 2.6);
  assert.equal(joe.pack, 1);
  assert.equal(s.block.freight.neighbors.qiao, undefined);
  advance(s, 7);
  assert.equal(joe.pack, 0);
  assert.equal(joe.stock, H.homes.qiao.stock + 1);
  assert.equal(s.block.freight.neighbors.qiao, 1);
  assert.equal(allWood(s), startWood);
});

test("a keeper who checks a tin leaves the post physically, and dusk recalls the entire street", () => {
  const s = opening(); s.recruited = true;
  H.assign(s, true); advance(s, 4);
  assert.ok(H.onPost(s));
  H.investigate(s, { x: 5.12, y: 6.4 });
  assert.ok(H.onPost(s));
  advance(s, 2);
  assert.equal(H.onPost(s), false);
  const lan = s.block.people.lan, before = { x: lan.x, y: lan.y };
  s.phase = "night"; s.elapsed = 0; H.dusk(s);
  assert.equal(lan.mode, "returning");
  assert.equal(S.dist(lan, before), 0);
  assert.ok(Object.values(s.block.people).every(a => !a.inquiry));
  assert.equal(H.investigate(s, before).length, 0);
  advance(s, 14);
  assert.ok(Object.values(s.block.people).every(a => a.mode === "home"));
  const legacy = opening(); legacy.elapsed = 60; delete legacy.block.freight.neighbors;
  H.initialize(legacy);
  assert.equal(legacy.block.freight.neighbors, undefined);
  H.dawn(legacy);
  assert.equal(Object.keys(legacy.block.freight.neighbors).length, 0);
});

test("stealing from Joe's bin costs him another actual trip before his first door, while both players bank the same materials", () => {
  const results=["private","public"].map(route=>{
    const s=opening(),b=s.block,q=b.people.qiao;
    advance(s,13);
    assert.ok(H.away(q));
    if (route==="private") { s.place="annex"; b.inside="qiao"; }
    const goods=H.collectMaterials(s,route==="private"?H.bin.id:H.yard.id);
    assert.equal(goods.wood,1); assert.equal(goods.metal,1);
    if (route==="private") H.leaveRoom(s);
    else assert.equal(q.workshop.stock.wood,1);
    assert.equal(s.bag.wood,2); assert.equal(s.bag.metal,1);
    s.place=s.base; H.deposit(s); H.deposit(s);
    assert.equal(s.bag.wood,2); assert.equal(s.bag.metal,1);
    assert.equal(s.sites.home.materials.wood,1); assert.equal(s.sites.home.materials.metal,1);
    advance(s,115);
    const door=b.events.find(e=>e.kind==="door" && e.owner==="qiao" && e.tier===2);
    assert.ok(door && q.levels.door>=2);
    const trips=b.events.filter(e=>e.kind==="joeDelivery" && e.seconds<door.seconds);
    for(const k of ["wood","metal","parts"]) {
      const spent=b.events.filter(e=>e.kind==="joeOrder" || e.kind==="manOrder").reduce((v,e)=>v+(e.goods[k]||0),0);
      const held=[q,b.people.man].reduce((n,a)=>n+(a.workshop.stock[k]||0)+(a.workshop.load[k]||0),0);
      assert.equal(spent+held+(b.yard[k]||0)+(s.sites.home.materials[k]||0),({wood:6,metal:4,parts:0})[k]);
    }
    return {at:door.seconds,trips:trips.length};
  });
  assert.equal(results[0].trips,2); assert.equal(results[1].trips,1);
  assert.ok(results[0].at>results[1].at+10);
});

test("a caught visitor only returns this visit's materials, including after reloading the side room", () => {
  let s=opening(); const b=s.block;
  b.yard={metal:1};
  assert.equal(H.collectMaterials(s,H.yard.id).metal,1);
  advance(s,14); s.place="annex"; b.inside="qiao";
  assert.equal(H.collectMaterials(s,H.bin.id).metal,1);
  assert.equal(H.materialCount(b.materialBag),2);
  const inRoom=JSON.parse(JSON.stringify(s)); H.initialize(inRoom); s=inRoom;
  H.leaveRoom(s,true);
  assert.equal(s.block.materialBag.metal,1); assert.equal(s.block.people.qiao.workshop.stock.metal,1);
  assert.equal(s.block.events.filter(e=>e.kind==="materialsCaught").length,1);
  assert.equal(H.leaveRoom(s,true),null);
  s.place=s.base; H.deposit(s);
  assert.equal(s.bag.metal,1); assert.equal(s.sites.home.materials.metal,1);
  assert.equal(s.block.people.qiao.stock,H.homes.qiao.stock);
});

test("Joe pays once, works only at his door, and can finish a saved fitting during the watch", () => {
  const s=opening(),q=s.block.people.qiao;
  q.workshop.stock.wood=2;
  q.hp-=12;
  advance(s,1);
  assert.equal(q.workshop.job.tier,2); assert.equal(q.levels.door,1);
  const left=q.workshop.job.left;
  assert.ok(left>0); assert.equal(q.workshop.stock.wood,0); assert.equal(q.workshop.stock.metal,0);
  s.place="street";
  assert.ok(H.investigate(s,{x:q.x-2,y:4}).some(a=>a.id==="qiao"));
  advance(s,2); assert.equal(q.workshop.job.left,left);
  const restored=JSON.parse(JSON.stringify(s)); H.initialize(restored);
  restored.phase="night";restored.elapsed=0; H.dusk(restored);
  advance(restored,17); H.closeWatch(restored); H.closeWatch(restored);
  const r=restored.block.people.qiao, row=restored.block.history.at(-1).gates.qiao;
  assert.equal(row.tier,1);assert.equal(row.endTier,2);assert.equal(row.endMax,104);
  assert.equal(r.hp,92); assert.equal(r.workshop.job,null);
  assert.equal(restored.block.events.filter(e=>e.kind==="joeOrder").length,1);
  assert.equal(restored.block.events.filter(e=>e.kind==="door").length,1);
});

test("a legacy gate keeps its damage and closed watches, and the yard receives one shipment per morning", () => {
  const s=opening(), b=s.block, q=b.people.qiao;
  delete q.workshop;delete q.levels;delete q.max;delete b.yard;delete b.yardDay;
  delete b.materialBag;delete b.materialsHere;
  q.hp=62; b.history=[{day:1,closed:true,gates:{qiao:{endHp:62}}}];s.day=2;
  H.initialize(s);
  assert.equal(q.hp,62);assert.equal(q.max,88);assert.equal(q.levels.door,1);
  assert.equal(b.history[0].gates.qiao.tier,undefined);
  assert.equal(b.yard.parts,1);H.initialize(s);H.dawn(s);assert.equal(b.yard.parts,1);
  s.day=3; H.dawn(s); H.initialize(s); assert.equal(b.yard.parts,3);
});

test("Joe can fit all four upgrades in order and stops spending at level five", () => {
  const s=opening(),q=s.block.people.qiao;
  s.place=s.base;
  q.hp-=7;
  q.workshop.stock={wood:9,metal:9,parts:4};
  advance(s,36);
  assert.deepEqual(Array.from(s.block.events.filter(e=>e.kind==="door"), e=>e.tier),[2,3,4,5]);
  assert.equal(q.max,H.homes.qiao.hp+84); assert.equal(q.hp,q.max-7);
  assert.equal(q.workshop.stock.wood,1);assert.equal(q.workshop.stock.metal,1);assert.equal(q.workshop.stock.parts,1);
  assert.equal(q.workshop.job,null);
  advance(s,44);
  assert.equal(s.block.events.filter(e=>e.kind==="joeOrder").length,4);
});

test("choosing two matching materials respects bag space and transfers only that kind", () => {
  const s=opening(), b=s.block;
  b.yard={wood:4,metal:3,parts:1};
  const chosen={metal:2};
  assert.deepEqual({...H.materialOffer(s,H.yard.id,chosen)},{metal:2});
  assert.deepEqual({...b.yard},{wood:4,metal:3,parts:1});
  assert.deepEqual({...H.collectMaterials(s,H.yard.id,chosen)},{metal:2});
  assert.deepEqual({...b.yard},{wood:4,metal:1,parts:1});
  assert.equal(H.bagSpace(s),0);
  assert.equal(H.materialCount(H.collectMaterials(s,H.yard.id,{wood:1})),0);
  s.place=s.base;H.deposit(s);assert.equal(s.bag.metal,1);assert.equal(s.sites.home.materials.metal,2);
  s.place="street";H.collectMaterials(s,H.yard.id,{parts:1});
  assert.deepEqual({...H.collectMaterials(s,H.yard.id,{wood:2})},{wood:1});
});

test("an emptied selection does not substitute timber, and a captured private load is restored by kind", () => {
  const s=opening(),b=s.block;
  b.yard={wood:3,metal:2,parts:1};
  const request={metal:1,parts:1};
  assert.equal(H.materialCount(H.materialOffer(s,H.yard.id,request)),2);
  b.yard.parts=0;
  assert.deepEqual({...H.collectMaterials(s,H.yard.id,request)},{metal:1});
  assert.equal(b.yard.wood,3);
  assert.equal(H.materialCount(H.collectMaterials(s,H.yard.id,{parts:2})),0);
  assert.equal(H.materialCount(H.collectMaterials(s,H.yard.id,{})),0);
  assert.equal(H.materialCount(H.collectMaterials(s,H.yard.id,{metal:-1})),0);
  advance(s,15);s.place="annex";b.inside="qiao";
  b.people.qiao.workshop.stock={metal:2,wood:3,parts:1};
  assert.deepEqual({...H.collectMaterials(s,H.bin.id,{parts:1})},{parts:1});
  H.leaveRoom(s,true);
  assert.equal(b.materialBag.metal,1);assert.equal(b.materialBag.parts,0);
  assert.deepEqual({...b.people.qiao.workshop.stock},{metal:2,wood:3,parts:1});
});

test("door suggestions count banked and carried stock, and plan beyond an already-paid local door", () => {
  const s=opening();G.initialize(s);const site=s.sites.home;
  assert.deepEqual({...H.playerDoorPlan(s).need},{});
  assert.ok(G.order(s,site,"door",2,true));assert.equal(s.bag.wood,0);
  s.block.materialBag={metal:1};
  const plan=H.playerDoorPlan(s);
  assert.equal(plan.tier,3);assert.deepEqual({...plan.need},{wood:2,metal:1});
  assert.deepEqual({...H.materialOffer(s,H.yard.id,plan.need)},{metal:1});
  site.queue=[];site.levels.door=5;
  assert.deepEqual({...H.playerDoorPlan(s).need},{});
  s.base="clinic";assert.equal(H.playerDoorPlan(s).tier,2);
});

test("the player's door box stays at its address and the workbench spends only accessible materials", () => {
  const s=opening(); G.initialize(s);
  const home=s.sites.home, clinic=s.sites.clinic;
  s.bag.parts=2;
  assert.equal(H.moveMaterials(s,true),false);
  s.place="home"; assert.ok(H.moveMaterials(s,true));
  assert.deepEqual({...home.materials},{wood:2,metal:1,parts:2});
  assert.equal(s.bag.parts,0); assert.equal(s.bag.food,1);
  s.bag.wood=1;
  s.base=s.place="clinic";
  assert.equal(G.blocked(s,clinic,"door",2,true),"材料不足");
  assert.equal(H.moveMaterials(s,false),false);
  s.base=s.place="home";
  assert.ok(G.order(s,home,"door",2,true));
  assert.equal(home.materials.wood,0); assert.equal(s.bag.wood,1);
  assert.ok(H.moveMaterials(s,false)); assert.equal(s.bag.parts,2);
  assert.equal(H.moveMaterials(s,false),false);
  delete home.materials; delete s.block.people.man.workshop; delete s.block.people.man.levels; delete s.block.people.man.max;
  const hp=s.block.people.man.hp=49;
  H.initialize(s); H.initialize(s);
  assert.deepEqual({...home.materials},{}); assert.equal(s.bag.parts,2);
  assert.equal(s.block.people.man.hp,hp); assert.equal(s.block.people.man.levels.door,1);
});

function manRaid() {
  const s=opening(); G.initialize(s);
  s.day=2; s.elapsed=34; s.place="garage"; s.delivery.status="gone";
  s.block.absent=7;
  const a=s.block.people.man;
  a.levels.door=3; a.workshop.stock={wood:1,metal:2}; a.trips=2;
  s.sites.home.materials={wood:5,metal:7,parts:3};
  return s;
}
function untilState(s,predicate) {
  for(let i=0;i<500 && !predicate(s);i++) advance(s,0.04);
  assert.ok(predicate(s));
}
test("Man only takes the next recipe's missing pieces, carries them through a reload, then pays at her own door", () => {
  let s=manRaid();
  untilState(s,s=>s.block.people.man.mode==="taking");
  assert.equal(s.sites.home.materials.parts,3);
  untilState(s,s=>s.block.people.man.mode==="returning");
  let a=s.block.people.man;
  assert.deepEqual({...a.workshop.load},{parts:1,wood:1});
  assert.deepEqual({...s.sites.home.materials},{wood:4,metal:7,parts:2});
  assert.deepEqual({...a.workshop.stock},{wood:1,metal:2}); assert.equal(a.workshop.job,null);
  s=JSON.parse(JSON.stringify(s)); H.initialize(s);
  s.base="clinic"; s.sites.clinic.materials={parts:2};
  untilState(s,s=>s.block.people.man.mode==="home");
  a=s.block.people.man;
  assert.ok(S.dist(a,H.entrance("man"))<0.01);
  assert.deepEqual({...a.workshop.load},{}); assert.equal(a.workshop.stock.parts,1);
  assert.equal(a.workshop.job,null);
  const delivery=s.block.events.find(e=>e.kind==="manDelivery");
  assert.equal(delivery.source,"home"); assert.equal(delivery.goods.parts,1);
  advance(s,0.04); assert.equal(a.workshop.job.tier,4);
  assert.equal(a.workshop.stock.parts,0); assert.equal(a.levels.door,3);
  s.phase="night"; s.elapsed=0; H.dusk(s); advance(s,12);
  assert.equal(a.levels.door,4);
  for(const kind of ["manDelivery","manOrder","manTheft"]) assert.equal(s.block.events.filter(e=>e.kind===kind).length,1);
  assert.equal(s.sites.clinic.materials.parts,2);
});

test("Man checks the actual box after searching and leaves loose pockets, surplus, and support timber alone", () => {
  for(const wood of [0,1]){
    const s=manRaid(),a=s.block.people.man; s.bag.parts=4;
    untilState(s,s=>s.block.people.man.mode==="taking");
    s.sites.home.materials={metal:9,wood};
    const stock=s.sites.home.stock;
    untilState(s,s=>s.block.people.man.mode==="returning");
    assert.deepEqual({...a.workshop.load},wood ? {wood:1} : {});
    assert.equal(s.sites.home.materials.metal,9); assert.equal(s.sites.home.materials.wood,0);
    assert.equal(s.bag.parts,4); assert.equal(s.sites.home.stock,stock);
    assert.equal(s.block.events.filter(e=>e.kind==="manTheft").length,wood);
  }
});

test("Lan at the actual post turns Man away; a later trip must collect the replacement from the public yard", () => {
  const s=manRaid(); s.recruited=true;
  const b=s.block,a=b.people.man,mats={...s.sites.home.materials};
  s.elapsed=12; assert.ok(H.assign(s,true)); untilState(s,H.onPost);
  s.elapsed=34; b.absent=7; a.workshop.nextTrip=42;
  untilState(s,s=>s.block.lastGuardStop?.resident==="man");
  assert.deepEqual({...s.sites.home.materials},mats); assert.equal(H.materialCount(a.workshop.load),0);
  assert.equal(b.events.some(e=>e.kind==="manTheft"),false);
  b.yard={wood:3,metal:3,parts:2};
  advance(s,48);
  assert.ok(b.events.some(e=>e.kind==="manDelivery" && e.source==="yard" && e.goods.parts===1));
  assert.equal(a.levels.door,4);
});

test("each resident's side bin returns only the materials taken at that address", () => {
  let s=manRaid();s.place="annex";s.block.inside="man";
  const a=s.block.people.man,joe=s.block.people.qiao;
  a.mode="going";a.x=6;a.y=7;a.workshop.stock={parts:1,wood:2};
  const before={...joe.workshop.stock};s.block.materialBag={metal:1};
  assert.equal(H.materialCount(H.collectMaterials(s,H.bin.id)),0);
  const box=H.objects(s).find(o=>o.owner==="man");
  assert.ok(S.path("annex",{x:2.24,y:4.91},box).length);
  assert.deepEqual({...H.collectMaterials(s,box.id,{parts:1})},{parts:1});
  s=JSON.parse(JSON.stringify(s));H.initialize(s);
  H.leaveRoom(s,true);
  assert.equal(s.block.materialBag.metal,1);assert.equal(s.block.materialBag.parts,0);
  assert.equal(s.block.people.man.workshop.stock.parts,1);
  assert.deepEqual({...s.block.people.qiao.workshop.stock},before);
  assert.equal(s.block.events.find(e=>e.kind==="materialsCaught").owner,"man");
});

function startShift(s) {
  s.place=s.base; s.recruited=true;
  assert.ok(H.assign(s,true));
  untilState(s,H.onPost);
}
test("watch pay changes hands only at the active post; a full load stays with Lan until a saved return finishes", () => {
  let s=opening(); s.recruited=true; s.place=s.base;
  const site=s.sites.home; site.materials={wood:1,metal:2};
  const wood=allWood(s), pocket={...s.bag};
  assert.equal(H.payGuard(s,"wood"),false);
  H.assign(s,true); assert.equal(H.payGuard(s,"wood"),false);
  untilState(s,H.onPost);
  s.place="garage"; assert.equal(H.payGuard(s,"wood"),false);
  s.place="home";
  assert.equal(H.payGuard(s,"parts"),false); assert.equal(H.payGuard(s,"food"),false);
  assert.ok(H.payGuard(s,"timber")); assert.ok(H.payGuard(s,"wood"));
  assert.equal(H.payGuard(s,"metal"),false); assert.deepEqual({...s.bag},pocket);
  let a=s.block.people.lan;
  assert.deepEqual({...H.payCargo(a)},{wood:1,timber:1});
  assert.equal(site.stock,2); assert.equal(site.materials.wood,0); assert.equal(site.materials.metal,2);
  advance(s,5); assert.equal(a.mode,"onPost"); assert.equal(a.stock,H.homes.lan.stock);
  assert.equal(a.workshop.stock.wood,1); assert.equal(a.workshop.job,null); assert.equal(allWood(s),wood);
  assert.ok(H.assign(s,false)); advance(s,0.32);
  assert.equal(s.block.events.filter(e=>e.kind==="guardPayHome").length,0);
  s=JSON.parse(JSON.stringify(s)); H.initialize(s); a=s.block.people.lan;
  untilState(s,s=>s.block.people.lan.mode==="home");
  assert.ok(S.dist(a,H.entrance("lan"))<0.01); assert.deepEqual({...H.payCargo(a)},{});
  assert.equal(a.stock,H.homes.lan.stock+1); assert.equal(a.workshop.stock.wood,2); assert.equal(a.workshop.job,null);
  assert.equal(s.block.freight.neighbors.lan,1); assert.equal(allWood(s),wood);
  advance(s,7); assert.equal(a.levels.door,2); assert.equal(a.max,96); assert.equal(a.hp,96);
  const delivery=s.block.events.find(e=>e.kind==="guardPayHome");
  assert.equal(delivery.site,"home"); assert.deepEqual({...delivery.cargo},{wood:1,timber:1});
  assert.ok(s.block.events.find(e=>e.kind==="lanOrder").seconds>delivery.seconds);
  H.initialize(s); advance(s,1);
  assert.equal(s.block.events.filter(e=>e.kind==="guardPayHome").length,1);
  assert.equal(s.block.events.filter(e=>e.kind==="guardPay").length,2);
});
test("pay held at dusk reaches the clinic during the watch, with the upgrade credited to that night's closing tier", () => {
  const s=opening(),lan=s.block.people.lan;
  startShift(s); s.sites.home.materials={wood:2}; H.payGuard(s,"wood");
  s.phase="night"; s.elapsed=0; H.dusk(s);
  const watch=s.block.history.at(-1);
  assert.equal(lan.mode,"returning"); assert.equal(watch.gates.lan.tier,1);
  assert.equal(H.payGuard(s,"wood"),false); assert.equal(lan.workshop.stock.wood,1);
  advance(s,13); H.closeWatch(s);
  assert.equal(watch.gates.lan.endTier,2); assert.equal(watch.gates.lan.endMax,96);
  const receipt=s.block.events.find(e=>e.kind==="guardPayHome");
  assert.equal(receipt.phase,"night"); assert.ok(receipt.seconds>0);
  assert.ok(s.block.events.find(e=>e.kind==="lanOrder").seconds>receipt.seconds);
});
test("a reassigned keeper first delivers paid materials to her own clinic; they cannot be taken from an empty side bin", () => {
  const s=opening(),a=s.block.people.lan;
  startShift(s); s.sites.home.materials={parts:2}; assert.ok(H.payGuard(s,"parts"));
  s.place="annex"; s.block.inside="lan";
  assert.equal(H.materialCount(H.collectMaterials(s,H.bins.lan.id,{parts:1})),0);
  H.leaveRoom(s); s.place=s.base="garage"; s.sites.garage.materials={parts:2};
  assert.ok(H.assign(s,true)); assert.equal(a.mode,"returning");
  assert.equal(H.payGuard(s,"parts"),false);
  untilState(s,s=>s.block.people.lan.mode==="toPost");
  assert.equal(a.workshop.stock.parts,1); assert.equal(a.workshop.load.parts,undefined);
  assert.equal(s.sites.garage.materials.parts,2); assert.equal(s.sites.home.materials.parts,1);
  assert.equal(s.block.events.find(e=>e.kind==="guardPayHome").site,"home");
  untilState(s,H.onPost); assert.ok(H.payGuard(s,"parts"));
  assert.equal(a.payFrom,"garage");
});
test("off duty Lan fetches only the missing door material and delivers her public load before accepting a post", () => {
  const s=opening(),b=s.block,a=b.people.lan;
  s.place=s.base; s.recruited=true; s.elapsed=40;
  b.yard={wood:1,metal:2}; a.trips=2; a.workshop.nextTrip=0;
  b.people.qiao.workshop.nextTrip=150; b.people.man.workshop.nextTrip=150;
  untilState(s,s=>s.block.people.lan.mode==="returning" && s.block.people.lan.workshop.load.wood===1);
  assert.equal(b.yard.wood,0); assert.equal(b.yard.metal,2); assert.equal(a.workshop.stock.wood,1);
  assert.ok(H.assign(s,true)); assert.equal(a.mode,"returning"); assert.equal(H.payGuard(s,"wood"),false);
  untilState(s,H.onPost); assert.equal(a.workshop.stock.wood,2); assert.deepEqual({...H.payCargo(a)},{});
  assert.equal(b.events.find(e=>e.kind==="lanDelivery").source,"yard");
  H.assign(s,false); advance(s,12); assert.equal(a.levels.door,2);
  assert.equal(b.events.some(e=>e.kind==="guardPayHome"),false);
});

function atTruck(elapsed=8) {
  const s=opening();
  s.day=2; s.elapsed=elapsed; H.dawn(s);
  Object.assign(s.p,{x:S.delivery.cart.x,y:S.delivery.cart.y});
  return s;
}
function atUnloadingPoint(s) {
  Object.assign(s.p,{x:S.delivery.drop.x,y:S.delivery.drop.y});
}

test("an early contract locks both shares through 11:00 and pays once at the unloading point", () => {
  let s=atTruck(S.delivery.partialAt-1);
  const bag={...s.bag},timber=s.sites.home.stock;
  assert.ok(H.chooseTruck(s,true));
  assert.equal(s.bag.food,bag.food-1);
  assert.equal(s.bag.wood,bag.wood); assert.equal(s.block.haul,0);
  assert.equal(H.woodRoom(s),2);
  assert.equal(H.finishTruck(s),null);
  assert.equal(H.chooseTruck(s,false),false);
  s.elapsed+=2; s=JSON.parse(JSON.stringify(s)); H.initialize(s);
  atUnloadingPoint(s);
  const shares=H.finishTruck(s);
  assert.deepEqual({...shares.player},{wood:2,metal:1,timber:1});
  assert.deepEqual({...shares.du},{wood:2,metal:2,timber:1});
  assert.equal(s.bag.wood-bag.wood,2); assert.equal(s.bag.metal-bag.metal,1);
  assert.equal(s.block.haul,1); assert.equal(s.sites.home.stock,timber);
  assert.equal(s.delivery.shedPickup.point,"drop");
  assert.deepEqual({...s.block.people.du.workshop.stock},{});
  assert.equal(H.finishTruck(s),null); assert.equal(H.departTruck(s),false);
  assert.ok(s.block.cart); assert.equal(s.block.events.filter(e=>e.kind==="truckDeal").length,1);
  s.place=s.base; assert.equal(H.deposit(s),1); assert.equal(H.deposit(s),0);
  assert.equal(s.sites.home.stock,timber+1);
});

test("Du collects each sealed parcel at the dock, delivers through a saved return and spends only home stock", () => {
  let s=atTruck();
  assert.ok(H.chooseTruck(s,true)); atUnloadingPoint(s); H.finishTruck(s);
  const timber=s.block.people.du.stock;
  assert.ok(S.dist(s.block.people.du,S.delivery.drop)>1);
  advance(s,.04);
  assert.equal(s.block.people.du.mode,"toFreight");
  assert.deepEqual({...s.block.people.du.workshop.load},{});
  const events=kind=>s.block.events.filter(e=>e.kind===kind);
  for(let trip=1;trip<=3;trip++) {
    untilState(s,()=>events("duTruckPickup").length===trip);
    let a=s.block.people.du;
    assert.ok(S.dist(a,S.delivery.drop)<.12);
    assert.ok(S.dist(a,H.entrance("du"))>1);
    const cargo={...H.carriedCargo(a)};
    assert.ok(H.materialCount(cargo)>=1 && H.materialCount(cargo)<=2);
    const before={...a.workshop.stock},standing=a.stock;
    assert.equal(events("duTruckHome").length,trip-1);
    s=JSON.parse(JSON.stringify(s)); H.initialize(s); a=s.block.people.du;
    assert.deepEqual({...H.carriedCargo(a)},cargo);
    advance(s,.08); assert.deepEqual({...a.workshop.stock},before); assert.equal(a.stock,standing);
    untilState(s,()=>events("duTruckHome").length===trip);
    assert.ok(S.dist(a,H.entrance("du"))<.12);
    assert.deepEqual({...events("duTruckHome").at(-1).cargo},cargo);
    assert.deepEqual({...H.carriedCargo(a)},{});
    assert.equal(a.stock,standing+(cargo.timber||0));
    for(const k of H.materialKeys) assert.equal(a.workshop.stock[k]||0,(before[k]||0)+(cargo[k]||0));
  }
  untilState(s,s=>s.block.people.du.levels.door===2);
  const arrivals=events("duTruckHome"),order=events("duOrder")[0];
  // The second trip carries the two missing boards. Start fitting with the last piece still at the dock.
  assert.deepEqual({...arrivals[1].cargo},{wood:2});
  assert.ok(arrivals[1].seconds<order.seconds && order.seconds<arrivals[2].seconds);
  assert.equal(s.delivery.shedPickup,undefined);
  assert.equal(s.block.people.du.stock,timber+1);
  for (const k of ["wood","metal","timber"]) {
    const delivered=arrivals.reduce((sum,e)=>sum+(e.cargo[k]||0),0);
    assert.equal(delivered,events("truckDeal")[0].du[k]);
  }
  assert.equal(events("duOrder").length,1);
});

test("seizing the truck checks hands and position before payment and leaves none of the shipment for Du", () => {
  for (const [at,total] of [[8,{wood:4,metal:3,timber:2}],[S.delivery.partialAt,{wood:2,metal:1,timber:1}]]) {
    const s=atTruck(at),bag={...s.bag};
    s.block.haul=3;
    assert.equal(H.chooseTruck(s,false),false);
    s.block.haul=0; s.p.x=2;
    assert.equal(H.chooseTruck(s,false),false);
    s.p.x=S.delivery.cart.x; s.bag.food=0;
    assert.equal(H.chooseTruck(s,true),false);
    assert.ok(H.chooseTruck(s,false));
    assert.equal(s.bag.food,0); assert.equal(s.bag.wood-bag.wood,total.wood); assert.equal(s.bag.metal-bag.metal,total.metal);
    assert.equal(s.block.haul,total.timber); assert.equal(s.delivery.shedPickup,undefined); assert.equal(s.block.cart,undefined);
    const e=s.block.events.find(e=>e.kind==="truckDeal");
    assert.deepEqual({...e.player},total); assert.deepEqual({...e.du},{});
    assert.deepEqual(Array.from(s.delivery.pursuers,p=>p.resident),["qiao","du"]);
    assert.equal(H.chooseTruck(s,false),false); H.initialize(s); assert.equal(H.departTruck(s),false);
    assert.equal(s.block.events.filter(e=>e.kind==="duTruckHome").length,0);
  }
});

test("missing the cutoff leaves only Du's portion at the actual truck stop and preserves earlier contracts", () => {
  const s=atTruck(S.delivery.leavesAt);
  assert.equal(H.chooseTruck(s,true),false); assert.ok(H.departTruck(s));
  assert.deepEqual({...s.delivery.shedPickup.cargo},{wood:1,metal:1,timber:1});
  assert.equal(s.delivery.shedPickup.point,"cart");
  assert.equal(s.block.events.find(e=>e.kind==="truckDeal").outcome,"gone");
  untilState(s,s=>s.block.people.du.workshop.loadSource==="truck");
  assert.ok(S.dist(s.block.people.du,S.delivery.cart)<.12);
  s.phase="night"; s.elapsed=0; H.dusk(s);
  untilState(s,s=>s.block.events.some(e=>e.kind==="duTruckHome"));
  assert.equal(s.block.events.find(e=>e.kind==="duTruckHome").phase,"night");
  assert.equal(s.block.freight.neighbors.du||0,0);
  assert.equal(s.block.people.du.stock,H.homes.du.stock+1);

  const old=atTruck(); old.delivery.status="hauling"; old.delivery.cargo={wood:2,metal:1};
  delete old.block.people.du.workshop; delete old.block.people.du.levels;
  const hp=old.block.people.du.hp=47;
  H.initialize(old); H.initialize(old);
  assert.equal(old.block.people.du.hp,hp);
  assert.deepEqual({...old.delivery.cargo.player},{wood:2,metal:1,timber:0});
  assert.deepEqual({...old.delivery.cargo.du},{wood:2,metal:2,timber:2});
  old.elapsed=S.delivery.leavesAt; atUnloadingPoint(old);
  assert.equal(H.finishTruck(old),null);
  assert.ok(H.departTruck(old));
  assert.equal(old.block.haul,0);
  assert.deepEqual({...old.delivery.shedPickup.cargo},{wood:2,metal:2,timber:2});
  const closed=atTruck(); closed.delivery.status="shared";
  H.initialize(closed);
  assert.equal(closed.delivery.shedPickup,undefined);
  assert.equal(closed.block.events.filter(e=>e.kind==="truckDeal").length,0);
});

test("after an interception Du can replace missing materials from the public rack and fit the same door", () => {
  const s=atTruck(),du=s.block.people.du;
  assert.ok(H.chooseTruck(s,false));
  // The player reaches home and the pursuit ends. Only Du has a trip scheduled before dusk.
  s.delivery.pursuers=[]; s.place=s.base; s.elapsed=74;
  for(const a of Object.values(s.block.people)) {
    a.trips=2; a.workshop.nextTrip=135;
  }
  du.workshop.nextTrip=s.elapsed;
  s.block.yard={wood:2,metal:1};
  untilState(s,()=>du.workshop.loadSource==="yard");
  assert.deepEqual({...du.workshop.stock},{});
  assert.deepEqual({...H.materialStock(s,"du-materials")},{});
  untilState(s,()=>s.block.events.some(e=>e.kind==="duDelivery"));
  advance(s,40);
  assert.equal(du.levels.door,2);
  assert.equal(s.block.events.filter(e=>e.kind==="duTruckHome").length,0);
  const trips=s.block.events.filter(e=>e.kind==="duDelivery");
  assert.equal(trips.length,2); assert.ok(trips.every(e=>e.source==="yard"));
  assert.equal(H.materialCount(s.block.yard),0);
  assert.equal(H.materialCount(du.workshop.stock),0);
  assert.equal(du.stock,H.homes.du.stock);
});

function shedShortOfWood() {
  const s=opening(); G.initialize(s);
  s.day=3; s.elapsed=40; s.place="garage"; s.delivery.status="seized";
  H.dawn(s); s.block.attempted=true; s.block.yard={};
  for (const a of Object.values(s.block.people)) { a.trips=2; a.workshop.nextTrip=135; }
  s.block.people.du.workshop.stock={wood:1,metal:1};
  s.sites.home.materials={wood:4,metal:5,parts:2};
  return s;
}

test("Du makes his own third-day trip only after a seizure, with exactly one board missing and an absent owner", () => {
  for (const change of [
    s=>{s.day=2;},s=>{s.delivery.status="shared";},s=>{s.delivery.status="gone";},
    s=>{s.place=s.base;},s=>{s.place="street";s.p={x:S.byId.home.door,y:3.67};},
    s=>{s.block.people.du.workshop.stock={wood:1};},s=>{s.block.people.du.workshop.stock={metal:1};},
    s=>{s.block.people.du.workshop.stock={wood:2,metal:1};},s=>{s.block.people.du.levels.door=5;}
  ]) {
    const s=shedShortOfWood();change(s);advance(s,8);
    assert.equal(s.block.events.filter(e=>e.kind==="duWoodRaid").length,0);
  }
  const s=shedShortOfWood(),a=s.block.people.du;
  advance(s,4.9);assert.equal(a.woodRaidSite,undefined);
  advance(s,.2);assert.equal(a.mode,"prowling");assert.equal(a.woodRaidSite,"home");
  assert.equal(s.block.events.filter(e=>e.kind==="duWoodRaid").length,1);
  // Joe's usual attempt is an independent action, even if Du left first.
  s.block.attempted=false; s.block.people.qiao.workshop.job=null;
  advance(s,.04);assert.equal(s.block.people.qiao.mode,"prowling");assert.equal(s.block.attempted,true);
});

test("one board leaves the address after the search, survives a loaded return and pays for one fitting at the shed", () => {
  let s=shedShortOfWood(),du=s.block.people.du;
  const bag={...s.bag},stock=s.sites.home.stock,initialTimber=du.stock;
  untilState(s,()=>du.mode==="taking");
  assert.ok(S.dist(du,{x:S.byId.home.door,y:3.74})<.12);
  advance(s,4);assert.equal(s.sites.home.materials.wood,4);assert.deepEqual({...du.workshop.load},{});
  s=JSON.parse(JSON.stringify(s));H.initialize(s);du=s.block.people.du;
  untilState(s,()=>du.workshop.loadSource==="home");
  assert.deepEqual({...s.sites.home.materials},{wood:3,metal:5,parts:2});
  assert.deepEqual({...du.workshop.load},{wood:1});assert.deepEqual({...du.workshop.stock},{wood:1,metal:1});
  assert.deepEqual({...s.bag},bag);assert.equal(s.sites.home.stock,stock);assert.equal(du.stock,initialTimber);
  assert.equal(s.block.events.filter(e=>e.kind==="duOrder").length,0);
  s=JSON.parse(JSON.stringify(s));H.initialize(s);du=s.block.people.du;
  du.path=[];advance(s,.04);assert.equal(du.workshop.stock.wood,1);assert.equal(du.mode,"returning");
  untilState(s,()=>du.mode==="home");assert.ok(S.dist(du,H.entrance("du"))<.12);
  assert.equal(du.workshop.stock.wood,2);assert.deepEqual({...du.workshop.load},{});
  const received=s.block.events.filter(e=>e.kind==="duDelivery"&&e.source==="home");
  assert.equal(received.length,1);assert.deepEqual({...received[0].goods},{wood:1});
  advance(s,1);const job=du.workshop.job;assert.equal(job.tier,2);
  s=JSON.parse(JSON.stringify(s));H.initialize(s);advance(s,15);
  assert.equal(s.block.people.du.levels.door,2);
  assert.equal(s.block.events.filter(e=>e.kind==="duTheft").length,1);
  assert.equal(s.block.events.filter(e=>e.kind==="duOrder").length,1);
  assert.equal(s.block.events.find(e=>e.kind==="duOrder").seconds>received[0].seconds,true);
});

test("Lan can interrupt a search when she reaches the door, or arrive too late to recover a carried board", () => {
  for(const onTime of [true,false]) {
    const s=shedShortOfWood(),du=s.block.people.du; s.recruited=true;
    untilState(s,()=>du.mode==="taking");
    advance(s,onTime?1:5.8);
    assert.ok(H.assign(s,true));assert.equal(H.onPost(s),false);
    untilState(s,()=>du.mode==="returning");
    const stopped=s.block.events.filter(e=>e.kind==="raidStopped"&&e.owner==="du"&&e.reason==="lan");
    assert.equal(stopped.length,onTime?1:0);
    if(onTime)assert.ok(S.dist(du,s.block.people.lan)<1.25);
    assert.equal(s.sites.home.materials.wood,onTime?4:3);
    assert.equal(du.workshop.load.wood||0,onTime?0:1);
    advance(s,24);assert.equal(du.levels.door,onTime?1:2);
    assert.equal(s.block.events.filter(e=>e.kind==="duWoodRaid").length,1);
  }
});

test("Du rechecks the live box and deficit, abandons a moved or occupied address, and never substitutes other supplies", () => {
  for (const outcome of ["empty","satisfied","moved","player","dusk"]) {
    const s=shedShortOfWood(),du=s.block.people.du;
    const box=s.sites.home.materials,timber=s.sites.home.stock;
    s.bag.wood=9;s.block.materialBag={wood:2};s.sites.clinic.materials={wood:5};
    untilState(s,()=>du.mode==="taking");
    if(outcome==="empty")box.wood=0;
    if(outcome==="satisfied")du.workshop.stock.wood=2;
    if(outcome==="moved")s.base="clinic";
    if(outcome==="player")s.place="home";
    if(outcome==="dusk"){s.phase="night";s.elapsed=0;H.dusk(s);}
    advance(s,7);assert.equal(s.block.events.filter(e=>e.kind==="duTheft").length,0);
    assert.equal(s.block.events.filter(e=>e.kind==="raidStopped"&&e.owner==="du")[0].reason,outcome==="satisfied"?"empty":outcome);
    assert.equal(box.wood,outcome==="empty"?0:4);assert.equal(box.metal,5);assert.equal(box.parts,2);
    assert.equal(s.bag.wood,9);assert.equal(s.block.materialBag.wood,2);assert.equal(s.sites.clinic.materials.wood,5);assert.equal(s.sites.home.stock,timber);
  }
});

test("searching requires physical arrival and a board carried into dusk reaches the shed during the watch", () => {
  const s=shedShortOfWood(),du=s.block.people.du;
  untilState(s,()=>du.mode==="prowling");
  du.path=[];du.mode="taking";du.wait=0;advance(s,.04);
  assert.equal(du.mode,"prowling");assert.equal(s.sites.home.materials.wood,4);
  untilState(s,()=>du.workshop.loadSource==="home");
  s.phase="night";s.elapsed=0;H.dusk(s);advance(s,1);
  assert.equal(du.workshop.stock.wood,1);assert.equal(du.workshop.job,null);
  untilState(s,()=>du.levels.door===2);
  const returned=s.block.events.find(e=>e.kind==="duDelivery"&&e.source==="home");
  assert.equal(returned.phase,"night");assert.equal(s.block.history[0].gates.du.tier,1);
  H.closeWatch(s);assert.equal(s.block.history[0].gates.du.endTier,2);
});

function rebuilding(day=4) {
  const s=S.fresh();
  s.campaign={mode:"story",projects:{}};
  s.day=day; S.setCity(s.citySeed);
  H.initialize(s); G.initialize(s); V.initialize(s); H.dawn(s);
  s.place=s.base;
  return s;
}
function untilCampaign(s,predicate,limit=240) {
  for (let i=0;i<limit*25 && !predicate();i++) advance(s,.04);
  assert.ok(predicate(),"Expected event during day "+s.day);
}
function nearbyAddress(s) {
  const tile=City.make(s.citySeed).tiles.find(t=>t.x===7 && t.y===6);
  const site=tile.buildings[0];
  s.sites[site.id]=S.newSite(site);
  G.initialize(s);
  return site.id;
}

test("the clinic recruitment marker belongs to the original Lan while she is well and physically at home",()=>{
  for(const s of [opening(),rebuilding(5)]) {
    s.place="clinic";const lan=s.block.people.lan;
    const marker=()=>H.objects(s).some(p=>p.type==="npc");
    assert.ok(H.lanAtClinic(s));assert.ok(marker());
    lan.mode="returning";assert.equal(H.lanAtClinic(s),false);assert.equal(marker(),false);
    lan.mode="home";s.phase="night";assert.equal(marker(),false);
    s.phase="day";
    if(s.campaign){
      lan.lifeState="wounded";assert.equal(marker(),false);
      lan.lifeState="settled";lan.callSign="阿禾";assert.equal(marker(),false);
    }
  }
});

test("a keeper and a raider reach a relocated warehouse and its physical stock by road",()=>{
  const s=rebuilding(), site=nearbyAddress(s), keeper=s.block.people.lan;
  s.place="garage";s.base=site;s.recruited=true;
  const target=S.gate(site),original={x:keeper.x,y:keeper.y};
  s.sites[site].materials={wood:3,metal:1};
  assert.ok(H.assign(s,true));
  advance(s,1);
  assert.equal(H.onPost(s),false);
  assert.ok(S.dist(keeper,original)<=1.18);
  untilCampaign(s,()=>H.onPost(s));
  assert.ok(S.dist(keeper,target)<1);
  s.place=site;
  const before=keeper.workshop.stock.wood;
  assert.ok(H.payGuard(s,"wood"));assert.equal(keeper.workshop.stock.wood,before);
  assert.ok(H.assign(s,false));advance(s,2);
  assert.equal(keeper.workshop.load.wood,1);
  untilCampaign(s,()=>s.block.events.some(e=>e.kind==="guardPayHome"));
  assert.equal(keeper.workshop.stock.wood,before+1);

  const raid=rebuilding();raid.base=nearbyAddress(raid);raid.place="garage";
  raid.sites[raid.base].materials={wood:3,metal:1};
  raid.elapsed=40;raid.block.absent=7;
  const man=raid.block.people.man;man.workshop.stock={};
  advance(raid,.04);
  assert.equal(man.mode,"prowling");
  untilCampaign(raid,()=>man.mode==="taking");
  assert.ok(S.dist(man,S.gate(raid.base,3.74))<.15);
  untilCampaign(raid,()=>man.workshop.loadSource===raid.base);
  assert.equal(H.materialCount(man.workshop.stock),0);
  const taken={...man.workshop.load};
  untilCampaign(raid,()=>man.mode==="home");
  assert.deepEqual({...man.workshop.stock},taken);
});

test("unobserved theft only removes supplies; accepting a parcel or catching the raider creates a memory",()=>{
  const s=rebuilding(3), a=s.block.people.qiao;
  function intrude() {
    s.place="annex"; s.block.inside="qiao";
    Object.assign(a,{x:8.1,y:5.7,mode:"going"});a.workshop.stock={wood:2};
    assert.deepEqual({...H.collectMaterials(s,"qiao-materials",{wood:1})},{wood:1});
  }
  intrude(); H.leaveRoom(s,false);
  assert.equal(a.trust,0); assert.equal(a.workshop.stock.wood,1);
  intrude();H.leaveRoom(s,true);
  assert.equal(a.trust,-2);assert.equal(a.workshop.stock.wood,2);
  s.place="street";Object.assign(s.p,H.entrance("qiao"));
  assert.ok(H.receiveAid(s,"qiao",{metal:1,pads:1}));
  assert.equal(a.medicine,0);assert.equal(a.trust,-2);
  assert.deepEqual({...a.doorstep},{metal:1,pads:1});
  Object.assign(a,H.entrance("qiao"),{mode:"home"});
  advance(s,.04);
  assert.equal(a.medicine,1);assert.equal(a.trust,-1);
  assert.equal(a.doorstep.metal,undefined);
  H.initialize(s);advance(s,.04);
  assert.equal(s.block.events.filter(e=>e.kind==="aidHome").length,1);
});

test("after the old shed heist, Du picks his present shortage and leaves unneeded warehouse stock alone",()=>{
  const s=rebuilding(5),a=s.block.people.du,store=s.sites[s.base];
  s.place="garage";s.elapsed=45;s.block.absent=8;
  a.woodRaidSite=s.base;a.stock=8;a.workshop.stock={wood:3};
  store.materials={wood:4,metal:4};store.stock=7;
  advance(s,.04);
  assert.equal(a.mode,"prowling");
  untilCampaign(s,()=>a.workshop.loadSource===s.base);
  assert.deepEqual({...a.workshop.load},{metal:1});
  assert.deepEqual({...store.materials},{wood:4,metal:3});
  assert.equal(store.stock,7);assert.equal(a.workshop.stock.metal,undefined);
  untilCampaign(s,()=>a.mode==="home");
  assert.equal(a.workshop.stock.metal,1);
});

test("sealed parcels occupy bag and cart space and a received spare circuit protects only the home watch",()=>{
  const circuit={parcelSlots:holder=>holder.mail?.length || 0,nightPower:()=>null,houseCircuit:(_s,id)=>id==="man"};
  const h=vm.runInNewContext(source.join("\n")+"\n;Households",{Rebuild:circuit});
  const s=rebuilding(12);
  s.place="street";s.campaign.mail=[{id:"pump-gasket"}];s.block.materialBag={wood:1};
  assert.equal(h.bagSpace(s),0);
  assert.deepEqual({...h.materialOffer(s,"yard-materials")},{});
  s.block.cart={...s.p,pushing:false,wood:2,mail:[{id:"relay"},{id:"freight-strap"}]};
  assert.equal(h.cartSpace(s),0);
  s.block.haul=1;assert.equal(h.hitchCart(s),false);
  s.block.cart.mail.pop();assert.ok(h.hitchCart(s));
  assert.equal(h.woodRoom(s),0);assert.equal(h.collect(s,"west"),0);
  assert.equal(s.block.cart.wood,3);
  s.phase="night";s.elapsed=0;h.dusk(s);
  const row=s.block.history.at(-1).gates.man,a=s.block.people.man;
  const braceStock=a.stock;
  const hit=i=>{row.next=i;s.elapsed=h.impactAt(s.day,i,"man",s);h.tick(s,0,()=>{});};
  hit(2);assert.equal(row.lampBlocks,1);assert.equal(row.repelled,1);assert.equal(a.stock,braceStock);
  a.levels.door=3;hit(9);assert.equal(row.lampBlocks,1);assert.equal(row.repelled,2);
  a.x+=3;a.mode="returning";hit(2);
  assert.equal(row.lampBlocks,1);assert.equal(a.stock,braceStock-1);
});

test("a parcel-only handcart and a mixed load unload at the actual door and the old shelf stays recoverable after a move",()=>{
  const project=readFileSync(join(__dirname,"..","campaign.js"),"utf8");
  const [street,h,gear,motor,rebuild]=vm.runInNewContext([...source,project].join("\n")+"\n;[Street,Households,Gear,Transport,Rebuild]");
  for (const timber of [0,1]) {
    const seed=2824574420,s=street.fresh(seed);
    street.setCity(seed);s.campaign=rebuild.create();s.day=5;s.place="street";
    h.initialize(s);gear.initialize(s);motor.initialize(s);
    s.delivery.status="shared";h.offerCart(s);
    const cart=s.block.cart, get="letter-get-5",sourcePoint=rebuild.target(s,get,"en");
    Object.assign(s.p,sourcePoint);Object.assign(cart,sourcePoint,{pushing:true,wood:timber});
    if(timber)s.part="cart";
    assert.match(rebuild.perform(s,get,"en"),/collected/i);
    const summary=rebuild.parcelLabel(cart,"en"),parcel={...cart.mail[0]};
    assert.ok(summary);assert.equal(h.unloadCart(s),false);
    const old=s.base,gate=street.gate(old),stored=s.sites[old].stock;
    Object.assign(s.p,gate);
    assert.equal(h.unloadCart(s),false);assert.equal(s.sites[old].stock,stored);
    Object.assign(cart,gate);assert.ok(h.unloadCart(s));
    assert.equal(cart.pushing,false);assert.equal(cart.wood,0);assert.equal(cart.mail.length,0);
    assert.deepEqual({...s.sites[old].mail[0]},parcel);
    assert.equal(s.sites[old].stock,stored+timber);
    if(timber)assert.equal(s.partSite,old);
    assert.equal(s.block.events.filter(e=>e.kind==="parcelStored").length,1);
    assert.equal(h.unloadCart(s),false);
    s.base="garage";const pickup=rebuild.target(s,get,"en");
    assert.ok(street.dist(pickup,gate)<.5);
    assert.ok(street.dist(pickup,street.gate(s.base))>2);
    Object.assign(s.p,pickup);assert.match(rebuild.perform(s,get,"en"),/collected/i);
    assert.equal(s.sites[old].mail.length,0);assert.equal(s.sites.garage.mail,undefined);
    assert.ok(street.dist(rebuild.target(s,"letter-keep-5","en"),street.gate(s.base))<.5);
  }
});

test("a city forager debits the same seeded depot as the player on pickup and only spends the load at home",()=>{
  let s=rebuilding(),a=s.block.people.du;
  for (const other of Object.values(s.block.people)) {
    other.cityTrips=3; other.trips=2;other.workshop.nextTrip=1000;
  }
  a.workshop.stock={};a.cityTrips=0;a.supplyAt=0;
  advance(s,.04);
  assert.equal(a.mode,"supplyRun");
  const depot=a.supplyPoint.id;
  assert.equal(s.transport.depotTaken[depot],undefined);
  const stock=V.depotStock(s,V.depotAt(s,depot));
  untilCampaign(s,()=>a.mode==="atDepot");
  assert.equal(s.transport.depotTaken[depot],undefined);
  s=JSON.parse(JSON.stringify(s));H.initialize(s);V.initialize(s);a=s.block.people.du;
  untilCampaign(s,()=>a.workshop.loadSource===depot);
  const acquired={...a.workshop.load};
  assert.equal(H.materialCount(acquired),2);
  assert.equal(H.materialCount(a.workshop.stock),0);
  assert.deepEqual({...s.transport.depotTaken[depot]},acquired);
  assert.equal(H.materialCount(V.depotStock(s,V.depotAt(s,depot))),H.materialCount(stock)-2);
  untilCampaign(s,()=>a.mode==="home");
  assert.deepEqual({...a.workshop.stock},acquired);
});

test("a broken neighboring gate leaves time for first aid and a newcomer must walk into a real vacancy",()=>{
  let s=rebuilding(6),a=s.block.people.man;
  s.phase="night";s.elapsed=0;H.dusk(s);a.hp=0;H.closeWatch(s);
  assert.equal(a.lifeState,"wounded");
  s.day++;s.phase="day";H.dawn(s);
  s.place="street";Object.assign(s.p,H.entrance("man"));
  const second=JSON.parse(JSON.stringify(s));
  assert.equal(H.exchange(s,"man","aid"),false);
  s.bag.pads=1;assert.ok(H.exchange(s,"man","aid"));
  assert.equal(a.lifeState,"settled");assert.equal(a.medicine,0);assert.equal(s.bag.pads,0);
  s=second;a=s.block.people.man;s.day++;H.dawn(s);
  assert.equal(a.lifeState,"departing");
  assert.ok(H.visibleActor(a));
  assert.ok(H.receiveAid(s,"man",{metal:2}));
  assert.equal(a.doorstep.metal,2);
  untilCampaign(s,()=>a.lifeState==="vacant");
  assert.equal(H.visibleActor(a),false);
  const departure={x:a.x,y:a.y}, remnants={...a.workshop.stock};
  s.campaign={...s.campaign,mode:"endless",completedDay:15};s.day=17;s.elapsed=0;H.dawn(s);
  assert.equal(a.lifeState,"vacant");
  s.day=18;H.dawn(s);H.dawn(s);
  assert.equal(s.block.newcomerCount,1);assert.equal(a.lifeState,"arriving");
  assert.deepEqual({x:a.x,y:a.y},departure);
  assert.deepEqual({...a.workshop.stock},remnants);
  assert.notEqual(H.nameOf(s,"man"),"小满");
  untilCampaign(s,()=>a.lifeState==="settled");
  assert.ok(S.dist(a,H.entrance("man"))<.2);
  assert.equal(a.trust,0);
  assert.equal(a.workshop.stock.metal,(remnants.metal || 0)+2);
  assert.equal(s.block.departures[0].name,"小满");
  assert.equal(s.block.history[0].gates.man.name,"小满");
});

test("the final watch treats a resident once using signed home medicine before the ending checks the surviving alliance",()=>{
  const s=rebuilding(15),{man,lan,du,qiao}=s.block.people;
  for(const a of [man,lan,du,qiao])a.hp=0;
  man.trust=2;man.medicine=3;
  lan.medicine=0;
  du.medicine=3;du.x+=5;du.mode="returning";
  qiao.medicine=0;qiao.doorstep={pads:2};qiao.medicalPack=1;
  s.phase="night";s.elapsed=0;H.dusk(s);H.closeWatch(s);H.closeWatch(s);
  const gates=s.block.history.at(-1).gates;
  for(const a of [man,lan,du,qiao]){
    assert.equal(gates[a.id].endHp,0);
    assert.equal(gates[a.id].endStatus,a.lifeState);
    const events=Array.from(s.block.events.filter(e=>e.owner===a.id),e=>e.kind);
    assert.deepEqual(events,a===man ? ["residentWounded","residentRecovered"] : ["residentWounded"]);
  }
  assert.equal(man.lifeState,"settled");assert.equal(man.medicine,2);
  assert.equal(lan.lifeState,"wounded");assert.equal(du.lifeState,"wounded");assert.equal(du.medicine,3);
  assert.equal(qiao.lifeState,"wounded");assert.equal(qiao.doorstep.pads,2);assert.equal(qiao.medicalPack,1);
  assert.equal(H.endingKind(s),"together");
});

test("only an ally within reach can rescue or accompany the player, and the original door keeps its watch result",()=>{
  const s=rebuilding(5), elsewhere=nearbyAddress(s);
  const a=s.block.people.man;a.trust=2;
  s.phase="night";s.elapsed=0;s.place="home";H.dusk(s);
  s.p.hp=0;a.medicine=1;
  assert.equal(H.escort(s),"man");assert.ok(H.rescue(s));assert.equal(s.p.hp,22);assert.equal(a.medicine,0);
  s.p.hp=0;assert.equal(H.rescue(s),false); s.p.hp=22;
  const old=s.sites.home;old.hp=0;old.stock=1;
  assert.equal(H.evacuate(s,elsewhere),"man");s.base=elsewhere;
  const newSite=s.sites[elsewhere];newSite.hp=71;newSite.stock=3;
  assert.ok(H.absorb(s,"player"));
  assert.notEqual(a.x,S.gate(elsewhere).x);
  untilCampaign(s,()=>S.dist(a,S.gate(elsewhere))<.2);
  H.closeWatch(s);
  const watch=s.block.history.at(-1);
  assert.equal(watch.gates.player.endHp,0);assert.equal(watch.gates.player.endStock,1);
  assert.equal(watch.gates.player.spent,0);assert.equal(watch.evacuation.spent,1);
  assert.equal(watch.evacuation.endStock,2);assert.equal(watch.evacuation.endHp,71);
  assert.equal(H.endingKind(s),"together");
  a.trust=0;assert.equal(H.endingKind(s),"apart");
  Object.values(s.block.people).forEach(n=>{n.lifeState="vacant";});
  assert.equal(H.endingKind(s),"alone");
});

test("a settler who reaches a vacant home after dark does not replay the attacks from before arrival",()=>{
  const s=rebuilding(18),a=s.block.people.man;
  s.campaign.mode="endless";s.campaign.completedDay=15;
  a.lifeState="vacant";a.mode="empty";
  H.dawn(s);assert.equal(a.lifeState,"arriving");
  s.phase="night";s.elapsed=0;H.dusk(s);
  const row=s.block.history.at(-1).gates.man;
  untilCampaign(s,()=>a.lifeState==="settled");
  assert.ok(row.next>=3);
  assert.equal(row.spent,0);assert.equal(row.repelled,0);
  const next=H.impactAt(s.day,row.next,"man",s);
  const hp=a.hp,stock=a.stock;
  advance(s,Math.min(.5,(next-s.elapsed)/2));
  assert.equal(a.hp,hp);assert.equal(a.stock,stock);
});

test("endless saves keep the campaign and sixty recent ledgers without undercounting a failed or reloaded watch",()=>{
  let s=rebuilding(15);s.campaign.mode="endless";s.campaign.completedDay=15;
  s.block.history=Array.from({length:75},(_,n)=>({day:n+1,closed:true}));
  s.block.events=[{day:12,kind:"relationship"},{day:16,kind:"raidStopped"},{day:17,kind:"homeRepair"},{day:76,kind:"allyRescue"}];
  assert.equal(H.watchCount(s),75);
  s.day=76;s.phase="night";s.elapsed=0;H.dusk(s);
  assert.equal(H.watchCount(s),75);
  s.p.hp=0;H.closeWatch(s);H.closeWatch(s);
  assert.equal(H.watchCount(s),76);
  assert.equal(s.block.history.length,75);assert.equal(s.block.archivedWatches,1);
  assert.equal(s.block.history.some(w=>w.day===16),false);
  assert.deepEqual(Array.from(s.block.events,e=>e.day),[12,17,76]);
  s=JSON.parse(JSON.stringify(s));H.initialize(s);assert.equal(H.watchCount(s),76);
  s.day=77;s.elapsed=0;H.dusk(s);H.closeWatch(s);
  assert.equal(H.watchCount(s),77);
  assert.equal(s.block.history.filter(w=>w.day<=15).length,15);
  assert.equal(s.block.history.filter(w=>w.day>15).length,60);
});
