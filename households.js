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
    toPost: "去你家看仓", onPost: "在你家看仓", fetching: "去旧货场找门料", sorting: "在料架挑门料", toFreight:"去领车棚分货" };
  const recallAt = Street.daySeconds - 18;
  const shelf = { id: "shelf", type: "shelf", x: 5.85, y: 1.83, icon: "wood" };
  const exit = { id: "exit", type: "exit", x: 2.24, y: 4.91, label: "从侧门回街上", icon: "door" };
  const entrance = id => ({ x: homes[id].x, y: 3.67 });
  const raidDoor = site => Street.gate(site,3.74);
  const guarded = s => s.place === s.base ||
    (Street.outdoor(s.place) && Street.dist(s.p, Street.gate(s.base,3.67)) < 1.25);
  const away = (a) => a.mode !== "home" && Street.dist(a, entrance(a.id)) > 1.35;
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
    transfer(null,b.yard,deliveries[s.day-1]);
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
  const bagSpace = s => 2-materialCount(s.block.materialBag);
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
    record(s,(homes[owner] ? homes[owner].name+"的"+homes[owner].room : "你的"+Street.building(site).name)+"装好 "+tier+" 级"+Gear.name("door",tier),
      {kind:"door",owner,site,tier});
  }
  function recordWorkshop(s,a,action,text,details) {
    record(s,homes[a.id].name+text,{kind:(a.id==="qiao" ? "joe" : a.id)+action,owner:a.id,...details});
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
  function objects(s) {
    const block = s.block;
    if (s.place === "annex") {
      const person = block.people[block.inside];
      const room=[{ ...shelf, label: "取仓里撑木 · 余 " + person.stock, empty: !person.stock || !woodRoom(s) }, exit];
      const box=bins[person.id];
      if (box) room.push({...box,label:"备门箱 · "+materialText(person.workshop.stock),empty:!materialCount(materialOffer(s,box.id))});
      return room;
    }
    const out = Street.objects(s);
    if (s.place === "clinic" && (s.phase !== "day" || block.people.lan.mode !== "home"))
      return out.filter(o => o.type !== "npc");
    const cart = block.cart;
    if (cart && !cart.pushing && (cart.place || "street") === s.place)
      out.push({ id: "handcart", type: "handcart", x: cart.x, y: cart.y, icon: "cart",
        label: s.part === "carried" ? "装缓冲器上车" : block.haul ? "把撑木装车" : "推起手推车" });
    if (s.place !== "street") return out;
    for (const [id,h] of Object.entries(homes))
      out.push({ id: "side-" + id, resident: id, type: "side", ...entrance(id), icon: "door",
        label: h.name + "家 · " + (s.phase === "night" && block.people[id].mode === "home" ? "守夜" : activity(block.people[id])) +
          (block.people[id].levels ? " · "+block.people[id].levels.door+" 级门" : "") });
    if (s.phase === "day") for (const [id,p] of Object.entries(piles))
      out.push({ id: "pile-" + id, pile: id, type: "pile", x: p.x, y: p.y, icon: "wood",
        label: p.name + " · 余 " + block.piles[id], empty: !block.piles[id] });
    if (s.phase==="day") out.push({...yard,label:"旧货场料架 · "+materialText(block.yard),empty:!materialCount(materialOffer(s,yard.id))});
    return out;
  }
  function woodRoom(s) {
    if (s.block.cart?.pushing) return cartCapacity - s.block.cart.wood;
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
    if (!c || c.pushing || s.place !== (c.place || "street") || Street.dist(s.p, c) > 0.9 || b.haul + c.wood > cartCapacity) return false;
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
    if (!n && !part) return false;
    unloadCargo(s,n,part,"cart","手推车");
    c.wood = 0;
    parkCart(s);
    return true;
  }
  function unloadCargo(s,n,part,mode,name) {
    s.sites[s.base].stock += n;
    s.block.delivered += n;
    if (s.phase === "day") {
      const freight=s.block.freight;
      freight[mode]=(freight[mode] || 0)+n;
      if (part) freight.part ??= mode;
    }
    if (part) s.part = "carried";
    record(s, name + "在" + Street.building(s.base).name + "卸下" + [n && (n + " 根撑木"), part && "液压缓冲器"].filter(Boolean).join("和"));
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
    record(s, privateShelf ? "你在" + homes[b.inside].name + "家的仓架拿起 " + n + " 根撑木" :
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
    if (s.phase === "day" && s.part === "carried") s.block.freight.part ??= "foot";
    if (!s.block.haul) return 0;
    const n = s.block.haul;
    s.sites[s.base].stock += n;
    s.block.haul = 0;
    s.block.delivered += n;
    if (s.phase === "day") s.block.freight.foot += n;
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
    if (materialCount(goods)) {
      if (caught) transfer(b.materialBag,b.people[id].workshop.stock,goods);
      record(s,caught ? homes[id].name+"在侧仓撞见你，追回"+materialText(goods)+(b.takenHere ? "和 "+b.takenHere+" 根撑木" : "") : "你从"+homes[id].name+"的备门箱带出"+materialText(goods),
        {kind:caught?"materialsCaught":"materialTheft",owner:id,goods});
    }
    b.materialsHere={};
    if (caught && b.takenHere) {
      b.people[id].stock += b.takenHere;
      b.haul -= b.takenHere;
      b.stolen -= b.takenHere;
    }
    if (caught && !materialCount(goods)) record(s, homes[id].name + "在侧仓撞见你" + (b.takenHere ? "，追回 " + b.takenHere + " 根撑木" : ""));
    if (!caught && b.takenHere) record(s, "你从" + homes[id].name + "的侧仓带出 " + b.takenHere + " 根撑木");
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
    travel(s.block.people.lan, "toPost", { x: Street.building(s.block.post).door + 0.36, y: 3.80 });
  }
  function canAssign(s) {
    return s.recruited && !s.ending && s.phase === "day" && s.elapsed < recallAt && Street.districtOf(s.base)==="street";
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
      const received = s.block.freight.neighbors;
      if (s.phase === "day" && received) received[a.id] = (received[a.id] || 0) + a.pack;
      a.stock += a.pack;
      a.carriedHome += a.pack;
      if (!paid && !freight) record(s, homes[a.id].name + "带 " + a.pack + " 根撑木回家");
      a.pack = 0;
    }
    if (paid) {
      notice("阿岚把看仓报酬带回诊所后屋 · "+payText(paid),{kind:"guardPayHome",site:a.payFrom,cargo:paid});
      delete a.payFrom;
    }
    if (freight) notice("阿渡把分货带回旧车棚 · "+payText(freight),{kind:"duTruckHome",cargo:freight});
    a.mode = "home";
    a.raidBase = null;
    a.source = null;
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
    if (b.absent<5 || Street.districtOf(s.base)!=="street") return false;
    const need=missing(a);
    const forWood=a.id==="du" && s.day===3 && s.delivery.status==="seized" && !a.woodRaidSite &&
      need.wood===1 && materialCount(need)===1;
    if (forWood) a.woodRaidSite=s.base;
    else {
      const raider=["du","man","qiao"][s.day-1];
      if (a.id!==raider || b.attempted || s.elapsed<34 || !(a.id==="man" ? materialCount(need) : s.sites[s.base].stock)) return false;
      b.attempted=true;
    }
    a.raidBase=s.base;
    travel(a,"prowling",raidDoor(s.base));
    if (forWood) notice("旧车棚升门还缺一份木料，阿渡动身去"+Street.building(s.base).name+"找料",
      {kind:"duWoodRaid",owner:a.id,site:s.base,tier:a.levels.door+1});
    else notice(homes[a.id].name+"往你家门口去了");
    return true;
  }
  function recall(s,a) {
    const mode=a.inquiry?.resume.mode || a.mode;
    if (a.woodRaidSite && (mode==="prowling" || mode==="taking"))
      record(s,"天色转暗，阿渡放弃找木料，空手回旧车棚",{kind:"raidStopped",owner:a.id,site:a.raidBase,reason:"dusk"});
    returnHome(a);
  }
  function act(s, a, dt, notice) {
    const b = s.block, h = homes[a.id], day = s.phase === "day";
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
    if ((!day || s.elapsed >= recallAt) && a.mode !== "home" && a.mode !== "returning") recall(s,a);
    if (a.id === "lan" && b.post) {
      if (a.mode === "toPost") {
        if (walk(a, dt)) {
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
    if (a.mode==="home" && a.workshop && workDoor(s,a,dt,notice)) return;
    if (!day || s.elapsed >= recallAt) return;
    if (a.id==="du" && fetchTruck(s,a,dt)) return;
    if (a.mode === "home") {
      if (startRaid(s,a,notice)) return;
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
      const stopped={kind:"raidStopped",owner:a.id,site:a.raidBase};
      const target=raidDoor(s.base);
      if (a.raidBase !== s.base) {
        returnHome(a);
        notice(h.name + "到了旧址，空手离开",{...stopped,reason:"moved"});
      } else if (guarded(s)) {
        returnHome(a);
        notice("你守住了门口，" + h.name + "空手离开",{...stopped,reason:"player"});
      } else if (onPost(s) && Street.dist(a, b.people.lan) < 1.25) {
        returnHome(a);
        b.lastGuardStop = { day: s.day, resident: a.id };
        notice("阿岚在你家门前拦下" + h.name + (a.id==="man" || a.woodRaidSite ? "，门料保住了" : "，仓木保住了"),{...stopped,reason:"lan"});
      } else if (a.mode === "prowling" || Street.dist(a,target)>.12) {
        if (!a.path.length && Street.dist(a,target)>.12) travel(a,"prowling",target);
        if (walk(a,dt) && Street.dist(a,target)<=.12) {
          a.mode="taking"; a.wait=6;
          notice(h.name+(a.woodRaidSite ? "正在你家的门料箱找木料" : "正在翻你家的仓")+"，再过 6 秒就会离开");
        }
      } else {
        a.wait -= dt;
        if (a.wait <= 0) {
          if (a.id==="man" || a.woodRaidSite) {
            const box=s.sites[a.raidBase].materials, need=missing(a);
            const goods=a.woodRaidSite ? pickMaterials(box,1,{wood:need.wood}) : pickMaterials(box,2,need);
            if (materialCount(goods)) {
              transfer(box,a.workshop.load,goods);
              a.workshop.loadSource=a.raidBase;
              recordWorkshop(s,a,"Theft","从"+Street.building(a.raidBase).name+"挑走"+materialText(goods),{goods,need,source:a.raidBase});
              notice(h.name+"带着"+materialText(goods)+"往"+h.room+"走了");
            } else notice(h.name+"没取到所缺的门料，空手离开",{...stopped,reason:"empty"});
            returnHome(a);
            return;
          }
          const n = Math.min(2, s.sites[s.base].stock);
          s.sites[s.base].stock -= n;
          a.pack += n;
          a.stolen += n;
          b.lost += n;
          returnHome(a);
          notice(h.name + "从你家带走 " + n + " 根撑木");
        }
      }
    }
  }
  function tick(s, dt, show) {
    const notice=(msg,detail)=>{record(s,msg,detail);show(msg);};
    const b = s.block;
    if (b.post && s.phase === "day" && s.elapsed >= recallAt) {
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
    if (owner && !comingHome && headingHome(owner)) notice(homes[owner.id].name + "正在折返，侧门外传来脚步声");
    if (s.phase === "night") night(s);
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
    for (const a of Object.values(s.block.people)) a.trips = 0;
  }
  function stores(s) {
    return { player: s.sites[s.base], ...s.block.people };
  }
  const waveCount = day => [7, 9, 11][day - 1];
  function impactAt(day, index, id) {
    const offset = ["man", "lan", "du", "qiao"].indexOf(id) * 0.58;
    return 5 + index * (Street.nights[day - 1] - 11) / (waveCount(day) - 1) + offset;
  }
  function dusk(s) {
    s.block.post = null;
    const stop = s.block.lastGuardStop;
    const watch = { day: s.day, base: s.base, gates: {}, freight: { ...s.block.freight }, guardStopped: stop?.day === s.day ? stop.resident : null };
    for (const [id, site] of Object.entries(stores(s))) {
      if (id !== "player" && site.mode !== "home") recall(s,site);
      let next = 0;
      while (id !== "player" && next < waveCount(s.day) && impactAt(s.day, next, id) < s.elapsed) next++;
      watch.gates[id] = { hp: site.hp, stock: site.stock, spent: 0, repelled: 0, next };
      if (site.levels) Object.assign(watch.gates[id],{tier:site.levels.door,max:site.max});
    }
    s.block.history.push(watch);
  }
  function absorb(s, id) {
    const site = id === "player" ? s.sites[s.base] : s.block.people[id];
    if (!site.stock || site.hp <= 0) return false;
    site.stock--;
    s.block.history.at(-1).gates[id].spent++;
    return true;
  }
  function night(s) {
    const watch = s.block.history.at(-1);
    for (const [id, a] of Object.entries(s.block.people)) {
      const row = watch.gates[id], i = row.next;
      if (i >= waveCount(s.day) || s.elapsed < impactAt(s.day, i, id)) continue;
      row.next++;
      if (a.mode === "home" && i % 4 === 0) row.repelled++;
      else if (!absorb(s, id)) a.hp = Math.max(0, a.hp - 4);
    }
  }
  function closeWatch(s) {
    const watch = s.block.history.at(-1);
    if (!watch || watch.day !== s.day || watch.closed) return;
    watch.closed = true;
    for (const [id, site] of Object.entries(stores(s))) {
      watch.gates[id].endHp = site.hp;
      watch.gates[id].endStock = site.stock;
      if (site.levels) Object.assign(watch.gates[id],{endTier:site.levels.door,endMax:site.max});
    }
  }
  return { homes, piles, labels, activity, headingHome, investigate, entrance, guarded, away, initialize, objects, collect, deposit, leaveRoom,
    offerCart, cartCapacity, woodRoom, hitchCart, parkCart, unloadCart, unloadCargo, takePublicWood,
    yard,bin,bins,materialSpot,materialKeys,bagSpace,materialStock,materialText,materialCount,pickMaterials,transfer,
    missing,materialOffer,collectMaterials,depositMaterials,playerDoorPlan,recordDoor,moveMaterials,
    canAssign,assign,onPost,payItems,payLimit,payName,payText,payCargo,payStock,payBlocked,payGuard,carriedCargo,
    chooseTruck,finishTruck,departTruck,truckChoiceBlocked,
    tick, dawn, dusk, absorb, closeWatch, impactAt, waveCount, record };
})();
