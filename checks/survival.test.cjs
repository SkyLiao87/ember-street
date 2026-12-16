const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {runInNewContext} = require("node:vm");
const {launch,waitFor} = require("./game-run.cjs");

const code=["city.js","world.js","survival.js"].map(f=>readFileSync(join(__dirname,"..",f),"utf8")).join("\n");
const {Street,Survival,City}=runInNewContext(code+"\n;({Street,Survival,City})");
function start() {
  const s=Street.fresh(78);
  Street.setCity(s.citySeed);
  s.started=true;
  Survival.initialize(s);
  return s;
}
const item=(s,kind)=>s.survival.lots.find(l=>l.kind===kind);
const eat=(s,kind)=>Survival.use(s,"lot-"+item(s,kind).id);

test("cabinet food keeps its age in the pack, with different best-before dates and permanent spoilage",()=>{
  const s=start();
  const grocer=Array.from(City.make(s.citySeed).rooms.values()).find(b=>b.type==="grocer");
  s.sites[grocer.id]=Street.newSite(grocer);
  Survival.initialize(s);
  s.elapsed=100;
  assert.match(Survival.inspect(s,grocer.id,0),/熟肉 · 临期/);
  Survival.collect(s,grocer.id,0);
  Survival.collect(s,"home",2);
  assert.ok(item(s,"meat").until<item(s,"bread").until && item(s,"bread").until<item(s,"greens").until);
  s.elapsed=120;
  assert.match(Survival.inspect(s,"clinic",2),/熟肉 · 已腐坏/);
  assert.match(Survival.view(s).lots.find(l=>l.id==="lot-"+item(s,"meat").id).name,/已腐坏/);
  const old=s.survival.satiety;
  assert.match(eat(s,"meat"),/丢弃/);
  assert.equal(s.survival.satiety,old);
  assert.ok(eat(s,"bread") && eat(s,"greens") && eat(s,"can"));
  assert.equal(Survival.view(s).diet.length,3);
  assert.ok(Survival.view(s).rate>8);
  s.day=4;
  assert.equal(Survival.view(s).diet.length,0);
  assert.ok(Survival.view(s).lots.some(r=>r.name.includes("密封完好")));
});

test("rations and dried fruit keep their shelf life and affect different supplies",()=>{
  const s=start();
  const rooms=Array.from(City.make(s.citySeed).rooms.values());
  const school=rooms.find(b=>b.type==="school"), grocer=rooms.find(b=>b.type==="grocer");
  for (const b of [school,grocer]) s.sites[b.id]=Street.newSite(b);
  Survival.initialize(s);
  const food=s.bag.food;
  assert.match(Survival.inspect(s,school.id,1),/压缩口粮 · 密封完好/);
  assert.match(Survival.inspect(s,grocer.id,1),/密封果干 · 密封完好/);
  Survival.collect(s,school.id,1);
  Survival.collect(s,grocer.id,1);
  assert.equal(s.bag.food,food+3,"only the three cans count as trading food");
  const loaded=JSON.parse(JSON.stringify(s)); Survival.initialize(loaded);
  assert.equal(item(loaded,"dryRation").until,8);
  assert.equal(item(loaded,"driedFruit").until,5);
  const water=loaded.survival.hydration;
  loaded.survival.satiety=30;
  loaded.p.hp=68;
  assert.match(Survival.view(loaded).lots.find(x=>x.name.includes("压缩口粮")).detail,/口渴 \+10/);
  assert.match(eat(loaded,"dryRation"),/水分减少 10/);
  assert.equal(loaded.survival.satiety,68);
  assert.equal(loaded.survival.hydration,water-10);
  assert.equal(loaded.p.hp,68);
  assert.match(eat(loaded,"driedFruit"),/密封果干/);
  assert.equal(loaded.survival.hydration,water-10);
  assert.deepEqual([...Survival.view(loaded).diet],["谷物","果蔬"]);
  assert.equal(loaded.bag.food,food+3);
  s.day=6;
  assert.match(eat(s,"driedFruit"),/丢弃/);
  assert.ok(Survival.view(s).lots.some(x=>x.name.includes("压缩口粮") && !x.name.includes("腐坏")));
});

test("old cans stay spendable for trade, expire once, and never come back on load",()=>{
  const s=start(); Survival.collect(s,"clinic",2);
  assert.equal(s.bag.food,3);
  s.bag.food--; Survival.view(s);
  assert.equal(item(s,"can").count,2);
  s.day=122; s.campaign={}; Survival.clearWatch(s);
  assert.equal(s.bag.food,0);
  assert.equal(Survival.use(s,"eat-can"),"");
  Survival.collect(s,"home",2);
  assert.equal(s.bag.food,0);
  const loaded=JSON.parse(JSON.stringify(s)); Survival.initialize(loaded);
  assert.equal(loaded.bag.food,0);
  assert.equal(loaded.survival.lots.filter(l=>l.kind==="can").reduce((n,l)=>n+l.count,0),3);
  loaded.bag.food++; Survival.initialize(loaded);
  assert.equal(loaded.bag.food,1);
  assert.ok(Survival.use(loaded,"eat-can"));
  assert.equal(loaded.bag.food,0);
});

test("only water can be made fresh again, and the stove stays at the base that installed it",()=>{
  const s=start();
  Survival.collect(s,"garage",2); Survival.collect(s,"clinic",2);
  s.day=3;
  const old=item(s,"water"), meatDate=item(s,"meat").until;
  assert.equal(Survival.use(s,"lot-"+old.id),"");
  assert.match(Survival.use(s,"filter"),/净水/);
  assert.equal(s.survival.filters,0);
  assert.equal(Survival.use(s,"filter"),"");
  s.bag.metal=2;
  assert.equal(Survival.use(s,"stove"),"");
  s.place=s.base;
  assert.ok(Survival.use(s,"stove")); assert.equal(s.bag.metal,0);
  const wood=s.bag.wood;
  assert.ok(Survival.use(s,"boil"));
  assert.equal(s.bag.wood,wood-1);
  assert.equal(item(s,"meat").until,meatDate);
  s.base=s.place="clinic";
  assert.equal(Survival.use(s,"boil"),"");
  assert.equal(s.sites.home.stove,true);
  s.base=s.place="home"; s.bag.wood=0;
  assert.equal(Survival.use(s,"boil"),"");
  s.day=6;
  const dirty=Survival.view(s).lots.filter(l=>l.icon==="dirtyWater");
  assert.equal(dirty.length,1);
  assert.match(dirty[0].name,/瓶装水 ×3 · 污浊/);
  assert.equal(dirty[0].enabled,false);
});

test("light and full training share a cycle limit and interrupted training costs nothing",()=>{
  const g=launch(28);g.act("resume");g.act("save");
  const old=g.saved();old.place=old.base;old.p={x:2.24,y:4.51,hp:72};
  old.survival.hydration=23;old.survival.satiety=23;
  const limited=launch(28,old);limited.act("resume");
  const tools=()=>limited.detail().survival.tools;
  assert.equal(tools().find(r=>r.id==="train").enabled,false);
  assert.equal(tools().find(r=>r.id==="train-light").enabled,true);
  limited.act("provision","train-light");limited.advance(2);
  limited.act("ground",{x:2.7,y:4.52});limited.advance(4.2);
  assert.equal(limited.detail().survival.fitness,35);
  limited.act("provision","train-light");limited.advance(4.2);limited.act("save");
  assert.equal(limited.detail().survival.fitness,38);
  assert.equal(limited.saved().survival.trained,1);
  limited.relaunch();limited.act("resume");
  assert.ok(tools().filter(r=>r.id.startsWith("train")).every(r=>!r.enabled));
  assert.ok(limited.saved().survival.hydration<=20);
});

test("successful bites incubate at game speed and injections stop both active and pending mutation",()=>{
  const s=start(), baseline=Survival.view(s).rate;
  Survival.bite(s); Survival.bite(s);
  Survival.step(s,2,false);
  assert.equal(s.survival.exposure,24); assert.equal(s.survival.mutation,3);
  const resumed=JSON.parse(JSON.stringify(s)); Survival.initialize(resumed);
  Survival.step(resumed,20,false);
  assert.equal(resumed.survival.mutation,24);
  assert.equal(Survival.use(resumed,"inject"),"");
  resumed.place=resumed.base; resumed.p.hp=50;
  eat(resumed,"can"); Survival.clearWatch(resumed); Survival.step(resumed,5,true);
  assert.equal(resumed.survival.mutation,24);
  for(let i=0;i<20;i++) Survival.bite(resumed);
  Survival.step(resumed,80,false);
  assert.equal(resumed.survival.mutation,100); assert.ok(Survival.view(resumed).rate<baseline);
  Survival.collect(resumed,"clinic",0);
  assert.ok(Survival.use(resumed,"inject")); Survival.step(resumed,80,true);
  assert.equal(resumed.survival.mutation,0); assert.equal(resumed.survival.exposure,0);
  assert.equal(resumed.survival.injectors,0); assert.equal(Survival.use(resumed,"inject"),"");
});

test("engine actions interrupt, finish and save kitchen jobs once, without refilling searched cabinets",()=>{
  let g=launch(28);g.act("resume");g.act("save");
  const old=g.saved();delete old.survival;
  old.sites.clinic.looted[0]=true;
  old.place="garage";old.p={x:7.18,y:3.72,hp:70};old.bag.metal=3;
  g=launch(28,old);g.act("edition","daylight");g.act("resume");g.act("sceneMark","loot:2");
  waitFor(g,()=>g.status().searched===1);
  assert.equal(g.saved().survival.injectors,0);
  g.act("visit","home");waitFor(g,()=>g.map().place==="home");g.act("provision","stove");
  const wood=g.status().bag.wood;
  g.act("provision","boil");g.advance(2);g.act("ground",{x:2.1,y:3.55});g.advance(4);
  assert.equal(g.status().bag.wood,wood);
  g.act("provision","boil");g.advance(4.2);assert.equal(g.status().bag.wood,wood-1);
  g.act("provision","train");g.advance(8.2);g.act("provision","train");g.advance(8.2);
  g.relaunch();g.act("resume");
  assert.equal(g.detail().survival.fitness,43);assert.equal(g.saved().sites.home.stove,true);
  assert.equal(g.saved().survival.lots.filter(l=>l.kind==="water").reduce((n,l)=>n+l.count,0),1);
});

test("infected contact applies one exposure per landed hit and ordinary hostile humans leave none",()=>{
  const init=launch(80);init.act("resume");init.act("save");const old=init.saved();
  const hp=old.p.hp;
  old.place="street";old.p.x=4.68;old.p.y=5.84;
  old.enemies=[{id:1000,place:"street",x:4.68,y:5.84,hp:2,max:2,cd:0,day:true,speed:.55,sleep:false}];
  const bitten=launch(80,old);bitten.act("resume");bitten.advance(.5);
  assert.equal(bitten.status().life,hp-5);assert.equal(bitten.detail().survival.exposure,12);
  bitten.advance(1.7);assert.equal(bitten.detail().survival.exposure,24);
  old.enemies=[];old.day=2;old.delivery.status="seized";old.delivery.chaseUntil=18;old.delivery.pursuers=[{x:old.p.x,y:old.p.y,cd:0}];
  const chased=launch(80,old);chased.act("resume");chased.advance(.15);
  assert.ok(chased.status().life<hp);
  assert.equal(chased.detail().survival.exposure,0);
});

test("the pack groups equal grades and uses the oldest bottle without giving its date to the rest",()=>{
  const s=start();
  Survival.collect(s,"home",2);
  const old=item(s,"water"), oldDate=old.until;
  Survival.collect(s,"garage",2);
  s.elapsed=70;Survival.use(s,"filter");
  const newer=s.survival.lots.find(l=>l.kind==="water" && l.id!==old.id);
  const stack=Survival.view(s).lots.find(r=>r.id==="lot-"+old.id);
  assert.match(stack.name,/瓶装水 ×2/);assert.match(stack.detail,/最早到期/);
  assert.ok(newer.until>oldDate);
  Survival.use(s,stack.id);
  assert.equal(item(s,"water").id,newer.id);
  s.day=3;s.elapsed=25;
  assert.ok(Survival.view(s).lots.some(r=>r.name.includes("瓶装水 ×1 · 清澈")));
});

test("rest recovery responds separately to diet, fitness, food reserves and hydration",()=>{
  const s=start(); s.place=s.base;
  const base=Survival.view(s).rate;
  assert.ok(Survival.use(s,"train"));
  assert.ok(Survival.view(s).rate>base);
  eat(s,"can");
  const fed=Survival.view(s).rate;
  assert.ok(fed>base);
  s.survival.hydration=5;
  assert.ok(Survival.view(s).rate<fed);
  s.survival.hydration=90;
  s.survival.satiety=5;
  assert.ok(Survival.view(s).rate<fed);
  s.survival.satiety=90;s.p.hp=50;
  Survival.step(s,60,false);assert.equal(s.p.hp,50);
  Survival.step(s,60,true);assert.equal(s.p.hp,50+fed);
});

test("a brute slamming the gate causes impact damage without applying a bite through the door",()=>{
  const init=launch(41);init.act("resume");init.act("night");init.act("save");
  const save=init.saved();save.place="home";save.p={x:2.24,y:4.82,hp:100};
  const point=Street.slamPoint("home","street","street");
  save.enemies=[{id:1001,place:"street",...point,elite:true,day:false,hp:28,max:28,windup:.06,recovery:0,speed:.97,cd:0}];
  const game=launch(41,save);game.act("resume");game.advance(.2);
  assert.equal(game.status().life,100-Street.heavyAttack.bodyDamage);
  assert.equal(game.status().exposure,0);
});
