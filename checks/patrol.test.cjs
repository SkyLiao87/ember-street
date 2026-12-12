const assert = require("node:assert/strict");
const {test} = require("node:test");
const {launch,waitFor} = require("./game-run.cjs");

function snapshot(g) {
  g.act("save");
  return g.saved();
}

function pickUpChart(g) {
  g.act("visit","home");
  waitFor(g,()=>g.map().place==="home");
  g.act("sceneTap",{x:2.08,y:3.26});
  waitFor(g,()=>g.map().marks.some(m=>m.id==="patrol:chart"));
  g.act("sceneMark","patrol:chart");
  waitFor(g,()=>g.detail().patrol.chart);
  return snapshot(g);
}

test("the lobby clue works in an old, emptied building and its mapped doors survive a reload",()=>{
  const first=launch(912);
  first.act("resume");
  const old=snapshot(first);
  old.sites.home.looted=[true,true,true];
  delete old.field.patrol;
  const g=launch(912,old);
  g.act("resume");
  assert.deepEqual(g.navigation().patrol,[]);
  const found=pickUpChart(g);
  assert.deepEqual(found.sites.home.looted,[true,true,true]);
  assert.equal(found.field.patrol.fuses,1);
  assert.notEqual(found.field.patrol.chart.medical,found.field.patrol.chart.freight);
  const pins=g.navigation().patrol;
  assert.deepEqual(pins.map(p=>p.id),["patrol:medical","patrol:freight","patrol:spare"]);
  g.relaunch();g.act("resume");
  assert.deepEqual(g.navigation().patrol,pins);
  g.act("sceneMark","patrol:chart");g.advance(2);
  assert.equal(g.detail().patrol.fuses,1);
  for (const p of pins) {
    g.act("mapSelect",p.id);
    const selected=g.navigation().selected;
    assert.deepEqual([selected.x,selected.y],[p.x,p.y]);
  }
});

test("a locker needs light, uninterrupted work and an unspent fuse, and can be collected once",()=>{
  const g=launch(912);
  g.act("resume");
  const save=pickUpChart(g), id=save.field.patrol.chart.medical;
  g.act("visit",id);
  waitFor(g,()=>g.map().place===id,90);
  const mark=()=>g.map().marks.find(m=>m.id==="patrol:medical");
  assert.equal(mark(),undefined);
  g.act("sceneMark","patrol:medical");g.advance(.3);
  assert.equal(g.map().search,null);
  g.act("sceneTap",{x:7.84,y:1.55});
  waitFor(g,mark);
  assert.equal(mark().cupboard,"patrol-medical");
  g.act("sceneMark","patrol:medical");
  waitFor(g,()=>g.map().search>0);
  g.act("sceneTap",{x:7.65,y:1.76});
  assert.equal(g.map().search,null);
  assert.equal(g.detail().patrol.fuses,1);
  g.act("edition","daylight");g.act("sceneMark","patrol:medical");
  waitFor(g,()=>g.detail().patrol.medicalTaken);
  assert.equal(g.detail().patrol.covers,2);
  assert.equal(g.status().bag.pads,save.bag.pads+2);
  assert.equal(g.detail().patrol.fuses,0);
  g.relaunch();g.act("resume");
  g.act("sceneMark","patrol:medical");g.advance(3.2);
  assert.equal(g.detail().patrol.covers,2);
  assert.deepEqual(g.navigation().patrol.map(p=>p.id),["patrol:freight","patrol:spare","patrol:linen"]);
  g.act("visit",save.field.patrol.chart.freight);
  waitFor(g,()=>g.map().place===save.field.patrol.chart.freight,90);
  g.act("edition","daylight");g.act("sceneMark","patrol:freight");g.advance(12);
  assert.equal(g.detail().patrol.satchel,false);
  assert.equal(g.detail().patrol.fuses,0);
});

test("overshoes conserve distance indoors, spare sleepers at one tile and still wake them up close",()=>{
  const g=launch(912);
  g.act("resume");
  const saved=pickUpChart(g);
  Object.assign(saved.field.patrol,{medicalTaken:true,covers:2,fuses:0});
  const indoor=launch(912,saved);
  indoor.act("resume");indoor.act("wearCovers");indoor.act("wearCovers");
  indoor.act("sceneTap",{x:1.3,y:2.75});indoor.advance(3);
  assert.equal(indoor.detail().patrol.quietLeft,40);
  assert.equal(indoor.detail().patrol.covers,1);
  const street=snapshot(indoor);
  street.place="street";
  Object.assign(street.p,{x:6.25,y:5.48});
  const sleeper={id:1001,x:7.17,y:5.48,place:"street",hp:2,max:2,day:true,sleep:true,speed:.45,cd:0};
  street.enemies=[sleeper];
  const quiet=launch(912,street);
  quiet.act("resume");quiet.advance(.35);
  assert.equal(snapshot(quiet).enemies[0].sleep,true);
  quiet.act("sceneTap",{x:7.15,y:5.48});quiet.advance(.6);
  assert.equal(snapshot(quiet).enemies[0].sleep,false);
  assert.ok(snapshot(quiet).field.patrol.quietLeft<40);
  street.field.patrol.quietLeft=0;
  const plain=launch(912,street);
  plain.act("resume");plain.advance(.35);
  assert.equal(snapshot(plain).enemies[0].sleep,false);
});

test("an unopened laundry cart replenishes overshoes once and the map then offers another address",()=>{
  const first=launch(912);
  first.act("resume");
  const saved=pickUpChart(first);
  Object.assign(saved.field.patrol,{medicalTaken:true,fuses:0,covers:0});
  const g=launch(912,saved);
  g.act("resume");g.act("edition","daylight");
  const linen=()=>g.navigation().patrol.find(p=>p.id==="patrol:linen");
  const firstCart=linen();
  g.act("mapSelect",firstCart.id); g.act("mapPin","布草车");
  const savedDoor=g.navigation().selected.id;
  g.act("visit",firstCart.site);
  waitFor(g,()=>g.map().place===firstCart.site,90);
  g.act("sceneMark","loot:0");
  waitFor(g,()=>g.detail().patrol.covers===1);
  assert.ok(g.status().bag.cloth>saved.bag.cloth);
  assert.equal(g.detail().patrol.fuses,0);
  const next=linen();
  assert.notEqual(next.site,firstCart.site);
  g.relaunch();g.act("resume");
  assert.equal(linen().site,next.site);
  g.act("sceneMark","loot:0");g.advance(6);
  assert.equal(g.detail().patrol.covers,1);
  g.act("visit",saved.field.patrol.chart.medical);
  waitFor(g,()=>g.map().place===saved.field.patrol.chart.medical,90);
  g.act("mapSelect",linen().id);
  assert.equal(g.navigation().linenOptions,undefined);
  for (const originalDoor of [savedDoor,{x:firstCart.x,y:firstCart.y-1}]) {
    g.act("mapSelect",originalDoor);
    assert.equal(g.navigation().selected.linenLane,"outer");
    g.act("mapSelect","linen-cut");
    assert.equal(g.navigation().selected.linenLane,"cut");
  }
});

function stockedPharmacy() {
  const g=launch(2824574420);
  g.act("newCampaign"); g.act("resume"); g.act("edition","daylight");
  const site=pickUpChart(g).field.patrol.chart.medical;
  g.act("visit",site);
  waitFor(g,()=>g.map().place===site,90);
  g.act("sceneMark","patrol:medical");
  waitFor(g,()=>g.detail().patrol.medicalTaken);
  return snapshot(g);
}

test("felt soles pass the alley sleeper quietly and ordinary footsteps wake it",()=>{
  const original=stockedPharmacy();
  const guard=original.enemies.find(e=>e.linenWatch);
  assert.ok(guard?.sleep);
  for (const [lane,wear] of [["cut",true],["outer",false],["cut",false]]) {
    const g=launch(original.citySeed,original);
    g.act("resume"); g.act("mapOpen"); g.act("mapSelect","patrol:linen");
    const {linenOptions,selected}=g.navigation();
    assert.ok(linenOptions.find(o=>o.id==="outer").active);
    assert.ok(linenOptions.find(o=>o.id==="outer").seconds>linenOptions.find(o=>o.id==="cut").seconds);
    g.act("mapSelect","linen-"+lane);
    if (wear) g.act("wearCovers");
    g.act("mapGo");
    let nearest=Infinity, awoke=false;
    waitFor(g,()=>{
      const {place,p,enemies}=snapshot(g);
      if (place!=="street") return false;
      const sentries=enemies.filter(e=>e.linenWatch);
      assert.deepEqual(sentries.map(e=>e.id),[guard.id]);
      nearest=Math.min(nearest,Math.hypot(p.x-guard.x,p.y-guard.y));
      awoke ||= !sentries[0].sleep;
      return Math.hypot(p.x-selected.x,p.y-selected.y)<.05;
    },65);
    assert.equal(awoke,lane==="cut" && !wear);
    assert.ok(lane==="cut" ? nearest>.64 && nearest<1.12 : nearest>2.2);
    assert.equal(g.detail().patrol.covers,wear ? 1 : 2);
  }
});

test("reopening the atlas, reselecting the cart and reloading preserve the outer pavement",()=>{
  const original=stockedPharmacy(), g=launch(original.citySeed,original);
  g.act("resume"); g.act("mapOpen"); g.act("mapSelect","patrol:linen");
  const {selected,position}=g.navigation();
  g.act("mapGo");
  waitFor(g,()=>{
    const {place,p,routeGoal}=snapshot(g);
    return place==="street" && routeGoal?.linenLeg>0 && Math.hypot(p.x-position.x,p.y-position.y)>3;
  });
  g.relaunch(); g.act("resume");
  g.act("mapOpen"); g.act("mapSelect","patrol:linen");
  const nav=g.navigation();
  assert.equal(nav.selected.linenLane,"outer");
  assert.ok(nav.selected.linenLeg>0);
  assert.equal(nav.linenOptions,undefined);
  g.act("mapGo");
  waitFor(g,()=>{
    const {enemies,p}=snapshot(g);
    assert.deepEqual(enemies.filter(e=>e.linenWatch).map(e=>e.sleep),[true]);
    return Math.hypot(p.x-selected.x,p.y-selected.y)<.05;
  });
});

test("an alley tin buys a crossing until the same sleeper walks back to its post",()=>{
  const pharmacy=stockedPharmacy(), setup=launch(pharmacy.citySeed,pharmacy);
  setup.act("resume"); setup.act("mapOpen"); setup.act("mapSelect","patrol:linen"); setup.act("mapSelect","linen-cut");
  assert.equal(setup.navigation().alleyTins,0);
  setup.act("mapAlleyTin"); assert.equal(snapshot(setup).routeGoal,undefined);
  setup.act("edition","daylight"); setup.act("sceneMark","loot:2");
  waitFor(setup,()=>snapshot(setup).field.tins===1);
  const common=snapshot(setup), post=common.enemies.find(e=>e.linenWatch);
  for (const late of [false,true]) {
    const g=launch(common.citySeed,common);
    g.act("resume"); g.act("mapOpen"); g.act("mapSelect","patrol:linen"); g.act("mapSelect","linen-cut");
    const gate=g.navigation().selected;
    if (late) {
      const spot=g.navigation().alleyTinSpot;
      g.act("mapSelect",{x:spot.x,y:spot.y-.2},20);
      assert.equal(g.navigation().selected.name,"巷口投罐点");
      g.act("mapGo");
    } else g.act("mapAlleyTin");
    g.advance(.3); g.relaunch(); g.act("resume");
    waitFor(g,()=>g.map().marks.some(m=>m.id==="alley-tin") && !g.map().moving);
    assert.equal(snapshot(g).field.tins,1);
    g.act("sceneMark","alley-tin");
    const thrown=snapshot(g);
    assert.equal(thrown.field.tins,0);
    assert.equal(thrown.field.thrown,1);
    assert.ok(thrown.field.lure.targets.includes(post.id));
    g.act("sceneMark","alley-tin"); g.advance(.5); g.relaunch(); g.act("resume");
    const current=()=>snapshot(g).enemies.find(e=>e.id===post.id);
    const offset=()=>Math.hypot(current().x-post.x,current().y-post.y);
    waitFor(g,()=>offset()>1);
    if (late) {
      waitFor(g,()=>current().returningTin);
      g.relaunch(); g.act("resume");
      waitFor(g,()=>current().sleep && !current().tinHome);
      assert.ok(offset()<.08);
    }
    g.act("sceneMark","alley-cross");
    let heard=false;
    waitFor(g,()=>{
      const {p,enemies}=snapshot(g), guard=enemies.find(e=>e.id===post.id);
      if (!guard.sleep && !guard.tinHome) heard=true;
      return Math.hypot(p.x-gate.x,p.y-gate.y)<.05;
    });
    assert.equal(heard,late);
    assert.equal(snapshot(g).field.patrol.covers,common.field.patrol.covers);
    assert.equal(snapshot(g).field.thrown,1);
    if (!late) {
      assert.equal(snapshot(g).p.hp,100);
      g.act("visit",common.field.patrol.linenSite);
      waitFor(g,()=>g.map().place===common.field.patrol.linenSite);
      waitFor(g,()=>current().sleep && !current().tinHome);
      assert.ok(offset()<.08);
    }
  }
});

test("the equipped satchel reserves space for carried parcels when packing at a public depot",()=>{
  const first=launch(912);
  first.act("newCampaign");first.act("resume");
  const run=snapshot(first), depot=first.navigation().depots.find(p=>p.count>=4);
  Object.assign(run.p,{x:depot.x,y:depot.y});
  run.field.patrol.satchel=true;
  run.campaign.mail=[{day:1,kind:2,who:"lan"}]; // A sealed linen roll occupies two slots.
  run.block.materialBag={wood:1};
  const g=launch(912,run);
  g.act("resume");g.act("object",depot.id);
  assert.equal(g.detail().materials.capacity,1);
  assert.equal(g.detail().materials.confirm,"装入挎包");
  g.act("fillMaterials");g.act("pack");
  waitFor(g,()=>!!g.saved().transport.depotTaken[depot.id]);
  const packed=snapshot(g);
  assert.equal(Object.values(packed.block.materialBag).reduce((a,b)=>a+b,0),2);
  assert.deepEqual(packed.campaign.mail,run.campaign.mail);
});
