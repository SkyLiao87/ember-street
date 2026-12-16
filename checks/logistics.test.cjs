// Controlled samples, not a claim that a fresh player already has a vehicle.
const test = require("node:test");
const assert = require("node:assert/strict");
const { launch, waitFor } = require("./game-run.cjs");

function carry(kind) {
  const base = launch(777);
  base.act("resume");
  const s = base.saved();
  s.day = 2;
  s.place = "street";
  s.elapsed = 0;
  s.p = {x:2.53, y:3.6, hp:100};
  s.sites.home.stock = 0;
  if (kind === "cart") s.block.cart = {x:s.p.x, y:s.p.y, place:"street", pushing:true, wood:0};
  if (kind === "truck") Object.assign(s.transport.truck, {x:s.p.x, y:s.p.y, driving:true, ready:true, condition:100, fuel:10});
  const g = launch(777,s);
  const {act, status, saved, map, advance} = g;
  const wait = fn => waitFor(g,fn,32);
  const load = () => {
    const v=saved();
    return v.block.haul + (v.block.cart?.wood || 0) + v.transport.truck.wood;
  };
  act("resume");
  if (kind !== "none") {
    act("block","pile-east");
    wait(()=>load()>0);
    if (kind === "cart") {
      act("block","pile-east");
      wait(()=>load()===4);
    }
  }
  const picked = load();
  assert.equal(saved().sites.home.stock,0);
  assert.equal(saved().block.delivered,0);
  if (kind === "truck") {
    // Loading parked the truck. Return to it before choosing home.
    act("findVehicle","truck");
    wait(()=>status().prompt==="vehicle");
    act("vehicle","board");
    assert(status().driving);
  }
  act("home");
  wait(()=>map().place==="home");
  act("save");
  const home=saved();
  assert.equal(home.block.delivered,picked);
  assert.equal(home.sites.home.stock,picked);
  assert.equal(load(),0);
  g.relaunch();
  act("resume");
  assert.equal(saved().sites.home.stock,picked);
  assert.equal(saved().block.delivered,picked);
  act("night");
  advance(14);
  act("save");
  const watch=saved();
  assert.equal(watch.block.history.at(-1).gates.player.spent,picked);
  assert.equal(watch.sites.home.stock,0);
  return {kind, picked, stored:home.sites.home.stock, arrival:+home.elapsed.toFixed(2),
    life:home.p.hp, door:watch.sites.home.hp};
}

test("same eastern pile and empty store: transport changes the second watch", () => {
  const rows=["none","foot","cart","truck"].map(carry);
  console.table(rows);
  assert.deepEqual(rows.map(r=>r.picked),[0,2,4,10]);
  for (let i=1; i<rows.length; i++) assert(rows[i].door > rows[i-1].door);
});

test("skip, light and full training cost different reserves over the same 8.4 seconds", () => {
  for (const reserve of [13,23,65]) {
    for (const [id,min,cost,gain] of [["none",0,0,0],["train-light",15,3,3],["train",25,6,8]]) {
      const src=launch(28);
      src.act("resume");
      src.act("save");
      const old=src.saved();
      old.place=old.base;
      old.p={x:2.24,y:4.51,hp:72};
      old.survival.hydration=old.survival.satiety=reserve;
      const g=launch(28,old);
      g.act("resume");
      if (id!=="none") {
        const enabled=g.detail().survival.tools.find(r=>r.id===id).enabled;
        assert.equal(enabled,reserve>=min);
        if (!enabled) continue;
        g.act("provision",id);
      }
      g.advance(8.4);
      g.act("save");
      const result=g.saved().survival;
      assert.equal(result.fitness,35+gain);
      assert.equal(Math.round(result.hydration),reserve-cost-1);
      assert.equal(Math.round(result.satiety),reserve-cost-1);
      console.log(reserve,id,"fitness",result.fitness,"rest rate",g.detail().survival.rate,"hp",g.saved().p.hp);
    }
  }
});
