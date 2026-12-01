const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = ["city.js","world.js"].map(file=>readFileSync(join(__dirname,"..",file),"utf8")).join("\n");
const world = vm.runInNewContext(source + "\nStreet");
const city = vm.runInNewContext(source + "\nCity");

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
