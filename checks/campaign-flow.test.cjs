const {test}=require("node:test");
const assert=require("node:assert/strict");
const {launch,waitFor}=require("./game-run.cjs");
const seed=0x391fa20;

test("home delivery follows the truck's stopping point and stays delivered after reloading",()=>{
  const fresh=launch(seed);
  fresh.act("resume");
  const door=fresh.navigation().home;
  for (const [fuel,atHome] of [[0.05,false],[0.10,true],[0.18,true],[0.30,true]]) {
    const run=fresh.saved();
    const before=run.sites.home.stock;
    run.day=3;
    run.part="vehicle";
    Object.assign(run.p,{x:door.x,y:door.y+2});
    Object.assign(run.transport.truck,{x:run.p.x,y:run.p.y,ready:true,driving:true,fuel,condition:100,wood:2,damper:true});
    const g=launch(seed,run);
    g.act("resume");
    g.act("mapSelect","home");
    assert.equal(g.navigation().homeAction,atHome?"回家卸车":"回家进屋");
    assert.ok(g.navigation().fuelMessage.includes("油箱余 "+fuel.toFixed(2)+" L"));
    assert.match(g.status().part,/缓冲器.*货车/);
    g.act("home");
    g.advance(.7);
    g.relaunch();g.act("resume");
    waitFor(g,()=>g.map().place==="home",10);
    g.relaunch();g.act("resume");
    const result=g.saved();
    assert.equal(result.sites.home.stock,before+(atHome?2:0));
    assert.equal(result.transport.truck.wood,atHome?0:2);
    assert.equal(result.transport.truck.damper,!atHome);
    assert.equal(result.part,atHome?"stored":"vehicle");
    assert.equal(result.partSite,atHome?"home":undefined);
  }
});

test("classic, campaign and the last dawn survive switching, defeat and retry",()=>{
  const g=launch(seed);
  g.act("resume");g.act("visit","home");
  waitFor(g,()=>g.map().place==="home");
  g.act("sceneTap",{x:1.1,y:1.75});waitFor(g,()=>g.map().marks.some(m=>m.id==="loot:0"));
  g.act("object","loot:0");waitFor(g,()=>g.status().searched===1);
  const old=g.saved();
  g.act("newCampaign");
  assert.ok(g.status().campaign && g.status().hasClassic);
  assert.equal(g.status().totalNights,15);
  g.act("night");
  waitFor(g,()=>!!g.status().ending,45);
  assert.equal(g.status().watched,1);
  g.relaunch();
  g.act("campaign","retry");
  assert.deepEqual([g.status().day,g.status().night,g.status().ending,g.status().life],[1,false,null,100]);
  g.act("loadMode","classic");
  assert.equal(g.saved().citySeed,old.citySeed);
  assert.deepEqual(g.saved().sites.home.looted,old.sites.home.looted);
  g.act("loadMode","campaign");g.relaunch();
  assert.ok(g.status().campaign);
  assert.equal(g.status().searched,0);
});

test("the gate shift fast-forwards only at the door, keeps partial work on reload, and gives movement control back",()=>{
  const first=launch(seed);first.act("newCampaign");
  const start=first.saved();start.day=8;start.phase="day";start.place=start.base;
  start.campaign.projects.freight=true;start.bag.wood=2;
  const g=launch(seed,start,"en");
  g.act("resume");g.act("campaign","shift-home");
  waitFor(g,()=>!!g.status().shiftProgress,8);
  assert.ok(g.map().shiftBench);g.advance(.6);g.act("campaign","shift-stop");g.act("save");
  const cut=g.saved().campaign.gateShift.work,stopped=g.saved().elapsed;
  assert.ok(cut>12 && cut<24);assert.equal(g.saved().bag.wood,2);assert.equal(g.map().shiftBench,null);
  g.advance(.7);g.act("save");assert.ok(Math.abs(g.saved().elapsed-stopped-.7)<.001);
  g.act("campaign","shift-home");g.advance(.5);g.relaunch();g.act("resume");
  assert.ok(g.status().shiftProgress);assert.ok(g.saved().campaign.gateShift.work>=cut);
  waitFor(g,()=>g.map().shiftBench?.made===1,8);
  g.act("ground",{x:5.5,y:5.1});g.advance(.25);g.act("save");
  assert.equal(g.status().shiftProgress,"");assert.equal(g.saved().bag.wood,1);
  assert.equal(g.saved().sites[start.base].stock,start.sites[start.base].stock+1);
  const other=g.saved().campaign.gateShift.neighbor;
  assert.ok(!g.detail().campaign.actions.some(a=>a.id==="shift-"+other));
  assert.ok(g.detail().duskSupplies.includes("门前木工班"));

  const interrupted=g.saved();
  interrupted.campaign.gateShift.working=true;
  interrupted.enemies=[{...start.enemies[0],x:interrupted.p.x+.8,y:interrupted.p.y,place:"street",day:true,sleep:false,cd:1}];
  const underThreat=launch(seed,interrupted,"en");underThreat.act("resume");underThreat.advance(.1);underThreat.act("save");
  assert.equal(underThreat.status().shiftProgress,"");
  assert.ok(underThreat.saved().elapsed-interrupted.elapsed<.11);
  assert.equal(underThreat.saved().bag.wood,1);
  assert.match(underThreat.saved().journal[0].en,/Danger nearby/);
});

test("a broken door permits a physical evacuation and leaves the original store intact",()=>{
  const start=launch(seed); start.act("newCampaign");
  start.act("visit","home");waitFor(start,()=>start.map().place==="home");
  start.act("night");
  const broken=start.saved();
  broken.sites.home.hp=0;broken.sites.home.stock=4;broken.sites.home.materials={parts:3};
  const g=launch(seed,broken);
  g.act("resume");
  assert.equal(g.detail().campaign.actions[0].id,"evacuate");
  g.act("campaign","evacuate");
  assert.equal(g.saved().base,"home");
  g.advance(.2);g.relaunch();g.act("resume");
  waitFor(g,()=>g.saved().base!=="home",25);
  assert.equal(g.map().place,g.saved().base);
  assert.equal(g.saved().sites.home.stock,4);
  assert.equal(g.saved().sites.home.materials.parts,3);
  assert.equal(g.saved().block.history.at(-1).evacuation.from,"home");
});

test("the streetlight call uses two existing blows and a saved attacker can be stopped only once",()=>{
  const first=launch(seed);first.act("newCampaign");
  const run=first.saved();run.day=15;run.place=run.base;run.p={x:2.24,y:4.7,hp:100};
  run.sites[run.base].hp=run.sites[run.base].max=500;
  run.field.clubLevel=4;
  run.campaign.projects.power=true;run.campaign.power="street";
  for(const a of Object.values(run.block.people)) { a.hp=a.max=160;a.stock=0;a.levels.door=4; }
  run.block.people.man.hp=100;
  const base=launch(seed,run,"en");base.act("resume");base.act("night");base.act("hold",true);
  waitFor(base,()=>base.status().relay?.action==="relay",92);base.act("save");
  const ringing=base.saved(), call=ringing.block.history.at(-1).relay;
  assert.equal(call.owner,"man");assert.equal(call.waves.length,2);
  const doors=[];
  for(const help of [false,true]) {
    const g=launch(seed,ringing,"en");g.act("resume");
    if(help) {
      g.act("campaign","relay");
      waitFor(g,()=>g.map().place==="street" && !g.map().moving && g.status().relay?.text.includes("Hold to strike"));
      waitFor(g,()=>g.map().foes.some(e=>e.relayOwner==="man"));
      const foe=g.map().foes.find(e=>e.relayOwner);
      g.relaunch();g.act("resume");assert.equal(g.map().foes.find(e=>e.relayOwner).id,foe.id);
      g.act("hold",true);
    }
    waitFor(g,()=>g.status().relay?.text.includes("All clear"),45);
    g.act("hold",false);g.advance(2);g.act("save");
    const watch=g.saved().block.history.at(-1);
    doors.push(watch.gates.man.hp-g.saved().block.people.man.hp);
    assert.equal(watch.relay.waves.filter(w=>w.stopped).length,help ? 2 : 0);
    assert.equal(new Set(watch.relay.waves.map(w=>w.foe)).size,2);
    assert.equal(g.map().foes.filter(e=>e.relayOwner).length,0);
    g.act("campaign",help ? "relay-home" : "relay-hide");
    assert.equal(g.status().relay,null);
    if(help) waitFor(g,()=>g.map().place===run.base);
    g.relaunch();g.act("resume");assert.equal(g.status().relay,null);
  }
  assert.equal(doors[0]-doors[1],8);
});

test("the switch starts the finale, and a completed run continues in its own city",()=>{
  const first=launch(seed);first.act("newCampaign");
  const run=first.saved();
  run.day=15;run.place="home";run.p={x:2.24,y:4.7,hp:100};
  run.sites.home.hp=run.sites.home.max=250;
  run.campaign.projects={water:true,freight:true,power:true};
  run.campaign.power="base";
  const g=launch(seed,run);
  g.act("resume");g.act("campaign","signal");
  waitFor(g,()=>g.saved().campaign.finalArmed,120);
  g.act("home");waitFor(g,()=>g.map().place==="home",120);
  g.act("night");g.act("hold",true);
  waitFor(g,()=>g.status().ending==="won",182);
  const final=g.saved();
  assert.ok(g.status().outcomeText);
  g.relaunch();g.act("campaign","continue");
  assert.deepEqual([g.status().day,g.status().continued,g.status().totalNights],[16,true,0]);
  assert.equal(g.saved().citySeed,final.citySeed);
  assert.deepEqual(g.saved().campaign.projects,final.campaign.projects);
  assert.equal(g.saved("ember-street.rebuild.v1.ending").ending,"won");
  g.relaunch();assert.equal(g.status().day,16);
});

test("dusk interrupts a daytime parcel trip and keeps an unclaimed parcel at its source",()=>{
  const first=launch(seed);first.act("newCampaign");
  const run=first.saved();
  run.day=4;run.elapsed=599.7;
  const g=launch(seed,run);g.act("resume");
  const pickup=g.detail().campaign.actions.find(a=>a.id==="letter-get-4");
  g.act("campaign",pickup.id);
  assert.equal(g.saved().campaign.trip,pickup.id);
  g.advance(.7);g.act("save");
  assert.equal(g.status().night,true);
  assert.equal(g.status().routeName,"");
  assert.equal(g.saved().campaign.trip,undefined);
  assert.equal(g.saved().campaign.letters[0].state,undefined);
  g.relaunch();g.act("resume");
  assert.equal(g.status().routeName,"");
});

test("a sealed parcel rides in the truck, unloads onto the base shelf and opens only once",()=>{
  const first=launch(seed);first.act("newCampaign");
  const run=first.saved();
  run.citySeed=2824574420;run.day=4;run.place="street";
  const gate=first.navigation().home;
  Object.assign(run.p,{x:gate.x,y:gate.y});
  Object.assign(run.transport.truck,{x:gate.x,y:gate.y,ready:true,driving:true,fuel:10,condition:100});
  const g=launch(seed,run);g.act("resume");
  const initialPads=g.saved().bag.pads;
  const letter=g.detail().campaign.letters[0];
  const expiringParcel=letter.title+" · "+letter.from;
  assert.ok(g.detail().duskSupplies.includes(expiringParcel));
  g.act("campaign","letter-get-4");
  waitFor(g,()=>g.detail().vehicles.find(v=>v.id==="truck").count>0,80);
  g.act("save");
  assert.equal(g.saved().bag.pads,initialPads);
  assert.equal(g.saved().transport.truck.mail.length,1);
  assert.ok(!g.detail().duskSupplies.includes(expiringParcel));
  g.act("home");g.advance(2);g.relaunch();g.act("resume");
  waitFor(g,()=>g.map().place==="home",90);
  g.act("save");
  assert.equal(g.saved().sites.home.mail.length,1);
  assert.ok(!g.detail().duskSupplies.includes(expiringParcel));
  assert.equal(g.detail().vehicles.find(v=>v.id==="truck").count,0);
  assert.equal(g.saved().bag.pads,initialPads);
  g.act("campaign","letter-keep-4");
  waitFor(g,()=>g.detail().campaign.receipts.some(r=>r.day===4),12);
  g.relaunch();g.act("resume");g.act("campaign","letter-keep-4");g.act("save");
  assert.equal(g.saved().bag.pads,initialPads+2);
  assert.equal(g.saved().sites.home.mail.length,0);
  assert.equal(g.detail().campaign.receipts.length,1);
});

test("stopping an errand after a reload leaves the player at the stopping point",()=>{
  const first=launch(seed);first.act("newCampaign");
  const run=first.saved();run.day=4;
  const g=launch(seed,run);g.act("resume");g.detail();
  g.act("campaign","letter-get-4");g.advance(.4);g.relaunch();g.act("resume");
  assert.ok(g.status().routeName);
  g.act("stop");g.relaunch();g.act("resume");
  const stop=g.saved().p;
  g.advance(2);g.act("save");
  assert.equal(g.status().routeName,"");
  assert.deepEqual(g.saved().p,stop);
  assert.equal(g.saved().campaign.trip,undefined);
  assert.equal(g.saved().routeGoal,undefined);
});
