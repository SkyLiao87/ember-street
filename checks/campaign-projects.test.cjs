const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const scripts=["localization.js","city.js","world.js","equipment.js","households.js","campaign.js"]
  .map(name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8"));
const [C,S,H,V,R]=vm.runInNewContext(scripts.join("\n")+"\n;[City,Street,Households,Transport,Rebuild]");
const copy=s=>JSON.parse(JSON.stringify(s));
function open(seed=0x391fa20) {
  S.setCity(seed);
  const s=S.fresh(seed);
  s.started=true;s.campaign=R.create();
  H.initialize(s);V.initialize(s);R.daily(s);
  return s;
}
function walk(s,place,point) {
  assert.ok(S.walkable(place,point.x,point.y),"the town marker must stand on traversable ground");
  const route=S.path(place,s.p,point);
  assert.ok(route.length || S.dist(s.p,point)<0.05,"there must be a street route to the marker");
  for (const turn of route) {
    for(let i=0;i<1300 && S.dist(s.p,turn)>0.001;i++) S.walkTo(s.p,turn,0.44,place);
    assert.ok(S.dist(s.p,turn)<0.001,"route crossed a blocked tile");
  }
}

test("the freight trestles use wood at one real door and record its watch",()=>{
  const s=open();s.day=8;
  assert.equal(R.target(s,"shift-home","en"),null);
  s.campaign.projects.water=true;s.campaign.projects.freight=true;s.bag.wood=1;s.block.materialBag.wood=1;
  const shiftView=R.view(s,"en"),q=s.campaign.gateShift,other=q.neighbor,a=s.block.people[other];
  assert.notEqual(shiftView.focus,shiftView.chapter);
  assert.ok(shiftView.actions.find(r=>r.id==="shift-"+other).enabled);
  s.sites[s.base].materials.wood=3;
  assert.match(shiftView.actions.find(r=>r.id==="shift-"+other).note,/for 2/);
  const door=R.target(s,"shift-"+other,"en");Object.assign(s.p,door);s.place="street";
  a.mode="scouting";a.x=door.x+5;
  const initialStock=a.stock,initialTimber=s.sites[s.base].stock;
  const period=S.dayLength(s)*2/11;
  const step=n=>{s.elapsed+=n;return R.workShift(s,n);};
  assert.match(R.perform(s,"shift-"+other,"en"),/Shift started/);
  step(period/2);R.finishShift(s);
  assert.equal(q.made,0);assert.equal(s.bag.wood,1);
  R.perform(s,"shift-"+other,"en");step(period/2);
  assert.equal(q.made,1);assert.equal(s.bag.wood,0);assert.equal(a.stock,initialStock);
  assert.equal(a.doorstep.timber,1);
  R.finishShift(s);assert.equal(R.target(s,"shift-home","en"),null);
  R.perform(s,"shift-"+other,"en");step(period);
  assert.equal(a.doorstep.timber,2);assert.equal(s.block.materialBag.wood,0);
  assert.equal(s.sites[s.base].materials.wood,3);assert.equal(s.sites[s.base].stock,initialTimber);
  assert.match(R.shiftLabel(s,"en"),/2\/2.*18:00/);
  step(S.dayLength(s)*10/11-s.elapsed);assert.equal(q.working,false);
  assert.match(R.shiftSummary(s,"en"),/Shift ended · 2 braces/);
  Object.assign(a,H.entrance(other));a.mode="home";H.tick(s,.02,()=>{});
  assert.equal(a.doorstep.timber || 0,0);assert.equal(a.stock,initialStock+2);
  s.phase="night";s.elapsed=0;H.dusk(s);H.absorb(s,other);H.closeWatch(s);
  assert.equal(R.shiftSummary(s,"en"),"");
  assert.match(R.view(s,"en").shiftReceipt,/2 braces cut.*used 1 brace in all/);
  assert.match(R.view(s,"zh-Hans").shiftReceipt,/白班|做了 2 根/);
  s.day++;s.phase="day";s.elapsed=0;R.daily(s);
  assert.equal(s.campaign.gateShift.made,0);assert.ok(R.view(s,"en").shiftReceipt);
});

test("shifts quote finishable work, keep finished braces at the old address, and never borrow another household's wood",()=>{
  const s=open();s.day=8;s.campaign.projects.freight=true;s.bag.wood=0;
  const old=s.base; s.sites[old].materials.wood=4;
  let action=R.view(s,"en").actions.find(a=>a.id==="shift-home");assert.match(action.note,/for 3/);
  const other=s.campaign.gateShift.neighbor;
  assert.equal(R.view(s,"en").actions.find(a=>a.id==="shift-"+other).enabled,false);
  const t=R.target(s,"shift-home","en");s.place="street";Object.assign(s.p,t);
  s.elapsed=S.dayLength(s)*8/11-.1; // Just over two town hours until the bell.
  const hp=s.sites[old].hp,stock=s.sites[old].stock;
  assert.match(R.view(s,"en").actions.find(a=>a.id==="shift-home").note,/for 1/);
  R.perform(s,"shift-home","en");
  const dt=S.dayLength(s)*2/11;s.elapsed+=dt;R.workShift(s,dt);
  assert.equal(s.sites[old].stock,stock+1);assert.equal(s.sites[old].materials.wood,3);
  s.elapsed+=.11;R.workShift(s,.11);assert.equal(s.campaign.gateShift.working,false);
  assert.match(R.perform(s,"shift-home","en"),/Too late to finish a brace/);
  assert.equal(s.sites[old].hp,hp);
  s.base="garage";s.phase="night";s.elapsed=0;H.dusk(s);H.closeWatch(s);
  assert.match(R.view(s,"en").shiftReceipt,/old address/);
});
function go(s,id) {
  const spot=R.target(s,id,"en");
  assert.ok(spot,id);
  if (spot.place!==s.place) {
    if (s.place!=="street") {
      walk(s,s.place,{x:2.24,y:4.91});
      Object.assign(s.p,S.gate(s.place,3.91));
      s.place="street";
    }
    if (spot.place!=="street") {
      walk(s,"street",S.gate(spot.place));
      s.place=spot.place;Object.assign(s.p,{x:2.24,y:4.75});
    }
  }
  walk(s,s.place,spot);
  return R.perform(s,id,"en");
}
test("the streetlight watch picks a living household at dusk and never adds blows to a saved night",()=>{
  const s=open();s.day=12;s.campaign.projects.power=true;s.campaign.power="clinic";
  assert.equal(H.relayHouse(s),undefined);
  s.campaign.power="street";
  const people=Object.values(s.block.people);
  for(const a of people) {
    a.hp=55;a.stock=3;
    const door=H.entrance(a.id);
    const start={x:door.x,y:door.y+4};
    assert.ok(S.walkable("street",start.x,start.y));
    const route=S.path("street",start,door);
    assert.ok(route.length);
    const distance=route.reduce((n,p,i)=>n+S.dist(i ? route[i-1] : start,p),0);
    assert.ok(distance/.8<6,"each attacker can reach its own door before impact");
  }
  people[0].hp=0;people[1].lifeState="vacant";people[2].stock=0;
  assert.match(R.view(s,"en").relayPlan,/Du/);
  s.phase="night";s.elapsed=0;H.dusk(s);
  const watch=s.block.history.at(-1);assert.equal(watch.relay.owner,"du");
  assert.equal(R.target(s,"relay"),null);
  s.elapsed=watch.relay.waves[0].at-15;
  const door=R.target(s,"relay","en");assert.ok(door);
  assert.equal(R.perform(s,"relay","en"),"");
  s.place="street";Object.assign(s.p,door);
  assert.match(R.perform(s,"relay","en"),/side door/);
  assert.match(R.relayView(s,"zh-Hans").text,/阿渡/);
  delete watch.relay;H.initialize(s);H.tick(s,.02,()=>{});
  assert.equal(watch.relay,undefined);assert.equal(R.relayView(s),null);
});
function pass(s,seconds,neighbors=false) {
  for (let t=0;t<seconds-1e-8;t+=0.1) {
    s.elapsed+=0.1;R.tick(s,0.1);
    if (neighbors) H.tick(s,0.1,()=>{});
  }
}

test("civic sites occupy distinct reachable districts with signs, day and night, across seeds",()=>{
  for (const seed of [0,1,77,0x391fa20,0xfffe5001,0xffffffff]) {
    const s=open(seed);
    const sites=R.landmarks(s);
    assert.equal(new Set(sites.map(p=>p.district)).size,3);
    const city=C.make(seed);
    const [pump,freight,power]=sites.map(p=>city.rooms.get(p.site));
    assert.ok(["station","school"].includes(pump.type));
    assert.equal(freight.type,"depot");
    assert.ok(["repair","depot"].includes(power.type));
    const hops=C.survey(seed,"street",{},"street").tiles;
    const ranks=sites.map(site=>hops.find(t=>t.id===site.district).hops);
    assert.ok(ranks[0]<ranks[1] && ranks[1]<ranks[2],ranks.join("/"));
    for (const p of sites) walk(s,"street",p);
    const legacy={...s,campaign:undefined};
    assert.equal(R.view(legacy),null);assert.equal(R.landmarks(legacy).length,0);
  }
});

test("one player, on foot, can build the three works with real public depot stock and arm the final night late",()=>{
  let s=open();
  for (const k of Object.keys(s.bag)) s.bag[k]=0;
  let changed=0;
  for (const [id,day] of [["water",4],["freight",9],["power",16]]) {
    s.day=day;s.elapsed=0;R.daily(s);
    assert.equal(R.perform(s,"build-"+id,"en"),"","remote spending is impossible");
    for (let trip=0;trip<15 && !s.campaign.projects[id];trip++) {
      const offer=R.target(s,"materials");
      const before=H.materialCount(V.depotStock(s,offer));
      assert.match(go(s,"materials"),/Loaded/);
      const n=H.materialCount(s.block.materialBag);
      assert.ok(n>0 && n<=2);
      assert.equal(H.materialCount(V.depotStock(s,offer)),before-n);
      const receipt=go(s,"build-"+id);
      assert.ok(receipt.length);
      changed+=n;
      s=copy(s);H.initialize(s);V.initialize(s);
    }
    assert.ok(s.campaign.projects[id],id+" could not be completed");
    assert.equal(R.perform(s,"build-"+id),"");
    assert.equal(s.campaign.completed[id],day);
  }
  assert.equal(changed,18);
  assert.equal(s.campaign.finalArmed,false);
  assert.equal(R.perform(s,"signal"),"","a circuit must be selected deliberately");
  assert.ok(go(s,"grid-base"));assert.equal(R.nightPower(s),"base");
  s.day=14;
  assert.equal(R.perform(s,"signal"),"","repairing earlier never starts the final watch early");
  s.day=16;
  assert.match(go(s,"signal"),/hold until the all-clear/i);
  assert.equal(s.campaign.finalArmed,true);
  assert.equal(R.perform(s,"grid-street"),"");
  assert.equal(copy(s).campaign.power,"base");
});

test("the loading bay is filled once by a travelling truck; in-transit cargo survives a reload",()=>{
  let s=open();s.day=4;
  R.daily(s);
  const initial=copy(s.campaign.delivery);
  assert.ok(initial);assert.equal(H.materialCount(s.campaign.publicStock),0);
  R.daily(s);pass(s,1);
  assert.notDeepEqual([s.campaign.delivery.x,s.campaign.delivery.y],[initial.x,initial.y]);
  s=copy(s);H.initialize(s);V.initialize(s);R.daily(s);
  pass(s,65);
  assert.equal(s.campaign.delivery,null);
  assert.deepEqual(copy(s.campaign.publicStock),{...initial.goods,fuel:3});
  const old=copy(s.campaign.publicStock);R.daily(s);pass(s,2);
  assert.deepEqual(copy(s.campaign.publicStock),old);
  const truck=s.transport.truck, bay=R.target(s,"load-yard");
  Object.assign(truck,{x:bay.x,y:bay.y});
  assert.match(go(s,"load-yard"),/Loaded/);
  assert.equal(H.materialCount(truck.materials)+truck.wood,old.wood+old.metal+old.parts+old.timber);
  assert.equal(H.materialCount(s.block.materialBag),0);
  const stock=copy(s.campaign.publicStock);
  assert.match(go(s,"provisions-yard"),/3.0 L/);
  assert.equal(s.transport.fuel,3);
  assert.equal(s.campaign.publicStock.food,stock.food-1);
  s.campaign.mode="endless";s.campaign.completedDay=16;s.day=18;R.daily(s);
  assert.equal(s.campaign.delivery,null);
  s.day=19;R.daily(s);assert.ok(s.campaign.delivery);
});

test("docked signed freight can be intercepted before the porter arrives; only a witness remembers",()=>{
  const opening=open();opening.day=10;opening.campaign.projects.water=true;opening.campaign.projects.freight=true;
  R.daily(opening);pass(opening,65);
  const owner=Object.keys(opening.campaign.reserved).find(k=>H.materialCount(opening.campaign.reserved[k])>0);
  assert.ok(owner);
  for (const witnessed of [false,true]) {
    const s=copy(opening),hold=s.campaign.reserved[owner],before=H.materialCount(hold);
    const porter=s.block.people[owner],point=R.target(s,"seize-"+owner);
    assert.deepEqual(copy(R.takeFreight(s,"rebuild-freight",owner,{timber:2})),{});
    assert.ok(go(s,"escort-"+owner));
    if (witnessed) Object.assign(porter,{x:point.x,y:point.y});
    const oldTrust=porter.trust;
    assert.match(go(s,"seize-"+owner),/Intercepted/);
    const taken=H.materialCount(s.block.materialBag)+s.block.haul;
    assert.equal(taken,before-H.materialCount(hold));
    assert.equal(porter.trust,oldTrust-(witnessed?2:0));
    Object.assign(porter,{x:point.x,y:point.y});
    const collected=R.takeFreight(s,"rebuild-freight",owner,{timber:2,wood:1,metal:1});
    assert.equal(taken+H.materialCount(collected),before);
    assert.equal(H.materialCount(s.campaign.reserved[owner]),0);
  }
});

test("the signed manifest is carried home over two real trips, including a reload with timber in transit",()=>{
  let s=open();
  s.day=10;s.campaign.projects.water=true;s.campaign.projects.freight=true;
  H.dawn(s);R.daily(s);
  while (s.campaign.delivery && s.elapsed<120) pass(s,0.1);
  const [owner]=Object.keys(s.campaign.reserved);
  assert.ok(owner);
  const startStock=s.block.people[owner].stock;
  assert.match(go(s,"escort-"+owner),/Manifest sent/);
  while (s.block.people[owner].pack!==2 && s.elapsed<240) pass(s,0.1,true);
  assert.equal(s.campaign.reserved[owner].timber,0);
  assert.equal(s.block.people[owner].stock,startStock);
  assert.equal(s.block.people[owner].mode,"returning");
  assert.equal(s.block.people[owner].workshop.loadSource,"rebuild-freight");
  s=copy(s);H.initialize(s);V.initialize(s);
  while (s.block.people[owner].stock===startStock && s.elapsed<420) pass(s,0.1,true);
  assert.equal(s.block.people[owner].stock,startStock+2);
  assert.ok(S.dist(s.block.people[owner],H.entrance(owner))<0.24);
  const receipt=()=>s.block.events.find(e=>e.owner===owner && e.kind.endsWith("Delivery") && e.source==="rebuild-freight");
  while (!receipt() && s.elapsed<640) pass(s,0.1,true);
  assert.ok(receipt(),"the second load should reach the household before dusk");
  assert.deepEqual(copy(receipt().goods),{wood:1,metal:1});
  assert.equal(H.materialCount(s.campaign.reserved[owner]),0);
});

test("a driver can choose timber, choose a recipient, and spend only cargo parked at that household",()=>{
  const s=open();s.day=10;s.campaign.projects={water:true,freight:true,power:false};
  s.campaign.freight={timber:4,wood:3,metal:3};
  const bay=R.target(s,"boards-freight"),car=s.transport.sedan;
  Object.assign(car,{x:bay.x,y:bay.y});
  assert.match(go(s,"boards-freight"),/3 × braces/);
  assert.equal(car.wood,3);
  assert.deepEqual(copy(s.campaign.freight),{timber:1,wood:3,metal:3});
  s.bag.wood=0;s.bag.metal=0;
  const actor=s.block.people.du,start=actor.stock,door=R.target(s,"deliver-du");
  assert.match(go(s,"deliver-du"),/Bring braces/);
  assert.equal(car.wood,3);
  Object.assign(car,{x:door.x,y:door.y});
  assert.match(go(s,"deliver-du"),/2 × braces/);
  assert.equal(car.wood,1);
  assert.equal(actor.stock+(actor.doorstep?.timber || 0)+actor.pack,start+2);
  assert.equal(H.materialCount(s.campaign.freight),7);
});

test("clinic batches consume cloth, survive reopening, and support treatment or doorstep aid",()=>{
  let s=open();s.day=12;s.campaign.projects={water:true,freight:true,power:true};
  s.bag.cloth=2;
  assert.ok(go(s,"grid-clinic"));
  assert.match(go(s,"make-pads"),/eight seconds/);
  pass(s,2);s=copy(s);
  assert.equal(go(s,"make-pads"),"");
  pass(s,6.1);
  assert.equal(s.campaign.clinic.pads,3);assert.equal(s.bag.cloth,1);
  s.p.hp=55;assert.ok(go(s,"treat"));assert.equal(s.p.hp,79);
  assert.ok(go(s,"take-pads"));assert.equal(s.bag.pads,2);
  const a=s.block.people.du;
  assert.ok(go(s,"aid-du"));assert.equal(s.bag.pads,1);
  assert.ok((a.doorstep?.pads || 0)+a.medicine+(a.medicalPack || 0)>=1);
  assert.ok(!go(s,"take-pads"));
  const text=R.view(s,"en");
  assert.doesNotMatch(JSON.stringify(text),/[\u3400-\u9fff]/);
  assert.equal(R.view(s,"zh-Hans").chapter,"五户点灯");
});

test("every morning offers one finite, reachable, localised request and leaves private stores alone",()=>{
  for (const seed of [0,77,0x391fa20,0xffffffff]) {
    const s=open(seed),types=[],sites=new Set(),privateBefore=copy(s.block.people.qiao.workshop.stock);
    for(let day=4;day<=16;day++) {
      s.day=day;
      R.daily(s);
      const journal=R.view(s,"en"),letter=journal.letters[0],entry=s.campaign.letters.find(e=>e.day===day);
      assert.equal(journal.letters.length,1);
      assert.equal(entry.day,day);
      assert.equal(R.view(s,"en").letters.length,1);
      assert.doesNotMatch([letter.title,letter.note,letter.to,letter.from].join(" "),/[\u3400-\u9fff]/);
      assert.match(R.view(s,"zh-Hans").letters[0].note,/[\u3400-\u9fff]/);
      const action=journal.actions.find(a=>a.id==="letter-get-"+day);
      assert.ok(action.enabled);
      const spot=R.target(s,action.id);
      walk(s,"street",spot);
      assert.ok(R.marks(s).some(m=>m.id==="campaign:"+action.id));
      assert.ok(s.campaign.letters.filter(e=>!e.state).length<=1);
      if(day<=15) { types.push(entry.kind);sites.add(entry.site); }
      if(day>4) assert.equal(s.campaign.letters.find(e=>e.day===day-1).state,"missed");
    }
    assert.equal(new Set(types).size,12);
    assert.ok(sites.size>6);
    assert.deepEqual(copy(s.block.people.qiao.workshop.stock),privateBefore);
  }
});

test("sealed dressings take real bag space, persist past dusk and pay one household only at its door",()=>{
  const opening=open();opening.day=4;
  R.daily(opening);
  const event=opening.campaign.letters[0], slots=R.view(opening,"en").letters[0].slots;
  assert.match(R.view(opening,"en").goal,/Restore the Firehouse pump/);
  opening.campaign.projects.water=true;
  assert.ok(R.view(opening,"en").goal.includes(R.view(opening,"en").letters[0].from));
  assert.equal(slots,1);
  opening.block.materialBag={wood:2};
  assert.match(go(opening,"letter-get-4"),/Clear 1 cargo slot/);
  assert.match(R.receipt(opening,"zh-Hans"),/先腾出 1 格/);
  opening.block.materialBag={};
  assert.match(go(opening,"letter-get-4"),/Sealed parcel collected/);
  assert.equal(H.bagSpace(opening),1);
  assert.equal(R.view(opening,"en").letters[0].carrier,"pack");
  assert.match(R.view(opening,"en").goal,/Deliver .* to Xiaoman or take it home/);
  assert.match(R.parcelLabel(opening.campaign,"en"),/Night-clinic dressings →/);
  assert.equal(R.perform(opening,"letter-get-4"),"");
  assert.equal(R.receipt(opening),"");
  assert.equal(opening.campaign.mail.length,1);
  opening.day=5;
  R.daily(opening);
  assert.deepEqual(copy(R.view(opening,"en").letters.map(l=>l.day)),[4,5]);
  const home=copy(opening),give=copy(opening);
  const finale=copy(opening);finale.day=15;finale.campaign.projects={water:true,freight:true,power:true};
  assert.match(R.view(finale,"en").goal,/main breaker/);
  const pads=home.bag.pads;
  assert.match(go(home,"letter-keep-4"),/Kept at home/);
  assert.equal(home.bag.pads,pads+2);
  assert.equal(home.block.people[event.to].medicine,give.block.people[event.to].medicine);
  assert.equal(R.perform(home,"letter-give-4"),"");
  assert.equal(home.campaign.mail.length,0);
  const recipient=give.block.people[event.to];
  recipient.mode="outbound";Object.assign(recipient,{x:10,y:8});
  const old=recipient.medicine;
  assert.match(go(give,"letter-give-4"),/Delivered to/);
  assert.equal(recipient.medicine,old);
  assert.equal(recipient.doorstep.pads,2);
  assert.equal(give.bag.pads,pads);
  const mailed=R.view(give,"en").receipts[0];
  assert.equal(mailed.text,R.receipt(copy(give),"en")+" · "+mailed.from);
  assert.match(mailed.text,/Waiting at the door/);
  assert.match(R.receipt(copy(give),"zh-Hans"),/已送到.+敷料/);
  assert.equal(R.perform(give,"letter-keep-4"),"");
  assert.equal(H.bagSpace(give),2);
  H.dusk(give);H.closeWatch(give);
  const finished=copy(give);finished.ending="won";
  assert.match(R.view(finished,"en").receipts.find(r=>r.day===4).text,/Cycle 5 door \d+/);
  give.day=6;R.daily(give);
  const next=R.view(give,"en").receipts.find(r=>r.day===4);
  assert.match(next.text,/Cycle 5 door \d+/);
  assert.ok(!R.target(home,"letter-get-4"));
});

test("a full-size parcel stays with its parked car and its old address through two reloads",()=>{
  let s=open();s.day=6;R.daily(s);
  const id="letter-get-6",source=R.target(s,id),original=copy(s.sites.home.materials);
  let car=s.transport.sedan;
  Object.assign(car,{x:source.x,y:source.y,wood:1});
  assert.equal(R.view(s,"en").letters[0].slots,2);
  assert.match(go(s,id),/Sealed parcel collected/);
  assert.equal(R.parcelSlots(car),2);
  assert.equal(V.used(car),3);
  assert.equal(V.space(car),0);
  s=copy(s);H.initialize(s);V.initialize(s);car=s.transport.sedan;
  assert.equal(V.used(car),3);
  assert.equal(H.bagSpace(s),2);
  assert.match(go(s,"letter-give-6"),/still at another location/);
  assert.equal(R.storeParcels(s,car),0);
  const home=S.gate("home");walk(s,"street",home);
  Object.assign(car,{x:home.x,y:home.y});
  assert.ok(V.unload(s,car));
  assert.equal(V.used(car),0);
  assert.deepEqual(copy(s.sites.home.materials),original);
  assert.equal(s.bag.pads,0);
  assert.equal(R.parcelSlots(s.sites.home),2);
  assert.equal(R.storeParcels(s,car),0);
  s.base="garage";s=copy(s);H.initialize(s);V.initialize(s);
  const at=R.target(s,id);
  assert.ok(S.dist(at,home)<0.4);
  assert.match(go(s,id),/Sealed parcel collected/);
  assert.equal(R.parcelSlots(s.campaign),2);
  assert.equal(R.parcelSlots(s.sites.home),0);
  assert.equal(R.parcelSlots(s.transport.sedan),0);
  assert.equal(H.bagSpace(s),0);
  assert.match(go(s,"letter-keep-6"),/Kept at home/);
  assert.equal(s.bag.pads,2);
  assert.equal(R.parcelSlots(s.campaign),0);
});

test("the handcart carries a real repair parcel, and a replacement family never inherits a signed lamp",()=>{
  const s=open();s.day=8;R.daily(s);
  let source=R.target(s,"letter-get-8");
  s.block.cart={x:source.x,y:source.y,pushing:true,wood:2};
  const oldSpace=H.cartSpace(s);
  assert.match(go(s,"letter-get-8"),/Sealed parcel collected/);
  assert.equal(H.cartSpace(s),oldSpace-2);
  const at=R.target(s,"letter-give-8"),e=s.campaign.letters[0],a=s.block.people[e.to],stock=a.stock;
  Object.assign(s.block.cart,{x:at.x,y:at.y});
  assert.match(go(s,"letter-give-8"),/2 × braces/);
  assert.equal(a.stock+(a.doorstep.timber || 0),stock+2);
  assert.equal(H.cartSpace(s),oldSpace);
  s.block.cart.pushing=false;
  s.day=12;R.daily(s);
  source=R.target(s,"letter-get-12");
  assert.match(go(s,"letter-get-12"),/Sealed parcel collected/);
  const envelope=s.campaign.letters.find(l=>l.day===12),h=s.block.people[envelope.to];
  Object.assign(h,H.entrance(h.id),{mode:"home",lifeState:"settled"});
  assert.match(go(s,"letter-give-12"),/Ceramic fuses/);
  assert.equal(R.houseCircuit(s,h.id),true);
  assert.equal(R.litPorches(s).length,0);
  s.phase="night";
  assert.deepEqual(copy(R.litPorches(s)),[{id:h.id,...H.entrance(h.id)}]);
  h.mode="outbound";assert.equal(R.houseCircuit(s,h.id),false);
  assert.equal(R.litPorches(s).length,0);
  h.mode="home";s.day++;assert.equal(R.houseCircuit(s,h.id),false);
  s.day--;h.callSign="新来的人";
  assert.equal(R.houseCircuit(s,h.id),false);
});

test("an addressed parcel can reach a surviving neighbour or be kept when every household has left",()=>{
  const opening=open();opening.day=4;R.daily(opening);
  assert.match(go(opening,"letter-get-4"),/Sealed parcel collected/);
  const old=opening.campaign.letters[0].to;
  const alternative=copy(opening);
  alternative.block.people[old].lifeState="vacant";
  const displayed=R.view(alternative,"en").letters[0].to;
  assert.ok(displayed && displayed!=="your home");
  assert.match(go(alternative,"letter-give-4"),/Delivered to/);
  const redirected=alternative.campaign.letters[0];
  assert.notEqual(redirected.to,old);
  assert.equal(redirected.issuedTo,old);
  assert.equal(alternative.block.people[old].medicine,0);
  for (const actor of Object.values(opening.block.people)) actor.lifeState="vacant";
  assert.equal(R.target(opening,"letter-give-4"),null);
  assert.equal(R.view(opening,"en").letters[0].to,"your home");
  assert.match(go(opening,"letter-keep-4"),/Kept at home/);
  assert.equal(opening.bag.pads,2);
});
