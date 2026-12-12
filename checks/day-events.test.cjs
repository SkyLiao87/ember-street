const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = ["city.js","world.js"].map(file=>readFileSync(join(__dirname,"..",file),"utf8")).join("\n");
const world = vm.runInNewContext(source + "\nStreet");

test("the crew takes one load at 11:00 and leaves the street at 14:00", () => {
  const { partialAt, leavesAt } = world.delivery;
  const s = world.fresh();
  s.day = 2;
  const cargo = (t, split) => Object.values(world.supplyShare(t, split));
  assert.deepEqual(cargo(partialAt - 0.01, false), [4, 3]);
  assert.deepEqual(cargo(partialAt - 0.01, true), [2, 1]);
  assert.deepEqual(cargo(partialAt, false), [2, 1]);
  assert.deepEqual(cargo(partialAt, true), [1, 0]);
  s.elapsed = leavesAt - 0.01;
  assert.equal(world.dayOpportunity(s).id, "supply");
  s.elapsed = leavesAt;
  assert.equal(world.dayOpportunity(s), null);
  assert.equal(world.newDelivery(2, "day", s.elapsed).status, "gone");
  assert.equal(world.newDelivery(2, "night", 1).status, "gone");
});

test("the watch briefing lists only daylight supplies still on offer", () => {
  const s = world.fresh();
  const remaining = () => Array.from(world.suppliesBeforeDusk(s));
  assert.deepEqual(remaining(), []);

  s.day = 2;
  assert.deepEqual(remaining(), ["老乔的补给车", "电台补给", "诊所周转箱"]);
  s.place = s.base;
  assert.equal(world.reserveDrop(s, "gatePanel"), true);
  s.delivery.status = "hauling";
  s.salvaged = {2:true};
  assert.deepEqual(remaining(), ["卸货分成与手推车", "备用护板"]);
  s.elapsed = world.delivery.leavesAt;
  assert.deepEqual(remaining(), []);

  s.day = 3;
  s.elapsed = 0;
  assert.deepEqual(remaining(), ["液压缓冲器", "电台补给", "车间备品箱"]);
  s.part = "key";
  assert.ok(remaining().includes("液压缓冲器"));
  s.part = "vehicle";
  assert.ok(!remaining().includes("液压缓冲器"));
  s.campaign = {};
  s.part = "key";
  assert.equal(world.dayOpportunity(s).id,"damper");
  assert.ok(!remaining().includes("液压缓冲器"));
  s.day = 4;
  assert.equal(world.dayOpportunity(s).id,"damper");
  s.phase = "night";
  assert.deepEqual(remaining(), []);
});

test("a stripped street still offers each day's encounter exactly at the right location", () => {
  const s = world.fresh();
  for (const site of Object.values(s.sites)) site.looted.fill(true);
  const eventHere = () => world.objects(s).find(o => o.type === "event")?.id;
  assert.equal(eventHere(), undefined);
  s.day = 2;
  assert.equal(eventHere(), "supply");
  s.delivery.status = "hauling";
  assert.equal(eventHere(), "unload");
  for (const choice of ["shared", "seized", "gone"]) {
    s.delivery.status = choice;
    assert.equal(eventHere(), undefined);
  }
  s.day = 3;
  assert.equal(eventHere(), "keybox");
  s.place = s.base = "garage";
  assert.equal(eventHere(), undefined);
  s.part = "key";
  assert.equal(eventHere(), "damper");
  assert.ok(world.objects(s).filter(o => o.type === "loot").every(o => o.empty));
  for (const stage of ["carried", "used"]) {
    s.part = stage;
    assert.equal(eventHere(), undefined);
  }
  s.part = "key";
  s.phase = "night";
  assert.equal(eventHere(), undefined);
});

test("the cart, both porters, the key and the garage shelf are reachable on foot", () => {
  const s = world.fresh();
  function reachable(place, from, target) {
    const route = world.path(place, from, target);
    assert.ok(world.walkable(place, target.x, target.y));
    assert.ok(route.length && world.dist(route.at(-1), target) < 0.01, place);
  }
  const streetDoor = b => ({ x: b.door, y: 3.91 });
  s.day = 2;
  const cart = world.dayOpportunity(s);
  s.delivery.status = "hauling";
  reachable("street", cart, world.dayOpportunity(s));
  s.day = 3;
  const key = world.dayOpportunity(s);
  for (const b of world.buildings) {
    reachable("street", streetDoor(b), cart);
    reachable("street", streetDoor(b), key);
  }
  for (let t = 0; t <= 16; t += 0.5) {
    for (const p of world.cartCrew(t)) reachable("street", p, cart);
  }
  s.part = "key";
  const shelf = world.dayOpportunity(s);
  reachable("garage", { x: 2.24, y: 4.75 }, shelf);
  reachable("garage", shelf, { x: 2.24, y: 4.91 });
});

test("radio reservations require the current shelter and allow one choice per daylight", () => {
  const s = world.fresh();
  s.place = s.base;
  assert.equal(world.reserveDrop(s, "fieldKit"), false);
  s.day = 2;
  s.place = "street";
  assert.equal(world.reserveDrop(s, "gatePanel"), false);
  s.place = s.base;
  assert.equal(world.reserveDrop(s, "unknown"), false);
  assert.ok(world.reserveDrop(s, "gatePanel"));
  assert.equal(world.radioDrop(s).id, "gatePanel");
  assert.equal(world.reserveDrop(s, "fieldKit"), false);
  s.elapsed = s.aid.order.until;
  assert.equal(world.radioDrop(s), null);
  assert.equal(world.reserveDrop(s, "fieldKit"), false);
  s.day = 3;
  s.elapsed = world.daySeconds - 8;
  assert.ok(world.reserveDrop(s, "fieldKit"));
  assert.equal(s.aid.order.until, world.daySeconds);
  s.phase = "night";
  assert.equal(world.radioDrop(s), null);
});

test("both radio pickups share the street with the main event and all shelters can reach them", () => {
  for (const stop of Object.values(world.radio.stops)) {
    const s = world.fresh();
    s.day = 3;
    s.place = s.base;
    assert.ok(world.reserveDrop(s, stop.id));
    s.place = "street";
    const ids = world.objects(s).map(o => o.id);
    assert.ok(ids.includes("keybox") && ids.includes(stop.id));
    assert.ok(world.walkable("street", stop.x - 0.42, stop.y + 0.19));
    for (const b of world.buildings) {
      const route = world.path("street", { x: b.door, y: 3.91 }, stop);
      assert.ok(route.length && world.dist(route.at(-1), stop) < 0.01);
    }
    s.aid.order.status = "claimed";
    assert.ok(!world.objects(s).some(o => o.type === "pickup"));
    assert.equal(world.dayOpportunity(s).id, "keybox");
  }
});

test("food cupboards give one tin each on migration and suggested throws always land on the street", () => {
  const s = world.fresh();
  assert.equal(s.field.tins, 0);
  s.sites.home.looted.fill(true);
  s.sites.garage.looted.fill(true);
  assert.equal(world.freshField(s.sites).tins, 1);
  s.sites.clinic.looted[2] = true;
  assert.equal(world.freshField(s.sites).tins, 2);
  for (let x = -0.4; x < 16.6; x += 0.3) for (let y = 3.45; y < 7.42; y += 0.3) {
    if (!world.walkable("street", x, y)) continue;
    const p = { x, y }, q = world.tossPoint(p);
    assert.ok(world.validToss(p, q));
    assert.ok(world.dist(p, q) > 1);
  }
});

test("the bow chooses the nearest visible infected in the same scene and bolts stay in their own room", () => {
  const s = world.fresh();
  s.p = { x: 4.68, y: 5.27 };
  const foe = (x, y, place = "street") => ({ x, y, place });
  s.enemies = [foe(3.13, 5.45), foe(4.66, 5.25, "home"), foe(5.05, 5.3)];
  assert.equal(world.bowTarget(s), s.enemies[2]);
  s.p = { x: 9.1, y: 6.28 };
  s.enemies = [foe(11.22, 6.28), foe(14.4, 4.8)];
  assert.equal(world.bowTarget(s), null);
  s.field.drops.push({ id: "bolt-1", place: "home", x: 2, y: 3, count: 2 });
  assert.ok(!world.objects(s).some(o => o.type === "bolt"));
  s.place = "home";
  assert.match(world.objects(s).find(o => o.type === "bolt").label, /×2/);
});

test("Joe's night-two repairs spend only missing durability and extra stored wood never costs a repair", () => {
  function watch(wood) {
    const s = world.fresh(), door = s.sites.home;
    s.day = 2;
    s.delivery.status = "shared";
    door.hp -= 16;
    assert.equal(world.applyCrewRepair(s, door), 0);
    s.phase = "night";
    assert.equal(world.applyCrewRepair(s, door), 16);
    assert.equal(door.hp, door.max);
    Object.assign(s, JSON.parse(JSON.stringify(s)));
    const savedDoor = s.sites.home;
    for (let i = 0; i < 5 - wood; i++) {
      savedDoor.hp -= 4;
      world.applyCrewRepair(s, savedDoor);
    }
    assert.equal(s.delivery.repairUsed, 20);
    assert.ok(s.delivery.repaired);
    assert.equal(world.applyCrewRepair(s, savedDoor), 0);
    s.day = 3;
    s.delivery.repairUsed = 0;
    savedDoor.hp -= 4;
    assert.equal(world.applyCrewRepair(s, savedDoor), 0);
    return savedDoor.hp;
  }
  assert.ok(watch(4) > watch(3));
});
