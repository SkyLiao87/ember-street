const test=require("node:test");
const assert=require("node:assert/strict");
const {launch,waitFor}=require("./game-run.cjs");

const scenarios={pump:{day:7,work:"water",dmg:16,drop:"seal"},
  rail:{day:11,work:"freight",dmg:20,drop:"tag"},relay:{day:15,work:"power",dmg:12,drop:"relay"}};

function fixture(id,options={}) {
  const b=scenarios[id], base=launch(24);
  base.act("newCampaign");
  const s=base.saved();
  s.day=b.day;
  s.place=s.base;
  s.p={x:2.24,y:4.6,hp:100};
  s.sites.home.stock=120;
  s.field.clubLevel=3;
  s.campaign.projects[b.work]=true;
  if(id==="relay") {
    s.campaign.finalArmed=true;
    s.campaign.power="street";
    Object.assign(s.campaign.projects,{water:true,freight:true});
  }
  const run=launch(24,s,options.language,{civic:options.civic ?? true});
  run.act("resume");
  run.act("night");
  waitFor(run,()=>{run.act("save");return run.saved().enemies.some(e=>e.elite);},90);
  run.act("save");
  // From this moment compare the actual spawned entity in isolation:
  // dispose of other wave members, use equal life and a known intact door.
  // This is NOT the autonomous full watch/campaign test.
  const isolated=run.saved();
  isolated.enemies=isolated.enemies.filter(e=>e.elite);
  isolated.waveIndex=100;
  isolated.p={x:2.24,y:4.60,hp:100};
  isolated.sites.home.hp=96;
  const g=launch(24,isolated,options.language,{civic:options.civic ?? true});
  g.act("resume");
  const enemy=()=>{g.act("save");return g.saved().enemies.find(e=>e.elite);};
  waitFor(g,()=>enemy()?.windup>0,35);
  return {g,enemy};
}

function strike(g,seconds) {
  g.act("hold",true);
  g.advance(seconds);
  g.act("hold",false);
  g.act("save");
}
function answerTo(g,enemy,id) {
  g.act("bossResponse");
  if(id==="pump") {
    waitFor(g,()=>enemy()?.recovery>0,5);
    g.act("hold",true);
    g.advance(.7);
    g.act("hold",false);
  }
  if(id==="rail") waitFor(g,()=>enemy()?.recovery>0,6);
}

for(const [id,spec] of Object.entries(scenarios)){
  test(id+" enters at its milestone, reads on reload, has a distinct consequence and counter",()=>{
    const normal=fixture(id,{civic:false}), bad=fixture(id), good=fixture(id);
    assert.equal(normal.enemy().boss,undefined);
    assert.equal(bad.enemy().boss,id);
    assert.equal(good.enemy().boss,id);
    const before=good.enemy();
    good.g.relaunch();good.g.act("resume");
    // No entry or effect is replayed by reopening during the tell.
    assert.equal(good.enemy().id,before.id);
    assert.equal(good.enemy().windup,before.windup);
    console.log(id,"warning",before.place,before.windup,before.hp,good.g.saved().sites.home.hp);
    const baseHp=good.g.saved().p.hp;
    const door=good.g.saved().sites.home.hp;
    bad.g.advance(id==="relay"?4.15:2.9);bad.g.act("save");
    assert(bad.g.saved().p.hp<baseHp);
    if(id==="relay") assert(bad.g.saved().p.hp<=baseHp-30,"both arcs hit");
    const beforeBadDoor=bad.g.saved().sites.home.hp;
    normal.g.advance(id==="relay"?4.15:2.9);normal.g.act("save");
    console.log(id,"legacy first heavy response omitted",normal.g.saved().p.hp,normal.g.saved().sites.home.hp);
    console.log(id,"miss",bad.g.saved().p.hp,beforeBadDoor,bad.enemy()?.recovery);
    answerTo(good.g,good.enemy,id);
    strike(good.g,1.2);
    let best=good.g.saved();
    console.log(id,"respond",best.p.hp,best.sites.home.hp,good.enemy()?.recovery,good.enemy()?.hp);
    if(id==="rail") assert(best.sites.home.hp>beforeBadDoor,"flipping saved the door");
    else if(id==="pump") {
      assert.equal(best.p.hp,baseHp,"retreat actually left the splash radius");
      assert(best.sites.home.hp<door,"no free protection for the door");
    } else {
      assert.equal(best.civic.night.cut,true);
      assert.equal(best.campaign.power,"street","keeps assigned circuit for tomorrow");
      assert.equal(best.p.hp,baseHp);
    }
    for(let repeat=0;repeat<4 && !good.g.saved().civic.bounties[id];repeat++){
      if(good.enemy()?.windup>0)answerTo(good.g,good.enemy,id);
      strike(good.g,3.8);
    }
    best=good.g.saved();
    assert.deepEqual(best.civic.bounties[id],{day:spec.day,place:"home",collected:false});
    const foes=best.foeCount;
    good.g.relaunch();good.g.act("resume");
    assert(!good.enemy());
    good.g.act("civic","claim");
    assert.equal(good.g.saved().civic.pack[spec.drop],undefined,"no overnight pickup");
    if(id==="relay"){
      strike(good.g,180);
      assert.equal(good.g.status().ending,"won");
      good.g.act("campaign","continue");
    } else {
      strike(good.g,145);
    }
    assert(good.g.saved().foeCount>=foes);
    good.g.act("civic","claim");
    good.g.act("civic","claim");
    assert.equal(good.g.saved().civic.pack[spec.drop],1);
    good.g.relaunch();good.g.act("resume");
    good.g.act("civic","claim");
    assert.equal(good.g.saved().civic.pack[spec.drop],1);
    console.log(id,"old heavy",normal.enemy().max,"named",before.max,"wrong",bad.g.saved().p.hp,beforeBadDoor,"counter",best.p.hp,best.sites.home.hp);
  });
}

test("Kit effects are real: Runoff apron reduces splash, Arc liner reduces residual arcs, Last-light buffers one lethal blow",()=>{
  for(const [id,gear,expected] of [["pump",{pump:"apron"},89],["relay",{relay:"liner"},77]]){
    const f=fixture(id);const s=f.g.saved();
    s.civic.gear=gear;
    const g=launch(24,s,"zh-Hans",{civic:true});
    g.act("resume");
    g.advance(id==="relay"?4.15:2.9);g.act("save");
    assert.equal(g.saved().p.hp,expected);
  }
  const f=fixture("relay"), s=f.g.saved();
  s.sites.home.hp=0;s.sites.home.core=10;
  s.civic.gear={relay:"hold"};
  s.p={x:2.2,y:1.2,hp:100};
  Object.assign(s.enemies[0],{place:"home",x:2.8,y:3.45,windup:2.45});
  const g=launch(24,s,"zh-Hans",{civic:true});
  g.act("resume");
  g.advance(4.2);g.act("save");
  assert.equal(g.saved().sites.home.core,1);
  assert.equal(g.saved().civic.night.buffered,true);
  g.relaunch();g.act("resume");g.advance(7);g.act("save");
  assert.equal(g.saved().sites.home.core,0);
});

test("non-fast infection bites still mutate, but the sealed apron reduces HP loss at night",()=>{
  const f=fixture("pump"), s=f.g.saved();
  s.enemies=[{id:s.serial+1,place:"home",x:2.24,y:4.59,hp:3,cd:0,day:false,speed:1.2,sleep:false}];
  for(const [gear,hp] of [["apron",93],["seal",95]]){
    s.civic.gear={pump:gear};
    const g=launch(24,s,"zh-Hans",{civic:true});
    g.act("resume");g.advance(.2);g.act("save");
    assert.equal(g.saved().p.hp,hp);
    assert(g.saved().survival.exposure>0);
  }
});

test("holding the watch without repelling its boss advances the campaign without salvage",()=>{
  const f=fixture("pump"), s=f.g.saved();
  s.elapsed=119.8;
  assert(s.enemies.some(e=>e.boss==="pump"));
  const g=launch(24,s,"zh-Hans",{civic:true});g.act("resume");g.advance(.5);g.act("save");
  assert.equal(g.saved().day,8);
  assert.deepEqual(g.saved().block.history.at(-1).civic,{id:"pump",result:"held"});
  assert.equal(g.saved().civic.bounties.pump,undefined);
  assert.equal(g.saved().civic.pack.seal,undefined);
  g.relaunch();g.act("resume");g.act("civic","claim");
  assert.equal(g.saved().civic.pack.seal,undefined);
});

test("Warden's first pulse and a temporary power cut each persist through reload",()=>{
  const {g,enemy}=fixture("relay");
  waitFor(g,()=>enemy()?.pulses===1,4);
  const before=enemy();
  assert(before.windup>0 && before.windup<=1.4);
  assert.equal(g.saved().p.hp,88);
  g.relaunch();g.act("resume");
  assert.equal(enemy().pulses,1);
  assert.equal(enemy().windup,before.windup);
  g.act("bossResponse");
  assert.equal(g.saved().civic.night.cut,true);
  assert.equal(enemy().windup,0);
  g.relaunch();g.act("resume");
  assert.equal(g.saved().civic.night.cut,true);
  assert.equal(g.saved().campaign.power,"street");
  assert(enemy().recovery>0);
  const unchanged=g.saved().p.hp;
  g.advance(1.5);g.act("save");
  assert.equal(g.saved().p.hp,unchanged);
});

test("two-step retreat keeps the chosen street circuit live and still gives a Warden counter window",()=>{
  const {g,enemy}=fixture("relay");
  g.act("ground",{x:1.18,y:2.5});
  waitFor(g,()=>enemy()?.pulses===1,4);
  waitFor(g,()=>enemy()?.recovery>0,4);
  assert.equal(g.saved().p.hp,100);
  assert.equal(g.saved().civic.night.cut,false);
  assert.equal(g.saved().campaign.power,"street");
  g.act("hold",true);g.advance(2.4);g.act("hold",false);g.act("save");
  assert(g.saved().enemies[0]?.hp<34 || g.saved().civic.bounties.relay);
});

test("isolated correct/missed tell × bare/equipped: mitigation never replaces the counter",()=>{
  const matrix={
    pump:{kit:"apron",bare:[84,84],kitHit:[89,84],safe:[100,84],seconds:2.9},
    rail:{kit:"sign",bare:[80,69],kitHit:[80,69],safe:[100,96],seconds:2.9},
    relay:{kit:"liner",bare:[67,74],kitHit:[77,74],safe:[100,96],seconds:4.15}
  };
  for(const [id,t] of Object.entries(matrix)){
    const state=fixture(id).g.saved();
    for(const equipped of [false,true])for(const correct of [false,true]){
      const input=structuredClone(state);
      if(equipped)input.civic.gear={[id]:t.kit};
      const g=launch(24,input,"zh-Hans",{civic:true});
      g.act("resume");
      if(correct)g.act("bossResponse");
      g.advance(t.seconds);g.act("save");
      const result=g.saved();
      const observed=[result.p.hp,result.sites.home.hp];
      assert.deepEqual(observed,correct?t.safe:equipped?t.kitHit:t.bare);
      if(id==="relay")assert.equal(result.civic.night.cut,correct);
      console.log("matched",id,equipped?t.kit:"bare",correct?"answer":"miss",observed.join("/"));
    }
  }
});
