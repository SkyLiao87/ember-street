const test=require("node:test");
const assert=require("node:assert/strict");
const {launch,waitFor}=require("./game-run.cjs");
const opts={civic:true};

function dayFixture(seed=24, mode="classic"){
  const source=launch(seed);
  source.act(mode==="classic"?"resume":"newCampaign");
  source.act("save");
  const s=source.saved();
  s.day=2;s.phase="day";s.elapsed=0;s.place=s.base;s.p={x:2.24,y:4.6,hp:64};
  return s;
}
const maybe=(s,k)=>s?.[k]||0;

test("legacy scavenged cabinets migrate exactly once; an untouched cabinet adds its part when physically searched",()=>{
  const old=dayFixture();old.sites.home.looted[0]=true;
  const g=launch(24,old,"zh-Hans",opts);
  g.act("resume");
  assert.equal(g.saved().civic.pack.cloth,1);
  assert.equal(g.saved().scavenged,old.scavenged);
  g.relaunch();g.act("resume");
  assert.equal(g.saved().civic.pack.cloth,1);
  g.act("edition","daylight");
  g.act("object","loot:1");
  waitFor(g,()=>g.saved().sites.home.looted[1]);
  assert.equal(g.saved().civic.pack.cloth,2);
  g.act("object","loot:1");g.advance(5);
  assert.equal(g.saved().civic.pack.cloth,2);
  g.act("civic","deposit");g.act("civic","deposit");
  assert.deepEqual(g.saved().civic.pack,{});
  assert.equal(g.saved().civic.stores.home.cloth,2);
});

test("queue spends checked warehouse plus backpack; insufficient stock, duplicate clicks and refund survive reload",()=>{
  const old=dayFixture();
  old.sites.home.looted[0]=true;old.sites.home.materials.wood=1;
  old.bag.cloth=0;old.bag.wood=0;
  const g=launch(24,old,"zh-Hans",opts);
  g.act("resume");g.act("civic","deposit");
  g.act("civic","apron");
  assert.equal(g.saved().civic.job,null);
  assert.equal(g.saved().civic.stores.home.cloth,1);
  assert.equal(g.saved().sites.home.materials.wood,1);
  const filled=g.saved();filled.bag.cloth=2;
  const work=launch(24,filled,"zh-Hans",opts);
  work.act("resume");work.act("civic","apron");work.act("civic","apron");
  assert.equal(work.saved().sites.home.queue.length,1);
  assert.deepEqual(work.saved().civic.job.charged,{bag:{cloth:1,wood:0},store:{cloth:0,wood:1},key:"cloth"});
  work.advance(2);work.relaunch();work.act("resume");
  assert(work.saved().sites.home.queue[0].left<5);
  work.act("civic","cancel");work.act("civic","cancel");
  assert.equal(work.saved().sites.home.queue.length,0);
  assert.equal(work.saved().bag.cloth,2);
  assert.equal(work.saved().sites.home.materials.wood,1);
  assert.equal(work.saved().civic.stores.home.cloth,1);
  work.act("civic","apron");work.advance(5.2);work.act("save");work.act("civic","cancel");
  assert.deepEqual(work.saved().civic.gear,{pump:"apron"});
  assert.equal(work.saved().bag.cloth,1);
  assert.equal(work.saved().sites.home.materials.wood,0);
  assert.equal(work.saved().civic.stores.home.cloth,0);
});

for(const [family,kit,rare,branches] of [
  ["pump","apron","seal",["med","seal"]],["rail","sign","tag",["double","repair"]],
  ["relay","liner","relay",["hold","patch"]]
]) for(const branch of branches) test(family+"/"+branch+" permanently specializes the kit, cannot spend the other branch or repeat it",()=>{
  const old=dayFixture(24,"campaign");
  old.day=16;old.campaign.mode="endless";old.campaign.completedDay=15;
  Object.assign(old.campaign.projects,{water:true,freight:true,power:true});
  Object.assign(old.bag,{wood:4,metal:4,cloth:4,parts:3,pads:2});
  old.civic={pack:{},stores:{home:{[rare]:2}},gear:{[family]:kit},job:null,seen:{},bounties:{},night:null};
  const g=launch(24,old,"zh-Hans",opts);
  g.act("resume");g.act("civic",branch);g.advance(10);g.act("save");g.relaunch();g.act("resume");
  assert.equal(g.saved().civic.gear[family],branch);
  const left=g.saved().bag;
  for(const b of branches)g.act("civic",b);
  assert.equal(g.saved().civic.gear[family],branch);
  assert.equal(g.saved().civic.stores.home[rare],1);
  assert.deepEqual(g.saved().bag,left);
  assert.equal(g.saved().civic.job,null);
  assert.equal(g.saved().sites.home.queue.length,0);
  if(branch==="med"){
    const v=g.saved();v.sites.home.kits=1;v.p.hp=50;
    const h=launch(24,v,"zh-Hans",opts);h.act("resume");h.act("heal");
    assert.equal(h.saved().p.hp,90);
  }
  if(branch==="double"){
    g.act("night");g.advance(15);g.act("save");
    assert.equal(g.saved().civic.night.block,2);
  }
});

test("repair branch increases a paid board repair from 32 to 42; it does not increase max HP",()=>{
  const run=branch=>{
    const s=dayFixture();
    s.civic={pack:{},stores:{},gear:{rail:branch},job:null,seen:{},bounties:{},night:null};
    s.sites.home.hp=45; s.bag.wood=2;s.bag.metal=1;
    const g=launch(24,s,"zh-Hans",opts);
    g.act("resume");g.act("craft","board");g.advance(6.2);g.act("save");
    assert.equal(g.saved().sites.home.max,s.sites.home.max);
    return g.saved().sites.home.hp;
  };
  assert.equal(run("sign"),77);assert.equal(run("repair"),87);
});

test("shelter dawn recovers six more points only with Bypass relay",()=>{
  const run=branch=>{
    const s=dayFixture();
    s.civic={pack:{},stores:{},gear:{relay:branch},job:null,seen:{},bounties:{},night:null};
    const warm=launch(24,s,"zh-Hans",opts);warm.act("resume");warm.act("night");
    const n=warm.saved();n.elapsed=51.9;n.enemies=[];n.waveIndex=100;n.sites.home.core=12;
    const g=launch(24,n,"zh-Hans",opts);g.act("resume");g.advance(.2);g.act("save");
    assert.equal(g.saved().day,3);
    return g.saved().sites.home.core;
  };
  assert.equal(run("liner"),24);assert.equal(run("patch"),30);
});

test("moving the base leaves special stock in its original warehouse; reclaim while inside returns it once",()=>{
  const old=dayFixture();
  old.base="clinic";old.place="home";
  old.civic={pack:{},stores:{home:{tag:1,cloth:2}},gear:{rail:"sign"},job:null,seen:{},bounties:{},night:null};
  const g=launch(24,old,"zh-Hans",opts);
  g.act("resume");
  g.act("civic","deposit");
  assert.equal(g.saved().civic.stores.home.tag,1);
  g.act("civic","reclaim");g.act("civic","reclaim");
  assert.deepEqual(g.saved().civic.pack,{tag:1,cloth:2});
  assert.equal(g.saved().civic.stores.home,undefined);
  g.act("home");waitFor(g,()=>g.map().place==="clinic");
  g.act("civic","deposit");
  assert.deepEqual(g.saved().civic.stores.clinic,{tag:1,cloth:2});
  assert.deepEqual(g.saved().civic.gear,{rail:"sign"});
});

// Start from the last moments of a controlled watch. The engine itself writes
// the dawn checkpoint; no subsequent inventory, clock or location edits.
function pumpDawn(){
 const s=dayFixture(24,"campaign");
 s.day=7;s.campaign.projects.water=true;
 s.p.hp=96;s.sites.home.materials.cloth=1;s.bag.cloth=1;s.bag.pads=1;
 s.civic={pack:{},stores:{home:{coil:1}},gear:{pump:"apron"},job:null,seen:{},bounties:{},night:null};
 const night=launch(24,s,"zh-Hans",opts);
 night.act("resume");night.act("night");
 const end=night.saved();
 end.civic.bounties.pump={day:7,place:"home",collected:false};
 end.elapsed=119.85;end.enemies=[];end.waveIndex=100;
 const g=launch(24,end,"zh-Hans",opts);
 g.act("resume");g.advance(.3);g.act("save");
 assert.equal(g.saved().day,8);
 assert.equal(g.saved().phase,"day");
 assert.equal(g.saved("ember-street.rebuild.v1.dawn").civic.bounties.pump.collected,false);
 return g;
}
test("mixed rare order: only the original shelter can refund; cold retry rewinds a completed branch and permits the other",()=>{
 const g=pumpDawn();
 const part=id=>g.act("civic",id);
 const load=()=>{g.relaunch();g.act("resume")};
 const debit=()=>{
   part("seal");part("med");part("seal");
   const s=g.saved();
   assert.equal(s.sites.home.queue.length,1);
   assert.deepEqual(s.civic.job.charged,{bag:{cloth:1},store:{cloth:1},key:"seal"});
   assert.equal(s.civic.stores.home.seal,0);
   assert.equal(s.sites.home.materials.cloth,0);assert.equal(s.bag.cloth,0);
 };
 part("claim");part("claim");part("deposit");
 debit();g.advance(1);load();
 assert.equal(g.saved().civic.job.id,"seal");assert(g.saved().sites.home.queue[0].left<7);
 part("cancel");part("cancel");load();
 assert.equal(g.saved().civic.stores.home.seal,1);
 assert.equal(g.saved().sites.home.materials.cloth,1);
 assert.equal(g.saved().bag.cloth,1);
 debit();
 g.act("visit","clinic");waitFor(g,()=>g.map().place==="clinic");
 g.act("move");assert.equal(g.saved().base,"clinic");
 assert.equal(g.saved().civic.job?.base,"home");
 part("cancel");part("claim");load();
 assert.equal(g.saved().civic.job?.base,"home");
 assert.equal(g.saved().civic.pack.seal,undefined);
 assert.equal(g.saved().civic.stores.clinic,undefined);
 assert.equal(g.saved().sites.home.queue.length,1);
 g.advance(8);load();
 assert.equal(g.saved().civic.gear.pump,"seal");
 assert.equal(g.saved().civic.job,null);
 assert.equal(g.saved().sites.home.queue.length,0);
 assert.equal(g.saved().civic.stores.home.coil,1);
 part("med");assert.equal(g.saved().civic.job,null);
 g.act("night");waitFor(g,()=>!!g.status().ending,125);
 assert.notEqual(g.status().ending,"won");
 g.relaunch();g.act("campaign","retry");g.act("save");
 const retry=g.saved();
 assert.equal(retry.day,8);assert.equal(retry.phase,"day");assert.equal(retry.base,"home");
 assert.equal(retry.civic.gear.pump,"apron");
 assert.equal(retry.civic.bounties.pump.collected,false);
 assert.equal(retry.civic.stores.home.seal,undefined);
 assert.equal(retry.bag.cloth,1);assert.equal(retry.sites.home.materials.cloth,1);
 part("claim");part("claim");part("deposit");part("med");g.advance(9);load();
 assert.equal(g.saved().civic.gear.pump,"med");assert.equal(g.saved().civic.stores.home.seal,0);
 part("claim");part("seal");
 assert.equal(g.saved().civic.pack.seal,undefined);
 assert.equal(g.saved().civic.job,null);
 assert.equal(g.saved().bag.cloth,1);
 assert.equal(g.saved().sites.home.materials.cloth,0);
});
test("uncollected dawn trophy remains at the original shelter after relocating; one physical revisit suffices",()=>{
 const g=pumpDawn();
 g.act("visit","clinic");waitFor(g,()=>g.map().place==="clinic");g.act("move");
 g.relaunch();g.act("resume");g.act("civic","claim");
 assert.equal(g.saved().base,"clinic");assert.equal(g.saved().civic.bounties.pump.collected,false);
 assert.equal(g.saved().civic.pack.seal,undefined);
 g.act("visit","home");waitFor(g,()=>g.map().place==="home");
 g.act("civic","claim");g.act("civic","reclaim");g.act("civic","deposit");g.relaunch();g.act("resume");
 assert.equal(g.saved().civic.pack.seal,1);
 assert.equal(g.saved().civic.pack.coil,1);
 assert.equal(g.saved().civic.stores.clinic,undefined);
 g.act("home");waitFor(g,()=>g.map().place==="clinic");g.act("civic","deposit");
 assert.deepEqual(g.saved().civic.stores.clinic,{seal:1,coil:1});
});
