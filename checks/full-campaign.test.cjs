// Integration run through the public engine actions only. advance() steps the
// simulation, not wall time. No injected saves, day changes, or free resources.
const test = require("node:test");
const assert = require("node:assert/strict");
const { launch, waitFor } = require("./game-run.cjs");

for(const civic of [false,true])test((civic?"named bosses, ":"legacy curve, ")+
  "new city: 15 watches, three works, breaker, saved ending and same-city continuation", () => {
  const g=launch(777,undefined,undefined,{civic});
  const { act, advance, status, map, saved }=g;
  const wait=(ready,seconds=22)=>waitFor(g,ready,seconds);
  const home=()=>{act("home");wait(()=>map().place==="home",300)};
  const travel=id=>{
    act("campaign",id);
    advance(.5);
    act("hold",true);
    wait(()=>!saved().campaign.trip,300);
    act("hold",false);
    assert.equal(status().ending,null);
  };

  act("newCampaign");
  act("edition","daylight");
  const seed=saved().citySeed;
  assert.equal(status().day,1);
  act("outerWalk");
  wait(()=>status().timber===2);
  home();
  assert.equal(saved().block.delivered,2);
  act("object","loot:0");
  wait(()=>status().searched===1);
  act("visit","clinic");
  wait(()=>map().place==="clinic");
  act("object","npc");
  wait(()=>status().prompt==="recruit");
  act("join");
  assert(status().recruited);
  for(let i=0;i<3;i++){
    act("object","loot:"+i);
    wait(()=>status().searched===i+2);
  }
  home();

  for(let day=1;day<=15;day++){
    assert.equal(status().day,day);
    assert.equal(status().night,false);
    if(day===2||day===3){
      act("event","salvage");
      wait(()=>saved().salvaged?.[day]);
      if(civic && day===3){
        assert.equal(map().place,"garage");
        for(const i of [1,2]){
          act("object","loot:"+i);
          wait(()=>saved().sites.garage.looted[i]);
        }
      }
      home();
      if(day===2)act("upgrade","door",2);
      else {
        act("craft","lamp");
        act("upgrade","club",2);
        act("craft","dressing");
      }
      wait(()=>status().queued===0,40);
    }
    if(day===4) {
      act("upgrade","club",3);
      wait(()=>saved().field.clubLevel===3,22);
    }
    if([8,12,15].includes(day)) {
      if(status().life<96 && saved().sites.home.kits)act("heal");
      if(status().life<85 && status().wraps[2])act("wrap",3);
      if(status().life<85 && status().bag.food)act("heal",true);
    }
    const work=({4:"water",8:"freight",12:"power"})[day];
    if(work){
      for(let i=0;i<8&&!saved().campaign.projects[work];i++){
        travel("materials");
        travel("build-"+work);
      }
      assert.equal(saved().campaign.completed[work],day);
      if(day===12)travel("grid-street");
    }
    if(day===15){
      travel("signal");
      assert(saved().campaign.finalArmed);
    }
    if(work||day===15) {
      act("home");
      act("hold",true);
      wait(()=>map().place==="home",300);
      act("hold",false);
    }
    assert.equal(map().place,"home");
    if(civic && day===4){
      act("object","loot:1");wait(()=>saved().sites.home.looted[1]);
      act("civic","deposit");act("civic","apron");
      wait(()=>saved().civic.gear.pump==="apron");
      console.log("Chassis built from actual cabinets",saved().civic.gear);
    }
    if(civic && day===8){
      assert.equal(saved().civic.pack.seal,1);
      act("civic","deposit");act("civic","seal");
      wait(()=>saved().civic.gear.pump==="seal");
      act("civic","med");
      assert.equal(saved().civic.job,null);
      console.log("Rare part used; mutually exclusive liner remains",saved().civic.gear);
    }
    act("night");
    assert(status().night);
    act("hold",true);
    let retreat=false;
    for(let i=0;i<950&&status().night&&!status().ending;i++) {
      if(civic) {
        const tell=status().civicTell;
        if(!retreat && tell?.windup>0 && !tell.answered) {
          act("bossResponse");
          if(tell.id==="pump")retreat=true;
        }
        if(retreat && (!tell || tell.recovery>0)) {
          retreat=false;act("hold",true);
        }
      }
      advance(.2);
    }
    act("hold",false);
    assert.equal(status().survived,day);
    assert.equal(saved().block.history.filter(w=>w.closed).length,day);
    if(civic && [7,11,15].includes(day))assert.equal(saved().civic.bounties[{7:"pump",11:"rail",15:"relay"}[day]]?.day,day);
    if(civic && [7,11].includes(day))act("civic","claim");
    console.log("Watch",day,"city",seed,"health",status().life,"door",status().door,
      "works",Object.keys(saved().campaign.completed).join(",")||"none");
  }
  assert.equal(status().ending,"won");
  assert.equal(saved().campaign.completedDay,15);
  g.relaunch();
  assert.equal(status().ending,"won");
  const end=saved();
  assert.deepEqual(end.campaign.completed,{water:4,freight:8,power:12});
  assert.equal(end.campaign.power,"street");
  act("campaign","continue");
  g.relaunch();
  assert.equal(saved().campaign.mode,"endless");
  assert.equal(status().day,16);
  assert.equal(status().ending,null);
  assert.equal(saved().citySeed,seed);
  assert.equal(saved().base,end.base);
  assert.deepEqual(saved().campaign.projects,end.campaign.projects);
  assert.equal(saved().block.history.length,15);
  if(civic) {
    act("civic","claim");act("civic","claim");
    assert.deepEqual(Object.keys(saved().civic.bounties).sort(),["pump","rail","relay"]);
    assert.equal(saved().civic.gear.pump,"seal");
    assert.equal(saved().civic.bounties.pump.collected,true);
    assert(!saved().civic.pack.seal);
    for(const k of ["tag","relay"])assert.equal(saved().civic.pack[k],1);
    act("resume");
    act("civic","deposit");
    console.log("Cycle 16 before spending",saved().bag,saved().sites.home.materials,saved().civic.stores.home);
    // Projects consumed all the first metal. Fetch the rail shipment from
    // the now working depot and actually bring the load back.
    for(let tries=0;tries<6;tries++){
      const current=saved(),bin=current.sites.home.materials;
      if(current.bag.parts+(bin.parts||0)>=3 && current.bag.metal+(bin.metal||0)>=1)break;
      const stock=current.campaign.publicStock;
      travel(Object.keys(stock).some(k=>["wood","metal","parts"].includes(k)&&stock[k]) ? "load-yard":"load-freight");
      act("home");act("hold",true);wait(()=>map().place==="home",300);act("hold",false);
      console.log("Cycle 16 supply run",saved().sites.home.materials);
    }
    act("civic","liner");wait(()=>saved().civic.gear.relay==="liner",9);
    assert.equal(saved().civic.stores.home.relay,1);
    act("civic","hold");wait(()=>saved().civic.gear.relay==="hold",12);
    assert.equal(saved().civic.stores.home.relay,0);
    g.relaunch();act("resume");act("civic","claim");act("civic","patch");
    assert.equal(saved().civic.stores.home.relay,0);assert(!saved().civic.pack.relay);
    assert.equal(saved().civic.gear.relay,"hold");assert.equal(saved().civic.job,null);
    console.log("Cycle 16 daylight: ceramic relay spent once, buffer saved",saved().civic.gear);
  }
});
