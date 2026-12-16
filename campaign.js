"use strict";

// Civic works share the same streets, vehicles, materials and households as the three-night game.
const Rebuild = (() => {
  const works = {
    water: {day:4, name:["消防泵站","Firehouse pump"], icon:"water", cost:{metal:2,parts:1}},
    freight: {day:8, name:["铁路货运站","Rail freight terminal"], icon:"truck", cost:{wood:3,metal:3,parts:1}},
    power: {day:12, name:["滨河变电所","River substation"], icon:"lamp", cost:{wood:2,metal:3,parts:3}}
  };
  const names = {wood:["木料","wood"],metal:["废铁","scrap"],parts:["机件","parts"],timber:["撑木","braces"],
    cloth:["布条","cloth"],food:["罐头","rations"],pads:["敷料","dressings"]};
  const circuits = {base:["据点","home"],street:["街灯","streetlights"],clinic:["诊所","clinic"]};
  const chapters = [
    {art:"arrival",name:["西岸五户","Five households on the West Bank"],story:["河对岸的灯早就灭了。警报一响，西岸的五户人家就各自落闸。","The far bank went dark long ago. When the siren sounds, five households on the West Bank bar their doors."]},
    {art:"campaign-water",name:["让诊所开门","Open the clinic"],story:["阿岚把最后一卷干净的纱布放在窗边。消防站的水泵若能再转一圈，她就能把药架填起来。","Lan sets the last roll of clean gauze by the window. Run the old firehouse pump and she can start filling the shelves again."]},
    {art:"campaign-freight",name:["打通货运线","Reopen the freight line"],story:["河桥上响起一声短笛。老乔手里有货单，阿渡认得路。得先打开库门，让车有地方卸货。","A short horn sounds at the bridge. Qiao has a manifest and Du knows the road. The trucks need somewhere to unload."]},
    {art:"campaign-power",name:["五户点灯","Lights across the river"],story:["隔着黑水能看见变电所的瓷瓶。总闸合上时，第一路电要送往何处，由你来定。","Across the black water, the substation insulators catch the light. When the main switch closes, the first live circuit is yours to choose."]},
    {art:"campaign-power",name:["灯火之后","After the lights return"],story:["尸潮中还有脚步声，街口也会有新的车灯。留下的门、货和人，就是明天的西岸。","Footsteps still come during the siege. So do new headlights. Tomorrow starts with the doors, people and cargo that made it through this watch."]}
  ];
  const clinicTable = {place:"clinic",x:4.98,y:3.64};
  const yard = {id:"rebuild-yard",place:"street",x:5.48,y:7.46};
  const chooseLang = lang => lang || (typeof GameText!=="undefined" ? GameText.language() : "zh-Hans");
  const pair = (words,lang) => words[lang==="en" ? 1 : 0];
  const say = (lang,zh,en) => lang==="en" ? en : zh;
  const quantity = (stock,k) => stock?.[k] || 0;
  const count = stock => Households.materialCount(stock);
  const moved = (from,to,k,n) => {
    const amount=Math.max(0,Math.min(n,quantity(from,k)));
    if (amount) { from[k]-=amount; to[k]=quantity(to,k)+amount; }
    return amount;
  };
  const goodsText = (stock,lang) => Object.entries(stock).filter(([,n])=>n>0)
    .map(([k,n])=>n+" × "+pair(names[k],lang)).join(lang==="en" ? ", " : "、") || say(lang,"空","empty");
  function record(s,lang,zh,en) {
    s.campaign.lastReceipt={zh,en};
    return say(lang,zh,en);
  }
  function renderReceipt(s,lang,format) {
    return record(s,lang,format("zh-Hans"),format("en"));
  }
  function receipt(s,language) {
    const r=s.campaign?.lastReceipt;
    return r ? say(chooseLang(language),r.zh,r.en) : "";
  }
  const chapter = s => chapters[s.campaign.mode==="endless" ? 4 : s.day>=12 ? 3 : s.day>=8 ? 2 : s.day>=4 ? 1 : 0];

  function create() {
    return {mode:"story",projects:{water:false,freight:false,power:false},delivered:{water:{},freight:{},power:{}},
      completed:{},power:null,finalArmed:false,lastSupply:0,delivery:null,publicStock:{},freight:{},
      reserved:{},nextCall:{},clinic:{pads:0,remaining:0,yield:0},scoutDay:0};
  }

  let mappedSeed, mapped;
  function locations(s) {
    if (mappedSeed===s.citySeed && mapped) return mapped;
    const city=City.make(s.citySeed);
    const hops=new Map(City.survey(s.citySeed,"street",{},"street").tiles.map(t=>[t.id,t.hops]));
    const all=[...city.rooms.values()];
    function choose(zone,types,hopsTarget,exclude) {
      // Prefer the right use and neighbourhood, then actual street distance from the West Bank.
      const rank=b=>Math.abs(hops.get(b.district)-hopsTarget)*3+
        (city.places.get(b.district).zone===zone ? 0 : 14)+
        (types.includes(b.type) ? 0 : 40)+Math.max(0,types.indexOf(b.type));
      let best,score=Infinity;
      for (const b of all) {
        if (exclude.includes(b.district)) continue;
        const n=rank(b);
        if (n<score) { best=b; score=n; }
      }
      return best;
    }
    const pump=choose(2,["station","school"],2,[]);
    const terminal=choose(3,["depot"],6,[pump.district]);
    const substation=choose(4,["repair","depot"],10,[pump.district,terminal.district]);
    mapped={sources:{},byUse:{}};
    for (const b of all) (mapped.byUse[b.type] ??=[]).push(b);
    for (const [id,b] of Object.entries({water:pump,freight:terminal,power:substation})) {
      const door=Street.gate(b.id,4.78);
      mapped[id]={id:"rebuild-"+id,site:b.id,place:"street",x:door.x-0.64,y:door.y,district:b.district};
      mapped.sources[id]=[...city.depots.values()].sort((a,b)=>Street.dist(mapped[id],a)-Street.dist(mapped[id],b));
    }
    mappedSeed=s.citySeed;
    return mapped;
  }
  function landmarks(s) {
    if (!s.campaign) return [];
    const sites=locations(s);
    return Object.entries(works).map(([id,w])=>({...sites[id],id,icon:w.icon,online:s.campaign.projects[id],visible:s.day>=w.day}));
  }
  const station = (s,id) => id==="rebuild-yard" ? yard : id==="rebuild-freight" ? locations(s).freight : null;
  const stockAt = (c,id) => id==="rebuild-yard" ? c.publicStock : c.freight;
  function nextShipment(s) {
    const start=s.campaign.mode==="endless" ? s.campaign.completedDay+3 : 4;
    return s.day<start ? start : start+3*(Math.floor((s.day-start)/3)+1);
  }
  function isShipmentDay(s) {
    const start=s.campaign.mode==="endless" ? s.campaign.completedDay+3 : 4;
    return s.day>=start && (s.day-start)%3===0;
  }
  function daily(s) {
    const c=s.campaign;
    if(c && !s.ending && s.phase==="day") { letterDay(s); gateShift(s); }
    if (!c || s.ending || s.phase!=="day" || !isShipmentDay(s) || c.lastSupply===s.day || c.delivery) return;
    const large=c.projects.freight, end=large ? locations(s).freight : yard;
    const start=Households.cityExit(s);
    const path=Street.path("street",start,end);
    if (!path.length) return;
    c.lastSupply=s.day;
    const goods=large ? {wood:4,metal:4,parts:3,timber:4,food:3,cloth:3} : {wood:2,metal:3,parts:2,timber:2,food:2,cloth:2};
    const owner=large ? Households.roster(s).filter(p=>(p.id==="du" || p.id==="qiao") && p.lifeState==="settled") : [];
    c.delivery={...start,path,index:0,pointId:end.id,goods,fuel:large ? 6 : 3,
      owner:owner.length ? owner[Math.floor(s.day/3)%owner.length].id : null};
  }
  function unloadShipment(s,van) {
    const c=s.campaign, stock=stockAt(c,van.pointId);
    if (van.owner) {
      const hold=c.reserved[van.owner] ??= {};
      const share={wood:1,metal:1,timber:2};
      for (const [k,n] of Object.entries(share)) moved(van.goods,hold,k,n);
      c.nextCall[van.owner]={day:s.day,at:s.elapsed+45};
    }
    for (const [k,n] of Object.entries(van.goods)) moved(van.goods,stock,k,n);
    stock.fuel=quantity(stock,"fuel")+van.fuel;
    c.delivery=null;
    c.lastArrival={day:s.day,pointId:van.pointId};
  }
  function takeFreight(s,pointId,owner,wanted) {
    const c=s.campaign, actor=s.block?.people[owner],hold=c?.reserved[owner];
    if (!hold || !actor || pointId!=="rebuild-freight" || s.phase!=="day" ||
        Street.dist(actor,locations(s).freight)>1.3) return {};
    const goods={};
    for (const k of ["wood","metal","parts","timber"]) moved(hold,goods,k,Number.isFinite(wanted[k]) ? Math.floor(wanted[k]) : 0);
    return goods;
  }
  function tick(s,dt) {
    const c=s.campaign;
    if (!c || s.ending || dt<=0) return;
    signForCircuit(s);
    const clinic=c.clinic;
    if (clinic.remaining>0) {
      clinic.remaining=Math.max(0,clinic.remaining-dt);
      if (!clinic.remaining) { clinic.pads+=clinic.yield; clinic.yield=0; }
    }
    if (s.phase!=="day") return;
    if (c.projects.freight && c.gateShift?.day!==s.day) gateShift(s);
    for (const owner of Object.keys(c.nextCall)) {
      const call=c.nextCall[owner],hold=c.reserved[owner];
      if (!count(hold)) { delete c.nextCall[owner];continue; }
      if (s.day===call.day && s.elapsed<call.at) continue;
      if (!Households.roster(s).some(p=>p.id===owner && p.active)) {delete c.nextCall[owner];continue;}
      Households.dispatch(s,owner,locations(s).freight,hold);
      c.nextCall[owner]={day:s.day,at:s.elapsed+45};
    }
    const van=c.delivery;
    if (!van) return;
    let budget=4.8*dt;
    while (van.index<van.path.length && budget>0) {
      const stop=van.path[van.index],distance=Street.dist(van,stop);
      if (!Street.walkTo(van,stop,budget,"street")) break;
      budget-=distance;
      van.index++;
    }
    if (van.index===van.path.length) unloadShipment(s,van);
  }
  function nightPower(s) {
    if (s.phase==="night" && s.civic?.night?.day===s.day && s.civic.night.cut) return null;
    return s.campaign?.projects.power ? s.campaign.power : null;
  }
  function relayView(s,language) {
    if (!s.campaign || s.phase!=="night" || s.ending) return null;
    const watch=s.block.history.at(-1), call=watch?.relay;
    if (!call || call.dismissed || watch.closed || s.elapsed<call.waves[0].at-16) return null;
    const lang=chooseLang(language), name=localeName(call.name,lang);
    const open=Households.relayOpen(s,call), stopped=call.waves.filter(w=>w.stopped).length;
    const near=s.place==="street" && Street.dist(s.p,Households.entrance(call.owner))<1.25;
    const enRoute=s.campaign.trip==="relay";
    const status=open ? (near ? say(lang,"按住挥击","Hold to strike") : say(lang,"侧门求援","Gate call")) :
      s.block.people[call.owner].hp<=0 ? say(lang,"侧门已破","Gate breached") : say(lang,"警报解除","All clear");
    const site=s.sites[s.base];
    const note=say(lang,"到侧门拦截带菱标的感染者。自家门 "+site.hp+"/"+site.max+"，离开后仍会受袭。",
      "Intercept the two diamond-marked infected at the side door. Your own gate ("+site.hp+"/"+site.max+") is still under attack.");
    const home=s.place===s.base;
    const action=open ? (near ? "relay-home" : enRoute ? "" : "relay") : (call.answered && !home ? "relay-home" : "relay-hide");
    const button=action==="relay" ? say(lang,"去支援","Respond") : action==="relay-home" ? say(lang,"回家","Go home") :
      action==="relay-hide" ? say(lang,"收起","Got it") : say(lang,"前往中","En route");
    return {text:name+" · "+status+" · "+stopped+"/"+call.waves.length,button,action,note};
  }
  function relayReceipt(watch,language) {
    const call=watch?.relay;
    if (!call || !watch.closed || !call.waves.some(w=>w.foe || w.settled)) return "";
    const lang=chooseLang(language), name=localeName(call.name,lang), row=watch.gates[call.owner];
    const stopped=call.waves.filter(w=>w.stopped).length, total=call.waves.length;
    return say(lang,"第"+watch.day+"轮 · "+name+"侧门截住 "+stopped+"/"+total+" 只。该户门余 "+row.endHp+"，自家门余 "+watch.gates.player.endHp+"。",
      "Cycle "+watch.day+" · "+name+"'s side door: "+stopped+"/"+total+" intercepted. Their gate ended at "+row.endHp+", yours at "+watch.gates.player.endHp+".");
  }
  const pending = s => Object.keys(works).find(id=>s.day>=works[id].day && !s.campaign.projects[id]);
  function missing(s,id) {
    const result={};
    for (const [k,n] of Object.entries(works[id].cost)) {
      const left=n-quantity(s.campaign.delivered[id],k);
      if (left>0) result[k]=left;
    }
    return result;
  }
  function roomAtHand(s,p,loading=false) {
    const driver=Transport.driver(s), cars=Transport.fleet(s);
    const nearby=car=>car && Transport.near(s,car) && Street.dist(car,p)<1.55 && (!loading || Transport.space(car)>0);
    return nearby(driver) ? driver : cars.filter(nearby).sort((a,b)=>Street.dist(a,p)-Street.dist(b,p))[0];
  }
  function sourceDepot(s,id) {
    const keys=id ? Object.keys(missing(s,id)) : Households.materialKeys;
    let best,coverage=0;
    for (const spot of locations(s).sources[id || "freight"]) {
      const stock=Transport.depotStock(s,spot);
      const has=keys.filter(k=>quantity(stock,k)>0).length;
      if (has===keys.length) return spot;
      if (has>coverage) { best=spot;coverage=has; }
    }
    return best;
  }
  function localeName(text,lang) {
    return typeof GameText==="undefined" ? text : GameText.text(text,lang);
  }
  function address(s,id,lang) {
    const point=locations(s)[id];
    const tile=City.make(s.citySeed).places.get(point.district);
    return localeName(tile.name,lang)+" · "+localeName(City.building(point.site).name,lang);
  }
  const records = s => Households.roster(s);

  // The freight crew lends one set of trestles per day. Once a brace is cut,
  // the rest of that day's timber stays at the same address.
  const shiftRate=24, shiftLimit=3;
  const bracesEn=n=>n===1 ? "1 brace" : n+" braces";
  const braceTime=s=>Street.dayLength(s)*2/11;
  const closingTime=s=>Street.dayLength(s)*10/11; // 18:00; the siren sounds at 19:00.
  function gateShift(s) {
    const c=s.campaign;
    if (!c?.projects.freight || s.day<8 || s.phase!=="day" || s.ending) return null;
    if (c.gateShift?.day===s.day) return c.gateShift;
    const people=Object.values(s.block.people).filter(a=>a.lifeState==="settled" && a.hp>0);
    people.sort((a,b)=>a.stock-b.stock || a.hp/a.max-b.hp/b.max);
    const neighbor=people[0]?.id;
    return c.gateShift={day:s.day,neighbor,who:neighbor && Households.nameOf(s,neighbor),made:0,work:0};
  }
  function shiftDoor(s,q,owner) {
    if (owner==="home") return {...Street.gate((q.working || q.made) && q.base || s.base,3.8),place:"street"};
    const a=s.block.people[owner];
    if (owner!==q.neighbor || !a || a.lifeState!=="settled" || Households.nameOf(s,owner)!==q.who) return null;
    return {...Households.entrance(owner),place:"street"};
  }
  function shiftName(s,q,owner,lang) {
    return localeName(owner==="home" ? Street.building((q.working || q.made) && q.base || s.base).name : q.who,lang);
  }
  function shiftWood(s,q,owner) {
    const stocks=[s.bag,s.block.materialBag];
    if (owner==="home") stocks.push(s.sites[(q.working || q.made) && q.base || s.base]?.materials);
    return stocks.filter(stock=>stock?.wood>0);
  }
  function shiftYield(s,q,owner) {
    const sameAddress=owner!=="home" || q.made || q.base===s.base;
    const carried=q.owner===owner && sameAddress ? q.work : 0;
    const timeLeft=Math.max(0,closingTime(s)-s.elapsed);
    const wood=shiftWood(s,q,owner).reduce((sum,stock)=>sum+stock.wood,0);
    return Math.max(0,Math.min(shiftLimit-q.made,wood,Math.floor((timeLeft+carried+.00001)/braceTime(s))));
  }
  function shiftLabel(s,language) {
    const q=s.campaign?.gateShift;
    if (!q?.working) return "";
    const lang=chooseLang(language);
    const planned=q.planned ?? shiftLimit;
    return say(lang,"撑木 ","Braces ")+q.made+"/"+planned+" · "+
      (q.made>=planned ? say(lang,"留守至 18:00","On watch until 18:00") : Math.min(99,Math.floor(100*q.work/braceTime(s)))+"%")+
      " · "+shiftName(s,q,q.owner,lang);
  }
  function shiftSummary(s,language) {
    const q=s.campaign?.gateShift;
    if (!q?.atBell || s.ending || s.phase!=="day" || q.day!==s.day) return "";
    const lang=chooseLang(language);
    return say(lang,"已收班 · 撑木 "+q.made+" 根","Shift ended · "+bracesEn(q.made))+" · "+shiftName(s,q,q.owner,lang);
  }
  function shiftBench(s) {
    const q=s.campaign?.gateShift;
    if (!q?.working || s.phase!=="day" || s.place!=="street") return null;
    const door=shiftDoor(s,q,q.owner);
    return door && {x:door.x+.68,y:door.y+.38,made:q.made};
  }
  function finishShift(s,reason) {
    const q=s.campaign?.gateShift;
    if (!q?.working) return "";
    q.working=false;
    q.atBell=reason==="bell";
    const message=renderReceipt(s,chooseLang(),l=>{
      const place=shiftName(s,q,q.owner,l);
      const stop=reason==="danger" ? say(l,"附近有危险，已收工。","Danger nearby. Shift stopped.") :
        say(l,"已收工。","Shift ended.");
      return stop+" "+say(l,place+"今天制成撑木 "+q.made+" 根。",place+" · "+bracesEn(q.made)+" cut today.");
    });
    return message;
  }
  function startShift(s,q,owner,lang) {
    if (!q || q.working || (q.made && q.owner!==owner)) return "";
    if (!shiftWood(s,q,owner).length) return record(s,lang,"门前没有可用的木料。","There is no wood here to cut.");
    if (!shiftYield(s,q,owner)) return record(s,lang,"收班前已经做不完一根撑木，木料留着。","Too late to finish a brace before the bell. You keep the wood.");
    if (Transport.driver(s)) Transport.park(s);
    const address=owner==="home" ? (q.made && q.base || s.base) : null;
    if (q.owner!==owner || q.base!==address) q.work=0;
    Object.assign(q,{owner,base:address,working:true,planned:q.made+shiftYield(s,q,owner)});
    return record(s,lang,"木工开班。每两小时做一根撑木，点「收工」可提前离开。",
      "Shift started. Cut one brace every two town hours. Clock out whenever you like.");
  }
  function workShift(s,dt) {
    const q=s.campaign?.gateShift;
    if (!q?.working) return "";
    const p=shiftDoor(s,q,q.owner);
    if (s.ending || s.phase!=="day" || q.day!==s.day || !p || s.place!==p.place || Street.dist(s.p,p)>1.05) return finishShift(s);
    if (q.made<(q.planned ?? shiftLimit)) {
      q.work+=Math.max(0,Math.min(dt,closingTime(s)-(s.elapsed-dt)));
      if (q.work+.000001>=braceTime(s)) {
        const [wood]=shiftWood(s,q,q.owner);
        if (!wood) { q.work=0; return finishShift(s); }
        if (q.owner==="home") s.sites[q.base].stock++;
        else if (!Households.receiveAid(s,q.owner,{timber:1})) return finishShift(s);
        wood.wood--;q.made++;q.work=Math.max(0,q.work-braceTime(s));
      }
    }
    if (s.elapsed>=closingTime(s)) return finishShift(s,"bell");
    return "";
  }
  function shiftReceipt(s,lang) {
    const watch=s.block.history.findLast(w=>w.closed && w.gateShift);
    if (!watch) return "";
    const q=watch.gateShift, place=localeName(q.place,lang), row=watch.gates[q.gate];
    const cut=say(lang,"第"+watch.day+"轮 · 给"+place+"做了 "+q.made+" 根撑木。","Cycle "+watch.day+" · "+bracesEn(q.made)+" cut for "+place+".");
    if (!row) return cut+" "+say(lang,"撑木留在原址。","The braces stayed at the old address.");
    return cut+" "+say(lang,"这扇门守门时共用 "+row.spent+" 根，警报解除时耐久 "+row.endHp+"。","That door used "+bracesEn(row.spent)+" in all and had "+row.endHp+" durability at the all-clear.");
  }
  // Sealed parcels stay with their physical carrier. The waybill records the destination,
  // while vehicle and site storage continue to own the actual parcel after parking or moving.
  const mailKinds = [
    {source:"pharmacy",slots:1,goods:{pads:2},name:["夜诊敷料包","Night-clinic dressings"],why:["夜诊药架只剩拆过封的纱布。","The night shelf is down to opened gauze."]},
    {source:"school",slots:1,goods:{pads:1},name:["校医室急救袋","School first-aid pouch"],why:["上轮尸潮里搬担架时，最后一份敷料用掉了。","The stretcher crew used the last dressing during the siege."]},
    {source:"laundry",slots:2,goods:{pads:2},name:["密封洁净布卷","Wrapped linen rolls"],why:["伤员换下的布不能再用，洗衣店还有封好的净布。","Used linen cannot go back on a wound. The laundry kept a clean roll sealed."]},
    {source:"station",slots:1,goods:{pads:2},name:["消防急救盒","Firehouse medical box"],why:["一张行军床空了出来，急救盒却见了底。","There is a spare cot and an empty first-aid box."]},
    {source:"depot",slots:2,goods:{timber:2},name:["门柱撑木","Doorpost braces"],why:["尸潮中撞歪的门柱，得用成对的撑木顶住。","A bent doorpost needs a matched pair of braces."]},
    {source:"repair",slots:1,goods:{metal:1,parts:1},name:["铰链铆钉盒","Hinge rivet tin"],why:["门扇还在，铰链上少了一排铆钉。","The door held. A row of hinge rivets did not."]},
    {source:"bakery",slots:2,goods:{wood:2},name:["短榉木门闩","Beech door bars"],why:["街坊量过断闩的尺寸，面包坊后门那根恰好合适。","The baker's spare bar matches the broken latch."]},
    {source:"office",slots:1,goods:{metal:2},name:["钢门扣板","Steel strike plates"],why:["每撞一次门扣就松一点，需要两块钢板分担。","The latch shakes loose on every hit. A pair of steel plates can spread the load."]},
    {source:"repair",slots:1,goods:{parts:1},name:["瓷座保险丝","Ceramic fuses"],why:["门廊灯能亮一夜，前提是把烧断的瓷座换下来。","A replacement fuse can keep the porch lit for one watch."]},
    {source:"office",slots:1,goods:{parts:1,metal:1},name:["铜接线端子","Copper terminals"],why:["电线接到了窗下，还差一对能咬紧的端子。","The cable reaches the window but its terminals no longer grip."]},
    {source:"station",slots:2,goods:{parts:2},name:["应急灯电源盒","Emergency lamp pack"],why:["守夜的人要看清门槛，消防站寄出了备用电源。","The watch needs to see the threshold. The firehouse has a spare lamp pack."]},
    {source:"school",slots:1,goods:{parts:1,metal:1},name:["走廊灯继电器","Corridor light relay"],why:["走廊灯一闪一灭，更换继电器能撑过下一夜。","A spare relay can carry the flickering hall light through the next watch."]}
  ];
  const parcelSlots=holder=>(holder?.mail || []).reduce((n,p)=>n+(mailKinds[p.kind]?.slots || 0),0);
  function parcelLabel(holder,language) {
    const lang=chooseLang(language);
    return (holder?.mail || []).filter(p=>mailKinds[p.kind])
      .map(p=>pair(mailKinds[p.kind].name,lang)+(p.who ? " → "+localeName(p.who,lang) : "")).join(" · ");
  }
  function streetAddress(seed,site,lang) {
    const b=City.building(site);
    return localeName(City.make(seed).places.get(b.district).name,lang)+" · "+localeName(b.name,lang);
  }
  function recordParcelWatch(s,e) {
    if(!e.closed || e.state==="missed") return;
    const day=Math.max(e.closed,e.signedDay || 0);
    if(e.watch?.day===day) return;
    const watch=s.block.history.find(w=>w.day===day && w.closed);
    if(!watch || e.state==="home" && watch.base!==e.home) return;
    const gate=watch.gates[e.state==="home" ? "player" : e.to];
    if(gate && (!gate.name || gate.name===e.who))
      e.watch={hp:gate.endHp,day:watch.day,lampBlocks:gate.lampBlocks || 0};
  }
  function letterDay(s) {
    const c=s.campaign;
    if (!c || s.day<4 || s.ending || s.phase!=="day" || c.letterDay===s.day) return;
    c.letters ??=[]; c.letterDay=s.day;
    for (const old of c.letters) {
      if (!old.state && old.day<s.day) {old.state="missed";old.closed=old.day;}
      recordParcelWatch(s,old);
    }
    // Preserve every undelivered load, even if somebody parks it for several chapters.
    const history=c.letters.filter(e=>e.closed).slice(-16);
    c.letters=c.letters.filter(e=>!e.closed || history.includes(e));
    const hash=(Math.imul(s.citySeed^s.day,0x45d9f3b)>>>0);
    const kind=(s.day-4+(s.citySeed%4))%4+
      (c.mode==="endless" ? 4*(Math.max(0,s.day-c.completedDay-1)%3) : s.day>=12 ? 8 : s.day>=8 ? 4 : 0);
    const def=mailKinds[kind], spots=locations(s).byUse[def.source];
    const site=spots[hash%spots.length], people=records(s).filter(a=>a.active);
    const injured=kind<4 ? people.filter(p=>p.wounded) : [];
    const candidates=injured.length ? injured : people, owner=candidates.length ? candidates[hash%candidates.length] : null;
    c.letters.push({day:s.day,kind,site:site.id,to:owner?.id || null,who:owner?.name || "",
      issuedTo:owner?.id || null,issuedName:owner?.name || ""});
  }
  const waybill=(s,day)=>s.campaign.letters?.find(e=>e.day===day);
  function holders(s) {
    return [{type:"pack",store:s.campaign},...(s.block.cart ? [{type:"cart",store:s.block.cart}] : []),
      ...Transport.fleet(s).map(car=>({type:"motor",store:car})),
      ...Object.entries(s.sites).filter(([,site])=>site.mail?.length).map(([id,store])=>({type:"site",id,store}))];
  }
  const holderFor=(s,day)=>holders(s).find(h=>h.store.mail?.some(box=>box.day===day));
  const dropPoint=(s,id)=>({...Street.gate(id,3.8),place:"street"});
  function storeParcels(s,holder) {
    if (!s.campaign || !holder?.mail?.length || holder!==s.block.cart && !Transport.fleet(s).includes(holder)) return 0;
    const dest=s.sites[s.base];
    if (!dest || s.place!=="street" || Street.dist(s.p,Street.gate(s.base))>1.1 ||
        Street.dist(holder,Street.gate(s.base))>1.1) return 0;
    const n=holder.mail.length;
    (dest.mail ??=[]).push(...holder.mail);
    holder.mail=[];
    return n;
  }
  function parcelSource(s,e) { return {...dropPoint(s,e.site),x:Street.gate(e.site).x+.43,y:Street.gate(e.site,4.52).y}; }
  function recipient(s,e) {
    const all=records(s).filter(p=>p.active);
    return all.find(p=>p.id===e.to && p.name===e.who) || all[0];
  }
  function mailTarget(s,op,e,lang) {
    if(!e || e.closed) return null;
    const holder=holderFor(s,e.day),spot=holder?.store;
    let target;
    if(op==="get") {
      if(!holder && !e.state) target=parcelSource(s,e);
      else if(holder?.type==="site") target=dropPoint(s,holder.id);
      else if(holder?.type==="motor" || holder?.type==="cart") target={x:spot.x,y:spot.y,place:"street"};
    } else if(op==="keep" && holder) target=dropPoint(s,s.base);
    else if(op==="give" && holder) {
      const to=recipient(s,e);
      if(to) target={...Households.entrance(to.id),place:"street"};
    }
    return target ? {...target,label:pair(mailKinds[e.kind].name,lang),icon:e.kind<4 ? "pads" : e.kind<8 ? "crate" : "battery"} : null;
  }
  function atParcel(s,holder,point) {
    if(!holder || holder.type==="pack") return !!holder;
    const position=holder.type==="site" ? dropPoint(s,holder.id) : holder.store;
    return s.place==="street" && Street.dist(position,s.p)<1.3 && Street.dist(position,point)<1.65;
  }
  function portable(s,h,point) {
    return h && (h.type==="pack" || h.type==="motor" && h.store.driving || h.type==="cart" && h.store.pushing ||
       point && atParcel(s,h,point));
  }
  function parcelCarrier(s,point,size,old) {
    const fits=car=>car && car!==old && Transport.near(s,car) && Street.dist(car,point)<1.4 && Transport.space(car)>=size;
    const driver=Transport.driver(s);
    if(fits(driver)) return driver;
    const cart=s.block.cart;
    if(cart && cart!==old && cart.pushing && Street.dist(cart,point)<1.4 && Households.woodRoom(s)>=size) return cart;
    const onFoot=Households.bagSpace(s)>=size && old!==s.campaign ? s.campaign : null;
    // Taking a package off a parked vehicle or its shelf means carrying it away.
    if(old && onFoot) return onFoot;
    return Transport.fleet(s).find(fits) || onFoot;
  }
  function removeParcel(holder,day) {holder.mail=holder.mail.filter(p=>p.day!==day);}
  function parcelWhere(s,h,lang) {
    if(!h) return say(lang,"寄存架","pickup shelf");
    if(h.type==="pack")return say(lang,"随身","your pack");
    if(h.type==="cart")return say(lang,"手推车","handcart");
    if(h.type==="motor")return localeName(Transport.spec(h.store).name,lang);
    return localeName(Street.building(h.id).name,lang)+say(lang,"暂存格"," · parcel shelf");
  }
  function mailLine(s,e,lang) {
    recordParcelWatch(s,e);
    const def=mailKinds[e.kind], name=pair(def.name,lang), to=localeName(e.who,lang);
    const source=streetAddress(s.citySeed,e.site,lang), owner=recipient(s,e);
    const holder=e.state==="carried" ? holderFor(s,e.day) : null;
    let status;
    if(e.state==="home")status=say(lang,"自家留用","Kept at home");
    else if(e.state==="given")status=say(lang,"已送到"+to+"门口","Delivered to "+to);
    else if(e.state==="missed")status=say(lang,"当日未取","Unclaimed");
    else if(e.state==="carried")status=parcelWhere(s,holder,lang);
    else status=say(lang,"等着领取","Awaiting pickup");
    let summary=status+" · "+name+" · "+goodsText(def.goods,lang);
    if(e.state==="given") {
      if(e.signedDay)summary+=say(lang," · 第"+e.signedDay+"轮签收"," · Signed for on Cycle "+e.signedDay);
      else if(e.awaitingDoor)summary+=say(lang," · 暂放门前"," · Waiting at the door");
      else if(e.unclaimedDoor)summary+=say(lang," · 原收件人离开前未签收"," · The named resident left before collecting it");
      if(e.treated)summary+=say(lang," · 伤员已获包扎"," · Wound dressed");
    }
    if(e.watch)summary+=say(lang," · 第"+e.watch.day+"轮门耐久 "," · Cycle "+e.watch.day+" door ")+e.watch.hp;
    if(e.watch?.lampBlocks)summary+=say(lang," · 门廊灯挡住 "+e.watch.lampBlocks+" 次冲击",
      " · Porch light turned back "+e.watch.lampBlocks+" attack"+(e.watch.lampBlocks===1?"":"s"));
    return {day:e.day,title:name,from:source,to:e.closed ? to : owner ? localeName(owner.name,lang) : say(lang,"自家","your home"),
      state:status,carrier:holder?.type || "",note:pair(def.why,lang),slots:def.slots,summary};
  }
  function mailView(s,lang) {
    letterDay(s);
    const all=s.campaign.letters || [], rows=[], actions=[];
    for(const e of all.filter(e=>!e.closed).sort((a,b)=>a.day-b.day)) {
      const row=mailLine(s,e,lang), h=holderFor(s,e.day);
      rows.push(row);
      const add=(op,label,note,enabled=true)=>actions.push({id:"letter-"+op+"-"+e.day,group:"project",label,note,enabled:enabled && !s.ending && s.phase==="day"});
      const give=mailTarget(s,"give",e,lang),keep=mailTarget(s,"keep",e,lang);
      if(!h || !portable(s,h,give) && !portable(s,h,keep)) {
        add("get",say(lang,h?"取回":"领取",h?"Recover ":"Pick up ")+row.title,
          (h ? row.state : row.from)+" · "+say(lang,row.slots+" 货位",row.slots+" cargo slot"+(row.slots===1?"":"s")));
      }
      if(h && (portable(s,h,give) || portable(s,h,keep))) {
        if(give) add("give",say(lang,"送给"+row.to,"Deliver to "+row.to),row.title+" · "+goodsText(mailKinds[e.kind].goods,lang),portable(s,h,give));
        add("keep",say(lang,"运回自家留用","Keep this parcel at home"),row.title+" · "+row.state,portable(s,h,keep));
      }
    }
    const receipts=all.filter(e=>e.closed && (e.state!=="missed" || e.closed===s.day-1)).slice(-4).reverse()
      .map(e=>{const line=mailLine(s,e,lang);return {day:e.day,from:line.from,to:line.to,
        text:line.summary+" · "+line.from};});
    return {rows,actions,receipts};
  }
  function houseCircuit(s,id) {
    const reserve=s.campaign?.porchCircuits?.[id], a=s.block?.people[id];
    return !!reserve && reserve.day===s.day && reserve.who===Households.nameOf(s,id) &&
      a?.lifeState==="settled" && a.mode==="home" && Street.dist(a,Households.entrance(id))<0.24;
  }
  function litPorches(s) {
    if(s.phase!=="night" || !s.campaign) return [];
    const lit=new Set(Object.keys(s.campaign.porchCircuits || {}).filter(id=>houseCircuit(s,id)));
    const call=s.block.history.at(-1)?.relay;
    if (Households.relayOpen(s,call)) lit.add(call.owner);
    return [...lit].map(id=>({id,...Households.entrance(id)}));
  }
  function signForCircuit(s) {
    const c=s.campaign;
    if(c.awaitingMail?.length) c.awaitingMail=c.awaitingMail.filter(day=>{
      const e=waybill(s,day),a=s.block.people[e?.to];
      if(!e) return false;
      if(!a || !Households.visibleActor(a) || Households.nameOf(s,e.to)!==e.who) {
        e.awaitingDoor=false;e.unclaimedDoor=true;
        return false;
      }
      if(count(a.doorstep) || !["home","injured"].includes(a.mode) || Street.dist(a,Households.entrance(e.to))>=0.24) return true;
      e.signedDay=s.day;e.awaitingDoor=false;
      if(e.condition==="wounded" && a.lifeState==="settled" && e.kind<4)e.treated=true;
      return false;
    });
    if(!c.porchPending) return;
    for(const [id,p] of Object.entries(c.porchPending)) {
      const a=s.block.people[id];
      if(!a || !Households.visibleActor(a) || Households.nameOf(s,id)!==p.who){delete c.porchPending[id];continue;}
      if(a.lifeState==="settled" && a.mode==="home" && !count(a.doorstep) && Street.dist(a,Households.entrance(id))<0.24) {
        (c.porchCircuits ??={})[id]={who:p.who,day:s.day};delete c.porchPending[id];
      }
    }
  }
  function workLetter(s,op,e,p,lang) {
    const holder=holderFor(s,e.day),def=mailKinds[e.kind],c=s.campaign;
    if(op==="get") {
      if(holder && !atParcel(s,holder,p))return "";
      const next=parcelCarrier(s,p,def.slots,holder?.store);
      if(!next)return record(s,lang,"先腾出 "+def.slots+" 格货位。","Clear "+def.slots+" cargo slot"+(def.slots===1?"":"s")+" first.");
      if(holder)removeParcel(holder.store,e.day);
      (next.mail ??=[]).push({day:e.day,kind:e.kind,to:e.to,who:e.who});e.state="carried";
      return record(s,lang,"已取到封签货物 · "+def.name[0],"Sealed parcel collected · "+def.name[1]);
    }
    if(!holder || !atParcel(s,holder,p))return record(s,lang,"包裹还在另一处。","The parcel is still at another location.");
    if(op==="give") {
      const to=recipient(s,e);
      if(!to)return "";
      const actor=s.block.people[to.id],condition=actor.lifeState;
      if(!Households.receiveAid(s,to.id,{...def.goods}))return "";
      e.to=to.id;e.who=to.name;e.state="given";
      e.condition=condition;
      if(!count(actor.doorstep)) {
        e.signedDay=s.day;
        if(condition==="wounded" && actor.lifeState==="settled" && e.kind<4)e.treated=true;
      } else {
        e.awaitingDoor=true;
        (c.awaitingMail ??=[]).push(e.day);
      }
      if(e.kind>=8)(c.porchPending ??={})[to.id]={who:to.name};
      signForCircuit(s);
    } else if(op==="keep") {
      const site=s.sites[s.base];
      for(const [k,n] of Object.entries(def.goods)) {
        if(k==="timber")site.stock+=n;
        else if(k==="pads")s.bag.pads+=n;
        else site.materials[k]=quantity(site.materials,k)+n;
      }
      e.state="home";e.home=s.base;
    } else return "";
    e.closed=s.day;removeParcel(holder.store,e.day);
    return renderReceipt(s,lang,l=>mailLine(s,e,l).summary);
  }

  function gridGoal(s,lang) {
    const power=s.campaign.power;
    if(s.day>=15) return power ?
      say(lang,"到滨河变电所合上总闸。","Close the main breaker at the river substation.") :
      say(lang,"选好供电线路，在变电所合闸。","Select a circuit and close the main breaker at the substation.");
    if(!power) return say(lang,"选择供电线路，为第十五轮合闸做准备。","Choose a circuit and prepare to switch on the grid on Cycle 15.");
    return say(lang,"电已送到"+circuits[power][0]+"，第十五轮回变电所合闸。",
      "Power is routed to "+circuits[power][1]+". Return to the substation on Cycle 15.");
  }
  function view(s,language) {
    if (!s.campaign) return null;
    const lang=chooseLang(language), c=s.campaign, ch=chapter(s);
    const j=(zh,en)=>say(lang,zh,en);
    const actions=[];
    const current=pending(s);
    function add(id,group,label,note,enabled=true) {
      actions.push({id,group,label,note,enabled:enabled && !s.ending && s.phase==="day"});
    }
    if (current) {
      add("build-"+current,"project",pair(works[current].name,lang),
        address(s,current,lang)+" · "+j("还缺 ","Needs ")+goodsText(missing(s,current),lang));
      const depot=sourceDepot(s,current);
      if (depot) add("materials","supply",j("去公共货仓找工程料","Find parts at a public depot"),localeName(depot.name,lang));
    }
    if (c.projects.water) {
      add("make-pads","project",j("在诊所蒸洗纱布","Sterilise gauze at the clinic"),
        c.clinic.remaining ? j("蒸洗中 · ","Working · ")+Math.ceil(c.clinic.remaining)+" s" :
          j("布条 ×1 → 敷料 ×","1 cloth → dressings ×")+(nightPower(s)==="clinic" ? 3 : 2), !c.clinic.remaining && quantity(s.bag,"cloth")>0);
      if (c.clinic.pads) {
        add("take-pads","supply",j("从诊所药架取敷料","Collect clinic dressings"),j("架上 ","On the shelf · ")+c.clinic.pads);
        if (s.p.hp<100) add("treat","supply",j("在诊所包扎","Get treated at the clinic"),j("敷料 ×1 · 恢复 24 体力","1 dressing · restore 24 health"));
      }
    }
    if (c.projects.power) {
      for (const [key,label] of Object.entries(circuits)) add("grid-"+key,"project",
        j("给"+pair(label,lang)+"送电","Power "+pair(label,lang)),
        ({base:j("尸潮中为自家门口供电。","Feed the lamps at your door this watch."),
          street:j("街灯能引开部分感染者。守夜时，街坊也能用街灯示警，请你去侧门拦截两只。","Streetlights divert some infected and signal when a neighbour needs help intercepting two at their door."),
          clinic:j("每次蒸洗能多出一份敷料。","The steriliser yields an extra dressing per batch.")})[key],c.power!==key && !c.finalArmed);
      if (c.mode==="story" && s.day>=15 && !c.finalArmed) add("signal","project",
        j("在变电所合上总闸","Close the main breaker"),j("守过下一轮尸潮，街区就能保住电。","Survive the next siege to keep the grid running."),!!c.power);
    }
    if (s.day>=4) {
      const until=c.delivery ? j("货车正在赶来","Truck inbound") : j("下批货 · 第 "+nextShipment(s)+" 轮","Next truck · Cycle "+nextShipment(s));
      for (const [id,stock,label] of [["yard",c.publicStock,j("西岸货架","West Bank loading bay")],
        ["freight",c.freight,j("铁路货运站","Rail freight terminal")]]) {
        if (id==="freight" && !c.projects.freight) continue;
        if (id==="yard" && c.projects.freight && !count(stock)) continue;
        const supplied=stock.wood || stock.metal || stock.parts || stock.timber;
        add("load-"+id,"supply",label+" · "+j("按工程清单装货","Fill the project load"),
          supplied ? goodsText(Object.fromEntries(["wood","metal","parts","timber"].map(k=>[k,quantity(stock,k)])),lang) : until,!!supplied || c.delivery?.pointId==="rebuild-"+id);
        if (stock.timber>0) add("boards-"+id,"supply",label+" · "+j("只取撑木","Take only door braces"),
          j("留在货架的撑木 · ","Braces on the rack · ")+stock.timber);
        if (stock.fuel || stock.food || stock.cloth) add("provisions-"+id,"supply",label+" · "+j("领取路粮与燃油","Collect provisions and fuel"),
          j("罐头、布条各最多一份，汽油装进随身油桶。","Take up to one ration and cloth, plus fuel for your can."));
      }
      if (c.projects.freight) {
        for (const p of records(s).filter(a=>count(c.reserved[a.id]))) {
          const label=localeName(p.name,lang);
          if (p.active) add("escort-"+p.id,"neighbors",j("通知"+label+"来提货","Call "+label+" to collect freight"),
            goodsText(c.reserved[p.id],lang));
          add("seize-"+p.id,"neighbors",j("截走"+label+"的货","Intercept "+label+"'s crates"),
            j("挂着户名的货。被屋主看见会伤关系。","These are signed crates. Being seen costs trust."));
        }
        const scout=records(s).find(p=>p.id==="man" && p.active);
        if (scout && c.scoutDay!==s.day) add("scout","neighbors",j("读小满门口的货讯","Read Xiaoman's freight board"),until);
        const marked=c.scouted && Transport.depotAt(s,c.scouted);
        if (marked && count(Transport.depotStock(s,marked))) add("scouted-materials","supply",
          j("去小满标出的货仓","Visit Xiaoman's marked depot"),localeName(marked.name,lang));
        if (s.bag.food) for (const p of records(s).filter(a=>a.active)) {
          const label=localeName(p.name,lang);
          add("trade-"+p.id,"neighbors",j("和"+label+"换门料","Barter with "+label),j("在对方门口用一份罐头换现货。","Trade one ration for materials at their door."));
        }
        for (const p of records(s).filter(a=>a.active)) {
          const label=localeName(p.name,lang), need=Households.missing(s.block.people[p.id]);
          add("deliver-"+p.id,"neighbors",j("给"+label+"卸门料","Unload door supplies for "+label),
            j("每次两件以内，从随身或门前车上取。","Up to two items from your pack or a vehicle at their door.")+
            (count(need) ? " · "+goodsText(need,lang) : ""));
        }
      }
      if (c.projects.water && s.bag.pads>0) for (const p of records(s).filter(a=>a.active)) {
        const name=localeName(p.name,lang);
        add("aid-"+p.id,"neighbors",j("给"+name+"送敷料","Deliver a dressing to "+name),j("在对方门口交一份敷料。","Leave one dressing at their door."));
      }
    }
    const neighbors=records(s).map(p=>({name:localeName(p.name,lang),state:localeName(p.status,lang)}));
    let goal=ch===chapters[0] ? j("认识西岸四位街坊，撑过重躯出现的第三轮。","Meet your four neighbours and survive the heavy on the third siege.") :
      current ? j("修复","Restore the ")+pair(works[current].name,lang)+" · "+goodsText(missing(s,current),lang) :
      c.mode==="endless" ? j("维持供给，留意下一辆从街口进来的车。","Keep supplies moving and watch the road for the next truck.") :
      c.finalArmed ? j("总闸已合。回据点守到警报解除。","The grid is live. Hold your base until the all-clear.") :
      c.projects.power ? gridGoal(s,lang) :
      c.projects.freight ? j("帮一户街坊收到货，等第十二轮的变电所消息。","Deliver a household's shipment. The substation reports in on Cycle 12.") :
      j("为自己或邻居制药，等第八轮的货运消息。","Prepare dressings for yourself or a neighbour. The freight line opens on Cycle 8.");
    const lights=Object.entries(works).filter(([id])=>c.projects[id]).map(([,w])=>pair(w.name,lang));
    if (c.projects.power && !c.finalArmed) actions.sort((a,b)=>{
      const priority=act=>act.id==="signal" && act.enabled ? 0 : act.id.startsWith("grid-") ? 1 : 2;
      return priority(a)-priority(b);
    });
    const letters=mailView(s,lang);
    const shift=gateShift(s);
    if (shift && !shift.working) {
      const choices=shift.made ? [shift.owner] : ["home",shift.neighbor].filter(Boolean);
      for (const owner of choices) {
        if (!shiftDoor(s,shift,owner)) continue;
        const n=shiftYield(s,shift,owner),place=shiftName(s,shift,owner,lang);
        const stock=owner==="home" ? s.sites[shift.made && shift.base || s.base].stock : s.block.people[owner].stock;
        add("shift-"+owner,"shift",owner==="home" ? j("在"+place+"做撑木","Cut braces at "+place) :
          j("去帮"+place+"做撑木","Cut braces for "+place),
          j("这扇门现有 "+stock+" 根撑木。","This door has "+bracesEn(stock)+".")+
          (owner==="home" ? "" : j(" 离家期间可能失窃。"," Your home can be raided."))+
          " "+(shift.made>=shiftLimit ? j("今天已做完三根。","All three are finished.") : !shiftWood(s,shift,owner).length ?
            j("先带上木料。","Bring wood from a cabinet.") : n ?
            j("若现在到门口，可做 "+n+" 根。","Arriving now leaves time and wood for "+n+".") : j("今天余时不足。","Too late to finish another brace.")),n>0);
      }
    }
    const finalWatch=c.mode==="story" && c.projects.power && (c.finalArmed || s.day>=15);
    let focus=current || s.day<4 ? pair(ch.name,lang) : c.finalArmed ? j("回家守住这一夜","Hold your home this watch") :
      finalWatch ? (c.power ? j("去变电所合闸","Close the main breaker") : j("选择供电线路","Choose a power circuit")) :
      j("为第"+s.day+"轮尸潮备货","Prepare for siege "+s.day);
    if(s.phase==="day" && !s.ending && !current && !finalWatch && letters.rows.length) {
      const request=letters.rows.find(r=>r.day===s.day && r.carrier) ||
        letters.rows.find(r=>r.carrier && r.carrier!=="site") ||
        letters.rows.find(r=>r.day===s.day) || letters.rows[0];
      const household=request.to!==j("自家","your home");
      focus=request.carrier ? j("运送"+request.title,"Deliver "+request.title) : j("去取"+request.title,"Collect "+request.title);
      if(request.carrier) {
        const onward=household ? j("把"+request.title+"送给"+request.to+"，或运回自家。",
          "Deliver "+request.title+" to "+request.to+" or take it home.") :
          j("把"+request.title+"运回自家。","Bring "+request.title+" home.");
        goal=(request.carrier==="site" ? request.state+" · " : "")+onward;
      } else {
        goal=household ? j("到"+request.from+"取"+request.title+"，送给"+request.to+"。",
          "Collect "+request.title+" at "+request.from+" for "+request.to+".") :
          j("到"+request.from+"取"+request.title+"，可运回自家。","Collect "+request.title+" at "+request.from+" for your home.");
      }
    }
    if (shift?.working) { focus=j("门前木工班","Gate carpentry"); goal=shiftLabel(s,lang); }
    else if (shift && !current && !finalWatch && !letters.rows.length && !shift.made && shiftYield(s,shift,"home")) {
      focus=j("为这轮做撑木","Cut braces for this watch");
      goal=j("货站送来木工架。带木料去备这轮的撑木，也可留在自家做。","The freight crew has lent out its trestles. Bring wood to cut braces for a neighbour or your own door.");
    }
    const first=current || c.projects.power && !c.finalArmed ? 1 : 0;
    actions.splice(first,0,...letters.actions);
    const call=relayView(s,lang);
    const house=s.phase==="day" && !s.ending && Households.relayHouse(s);
    const relayPlan=house ? j("街灯已通。"+localeName(Households.nameOf(s,house.id),lang)+"家目前最薄弱，门余 "+house.hp+"/"+house.max+"，撑木 "+house.stock+" 根。警报响起时按实际门况定户。",
      "The streetlights are on. "+localeName(Households.nameOf(s,house.id),lang)+" currently has the weakest defences: gate "+house.hp+"/"+house.max+", "+bracesEn(house.stock)+". The watch picks a door when the siren sounds.") : "";
    if (call) actions.unshift({id:call.action || "relay",label:call.button,note:call.text,group:"relay",enabled:!!call.action});
    return {letters:letters.rows,receipts:letters.receipts,shiftReceipt:shiftReceipt(s,lang),relayPlan,
      relayReceipt:relayReceipt(s.block.history.findLast(w=>w.closed && w.relay),lang),
      chapter:pair(ch.name,lang),story:pair(ch.story,lang),goal,focus,art:ch.art,lights:lights.join(" · ") || j("设施停运","Services offline"),actions,neighbors};
  }

  function target(s,id,language) {
    if (!s.campaign || typeof id!=="string") return null;
    const c=s.campaign,lang=chooseLang(language),layout=locations(s);
    if (id==="relay") {
      const call=s.block.history.at(-1)?.relay;
      return Households.relayOpen(s,call) ? {...Households.entrance(call.owner),place:"street",icon:"lamp",
        label:say(lang,localeName(call.name,lang)+"的求援灯",localeName(call.name,lang)+"'s signal lamp")} : null;
    }
    if(id.startsWith("letter-")){letterDay(s);const [,op,day]=id.split("-");return mailTarget(s,op,waybill(s,+day),lang);}
    const [verb,key]=id.split("-");
    let spot,label,icon;
    if (verb==="shift") {
      const q=gateShift(s);
      if (!q || q.working || q.made>=shiftLimit || (q.made && q.owner!==key)) return null;
      spot=shiftDoor(s,q,key);
      if (spot) label=shiftName(s,q,key,lang)+say(lang," · 木工班"," · gate shift");
      icon="tools";
    } else if (verb==="build" && works[key] && s.day>=works[key].day) {
      spot=layout[key];label=pair(works[key].name,lang);icon=works[key].icon;
    } else if (id==="materials" && pending(s)) {
      spot=sourceDepot(s,pending(s));label=say(lang,"公共工程料","Public building supplies");icon="tools";
    } else if (id==="scouted-materials" && c.scouted && c.projects.freight) {
      spot=Transport.depotAt(s,c.scouted);label=say(lang,"小满标出的货仓","Xiaoman's marked depot");icon="crate";
    } else if (["make-pads","take-pads","treat"].includes(id) && c.projects.water) {
      spot=clinicTable;label=say(lang,"诊所药架","Clinic dispensary");icon="cross";
    } else if ((verb==="grid" && circuits[key] || id==="signal") && c.projects.power) {
      spot=layout.power;label=pair(works.power.name,lang);icon="lamp";
    } else if (s.day>=4 && ["load","boards","provisions"].includes(verb) &&
      (key==="yard" || (key==="freight" && c.projects.freight))) {
      spot=station(s,"rebuild-"+key);label=key==="yard" ? say(lang,"西岸货架","West Bank loading bay") : pair(works.freight.name,lang);icon="crate";
    } else if (c.projects.freight && ["escort","seize"].includes(verb) && Households.homes[key]) {
      spot=layout.freight;label=say(lang,"署名货箱","Signed freight");icon="truck";
    } else if ((id==="scout" && c.projects.freight) || (verb==="aid" && c.projects.water && Households.homes[key]) ||
        (["trade","deliver"].includes(verb) && c.projects.freight && Households.homes[key])) {
      const owner=id==="scout" ? "man" : key;
      spot=Households.entrance(owner);label=localeName(Households.homes[owner].room,lang);icon="person";
    } else if (id==="convoy" && c.delivery) {
      spot=c.delivery;label=say(lang,"在途货车","Inbound freight truck");icon="truck";
    }
    return spot ? {...spot,place:spot.place || "street",label,icon} : null;
  }

  function build(s,id,spot,lang) {
    const c=s.campaign,work=works[id];
    if (pending(s)!==id) return "";
    const car=roomAtHand(s,spot), sources=[];
    if (car) sources.push(car.materials);
    sources.push(s.block.materialBag,s.bag);
    if (s.base===spot.site) sources.push(s.sites[s.base].materials);
    const used={};
    for (const [k,left] of Object.entries(missing(s,id))) {
      let remaining=left;
      for (const from of sources) {
        const n=moved(from,c.delivered[id],k,remaining);
        if (n) used[k]=quantity(used,k)+n;
        remaining-=n;
      }
    }
    const short=missing(s,id);
    if (count(short)) {
      return renderReceipt(s,lang,l=>{
        const prefix=count(used) ? say(l,"已卸下 ","Delivered ")+goodsText(used,l)+" · " : "";
        return prefix+say(l,"还缺 ","Still needed · ")+goodsText(short,l);
      });
    }
    c.projects[id]=true;c.completed[id]=s.day;
    const completion={
      water:["干管里响起水声。诊所现在能蒸洗纱布。","Water rattles through the main. The clinic can now sterilise gauze."],
      freight:["月台重新开放。下一辆补给车会把货送到这里。","The loading dock is open. The next supply truck will deliver here."],
      power:["配电柜已修好。现在可以选择要点亮的线路。","The switchboard is repaired. Choose which circuit to light."]
    };
    return record(s,lang,...completion[id]);
  }
  function loading(s,spot,stock,needed) {
    const car=roomAtHand(s,spot,true),bag=car ? car.materials : s.block.materialBag;
    const room=car ? Transport.space(car) : Households.bagSpace(s);
    let load=Households.pickMaterials(stock,room,needed);
    const roomLeft=room-count(load);
    const remaining=Object.fromEntries(Households.materialKeys.map(k=>[k,Math.max(0,quantity(stock,k)-quantity(load,k))]));
    const other=Households.pickMaterials(remaining,roomLeft);
    for (const [k,n] of Object.entries(other)) load[k]=quantity(load,k)+n;
    for (const [k,n] of Object.entries(load)) moved(stock,bag,k,n);
    const timberSpace=car ? Transport.space(car) : Math.min(2,Households.woodRoom(s));
    const timber=Math.max(0,Math.min(timberSpace,quantity(stock,"timber")));
    if (timber) {
      if (car) car.wood+=timber;
      else if (s.block.cart?.pushing) s.block.cart.wood+=timber;
      else s.block.haul+=timber;
      load.timber=timber;stock.timber-=timber;
    }
    return load;
  }
  function deliverSupplies(s,owner,spot) {
    const car=roomAtHand(s,spot);
    const sources=[...(car ? [car.materials] : []),s.block.materialBag,s.bag];
    const available={};
    for (const k of Households.materialKeys) available[k]=sources.reduce((n,stock)=>n+quantity(stock,k),0);
    const selected=Households.pickMaterials(available,2,Households.missing(s.block.people[owner]));
    const cart=s.block.cart?.pushing ? s.block.cart : null;
    const heldTimber=(car?.wood || 0)+(cart?.wood || 0)+s.block.haul;
    const timber=Math.min(2-count(selected),heldTimber);
    if (timber) selected.timber=timber;
    if (!count(selected) && available.wood) selected.wood=Math.min(2,available.wood);
    if (!count(selected) || !Households.receiveAid(s,owner,selected)) return {};
    for (const k of Households.materialKeys) {
      let n=quantity(selected,k);
      for (const stock of sources) {
        const used=Math.min(n,quantity(stock,k));
        if (used) {stock[k]-=used;n-=used;}
      }
    }
    let remaining=timber;
    for (const carrier of [car,cart].filter(Boolean)) {
      const n=Math.min(remaining,carrier.wood);
      carrier.wood-=n;remaining-=n;
    }
    s.block.haul-=remaining;
    return selected;
  }
  function perform(s,id,language) {
    if (s.campaign) s.campaign.lastReceipt=null;
    if (id==="relay" && s.campaign && !s.ending) {
      const door=target(s,id,language);
      if (!door || s.place!=="street" || Street.dist(s.p,door)>1.05) return "";
      if (Transport.driver(s)) Transport.park(s);
      s.block.history.at(-1).relay.answered=true;
      return record(s,chooseLang(language),"已到侧门。看准接近门口的感染者，按住挥击。","At the side door. Hold Strike as the infected approach.");
    }
    if (!s.campaign || s.ending || s.phase!=="day") return "";
    const p=target(s,id,language);
    if (!p || p.place!==s.place || Street.dist(s.p,p)>1.05) return "";
    const c=s.campaign,lang=chooseLang(language),[verb,key]=id.split("-");
    const j=(zh,en)=>record(s,lang,zh,en);
    if (verb==="shift") return startShift(s,gateShift(s),key,lang);
    if(verb==="letter")return workLetter(s,key,waybill(s,Number(id.split("-")[2])),p,lang);
    if (verb==="build") return build(s,key,p,lang);
    if (id==="materials" || id==="scouted-materials") {
      const car=roomAtHand(s,p,true);
      if (car?.driving) Transport.park(s);
      const current=pending(s);
      const load=Transport.takeDepot(s,p,car,current ? missing(s,current) : Transport.depotStock(s,p));
      return count(load) ? renderReceipt(s,lang,l=>say(l,"装好 ","Loaded ")+goodsText(load,l)) : j("货位已满，先送往工程现场。","Cargo space is full. Deliver your load to the work site.");
    }
    if (id==="make-pads") {
      if (c.clinic.remaining || !s.bag.cloth) return "";
      s.bag.cloth--;c.clinic.remaining=8;c.clinic.yield=nightPower(s)==="clinic" ? 3 : 2;
      return j("纱布入锅。八秒后到药架取敷料。","Gauze is in the steriliser. Collect the dressings in eight seconds.");
    }
    if (id==="take-pads") {
      if (!c.clinic.pads) return "";
      const n=c.clinic.pads;c.clinic.pads=0;s.bag.pads+=n;
      return renderReceipt(s,lang,l=>say(l,"从药架收起 ","Collected ")+goodsText({pads:n},l));
    }
    if (id==="treat") {
      if (!c.clinic.pads || s.p.hp>=100) return "";
      c.clinic.pads--;s.p.hp=Math.min(100,s.p.hp+24);
      return j("诊所已包扎伤口。","Your wound has been dressed at the clinic.");
    }
    if (verb==="aid") {
      if (!s.bag.pads || !Households.receiveAid(s,key,{pads:1})) return "";
      s.bag.pads--;
      return j("一份敷料已交到这户门口。","One dressing delivered to this household.");
    }
    if (verb==="trade") {
      return Households.exchange(s,key,"trade") ? j("罐头换到了这户的实物门料。","A ration traded for material from this household.") : "";
    }
    if (verb==="deliver") {
      const goods=deliverSupplies(s,key,p);
      return count(goods) ? renderReceipt(s,lang,l=>say(l,"门前交货 · ","Delivered at the door · ")+goodsText(goods,l)) :
        j("带上撑木或该户缺的门料，车也要停在门前。","Bring braces or missing door materials. Park any loaded vehicle by this door.");
    }
    if (verb==="grid") {
      if (c.finalArmed || c.power===key) return "";
      c.power=key;
      return j("已送电至"+circuits[key][0],"Power routed to "+circuits[key][1]);
    }
    if (id==="signal") {
      if (c.mode!=="story" || s.day<15 || !c.power || c.finalArmed) return "";
      c.finalArmed=true;
      return j("总闸合上了。回到据点，守到警报解除。","The main breaker is closed. Get home and hold until the all-clear.");
    }
    if (verb==="load" || verb==="boards" || verb==="seize") {
      const stock=verb==="seize" ? c.reserved[key] : stockAt(c,"rebuild-"+key);
      if (!stock) return "";
      const work=pending(s);
      const offer=verb==="boards" ? {timber:quantity(stock,"timber")} : stock;
      const load=loading(s,p,offer,work ? missing(s,work) : offer);
      if (verb==="boards") stock.timber=offer.timber;
      if (!count(load)) return j("这里没有能装走的货。","There is no cargo here that you can carry.");
      if (verb==="seize") {
        const actor=s.block.people[key];
        if (actor && Street.dist(actor,s.p)<4.5) Households.witnessTheft(s,key);
      }
      return renderReceipt(s,lang,l=>(verb==="seize" ? say(l,"截获 ","Intercepted ") : say(l,"装好 ","Loaded "))+goodsText(load,l));
    }
    if (verb==="provisions") {
      const stock=stockAt(c,"rebuild-"+key),got={};
      for (const k of ["food","cloth"]) { const n=moved(stock,s.bag,k,1);if(n) got[k]=n; }
      const fuel=Math.min(quantity(stock,"fuel"),Math.max(0,10-s.transport.fuel));
      if (fuel) {stock.fuel-=fuel;s.transport.fuel+=fuel;}
      if (!count(got) && !fuel) return j("没有能装下的补给。","Nothing more to carry from this shipment.");
      return renderReceipt(s,lang,l=>say(l,"领取 ","Collected ")+
        [count(got) && goodsText(got,l),fuel>0 && fuel.toFixed(1)+" L"].filter(Boolean).join(" · "));
    }
    if (verb==="escort") {
      if (!count(c.reserved[key])) return "";
      const point=locations(s).freight;
      if (!Households.dispatch(s,key,point,c.reserved[key])) return j("搬运人还没腾出手，货仍在月台。","The porter is busy. The signed cargo stays on the dock.");
      c.nextCall[key]={day:s.day,at:s.elapsed+45};
      return j("货单已送出。住户抵达后才能把货带走。","Manifest sent. The porter will collect the cargo on arrival.");
    }
    if (id==="scout") {
      if (c.scoutDay===s.day || !records(s).some(p=>p.id==="man" && p.active)) return "";
      c.scoutDay=s.day;
      const depot=sourceDepot(s,pending(s));
      c.scouted=depot?.id || null;
      return depot ? renderReceipt(s,lang,l=>say(l,"小满标出了仍有现货的货仓 · ","Xiaoman marked a stocked depot · ")+localeName(depot.name,l)) :
        j("小满说，留意下一批到站的公货。","Xiaoman says to watch for the next truck.");
    }
    return id==="convoy" ? j("货还在路上，到站后可以装卸。","The load is still on the road. Collect it at the loading bay.") : "";
  }

  function marks(s,language) {
    if (!s.campaign) return [];
    const c=s.campaign,lang=chooseLang(language),ids=[],work=pending(s);
    if (s.place==="clinic" && c.projects.water)
      ids.push(c.clinic.pads ? "take-pads" : "make-pads");
    if (s.place==="street") {
      if (Households.relayOpen(s,s.block.history.at(-1)?.relay)) ids.push("relay");
      for (const w of Object.keys(works)) if (work===w || c.projects[w]) {
        const action=w===work ? "build-"+w : w==="freight" && c.projects.freight ? "load-freight" :
          w==="power" && c.projects.power ? (s.day>=15 && c.power && !c.finalArmed && c.mode==="story" ? "signal" :
            "grid-"+(c.power==="base" ? "clinic" : "base")) : "build-"+w;
        ids.push(action);
      }
      if (s.day>=4) ids.push("load-yard");
      if (c.delivery) ids.push("convoy");
    }
    if(s.day>=4) {
      letterDay(s);
      for(const e of c.letters || []) if(!e.closed) {
        const h=holderFor(s,e.day);
        if(!h || h.type!=="pack")ids.push("letter-get-"+e.day);
        if(h) {ids.push("letter-give-"+e.day);ids.push("letter-keep-"+e.day);}
      }
    }
    const result=[];
    for (const id of ids) {
      const spot=target(s,id,lang);
      if (!spot || spot.place!==s.place || (spot.place==="street" && Street.dist(s.p,spot)>22)) continue;
      const workId=id.startsWith("build-") ? id.slice(6) : null;
      const label=workId && c.projects[workId] ? spot.label+say(lang," · 已恢复"," · online") : spot.label;
      result.push({id:"campaign:"+id,campaignId:id,type:"campaign",place:spot.place,x:spot.x,y:spot.y,
        icon:spot.icon,label,empty:workId ? c.projects[workId] : false});
    }
    return result;
  }
  function van(s) {
    const truck=s.campaign?.delivery;
    return truck ? {id:"rebuild-truck",x:truck.x,y:truck.y,type:"truck",driving:s.phase==="day"} : null;
  }
  return {create,daily,tick,view,target,perform,receipt,marks,landmarks,van,nightPower,takeFreight,houseCircuit,litPorches,parcelSlots,parcelLabel,storeParcels,
    shiftRate,shiftLabel,shiftSummary,shiftBench,finishShift,workShift,relayView,relayReceipt};
})();

// Named siege encounters and salvage. Keep the save keys in the same city;
// the starting workshop is not a second inventory for ordinary materials.
const Civic = (() => {
  const bosses = {
    pump:{
      name:["倒灌者","Backwash"], origin:["消防泵站","Firehouse pump"], color:"#59c9da", day:7, work:"water", hp:25,
      warn:2.25, recover:3.4, reach:1.43, drop:"seal",
      cue:["泵腔鼓起 · 退入内侧","Pressure rising · Fall back from the threshold"],
      brief:["泵站的旧皮囊鼓成了背壳。听不见水响也能看见警戒圈。退出圈，水退再回门前。","A firehouse bladder swells on its back. Leave the marked area, then counter as the water recedes."],
      entrance:["它在每扇门前弯腰，像还在给站里排水。","It bows at every threshold as if still draining the firehouse."],
      attack:["倒灌水锤","Backwash surge"]
    },
    rail:{
      name:["空车长","Empty Conductor"], origin:["铁路货运站","Freight terminal"], color:"#f2bb61", day:11, work:"freight", hp:31,
      warn:2.8, recover:4.2, reach:1.35, drop:"tag",
      cue:["扣紧车门 · 扳动信号牌诱开护壳","Loading shield locked · Flip the signal to expose it"],
      brief:["空车长拖着货门，把仓当成最后一节车厢。它举门时翻信号牌骗它转向，再反击。","The Conductor wears a boxcar door. Flip the signal when it braces to turn its shield, then counter."],
      entrance:["它敲了两下门，等不存在的下一站。","It knocks twice and listens for a station that isn't there."],
      attack:["空车推撞","Boxcar shove"]
    },
    relay:{
      name:["巡灯人","Lantern Warden"], origin:["滨河变电所","River substation"], color:"#caa0f9", work:"power", hp:34,
      warn:2.55, recover:3.1, reach:1.63, drop:"relay",
      cue:["灯丝发白 · 断开支路或连续避两次","White filament · Cut the feed or evade twice"],
      brief:["它仍在巡查变电所。会沿同一处连放两次余电。切断支路能换来反击窗口，但今晚暂失分配电力。","It still patrols the substation. Expect two arcs. Cut the feed for a counter window at the cost of assigned power this watch."],
      entrance:["街灯亮一盏，它就数一盏。最后数到你家。","It counts the streetlights as they come on. Yours is last."],
      attack:["连段余电","Residual arc"]
    }
  };
  const items = {
    cloth:["旧帆布","Canvas offcut"], plate:["旧号牌","Salvage plate"], coil:["旧线圈","Spent coil"],
    seal:["泵站回流阀","Pump check valve"], tag:["货站铜签","Freight tag"], relay:["变电所瓷芯","Ceramic relay"]
  };
  const salvage = { "home:0":"cloth", "home:1":"cloth", "clinic:0":"cloth", "clinic:1":"plate",
    "garage:0":"plate", "garage:1":"coil", "garage:2":"coil" };
  // Standard materials remain in the existing bag and per-building stores.
  // Special items must be physically brought to the active workshop.
  const plans = {
    apron:{family:"pump", name:["导流披帘","Runoff apron"], supply:"cloth",cost:{cloth:1,wood:1},time:5,
      effect:["倒灌冲击对人减伤 5。","Take 5 less damage from Backwash."]},
    med:{family:"pump",base:"apron",name:["救护内袋","Aid liner"], trophy:"seal",cost:{cloth:1,pads:1},time:8,
      effect:["保留导流；使用据点急救包多恢复 8 体力。","Keep runoff protection; base first-aid kits heal 8 more."]},
    seal:{family:"pump",base:"apron",name:["防污套层","Sealed lining"],trophy:"seal",cost:{cloth:2},time:7,
      effect:["保留导流；夜间普通咬伤的生命损失减少 2，仍有变异。","Keep runoff protection; ordinary night bites deal 2 less HP damage. Infection still applies."]},
    sign:{family:"rail",name:["配重门签","Counterweight tag"], supply:"plate",cost:{metal:2},time:5,
      effect:["每夜先挡一次普通撞门，不消耗撑木。","Block the first ordinary door impact each watch without spending a brace."]},
    double:{family:"rail",base:"sign",name:["双档门签","Twin-stop tag"],trophy:"tag",cost:{metal:2,wood:1},time:8,
      effect:["每夜挡两次普通撞门，不消耗撑木。","Block two ordinary door impacts each watch without spending braces."]},
    repair:{family:"rail",base:"sign",name:["急修标记","Repair chalk"],trophy:"tag",cost:{metal:1,wood:2},time:8,
      effect:["保留一次挡门；常用制作的修门板尽量多修 10 点。","Keep one free block; standard door patches restore up to 10 more."]},
    liner:{family:"relay",name:["隔流垫","Arc liner"], supply:"coil",cost:{parts:1,metal:1},time:6,
      effect:["巡灯人打身上少掉 5 体力；重击屋内防线少扣 3。","Take 5 less damage from the Warden; heavy blows to the inner line deal 3 less."]},
    hold:{family:"relay",base:"liner",name:["灯火存能","Last-light buffer"],trophy:"relay",cost:{parts:2},time:9,
      effect:["保留隔流；每夜一次，重击本会打穿内防时留 1 点。","Keep arc protection. Once per watch, a heavy hit that would break the inner line leaves it at 1."]},
    patch:{family:"relay",base:"liner",name:["备用导流","Bypass relay"],trophy:"relay",cost:{parts:1,metal:2},time:9,
      effect:["保留隔流；据点每次天亮额外补回 6 点内防。","Keep arc protection; recover 6 extra inner-line durability at each dawn."]}
  };
  const word = (pair,lang) => pair[lang==="en"?1:0];
  const clean = () => ({pack:{},stores:{},gear:{},job:null,seen:{},bounties:{},night:null});
  function init(s) {
    if (!s.civic) {
      s.civic=clean();
      // A migrated save has already emptied these cabinets; no second search
      // or new scavenging credit. Grant each old part to the bag once.
      for (const site of ["home","clinic","garage"])
        s.sites[site]?.looted.forEach((opened,i)=>{if(opened) collect(s,site,i);});
    }
    return s.civic;
  }
  function valid(s) {
    const c=s.civic, own=(o,k)=>Object.hasOwn(o,k);
    if (c==null) return true;
    const record=o=>o && typeof o==="object" && !Array.isArray(o);
    const n=v=>Number.isSafeInteger(v) && v>=0;
    const counts=(o,keys)=>record(o) && Object.entries(o).every(([k,v])=>own(keys,k) && n(v));
    if (!record(c) || !counts(c.pack,items) || !record(c.stores) || !Object.entries(c.stores).every(
      ([id,bin])=>own(s.sites,id) && counts(bin,items))) return false;
    if (!record(c.gear) || !Object.entries(c.gear).every(([f,id])=>own(plans,id) && plans[id].family===f)) return false;
    if (!record(c.seen) || !Object.entries(c.seen).every(([id,v])=>own(salvage,id) && v===true)) return false;
    if (!record(c.bounties) || !Object.entries(c.bounties).every(([id,v])=>own(bosses,id) && record(v) &&
        own(s.sites,v.place) && n(v.day) && v.day>0 && typeof v.collected==="boolean")) return false;
    if (c.night!=null && (!record(c.night) || !n(c.night.day) || (!own(bosses,c.night.boss) && c.night.boss!==null) ||
        !n(c.night.block) || typeof c.night.cut!=="boolean" || typeof c.night.buffered!=="boolean")) return false;
    const queued=Object.entries(s.sites).flatMap(([id,site])=>site.queue.filter(j=>j.id==="civic").map(j=>[id,j]));
    if (c.job==null) return queued.length===0;
    const j=c.job;
    if (!record(j) || !own(plans,j.id) || !record(j.charged) || j.charged.key!==special(j.id) ||
        !counts(j.charged.bag,Street.resources) || !counts(j.charged.store,Street.resources)) return false;
    return queued.length===1 && queued[0][0]===j.base && queued[0][1].plan===j.id &&
      Number.isFinite(queued[0][1].left);
  }
  function stash(s, site=s.base) { return init(s).stores[site] || {}; }
  function add(stock,k,n=1) { stock[k]=(stock[k] || 0)+n; }
  function collect(s,place,index) {
    const id=place+":"+index, source=salvage[id], civic=init(s);
    if (!source || civic.seen[id]) return "";
    civic.seen[id]=true;
    add(civic.pack,source);
    return items[source][0]+" ×1";
  }
  function deposit(s) {
    const c=init(s), pack=c.pack;
    if (!Object.values(pack).some(n=>n>0)) return false;
    const bin=c.stores[s.base] ??= {};
    for (const [k,n] of Object.entries(pack)) if (n>0) add(bin,k,n);
    c.pack={};
    return true;
  }
  function reclaim(s) {
    if (s.place===s.base || Street.outdoor(s.place) || s.phase!=="day") return false;
    const p=stash(s,s.place), c=init(s);
    if (!Object.values(p).some(n=>n>0)) return false;
    for (const [k,n] of Object.entries(p)) if(n>0) add(c.pack,k,n);
    delete c.stores[s.place];
    return true;
  }
  function waiting(s) {
    return Object.entries(init(s).bounties).filter(([,b])=>!b.collected && b.place===s.place);
  }
  function claim(s) {
    if (s.phase!=="day" || s.ending) return [];
    const picked = [];
    for (const [id,b] of waiting(s)) {
      const part=bosses[id].drop;
      b.collected=true;
      add(s.civic.pack,part);
      picked.push(part);
    }
    return picked;
  }
  function availableBoss(s) {
    if (s.campaign?.mode!=="story" || s.ending) return null;
    for (const [k,b] of Object.entries(bosses)) if (!s.civic?.bounties[k] && s.campaign.projects[b.work] &&
        (k==="relay" ? s.campaign.finalArmed && s.day>=15 : s.day===b.day)) return k;
    return null;
  }
  function dusk(s) {
    const c=init(s);
    c.night={day:s.day, boss:availableBoss(s), block:0, buffered:false, cut:false};
  }
  function night(s) { return s.civic?.night?.day===s.day ? s.civic.night : {}; }
  function defeat(s,id) {
    const c=init(s);
    if (c.bounties[id]) return false;
    c.bounties[id]={day:s.day,place:s.base,collected:false};
    return true;
  }
  function owns(s,family) {
    return Object.hasOwn(s.civic?.gear || {},family);
  }
  function special(id) {
    const p=plans[id];
    return p?.trophy || p?.supply;
  }
  function reason(s,id,near) {
    const p=plans[id], c=init(s), site=s.sites[s.base];
    if (!p || s.ending) return "本局已结束";
    if (c.gear[p.family]===id) return "当前等级";
    if (p.base && c.gear[p.family] && c.gear[p.family]!==p.base) return "这条分支已锁定";
    if (!p.base && owns(s,p.family)) return "已经升过";
    if (p.base && c.gear[p.family]!==p.base) return "先完成基础装备";
    if (!p.base && (s.campaign ? !s.campaign.projects[bosses[p.family].work] : s.day<2))
      return "基础图纸尚未解锁";
    if (!near) return "需返回据点";
    if (c.job || site.queue.some(j=>j.id==="civic")) return "已有改装在制作";
    if (site.queue.length>=3) return "队列已满";
    if (!stash(s)[special(id)]) return "需把专用旧件入仓";
    return Object.entries(p.cost).some(([k,n])=>Gear.available(s,site,k)<n) ? "材料不足" : "";
  }
  function order(s,id,near) {
    if (reason(s,id,near)) return false;
    const p=plans[id], site=s.sites[s.base], key=special(id), charged={bag:{},store:{},key};
    for (const [k,n] of Object.entries(p.cost)) {
      charged.store[k]=Math.min(site.materials[k] || 0,n);
      charged.bag[k]=n-charged.store[k];
    }
    Gear.pay(s,site,p.cost);
    stash(s)[key]--;
    site.queue.push({id:"civic",plan:id,left:p.time});
    s.civic.job={id,base:s.base,charged};
    return true;
  }
  function cancel(s,near) {
    const c=init(s), job=c.job;
    if (!near || s.ending || !job || job.base!==s.base) return false;
    const site=s.sites[job.base], i=site.queue.findIndex(j=>j.id==="civic" && j.plan===job.id);
    if (i<0) return false;
    const {bag,store,key}=job.charged;
    site.queue.splice(i,1);
    for (const [k,n] of Object.entries(bag)) add(s.bag,k,n);
    for (const [k,n] of Object.entries(store)) add(site.materials,k,n);
    add(c.stores[job.base] ??= {},key);
    c.job=null;
    return true;
  }
  function finish(s,site,id) {
    const c=init(s);
    if (c.job?.base!==site || c.job.id!==id || !plans[id]) return false;
    c.gear[plans[id].family]=id;
    c.job=null;
    return true;
  }
  function block(s) {
    const n=night(s), gear=s.civic?.gear.rail;
    if (!gear || n.day!==s.day || n.block>=(gear==="double"?2:1)) return false;
    n.block++;
    return true;
  }
  function coreDamage(s,n) {
    let lost=owns(s,"relay") ? Math.max(0,n-3) : n;
    const nightState=night(s), core=s.sites[s.base].core;
    if (s.civic?.gear.relay==="hold" && nightState.day===s.day && !nightState.buffered && lost>=core && core>0) {
      nightState.buffered=true;
      lost=core-1;
    }
    return lost;
  }
  return { bosses,items,plans,salvage,word,init,valid,stash,collect,deposit,reclaim,waiting,claim,availableBoss,dusk,night,
    defeat,owns,special,reason,order,cancel,finish,block,coreDamage };
})();
