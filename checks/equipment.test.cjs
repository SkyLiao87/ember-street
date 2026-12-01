const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

const code = ["city.js","world.js","equipment.js"].map(file => readFileSync(join(__dirname,"..",file),"utf8")).join("\n");
const {S,G} = vm.runInNewContext(code+"\n({S: Street, G: Gear})");
function fresh() {
  const s = S.fresh();
  G.initialize(s);
  return s;
}
function complete(site) {
  const j=site.queue.shift();
  G.finish(site,j.family,j.tier);
}
test("one opening can fund any individual five-tier line using the actual street supplies",()=>{
  for (const [id,family] of Object.entries(G.families)) {
    const s=fresh(), site=s.sites.home;
    if (id==="brace") s.part="carried";
    for (const b of S.buildings) for (const [,resource,n] of b.loot) s.bag[resource]+=n;
    s.bag.parts++; s.bag.pads++;
    for (s.day=2;s.day<=3;s.day++) {
      const c=S.salvage(s);
      assert.ok(S.walkable(c.place,c.x,c.y));
      for (const [k,n] of Object.entries(c.cargo)) s.bag[k]+=n;
    }
    for (let t=G.level(s,site,id)+1;t<=5;t++) {
      const before={...s.bag};
      assert.ok(G.order(s,site,id,t,true),id+t);
      for (const [k,n] of Object.entries(before)) assert.equal(s.bag[k],n-(family.costs[t-1][k]||0));
      complete(site); G.collect(s,site);
      if(id!=="wrap") assert.equal(G.level(s,site,id),t);
    }
    assert.equal(G.order(s,site,id,6,true),false);
    if(id==="wrap") assert.equal(s.field.wraps.join(), "0,0,0,0,1");
  }
});
test("renovations stay at their address, paid work cannot be queued twice or claimed remotely",()=>{
  const s=fresh(), home=s.sites.home, clinic=s.sites.clinic;
  for (const k in s.bag) s.bag[k]=20;
  home.hp=38;
  assert.equal(G.order(s,home,"door",3,true),false);
  assert.ok(G.order(s,home,"door",2,true));
  assert.equal(G.order(s,home,"door",2,true),false);
  assert.ok(G.order(s,home,"bow",1,true));
  s.base="clinic";
  assert.equal(G.order(s,clinic,"bow",1,true),false);
  complete(home);complete(home);
  assert.equal(home.max,112);assert.equal(home.hp,54);assert.equal(clinic.max,76);
  assert.equal(G.collect(s,clinic).length,0);assert.equal(s.field.bow,false);
  const loaded=JSON.parse(JSON.stringify(s));G.initialize(loaded);
  assert.match(G.blocked(loaded,loaded.sites.clinic,"bow",1,true),/旧公寓/);
  G.collect(loaded,loaded.sites.home);G.collect(loaded,loaded.sites.home);
  assert.equal(loaded.field.bolts,2);
  assert.ok(G.order(loaded,loaded.sites.clinic,"bow",2,true));complete(loaded.sites.clinic);
  G.collect(loaded,loaded.sites.clinic);assert.equal(loaded.field.bolts,2);
  assert.equal(loaded.field.bowLevel,2);
});
test("portable dressings retain their grade, reserve one predecessor, and heal only the missing health",()=>{
  const s=fresh(), site=s.sites.home;
  s.bag.cloth=3;s.bag.pads=1;s.field.wraps[2]=1;
  assert.equal(G.order(s,site,"wrap",4,false),false);
  assert.ok(G.order(s,site,"wrap",4,true));assert.equal(s.field.wraps[2],0);
  assert.equal(G.order(s,site,"wrap",4,true),false);
  complete(site);assert.equal(s.field.wraps[3],0);
  G.collect(s,site);assert.equal(G.useWrap(s,4),0);assert.equal(s.field.wraps[3],1);
  s.place="street";s.p.hp=77;assert.equal(G.useWrap(s,4),23);assert.equal(s.p.hp,100);
  assert.equal(G.useWrap(s,4),0);assert.equal(s.field.wraps[3],0);
});
test("a delivered panel and a paid first panel both count, and an upgraded spent brace recharges only on completion",()=>{
  const s=fresh(),site=s.sites.home;
  assert.ok(G.order(s,site,"panel",1,true));
  site.levels.panel=1;site.panelHits=4;complete(site);
  assert.equal(site.panelHits,8);
  assert.equal(G.order(s,site,"brace",1,true),false);
  s.part="carried";assert.ok(G.order(s,site,"brace",1,true));assert.equal(s.part,"used");
  complete(site);assert.equal(site.brace,"armed");
  site.brace="spent";s.bag.metal=1;s.bag.cloth=1;
  assert.ok(G.order(s,site,"brace",2,true));assert.equal(site.brace,"spent");
  complete(site);assert.equal(site.brace,"armed");assert.equal(site.levels.brace,2);
});
test("legacy base stat bonuses, installed lamp, bow and queued recipes survive upgrade initialization",()=>{
  const s=S.fresh(), home=s.sites.home;
  Object.assign(home,{hp:123,max:160,kits:2,lamp:true,queue:[{id:"board",left:3}]});
  Object.assign(s.field,{bow:true,bolts:1});
  G.initialize(s);G.initialize(s);
  assert.equal(G.level(s,home,"lamp"),1);assert.equal(G.level(s,home,"bow"),1);
  assert.equal(G.effect(s,home,"door",2),"门耐久上限 176");
  assert.equal(home.hp,123);assert.equal(home.kits,2);assert.equal(s.field.bolts,1);
  assert.equal(s.field.wraps.join(),"0,0,0,0,0");assert.deepEqual(home.queue,[{id:"board",left:3}]);
});
test("already-emptied cupboards credit their new supplies once on an ongoing legacy run",()=>{
  const s=S.fresh();
  s.sites.home.looted[1]=s.sites.clinic.looted[0]=s.sites.garage.looted[0]=true;
  const ended=JSON.parse(JSON.stringify(s));ended.ending="won";
  G.initialize(s);G.initialize(s);G.initialize(ended);
  assert.equal(s.field.wraps.join(),"1,0,1,0,0");
  assert.equal(s.bag.pads,1);assert.equal(s.bag.parts,1);
  assert.equal(ended.field.wraps.join(),"0,0,0,0,0");assert.equal(ended.bag.parts,0);
});
