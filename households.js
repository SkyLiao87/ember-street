"use strict";

const Households = (() => {
  const homes = {
    man:  { name: "小满", room: "公寓西厢", x: 0.87, pile: "west", leave: 13, stock: 3, hp: 72 },
    lan:  { name: "阿岚", room: "诊所后屋", x: 5.75, pile: "east", leave: 36, stock: 4, hp: 80 },
    du:   { name: "阿渡", room: "旧车棚",   x: 10.68, pile: "west", leave: 5, stock: 3, hp: 76 },
    qiao: { name: "老乔", room: "修车铺东库", x: 14.83, pile: "east", leave: 8, stock: 5, hp: 88 },
  };
  const piles = {
    west: { name: "西街木堆", x: 3.95, y: 6.97, stock: 15 },
    east: { name: "河边木堆", x: 11.75, y: 7.05, stock: 17 },
  };
  const labels = { home: "在家", going: "去搜木", search: "搜木中", returning: "返家", prowling: "去你家", taking: "翻你家仓", cart: "运补给",
    toPost: "去你家看仓", onPost: "在你家看仓", fetching: "去旧货场找门料", sorting: "在料架挑门料", toFreight:"去领车棚分货",
    supplyRun:"去货仓取料", atDepot:"在货台装货", injured:"等候救护", fleeing:"正向城外撤离", empty:"空屋", arriving:"从城外步行入城",escort:"同行撤离" };
  const recallAt = s => (s.campaign ? Street.dayLength(s) : Street.daySeconds) - 18;
  const shelf = { id: "shelf", type: "shelf", x: 5.85, y: 1.83, icon: "timber" };
  const exit = { id: "exit", type: "exit", x: 2.24, y: 4.91, label: "从侧门回街上", icon: "door" };
  const entrance = id => ({ x: homes[id].x, y: 3.67 });
  const raidDoor = site => Street.gate(site,3.74);
  const guarded = s => s.place === s.base ||
    (Street.outdoor(s.place) && Street.dist(s.p, Street.gate(s.base,3.67)) < 1.25);
  const away = a => a.mode === "empty" || (a.mode !== "home" && Street.dist(a, entrance(a.id)) > 1.35);
  const headingHome = a => a.mode === "returning" || !!(a.inquiry?.back && a.inquiry.resume.mode === "home");
  function activity(a) {
    if (a.mode === "home" && a.workshop?.job) return "在家装 " + a.workshop.job.tier + " 级门";
    if (a.woodRaidSite) {
      if (a.mode==="prowling") return "去你家找木料";
      if (a.mode==="taking") return "正在翻门料箱";
      if (a.mode==="returning" && a.workshop.loadSource===a.woodRaidSite) return "带木料回旧车棚";
    }
    if (a.mode === "returning" && a.payFrom) return "带报酬回诊所";
    if (a.mode === "returning" && a.workshop?.loadSource==="truck") return "扛分货回旧车棚";
    if (a.mode === "returning" && materialCount(a.workshop?.load)) return "带门料返家";
    if (!a.inquiry) return labels[a.mode];
    if (a.inquiry.back) return headingHome(a) ? "折返侧门" : "走回原处";
    return a.path.length ? "前往罐响处" : "在落点查看";
  }
  const cartCapacity = 4;
  const freightDay = (partial = false) => ({ foot: 0, cart: 0, motor: 0, part: null, vacant: 0, partial, neighbors: {} });
  const yard = { id:"yard-materials", type:"materials", x:8.34, y:6.97, icon:"tools" };
  const roomBin = owner => ({ id:owner+"-materials", owner, type:"materials", x:3.57, y:3.11, icon:"tools" });
  const bins = {qiao:roomBin("qiao"),man:roomBin("man"),lan:roomBin("lan"),du:roomBin("du")};
  const bin = bins.qiao;
  const materialSpot = id => id===yard.id ? yard : Object.values(bins).find(box=>box.id===id);
  const deliveries = [{wood:4,metal:3}, {wood:3,metal:2,parts:1}, {wood:3,metal:3,parts:2}];
  const materialCount = bundle => Object.values(bundle || {}).reduce((sum,n) => sum+n,0);
  const materialText = bundle => Object.entries(bundle).filter(([,n])=>n>0)
    .map(([k,n])=>Street.resources[k].name+" ×"+n).join("、") || "空";
  function transfer(from, to, goods) {
    for (const [k,n] of Object.entries(goods)) {
      if (from) from[k] -= n;
      to[k] = (to[k] || 0) + n;
    }
  }
  function supplyYard(s) {
    const b=s.block;
    if (b.yardDay === s.day) return;
    if (deliveries[s.day-1]) transfer(null,b.yard,deliveries[s.day-1]);
    b.yardDay=s.day;
  }
  function initWorkshop(s) {
    const b=s.block;
    const openings={qiao:{stock:{wood:1,metal:1},nextTrip:8},man:{stock:{wood:1},nextTrip:36},lan:{stock:{wood:1,metal:1},nextTrip:84},du:{stock:{},nextTrip:100}};
    for (const [id,opening] of Object.entries(openings)) {
      const a=b.people[id];
      a.max ??= homes[id].hp;
      a.levels ??= {door:1};
      a.workshop ??= {...opening,load:{},job:null};
      if (s.campaign) {
        a.lifeState ??= "settled";
        a.trust ??= 0;
        a.doorstep ??= {};
        a.medicine ??= 0;
      }
    }
    for (const site of Object.values(s.sites)) site.materials ??= {};
    b.materialBag ??= {};
    b.materialsHere ??= {};
    b.yard ??= {};
    const deal=s.delivery;
    if (deal.status==="hauling" && deal.cargo && !deal.cargo.player) {
      // A pre-manifest contract promised only the raw materials to the player.
      const lot=Street.supplyManifest(deal.cargo.wood>=2 ? 0 : Street.delivery.partialAt);
      deal.cargo={player:{...deal.cargo,timber:0},du:{...lot.du,timber:lot.total.timber}};
    }
    supplyYard(s);
  }
  function nextDoorCost(q) {
    return Gear.families.door.costs[q.levels.door];
  }
  function missing(q) {
    const need={};
    for (const [k,n] of Object.entries(nextDoorCost(q) || {})) {
      const short=n-(q.workshop.stock[k] || 0);
      if (short>0) need[k]=short;
    }
    return need;
  }
  function pickMaterials(stock, room, need=stock) {
    const goods={};
    for (let pass=0; pass<room; pass++) {
      for (const k of ["parts","metal","wood"]) {
        if (materialCount(goods)===room) return goods;
        if ((goods[k] || 0)<Math.min(stock[k] || 0,need[k] || 0)) goods[k]=(goods[k] || 0)+1;
      }
    }
    return goods;
  }
  const materialKeys = ["wood","metal","parts"];
  const parcelSlots=(s,holder)=>s.campaign && typeof Rebuild!=="undefined" && Rebuild.parcelSlots ? Rebuild.parcelSlots(holder) : 0;
  const bagSpace = s => Math.max(0,(s.field?.patrol?.satchel ? 4 : 2)-materialCount(s.block.materialBag)-parcelSlots(s,s.campaign));
  const cartSpace = s => s.block.cart ? Math.max(0,cartCapacity-s.block.cart.wood-parcelSlots(s,s.block.cart)) : 0;
  function materialStock(s,id) {
    const spot=materialSpot(id);
    return spot?.owner ? s.block.people[spot.owner].workshop.stock : spot===yard ? s.block.yard : {};
  }
  function materialOffer(s,id,requested) {
    if (requested!==undefined && (!requested || typeof requested!=="object" ||
        Object.entries(requested).some(([k,n])=>!materialKeys.includes(k) || !Number.isInteger(n) || n<0))) return {};
    return pickMaterials(materialStock(s,id),bagSpace(s),requested);
  }
  function playerDoorPlan(s) {
    const site=s.sites[s.base], job=site.queue.find(j=>j.id==="upgrade" && j.family==="door");
    const tier=(job?.tier ?? site.levels.door)+1, cost=Gear.families.door.costs[tier-1], need={};
    for (const [k,n] of Object.entries(cost || {})) {
      const shortage=n-Gear.available(s,site,k)-(s.block.materialBag[k] || 0);
      if (shortage>0) need[k]=shortage;
    }
    return {tier,need};
  }
  function collectMaterials(s,id,requested) {
    const b=s.block, owner=materialSpot(id)?.owner;
    if (s.phase!=="day" || (owner ? s.place!=="annex" || b.inside!==owner || !away(b.people[owner]) :
      id!==yard.id || s.place!=="street")) return {};
    const goods=materialOffer(s,id,requested);
    if (!materialCount(goods)) return goods;
    transfer(materialStock(s,id),b.materialBag,goods);
    if (owner) transfer(null,b.materialsHere,goods);
    else record(s,"你从旧货场料架取走"+materialText(goods),{kind:"publicMaterials",goods});
    return goods;
  }
  function recordDoor(s,owner,site,tier) {
    record(s,(homes[owner] ? nameOf(s,owner)+"的"+homes[owner].room : "你的"+Street.building(site).name)+"装好 "+tier+" 级"+Gear.name("door",tier),
      {kind:"door",owner,site,tier});
  }
  function recordWorkshop(s,a,action,text,details) {
    record(s,nameOf(s,a.id)+text,{kind:(a.id==="qiao" ? "joe" : a.id)+action,owner:a.id,...details});
  }
  function offerCart(s) {
    if (s.delivery.status === "shared" && !s.block.cart) {
      const { x, y } = Street.delivery.drop;
      s.block.cart = { x, y, pushing: false, wood: 0 };
    }
  }
  function initialize(s) {
    if (s.block) {
      s.block.post ??= null;
      s.block.lastGuardStop ??= null;
      s.block.freight ??= freightDay(s.elapsed > 0 || s.phase === "night");
      if (s.phase === "day" && s.elapsed === 0) s.block.freight.neighbors ??= {};
      initWorkshop(s);
      offerCart(s);
      trimEndlessRecords(s);
      return;
    }
    for (const b of Street.buildings) s.sites[b.id].stock = b.id === s.base ? 3 : 0;
    const people = Object.fromEntries(Object.entries(homes).map(([id, h]) => [id, {
      id, ...entrance(id), mode: "home", path: [], stock: h.stock, hp: h.hp, pack: 0,
      trips: 0, wait: 0, source: null, raidBase: null, gathered: 0, carriedHome: 0, stolen: 0,
    }]));
    s.block = { people, piles: Object.fromEntries(Object.entries(piles).map(([id,p]) => [id,p.stock])),
      inside: null, takenHere: 0, haul: 0, absent: 0, attempted: false, history: [], events: [],
      collected: 0, stolen: 0, lost: 0, delivered: 0, post: null, lastGuardStop: null,
      freight: freightDay(s.elapsed > 0 || s.phase === "night") };
    initWorkshop(s);
    offerCart(s);
    if (s.phase === "night" && !s.ending) dusk(s);
  }
  function record(s, text, detail) {
    s.block.events.push({ day: s.day, phase: s.phase, at: Math.round(s.elapsed), seconds:+s.elapsed.toFixed(3), text, ...detail });
  }
  function lanAtClinic(s) {
    const lan=s.block.people.lan;
    return s.phase==="day" && !s.ending && !lan.callSign && lan.mode==="home" &&
      (!s.campaign || lan.lifeState==="settled");
  }
  function objects(s) {
    const block = s.block;
    if (s.place === "annex") {
      const person = block.people[block.inside];
      const room=[{ ...shelf, label: "取仓里撑木 · 余 " + person.stock, empty: !person.stock || !woodRoom(s),
        storageArt:"side-rack-"+Math.min(6,person.stock) }, exit];
      const box=bins[person.id];
      if (box) {
        const stock=person.workshop.stock;
        const mask=(stock.wood ? 1 : 0)+(stock.metal ? 2 : 0)+(stock.parts ? 4 : 0);
        room.push({...box,label:"备门箱 · "+materialText(stock),empty:!materialCount(materialOffer(s,box.id)),storageArt:"side-bin-"+mask});
      }
      return room;
    }
    const out = Street.objects(s);
    if (s.place === "clinic" && !lanAtClinic(s))
      return out.filter(o => o.type !== "npc");
    const cart = block.cart;
    if (cart && !cart.pushing && (cart.place || "street") === s.place)
      out.push({ id: "handcart", type: "handcart", x: cart.x, y: cart.y, icon: "cart",
        label: s.part === "carried" ? "装缓冲器上车" : block.haul ? "把撑木装车" : "推起手推车" });
    if (s.place !== "street") return out;
    for (const [id,h] of Object.entries(homes))
      out.push({ id: "side-" + id, resident: id, type: "side", ...entrance(id), icon: "door",
        label: nameOf(s,id) + "家 · " + (s.phase === "night" && block.people[id].mode === "home" ? "守夜" : activity(block.people[id])) +
          (block.people[id].levels ? " · "+block.people[id].levels.door+" 级门" : "") });
    if (s.phase === "day") for (const [id,p] of Object.entries(piles))
      out.push({ id: "pile-" + id, pile: id, type: "pile", x: p.x, y: p.y, icon: "timber",
        label: p.name + " · 余 " + block.piles[id], empty: !block.piles[id] });
    if (s.phase==="day") out.push({...yard,label:"旧货场料架 · "+materialText(block.yard),empty:!materialCount(materialOffer(s,yard.id))});
    return out;
  }
  function woodRoom(s) {
    if (s.block.cart?.pushing) return cartSpace(s);
    return s.part === "carried" ? 0 : 3 - s.block.haul - (s.delivery.cargo?.player?.timber || 0);
  }
  function truckChoiceBlocked(s,split) {
    if (s.ending || s.place!=="street" || Street.dayOpportunity(s)?.id!=="supply") return "货车已离开";
    if (Street.dist(s.p,Street.delivery.cart)>.95) return "走到诊所门前的补给车旁";
    if (split && !s.bag.food) return "需一份罐头";
    const lot=Street.supplyManifest(s.elapsed), n=(split ? lot.player : lot.total).timber;
    return woodRoom(s)<n ? "需腾出 "+n+" 根撑木的手位" : "";
  }
  function settleTruck(s,outcome,player,du,point) {
    const deal=s.delivery;
    s.bag.wood+=player.wood || 0; s.bag.metal+=player.metal || 0;
    s.block.haul+=player.timber || 0;
    deal.status=outcome; deal.cargo=null;
    if (materialCount(du)) deal.shedPickup={point,cargo:{...du}};
    const action={shared:"帮忙卸货",seized:"截走余货",gone:"补给车离街"}[outcome];
    record(s,action+" · 你分得 "+payText(player)+"，阿渡分得 "+payText(du),
      {kind:"truckDeal",outcome,player,du});
    if (s.campaign && (outcome==="shared" || outcome==="seized")) {
      for (const id of ["qiao","du"]) remember(s,id,outcome==="shared" ? 1 : -2,outcome==="shared" ? "一起卸货" : "目击截货");
    }
  }
  function chooseTruck(s,split) {
    if (truckChoiceBlocked(s,split)) return false;
    const lot=Street.supplyManifest(s.elapsed),deal=s.delivery;
    if (split) {
      s.bag.food--; deal.status="hauling"; deal.cargo={player:lot.player,du:lot.du};
    } else {
      settleTruck(s,"seized",lot.total,{},null);
      deal.chaseUntil=s.elapsed+12;
      deal.pursuers=[s.block.people.qiao,s.block.people.du].map(a=>({
        resident:a.id,x:a.x,y:a.y,place:"street",speed:2.7,cd:1.05,path:[],repath:0
      }));
    }
    return true;
  }
  function finishTruck(s) {
    const cargo=s.delivery.cargo;
    if (!cargo || s.place!=="street" || Street.dayOpportunity(s)?.id!=="unload" ||
        Street.dist(s.p,Street.delivery.drop)>.95) return null;
    settleTruck(s,"shared",cargo.player,cargo.du,"drop");
    offerCart(s);
    return cargo;
  }
  function departTruck(s) {
    const deal=s.delivery;
    if (s.day!==2 || !["waiting","hauling"].includes(deal.status)) return false;
    const du=deal.cargo?.du || Street.supplyManifest(s.elapsed).du;
    settleTruck(s,"gone",{},du,"cart");
    return true;
  }
  function hitchCart(s) {
    const b = s.block, c = b.cart;
    if (!c || c.pushing || s.place !== (c.place || "street") || Street.dist(s.p, c) > 0.9 || b.haul > cartSpace(s)) return false;
    c.wood += b.haul;
    b.haul = 0;
    if (s.part === "carried") s.part = "cart";
    Object.assign(c, { x: s.p.x, y: s.p.y, pushing: true });
    return true;
  }
  function parkCart(s) {
    const c = s.block.cart;
    if (c?.pushing) Object.assign(c, { x: s.p.x, y: s.p.y, place:s.place, pushing: false });
  }
  function unloadCart(s) {
    const b = s.block, c = b.cart;
    if (!c?.pushing || !Street.outdoor(s.place) || Street.dist(s.p, Street.gate(s.base)) > 0.9) return false;
    const n = c.wood, part = s.part === "cart";
    const sealed=parcelSlots(s,c)>0;
    if (!n && !part && !sealed) return false;
    if (sealed) {
      const contents=Rebuild.parcelLabel(c), days=c.mail.map(box=>box.day);
      if (!Rebuild.storeParcels(s,c)) return false;
      record(s,"手推车在"+Street.building(s.base).name+"暂存封签货物 ×"+days.length,
        {kind:"parcelStored",site:s.base,days,contents});
    }
    if (n || part) unloadCargo(s,n,part,"cart","手推车");
    c.wood = 0;
    parkCart(s);
    return true;
  }
  function unloadCargo(s,n,part,mode,name) {
    s.sites[s.base].stock += n;
    s.block.delivered += n;
    if (part) storeDamper(s);
    noteFreight(s,"player",mode,n,part,name);
    record(s, name + "在" + Street.building(s.base).name + "卸下" + [n && (n + " 根撑木"), part && "液压缓冲器"].filter(Boolean).join("和"));
  }
  function noteFreight(s,owner,mode,timber,damper=false,carrier="徒手") {
    if (!timber && !damper) return;
    if (s.phase==="day") {
      const freight=s.block.freight;
      if (owner==="player") {
        freight[mode]=(freight[mode] || 0)+timber;
        if (damper) freight.part ??= mode;
      } else if (freight.neighbors) {
        freight.neighbors[owner]=(freight.neighbors[owner] || 0)+timber;
      }
      return;
    }
    const watch=s.block.history.at(-1);
    if (!watch || watch.day!==s.day || watch.closed) return;
    if (!watch.nightLoads) {
      // Older saves only measured freight up to the siren.
      watch.nightLoads=[];
      watch.partialNightLoads=true;
    }
    watch.nightLoads.push({owner,site:owner==="player" ? s.base : owner,carrier,timber,damper,seconds:s.elapsed});
  }
  function deliveredTimber(watch,owner) {
    const f=watch.freight;
    if (!f || (owner!=="player" && !f.neighbors)) return undefined;
    const before=owner==="player" ? f.foot+f.cart+(f.motor || 0) : f.neighbors[owner] || 0;
    const site=owner==="player" ? watch.base : owner;
    return (watch.nightLoads || []).reduce((n,load)=>n+(load.owner===owner && load.site===site ? load.timber : 0),before);
  }
  function storeDamper(s) {
    s.part="stored";
    s.partSite=s.base;
  }
  function damperPickupBlocked(s) {
    if (s.ending || s.part!=="stored" || s.place!==s.partSite) return "需到存放处取件";
    return s.block.haul || s.aid.panels || s.delivery.status==="hauling" ? "需腾出双手" : "";
  }
  function takeStoredDamper(s) {
    if (damperPickupBlocked(s)) return false;
    s.part="carried";
    delete s.partSite;
    return true;
  }
  function takePublicWood(s,pile,limit) {
    const n=Math.min(limit,s.block.piles[pile] || 0);
    if (n<=0) return 0;
    s.block.piles[pile]-=n;
    s.block.collected+=n;
    return n;
  }
  function collect(s, pile) {
    if (s.phase !== "day") return 0;
    const b = s.block, privateShelf = !pile;
    if (privateShelf && (s.place !== "annex" || !away(b.people[b.inside]))) return 0;
    if (pile && (s.place !== "street" || !piles[pile])) return 0;
    const n = privateShelf ? Math.min(3,woodRoom(s),b.people[b.inside].stock) : takePublicWood(s,pile,Math.min(2,woodRoom(s)));
    if (n<=0) return 0;
    if (privateShelf) {
      b.people[b.inside].stock -= n;
      b.takenHere += n;
      b.stolen += n;
    }
    if (b.cart?.pushing) b.cart.wood += n;
    else b.haul += n;
    record(s, privateShelf ? "你在" + nameOf(s,b.inside) + "家的仓架拿起 " + n + " 根撑木" :
      "你从" + piles[pile].name + (b.cart?.pushing ? "装车 " : "带走 ") + n + " 根撑木");
    return n;
  }
  function deposit(s) {
    if (s.place !== s.base) return 0;
    const goods=s.block.materialBag;
    if (materialCount(goods)) {
      depositMaterials(s,goods,"你带回");
      s.block.materialBag={};
    }
    const n = s.block.haul;
    const damper=s.part==="carried";
    if (damper) storeDamper(s);
    noteFreight(s,"player","foot",n,damper);
    if (!n) return 0;
    s.sites[s.base].stock += n;
    s.block.haul = 0;
    s.block.delivered += n;
    record(s, "你将 " + n + " 根撑木存入" + Street.building(s.base).name);
    return n;
  }
  function depositMaterials(s,goods,receipt) {
    if (!materialCount(goods)) return;
    transfer(null,s.sites[s.base].materials,goods);
    record(s,receipt+materialText(goods)+"，已放入"+Street.building(s.base).name+"门料箱",{kind:"materialDeposit",site:s.base,goods});
  }
  function moveMaterials(s,store) {
    if (s.place!==s.base || s.ending) return false;
    const box=s.sites[s.base].materials, from=store ? s.bag : box, to=store ? box : s.bag;
    const goods=Object.fromEntries(materialKeys.filter(k=>from[k]>0).map(k=>[k,from[k]]));
    if (!materialCount(goods)) return false;
    transfer(from,to,goods);
    record(s,"你"+(store ? "把"+materialText(goods)+"存入" : "从")+Street.building(s.base).name+"门料箱"+(store ? "" : "取回"+materialText(goods)),
      {kind:store ? "materialStored" : "materialWithdrawn",site:s.base,goods});
    return true;
  }
  function leaveRoom(s, caught = false) {
    const b = s.block, id = b.inside;
    if (!id) return null;
    const goods=b.materialsHere;
    if (caught && (materialCount(goods) || b.takenHere)) witnessTheft(s,id);
    if (materialCount(goods)) {
      if (caught) transfer(b.materialBag,b.people[id].workshop.stock,goods);
      record(s,caught ? nameOf(s,id)+"在侧仓撞见你，追回"+materialText(goods)+(b.takenHere ? "和 "+b.takenHere+" 根撑木" : "") : "你从"+nameOf(s,id)+"的备门箱带出"+materialText(goods),
        {kind:caught?"materialsCaught":"materialTheft",owner:id,goods});
    }
    b.materialsHere={};
    if (caught && b.takenHere) {
      b.people[id].stock += b.takenHere;
      b.haul -= b.takenHere;
      b.stolen -= b.takenHere;
    }
    if (caught && !materialCount(goods)) record(s, nameOf(s,id) + "在侧仓撞见你" + (b.takenHere ? "，追回 " + b.takenHere + " 根撑木" : ""));
    if (!caught && b.takenHere) record(s, "你从" + nameOf(s,id) + "的侧仓带出 " + b.takenHere + " 根撑木");
    b.inside = null;
    b.takenHere = 0;
    return id;
  }
  function travel(a, mode, to) {
    delete a.inquiry;
    a.mode = mode;
    a.path = Street.path("street", a, to);
  }
  const returnHome = a => travel(a, "returning", entrance(a.id));
  function headToPost(s) {
    const gate=Street.gate(s.block.post,3.8);
    travel(s.block.people.lan,"toPost",{x:gate.x+0.36,y:gate.y});
  }
  function canAssign(s) {
    const lan=s.block.people.lan;
    return s.recruited && !s.ending && s.phase === "day" && s.elapsed < recallAt(s) &&
      (!s.campaign ? Street.districtOf(s.base)==="street" : !lan.callSign && lan.lifeState==="settled" && lan.trust>=0);
  }
  function onPost(s) {
    const a = s.block.people.lan;
    return s.phase === "day" && s.block.post === s.base && (a.mode === "onPost" ||
      (a.inquiry?.resume.mode === "onPost" && Street.dist(a, a.inquiry.resume) < 1.25));
  }
  const payItems=["timber",...materialKeys];
  const payLimit=2;
  const payName=k=>k==="timber" ? "撑木" : Street.resources[k].name;
  const payText=cargo=>payItems.filter(k=>cargo[k]>0).map(k=>payName(k)+" ×"+cargo[k]).join("、") || "空";
  function payCargo(a) {
    return a.payFrom ? carriedCargo(a) : {};
  }
  function carriedCargo(a) {
    return a.pack ? {...a.workshop?.load,timber:a.pack} : {...a.workshop?.load};
  }
  function payStock(s,item) {
    const site=s.sites[s.base];
    return item==="timber" ? site.stock : site.materials[item] || 0;
  }
  function payBlocked(s) {
    const lan=s.block.people.lan;
    if (!canAssign(s) || s.block.post!==s.base) return "需在当天看仓时交付";
    if (!onPost(s) || lan.mode!=="onPost") return "等阿岚到岗后交付";
    if (materialCount(payCargo(lan))>=payLimit) return "已经装满，交班后带回诊所";
    return guarded(s) ? "" : "回到据点交给阿岚";
  }
  function payGuard(s,item) {
    if (!payItems.includes(item) || payBlocked(s) || payStock(s,item)<1) return false;
    const lan=s.block.people.lan,site=s.sites[s.base];
    if (item==="timber") { site.stock--; lan.pack++; }
    else transfer(site.materials,lan.workshop.load,{[item]:1});
    lan.payFrom=s.base;
    record(s,"你从"+Street.building(s.base).name+"交给阿岚"+payName(item)+" ×1",{kind:"guardPay",site:s.base,item});
    remember(s,"lan",1,"兑现看仓报酬");
    return true;
  }
  function assign(s, watch) {
    const b = s.block, lan = b.people.lan, dest = watch ? s.base : null;
    if (b.post === dest || (watch && !canAssign(s))) return false;
    b.post = dest;
    if (watch && !lan.pack && !materialCount(lan.workshop.load)) headToPost(s);
    else if (lan.mode !== "returning") returnHome(lan);
    record(s, watch ? "约阿岚到" + Street.building(dest).name + "看仓" : "结束看仓，阿岚回诊所",
      {kind:watch ? "guardAssigned" : "guardReleased",site:s.base});
    return true;
  }
  function unload(s, a, notice) {
    const paid=a.payFrom ? payCargo(a) : null;
    const freight=a.workshop?.loadSource==="truck" ? carriedCargo(a) : null;
    if (materialCount(a.workshop?.load)) {
      const w=a.workshop, goods=w.load;
      transfer(null,w.stock,goods); w.load={};
      if (!paid && !freight) {
        const source=w.loadSource || "yard";
        const from=source===a.woodRaidSite ? "从"+Street.building(source).name : "";
        recordWorkshop(s,a,"Delivery",from+"把"+materialText(goods)+"带回"+homes[a.id].room+"备门箱",{goods,source});
      }
    }
    if (a.workshop) delete a.workshop.loadSource;
    if (a.pack) {
      noteFreight(s,a.id,"foot",a.pack);
      a.stock += a.pack;
      a.carriedHome += a.pack;
      if (!paid && !freight) record(s, nameOf(s,a.id) + "带 " + a.pack + " 根撑木回家");
      a.pack = 0;
    }
    if (paid) {
      notice("阿岚把看仓报酬带回诊所后屋 · "+payText(paid),{kind:"guardPayHome",site:a.payFrom,cargo:paid});
      delete a.payFrom;
    }
    if (freight) notice("阿渡把分货带回旧车棚 · "+payText(freight),{kind:"duTruckHome",cargo:freight});
    a.mode = "home";
    a.raidBase = null;
    delete a.raidMats;
    a.source = null;
    if (s.campaign) {
      if (a.medicalPack) { a.medicine+=a.medicalPack; delete a.medicalPack; }
      collectDoorstep(s,a);
      treatInjury(s,a);
    }
  }
  function workDoor(s,q,dt,notice) {
    const w=q.workshop;
    if (!w.job) {
      if (!nextDoorCost(q) || materialCount(missing(q))) return false;
      const tier=q.levels.door+1, cost=nextDoorCost(q);
      for (const [k,n] of Object.entries(cost)) w.stock[k]-=n;
      w.job={tier,left:Gear.time("door",tier)};
      recordWorkshop(s,q,"Order","从备门箱领用"+materialText(cost)+"，开始装门",{tier,goods:cost});
    }
    w.job.left-=dt;
    if (w.job.left<=0) {
      const tier=w.job.tier;
      Gear.finish(q,"door",tier);
      w.job=null;
      recordDoor(s,q.id,q.id,tier);
      notice(homes[q.id].room+"装上了 "+tier+" 级"+Gear.name("door",tier));
    }
    return true;
  }
  function walk(a, dt) {
    if (a.path.length && Street.walkTo(a, a.path[0], dt * 1.17, "street")) a.path.shift();
    return !a.path.length;
  }
  function investigate(s, point) {
    if (s.phase !== "day" || s.place !== "street" || s.ending) return [];
    const listeners = [];
    for (const a of Object.values(s.block.people)) {
      if (a.lifeState && a.lifeState!=="settled") continue;
      if (Street.dist(a, point) > Street.fieldRules.hearing) continue;
      const route = Street.path("street", a, point);
      if (!route.length) continue;
      // A second tin changes the detour, not the work or cargo the resident left behind.
      const resume = a.inquiry?.resume || { mode: a.mode, path: a.path, x: a.x, y: a.y };
      a.inquiry = { resume, left: 5.5, back: false };
      a.mode = "checking";
      a.path = route;
      listeners.push(a);
    }
    return listeners;
  }
  function checkSound(a, dt) {
    if (a.path.length && !walk(a, dt)) return;
    const check = a.inquiry;
    if (check.back) {
      a.mode = check.resume.mode;
      a.path = check.resume.path;
      delete a.inquiry;
      return;
    }
    check.left -= dt;
    if (check.left <= 0) {
      check.back = true;
      a.path = Street.path("street", a, check.resume);
    }
  }
  function cartPosition(s, id) {
    if (s.day !== 2 || s.phase !== "day" || (id !== "qiao" && id !== "du")) return null;
    const index = id === "qiao" ? 0 : 1, deal = s.delivery;
    if (deal.status === "waiting") return Street.cartCrew(s.elapsed)[index];
    if (deal.status === "hauling") return index ? Street.delivery.drop : Street.delivery.cart;
    return deal.pursuers.find(p => p.resident === id) ?? (deal.pursuers[0]?.resident ? null : deal.pursuers[index]);
  }
  function fetchTruck(s,a,dt) {
    const parcel=s.delivery.shedPickup;
    if (!parcel || a.pack || materialCount(a.workshop.load)) return false;
    const stop=Street.delivery[parcel.point];
    if (a.mode!=="toFreight") travel(a,"toFreight",stop);
    if (walk(a,dt) && Street.dist(a,stop)<.12) {
      const cargo=parcel.cargo;
      // A trip takes two pieces. Carry the brace timber first, then split raw materials across hands.
      if (cargo.timber>0) {a.pack=1; cargo.timber--;}
      const goods=pickMaterials(cargo,2-a.pack,missing(a));
      transfer(cargo,a.workshop.load,goods);
      transfer(cargo,a.workshop.load,pickMaterials(cargo,2-a.pack-materialCount(goods)));
      const load=carriedCargo(a);
      a.workshop.loadSource="truck";
      record(s,"阿渡在"+(parcel.point==="drop" ? "修车铺卸货点" : "诊所车位")+"扛起 "+payText(load),{kind:"duTruckPickup",cargo:load});
      if (!materialCount(cargo)) delete s.delivery.shedPickup;
      returnHome(a);
    }
    return true;
  }
  function startRaid(s,a,notice) {
    const b=s.block;
    if (b.absent<5 || (!s.campaign && Street.districtOf(s.base)!=="street")) return false;
    const need=missing(a);
    const forWood=a.id==="du" && s.day===3 && s.delivery.status==="seized" && !a.woodRaidSite &&
      need.wood===1 && materialCount(need)===1;
    if (forWood) a.woodRaidSite=s.base;
    else {
      const raider=(s.day<=3 ? ["du","man","qiao"][s.day-1] : ["man","du","qiao","lan"][(s.day-4)%4]);
      if (a.id!==raider || b.attempted || s.elapsed<34 || (s.day>3 && allied(s,a))) return false;
      if (s.campaign && s.day>3) {
        const store=s.sites[s.base];
        a.raidMats=!!materialCount(pickMaterials(store.materials,2,supplyNeed(a)));
        if (!a.raidMats && (a.id==="man" || a.stock>=2 || !store.stock)) return false;
        // The one-board search after the Cycle 2 heist belongs to that outing.
        // A later raid can be after brackets, scrap, or a spare brace instead.
        delete a.woodRaidSite;
      } else if (!(a.id==="man" ? materialCount(need) : s.sites[s.base].stock)) return false;
      b.attempted=true;
    }
    a.raidBase=s.base;
    travel(a,"prowling",raidDoor(s.base));
    if (forWood) notice("旧车棚升门还缺一份木料，阿渡动身去"+Street.building(s.base).name+"找料",
      {kind:"duWoodRaid",owner:a.id,site:s.base,tier:a.levels.door+1});
    else notice(nameOf(s,a.id)+"往你家门口去了");
    return true;
  }
  function recall(s,a) {
    const mode=a.inquiry?.resume.mode || a.mode;
    if (a.woodRaidSite && (mode==="prowling" || mode==="taking"))
      record(s,"警报响了，阿渡放弃找木料，空手回旧车棚",{kind:"raidStopped",owner:a.id,site:a.raidBase,reason:"dusk"});
    returnHome(a);
  }
  function act(s, a, dt, notice) {
    const b = s.block, h = homes[a.id], day = s.phase === "day";
    if (s.campaign && handleDisplacement(s,a,dt)) return;
    // Keep the keeper's outing schedule even when she steps away from her post.
    if (a.id === "lan" && b.post && a.trips < 2 && s.elapsed >= h.leave + a.trips * 62) a.trips++;
    if (a.inquiry && day) { checkSound(a, dt); return; }
    const cart = cartPosition(s, a.id);
    if (cart) {
      if (s.delivery.status === "seized") {
        // The combat pursuit already advances this same resident in dayCrew.
        a.x = cart.x; a.y = cart.y; a.mode = "cart"; a.path = [];
        return;
      }
      if (a.mode !== "cart") travel(a, "cart", cart);
      if (a.path.length) walk(a, dt);
      else Street.walkTo(a, cart, dt * 3.2, "street");
      return;
    }
    if (a.mode === "cart" && !(a.id==="du" && s.delivery.shedPickup && !a.pack && !materialCount(a.workshop.load))) returnHome(a);
    if ((!day || s.elapsed >= recallAt(s)) && a.mode !== "home" && a.mode !== "returning") recall(s,a);
    if (a.id === "lan" && b.post) {
      if (a.mode === "toPost") {
        if (walk(a, dt)) {
          if (Street.dist(a,Street.gate(b.post,3.8))>0.8) { headToPost(s); return; }
          a.mode = "onPost";
          notice("阿岚到了" + Street.building(b.post).name + "门前，开始看仓");
        }
        return;
      }
      if (a.mode === "onPost") return;
    }
    if (a.mode === "returning") {
      if (walk(a, dt)) {
        if (Street.dist(a,entrance(a.id))>.12) { returnHome(a); return; }
        unload(s, a, notice);
        if (a.id === "lan" && b.post) headToPost(s);
      }
      return;
    }
    if (a.mode==="home" && s.campaign) {
      collectDoorstep(s,a);
      if (day && s.day>=4) patchDoor(s,a);
    }
    if (a.mode==="home" && a.workshop && workDoor(s,a,dt,notice)) return;
    if (!day || s.elapsed >= recallAt(s)) return;
    if (a.id==="du" && fetchTruck(s,a,dt)) return;
    if (a.mode === "home") {
      if (startRaid(s,a,notice)) return;
      if (s.campaign && s.day>=4 && startSupplyRun(s,a)) return;
      if (a.trips < 2 && s.elapsed >= h.leave + a.trips * 62) {
        const source = [h.pile, h.pile === "east" ? "west" : "east"].find(id => b.piles[id] > 0);
        a.trips++;
        if (source) {
          a.source = source;
          travel(a, "going", piles[source]);
        }
      }
      if (a.mode==="home" && a.workshop && s.elapsed>=a.workshop.nextTrip) {
        const need=missing(a);
        if (materialCount(pickMaterials(b.yard,2,need))) {
          travel(a,"fetching",yard);
          recordWorkshop(s,a,"Trip","去旧货场补"+materialText(need),{need});
        }
      }
    } else if (a.mode==="supplyRun" || a.mode==="atDepot") {
      advanceSupplyRun(s,a,dt);
    } else if (a.mode==="fetching") {
      if (walk(a,dt)) { a.mode="sorting"; a.wait=9; }
    } else if (a.mode==="sorting") {
      a.wait-=dt;
      if (a.wait<=0) {
        const goods=pickMaterials(b.yard,2,missing(a));
        transfer(b.yard,a.workshop.load,goods);
        a.workshop.nextTrip=s.elapsed+15;
        if (materialCount(goods)) a.workshop.loadSource="yard";
        recordWorkshop(s,a,"Pickup",materialCount(goods) ? "在料架取到"+materialText(goods) : "赶到时，所缺门料已经被拿走",{goods});
        returnHome(a);
      }
    } else if (a.mode === "going") {
      if (walk(a, dt)) { a.mode = "search"; a.wait = 12; }
    } else if (a.mode === "search") {
      a.wait -= dt;
      if (a.wait <= 0) {
        const n = Math.min(1, b.piles[a.source]);
        b.piles[a.source] -= n;
        a.pack += n;
        a.gathered += n;
        returnHome(a);
      }
    } else if (a.mode === "prowling" || a.mode === "taking") {
      const stopped={kind:"raidStopped",owner:a.id,site:a.raidBase}, name=nameOf(s,a.id);
      const target=raidDoor(s.base);
      if (a.raidBase !== s.base) {
        returnHome(a);
        notice(name + "到了旧址，空手离开",{...stopped,reason:"moved"});
      } else if (guarded(s)) {
        returnHome(a);
        notice("你守住了门口，" + name + "空手离开",{...stopped,reason:"player"});
      } else if (onPost(s) && Street.dist(a, b.people.lan) < 1.25) {
        returnHome(a);
        b.lastGuardStop = { day: s.day, resident: a.id };
        notice("阿岚在你家门前拦下" + name + (a.id==="man" || a.woodRaidSite ? "，门料保住了" : "，仓木保住了"),{...stopped,reason:"lan"});
      } else if (a.mode === "prowling" || Street.dist(a,target)>.12) {
        if (!a.path.length && Street.dist(a,target)>.12) travel(a,"prowling",target);
        if (walk(a,dt) && Street.dist(a,target)<=.12) {
          a.mode="taking"; a.wait=6;
          notice(name+(a.woodRaidSite ? "正在你家的门料箱找木料" : "正在翻你家的仓")+"，再过 6 秒就会离开");
        }
      } else {
        a.wait -= dt;
        if (a.wait <= 0) {
          if (a.id==="man" || a.woodRaidSite || a.raidMats) {
            const box=s.sites[a.raidBase].materials, need=a.raidMats ? supplyNeed(a) : missing(a);
            const goods=a.woodRaidSite ? pickMaterials(box,1,{wood:need.wood}) : pickMaterials(box,2,need);
            if (materialCount(goods)) {
              transfer(box,a.workshop.load,goods);
              a.workshop.loadSource=a.raidBase;
              recordWorkshop(s,a,"Theft","从"+Street.building(a.raidBase).name+"挑走"+materialText(goods),{goods,need,source:a.raidBase});
              notice(name+"带着"+materialText(goods)+"往"+h.room+"走了");
            } else notice(name+"没取到所缺的门料，空手离开",{...stopped,reason:"empty"});
            returnHome(a);
            return;
          }
          const n = Math.min(s.campaign && s.day>3 ? Math.max(0,2-a.stock) : 2, s.sites[s.base].stock);
          s.sites[s.base].stock -= n;
          a.pack += n;
          a.stolen += n;
          b.lost += n;
          returnHome(a);
          notice(name + "从你家带走 " + n + " 根撑木");
        }
      }
    }
  }
  function tick(s, dt, show, relayImpact) {
    const notice=(msg,detail)=>{record(s,msg,detail);show(msg);};
    const b = s.block;
    if (b.post && s.phase === "day" && s.elapsed >= recallAt(s)) {
      b.post = null;
      notice("看仓收班，阿岚回诊所准备守夜");
    }
    const owner = b.inside && b.people[b.inside];
    const comingHome = owner && headingHome(owner);
    if (s.phase === "day") {
      b.absent = guarded(s) ? 0 : b.absent + dt;
      if (b.absent && !onPost(s)) b.freight.vacant += dt;
    }
    for (const a of Object.values(b.people)) act(s, a, dt, notice);
    if (owner && !comingHome && headingHome(owner)) notice(nameOf(s,owner.id) + "正在折返，侧门外传来脚步声");
    if (s.phase === "night") night(s,relayImpact);
  }
  function dawn(s) {
    s.block.freight = freightDay();
    supplyYard(s);
    s.block.people.qiao.workshop.nextTrip=8;
    s.block.people.man.workshop.nextTrip=s.day===2 ? 42 : 13;
    s.block.people.lan.workshop.nextTrip=58;
    s.block.people.du.workshop.nextTrip=s.day===2 ? 72 : 42;
    s.block.absent = 0;
    s.block.attempted = false;
    for (const a of Object.values(s.block.people)) {
      a.trips=0;
      if (s.campaign) {
        a.cityTrips=0;
        a.supplyAt=homes[a.id].leave;
        a.repairs=0;
        if (a.lifeState==="wounded" && a.injuredDay<s.day) {
          if (!treatInjury(s,a)) beginDeparture(s,a);
        }
      }
    }
    if (s.campaign?.mode==="endless" && s.day>s.campaign.completedDay && (s.day-s.campaign.completedDay)%3===0) inviteNewcomer(s);
  }
  function stores(s) {
    return { player: s.sites[s.base], ...s.block.people };
  }
  const waveCount = day => day<=3 ? [7, 9, 11][day-1] : Math.min(15,8+Math.floor((day-4)/3));
  function impactAt(day, index, id, s) {
    const offset = ["man", "lan", "du", "qiao"].indexOf(id) * 0.58;
    const duration=s && s.campaign ? Street.nightLength(s) : Street.nights[Math.min(day,3)-1];
    return 5 + index * (duration - 11) / (waveCount(day) - 1) + offset;
  }
  function relayHouse(s) {
    if (s.campaign?.projects.power && s.campaign.power==="street") {
      return Object.values(s.block.people).filter(a=>a.lifeState==="settled" && a.hp>0)
        .sort((a,b)=>(a.hp+a.stock*4)-(b.hp+b.stock*4))[0];
    }
  }
  function relayAtSiren(s) {
    const house=relayHouse(s);
    if (!house) return;
    const waves=[], cover=house.levels.door>=3 ? 3 : 4;
    for (let i=3;i<waveCount(s.day) && waves.length<2;i++) {
      if (i%5!==1 && i%cover!==0) waves.push({index:i,at:impactAt(s.day,i,house.id,s)});
    }
    return {owner:house.id,name:nameOf(s,house.id),waves};
  }
  function relayOpen(s,call) {
    return !!call && s.phase==="night" && !s.ending && s.elapsed>=call.waves[0].at-16 &&
      s.block.people[call.owner].hp>0 && call.waves.some(w=>!w.settled && !w.stopped);
  }
  function approachRelay(s,call) {
    if (!relayOpen(s,call)) return;
    const door=entrance(call.owner);
    for (const w of call.waves) {
      if (w.foe || w.settled || s.elapsed<w.at-6 || s.elapsed>=w.at) continue;
      w.foe=++s.serial;
      // These are two of this household's scheduled blows. An unanswered call
      // lands on the same watch clock and uses the same stock as any other blow.
      s.enemies.push({id:w.foe,relayOwner:call.owner,place:"street",x:door.x,y:door.y+4,
        hp:3,max:3,speed:.8,day:false,sleep:false,cd:0});
    }
  }
  function stopRelayFoe(s,foe) {
    const call=s.block.history.at(-1)?.relay;
    const wave=call?.waves.find(w=>w.foe===foe.id && !w.settled);
    if (wave) { wave.stopped=true; call.answered=true; }
  }
  function dusk(s) {
    s.block.post = null;
    const stop = s.block.lastGuardStop;
    const watch = { day: s.day, base: s.base, gates: {}, freight: { ...s.block.freight }, nightLoads: [], guardStopped: stop?.day === s.day ? stop.resident : null };
    const call=relayAtSiren(s);
    if (call) watch.relay=call;
    const shift=s.campaign?.gateShift;
    if (shift?.day===s.day && shift.made>0) {
      const home=shift.owner==="home";
      watch.gateShift={made:shift.made,place:home ? Street.building(shift.base).name : shift.who,
        gate:home ? (shift.base===s.base ? "player" : null) : shift.owner};
    }
    for (const [id, site] of Object.entries(stores(s))) {
      if (id !== "player" && site.mode !== "home" && (!site.lifeState || site.lifeState==="settled")) recall(s,site);
      let next = 0;
      while (id !== "player" && next < waveCount(s.day) && impactAt(s.day, next, id,s) < s.elapsed) next++;
      watch.gates[id] = { hp: site.hp, stock: site.stock, spent: 0, repelled: 0, next };
      if (s.campaign && id!=="player") Object.assign(watch.gates[id],{name:nameOf(s,id),status:site.lifeState});
      if (site.levels) Object.assign(watch.gates[id],{tier:site.levels.door,max:site.max});
    }
    s.block.history.push(watch);
  }
  function absorb(s, id) {
    const site = id === "player" ? s.sites[s.base] : s.block.people[id];
    if (!site.stock || site.hp <= 0) return false;
    site.stock--;
    const watch=s.block.history.at(-1);
    if (id==="player" && watch.evacuation?.to===s.base) {
      watch.evacuation.spent=(watch.evacuation.spent || 0)+1;
    } else watch.gates[id].spent++;
    return true;
  }
  function night(s,relayImpact) {
    const watch = s.block.history.at(-1);
    const call=watch.relay;
    if (call) approachRelay(s,call);
    const streetLights=!!s.campaign && typeof Rebuild!=="undefined" && Rebuild.nightPower(s)==="street";
    for (const [id, a] of Object.entries(s.block.people)) {
      const row = watch.gates[id], i = row.next;
      if (i >= waveCount(s.day) || s.elapsed < impactAt(s.day, i, id,s)) continue;
      row.next++;
      const relief=call?.owner===id && call.waves.find(w=>w.index===i);
      if (relief) {
        relief.settled=true;
        if (relief.foe) s.enemies=s.enemies.filter(e=>e.id!==relief.foe);
        if (relief.stopped) { row.repelled++; continue; }
      }
      if (a.lifeState && a.lifeState!=="settled") continue;
      const before=a.hp;
      if ((streetLights && i%5===1) || (a.mode==="home" && i%(s.campaign && s.day>3 && a.levels.door>=3 ? 3 : 4)===0)) row.repelled++;
      else if (a.mode==="home" && i%7===2 && typeof Rebuild!=="undefined" && Rebuild.houseCircuit?.(s,id)) {
        row.repelled++; row.lampBlocks=(row.lampBlocks || 0)+1;
      } else if (!absorb(s, id)) {
        const heavy=s.campaign && s.day>3 && Street.bossNight(s) && i===Math.floor(waveCount(s.day)*.6);
        a.hp=Math.max(0,a.hp-(heavy ? 12 : 4));
      }
      if (relief?.foe) relayImpact?.(entrance(id),before-a.hp);
    }
  }
  function closeWatch(s) {
    const watch = s.block.history.at(-1);
    if (!watch || watch.day !== s.day || watch.closed) return;
    watch.closed = true;
    for (const [id, current] of Object.entries(stores(s))) {
      const site=id==="player" && watch.base!==s.base ? s.sites[watch.base] : current;
      const beforeEscape=id==="player" ? watch.evacuation : null;
      watch.gates[id].endHp = beforeEscape?.hp ?? site.hp;
      watch.gates[id].endStock = beforeEscape?.stock ?? site.stock;
      if (beforeEscape) {
        watch.evacuation.endHp=current.hp;
        watch.evacuation.endStock=current.stock;
      }
      if (site.levels) Object.assign(watch.gates[id],{endTier:site.levels.door,endMax:site.max});
      if (s.campaign && id!=="player") {
        if (site.lifeState==="settled" && site.hp<=0) injure(s,site);
        // The verdict follows this watch without another simulation tick.
        // Only dressings already in the resident's own house can count here.
        if (site.lifeState==="wounded") treatInjury(s,site);
        watch.gates[id].endStatus=site.lifeState;
      }
    }
    trimEndlessRecords(s);
  }
  function watchCount(s) {
    return (s.block.archivedWatches || 0)+s.block.history.filter(w=>w.closed).length;
  }
  function trimEndlessRecords(s) {
    const c=s.campaign,b=s.block;
    if (c?.mode!=="endless" || !Number.isInteger(c.completedDay)) return;
    const latest=b.history.findLast(w=>w.closed)?.day;
    if (!latest || latest-c.completedDay<=60) return;
    const historic=row=>row.day>c.completedDay && row.day<latest-59;
    const archived=b.history.filter(w=>w.closed && historic(w)).length;
    if (!archived) return;
    b.archivedWatches=(b.archivedWatches || 0)+archived;
    b.history=b.history.filter(w=>!w.closed || !historic(w));
    b.events=b.events.filter(e=>!historic(e));
    if (b.departures) b.departures=b.departures.filter(d=>!historic(d));
  }
  const visibleActor=a=>!!a && a.lifeState!=="vacant";
  const nameOf=(s,id)=>s.block.people[id]?.callSign || homes[id]?.name || id;
  const allied=(s,a)=>a.lifeState==="settled" && (a.trust>=2 ||
    (a.id==="lan" && !a.callSign && s.recruited && a.trust>=0));
  function roster(s) {
    return Object.values(s.block.people).map(a=>({
      id:a.id,name:nameOf(s,a.id),room:homes[a.id].room,status:activity(a),lifeState:a.lifeState || "settled",
      trust:a.trust || 0,active:visibleActor(a) && a.lifeState!=="arriving",allied:allied(s,a),
      wounded:a.lifeState==="wounded" || a.lifeState==="departing"
    }));
  }
  function endingKind(s) {
    const present=roster(s).filter(a=>a.active);
    return present.some(a=>a.allied) ? "together" : present.length ? "apart" : "alone";
  }
  function remember(s,id,change,reason) {
    const a=s.block.people[id];
    if (!s.campaign || !visibleActor(a)) return;
    a.memories ??= {};
    if (change>0 && a.memories[reason]===s.day) return;
    a.memories[reason]=s.day;
    a.trust=Math.max(-3,Math.min(3,(a.trust || 0)+change));
    record(s,nameOf(s,id)+" · "+reason,{kind:"relationship",owner:id,trust:a.trust});
  }
  function witnessTheft(s,id) { remember(s,id,-2,"目击失窃"); }
  function meeting(s,id) {
    const a=s.block.people[id];
    return visibleActor(a) ? {id:"meet-"+id,x:a.x,y:a.y,place:"street",name:nameOf(s,id)} : null;
  }
  // A parcel at an empty doorstep still belongs to that address. The owner
  // signs for it on return, even if the player has since moved or quit.
  function collectDoorstep(s,a) {
    if (!a.doorstep || !materialCount(a.doorstep) || Street.dist(a,entrance(a.id))>.2) return;
    const goods=a.doorstep;
    const addressedTo=a.doorstepFor;
    a.doorstep={};
    delete a.doorstepFor;
    for (const k of materialKeys) if (goods[k]) a.workshop.stock[k]=(a.workshop.stock[k] || 0)+goods[k];
    a.stock+=goods.timber || 0;
    a.medicine+=goods.pads || 0;
    if (goods.timber) noteFreight(s,a.id,"foot",goods.timber);
    if (!addressedTo || addressedTo===nameOf(s,a.id))
      remember(s,a.id,goods.pads && a.lifeState==="wounded" ? 2 : 1,"收到署名物资");
    record(s,nameOf(s,a.id)+" · 自家门前的包裹已入仓",{kind:"aidHome",owner:a.id,goods});
  }
  function receiveAid(s,id,goods) {
    const a=s.block.people[id];
    if (!s.campaign || !visibleActor(a) || a.lifeState==="arriving" || s.ending || s.phase!=="day" ||
        !Street.outdoor(s.place) || !goods || typeof goods!=="object") return false;
    const entries=Object.entries(goods);
    if (!entries.length || entries.some(([k,n])=>!["wood","metal","parts","timber","pads"].includes(k) ||
        !Number.isInteger(n) || n<0) || !materialCount(goods)) return false;
    const atDoor=Street.dist(s.p,entrance(id))<1.12;
    if (atDoor) {
      a.doorstepFor=nameOf(s,id);
      transfer(null,a.doorstep,goods);
      if (a.mode==="home" || a.mode==="injured") { collectDoorstep(s,a); treatInjury(s,a); }
      return true;
    }
    if (Street.dist(s.p,a)>1.12) return false;
    for (const k of materialKeys) if (goods[k]) a.workshop.load[k]=(a.workshop.load[k] || 0)+goods[k];
    a.pack+=goods.timber || 0;
    a.medicalPack=(a.medicalPack || 0)+(goods.pads || 0);
    if (a.lifeState==="departing" && goods.pads) {
      a.lifeState="wounded";
      a.injuredDay=s.day;
    }
    remember(s,id,goods.pads && a.lifeState==="wounded" ? 2 : 1,"收到署名物资");
    returnHome(a);
    return true;
  }
  function exchange(s,id,kind) {
    const a=s.block.people[id];
    if (!a || s.ending || s.phase!=="day" || !Street.outdoor(s.place)) return false;
    if (kind==="aid" && s.bag.pads>0 && receiveAid(s,id,{pads:1})) { s.bag.pads--; return true; }
    if (kind==="timber") {
      const ownDoor=Street.dist(s.p,Street.gate(s.base))<1.12;
      const stock=s.block.haul ? s.block : ownDoor ? s.sites[s.base] : null;
      const key=stock===s.block ? "haul" : "stock";
      if (!stock?.[key] || !receiveAid(s,id,{timber:1})) return false;
      stock[key]--;
      return true;
    }
    if (kind!=="trade" || !s.campaign || a.mode!=="home" || a.lifeState!=="settled" ||
        a.trust<0 || !s.bag.food || Street.dist(s.p,entrance(id))>=1.12) return false;
    const goods=pickMaterials(a.workshop.stock,1,playerDoorPlan(s).need);
    const deal=materialCount(goods) ? goods : pickMaterials(a.workshop.stock,1);
    if (!materialCount(deal)) return false;
    delete deal.timber;
    s.bag.food--;
    a.rations=(a.rations || 0)+1;
    transfer(a.workshop.stock,s.bag,deal);
    remember(s,id,1,"公平交易");
    return true;
  }
  function patchDoor(s,a) {
    if ((a.repairs || 0)>=2 || a.hp>=a.max-12 || !a.workshop.stock.wood || a.workshop.job) return;
    a.workshop.stock.wood--;
    a.hp=Math.min(a.max,a.hp+18);
    a.repairs=(a.repairs || 0)+1;
    record(s,nameOf(s,a.id)+" · 用木料修门",{kind:"homeRepair",owner:a.id,hp:a.hp});
  }
  function injure(s,a) {
    a.lifeState="wounded";
    a.injuredDay=s.day+1;
    if (s.block.post && a.id==="lan") s.block.post=null;
    delete a.escortBase;
    if (Street.dist(a,entrance(a.id))<.2) { a.mode="injured"; a.path=[]; }
    else returnHome(a);
    record(s,nameOf(s,a.id)+" · 门被攻破，需要敷料",{kind:"residentWounded",owner:a.id});
  }
  function treatInjury(s,a) {
    if (a.lifeState!=="wounded" || !(a.medicine>0) || Street.dist(a,entrance(a.id))>.2) return false;
    a.medicine--;
    a.lifeState="settled"; a.mode="home"; a.path=[];
    record(s,nameOf(s,a.id)+" · 已包扎，可以出门",{kind:"residentRecovered",owner:a.id});
    return true;
  }
  function cityExit(s) {
    const edge=City.make(s.citySeed).tiles[6*City.size];
    return City.point(edge,{x:.26,y:5.25});
  }
  function beginDeparture(s,a) {
    a.lifeState="departing";
    travel(a,"fleeing",cityExit(s));
    if (s.block.post && a.id==="lan") s.block.post=null;
    record(s,nameOf(s,a.id)+" · 准备撤离西岸",{kind:"residentRetreat",owner:a.id});
  }
  const newcomers=["阿禾","小舟","阿松","小柚","桥生","阿棉"];
  function inviteNewcomer(s) {
    const b=s.block, empty=Object.values(b.people).find(a=>a.lifeState==="vacant");
    if (!empty || b.arrivalDay===s.day) return;
    b.arrivalDay=s.day;
    const number=b.newcomerCount || 0;
    b.newcomerCount=number+1;
    empty.callSign=newcomers[number%newcomers.length]+(number>=newcomers.length ? " "+(Math.floor(number/newcomers.length)+1) : "");
    empty.trust=0; empty.memories={}; empty.lifeState="arriving";
    empty.pack=1; empty.medicalPack=1; empty.medicine=0; empty.rations=1; empty.rescueDay=0;
    empty.workshop.load={wood:1}; empty.workshop.job=null;
    delete empty.payFrom; delete empty.woodRaidSite; delete empty.raidMats; delete empty.manifest; delete empty.escortBase;
    Object.assign(empty,cityExit(s));
    travel(empty,"arriving",entrance(empty.id));
    record(s,nameOf(s,empty.id)+" · 随车队入城",{kind:"newArrival",owner:empty.id,name:empty.callSign});
  }
  function handleDisplacement(s,a,dt) {
    if (a.lifeState==="vacant") return true;
    if (a.escortBase && s.phase==="night" && a.lifeState==="settled") {
      const gate=Street.gate(a.escortBase);
      if (Street.dist(a,gate)>.18) {
        if (!a.path.length) travel(a,"escort",gate);
        walk(a,dt);
      }
      return true;
    }
    if (a.escortBase) { delete a.escortBase; returnHome(a); }
    if (a.lifeState==="wounded") {
      if (Street.dist(a,entrance(a.id))>.18) {
        if (!a.path.length) returnHome(a);
        walk(a,dt);
      } else {
        if (a.mode==="returning") unload(s,a,()=>{});
        collectDoorstep(s,a);
        if (!treatInjury(s,a) && a.lifeState==="wounded") a.mode="injured";
      }
      return true;
    }
    if (a.lifeState!=="departing" && a.lifeState!=="arriving") return false;
    const leaving=a.lifeState==="departing", destination=leaving ? cityExit(s) : entrance(a.id);
    if (!a.path.length && Street.dist(a,destination)>.18) travel(a,leaving ? "fleeing" : "arriving",destination);
    if (!walk(a,dt) || Street.dist(a,destination)>.18) return true;
    if (leaving) {
      const name=nameOf(s,a.id);
      a.lifeState="vacant"; a.mode="empty";
      (s.block.departures ??= []).push({id:a.id,name,day:s.day});
      record(s,name+" · 已离开这座城",{kind:"residentLeft",owner:a.id,name});
    } else {
      a.lifeState="settled"; unload(s,a,()=>{}); patchDoor(s,a);
      record(s,nameOf(s,a.id)+" · 在空屋安顿下来",{kind:"residentSettled",owner:a.id});
    }
    return true;
  }
  // Store the public source's identity and the desired manifest, never a copy
  // of its stock. Recheck the live manifest on arrival, including after reload.
  function dispatch(s,id,point,goods) {
    const a=s.block.people[id];
    if (!s.campaign || s.phase!=="day" || s.ending || a?.lifeState!=="settled" ||
        !point?.id || !Street.walkable("street",point.x,point.y) || !goods ||
        Object.entries(goods).some(([k,n])=>!payItems.includes(k) || !Number.isInteger(n) || n<0) ||
        !materialCount(goods) || a.manifest) return false;
    a.manifest={point:{id:point.id,x:point.x,y:point.y},wanted:{...goods}};
    if (a.mode==="home") a.supplyAt=s.elapsed;
    return true;
  }
  function startSupplyRun(s,a) {
    const w=a.workshop, order=a.manifest;
    if (!order && ((a.cityTrips || 0)>=3 || s.elapsed<(a.supplyAt ?? homes[a.id].leave))) return false;
    if (a.pack || materialCount(w.load)) { returnHome(a); return true; }
    let target=order?.point;
    if (!target) {
      // These outside stockpiles and their depletion counters are also used by
      // the player's freight vehicles. Each household chooses its own shortage.
      if (!s.transport?.depotTaken) return false;
      const need=supplyNeed(a);
      if (!materialCount(need)) { a.supplyAt=s.elapsed+48; return false; }
      let shortest=Infinity;
      for (const spot of City.make(s.citySeed).depots.values()) {
        const distance=Street.dist(a,spot);
        if (distance<shortest && materialCount(pickMaterials(Transport.depotStock(s,spot),2,need))) {
          target=spot; shortest=distance;
        }
      }
      if (!target) { a.supplyAt=s.elapsed+48; return false; }
    }
    a.supplyPoint={id:target.id,x:target.x,y:target.y};
    travel(a,"supplyRun",target);
    if (!a.path.length && Street.dist(a,target)>.15) {
      delete a.supplyPoint; delete a.manifest; a.mode="home"; a.supplyAt=s.elapsed+60; return false;
    }
    return true;
  }
  function supplyNeed(a) {
    const need=missing(a), reserve=a.hp<a.max-12 ? 2 : 1;
    need.wood=Math.max(need.wood || 0,reserve-(a.workshop.stock.wood || 0));
    return need;
  }
  function advanceSupplyRun(s,a,dt) {
    const target=a.supplyPoint;
    if (!target) { returnHome(a); return; }
    if (Street.dist(a,target)>.12) {
      if (!a.path.length) travel(a,"supplyRun",target);
      walk(a,dt);
      return;
    }
    if (a.mode!=="atDepot") { a.mode="atDepot"; a.wait=4; }
    a.wait-=dt;
    if (a.wait>0) return;
    let goods={};
    if (a.manifest?.point.id===target.id) {
      const wanted=a.manifest.wanted, timber=Math.min(2,wanted.timber || 0);
      const load=pickMaterials(wanted,2-timber);
      if (timber) load.timber=timber;
      if (typeof Rebuild!=="undefined") goods=Rebuild.takeFreight(s,target.id,a.id,load) || {};
      if (materialCount(goods)) {
        for (const [k,n] of Object.entries(goods)) wanted[k]=Math.max(0,(wanted[k] || 0)-n);
      }
      if (!materialCount(goods) || !materialCount(wanted)) delete a.manifest;
    } else {
      const spot=Transport.depotAt(s,target.id);
      if (spot) {
        goods=pickMaterials(Transport.depotStock(s,spot),2,supplyNeed(a));
        const taken=s.transport.depotTaken[spot.id] ??= {};
        transfer(null,taken,goods);
      }
    }
    a.pack+=goods.timber || 0;
    for (const k of materialKeys) if (goods[k]) a.workshop.load[k]=(a.workshop.load[k] || 0)+goods[k];
    a.workshop.loadSource=target.id;
    a.cityTrips=(a.cityTrips || 0)+1; a.supplyAt=s.elapsed+36;
    record(s,nameOf(s,a.id)+" · "+(materialCount(goods) ? "在货台取货" : "货台已空"),{kind:"cityPickup",owner:a.id,source:target.id,goods});
    delete a.supplyPoint;
    returnHome(a);
  }
  function allyAt(s,point,needsRescue=false) {
    if (!s.campaign || s.phase!=="night" || !point) return null;
    return Object.values(s.block.people).filter(a=>allied(s,a) && (!needsRescue || a.rescueDay!==s.day) && Street.dist(a,point)<=4)
      .sort((a,b)=>Street.dist(a,point)-Street.dist(b,point))[0]?.id || null;
  }
  function escort(s,needsRescue=false) {
    const point=Street.outdoor(s.place) ? s.p : s.place===s.base ? Street.gate(s.base) : null;
    return allyAt(s,point,needsRescue);
  }
  function rescue(s) {
    const id=escort(s,true);
    if (!id || s.p.hp>0) return false;
    const a=s.block.people[id];
    a.rescueDay=s.day;
    if (a.medicalPack>0) a.medicalPack--;
    else if (a.medicine>0 && Street.dist(a,entrance(id))<.2) a.medicine--;
    else injure(s,a);
    s.p.hp=22;
    record(s,nameOf(s,id)+" · 把你从门口救回",{kind:"allyRescue",owner:id});
    return true;
  }
  function evacuate(s,newBase,id=escort(s)) {
    if (!s.campaign || s.phase!=="night" || !Street.building(newBase) || newBase===s.base) return null;
    const watch=s.block.history.at(-1);
    if (!watch || watch.closed || watch.day!==s.day) return null;
    const active=id && id===escort(s) ? s.block.people[id] : null;
    const previous=s.sites[s.base];
    watch.evacuation ??= {from:s.base,hp:previous.hp,stock:previous.stock,spent:0};
    Object.assign(watch.evacuation,{to:newBase,companion:active?.id || null});
    if (!active) return null;
    active.escortBase=newBase;
    travel(active,"escort",Street.gate(newBase));
    return active.id;
  }
  return { homes, piles, shelf, labels, activity, headingHome, investigate, entrance, guarded, away, initialize, objects, collect, deposit, leaveRoom,
    offerCart, cartCapacity, cartSpace, woodRoom, hitchCart, parkCart, unloadCart, unloadCargo, takePublicWood,
    damperPickupBlocked,takeStoredDamper,noteFreight,deliveredTimber,
    yard,bin,bins,materialSpot,materialKeys,bagSpace,materialStock,materialText,materialCount,pickMaterials,transfer,
    missing,materialOffer,collectMaterials,depositMaterials,playerDoorPlan,recordDoor,moveMaterials,
    canAssign,assign,onPost,payItems,payLimit,payName,payText,payCargo,payStock,payBlocked,payGuard,carriedCargo,
    chooseTruck,finishTruck,departTruck,truckChoiceBlocked,
    tick, dawn, dusk, absorb, closeWatch, watchCount, impactAt, waveCount, record, relayHouse, relayOpen, stopRelayFoe,
    visibleActor,nameOf,lanAtClinic,meeting,roster,endingKind,receiveAid,witnessTheft,exchange,dispatch,allyAt,escort,rescue,evacuate,cityExit };
})();
