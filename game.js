"use strict";
(() => {
  const native = globalThis.EmberNative,
    $ = (id) => native ? null : document.getElementById(id),
    canvas = $("map"),
    rail = $("railBody"),
    dialog = $("dialog"),
    front = $("front"),
    gameSurface = native ? null : document.querySelector(".app");
  const K = "ember-street.single.v1",
    words = ["", "一", "二", "三"],
    S = Street, H = Households, V = Transport,
    D = S.dist;
  const dayNames = ["", "第一天", "第二天", "第三天"];
  const boltTravel = .078;
  const packingSeconds = 3.5;
  const vehicleSupplies={toolkit:{bench:"toolkits",pack:"kits"},muffler:{bench:"mufflers",pack:"mufflers"}};
  const pinName = value => typeof value === "string" ?
    Array.from(value.replace(/[\u0000-\u001f\u007f]/g,"").trim()).slice(0,24).join("") : "";
  function migrateSurface(data) {
    if (data.citySurface===2) return;
    function relocate(entity,p=entity) {
      const tile=City.district(entity?.place);
      if (!tile) return;
      const point=City.point(tile,p);
      if (!City.walkable(data.citySeed,point.x,point.y)) {
        // A saved position along a former street edge can now be in the canal.
        point.x=tile.origin.x+Math.min(16.39,Math.max(0.14,p.x));
        if (!City.walkable(data.citySeed,point.x,point.y)) Object.assign(point,City.point(tile,City.junction));
      }
      Object.assign(p,point);
      entity.place="street";
      if (entity.path) { entity.path=[]; entity.repath=0; }
    }
    relocate(data,data.p);
    relocate(data.block?.cart);
    relocate(data.field?.lure);
    for(const e of data.enemies || []) relocate(e);
    for(const item of data.field?.drops || []) relocate(item);
    data.citySurface=2;
  }
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(K));
      if (!data) return null;
      data.citySeed = City.seedValue(data.citySeed);
      data.cityVisits ??= {};
      data.cityHazards ??= {};
      migrateSurface(data);
      S.setCity(data.citySeed);
      data.pins=Array.isArray(data.pins) ? data.pins.filter(p=>/^pin-\d+$/.test(p?.id) && pinName(p.name) &&
        Number.isFinite(p.x) && Number.isFinite(p.y) && S.walkable("street",p.x,p.y)) : [];
      if (
        data.version !== 1 ||
        !S.building(data.base) ||
        (!S.building(data.place) && !S.outdoor(data.place) && !(data.place === "annex" && H.homes[data.block?.inside])) ||
        [data.place,data.base].some(id=>id.startsWith("city-") && !City.valid(id,data.citySeed)) ||
        ![1, 2, 3].includes(data.day) ||
        !["day", "night"].includes(data.phase)
      )
        return null;
      if (
        !Number.isFinite(data.p.hp) ||
        !S.walkable(data.place, data.p.x, data.p.y) ||
        !Array.isArray(data.enemies)
      )
        return null;
      for (const b of S.buildings) {
        const p = data.sites[b.id];
        if (!p || !Array.isArray(p.queue) || !Array.isArray(p.looted)) return null;
        p.brace ??= null;
        p.panelHits ??= 0;
      }
      if (!data.sites[data.base] || (S.building(data.place) && !data.sites[data.place])) return null;
      for (const [id,site] of Object.entries(data.sites)) {
        if (!S.building(id) || (id.startsWith("city-") && !City.valid(id,data.citySeed)) ||
            !Array.isArray(site.queue) || !Array.isArray(site.looted)) return null;
      }
      data.delivery ??= S.newDelivery(data.day, data.phase, data.elapsed);
      data.delivery.repairUsed ??= data.delivery.repaired ? S.delivery.repair : 0;
      data.field ??= S.freshField(data.sites);
      data.bag.parts ??= 0;
      data.bag.pads ??= 0;
      data.part ??= "locked";
      data.aid ??= S.freshAid();
      for (const k of Object.keys(S.resources)) if (!Number.isFinite(data.bag[k])) return null;
      for (const e of data.enemies) {
        // Earlier watches could leave a newly spawned infected inside the parked car.
        if (e.place === "street" && e.x === -0.42 && Math.abs(e.y - 6.1) < 0.01) {
          Object.assign(e, S.nightSpawn(2), { path: [], repath: 0 });
        }
      }
      return data;
    } catch {
      return null;
    }
  }
  let s = read() || S.fresh(City.newSeed()),
    tab = "status",
    gearFamily = "door", gearTier = 0,
    zoom = 1,
    queuedPath = [],
    afterWalk = null,
    search = null,
    materialPick = null,
    aimingTin = false,
    fx = [],
    pendingBoltImpact = null,
    mapSelection = null, selectedVehicle = "pickup",
    placeContext = null,
    mapMessage = "";
  S.setCity(s.citySeed);
  let time = 0,
    last = 0,
    uiTime = 0,
    saveTime = 0,
    hitCD = 0,
    hurtCD = 0,
    allyCD = 0,
    lampCD = 0,
    dir = 1,
    moving = false,
    paused = false;
  let toastUntil = 0,
    endCardUntil = 0,
    modalKind = "",
    frontView = native ? "" : "loading",
    introTimer = 0,
    lastRail = "",
    lastMarker = "",
    availableSave = true;
  let muted = true,
    audio = null,
    watchSound = null;
  const modalParents = [];
  let nativePrompt = "", nativeMessage = "";
  try {
    muted = native ? localStorage.getItem(K + ".sound") === "off" : localStorage.getItem(K + ".sound") !== "on";
    if (!native && localStorage.getItem(K + ".motion") === "reduce") document.documentElement.dataset.motion = "reduce";
  } catch {}
  H.initialize(s);
  Gear.initialize(s);
  V.initialize(s);
  function sceneObjects() {
    const marks=H.objects(s).concat(V.marks(s));
    for (const mark of marks) {
      if (mark.type==="vehicle" && marks.some(other=>other!==mark && !other.empty && D(mark,other)<0.55)) mark.lift=32;
    }
    return marks;
  }
  const keys = new Set();
  let updateStatic, toastCopy="", transitionCopy="";
  if (!native) {
    try { GameText.setLanguage(localStorage.getItem(K+".language")); } catch {}
    document.documentElement.lang=GameText.language();
    updateStatic=GameText.remember(document.documentElement);
    updateStatic();
    document.querySelectorAll("[data-icon]").forEach((n) => (GameText.setHTML(n, icon(n.dataset.icon))));
    renderPickKinds();
  }
  function renderPickKinds() {
    GameText.setHTML($("pickKinds"), H.materialKeys.map(k => {
      const r=S.resources[k];
      return '<div class="pick-kind" role="group" aria-label="'+r.name+'"><span>'+icon(r.icon)+r.name+'</span><small id="pickStock-'+k+'"></small>'+
        '<div><button data-minus="'+k+'" aria-label="少拿一份'+r.name+'" aria-describedby="pickStock-'+k+'">−</button><b id="pickQty-'+k+'">0</b>'+
        '<button data-plus="'+k+'" aria-label="多拿一份'+r.name+'" aria-describedby="pickStock-'+k+'">+</button></div></div>';
    }).join(""));
    GameText.setText($("pickConfirm"), "装袋 · "+packingSeconds+" 秒");
  }
  function soundMixer() {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    watchSound ||= WatchAudio.create(audio);
    if (audio.state === "suspended") audio.resume().catch(() => {});
    return watchSound;
  }
  function play(freq = 210, dur = 0.06, type = "sine", vol = 0.035) {
    if (muted) return;
    if (native) { native.sound(freq, dur); return; }
    try {
      const mixer = soundMixer();
      const o = audio.createOscillator(),
        g = audio.createGain(),
        now = audio.currentTime;
      o.type = type;
      o.frequency.setValueAtTime(freq, now);
      o.frequency.exponentialRampToValueAtTime(Math.max(45, freq * 0.69), now + dur);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      o.connect(g);
      g.connect(mixer.output);
      o.start(now);
      o.stop(now + dur);
    } catch {}
  }
  function sleepFoes() {
    s.enemies = [
      s.day === 3 ? [2.01, 5.76] : [4.68, 5.84],
      [11.58, 5.12],
    ]
      .slice(0, s.day === 1 ? 1 : 2)
      .map(([x, y]) => ({
        id: ++s.serial,
        x,
        y,
        place: "street",
        hp: 2,
        max: 2,
        sleep: true,
        day: true,
        elite: false,
        speed: 0.45,
        cd: 0,
      }));
  }
  if (!s.started && s.phase === "day" && !s.enemies.length) sleepFoes();
  function save() {
    try {
      const guide=guideTarget();
      const data=guide && !s.ending ? {...s, routeGoal:{
        x:guide.x,y:guide.y,name:guide.name,id:guide.id,enter:guide.enter,eventId:guide.eventId,depotId:guide.depotId,
        unloadLeft:search?.returnGoal ? search.remaining : undefined
      }} : s;
      localStorage.setItem(K, JSON.stringify(data));
      availableSave = true;
    } catch {
      availableSave = false;
    }
  }
  function toast(msg) {
    toastUntil = time + 2.65;
    if (native) { nativeMessage = msg; return; }
    toastCopy=msg;
    GameText.setText($("toast"), msg);
    $("toast").classList.add("show");
  }
  function banner(msg, tone) {
    endCardUntil = time + 3.45;
    if (native) return;
    transitionCopy=msg;
    GameText.setText($("transition"), msg);
    $("transition").classList.add("show");
    if (tone) {
      const veil = $("phaseVeil");
      veil.dataset.tone = tone;
      veil.classList.add("sweep");
    }
  }
  function log(msg) {
    s.journal.unshift("第 " + s.day + " 天 · " + msg);
    s.journal = s.journal.slice(0, 7);
  }
  function thought(x, y, word, place = s.place, color) {
    fx.push({ x, y, word, color, place, time: 0.78, life: 0.78 });
  }
  function combatCue(kind, { x, y, place }, life, details) {
    fx.push({ kind, x, y, place, life, time: life, ...details });
  }
  function playWatch(cue, volume) {
    if (muted) return;
    if (native) { native.foley(cue, volume ?? 0.7); return; }
    try { soundMixer().play(cue, time, volume); } catch {}
  }
  function playNearby(point, cue, volume) {
    if (muted || point.place !== s.place) return;
    const distance = D(s.p, point);
    if (distance < 6.5) playWatch(cue, volume / (1 + distance * 0.24));
  }
  function impactDirection(origin, point) {
    const x = point.x - origin.x, y = point.y - origin.y, length = Math.hypot(x, y);
    return length < 0.04 ? { dx: dir, dy: -dir } : { dx: x / length, dy: y / length };
  }
  function awake() {
    s.started = true;
  }
  function cancelWalk() {
    queuedPath = [];
    afterWalk = null;
  }
  function clearMotion() {
    cancelWalk();
    closeMaterialPicker();
    aimingTin = false;
    search = null;
    keys.clear();
    moving = false;
  }
  function placePlayer(place, x, y) {
    if (s.place !== place) pendingBoltImpact = null;
    if (S.outdoor(s.place) && !S.outdoor(place)) {
      H.parkCart(s);
      V.park(s);
    }
    s.place = place;
    s.p.x = x;
    s.p.y = y;
    if (s.block.cart?.pushing) Object.assign(s.block.cart,{place,x,y});
    noteDistrict();
    clearMotion();
    lastMarker = "";
    lastRail = "";
    zoom = 1;
    tab = "status";
    if (s.sites[place]?.bowReady) collectBow(s.sites[place]);
    if (s.sites[place]) pickUpGear(s.sites[place]);
    const stored = H.deposit(s);
    save();
    renderUI(true);
    return stored;
  }
  function noteDistrict() {
    if (!S.outdoor(s.place)) return;
    const tile=S.currentDistrict(s);
    if (!tile || tile.hub) return;
    s.cityVisits[tile.id]=true;
    if (s.phase!=="day" || s.cityHazards[tile.id]===s.day) return;
    s.cityHazards[tile.id]=s.day;
    const at=tile.variant, position=City.point(tile,{x:4.1+2.2*at,y:at%2?4.25:6.47});
    s.enemies.push({id:++s.serial,place:"street",...position,hp:2,max:2,
      sleep:true,day:true,elite:false,speed:0.55,cd:0});
  }
  function enter(id, receipt = "") {
    if (!s.sites[id]) {
      const building=S.building(id);
      if (!building) return;
      s.sites[id]=S.newSite(building);
      Gear.initialize(s);
    }
    if (s.delivery.pursuers.length) {
      s.delivery.pursuers = [];
      log("甩开了追来的搬运工");
    }
    const installed = id === s.base && mountPanels();
    const materials = id===s.base && H.materialCount(s.block.materialBag) ? H.materialText(s.block.materialBag) : "";
    const stored = placePlayer(id, 2.24, 4.75);
    play(173);
    toast(S.building(id).name + (receipt || (stored ? " · 撑木入仓 +" + stored : " · 已进入")) + (materials ? " · 已存 "+materials : "") + (installed ? " · 已挂护板" : ""));
  }
  function exitRoom(caught = false) {
    if (s.place === "annex" && !H.away(s.block.people[s.block.inside])) caught = true;
    const taken = [s.block.takenHere && (s.block.takenHere+" 根撑木"),
      H.materialCount(s.block.materialsHere) && H.materialText(s.block.materialsHere)].filter(Boolean).join("、");
    const side = s.place === "annex" ? H.leaveRoom(s, caught) : null;
    const exit = side ? {x:H.homes[side].x,y:3.91} : S.gate(s.place,3.91);
    placePlayer("street",exit.x,exit.y);
    play(185);
    toast(caught ? H.homes[side].name + "在侧仓撞见你" + (taken ? "，追回 " + taken : "，把你赶回街上") :
      side && taken ? "带出 " + taken + " · 回自己家入仓" : "回到"+S.currentDistrict(s).name);
  }
  function baseNear() {
    if (s.place === s.base) return true;
    return S.outdoor(s.place) && D(s.p, S.gate(s.base,3.62)) < 1.72;
  }
  function nearest(max = 1.25) {
    let objects = sceneObjects()
      .filter((o) => !o.empty)
      .map((o) => [D(s.p, o), o])
      .sort((a, b) => a[0] - b[0]);
    if (!V.driver(s)) {
      const parked=objects.find(([distance,o])=>distance<=max && o.lift && V.used(V.get(s,o.id)));
      if (parked) return parked[1];
    }
    return objects[0] && objects[0][0] <= max ? objects[0][1] : null;
  }
  function go(o) {
    aimingTin = false;
    if (!o || paused || s.ending) return;
    closeMaterialPicker();
    awake();
    search = null;
    cancelWalk();
    if (o.type && D(s.p, o) < (o.type==="map-go" ? 0.08 : 0.79)) {
      interact(o);
      return;
    }
    const route = S.path(s.place, s.p, o);
    if (!route.length) {
      toast("这条路走不通");
      return;
    }
    queuedPath = route;
    afterWalk = o.type ? o : null;
  }
  function moveBase() {
    if (s.phase !== "day" || !S.building(s.place) || s.place === s.base) return;
    s.base = s.place;
    s.moves++;
    H.deposit(s);
    if (s.block.post) H.assign(s, S.districtOf(s.base)==="street");
    if (mountPanels()) toast("备用护板已挂在新据点门口");
    log("搬进" + S.building(s.base).name);
    close();
    banner("已迁入 · " + S.building(s.base).name);
    play(340, 0.16);
    save();
    renderUI(true);
  }
  function recruit() {
    if (s.recruited || s.place !== "clinic" || s.phase !== "day" || s.block.people.lan.mode !== "home") return;
    if (s.bag.food < 1) {
      toast("阿岚需要一份罐头");
      return;
    }
    s.bag.food--;
    s.recruited = true;
    log("与阿岚结成守望队");
    close();
    toast("阿岚与你结成守望队 · 白天可在手记里请她看仓");
    play(530, 0.14);
    save();
    renderUI(true);
  }
  function interact(o) {
    if (!o || s.ending || paused) return;
    awake();
    cancelWalk();
    if (o.type==="vehicle") { inspectVehicle(V.get(s,o.id)); return; }
    if (o.type==="vehicle-fuel" || o.type==="vehicle-spares") {
      if (V.driver(s)) { V.park(s); save(); }
      const seconds=o.type==="vehicle-fuel" ? 2.4 : 3.2;
      search={transportSource:o.id,remaining:seconds,total:seconds};
      toast(o.type==="vehicle-fuel" ? "正在收集汽油" : "正在检查维修备件箱");
      return;
    }
    if (o.type==="handcart" && V.driver(s)) {
      V.park(s);
      save();
    }
    const returningHome=o.type==="map-go" && o.id==="home" && o.enter;
    if (o.type==="map-go" && !returningHome) {
      toast("已到达「"+o.name+"」");
      save();
      renderUI(true);
      return;
    }
    if (o.type === "salvage") {
      const cache = S.salvage(s);
      if (cache?.place === s.place) {
        search = {salvageDay:s.day,site:s.place,remaining:4,total:4};
        toast("正在取出" + cache.label + "里的备品");
      }
      return;
    }
    if (o.type === "bolt") {
      if (!s.field.drops.some(d => d.id === o.id && d.place === s.place && D(d, s.p) < 0.88)) return;
      search = { boltId: o.id, site: s.place, remaining: S.fieldRules.pickup, total: S.fieldRules.pickup };
      toast("正在拾回弩箭");
      return;
    }
    if (o.type === "door" || returningHome) {
      const site=returningHome ? s.base : o.site, car=V.driver(s);
      if (site === s.base && (cartLoaded() || car && V.used(car))) {
        const remaining=Number.isFinite(o.unloadLeft) ? Math.max(0,Math.min(3,o.unloadLeft)) : 3;
        const returnGoal={...mapHome(),type:"map-go",enter:true,eventId:o.eventId};
        search = { cartAction:"unload", vehicleUnload:car?.id, site:s.place, base:s.base,
          followEvent:o.eventId, returnGoal, remaining, total:3 };
        toast("正在门前卸车 · " + Math.ceil(remaining) + " 秒后物资入仓");
        save();
        return;
      }
      enter(site);
      if (o.eventId) visitEvent(o.eventId);
      return;
    }
    if (o.type === "handcart") {
      const c = s.block.cart;
      if (!c || c.pushing || s.place !== (c.place || "street") || D(s.p, c) > 0.9) return;
      if (s.block.haul + c.wood > H.cartCapacity) { toast("车上余位不够，先把手里的撑木送进据点"); return; }
      if (s.block.haul || s.part === "carried") {
        search = { cartAction: "load", site: s.place, remaining: 3, total: 3 };
        toast("正在把" + (s.part === "carried" ? "缓冲器" : "撑木") + "扎到车上 · 3 秒");
      } else if (H.hitchCart(s)) {
        toast("推起手推车 · 点公共木堆装车，进屋时车会停在门外");
        play(245, 0.08); save(); renderUI(true);
      }
      return;
    }
    if (o.type === "exit") {
      exitRoom();
      if (o.destination) go(o.destination);
      else if (o.blockTo) visitBlock(o.blockTo);
      return;
    }
    if (o.type === "side") {
      const a = s.block.people[o.resident], h = H.homes[o.resident];
      if (s.phase !== "day" || !H.away(a)) {
        toast(h.name + "守在" + h.room + "门边，等屋主走远再来");
        return;
      }
      s.block.inside = a.id;
      s.block.takenHere = 0;
      if (a.inquiry) H.record(s, h.name + (a.inquiry.back ? "折返途中" : "查看罐响时") + "，你进了" + h.room);
      placePlayer("annex", 2.24, 4.68);
      toast("进了" + h.name + "的侧仓 · " + (H.headingHome(a) ? "屋主正在折返，留意出口" : a.workshop ? "备门箱里放着改门材料" : "点仓架取撑木，屋主回来前离开"));
      return;
    }
    if (o.type === "materials" || o.type === "depot") {
      const depot=V.depotAt(s,o.id);
      if (depot && s.phase!=="day") { toast("白天再来取货仓备料"); return; }
      const mounted=V.driver(s);
      const car=depot && (mounted ? V.atDepot(s,depot,mounted) && mounted : V.fleet(s).find(v=>V.atDepot(s,depot,v)));
      if (car?.driving) { V.park(s); save(); }
      const stock=materialContext(o.id,car?.id), offer=chooseMaterials(stock);
      if (!H.materialCount(offer)) {
        toast(stock.capacity<=0 ? (car ? "货位已满，先回据点卸货" : "料袋已满，先送回自己的工作台") : "箱里没有门料了");
        return;
      }
      if (o.quick && !depot) { packMaterials(o.id,offer); return; }
      const forDoor=chooseMaterials(stock,H.playerDoorPlan(s).need);
      materialPick={id:o.id,vehicle:car?.id,goods:H.materialCount(forDoor) ? forDoor : offer};
      if (!native) {
        renderUI(true);
        $("materialPicker").focus({preventScroll:true});
      }
      return;
    }
    if (o.type === "shelf" || o.type === "pile") {
      const current = sceneObjects().find(obj => obj.id === o.id);
      if (!current || s.phase !== "day") return;
      const car=V.driver(s);
      if (o.pile && car) {
        const amount=V.pileAmount(s,car,o.pile);
        V.park(s);
        if (amount>0) {
          const total=2+amount*1.25;
          search={transportVehicle:car.id,transportPile:o.pile,amount,remaining:total,total};
          toast("正在装车 · 撑木 ×"+amount);
        } else toast(V.used(car)>=V.spec(car).capacity ? "货位已满 · 回到据点卸车" : "木堆里没有能装上车的撑木");
        save(); renderUI(true); return;
      }
      if (!H.woodRoom(s)) {
        toast(s.block.cart?.pushing ? "车已装满，推回据点卸车" : s.part === "carried" ? "缓冲器占着双手，先送回去或装上手推车" : "抱不下了，先把撑木运回自己家");
        return;
      }
      if (current.empty) { toast("撑木已被拿空"); return; }
      const loading = o.pile && s.block.cart?.pushing;
      const total = loading ? 7 : o.type === "shelf" ? 4 : 5;
      search = { blockId: o.id, pile: o.pile, site: s.place, remaining: total, total };
      toast(loading ? "正在捆扎装车 · 7 秒，最多两根" : o.type === "shelf" ? "正在从仓架取撑木 · 留意屋主" : "正在捆公共撑木 · 每捆最多两根");
      return;
    }
    if (o.type === "pickup") {
      if (s.place !== o.place || S.radioDrop(s)?.id !== o.id) return;
      search = { radioId: o.id, site: s.place, remaining: S.radio.pickup, total: S.radio.pickup };
      toast("正在交接" + o.name + " · 留意身后的感染者");
      return;
    }
    if (o.type === "event") {
      if (S.dayOpportunity(s)?.id !== o.id || s.place !== o.place) return;
      if (o.id === "supply") open("supply");
      else {
        if (o.id === "damper" && s.block.haul) { toast("拆缓冲器要空出双手，先把撑木入仓或装车"); return; }
        const duration = o.id === "keybox" ? 2.4 : 5;
        search = { eventId: o.id, site: s.place, remaining: duration, total: duration };
        toast(o.id === "unload" ? "正在卸货 · 当心旁边的感染者" :
          o.id === "keybox" ? "正在翻找检修钥匙" : "正在拆卸 · 响声会引来街上的感染者");
      }
      return;
    }
    if (o.type === "loot") {
      if (s.sites[s.place].looted[o.index]) {
        toast("这里已经搜过");
        return;
      }
      search = { index: o.index, site: s.place, remaining: 1.25, total: 1.25 };
      play(270, 0.045);
      return;
    }
    if (o.type === "npc") {
      if (s.phase === "night") {
        toast("等天亮再与阿岚交谈");
        return;
      }
      open("recruit");
      return;
    }
    if (o.type === "bench") {
      if (s.place === s.base) {
        if (native) nativePrompt = "workshop";
        tab = "craft";
        renderUI(true);
        play(245);
      } else if (s.phase === "day") open("move");
      else toast("当夜据点已确定，天亮后可以迁入");
    }
  }
  function closeMaterialPicker() {
    materialPick=null;
    if (!native) $("materialPicker").hidden=true;
  }
  function materialContext(id,vehicle) {
    const depot=V.depotAt(s,id), car=V.get(s,vehicle);
    const stock=depot ? V.depotStock(s,depot) : H.materialStock(s,id);
    const capacity=car ? V.space(car) : H.bagSpace(s);
    return {id,depot,car,stock,capacity};
  }
  function chooseMaterials(context,wanted) {
    return context.depot ? H.pickMaterials(context.stock,context.capacity,wanted) : H.materialOffer(s,context.id,wanted);
  }
  function pickerView() {
    const {id,vehicle,goods}=materialPick, context=materialContext(id,vehicle);
    const {depot,car,stock,capacity}=context, plan=H.playerDoorPlan(s);
    const selected=chooseMaterials(context,goods);
    const goal=plan.tier>5 ? "5 级门已完成或正在制作，可自选备料。" :
      "自家 "+plan.tier+" 级门"+(H.materialCount(plan.need) ? "还缺 "+H.materialText(plan.need) : "的材料已齐");
    const title=depot ? depot.name : id===H.yard.id ? "旧货场 · 挑料" : H.homes[H.materialSpot(id).owner].name+"的备门箱 · 挑料";
    const nearby=depot && s.enemies.some(e=>e.day && !e.sleep && e.place===s.place && D(e,s.p)<5);
    return {stock,capacity,selected,title,note:depot ? (car ? "装到"+V.spec(car).name+" · " : "随身料袋 · ")+goal : goal,
      danger:nearby ? car ? "附近有醒着的感染者 · 少装几件能早点离开" : "附近有醒着的感染者" : "",
      confirm:car ? "装入货舱" : "装入料袋",fill:!!depot};
  }
  function adjustMaterials(key,delta) {
    if (!materialPick || !H.materialKeys.includes(key) || ![-1,1].includes(delta)) return;
    const context=materialContext(materialPick.id,materialPick.vehicle), goods=chooseMaterials(context,materialPick.goods);
    if (delta>0 && H.materialCount(goods)>=context.capacity) return;
    goods[key]=Math.max(0,(goods[key] || 0)+delta);
    materialPick.goods=chooseMaterials(context,goods);
  }
  function fillMaterials() {
    if (!materialPick) return;
    const context=materialContext(materialPick.id,materialPick.vehicle);
    if (context.depot) materialPick.goods=chooseMaterials(context);
  }
  function packMaterials(id,chosen,vehicle) {
    const context=materialContext(id,vehicle), {depot,car}=context;
    const source=depot || H.materialSpot(id);
    if (!source) return;
    const canReach=source.owner ? s.place==="annex" && s.block.inside===source.owner && H.away(s.block.people[source.owner]) : s.place==="street";
    if (paused || s.ending || s.phase!=="day" || !canReach || D(s.p,source)>.9 || (depot && !V.atDepot(s,depot,car))) return;
    const goods=chooseMaterials(context,chosen), count=H.materialCount(goods);
    if (!count) return;
    closeMaterialPicker();
    const total=depot && car ? packingSeconds+0.65*count : packingSeconds;
    search={materialId:id,materialCar:car?.id,chosenMaterials:goods,site:s.place,remaining:total,total};
    toast("正在取"+H.materialText(goods)+(source.owner ? " · 留意侧门" : ""));
  }
  function renderMaterialPicker() {
    if (!materialPick) return;
    // A neighbor may have taken some of the chosen stock while the panel was open.
    const {stock,capacity,selected:goods,title,note,danger,confirm,fill}=pickerView();
    materialPick.goods=goods;
    const count=H.materialCount(goods);
    $("materialPicker").hidden=false;
    GameText.setText($("pickTitle"), title);
    GameText.setText($("pickPlan"), note);
    $("pickDanger").hidden=!danger;
    if ($("pickDanger").textContent!==danger) GameText.setText($("pickDanger"), danger);
    for (const k of H.materialKeys) {
      const n=goods[k] || 0;
      GameText.setText($("pickQty-"+k), n);
      GameText.setText($("pickStock-"+k), "库存 "+(stock[k] || 0));
      $("pickKinds").querySelector('[data-minus="'+k+'"]').disabled=!n;
      $("pickKinds").querySelector('[data-plus="'+k+'"]').disabled=count>=capacity || n>=(stock[k] || 0);
    }
    const label="已选 "+count+" / "+capacity+" 件";
    if ($("pickCount").textContent!==label) GameText.setText($("pickCount"), label);
    $("pickConfirm").disabled=count===0;
    GameText.setText($("pickConfirm"), confirm);
    $("pickFull").hidden=!fill;
    $("pickFull").disabled=count>=Math.min(capacity,H.materialCount(stock));
  }
  function renderQiaoTag() {
    const tag=$("qiaoTag"), q=s.block.people.qiao;
    tag.hidden=s.phase!=="day" || !!s.ending || !(s.place==="garage" || (s.place==="annex" && s.block.inside==="qiao") ||
      (s.place==="street" && D(s.p,H.entrance("qiao"))<4.8));
    if (tag.hidden) return;
    const w=q.workshop, away=H.away(q), returning=H.headingHome(q);
    GameText.setText($("qiaoBin"), H.materialCount(w.stock) ? "箱内 "+H.materialText(w.stock) : "空箱");
    tag.classList.toggle("returning",returning);
    const action=returning ? "屋主折返" : away ? "屋主外出" :
      q.mode==="home" && w.job ? "屋主在装 "+w.job.tier+" 级门" : "屋主在门边";
    const lastDelivery=s.block.events.findLast(e=>e.kind==="joeDelivery");
    const trail=H.materialCount(w.load) ? "途中带着"+H.materialText(w.load) :
      lastDelivery ? "第"+lastDelivery.day+"天 "+streetClock(lastDelivery.day,lastDelivery.phase,lastDelivery.seconds)+" 入库 "+H.materialText(lastDelivery.goods) : H.activity(q);
    GameText.setText($("qiaoActivity"), action+" · "+trail);
  }
  function searched() {
    if (search.transportSource || search.transportAction || search.transportPile) {
      const {transportSource,transportAction,transportVehicle,transportPile,amount}=search;
      search=null;
      const car=V.get(s,transportVehicle);
      const result=transportSource ? V.collect(s,transportSource) :
        transportPile ? V.loadPile(s,car,transportPile,amount) : V.service(s,car,transportAction);
      if (result) {
        toast(result+(transportPile && V.used(car) ? " · 点车再上路" : ""));
        if (transportAction==="muffler" && car.muffler) thought(car.x,car.y,"消音器已安装",s.place,"#406d52");
        log(result); play(390,0.11);
      }
      save();
      renderUI(true);
      return;
    }
    const { site, index, eventId, radioId, blockId, pile, cartAction, base, followEvent, boltId, salvageDay, materialId, materialCar, chosenMaterials, vehicleUnload } = search;
    search = null;
    if (materialId) {
      if (s.place!==site) return;
      const depot=V.depotAt(s,materialId), car=V.get(s,materialCar);
      const goods=depot ? V.takeDepot(s,depot,car,chosenMaterials) : H.collectMaterials(s,materialId,chosenMaterials);
      if (H.materialCount(goods)) {
        const partial=H.materialCount(goods)<H.materialCount(chosenMaterials);
        const receipt=car ? "装入"+V.spec(car).name+" · " : partial ? "部分门料已被取走 · 实收" : "装入料袋 · ";
        toast(receipt+H.materialText(goods)+(car ? " · 点车再上路" : " · 回家存入工作台"));
        thought(s.p.x,s.p.y,car ? "门料装车" : "门料入袋"); play(415,0.10);
      } else toast("所选门料已被取走，料袋没有增加");
      save(); renderUI(true); return;
    }
    if (salvageDay) {
      const cache = S.salvage(s);
      if (!cache || s.day !== salvageDay || s.place !== cache.place || site !== s.place) return;
      for (const [k,n] of Object.entries(cache.cargo)) s.bag[k] += n;
      s.salvaged[s.day] = true;
      const found = Object.entries(cache.cargo).map(([k,n]) => S.resources[k].name + " +" + n).join(" · ");
      log(cache.label + " · " + found); toast(found); thought(s.p.x,s.p.y,"备品已收好");
      play(480,0.12); save(); renderUI(true); return;
    }
    if (boltId) {
      const i = s.field.drops.findIndex(d => d.id === boltId && d.place === s.place && D(s.p, d) < 0.88);
      if (i < 0) return;
      const [drop] = s.field.drops.splice(i, 1);
      s.field.bolts += drop.count;
      s.field.recovered += drop.count;
      toast("拾回弩箭 ×" + drop.count + " · 随身 " + s.field.bolts + " 支");
      thought(s.p.x, s.p.y, "拾箭 +" + drop.count);
      play(445, 0.08); save(); renderUI(true);
      return;
    }
    if (cartAction) {
      if (s.place !== site) return;
      if (cartAction === "load" && H.hitchCart(s)) {
        toast("装车扎好了 · " + cartLoad());
        thought(s.p.x, s.p.y, "已装车");
        play(375, 0.12); save(); renderUI(true);
      } else if (cartAction === "unload" && s.base === base) {
        const car=V.get(s,vehicleUnload);
        const receipt=car ? V.unload(s,car) : cartLoad();
        if (car ? receipt : H.unloadCart(s)) {
          enter(base, " · 已卸下"+receipt);
          if (followEvent) visitEvent(followEvent);
        }
      }
      return;
    }
    if (blockId) {
      const n = s.place === site ? H.collect(s, pile) : 0;
      toast(n ? (s.block.cart?.pushing ? "装车 +" + n + " 根 · " + cartLoad() : "扛起 " + n + " 根撑木 · 带进自己的据点才入仓") : "没有可带走的撑木");
      if (n) { thought(s.p.x, s.p.y, "撑木 +" + n); play(470, 0.09); }
      save(); renderUI(true); return;
    }
    if (radioId) {
      const drop = S.radioDrop(s);
      if (!drop || drop.id !== radioId || s.place !== site) return;
      s.aid.order.status = "claimed";
      log("在" + drop.location + "领到" + drop.name);
      if (radioId === "fieldKit") {
        s.aid.kits++;
        if (!useFieldKit()) toast("随身急救包已收好 · 体力降到 60 时自动包扎");
      } else {
        s.aid.panels++;
        toast("扛起护板 · 带进据点就能挂在门口");
      }
      play(490, 0.13);
      save();
      renderUI(true);
      return;
    }
    if (eventId) {
      if (s.place !== site || S.dayOpportunity(s)?.id !== eventId) return;
      if (eventId === "unload") {
        const cargo=H.finishTruck(s);
        if (!cargo) return;
        log("帮老乔卸完货，他把手推车留在卸货点");
        toast("你分得 "+H.payText(cargo.player)+" · 阿渡来领旧车棚的那份");
      } else if (eventId === "keybox") {
        s.part = "key";
        log("找到修车铺的检修钥匙");
        toast("拿到钥匙 · 前往修车铺零件库");
      } else {
        s.part = "carried";
        H.deposit(s);
        for (const e of s.enemies.filter((foe) => foe.day)) {
          Object.assign(e, { heardGarage: true, sleep: false, speed: 1.02, path: [], repath: 0 });
        }
        log("拆下液压缓冲器");
        toast("抱起缓冲器 · " + (s.block.cart ? "可以出门装车，或带回工作台" : "带回据点工作台装成门撑"));
      }
      play(490, 0.13);
      save();
      renderUI(true);
      return;
    }
    if (s.place !== site || s.sites[site].looted[index]) return;
    const [label, kind, count] = S.building(site).loot[index];
    s.sites[site].looted[index] = true;
    s.bag[kind] += count;
    if (kind === "food") s.field.tins++;
    const find = Gear.cabinetBonus(s,site,index), extra = find ? " · " + find : "";
    s.scavenged++;
    log(label + "里找到" + S.resources[kind].name + extra);
    toast("找到" + S.resources[kind].name + " ×" + count + (kind === "food" ? "，另捡到一个空响罐" : "") + extra);
    thought(s.p.x, s.p.y, "+" + count + " " + S.resources[kind].name);
    play(570, 0.11);
    save();
    renderUI(true);
  }
  function goOutside(destination) {
    if (S.outdoor(s.place)) go(destination);
    else {
      const exit=sceneObjects().find(o=>o.type==="exit");
      if (exit) go({...exit,destination});
    }
  }
  function mapPlace(point,name) {
    const tile=City.tileAt(s.citySeed,point.x,point.y);
    return {x:point.x,y:point.y,name:name || tile.name,area:tile.name};
  }
  function mapPosition() {
    if (S.outdoor(s.place)) return mapPlace(s.p);
    if (s.place==="annex") {
      const side=H.homes[s.block.inside];
      return mapPlace({x:side.x,y:3.91},side.room+"门口");
    }
    return mapPlace(S.gate(s.place,3.91),S.building(s.place).name+"门口");
  }
  const buildingPlace=id=>mapPlace(S.gate(id),S.building(id).name+"门口");
  const mapHome=()=>({...buildingPlace(s.base),id:"home"});
  const atBuilding=id=>id===s.base ? mapHome() : buildingPlace(id);
  const selectedPlace=()=>mapSelection?.id==="home" ? mapHome() : mapSelection || mapPosition();
  const userPin=point=>point.id && point.id!=="home";
  function guideTarget() {
    const target=afterWalk?.type==="exit" ? afterWalk.destination : afterWalk;
    return target?.type==="map-go" ? target : search?.returnGoal ?? null;
  }
  function guideText(target) {
    if (search?.returnGoal) return "正在门前卸车";
    return target.enter ? "回家 · " + S.building(s.base).name : "前往「" + target.name + "」";
  }
  function guideLine() {
    return guideTarget() ? [{x:s.p.x,y:s.p.y},...queuedPath] : [];
  }
  function selectMap(value, scale) {
    mapMessage="";
    if (value==="here") { mapSelection=s.place===s.base ? mapHome() : mapPosition(); return; }
    if (value==="home") { mapSelection=mapHome(); return; }
    if (typeof value==="string") {
      const depot=V.depotAt(s,value);
      if (depot) { mapSelection={...mapPlace(depot,depot.name),depotId:depot.id}; return; }
      const stop=V.stopAt(s,value);
      if (stop) { mapSelection=mapPlace(stop,stop.name); return; }
      const car=V.get(s,value);
      if (car) { mapSelection=mapPlace(car,V.spec(car).name); return; }
      const pin=s.pins.find(p=>p.id===value);
      if (pin) mapSelection={...mapPlace(pin,pin.name),id:pin.id};
      return;
    }
    if (!Number.isFinite(value?.x) || !Number.isFinite(value?.y)) return;
    if (Number.isFinite(scale) && scale>0) {
      // The center of the drawn diamond sits four pixels above its map coordinate.
      const aim={x:value.x,y:value.y+4/scale};
      let closest=null, best=11/scale;
      for (const pin of [mapHome(),...s.pins,...V.stations(s),...V.depots(s),...V.fleet(s).map(V.mark)]) {
        const distance=D(pin,aim);
        if (distance<best) { closest=pin; best=distance; }
      }
      if (closest) { selectMap(closest.id); return; }
    }
    const tile=City.tileAt(s.citySeed,value.x,value.y);
    if (tile) {
      const x=value.x-tile.origin.x,y=value.y-tile.origin.y;
      const building=City.buildingsIn(tile).find(b=>x>=b.x && x<=b.x+b.w && y>=b.y && y<=b.y+b.d);
      if (building) { mapSelection=atBuilding(building.id); return; }
      if (S.walkable("street",value.x,value.y)) { mapSelection=mapPlace(value); return; }
    }
    mapSelection={x:value.x,y:value.y,name:"无法步行到达",area:tile?.name || "",blocked:true};
    mapMessage="请选道路、空地或建筑。";
  }
  function openMap() {
    const target=guideTarget();
    mapSelection=target ? {...mapPlace(target,target.name),id:target.id,depotId:target.depotId} : s.place===s.base ? mapHome() : mapPosition();
    mapMessage="";
  }
  function saveMapPin(name) {
    const selection=selectedPlace(), label=pinName(name);
    if (selection.id==="home" || selection.blocked) return;
    if (selection.id) {
      const pin=s.pins.find(p=>p.id===selection.id);
      if (!pin || !label) return;
      pin.name=label;
      const guide=guideTarget();
      if (guide?.id===pin.id) guide.name=label;
      selectMap(pin.id);
    } else {
      const pin={id:"pin-"+(++s.serial),name:label || selection.name,x:selection.x,y:selection.y};
      s.pins.push(pin);
      selectMap(pin.id);
    }
    mapMessage="标记已保存";
    save();
    return mapSelection;
  }
  function deleteMapPin() {
    if (!mapSelection || !userPin(mapSelection)) return;
    if (guideTarget()?.id===mapSelection.id) cancelWalk();
    s.pins=s.pins.filter(p=>p.id!==mapSelection.id);
    selectMap("here");
    mapMessage="已移除标记";
    save();
  }
  function followMap(place) {
    goOutside({...place,type:"map-go"});
    const guide=guideTarget();
    if (guide && !search?.returnGoal) toast(guideText(guide));
    save();
  }
  function inspectVehicle(car) {
    if (!car || !V.near(s,car)) return;
    const previous=V.driver(s);
    if (previous && previous!==car) { V.park(s); save(); }
    selectedVehicle=car.id;
    open("vehicle");
  }
  function useVehicle(action,id) {
    if (s.ending) return;
    const driver=V.driver(s);
    const car=V.get(s,id) || driver || V.get(s,selectedVehicle);
    if (action==="open") {
      if (V.near(s,car)) { cancelWalk(); search=null; inspectVehicle(car); }
      else goOutside(V.mark(car));
      return;
    }
    if (action==="park") {
      if (!driver) return;
      if (modalKind==="vehicle") close();
      V.park(s);
      cancelWalk();
      toast("已停车 · "+V.spec(driver).name+"留在当前位置");
      save();
      renderUI(true);
      return;
    }
    if (action==="quiet" && driver) {
      driver.quiet=!driver.quiet;
      save();
      renderUI(true);
      return;
    }
    if (modalKind!=="vehicle") return;
    const task=V.actions.find(a=>a.id===action);
    if (!task) return;
    const reason=V.blocked(s,car,action);
    if (reason) { toast(reason); return; }
    close();
    cancelWalk();
    search=null;
    if (action==="board") {
      H.parkCart(s);
      toast(V.service(s,car,action)+" · 点地面或使用地图前往");
      play(195,0.24);
      save();
      renderUI(true);
      return;
    }
    search={transportAction:action,transportVehicle:car.id,remaining:task.seconds,total:task.seconds};
    toast("正在"+task.label);
  }
  function navigateOnMap() {
    if (mapSelection && !mapSelection.blocked) followMap(selectedPlace());
  }
  function stopNavigation() {
    if (!guideTarget()) return;
    cancelWalk();
    if (search?.returnGoal) search=null;
    toast("已停止导航");
    save();
  }
  function continueRun() {
    awake();
    const stored=s.routeGoal;
    delete s.routeGoal;
    if (stored && !s.ending) {
      const goal=stored.id==="home" ? mapHome() : stored.id ? s.pins.find(pin=>stored.id===pin.id) : stored;
      if (Number.isFinite(goal?.x) && Number.isFinite(goal?.y) && S.walkable("street",goal.x,goal.y)) {
        const returning=goal.id==="home" && stored.enter===true;
        followMap({...mapPlace(goal,pinName(goal.name)), id:goal.id, enter:returning || undefined,
          eventId:returning ? stored.eventId : undefined, unloadLeft:returning ? stored.unloadLeft : undefined,
          depotId:V.depotAt(s,stored.depotId)?.id});
        return;
      }
    }
    save();
  }
  function walkingSpeed() {
    const cart=s.block.cart;
    if (cart?.pushing) return cartLoaded() ? 2.05 : 2.8;
    return s.block.haul>0 || s.part==="carried" || s.delivery.status==="hauling" || s.aid.panels>0 ? 2.35 : 3.55;
  }
  function routeLength(route,start) {
    let distance=0;
    for (const point of route) { distance+=D(start,point); start=point; }
    return distance;
  }
  function routeBounds(position,path) {
    let west=position.x, east=position.x, north=position.y, south=position.y;
    for (const p of path) {
      west=Math.min(west,p.x); east=Math.max(east,p.x);
      north=Math.min(north,p.y); south=Math.max(south,p.y);
    }
    return {x:west,y:north,w:east-west,h:south-north};
  }
  function mapState() {
    const position=mapPosition(), selected=selectedPlace(), guide=guideTarget();
    const onRoute=guide && queuedPath.length && S.outdoor(s.place) && D(guide,selected)<0.01;
    const path=selected.blocked ? [] : onRoute ? queuedPath : S.path("street",position,selected);
    const car=V.driver(s), driving=!!car;
    let seconds=null, travel=0, distance=0, driveFuel=0, driveShort=false;
    if (path.length) {
      const exit=!S.outdoor(s.place) && sceneObjects().find(o=>o.type==="exit");
      const exitDistance=exit ? routeLength(S.path(s.place,s.p,exit),s.p) : 0;
      distance=routeLength(path,position)+exitDistance;
      if (distance>=0.08) {
        const driveDistance=car ? Math.min(distance,V.range(car)) : 0;
        driveFuel=car ? driveDistance*V.spec(car).fuelRate : 0;
        driveShort=driving && driveDistance+0.01<distance;
        travel=(car ? driveDistance/V.speed(car) : 0)+(distance-driveDistance)/walkingSpeed();
      }
      seconds=Math.ceil(travel);
    }
    const unload=returnCargo();
    const canReturn=seconds!=null && selected.id==="home" && s.place!==s.base && !search?.returnGoal;
    const left=S.daySeconds-s.elapsed;
    let duskMessage="";
    if (s.phase==="day" && seconds!=null) {
      const dusk="距入夜 "+Math.ceil(left)+" 秒，";
      if (travel>0 && travel>=left) duskMessage=dusk+"途中会天黑。";
      else if (canReturn && unload && travel+3>=left) duskMessage=dusk+"卸车时会天黑。";
    }
    const depot=V.depotAt(s,selected.depotId);
    let depotMessage="";
    if (depot) {
      const goods=V.depotStock(s,depot), stock=H.materialCount(goods);
      depotMessage=stock ? H.materialText(goods)+(car ? " · 本车可装 "+Math.min(stock,V.space(car))+" 件" : "") : "货仓备料已取空";
      if (car && path.length) {
        const home=mapHome(), returnPath=S.path("street",depot,home);
        if (returnPath.length) {
          const fullDistance=distance+routeLength(returnPath,depot);
          depotMessage+=" · 经货仓回家约 "+V.liters(fullDistance*V.spec(car).fuelRate)+" L";
          if (fullDistance>V.range(car)+0.01) depotMessage+="，油量或车况不足";
        }
      }
    }
    return {position,home:mapHome(),baseName:S.building(s.base).name,selected,seconds,
      preview:path.length ? [position,...path] : [],bounds:seconds>0 ? routeBounds(position,path) : null,
      active:guide?.name || "",pins:s.pins,
      message:mapMessage,indoors:!S.outdoor(s.place),pushing:!!s.block.cart?.pushing,duskMessage,
      driving,driveShort,
      fuelMessage:driving && seconds>0 ? (driveShort ? "燃油或车况不足，余程步行 · " : "")+
        "预计耗油 "+V.liters(driveFuel)+" L · 油箱余 "+V.liters(car.fuel)+" L" : "",
      stations:V.stations(s),
      depots:V.depots(s), depotMessage,
      vehicles:V.fleet(s).map(V.vehicleSummary),
      homeAction:canReturn ? (unload ? "回家卸车" : "回家进屋") : ""};
  }
  function openLocation(site,point) {
    const indoors=!S.outdoor(s.place);
    if (!site && !S.walkable(s.place,point.x,point.y)) {
      toast("请长按可步行的地面");
      return;
    }
    const target=site ? atBuilding(site) : s.place===s.base ? mapHome() : indoors ? mapPosition() : mapPlace(point);
    const pin=target.id==="home" ? null : s.pins.find(p=>D(target,p)<0.12);
    mapSelection=pin ? {...mapPlace(pin,pin.name),id:pin.id} : target;
    mapMessage="";
    placeContext={site, title:site ? S.building(site).name : target.name, area:target.area,
      name:mapSelection.name, saved:!!pin, base:target.id==="home", indoors};
    open("location");
  }
  function touchScene(point,held=false) {
    if (paused || s.ending || !Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return;
    if (aimingTin) { if (!held) throwTin(point); return; }
    const site=S.outdoor(s.place) && City.buildingAt(s.citySeed,point);
    if (site || held) { openLocation(site || null,point); return; }
    if (S.walkable(s.place,point.x,point.y)) go(point);
    else toast("点击可行走的地面或地点标记");
  }
  function touchSceneMark(id) {
    if (paused || s.ending || aimingTin) return;
    const mark=sceneObjects().find(o=>o.id===id);
    if (mark?.type==="door" && S.outdoor(s.place)) openLocation(mark.site);
    else go(mark);
  }
  function useLocation(action,name) {
    if (modalKind!=="location" || !placeContext) return;
    if (action==="save") {
      const pin=saveMapPin(name);
      if (!pin) return;
      close();
      toast("已标记「"+pin.name+"」");
    } else if (action==="enter" && placeContext.site) {
      const site=placeContext.site;
      close();
      visitBuilding(site);
    } else if (action==="walk") {
      close();
      navigateOnMap();
    }
  }
  function travelDistrict(to) {
    const tile=City.make(s.citySeed).places.get(to);
    if (tile) goOutside({...City.point(tile,City.junction),name:tile.name,type:"map-go"});
  }
  function visitBuilding(id, eventId) {
    const building=S.building(id);
    if (!building || (building.district && !City.valid(id,s.citySeed))) return;
    if (s.place===id) {
      if (eventId) visitEvent(eventId);
      return;
    }
    if (id===s.base && !eventId) { followMap({...mapHome(),enter:true}); return; }
    goOutside({...S.doorMark(building),eventId});
  }
  function visitBlock(id) {
    const points=sceneObjects();
    if (S.outdoor(s.place)) go(points.find(o=>o.id===id));
    else {
      const exit=points.find(o=>o.type==="exit");
      if (exit) go({...exit,blockTo:id});
    }
  }
  function cartLoaded() {
    const cart=s.block.cart;
    return !!(cart?.pushing && (cart.wood || s.part==="cart"));
  }
  function returnCargo() {
    const car=V.driver(s);
    return cartLoaded() || !!(car && V.used(car));
  }
  function cartLoad() {
    const wood = s.block.cart.wood;
    return [wood && (wood + " 根撑木"), s.part === "cart" && "液压缓冲器"].filter(Boolean).join("和") || "空车";
  }
  function visitEvent(id) {
    const target = S.radio.stops[id] ? S.radioDrop(s) : S.dayOpportunity(s);
    if (!target || target.id !== id) return;
    if (s.place === target.place) go(target);
    else if (S.outdoor(target.place)) goOutside(target);
    else visitBuilding(target.place,id);
  }
  function callRadio(kind) {
    if (modalKind !== "radio" || !S.reserveDrop(s, kind)) return;
    const stop = S.radio.stops[kind];
    close();
    awake();
    s.enemies.push({
      id: ++s.serial, place: "street", x: stop.x - 0.42, y: stop.y + 0.19,
      hp: 3, max: 3, day: true, sleep: true, elite: false, speed: 0.83, cd: 0,
    });
    log("约在" + stop.location + "交接" + stop.name);
    toast("电台回音 · " + stop.location + "已留箱");
    save();
    renderUI(true);
  }
  function mountPanels() {
    const count = s.aid.panels;
    if (!count) return false;
    const site=s.sites[s.base];
    site.levels.panel=Math.max(1,site.levels.panel);
    site.panelHits += count * Gear.panelHits[site.levels.panel-1];
    s.aid.panels = 0;
    log("把备用护板挂在" + S.building(s.base).name);
    return true;
  }
  function useFieldKit() {
    if (!s.aid.kits || s.p.hp <= 0 || s.p.hp > S.radio.healthThreshold) return false;
    s.aid.kits--;
    s.aid.kitsUsed++;
    s.p.hp = Math.min(100, s.p.hp + S.radio.heal);
    log("用随身急救包恢复 " + S.radio.heal + " 点体力");
    thought(s.p.x, s.p.y - 0.3, "包扎 +" + S.radio.heal, s.place, "#426956");
    toast("随身包扎 · 体力 +" + S.radio.heal);
    if (native) save();
    else queueMicrotask(save);
    return true;
  }
  function claimSupplies(split) {
    if (modalKind !== "supply" || !H.chooseTruck(s,split)) return;
    close();
    log(split ? "接下老乔的货箱，准备到修车铺外卸货" : "拿走了整批剩余补给");
    toast(split ? "抱起货箱 · 14:00 前送到修车铺外的卸货点" :
      "截到 "+H.payText(S.supplyManifest(s.elapsed).total)+" · 搬运工追来了");
    save();
    renderUI(true);
  }
  function dayCrew(dt) {
    if (s.day !== 2 || s.phase !== "day") return;
    const deal = s.delivery;
    if (s.elapsed >= S.delivery.leavesAt && H.departTruck(s)) {
      log("补给车离街，阿渡去诊所车位领自己的份额");
      toast("补给车离街 · 阿渡的货留在诊所车位");
      save();
    }
    if (!deal.pursuers.length) return;
    if (s.elapsed >= deal.chaseUntil || s.place !== "street") {
      deal.pursuers = [];
      save();
      return;
    }
    for (const [i, rival] of deal.pursuers.entries()) {
      const resident = s.block.people[rival.resident || (i === 0 ? "qiao" : "du")];
      if (resident?.inquiry) {
        Object.assign(rival, { x: resident.x, y: resident.y, path: [], repath: 0 });
        continue;
      }
      rival.cd = Math.max(0, rival.cd - dt);
      if (D(rival, s.p) > 0.63) pursue(rival, s.p, dt, true);
      else if (!rival.cd) {
        hurt(6, rival);
        rival.cd = 1.65;
        if (s.ending) return;
      }
    }
  }
  function goHome() {
    if (search?.returnGoal) return;
    if (s.place === s.base) {
      go(sceneObjects().find((o) => o.type === "bench"));
      return;
    }
    visitBuilding(s.base);
  }
  function beginNight() {
    if (s.phase !== "day" || !baseNear() || s.ending) return;
    awake();
    advancePhase();
  }
  function advancePhase() {
    const guide=guideTarget(), place=s.place, path=queuedPath, intent=afterWalk;
    const unloading=search?.returnGoal ? search : null;
    if (s.phase==="day") startNight();
    else morning();
    if (!guide || s.ending) return;
    if (s.place===place) {
      queuedPath=path;
      afterWalk=intent;
      if (unloading) search=unloading;
    } else goOutside(guide);
    save();
  }
  function startNight() {
    if (s.place === "annex") exitRoom();
    clearMotion();
    if (s.aid.order?.status === "reserved") s.aid.order.status = "missed";
    H.departTruck(s);
    s.delivery.pursuers = [];
    s.field.lure = null;
    s.phase = "night";
    s.elapsed = 0;
    s.nightBase = s.base;
    H.dusk(s);
    s.waveIndex = 0;
    s.nextSpawn = S.spawnTimes[s.day - 1][0];
    allyCD = lampCD = 0;
    const baseDistrict=S.districtOf(s.base);
    s.enemies=s.enemies.filter(e=>e.place===s.base || (e.place==="street" && City.tileAt(s.citySeed,e.x,e.y)?.id===baseDistrict));
    for (const e of s.enemies) {
      e.day = false;
      e.sleep = false;
      delete e.engineTrace;
      e.speed = 0.99;
      e.cd = 0.3;
      e.path = [];
      e.repath = 0;
    }
    if (dialog?.open) close();
    log("据点入夜");
    banner("第" + words[s.day] + "夜 · " + S.building(s.base).name, "night");
    toast("感染者正在靠近，当晚守住此处");
    repairFromCrew(s.sites[s.base]);
    play(104, 0.35, "triangle", 0.045);
    save();
    renderUI(true);
  }
  function morning() {
    const night = s.day;
    H.closeWatch(s);
    s.survived = night;
    if (night === 3) {
      finish("won");
      return;
    }
    s.day++;
    s.phase = "day";
    s.elapsed = 0;
    s.nightBase = null;
    H.dawn(s);
    s.p.hp = Math.min(100, s.p.hp + 10);
    const site = s.sites[s.base];
    site.core = Math.min(Gear.coreMax[site.levels.wall-1], site.core + 12);
    s.enemies = [];
    sleepFoes();
    clearMotion();
    fx = [];
    pendingBoltImpact = null;
    log("守过第" + words[night] + "夜");
    banner("第" + words[s.day] + "天 · 天亮了", "day");
    toast(s.day === 2 ? "诊所门前来了搬运工，正在装走一车补给" : "旧公寓外的工具箱震开了，修车铺的检修钥匙还在里面");
    play(460, 0.19);
    save();
    renderUI(true);
  }
  function finish(result) {
    if (s.phase === "night") H.closeWatch(s);
    s.ending = result;
    pendingBoltImpact = null;
    clearMotion();
    s.enemies = [];
    save();
    renderUI(true);
    open("ending");
  }
  function collectBow(site) {
    site.bowReady = false;
    s.field.bow = true;
    s.field.bowLevel = 1;
    s.field.bolts = 2;
    log("收好轻弩和两支弩箭");
    thought(s.p.x, s.p.y, "轻弩 · 弩箭 +2");
  }
  function canCraft(id) {
    const site = s.sites[s.base],
      r = S.recipes[id];
    if (id === "lamp" || id === "bow" || id === "brace") return !Gear.blocked(s,site,id,1,baseNear());
    return (
      baseNear() &&
      site.queue.length < 3 &&
      Object.entries(r.cost).every(([k, n]) => Gear.available(s,site,k) >= n)
    );
  }
  function craft(id) {
    if (!S.recipes[id] || !canCraft(id) || s.ending || paused) return;
    if (id === "lamp" || id === "bow" || id === "brace") { orderGrade(id,1); return; }
    awake();
    const r = S.recipes[id];
    Gear.pay(s,s.sites[s.base],r.cost);
    s.sites[s.base].queue.push(id === "board" ? { id, left:r.duration, repairOnly:true } : { id, left:r.duration });
    log("开始制作" + r.name);
    play(310, 0.06, "triangle");
    save();
    toast(r.name + "已排入工作台");
    renderUI(true);
  }
  const jobName = j => j.id === "upgrade" ? Gear.name(j.family,j.tier) : S.recipes[j.id].name;
  const jobTime = j => j.id === "upgrade" ? Gear.time(j.family,j.tier) : S.recipes[j.id].duration;
  function pickUpGear(site) {
    const picked = Gear.collect(s,site);
    for (const [id,{bench,pack}] of Object.entries(vehicleSupplies)) {
      if (!site[bench]) continue;
      s.transport[pack]+=site[bench];
      picked.push(S.recipes[id].name+" ×"+site[bench]);
      site[bench]=0;
    }
    if (picked.length) {
      const text = "领取" + picked.join("、");
      log(text); thought(s.p.x,s.p.y,text);
    }
    return picked;
  }
  function orderGrade(id,tier) {
    if (paused || !Gear.order(s,s.sites[s.base],id,tier,baseNear())) return;
    awake();
    const text = tier + " 级 · " + Gear.name(id,tier) + "已排入工作台";
    log(text); toast(text); play(315,0.08,"triangle"); save(); renderUI(true);
  }
  function bandage(tier) {
    if (paused) return;
    const gain = Gear.useWrap(s,tier);
    if (!gain) return;
    awake(); const text = Gear.name("wrap",tier) + " · 体力 +" + gain;
    log(text); toast(text); thought(s.p.x,s.p.y,"包扎 +" + gain);
    combatCue("bandage",{...s.p,place:s.place},0.95,{tier});
    play(405,0.14); save(); renderUI(true);
  }
  function work(dt) {
    for (const [id,site] of Object.entries(s.sites)) {
      const j = site.queue[0];
      if (!j) continue;
      const b = S.building(id);
      const nearby = S.outdoor(s.place);
      j.left -= dt;
      if (j.left > 0) continue;
      site.queue.shift();
      if (j.id === "board") {
        // Already-paid older jobs retain their promised increase.
        if (!j.repairOnly) site.max = Math.max(site.max, Math.min(190, site.max + 8));
        site.hp = Math.min(site.max, site.hp + 32);
      }
      if (j.id === "lamp") { site.lamp = true; site.levels.lamp = 1; }
      if (j.id === "dressing") site.kits++;
      if (j.id === "bow") {
        site.bowReady = true;
        if (s.place === b.id || (nearby && D(s.p, S.gate(id,3.67)) < 1.25)) collectBow(site);
      }
      if (j.id === "brace") Gear.finish(site,"brace",1);
      let onRack = false;
      const supply=vehicleSupplies[j.id];
      if (supply) {
        site[supply.bench]=(site[supply.bench] || 0)+1;
        if (s.place===b.id) pickUpGear(site);
        else onRack=true;
      }
      if (j.id === "upgrade") {
        Gear.finish(site,j.family,j.tier);
        if (j.family==="door") H.recordDoor(s,"player",b.id,j.tier);
        if (Gear.families[j.family].scope === "pack") {
          if (s.place === b.id || (nearby && D(s.p,S.gate(id,3.62)) < 1.72)) pickUpGear(site);
          else onRack = true;
        }
      }
      s.crafted++;
      const n = jobName(j);
      log(b.name + "完成" + n);
      toast(b.name + " · " + n + (onRack || (site.bowReady && j.id === "bow") ? "已留在屋里，进屋领取" : "完成"));
      play(420, 0.13);
      save();
    }
  }
  function heal(food = false) {
    if (paused || s.ending) return;
    if (s.p.hp >= 99.9) {
      toast("体力充足");
      return;
    }
    const site = s.sites[s.base];
    if (food) {
      if (s.bag.food < 1) return;
      s.bag.food--;
    } else {
      if (!baseNear() || site.kits < 1) return;
      site.kits--;
    }
    awake();
    s.p.hp = Math.min(100, s.p.hp + (food ? 18 : 32));
    thought(s.p.x, s.p.y, food ? "+18" : "+32");
    play(405, 0.14);
    save();
    renderUI(true);
  }
  function spawn() {
    const i = s.waveIndex++,
      elite = s.day === 3 && i === 6,
      fast = !elite && s.day > 1 && i % 3 === 2;
    const hp = elite ? S.heavyAttack.hp : fast ? 2 : 3;
    s.enemies.push({
      id: ++s.serial,
      place: "street",
      ...S.nightSpawn(i, elite ? S.building(s.base) : null,s.base),
      hp,
      max: hp,
      sleep: false,
      elite,
      fast,
      day: false,
      speed: elite ? 0.97 : fast ? 1.62 : 0.94 + s.day * 0.085,
      cd: 0.4,
    });
    if (elite) {
      toast("重躯出现 · 据点即将承受重击");
      log("发现重躯");
    }
  }
  function atDoor() {
    return s.place === s.base && D(s.p, { x: 2.24, y: 4.83 }) < 1.52;
  }
  function needsDoor() {
    return (
      s.phase === "night" &&
      s.place === s.base &&
      !atDoor() &&
      !s.enemies.some((e) => e.place === s.place && D(s.p, e) < 1.8)
    );
  }
  function contactPoint(e, range = Infinity) {
    if (e.place === s.place) return D(s.p, e) <= range ? e : null;
    const outside = { ...S.gate(s.base,3.64), place: "street" };
    const inside = { x: 2.24, y: 4.81, place: s.base };
    if (e.place === outside.place && atDoor() && D(e, outside) < 0.9) return inside;
    if (e.place === s.base && s.place === outside.place && D(s.p, outside) < 1.27 && D(e, inside) < 0.95)
      return outside;
    return null;
  }
  function strike(e, amt, source = "player", counter = false) {
    e.hp -= amt;
    e.sleep = false;
    const point = contactPoint(e) || e;
    const repelled = e.hp <= 0;
    const timing = repelled ? S.defeatCue(e) : null;
    const side = point.place === e.place ? "" : S.outdoor(e.place) ? "门外" : "门内";
    const origin = (source === "player" || source === "bow") && !side ? s.p : S.outdoor(e.place)
      ? S.gate(s.base,3.38) : { x: 2.24, y: 4.97 };
    const color = source === "lan" || source === "bow" ? "#3f6552" : source === "lamp" || counter ? "#805222" : "#89442f";
    const credit = source === "lan" ? "阿岚" : source === "lamp" ? "守夜灯" : source === "bow" ? "弩箭" : "";
    const result = repelled ? e.elite ? "重躯倒下" : "击退" : counter ? "反击 −" + amt : "−" + amt;
    const label = [credit, result].filter(Boolean).join(" ");
    const bow = source === "bow", life = timing?.life ?? (counter ? 0.48 : 0.35);
    const cue = repelled && e.elite ? "heavyFinish"
      : source === "lamp" ? "lamp" : repelled ? "finish" : counter ? "counter"
      : source === "lan" ? "lan" : bow ? "boltHit" : "hit";
    fx = fx.filter((f) => f.targetId !== e.id);
    combatCue(repelled ? "defeat" : "hit", point, life, {
      targetId: e.id, targetPlace: e.place, elite: !!e.elite, source, counter, color, side, label,
      word: [side, label].filter(Boolean).join(" "),
      ...impactDirection(origin, e), timing,
      time: life + (bow ? boltTravel : 0),
      body: repelled ? { x: e.x, y: e.y, place: e.place, elite: !!e.elite, dir: e.x > origin.x ? -1 : 1 } : null,
    });
    if (bow) {
      // Another hit can replace this target's effects while the arrow is in flight.
      pendingBoltImpact = { x: point.x, y: point.y, place: point.place, cue, at: time + boltTravel };
    } else {
      playNearby(point, cue, source === "player" ? (side ? 0.63 : 0.78) : 0.48);
    }
    if (repelled) {
      s.foeCount++;
      s.enemies = s.enemies.filter((n) => n.id !== e.id);
      if (e.elite) {
        toast("重躯已击退");
        log("击退重躯");
      }
    }
    return point;
  }
  function aimTin() {
    if (paused || s.ending || V.driver(s) || !s.field.tins || s.phase !== "day" || !S.outdoor(s.place) || search) return;
    closeMaterialPicker();
    if (aimingTin) { throwTin(S.tossPoint(s.p,s.place)); return; }
    awake();
    cancelWalk();
    aimingTin = true;
    renderUI(true);
  }
  function throwTin(point) {
    if (!aimingTin || s.phase !== "day" || !S.outdoor(s.place) || !s.field.tins) return;
    if (!S.validToss(s.p, point,s.place)) { toast("选圈内的空地，或再按 Q 扔到标记处"); return; }
    aimingTin = false;
    const targets = s.enemies.filter(e => e.day && !e.elite && e.place === s.place && D(e, point) <= S.fieldRules.hearing);
    for (const e of targets) { e.sleep = false; e.path = []; e.repath = 0; }
    const listeners = s.place === "street" ? H.investigate(s, point) : [];
    const lure = { x: point.x, y: point.y, place:s.place, targets: targets.map(e => e.id), until: s.elapsed + S.fieldRules.ringing };
    s.field.lure = lure;
    s.field.tins--;
    s.field.thrown++;
    s.field.lured += targets.length;
    const heard = listeners.map(a => H.homes[a.id].name).join("、");
    if (heard) {
      H.record(s, heard + "听见罐响，去" + (point.x < 5 ? "西街" : point.x < 10 ? "诊所外" : "东街") + "查看");
      for (const a of listeners) thought(a.x, a.y, "罐响？", "street", "#476052");
    }
    const msg = targets.length ? targets.length + " 只感染者循声转向" : "附近没有感染者回应";
    toast(heard ? heard + "动身查看罐响 · " + msg : msg);
    thought(point.x, point.y, "罐响", s.place, "#476052");
    playNearby({ ...point, place: s.place }, "tin", .88);
    save(); renderUI(true);
  }
  function bowBlocked() {
    return search || V.driver(s) || s.block.haul || s.aid.panels || s.part === "carried" || s.delivery.status === "hauling";
  }
  function shootBow() {
    const gear = s.field;
    if (paused || s.ending || !gear.bow || !gear.bolts || gear.reload > 0 || bowBlocked()) return;
    const rank = s.field.bowLevel-1, target = S.bowTarget(s,Gear.range[rank]);
    if (!target) return;
    awake();
    aimingTin = false;
    gear.bolts--; gear.shots++;
    gear.reload = Gear.reload[rank];
    const old = gear.drops.find(d => d.place === target.place && D(d, target) < 0.48);
    if (old) old.count++;
    else gear.drops.push({ id: "bolt-" + gear.shots, place: target.place, x: target.x, y: target.y, count: 1 });
    combatCue("bolt-flight", { ...s.p, place: s.place }, 0.17, { to: { x: target.x, y: target.y }, travel: boltTravel });
    playWatch("bowRelease", .74);
    strike(target, Gear.bowDamage[rank], "bow");
    toast((target.hp <= 0 ? "弩箭击退" : "弩箭命中") + " · 箭落在目标处");
    save(); renderUI(true);
  }
  function attack() {
    if (paused || s.ending || hitCD > 0 || V.driver(s)) return;
    awake();
    aimingTin = false;
    const rank = s.field.clubLevel-1;
    hitCD = Gear.swing[rank];
    search = null;
    const near = s.enemies
      .filter((e) => contactPoint(e, 1.75))
      .sort((a, b) => (a.place === s.place ? D(a, s.p) : 1) - (b.place === s.place ? D(b, s.p) : 1));
    playWatch("swing", 0.56);
    let angle = dir < 0 ? Math.PI : 0;
    const rival = s.delivery.pursuers.find((p) => s.place === "street" && D(p, s.p) <= 1.75);
    let connected = false;
    if (rival) {
      s.delivery.pursuers = s.delivery.pursuers.filter((p) => p !== rival);
      thought(rival.x, rival.y, "退开", "street");
      connected = true;
      save();
    } else if (near[0]) {
      const exposed = near.find((e) => e.elite && e.recovery > 0);
      const point = strike(exposed || near[0], Gear.clubDamage[rank] * (exposed ? 2 : 1), "player", !!exposed);
      connected = true;
      const project = native ? (x, y) => native.project(s.place, x, y) : (x, y) => Art.projection.screen(x, y);
      const from = project(s.p.x, s.p.y);
      const to = project(point.x, point.y);
      if (to.x !== from.x || to.y !== from.y) angle = Math.atan2(to.y - from.y, to.x - from.x);
      if (to.x !== from.x) dir = to.x < from.x ? -1 : 1;
    }
    combatCue("swing", { ...s.p, place: s.place }, 0.16, { angle, connected });
  }
  function hurt(n, origin) {
    if (hurtCD > 0) return;
    hurtCD = 0.78;
    s.p.hp = Math.max(0, s.p.hp - n);
    combatCue("hurt", { ...s.p, place: s.place }, 0.48, {
      word: "−" + n, color: "#9a3e2c", ...impactDirection(origin || s.p, s.p),
    });
    playWatch("hurt", 0.62);
    if (s.p.hp <= 0) finish("hurt");
    else useFieldKit();
  }
  function pursue(e, target, dt, replan, speed = e.speed) {
    e.repath = (e.repath || 0) - dt;
    if (!e.path?.length || (replan && e.repath <= 0)) {
      e.path = S.path(e.place, e, target);
      e.repath = 0.65;
    }
    if (e.path.length && S.walkTo(e, e.path[0], dt * speed, e.place)) e.path.shift();
  }
  function repairFromCrew(site, show = true) {
    const used = S.applyCrewRepair(s, site);
    if (!used) return 0;
    log("老乔的备料补门 +" + used + " · 本夜已用 " + s.delivery.repairUsed + "/20");
    const outdoors = S.outdoor(s.place), point=outdoors ? S.gate(s.base,3.64) : {x:2.24,y:4.82};
    if (show) thought(point.x,point.y,"补门 +"+used,outdoors?"street":s.base,"#406d52");
    save();
    return used;
  }
  function gateFeedback(door, kind, { label = "门板破裂", heavy = false, damage = 0 } = {}) {
    const points = [
      { ...door, place: "street" },
      { x: 2.24, y: 4.82, place: s.base },
    ];
    const previous = fx.find((f) => f.kind === "gate-hit" && f.place === "street");
    const slamHit = heavy;
    if (kind === "gate-hit" && previous && previous.life - previous.time < 0.11) {
      damage += previous.damage;
      heavy ||= previous.heavy;
    }
    if (kind === "gate-hit") label = "门板 −" + damage;
    const life = kind === "gate-break" ? 0.60 : heavy ? 0.43 : 0.32;
    const color = kind === "gate-block" ? "#3f6552" : "#8a4e30";
    const cue = kind === "gate-block" ? "guard" : kind === "gate-break" ? "breach" : "gate";
    fx = fx.filter((f) => !f.kind?.startsWith("gate-"));
    for (const point of points) {
      combatCue(kind, point, life, { word: label, heavy, color, damage });
      if (!slamHit || kind === "gate-break")
        playNearby(point, cue, kind === "gate-break" ? 0.69 : 0.49);
    }
  }
  function damageGate(site, door, damage, heavy = false) {
    const before = site.hp;
    site.hp = Math.max(0, site.hp - damage);
    const lost = before - site.hp;
    const repaired = repairFromCrew(site, false);
    if (repaired && site.hp >= before) gateFeedback(door, "gate-block", { label: "备料补回 +" + repaired });
    else if (lost) gateFeedback(door, site.hp ? "gate-hit" : "gate-break", { heavy, damage: lost - repaired });
    if (!site.hp) {
      banner("防线失守 · 守住屋内");
      log("入口被突破");
      save();
    }
  }
  function heavyTurn(e, site, dt) {
    const outside = S.outdoor(e.place);
    const target = S.slamPoint(s.base, e.place, e.place);
    const arrived = D(e, target) <= 0.36;
    const windup = e.windup || 0;
    const action = S.advanceSlam(e, dt, arrived && (!outside || site.hp > 0));
    const impact = S.slamPoint(s.base, e.place, s.place);
    if (action === "windup") {
      if (impact) playNearby({ ...impact, place: s.place }, "windup", 0.82);
      toast(outside ? "重躯抬臂 · 退开门口" : "重躯抬臂 · 避开地上的警戒圈");
    } else if (action === "impact") {
      const braced = outside && site.hp > 0 && site.brace === "armed";
      const absorbed = braced ? Gear.absorption[site.levels.brace-1] : 0;
      if (braced) {
        site.brace = "spent";
        site.braceAbsorbed += absorbed;
        log("液压门撑卸压，替门板挡下 " + absorbed + " 点重击");
      }
      const damage = S.heavyAttack.doorDamage - absorbed;
      if (outside && site.hp > 0) {
        if (damage) damageGate(site,target,damage,true);
        else gateFeedback(target,"gate-block",{label:"门撑挡下重击",heavy:true});
      }
      if (!outside) site.core = Math.max(0, site.core - S.heavyAttack.coreDamage);
      for (const place of ["street", s.base]) {
        const point = S.slamPoint(s.base, e.place, place);
        if (point) combatCue("slam", { ...point, place }, 0.56, { braced });
      }
      if (impact) {
        playNearby({ ...impact, place: s.place }, braced ? "braceSlam" : "slam", braced ? 0.85 : 0.98);
        if (D(s.p, impact) <= S.heavyAttack.radius) hurt(S.heavyAttack.bodyDamage, impact);
      }
      if (!site.core && !s.ending) finish("lost");
      if (!s.ending) toast(braced ? "门撑卸压 · " + (damage ? "门板只损 "+damage+" 点" : "门板无损") + "，现在反击" : "重躯收招 · 现在反击");
      if (braced) save();
    } else if (impact && windup > 0.30 && e.windup > 0 && e.windup <= 0.30) {
      playNearby({ ...impact, place: s.place }, "warning", 0.76);
    } else if (!arrived && !e.windup && !e.recovery) pursue(e, target, dt, false);
  }
  function hearEngine(car) {
    const radius=V.noiseRadius(car);
    let woken=0;
    for (const e of s.enemies) {
      if (!e.day || e.place!==s.place || D(e,s.p)>radius) continue;
      e.engineTrace={x:s.p.x,y:s.p.y,until:s.elapsed+9};
      if (e.sleep) {
        e.sleep=false;
        e.path=[];
        e.repath=0;
        woken++;
        thought(e.x,e.y,"循声醒来",e.place,"#8a4e30");
      }
    }
    if (woken) {
      toast(V.spec(car).name+"惊动了 "+woken+" 只感染者");
    }
  }
  function foes(dt) {
    const approach = "street", site = s.sites[s.base],
      door = S.gate(s.base,3.64),
      inside = { x: 2.24, y: 4.82 };
    const times = S.spawnTimes[s.day - 1];
    if (s.phase === "night" && s.waveIndex < times.length && s.elapsed >= s.nextSpawn) {
      const previous = s.waveIndex;
      spawn();
      if (s.waveIndex < times.length) s.nextSpawn = s.elapsed + times[s.waveIndex] - times[previous];
    }
    for (const e of [...s.enemies]) {
      e.cd = Math.max(0, e.cd - dt);
      if (s.ending) return;
      if (e.day) {
        const lure = s.field.lure;
        const lostTrace=e.engineTrace?.until<=s.elapsed;
        if (lostTrace) delete e.engineTrace;
        if (lure?.targets.includes(e.id)) {
          if (D(e, lure) > 0.2) pursue(e, lure, dt, true, 1.04);
          continue;
        }
        if (e.heardGarage && (s.place !== "street" || D(e, s.p) >= 3.8)) {
          const destination = { x: S.byId.garage.door, y: 3.92 };
          if (D(e, destination) > 0.22) pursue(e, destination, dt, true);
          continue;
        }
        if (s.place!==e.place && !e.engineTrace && !lostTrace) continue;
        const d = s.place===e.place ? D(e,s.p) : Infinity;
        if (d < 1.12) e.sleep = false;
        if (e.sleep) continue;
        if (d < 0.58) {
          if (!e.cd) {
            hurt(5, e);
            e.cd = 1.7;
          }
        } else if (d < 3.8) pursue(e, s.p, dt, true);
        else if (e.engineTrace) {
          if (D(e,e.engineTrace)>0.2) pursue(e,e.engineTrace,dt,true,0.76);
        } else e.sleep = true;
        continue;
      }
      if (e.place === approach && site.hp <= 0 && D(e, door) <= 0.36 && !e.windup && !e.recovery) {
        Object.assign(e, inside, { place: s.base, cd: 0.7, path: [], repath: 0 });
        if (e.elite) toast("重躯已破门 · 保护屋内防线");
      }
      if (e.elite) {
        heavyTurn(e, site, dt);
        continue;
      }
      if (e.place === approach) {
        const d = D(e, door);
        if (d > 0.19) {
          const slow = d <= 2.6 ? Gear.slow[site.levels.window-1] : 0;
          pursue(e, door, dt, false, e.speed * (1-slow/100));
          if (slow && site.windowNoticeNight !== s.day) {
            const point = S.slamPoint(s.base,approach,s.place);
            if (point) thought(point.x,point.y,"窗障减速 "+slow+"%");
            site.windowNoticeNight = s.day;
          }
        }
        if (s.place === approach && D(e, s.p) < 0.64 && !e.cd) {
          hurt(6, e);
          e.cd = 1.05;
        }
        if (d <= 0.36 && site.hp > 0 && !e.cd) {
          e.cd = 1.15;
          if (site.panelHits > 0) {
            site.panelHits--;
            s.aid.hitsBlocked++;
            gateFeedback(door, "gate-block", { label: "护板挡下" });
            if (!site.panelHits) log("备用护板挡下最后一次撞门");
            save();
          } else if (H.absorb(s, "player")) {
            gateFeedback(door, "gate-block", { label: "撑木挡下" });
          } else damageGate(site, door, 4);
        }
      } else {
        const target = s.place === e.place ? s.p : { x: 2.8, y: 3.45 };
        const d = D(e, target);
        if (d > 0.64) {
          pursue(e, target, dt, true);
        } else if (!e.cd) {
          if (s.place === e.place) hurt(7, e);
          site.core = Math.max(0, site.core - 3);
          e.cd = 1.15;
          if (!site.core && !s.ending) finish("lost");
        }
      }
    }
    if (s.ending || s.phase !== "night") return;
    const approaching = () =>
      s.enemies
        .filter((e) => e.place === s.base || (e.place === approach && D(e, door) < 2.0))
        .sort((a, b) => a.hp - b.hp)[0];
    allyCD -= dt;
    lampCD -= dt;
    if (S.districtOf(s.base)==="street" && s.recruited && s.block.people.lan.mode === "home" && allyCD <= 0) {
      const e = approaching();
      if (e) {
        strike(e, 1, "lan");
        allyCD = 1.9;
      }
    }
    if (site.lamp && lampCD <= 0) {
      const e = approaching();
      if (e) {
        const rank = Gear.level(s,site,"lamp")-1;
        strike(e, Gear.lampDamage[rank], "lamp");
        lampCD = Gear.pulse[rank];
      }
    }
  }
  function tick(dt) {
    if (frontView || !s.started || paused || s.ending) return;
    time += dt;
    s.elapsed += dt;
    s.field.reload = Math.max(0, s.field.reload - dt);
    if (s.field.lure && s.elapsed >= s.field.lure.until) {
      for (const e of s.enemies) if (s.field.lure.targets.includes(e.id)) { e.path = []; e.repath = 0; }
      s.field.lure = null;
    }
    hitCD = Math.max(0, hitCD - dt);
    hurtCD = Math.max(0, hurtCD - dt);
    if (keys.has("Space")) attack();
    const h =
      (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
      (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
    const v =
      (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) -
      (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0);
    moving = false;
    const oldX = s.p.x,
      oldY = s.p.y;
    const cart = s.block.cart;
    const driving=V.driver(s);
    const budget=driving ? Math.min(V.speed(driving)*dt,V.range(driving)) : walkingSpeed()*dt;
    let distance=0, arrival=null;
    if (h || v) {
      if (materialPick) closeMaterialPicker();
      aimingTin = false;
      cancelWalk();
      search = null;
      const q = Art.projection.vector(h, v),
        d = Math.hypot(q.x, q.y);
      S.walkTo(s.p, { x: s.p.x + q.x / d, y: s.p.y + q.y / d }, budget, s.place);
      if (driving) distance=Math.hypot(s.p.x-oldX,s.p.y-oldY);
    } else if (queuedPath.length) {
      let left = budget;
      while (left > 0 && queuedPath.length) {
        const target = queuedPath[0],
          d = D(s.p, target);
        const x=s.p.x,y=s.p.y;
        const reached = S.walkTo(s.p, target, left, s.place);
        if (driving) distance+=Math.hypot(s.p.x-x,s.p.y-y);
        left -= d;
        if (reached) queuedPath.shift();
        else break;
      }
      if (!queuedPath.length && afterWalk) {
        arrival=afterWalk;
        afterWalk = null;
      }
    }
    const dx = s.p.x - oldX,
      dy = s.p.y - oldY;
    if (dx || dy) noteDistrict();
    moving = Math.abs(dx) + Math.abs(dy) > 0.002;
    if (moving && Math.abs(dx - dy) > 0.003) dir = dx - dy > 0 ? 1 : -1;
    if (cart?.pushing && S.outdoor(s.place)) { cart.x = s.p.x; cart.y = s.p.y; }
    if (driving && distance>0) {
      if (s.phase==="day") hearEngine(driving);
      const oil=driving.fuel, stop=V.drive(s,driving,distance,dir);
      if (stop) { toast(stop); log(stop); save(); }
      else if (oil>=1 && driving.fuel<1) toast("油箱余量低于 1 L · 地图可查看附近加油站");
    }
    if (arrival && D(s.p,arrival)<0.87) interact(arrival);
    if (search) {
      search.remaining -= dt;
      if (search.remaining <= 0) searched();
    }
    if (s.aid.order?.status === "reserved" && s.elapsed >= s.aid.order.until) {
      s.aid.order.status = "missed";
      log("错过电台约定的交接");
      toast("交接队已带走物资");
      save();
    }
    dayCrew(dt);
    H.tick(s, dt, msg => { log(msg); toast(msg); });
    if (s.place === "annex" && !H.away(s.block.people[s.block.inside])) exitRoom(true);
    if (s.ending) return;
    work(dt);
    foes(dt);
    if (s.ending) return;
    if (s.elapsed >= (s.phase==="day" ? S.daySeconds : S.nights[s.day-1])) advancePhase();
    if (pendingBoltImpact && time >= pendingBoltImpact.at) {
      const impact = pendingBoltImpact;
      pendingBoltImpact = null;
      if (impact.cue !== "boltHit") playNearby(impact, "boltHit", 0.39);
      playNearby(impact, impact.cue, 0.68);
    }
    fx = fx.filter((f) => {
      const before = f.time;
      f.time -= dt;
      if (f.timing) {
        const at = f.life - f.timing.landAt;
        if (before > at && f.time <= at) {
          const point = f.body.place === s.place ? f.body : f;
          playNearby(point, f.elite ? "heavyFall" : "fall", f.elite ? 0.92 : 0.44);
        }
      }
      return f.time > 0;
    });
  }
  function titleSection(zh, en) {
    return '<div class="section-title"><h3>' + zh + '</h3><span class="en">' + en + "</span></div>";
  }
  function daytimeTarget() {
    if (s.phase !== "day" || !S.outdoor(s.place)) return "";
    if (s.place === "street" && s.delivery.pursuers.some((p) => D(p, s.p) <= 1.75)) return "赶开搬运工";
    return s.enemies.some((e) => e.place===s.place && e.day && !e.sleep && D(e, s.p) <= 1.75) ? "挥击感染者" : "";
  }
  const citySurvey=()=>City.survey(s.citySeed,S.currentDistrict(s).id,s.cityVisits,S.districtOf(s.base));
  function namedPlaces() {
    const local=S.currentDistrict(s).buildings;
    const others=[...S.buildings,...local];
    if (!others.some(b=>b.id===s.base)) others.unshift(S.building(s.base));
    return others;
  }
  function objective() {
    if (s.ending) return [s.ending === "won" ? "守过第三夜" : "街区失守", "可以在生存记录中查看结局。"];
    if (s.phase === "night") {
      const heavy = s.enemies.find((e) => e.elite);
      if (heavy?.windup > 0) return ["避开重躯的砸击", "走到警戒圈外。等它砸下，回到门口反击。"];
      if (heavy?.recovery > 0) return ["抓住收招空档", "靠近挥击，命中重躯可造成双倍伤害。"];
      return [
        "守住" + S.building(s.base).name,
        s.sites[s.base].hp > 0
          ? "附近有 " + s.enemies.length + " 名感染者。在入口按住空格守门。"
          : "感染者正在进屋。守住室内，尽快修复门板。",
      ];
    }
    if (s.place === "annex") {
      const owner = s.block.people[s.block.inside];
      if (H.headingHome(owner)) return [H.homes[owner.id].name + "正往侧门走", "点出口离开。屋主到门边时，会追回这次从侧仓拿的东西。"];
      return ["趁屋主回来前取货", owner.workshop ? "备门箱装改门材料，仓架放撑木。取货后点出口离开。" : "点仓架取撑木，再从出口离开。留意屋主折返的脚步声。"];
    }
    if (H.materialCount(s.block.materialBag)) return ["把门料送回"+S.building(s.base).name,H.materialText(s.block.materialBag)+"，进自家门就能用于改造。"];
    if (s.block.haul) return ["把 " + s.block.haul + " 根撑木运回家", "进" + S.building(s.base).name + "就能入仓。每根撑木能挡一次普通撞门。"];
    if (s.part === "cart") return ["把缓冲器推回" + S.building(s.base).name, "车上有" + cartLoad() + "。在自家门前卸车，再去工作台装液压门撑。"];
    if (s.part === "vehicle") {
      const car=V.fleet(s).find(c=>c.damper);
      return ["把缓冲器送回" + S.building(s.base).name,"缓冲器在"+V.spec(car).name+"上。到自家门前卸车，再去工作台装液压门撑。"];
    }
    if (s.day === 2) {
      if (s.delivery.status === "waiting") return ["去诊所门前的补给车",
        s.elapsed < S.delivery.partialAt ? "搬运工正在装车。11:00 运走第一批，14:00 清空。带罐头可谈分成。"
          : "只剩最后一批。14:00 前赶去分货，或拿走余货。"];
      if (s.delivery.status === "hauling") return ["送货到修车铺外", "点东街的卸货点。14:00 前卸完箱，老乔才会分货并交给你补门的备料。"];
      if (s.delivery.pursuers.length) return ["甩开搬运工", "带补给进屋，或靠近挥击让追赶者退开。"];
      if (s.delivery.status === "shared") return ["用老乔的车运撑木", "点手推车，再点公共木堆装车。一车能载四根撑木，今晚的备料能补回最多 20 点门板耐久。"];
      if (s.delivery.status === "seized") return ["把截到的货带回家", "门料可以用于改造，撑木进自家仓后可以挡门。"];
      return ["补给车已经离街", "还能搜先前留下的柜子，或回据点为第二夜准备。"];
    }
    if (s.day === 3) {
      if (s.part === "locked") return ["取旧公寓外的检修钥匙", "路边工具箱震开了。拿钥匙去东街修车铺，找能扛住重躯的缓冲器。"];
      if (s.part === "key") return ["去修车铺零件库", "用检修钥匙拆液压缓冲器。拆件声会把街上的感染者引到铺门。"];
      if (s.part === "carried") return ["把缓冲器带回据点", "可以抱回家，也可以装进汽车，占 2 个货位。回据点后在工作台装成门撑。"];
      const current = s.sites[s.base];
      if (current.brace || current.queue.some(j => j.id === "brace" || j.family === "brace"))
        return ["守住装了门撑的据点", "蓄压后可吸收 " + Gear.absorption[Math.max(1,current.levels.brace)-1] + " 点重击。警戒圈里的人仍会受伤。"];
      return ["门撑留在原址", "搬家只带走随身物资。要用门撑，可以在天黑前迁回原据点。"];
    }
    const tile=S.currentDistrict(s);
    if (!tile.hub) return ["搜寻"+tile.name,"进屋搜物资，也可在工作台迁入。天黑前记得留出走回据点的时间。"];
    if (!s.scavenged) return ["为今晚备下撑木", "点街上的木堆搜集，或趁屋主走远进侧门取货。把撑木带回自己家，柜子里的材料可用于制造。"];
    if (!s.recruited) return ["到诊所寻找阿岚", "带一份罐头去白桦诊所，她在家时可以结成守望队。"];
    if (!s.crafted && !s.sites[s.base].queue.length)
      return ["准备今晚的防线", "回到据点，在工作台制作门板或守夜灯。"];
    return ["为第" + words[s.day] + "夜备货", "继续搜刮，或在据点提前开始守夜。"];
  }
  function radioStatusHTML() {
    if (s.day < 2 || s.phase !== "day" || s.ending) return "";
    const order = s.aid.order, drop = S.radioDrop(s);
    if (drop) return '<button class="radio-strip" data-pickup="' + drop.id + '">' + icon("radio") +
      '<span>' + drop.location + ' · ' + drop.name + '</span><b id="pickupLeft"></b></button>';
    if (order?.day === s.day) {
      const msg = order.status === "claimed" ? "今日已领 · " + S.radio.stops[order.kind].name : "今日交接已结束";
      return '<div class="radio-strip quiet">' + icon("radio") + '<span>' + msg + '</span></div>';
    }
    if (s.elapsed + S.radio.pickup >= S.daySeconds) return "";
    return '<button class="radio-strip" data-act="radio">' + icon("radio") + '<span>' +
      (s.place === s.base ? "街区电台 · 选今日补给" : "回据点使用电台") + '</span>' + icon("arrow") + '</button>';
  }
  function guardPayHTML() {
    const b=s.block, lan=b.people.lan, cargo=H.payCargo(lan), count=H.materialCount(cargo);
    if (!b.post && !count) {
      const receipt=b.events.findLast(e=>e.kind==="guardPayHome" && e.day===s.day);
      return receipt ? '<p class="guard-receipt">诊所已收 · '+H.payText(receipt.cargo)+'</p>' : "";
    }
    const returning=lan.mode==="returning" || lan.inquiry?.resume.mode==="returning";
    const held=count ? (returning ? "正带回诊所" : "阿岚随身携带")+" · "+H.payText(cargo) : "";
    if (!b.post) return '<p class="stock-alert">'+held+'</p>';
    const need=H.missing(lan),blocked=H.payBlocked(s);
    const plan=lan.workshop.job ? "诊所 "+lan.workshop.job.tier+" 级门施工中" : lan.levels.door===5 ? "诊所门已满级" :
      "诊所 "+(lan.levels.door+1)+" 级门"+(H.materialCount(need) ? "还缺 "+H.materialText(need) : "材料已齐");
    return '<div class="guard-pay"><strong>看仓报酬</strong><small>'+count+' / '+H.payLimit+' 件</small>'+
      '<p>'+plan+'</p>'+(held ? '<p class="pay-cargo">'+held+'</p>' : '')+
      '<div class="pay-items">'+H.payItems.map(key=>{
        const n=H.payStock(s,key);
        return '<button data-pay="'+key+'" '+(blocked || !n ? 'disabled' : '')+' aria-label="交给阿岚一'+(key==="timber"?'根':'件')+H.payName(key)+'">'+
          H.payName(key)+' <small>余 '+n+'</small></button>';
      }).join("")+'</div><p>'+(blocked || "每按一次从据点仓交一件，交班后送回诊所。")+'</p></div>';
  }
  function guardDutyHTML() {
    const b = s.block, lan = b.people.lan;
    const today = b.lastGuardStop?.day === s.day ? b.lastGuardStop : null;
    if (!H.canAssign(s)) return guardPayHTML();
    const state = lan.inquiry ? "阿岚 · " + H.activity(lan) : !b.post ? "阿岚 · "+H.activity(lan) : H.onPost(s) ? "阿岚在" + S.building(b.post).name + "门前看仓"
      : lan.pack || H.materialCount(lan.workshop.load) ? "阿岚先把手上的货送回诊所" : "阿岚正赶往" + S.building(b.post).name;
    const detail = today ? "今天已拦下" + H.homes[today.resident].name + "。"
      : b.post ? "傍晚她会回诊所守夜。" : "看仓会占用她自己的搜木时间。";
    return '<div class="guard-duty"><span><b>' + state + '</b><small>' + detail + '</small></span>' +
      '<button data-duty="' + (b.post ? 'release' : 'watch') + '">' + (b.post ? '结束看仓' : '请她看仓') + '</button></div>'+guardPayHTML();
  }
  function cartHTML() {
    const c = s.block.cart;
    if (!c || s.ending) return "";
    const full = c.wood || s.part === "cart";
    const detail = (c.pushing ? "推行中" : "停在街上") + " · 撑木 " + c.wood + "/" + H.cartCapacity +
      (s.part === "cart" ? " · 缓冲器已固定" : " · 可加装缓冲器");
    return '<div class="guard-duty cart-duty"><span><b>老乔的手推车</b><small>' + detail + '</small></span>' +
      (c.pushing ? (full ? '<button data-cart="home">回家卸车</button>' : '') + '<button data-cart="park">停车</button>'
        : '<button data-cart="get">' + (s.part === "carried" ? "去装缓冲器" : "去推车") + '</button>') + '</div>';
  }
  function statusHTML() {
    const site = s.sites[s.base],
      target = objective(),
      hp = Math.ceil(s.p.hp),
      night = s.phase === "night";
    const car=V.driver(s) || V.get(s,selectedVehicle), transport=s.transport;
    const obj =
      '<section class="block"><div class="objective"><small>' +
      (night ? "守夜任务" : "今日行动") +
      "</small><strong>" +
      target[0] +
      "</strong><p>" +
      target[1] +
      '</p></div><button class="vehicle-strip" data-vehicle="open" data-car="'+car.id+'">'+icon(car.id)+
      '<span><strong>'+V.spec(car).name+'</strong><small>'+(car.driving ? "驾驶中" : car.ready ? "油箱 "+V.liters(car.fuel)+" L" : "东街修车铺外 · 缺电瓶")+
      (V.used(car) ? " · 载货 "+V.used(car)+"/"+V.spec(car).capacity : "")+
      '</small></span>'+icon("arrow")+'</button>'+radioStatusHTML()+"</section>";
    const refuge =
      '<section class="block">' +
      titleSection("当前据点", "SHELTER") +
      '<div class="base-info"><span class="base-symbol">' +
      icon("home") +
      '</span><div class="base-details"><div class="metric"><b>' +
      S.building(s.base).name +
      "</b><span>" +
      Math.ceil(site.hp) +
      " / " +
      site.max +
      '</span></div><div class="meter"><i style="width:' +
      (site.hp / site.max) * 100 +
      '%"></i></div><small>' +
      (site.hp > 0 ? site.levels.door + " 级" + Gear.name("door",site.levels.door) : "入口已破") +
      " · 屋内防线 " + Math.ceil(site.core) + "/" + Gear.coreMax[site.levels.wall-1] +
      (site.lamp ? " · " + Gear.name("lamp",Gear.level(s,site,"lamp")) : "") +
      (site.brace === "armed" ? " · "+site.levels.brace+" 级门撑待命" : site.brace === "spent" ? " · 门撑已卸压" : "") +
      (site.panelHits ? " · 护板可挡 " + site.panelHits + " 次撞门" : "") +
      (s.day === 2 && s.delivery.status === "shared" ? " · 老乔备料已补 " + s.delivery.repairUsed + "/20" : "") +
      '</small></div></div><button class="small-act" data-open-gear="door">改造据点</button></section>';
    const bag =
      '<section class="block">' +
      titleSection("随身物资", "PACK") +
      '<div class="resources">' +
      Object.entries(S.resources)
        .map(
          ([key, r]) =>
            '<div class="resource">' +
            icon(r.icon) +
            "<small>" +
            r.name +
            "</small><b>" +
            s.bag[key] +
            "</b></div>",
        )
        .join("") +
      '</div><div class="transport-pack"><span>'+icon("fuel")+'汽油 <b>'+V.liters(transport.fuel)+' L</b></span>'+
      '<span>'+icon("battery")+'备用电瓶 <b>'+transport.battery+'</b></span>'+
      '<span>'+icon("toolkit")+'维修箱 <b>'+transport.kits+'</b></span>'+
      (transport.mufflers ? '<span>'+icon("mute")+'消音器 <b>'+transport.mufflers+'</b></span>' : '')+'</div>'+
      (s.delivery.status === "hauling" ? '<p class="quest-item">老乔的货箱 · 送往修车铺外</p>' :
        s.part === "key" ? '<p class="quest-item">检修钥匙 · 修车铺零件库</p>' :
        s.part === "carried" ? '<p class="quest-item">液压缓冲器 · 携带中，移动减慢</p>' : "") +
      (s.aid.kits ? '<p class="quest-item">随身急救包 ×' + s.aid.kits + ' · 体力 ≤60 时包扎</p>' : "") +
      (s.aid.panels ? '<p class="quest-item">备用护板 ×' + s.aid.panels + ' · 送进据点安装</p>' : "") +
      '<p class="quest-item">' + Gear.name("club",s.field.clubLevel) + (s.field.bow ? " · " + Gear.name("bow",s.field.bowLevel) : "") + '</p>' +
      wrapButtons() + '<button class="small-act" data-act="catalog">翻看物品图鉴</button></section>';
    const team =
      '<section class="block">' +
      titleSection("幸存者", "SURVIVORS") +
      '<div class="person"><span class="face">' +
      icon(s.recruited ? "ally" : "person") +
      "</span><div><b>" +
      (s.recruited ? "你和阿岚" : "独自行动") +
      "</b><small>体力 " +
      hp +
      " / 100" +
      (s.recruited ? (night && s.block.people.lan.mode !== "home" ? " · 阿岚正赶回诊所" : " · 夜里协防街口") : " · 诊所传来人声") +
      "</small></div></div>" +
      (hp < 100 && s.bag.food
        ? '<button class="small-act" data-act="eat">吃一份罐头 · 体力 +18</button>'
        : "") +
      "</section>";
    const b = s.block;
    const alert = Object.values(b.people).find(a => a.mode === "taking" || a.mode === "prowling");
    const du=b.people.du, carryingWood=du.woodRaidSite && du.workshop.loadSource===du.woodRaidSite;
    const ledger = '<section class="block block-ledger">' + titleSection("街坊与仓储", "NEIGHBORS") +
      '<div class="stock-line"><span>我家仓内 <b>' + site.stock + '</b> 根</span><span>手上 <b>' + b.haul + '</b> / 3</span></div>' +
      '<div class="house-box"><b>'+S.building(s.base).name+'门料箱</b><span>'+H.materialText(site.materials)+'</span>'+
      (s.place===s.base && !s.ending ? '<div><button class="text-act" data-box="store" '+(H.materialKeys.some(k=>s.bag[k]>0)?'':'disabled')+'>存入随身门料</button>'+
        '<button class="text-act" data-box="take" '+(H.materialCount(site.materials)?'':'disabled')+'>取回箱中门料</button></div>' : '')+'</div>'+
      (H.materialCount(b.materialBag) ? '<p class="stock-alert">待入仓 · '+H.materialText(b.materialBag)+'</p>' : '') +
      (alert ? '<p class="stock-alert">' + H.homes[alert.id].name + (alert.woodRaidSite ? H.activity(alert) : alert.mode === "taking" ? '正在翻你的仓' : '正靠近你家') + '</p>' : '') +
      (carryingWood ? '<p class="stock-alert">阿渡正把木料 ×1 带回旧车棚</p>' : '') +
      cartHTML() + truckStatusHTML() + guardDutyHTML() + '<button class="small-act" data-act="ledger">查看五家动向与守夜记录</button></section>';
    const cache = S.salvage(s);
    const find = cache ? '<section class="block salvage-note"><b>' + cache.label + ' · 今日可取</b><p>' +
      S.building(cache.place).name + "，" + costText(cache.cargo) + '。</p><button class="small-act" data-go-cache>前往取备品</button></section>' : "";
    return obj + find + ledger + refuge + bag + team;
  }
  const familyIds = Object.keys(Gear.families);
  const costText = cost => Object.entries(cost).map(([k,n]) => S.resources[k].name + " ×" + n).join("、");
  function gearArt(id,tier) {
    return '<span class="gear-art" aria-hidden="true" style="--col:' + (tier-1)*25 + '%;--row:' +
      familyIds.indexOf(id)*100/(familyIds.length-1) + '%"></span>';
  }
  function wrapButtons() {
    return s.field.wraps.map((n,i) => n ? '<button class="small-act wrap-use" data-wrap="'+(i+1)+'" '+
      (s.p.hp >= 100 ? "disabled" : "")+'>'+gearArt("wrap",i+1)+Gear.name("wrap",i+1)+' ×'+n+' · +'+Gear.healing[i]+'</button>' : "").join("");
  }
  function familyButtons() {
    return '<div class="family-choices" aria-label="改造类别">'+familyIds.map(id=>
      '<button data-family="'+id+'" aria-pressed="'+(id===gearFamily)+'">'+icon(Gear.families[id].icon)+Gear.families[id].label+'</button>').join("")+'</div>';
  }
  function materials(id,tier,withStock) {
    const inputs = Object.entries(Gear.families[id].costs[tier-1]).map(([k,n])=>[S.resources[k].name,Gear.available(s,s.sites[s.base],k),n]);
    if (id==="wrap" && tier>1) inputs.unshift([Gear.name("wrap",tier-1),s.field.wraps[tier-2],1]);
    if (id==="brace" && tier===1) inputs.push(["液压缓冲器",s.part==="carried"?1:0,1]);
    return inputs.map(([label,have,need])=>'<span class="ingredient'+(withStock && have<need?' short':'')+'">'+label+
      (withStock ? " "+have+"/"+need : " ×"+need)+'</span>').join("");
  }
  function workbenchGrades(site) {
    const id=gearFamily, family=Gear.families[id], current=Gear.level(s,site,id);
    const tier=gearTier || (id==="wrap" ? 1 : Math.min(5,current+1));
    const reason=Gear.blocked(s,site,id,tier,baseNear());
    const location=family.scope==="site" ? S.building(s.base).name : "随身";
    const previous=id==="wrap" ? "每次制成一份" : current ? "现有 "+current+" 级 · "+Gear.name(id,current) : "尚未制作";
    const verb=id==="wrap" || !current ? "制作" : "升至";
    return '<section class="grade-work"><div class="grade-heading"><h3>改造台</h3><button class="text-act" data-act="catalog">物品图鉴 ↗</button></div>'+
      familyButtons()+'<div class="grade-hero">'+gearArt(id,tier)+'<div><small>'+location+' · '+tier+' 级</small><h4>'+Gear.name(id,tier)+
      '</h4><p>'+Gear.effect(s,site,id,tier)+'</p></div></div><div class="grade-steps" aria-label="选择等级">'+
      family.names.map((n,i)=>'<button data-tier="'+(i+1)+'" aria-label="'+(i+1)+' 级 '+n+'" aria-pressed="'+(tier===i+1)+'">'+gearArt(id,i+1)+'<span>'+(i+1)+' 级</span></button>').join("")+
      '</div><p class="grade-current">'+previous+' · 工时 '+Gear.time(id,tier)+' 秒</p><div class="ingredients">'+materials(id,tier,true)+'</div>'+
      '<button class="grade-order" data-grade="'+tier+'" '+(reason?'disabled':'')+'>'+(reason || verb+' '+tier+' 级'+family.label)+'</button>'+
      (id==="wrap"?wrapButtons():"")+'</section>';
  }
  function catalogHTML() {
    const id=gearFamily, f=Gear.families[id], site=s.sites[s.base];
    const source = id==="brace" ? "第三天取检修钥匙，到修车铺带回缓冲器。门撑每次安装或升级都会蓄压，挡一次重躯砸击后卸压。" :
      id==="panel" ? "安装或取回电台的护板可挡普通撞门。升级增加两次余量，新运来的护板按当前等级补充。" :
      id==="wrap" ? "旧公寓储物柜有已开封的脏绷带，诊所药品柜有普通绷带和敷料。第二天去诊所、第三天去修车铺，可补充敷料。" :
      "修车铺工具箱有机件。第二天的诊所周转箱、第三天的车间备品箱也有机件。" +
      (f.scope==="site" ? " 设施留在施工的房屋。" : " 完工后在制作它的据点领取，搬家时随身携带。");
    return '<small class="modal-over">西岸街区 · 工坊手记</small><h2 id="dialogTitle">物品图鉴</h2>'+familyButtons()+
      '<p class="catalog-source">'+source+'</p><div class="catalog-list">'+f.names.map((n,i)=>'<button class="catalog-card" data-recipe-tier="'+(i+1)+'">'+
        gearArt(id,i+1)+'<span><small>'+(i+1)+' 级</small><strong>'+n+'</strong><span>'+Gear.effect(s,site,id,i+1)+'</span><span class="ingredients">'+
        materials(id,i+1,false)+'</span></span></button>').join("")+'</div>';
  }
  function craftHTML() {
    const site = s.sites[s.base],
      near = baseNear();
    let out =
      '<section class="block">' +
      titleSection(S.building(s.base).name, "WORKBENCH") +
      '<p class="muted">' +
      (near ? "开工后可以出门，也可以继续守门。" : "回到据点或站在入口旁即可开始制造。") +
      "</p>";
    if (site.queue.length) {
      out += site.queue
        .map(
          (j, i) =>
            '<div class="queued">' +
            (i ? "等待 · " : "制作中 · ") +
            jobName(j) +
            "　" +
            (i
              ? Math.ceil(j.left) + " 秒"
              : '<span id="workTime"></span><div class="meter"><i id="workFill"></i></div>') +
            "</div>",
        )
        .join("");
    }
    out += "</section>" + workbenchGrades(site) + '<div class="grade-heading standard-craft"><h3>常用制作</h3></div>';
    for (const [id, r] of Object.entries(S.recipes)) {
      if (id === "brace" && s.day < 3) continue;
      const graded = id === "lamp" || id === "bow";
      const gearLabel = graded && (Gear.level(s,site,id) ? (id==="lamp" ? "已安装" : "已随身携带") : Gear.blocked(s,site,id,1,near));
      const braceLabel = id === "brace" && (site.brace === "armed" ? "已安装" :
        site.brace === "spent" ? "已卸压" : Gear.blocked(s,site,id,1,near));
      out +=
        '<div class="recipe"><div class="metric"><strong>' +
        r.name +
        "</strong>" +
        icon(r.icon) +
        "</div><p>" +
        r.desc +
        '</p><div class="cost">' +
        (id === "brace" ? "液压缓冲器 " + (s.part === "carried" ? 1 : 0) + "/1" : Object.entries(r.cost)
          .map(([k, n]) => S.resources[k].name + " " + Gear.available(s,site,k) + "/" + n)
          .join("　")) +
        " · " +
        r.duration +
        ' 秒</div><button class="small-act" data-craft="' +
        id +
        '" ' +
        (canCraft(id) ? "" : "disabled") +
        ">" +
        (gearLabel || braceLabel || (!near
            ? "需返回据点"
            : site.queue.length >= 3
              ? "队列已满"
              : canCraft(id)
                ? "开始制作"
                : "材料不足")) +
        "</button></div>";
    }
    if (site.kits)
      out +=
        '<button class="small-act" data-act="heal" ' +
        (near && s.p.hp < 100 ? "" : "disabled") +
        ">使用急救包 ×" +
        site.kits +
        "</button>";
    return out;
  }
  function button(el, label, ico, key) {
    const html = icon(ico) + "<span>" + label + "</span>" + (key ? "<kbd>" + key + "</kbd>" : "");
    const signature=GameText.language()+html;
    if (el._sig !== signature) {
      GameText.setHTML(el, html);
      el._sig = signature;
    }
  }
  function nearestBolts() {
    return sceneObjects().filter(o => o.type === "bolt").sort((a, b) => D(a, s.p) - D(b, s.p))[0];
  }
  function fieldUI() {
    const g = s.field, day = s.phase === "day", street = S.outdoor(s.place);
    const belt = $("fieldBelt"), tin = $("tinAction"), bow = $("bowAction"), pickup = $("boltAction");
    const firstWrap = g.wraps.findIndex(n => n>0), wrap=$("wrapAction");
    wrap.hidden=firstWrap<0 || aimingTin;
    if (firstWrap>=0) {
      wrap.disabled=s.p.hp>=100;
      button(wrap,"包扎 · "+(firstWrap+1)+"级 ×"+g.wraps[firstWrap],"wrap");
      wrap.title=GameText.text(Gear.name("wrap",firstWrap+1)+" · 恢复 "+Gear.healing[firstWrap]+" 点体力");
    }
    belt.hidden = s.ending || ((!g.tins || !day) && !g.bow && !g.lure && firstWrap<0);
    $("viewport").classList.toggle("aiming", aimingTin);
    if (belt.hidden) return;
    tin.hidden = !g.tins || !day;
    tin.disabled = !street || !!search;
    tin.setAttribute("aria-pressed", String(aimingTin));
    $("cancelTin").hidden = !aimingTin;
    button(tin, aimingTin ? "投至标记" : "响罐 ×" + g.tins, "tin", "Q");
    bow.hidden = !g.bow || aimingTin;
    const target = g.bow && S.bowTarget(s,Gear.range[g.bowLevel-1]);
    bow.disabled = !g.bolts || g.reload > 0 || !!bowBlocked() || !target;
    button(bow, g.reload > 0 ? "换箭 " + g.reload.toFixed(1) : "轻弩 "+g.bowLevel+"级 ×" + g.bolts, "bow", "F");
    const drop = g.drops.length && nearestBolts();
    pickup.hidden = !drop || aimingTin;
    if (drop) button(pickup, "拾箭", "bolt");
    const checking = Object.values(s.block.people).filter(a => a.inquiry && !a.inquiry.back).length;
    const hint = aimingTin ? "点圈内空地投掷，再按 Q 投至标记。Esc 收起。" :
      g.lure ? "罐响 " + Math.ceil(g.lure.until - s.elapsed) + " 秒 · " + s.enemies.filter(e => g.lure.targets.includes(e.id)).length + " 只感染者循声" +
        (checking ? " · " + checking + " 位街坊查响" : "") :
      search ? "手上正忙，道具收在身边。" :
      firstWrap>=0 && !g.bow && (!day || !g.tins) ? Gear.name("wrap",firstWrap+1)+" · 手记里可选择其他绷带。" :
      !street && !g.bow ? (day ? "上街投罐能引开感染者，附近的屋主也会出门查看。" : "响罐留到天亮再用。") :
      g.bow && bowBlocked() ? "双手占用，把货装车或送回据点后才能用弩。" :
      g.bow && !g.bolts ? (drop ? "弩箭落在目标处，点拾箭走过去取回。" : "两支箭都留在别处，可回落点拾取。") :
      g.bow && g.reload > 0 ? "正在换箭，仍可移动或挥击。" :
      target ? "轻弩已瞄准最近的感染者。" :
      !day && !street ? "出门可射击街上的感染者。" :
      day && g.tins ? "投罐可引开感染者和街坊，留意侧门门牌。" : "轻弩会瞄准视线内的感染者。";
    if ($("fieldHint").textContent !== hint) GameText.setText($("fieldHint"), hint);
  }
  function renderUI(force = false) {
    if (native) return;
    const n = s.phase === "night",
      site = s.sites[s.base],
      r = n ? s.elapsed / S.nights[s.day - 1] : s.elapsed / S.daySeconds;
    document.body.classList.toggle("night", n);
    fieldUI();
    renderMaterialPicker();
    renderQiaoTag();
    const heavy = s.enemies.find((e) => e.elite);
    $("heavyStatus").hidden = !heavy;
    if (heavy) {
      const intent = heavy.windup > 0 ? "蓄力 · 退到圈外"
        : heavy.recovery > 0 ? "收招 · 反击伤害翻倍"
        : S.outdoor(heavy.place) ? "正在逼近据点" : "已破门 · 保护防线";
      if ($("heavyIntent").textContent !== intent) GameText.setText($("heavyIntent"), intent);
      $("heavyLife").max = heavy.max;
      $("heavyLife").value = heavy.hp;
    }
    GameText.setText($("dayTag"), "DAY 0" + s.day + " / 03");
    GameText.setText($("phaseText"), dayNames[s.day] + " · " + (n ? "守夜" : "白昼"));
    const pi = n ? "moon" : "sun";
    if ($("phaseIcon").dataset.k !== pi) {
      GameText.setHTML($("phaseIcon"), icon(pi));
      $("phaseIcon").dataset.k = pi;
    }
    GameText.setText($("clock"), streetClock(s.day,s.phase,s.elapsed));
    $("timeFill").style.width = Math.max(3, r * 100) + "%";
    const privateRoom = s.place === "annex" ? H.homes[s.block.inside] : null;
    const outside=S.outdoor(s.place), building=S.building(s.place);
    const tile=S.currentDistrict(s);
    const guide=guideTarget();
    $("routeHud").hidden=!guide;
    if (guide) GameText.setText($("routeName"), guideText(guide));
    GameText.setText($("region"), privateRoom ? "SIDE ROOM" : !tile.hub ? City.surveyLabel(tile) : outside ? "WEST BANK" : building.en);
    GameText.setText($("sceneName"), privateRoom ? privateRoom.room : outside ? tile.name : building.name);
    const owner = privateRoom && s.block.people[s.block.inside];
    $("mapSub").classList.toggle("footsteps", !!owner && H.headingHome(owner));
    GameText.setText($("mapSub"), privateRoom ? privateRoom.name + (H.headingHome(owner) ? "正折返侧门 · 脚步近了" :
      owner.inquiry ? " · " + H.activity(owner) + " · 取货后从出口离开" : "在外 · 取货后从侧门离开") :
      outside
        ? !tile.hub ? "点击地面，沿街探索" : n
          ? "夜间巡防"
          : "五户人家 · 守过三个夜晚"
        : (!tile.hub ? tile.name : building.rooms.join(" / ")) +
          "　·　" +
          s.sites[s.place].looted.filter(Boolean).length +
          "/3 已搜索");
    $("statusTab").classList.toggle("active", tab === "status");
    $("craftTab").classList.toggle("active", tab === "craft");
    $("statusTab").setAttribute("aria-pressed", String(tab === "status"));
    $("craftTab").setAttribute("aria-pressed", String(tab === "craft"));
    rail.className = "rail-scroll " + tab;
    const html = tab === "status" ? statusHTML() : craftHTML();
    if (force || lastRail !== html) {
      GameText.setHTML(rail, html);
      lastRail = html;
    }
    if (tab === "craft" && site.queue.length) {
      const job = site.queue[0];
      GameText.setText($("workTime"), Math.ceil(job.left) + " 秒");
      $("workFill").style.width = (100 * (1 - job.left / jobTime(job))) + "%";
    }
    const o = nearest(), drop = S.radioDrop(s), event = S.dayOpportunity(s), returnDoor = needsDoor(), dayAttack = daytimeTarget();
    const car=V.driver(s);
    $("vehicleHud").hidden=!car;
    if (car) {
      GameText.setText($("vehicleOil"), V.spec(car).name+" · "+V.liters(car.fuel)+" L · 载货 "+V.used(car)+"/"+V.spec(car).capacity);
      GameText.setText($("vehicleMode"), V.drivingMode(car));
      $("vehicleQuiet").setAttribute("aria-pressed",String(car.quiet));
    }
    if (drop && $("pickupLeft")) GameText.setText($("pickupLeft"), Math.ceil(s.aid.order.until - s.elapsed) + " 秒");
    const needsUnload=returnCargo() && s.place!==s.base;
    const carryingHome = (s.block.haul || H.materialCount(s.block.materialBag) || s.aid.panels || s.part === "carried" || needsUnload) && s.place !== s.base;
    button(
      $("mainAction"),
      car ? "停车下车" : n
        ? returnDoor
          ? "前往入口防守"
          : "挥击防守"
        : dayAttack || o?.label || drop?.label || (carryingHome ? "把物资送回据点" : event?.label) || (outside ? tile.hub ? "前往白桦诊所" : "查看全城地图" : "搜寻物资"),
      car ? car.id : n ? (returnDoor ? "door" : "hit") : dayAttack ? "hit" : o?.icon || drop?.icon || (carryingHome ? "home" : event?.icon) || (outside ? "pin" : "search"),
      !car && ((n && !returnDoor) || dayAttack) ? "SPACE" : !car && !n && o ? "E" : null,
    );
    button(
      $("nightAction"),
      needsUnload ? "回家卸车" : n
        ? baseNear()
          ? tab === "craft"
            ? "查看手记"
            : "使用工作台"
          : "返回据点"
        : baseNear()
          ? drop ? "提前入夜 · 放弃电台补给" : event ? (event.id === "unload" ? "提前入夜 · 放弃交货" : s.day === 2 ? "提前入夜 · 放弃余货" : "提前入夜 · 留下零件") : "提前开始守夜"
          : "返回当前据点",
      needsUnload ? "home" : n ? (baseNear() ? "tools" : "home") : baseNear() ? "moon" : "home",
    );
    if (s.ending) {
      button($("mainAction"), "查看生存记录", "journal");
      $("nightAction").disabled = true;
    } else $("nightAction").disabled = false;
    GameText.setText($("zoomReset"), Number(zoom.toFixed(2)) + "×");
    const label = availableSave ? "本机自动存档" : "本机存档不可用";
    if ($("saveState").dataset.text !== label) {
      GameText.setHTML($("saveState"), icon(availableSave ? "check" : "journal") + label);
      $("saveState").dataset.text = label;
    }
    $("saveState").title = GameText.text(availableSave ? "进度会自动保存在此浏览器" : "此浏览器无法写入本地存档");
    GameText.setHTML($("sound"), icon(muted ? "mute" : "sound"));
    $("sound").setAttribute("aria-label", GameText.text(muted ? "开启声音" : "关闭声音"));
    $("sound").title = GameText.text(muted ? "开启声音" : "关闭声音");
    if (!site) return;
  }
  function markerList() {
    const pr = Art.projection,
      os = sceneObjects(),
      sig = [s.place, s.base, s.recruited, H.onPost(s), os.map((o) => o.label + (o.empty ? "-" : "") + (o.resident && H.away(s.block.people[o.resident]) ? "+" : "")).join("|")].join(":");
    if (sig !== lastMarker) {
      lastMarker = sig;
      $("markers").replaceChildren(
        ...os.map((o) => {
          const el = document.createElement("button");
          el.className = "marker";
          el.dataset.obj = o.id;
          let sym = o.icon,
            label = o.label;
          if (o.type === "door") {
            const b = S.building(o.site);
            label = b.name;
            sym =
              o.site === s.base
                ? "flag"
                : o.site === "clinic"
                  ? "cross"
                  : o.site === "garage"
                    ? "tools"
                    : "home";
            if (o.site === s.base) el.classList.add("base");
          }
          if (o.type === "loot") {
            label = S.building(s.place).loot[o.index][0];
            if (o.empty) {
              el.classList.add("used");
              sym = "check";
            }
          }
          if (o.type === "bench") label = s.base === s.place ? "工作台" : "迁入此处";
          if (o.type === "npc") {
            label = "阿岚";
            el.classList.add("npc");
          }
          if (o.type === "side") {
            const owner = s.block.people[o.resident];
            const visibleAway = s.phase === "day" && H.away(owner);
            const tag = s.phase === "night" ? (owner.mode === "home" ? "守" : "返") :
              !visibleAway ? (owner.inquiry ? "门边" : "家") : H.headingHome(owner) ? "折返" : owner.inquiry ? "出·查响" : "出";
            label = H.homes[o.resident].name + " · " + tag;
            el.classList.add("side-marker");
            if (visibleAway) el.classList.add("away");
            if (visibleAway && H.headingHome(owner)) el.classList.add("returning");
          }
          if (o.type === "pile" || o.type === "shelf" || o.type === "depot") {
            label = o.type === "pile" && GameText.language()==="zh-Hans" ? o.label.replace("街木堆", "堆").replace("河边木堆", "河边堆") : o.label;
            el.classList.add("pile-marker");
            if (o.empty) el.classList.add("used");
          }
          if (o.type==="materials") {
            label=(o.owner ? "备门箱" : "旧货场料架")+(o.empty ? " · "+(H.materialCount(s.block.materialBag)===2 ? "袋满" : "空") : "");
            el.classList.add("pile-marker");
            if (o.empty) el.classList.add("used");
          }
          if (o.type === "exit") label = "出口";
          if (o.type === "event" || o.type === "salvage") el.classList.add("event");
          if (o.type === "handcart") el.classList.add("cart-marker");
          if (o.type === "pickup" || o.type === "vehicle") el.classList.add("pickup");
          if (o.type === "bolt") el.classList.add("bolt-marker");
          const keeper = o.site === s.base && H.onPost(s);
          GameText.setHTML(el, icon(sym) + label + (o.site === s.base ? (keeper ? "<small>阿岚看仓</small>" : "<small>据点</small>") : ""));
          el.title = GameText.text(o.label + (keeper ? " · 阿岚在门前看仓" : ""));
          el.setAttribute("aria-label", el.title);
          return el;
        }),
      );
    }
    const mobile = pr.w < 560;
    const defendedDoor = s.phase === "night" ? S.gate(s.base) : null;
    for (let i = 0; i < os.length; i++) {
      const o = os[i],
        el = $("markers").children[i];
      let q;
      if (o.type === "door") {
        q = pr.screen(o.x,o.y,0.89);
      } else if (o.type === "exit" && s.phase === "day" && s.sites[s.place]) {
        // Leave the doorway and its fitted hardware visible below the sign.
        q = pr.screen(2.23,5.26,1.08);
      } else
        q = pr.screen(
          o.x,
          o.y - (o.type === "loot" ? 0.26 : 0),
          o.type === "exit" ? 0.1 : o.type === "npc" ? 0.72 : o.id === "truck" ? 1.22 : 0.79,
        );
      if (defendedDoor != null &&
          ((o.type === "exit" && s.place === s.base) || (o.type === "side" && D(o,defendedDoor)<2.8)))
        q.y -= 40;
      if (o.type === "handcart") q.y += 23;
      if (o.lift) q.y -= o.lift;
      if (mobile && o.type==="materials" && o.owner) q.y -= 18;
      if (o.type === "bolt") q.y += 34;
      el.style.left = q.x + "px";
      el.style.top = q.y + "px";
      el.style.visibility =
        (o.type==="door" && o.site!==s.base && D(o,s.p)>13) ||
        q.x < (mobile ? 12 : 0) || q.x > pr.w - (mobile ? 12 : 0) || q.y < 16 || q.y > pr.h - 18
          ? "hidden"
          : "visible";
    }
  }
  function watchRows(watch) {
    return Object.entries(watch.gates).map(([id,g]) => {
      const name = id === "player" ? "你" : H.homes[id].name;
      const live = id === "player" ? s.sites[watch.base] : s.block.people[id];
      const f = watch.freight;
      const brought = id === "player" && f ? f.foot + f.cart + (f.motor || 0) : f?.neighbors ? f.neighbors[id] || 0 : "—";
      const rank=g.tier ? '<small>'+g.tier+' 级'+((g.endTier ?? live.levels?.door)>g.tier ? ' → '+(g.endTier ?? live.levels.door)+' 级' : '')+'</small>' : '';
      return '<tr><th scope="row">' + name + '</th><td>' + brought + '</td><td>' + g.hp + ' → ' + (g.endHp ?? live.hp) + rank +
        '</td><td>' + g.stock + ' → ' + (g.endStock ?? live.stock) + '</td><td>' + g.spent + '</td></tr>';
    }).join("");
  }
  function materialReceipts(day) {
    const player={}, qiao={}, man={}, lan={}, du={};
    const recipients={materialDeposit:player,materialStored:player,joeDelivery:qiao,manDelivery:man,lanDelivery:lan,guardPayHome:lan,duDelivery:du,duTruckHome:du};
    for (const e of s.block.events) {
      if (e.day!==day) continue;
      const bundle=recipients[e.kind];
      if (!bundle) continue;
      for (const [k,n] of Object.entries(e.goods || e.cargo)) if (H.materialKeys.includes(k)) bundle[k]=(bundle[k] || 0)+n;
    }
    if (![player,qiao,man,lan,du].some(H.materialCount)) return "";
    const received=bundle=>H.materialCount(bundle) ? H.materialText(bundle) : "无入仓记录";
    const theft=s.block.events.find(e=>e.kind==="manTheft" && e.day===day);
    return '<p class="guard-receipt" data-material-day="'+day+'"><strong>门料入仓</strong><br>你　'+received(player)+'<br>小满　'+received(man)+'<br>老乔　'+received(qiao)+
      '<br>阿岚　'+received(lan)+'<br>阿渡　'+received(du)+(theft ? '<br>小满从'+S.building(theft.source).name+'取走　'+H.materialText(theft.goods) : '')+'</p>';
  }
  function truckStatusHTML() {
    const deal=s.delivery,du=s.block.people.du;
    if (s.day<2 || s.phase!=="day") return "";
    if (deal.status==="hauling") return '<p class="guard-receipt" data-truck-status><strong>待卸货 · 修车铺外</strong><br>你分 '+H.payText(deal.cargo.player)+'<br>阿渡分 '+H.payText(deal.cargo.du)+'</p>';
    const waiting=deal.shedPickup,carrying=du.workshop.loadSource==="truck";
    if (!waiting && !carrying) return "";
    return '<p class="guard-receipt" data-truck-status><strong>阿渡的分货</strong>'+
      (waiting ? '<br>'+(waiting.point==="drop" ? '修车铺卸货点' : '诊所车位')+'待领　'+H.payText(waiting.cargo) : '')+
      (carrying ? '<br>正带回旧车棚　'+H.payText(H.carriedCargo(du)) : '')+'</p>';
  }
  function truckReceipts(day) {
    const lines=[];
    for (const e of s.block.events) {
      if (e.day!==day) continue;
      if (e.kind==="truckDeal") lines.push(streetClock(day,e.phase,e.seconds)+' · '+e.text);
      if (e.kind==="duTruckHome") lines.push(streetClock(day,e.phase,e.seconds)+' · 旧车棚入仓　'+H.payText(e.cargo));
    }
    return lines.length ? '<p class="guard-receipt" data-truck-day="'+day+'"><strong>补给车货单</strong><br>'+lines.join('<br>')+'</p>' : "";
  }
  function payReceipts(day) {
    const events=s.block.events.filter(e=>e.day===day && (e.kind==="guardPay" || e.kind==="guardPayHome"));
    if (!events.length && !s.block.events.some(e=>e.day===day && e.kind==="guardAssigned")) return "";
    return '<p class="guard-receipt" data-pay-day="'+day+'"><strong>看仓报酬</strong>'+
      (events.length ? events.map(e=>'<br>'+streetClock(day,e.phase,e.seconds)+' · '+(e.kind==="guardPay" ?
        '在'+S.building(e.site).name+'交付 '+H.payName(e.item)+' ×1' : '诊所入仓 '+H.payText(e.cargo))).join("") : ' · 当班未收报酬')+'</p>';
  }
  function woodRaidReceipt(day) {
    const site=s.block.people.du.woodRaidSite;
    if (!site || day!==3) return "";
    const steps=s.block.events.filter(e=>e.day===day && e.owner==="du" &&
      (e.kind==="duWoodRaid" || e.kind==="duTheft" || e.kind==="raidStopped" || (e.kind==="duDelivery" && e.source===site)));
    return steps.length ? '<p class="guard-receipt" data-wood-raid><strong>旧车棚找料记录</strong>'+
      steps.map(e=>'<br>'+streetClock(day,e.phase,e.seconds)+' · '+e.text).join("")+'</p>' : "";
  }
  function watchTable(watch) {
    const f = watch.freight;
    const stops=new Set(s.block.events.filter(e=>e.day===watch.day && e.kind==="raidStopped" && e.reason==="lan").map(e=>e.owner));
    if (watch.guardStopped) stops.add(watch.guardStopped);
    return '<table class="watch-table"><caption>第' + words[watch.day] + '夜 · ' +
      (watch.closed ? "结算" : "守夜中") + '</caption><thead><tr><th>住户</th><th>入仓撑木</th><th>门耐久</th><th>仓内撑木</th><th>挡门次数</th></tr></thead><tbody>' +
      watchRows(watch) + '</tbody></table>' + truckReceipts(watch.day) + woodRaidReceipt(watch.day) + materialReceipts(watch.day) + payReceipts(watch.day) +
      (f ? '<p class="guard-receipt">' + (f.partial ? "从本次读档起" : "白天") + '无人看仓 ' + f.vacant.toFixed(1) +
        ' 秒 · 徒手入仓 ' + f.foot + ' 根 · 手推车 ' + f.cart + ' 根' +
        (f.motor ? ' · 汽车 '+f.motor+' 根' : '') + (f.part ? ' · 缓冲器' + (f.part === "foot" ? "徒手送达" : "同车送达") : '') + '。</p>' : '') + (stops.size ?
        '<p class="guard-receipt">白天看仓 · 阿岚在门前拦下' + [...stops].map(id=>H.homes[id].name).join("、") + '。</p>' : '');
  }
  function watchRecordLabel() {
    const nights = s.block.history.filter(watch => watch.closed).length;
    return nights ? "翻看五家" + words[nights] + "夜记录" : "查看五家动向";
  }
  function streetClock(day,phase,seconds) {
    const night=phase==="night", fraction=Math.min(1,seconds/(night ? S.nights[day-1] : S.daySeconds));
    const minutes=5*Math.floor(((night ? 1140 : 480)+(night ? 780 : 660)*fraction)/5)%1440;
    return String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");
  }
  function doorLedger() {
    const b=s.block;
    const boxes=["du","lan","man","qiao"].map(id=>{
      const a=b.people[id],w=a.workshop,need=H.missing(a);
      const status=w.job ? "在装 "+w.job.tier+" 级门，余 "+Math.ceil(w.job.left)+" 秒" :
        a.levels.door===5 ? "门已满级" : "升 "+(a.levels.door+1)+" 级"+(H.materialCount(need) ? "还缺 "+H.materialText(need) : "的材料已齐");
      return '<h3 class="dir-heading">'+H.homes[id].name+'的备门箱</h3><p>仓内　'+H.materialText(w.stock)+'<br>'+status+
        (a.payFrom ? '<br>随身报酬　'+H.payText(H.payCargo(a)) : w.loadSource==="truck" ? '<br>随身分货　'+H.payText(H.carriedCargo(a)) : H.materialCount(w.load) ? '<br>返程带着　'+H.materialText(w.load) : '')+'</p>';
    }).join("");
    const events=b.events.filter(e=>e.kind==="door");
    return boxes+(events.length ? '<h3 class="dir-heading">街坊装门记录</h3><ul class="log">'+events.map(e=>'<li>第'+words[e.day]+'天 '+streetClock(e.day,e.phase,e.seconds)+' · '+e.text+'</li>').join("")+'</ul>' : '');
  }
  function householdLedger() {
    const b = s.block;
    const rows = Object.entries(H.homes).map(([id,h]) => {
      const a = b.people[id], where = !s.ending && s.phase === "night" && a.mode === "home" ? "守自家门" : H.activity(a);
      return '<tr><th scope="row">' + h.name + '<small>' + h.room + '</small></th><td>' + where +
        (a.pack ? ' · 扛 ' + a.pack : '') + '</td><td>' + a.stock + '</td><td>' + a.hp + (a.levels ? '<small>'+a.levels.door+' 级</small>' : '')+'</td></tr>';
    }).join("");
    const nights=b.history.slice().reverse().map((watch,i)=>'<details '+(i===0?'open':'')+'><summary>第'+words[watch.day]+
      '夜 <span>'+(watch.closed?"结算":"守夜中")+'</span></summary><div>'+watchTable(watch)+'</div></details>').join("");
    return '<section class="utility-screen ledger-screen"><header class="utility-head"><small class="modal-over">西岸街区</small><h2 id="dialogTitle">五家动向</h2></header>'+
      '<table class="watch-table ledger-residents"><thead><tr><th>住户</th><th>动向</th><th>仓木</th><th>门耐久</th></tr></thead><tbody><tr><th>你<small>' +
      S.building(s.base).name + '</small></th><td>' + (H.guarded(s) ? '在家' : '外出') +
      (b.haul ? ' · 扛 ' + b.haul : '') + '</td><td>' + s.sites[s.base].stock + '</td><td>' + s.sites[s.base].hp +
      '<small>'+s.sites[s.base].levels.door+' 级</small></td></tr>' + rows + '</tbody></table>'+
      '<div class="guide-chapters ledger-chapters">'+nights+
      '<details><summary>备门箱和升门记录</summary><div>'+doorLedger()+'<p>公共木堆每捆最多 2 根，私仓每趟最多 3 根。进自家门即入仓，每根可挡一次普通撞门。</p></div></details>'+
      (s.phase==="day" ? woodRaidReceipt(s.day) : "") +
      (b.events.length ? '<details><summary>近期街坊动向</summary><div><ul class="log">' + b.events.slice(-6).reverse().map(e => '<li>第' + words[e.day] + '天 · ' + e.text + '</li>').join("") + '</ul></div></details>' : '') +
      '</div>'+(s.ending ? '' : '<button class="secondary" data-modal="places">前往街区地点</button>') +
      (s.ending ? '<button class="primary" data-modal="back">'+modalBackLabel()+'</button>' :
        '<button class="primary" data-modal="close">回到街区</button>')+'</section>';
  }
  function modalHelp() {
    const keys = [["WASD / 方向键","移动"],["E","互动"],["Space","挥击"],["Q","点响罐"],["F","射箭"],["M","地图"],["Esc","暂停"]];
    const chapters = [
      ['昼夜与存档',
        '每晚坚持到 08:00。守过第三夜即可生还。离开页面时进度自动保存在此浏览器。'],
      ['沿街探索',
        '点击地面移动。点建筑或长按地面可打开地点菜单并加标记。地图会默认收藏当前基地，选中收藏可查看路线并沿路前往。河道从桥上通过。'],
      ['驾驶与装货',
        '城市地图标有小轿车、旧皮卡、货车和加油站。点车可查看油耗、油箱和货位。小轿车和货车加油即可开，旧皮卡先装电瓶，备件在东街修车铺内。',
        '白天的车声会惊动感染者。开车时可切换低噪慢行。消音器可在工作台制作，停车后在修车铺或修理厂门外安装。',
        '开车点公共木堆可以装撑木。城市地图也标出外围货仓，前往院外备料处，可以按剩余货位挑木料、废铁和机件。回家卸车后，撑木入仓，门料进工作台旁的门料箱。',
        '每份门料和每根撑木各占 1 个货位，缓冲器占 2 个。半路油尽时，货留在车上，可以带油回来，也可以用料袋分批取走。'],
      ['据点与街坊',
        '阿岚在家时，带一份罐头到诊所与她结成守望队。白天可在手记里请她看仓，她走到你家门前才能拦人。回到据点可从仓里给她撑木或门料，每趟合计两件。她交班后亲自运回诊所，撑木留作守门，门料攒齐才开工。在其他建筑的旗标处可以搬家，原仓的撑木和箱里的门料留在原址。四位邻居也会自己出门，手上扛的撑木回家才入仓。'],
      ['撑木、门料与侧仓',
        '点木堆捆公共撑木，或等门牌变成「出」，点侧门走进私仓。点仓架取货，再从出口离开。你外出时邻居也可能翻你的仓，及时回家可以赶走对方。每根入仓撑木挡一次普通撞门。旧货场每天清晨到一批门料。老乔、小满和空班的阿岚会按下一扇门的配方找料，回自家备门箱交货才能装门。第二天小满也会翻你家的门料箱，每趟最多带两件。你或阿岚守在门前可以拦住她。随身背包里的材料跟人走，在家可以存取，工作台先用箱里的材料。你也可以去料架，或趁屋主走远去各户备门箱挑料。料袋每趟装两件。点料架或备门箱可挑选数量，选好后花 3.5 秒装袋，回到自家门内入仓。站在箱边按 E 可以直接取现货。修车铺一带的东库货签会注明箱内库存、运回的材料和屋主是否折返。'],
      ['货车、电台与缓冲器',
        '第二天 14:00 前可在诊所门前接货，11:00 前车上货更多。帮忙卸货后，阿渡会把自己的份额分趟带回旧车棚。撑木挡门，木料和废铁用来升门。截货会引来两名搬运工。第三天旧车棚升门若只差一份木料，阿渡会趁你外出翻门料箱，出门前可请阿岚看仓。第三天去旧公寓外找检修钥匙，在修车铺拆件，带回据点装门撑。',
        '第二、三天可从据点电台约一箱急救包或护板。街上交接限时，随身急救包跟人走，备用护板带进据点后留在门口。'],
      ['随身装备与制造',
        '旧公寓和诊所的食物柜各有一个响罐。白天上街按 Q 或点响罐，再点圈内空地，可引开普通感染者 12 秒。附近的街坊会走到落点查看，再走回原处。侧门门牌亮起后可以进入。看到「折返」时点出口，屋主到门边会收回这次从侧仓拿的东西。',
        '工作台能制作一把轻弩，配两支箭。按 F 或点轻弩可射击同一场景中最近、没有遮挡的感染者。初级轻弩换箭要 2.4 秒，点落箭处或「拾箭」能把箭捡回来。搬大件时先装车再用弩。',
        '在据点的改造台选择门、墙、窗、守夜灯、武器或绷带，可查看五个等级的图样、材料和效果。维修工具箱里能搜到机件，第二天的诊所周转箱和第三天的车间备品箱另有材料。随身绷带可以直接包扎，高级绷带会用掉一份前一级成品。排入配方后仍可离开或守门。天黑后在门内外按住空格，或连续点击挥击守门。'],
    ];
    return '<section class="utility-screen guide-screen"><header class="utility-head"><small class="modal-over">西岸街区</small>'+
      '<h2 id="dialogTitle">生存指南</h2></header>'+
      '<p class="guide-touch">点击地面移动，点击门牌或柜子会自动走过去互动。也可以用 WASD 或方向键移动，E 互动。</p><dl class="guide-keys" aria-label="键盘操作">'+
      keys.map(([key, label])=>'<div><dt><kbd>'+key+'</kbd></dt><dd>'+label+'</dd></div>').join("")+'</dl>'+
      '<div class="guide-chapters">'+chapters.map(([label,...text], i)=>'<details name="guide-topic" '+(i===0?"open":"")+
        '><summary>'+label+'</summary><div>'+text.map(t=>'<p>'+t+'</p>').join("")+'</div></details>').join("")+'</div>'+
      '<div class="result-actions"><button class="primary" data-modal="back">'+modalBackLabel()+'</button>'+
      '<button class="secondary" data-modal="credits">作品署名</button></div></section>';
  }
  function motionLabel() {
    return document.documentElement.dataset.motion === "reduce" ? "已减少动效" :
      Art.motionReduced() ? "已随系统减少动效" : "已随系统开启动效";
  }
  function choice(name, value, label, selected) {
    return '<label><input type="radio" name="'+name+'" value="'+value+'"'+(selected?' checked':'')+'><span>'+label+'</span></label>';
  }
  function settingsHTML() {
    const reduce=document.documentElement.dataset.motion==="reduce";
    return '<section class="utility-screen"><header class="utility-head"><small class="modal-over">本机偏好</small><h2 id="dialogTitle">游戏设置</h2></header>'+
      '<fieldset class="settings-row"><legend>'+icon("journal")+'语言</legend><div class="settings-choices" translate="no">'+
      choice("gameLanguage","en","English",GameText.language()==="en")+choice("gameLanguage","zh-Hans","简体中文",GameText.language()==="zh-Hans")+'</div></fieldset>'+
      '<fieldset class="settings-row"><legend>'+icon("sound")+'声音</legend>'+
      '<p id="soundHelp">控制街区音效与守夜提示音。</p><div class="settings-choices" aria-describedby="soundHelp">'+
      choice("gameSound","on","开启",!muted)+choice("gameSound","off","停用音效",muted)+'</div></fieldset>'+
      '<fieldset class="settings-row"><legend>'+icon("sun")+'画面动效</legend>'+
      '<p id="motionHelp">可缩短开场，减少转场和战斗画面的动态效果。</p><div class="settings-choices" aria-describedby="motionHelp">'+
      choice("gameMotion","system","跟随系统",!reduce)+choice("gameMotion","reduce","减少动效",reduce)+'</div>'+
      '<span id="motionStatus" role="status">'+motionLabel()+'</span></fieldset>'+
      '<div class="result-actions"><button class="primary" data-modal="back">'+modalBackLabel()+'</button>'+
      '<button class="secondary" data-modal="credits">作品署名</button></div></section>';
  }
  function pauseHTML() {
    const site=s.sites[s.base], when=streetClock(s.day,s.phase,s.elapsed);
    const recent=s.journal.slice(0,4);
    return '<section class="utility-screen"><header class="utility-head pause-head"><div><small class="modal-over">'+dayNames[s.day]+
      ' · '+(s.phase==="night"?"守夜":"白昼")+'</small><h2 id="dialogTitle">已暂停</h2></div>'+
      '<span class="pause-clock">'+icon("clock")+when+'</span></header>'+
      '<dl class="pause-summary"><div><dt>当前据点</dt><dd>'+S.building(s.base).name+'</dd></div><div><dt>门耐久</dt><dd>'+
      Math.ceil(site.hp)+'/'+site.max+'</dd></div><div><dt>体力</dt><dd>'+Math.ceil(s.p.hp)+'/100</dd></div></dl>'+
      '<button class="primary resume-action" data-modal="close">继续生存'+icon("arrow")+'</button>'+
      '<div class="result-actions"><button class="secondary" data-modal="settings">游戏设置</button>'+
      '<button class="secondary" data-modal="help">生存指南</button></div>'+
      (recent.length ? '<div class="guide-chapters pause-journal"><details><summary>近期行动</summary><div><ul class="log">'+
        recent.map(line=>'<li>'+line+'</li>').join("")+'</ul></div></details></div>' : "")+
      '<div class="result-links"><button data-modal="menu">返回主界面</button><button data-modal="restart">重新开始</button></div></section>';
  }
  function restartHTML() {
    return '<section class="utility-screen"><header class="utility-head"><small class="modal-over">重开确认</small>'+
      '<h2 id="dialogTitle">重新开始这三天？</h2></header><p>重新开局会替换当前的本机存档。</p>'+
      '<div class="restart-save">'+icon("journal")+'<div><strong>'+S.building(s.base).name+'</strong><small>'+dayNames[s.day]+' · '+
      streetClock(s.day,s.phase,s.elapsed)+'</small></div></div>'+
      '<div class="result-actions"><button class="primary" data-modal="back">保留本局</button>'+
      '<button class="secondary restart-confirm" data-modal="fresh">从第一天开始</button></div></section>';
  }
  function creditsHTML() {
    return '<section class="utility-screen"><header class="utility-head"><small class="modal-over">余烬街</small><h2 id="dialogTitle">作品署名</h2></header>'+
      '<section class="credit-item">'+icon("home")+'<div><h3>街景模型</h3><p>小屋、手推车、长椅、路灯、木箱与部分家具，来自 Sandro Maglione（typeonce.games）为 Inkline Town 创作的模型，在《余烬街》中转绘为等距图像。</p>'+
      '<div class="credit-links"><a target="_blank" rel="noopener" href="assets/LICENSE-Inkline-Town.txt">Apache 2.0 许可证</a>'+
      '<a target="_blank" rel="noopener" href="assets/NOTICE-Inkline-Town.txt">原作署名</a></div></div></section>'+
      '<section class="credit-item">'+icon("sound")+'<div><h3>守夜拟音</h3><p>使用 rubberduck 与 qubodup 的 CC0 声音素材。</p></div></section>'+
      '<button class="primary" data-modal="back">'+modalBackLabel()+'</button></section>';
  }
  function gameOverHTML() {
    const night=s.phase==="night";
    const date=night ? "第"+words[s.day]+"夜" : dayNames[s.day];
    const title=night ? "这次守夜结束了" : "这次生存结束了";
    const story=s.ending==="hurt" ? "你的体力耗尽了。" : "感染者突破了据点最后的防线。";
    return '<article class="gameover-screen"><div class="gameover-art" aria-hidden="true"><img src="'+$("frontNight").getAttribute("src")+'" alt=""></div>'+
      '<div class="gameover-copy"><span class="gameover-kicker">'+icon("moon")+'GAME OVER</span>'+
      '<h2 id="dialogTitle">'+title+'</h2><p class="gameover-when">'+date+' · '+streetClock(s.day,s.phase,s.elapsed)+'</p>'+
      '<p class="gameover-reason">'+story+'</p><dl class="gameover-facts"><div><dt>最后的据点</dt><dd>'+S.building(s.base).name+
      '</dd></div><div><dt>已守过</dt><dd>'+s.survived+' 夜</dd></div></dl>'+
      '<div class="result-actions"><button class="primary" data-modal="fresh">再试一次'+icon("arrow")+'</button>'+
      '<button class="secondary" data-modal="settlement">查看本局结算</button></div>'+
      '<div class="result-links"><button data-modal="ledger">'+watchRecordLabel()+'</button><button data-modal="menu">返回主界面</button></div></div></article>';
  }
  function endingHTML() {
    const art=$("frontDay").getAttribute("src");
    const story=s.recruited ? "晨光越过街角，阿岚从诊所门前向你招手。" : "晨光越过街角，你推开了据点的门。";
    return '<div class="ending-screen dawn"><div class="ending-copy"><small class="modal-over">第三夜 · 08:00</small>'+
      '<h2 id="dialogTitle">第三夜，天亮了</h2><p>'+story+'</p>'+
      '<div class="result-actions"><button class="primary" data-modal="settlement">查看本局结算'+icon("arrow")+'</button>'+
      '<button class="secondary" data-modal="fresh">再走进这条街</button></div>'+
      '<div class="result-links"><button data-modal="ledger">'+watchRecordLabel()+'</button><button data-modal="menu">返回主界面</button></div></div>'+
      '<div class="ending-scene" aria-hidden="true"><img src="'+art+'" alt=""></div></div>';
  }
  function settlementHTML() {
    const won=s.ending==="won", site=s.sites[s.base], place=S.building(s.base).name;
    const stats=[["守过的夜晚",s.survived+" / "+S.nights.length],["击退感染者",s.foeCount],["搜过容器",s.scavenged],["完成制作",s.crafted]];
    const meters=[["体力",Math.ceil(s.p.hp),100],["门耐久",Math.ceil(site.hp),site.max]];
    const watch=s.block.history.filter(w=>w.closed);
    const notes=[];
    if (s.recruited) notes.push("与阿岚结成守望队");
    if (s.moves) notes.push("搬家 "+s.moves+" 次");
    if (s.field.thrown || s.field.shots) notes.push("投出 "+s.field.thrown+" 个响罐，射出 "+s.field.shots+" 箭，拾回 "+s.field.recovered+" 支");
    if (s.delivery.repairUsed) notes.push("老乔的备料补回 "+s.delivery.repairUsed+" 点门耐久");
    if (s.delivery.status==="seized") notes.push("第二天截下补给车上的余货");
    const brace=Object.values(s.sites).reduce((sum,p)=>sum+(p.braceAbsorbed||0),0);
    if (brace) notes.push("液压门撑挡下 "+brace+" 点重击");
    if (s.aid.hitsBlocked) notes.push("备用护板挡下 "+s.aid.hitsBlocked+" 次普通撞门");
    if (s.aid.kitsUsed) notes.push("随身急救包恢复 "+s.aid.kitsUsed*S.radio.heal+" 点体力");
    return '<section class="settlement-screen"><header class="settlement-head"><div><small class="modal-over">'+place+'</small>'+
      '<h2 id="dialogTitle">本局结算</h2></div><span class="settlement-outcome '+(won?"has-won":"has-lost")+'">'+
      icon(won?"sun":"moon")+(won?"生还":s.ending==="hurt"?"体力耗尽":"防线失守")+'</span></header>'+
      '<dl class="settlement-stats">'+stats.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join("")+'</dl>'+
      '<div class="settlement-meters">'+meters.map(([label,value,max])=>'<div><span>'+label+' <b>'+value+' / '+max+'</b></span>'+
        '<progress aria-label="'+label+'" value="'+value+'" max="'+max+'"></progress></div>').join("")+'</div>'+
      (watch.length ? '<table class="watch-table settlement-watches"><caption>据点守夜记录</caption><thead><tr><th>夜晚</th><th>据点</th><th>门耐久</th><th>撑木挡击</th></tr></thead><tbody>'+
        watch.map(w=>{const gate=w.gates.player;return '<tr><th scope="row">第'+words[w.day]+'夜</th><td>'+S.building(w.base).name+
          '</td><td>'+gate.hp+' → '+gate.endHp+'</td><td>'+gate.spent+' 次</td></tr>';}).join("")+'</tbody></table>' : "")+
      (notes.length ? '<ul class="settlement-notes">'+notes.map(note=>'<li>'+note+'</li>').join("")+'</ul>' : "")+
      '<div class="result-actions"><button class="secondary" data-modal="ledger">'+watchRecordLabel()+'</button>'+
      '<button class="primary" data-modal="fresh">再走进这条街</button></div>'+
      '<div class="result-links"><button data-modal="back">'+modalBackLabel()+'</button><button data-modal="menu">返回主界面</button></div></section>';
  }
  function modalBackLabel() {
    const names = {pause:"暂停菜单", help:"生存指南", settings:"游戏设置", settlement:"结算", ending:"结局", gameover:"失败页"};
    const previous = names[modalParents.at(-1)] || (frontView ? "主界面" : "游戏");
    return "返回" + previous;
  }
  let atlasView=null;
  const escapeHTML=value=>String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  function pinForm(name,editing) {
    return '<form id="mapPinForm"><label for="mapPinName">标记名称</label><div><input id="mapPinName" maxlength="24" autocomplete="off" '+
      (editing ? 'value="'+escapeHTML(name)+'"' : 'placeholder="'+escapeHTML(name)+'"')+
      '><button type="submit">'+(editing?"改名":"加标记")+'</button></div></form>';
  }
  function locationHTML() {
    const p=placeContext;
    const description=[p.area!==p.title ? p.area : "",p.base ? "当前基地 · 已收藏" : p.site || p.indoors ? "标记建筑入口" : "地面位置"].filter(Boolean).join(" · ");
    return '<section class="location-sheet"><h2 id="dialogTitle">'+escapeHTML(p.title)+'</h2>'+
      '<p class="location-description">'+escapeHTML(description)+'</p>'+
      (p.site ? '<button class="primary" data-location="enter">'+icon("door")+'进入建筑</button>' : '')+
      (p.base ? '' : pinForm(p.name,p.saved))+
      '<button class="secondary" data-location="walk">'+icon("arrow")+(p.site || p.indoors ? "前往门口" : "沿路前往")+'</button></section>';
  }
  function vehicleHTML() {
    const state=V.status(s,V.get(s,selectedVehicle));
    return '<section class="location-sheet vehicle-sheet"><h2 id="dialogTitle">'+state.name+'</h2>'+
      '<div class="vehicle-stats"><span>'+icon("fuel")+'油箱 <strong>'+state.oil+' / '+state.tank+' L</strong></span>'+
      '<span>'+icon("toolkit")+'车况 <strong>'+state.condition+' / 100</strong></span>'+
      '<span>'+icon("fuel")+'每 10 地图单位 <strong>'+state.rate+' L</strong></span>'+
      '<span>'+icon("wood")+'载货 <strong>'+state.count+' / '+state.capacity+'</strong></span></div>'+
      '<p class="location-description">'+(state.muffler ? '已装消音器' : '原装排气')+' · 常速车声传到 '+state.noise+' 格</p>'+
      (state.count ? '<p class="location-description">'+state.cargo+'</p>' : '')+
      '<p class="location-description">随身汽油 '+state.fuel+' L · 备用电瓶 '+state.battery+' · 维修箱 '+state.kits+
      (state.mufflers ? ' · 消音器 '+state.mufflers : '')+'</p>'+
      (!state.ready ? '<p class="location-description">东街修车铺里有维修备件箱。</p>' : '')+
      (state.driving ? '<button class="primary" data-vehicle="park">停车下车</button>' :
        '<div class="vehicle-actions">'+state.actions.map(a=>'<button data-vehicle="'+a.id+'" class="'+
          (a.id==="board" ? "primary" : "secondary")+'" '+(a.blocked ? "disabled" : "")+
          '>'+icon(a.icon)+'<span>'+a.label+(a.blocked || a.seconds ? '<small>'+
          (a.blocked || a.seconds+" 秒")+'</small>' : '')+'</span></button>').join("")+'</div>')+'</section>';
  }
  function cityHTML() {
    return '<section class="city-sheet"><h2 id="dialogTitle">城市地图</h2><div class="city-layout"><div class="city-chart">'+
      '<canvas id="cityAtlas" role="img" aria-label="城市路网、当前位置和标记"></canvas><div class="city-north" aria-hidden="true">↑ 北</div>'+
      '<div class="city-tools" aria-label="地图控制">'+
      '<button data-map="locate" title="选中当前位置">'+icon("pin")+'定位</button><button data-map="home">据点</button><button data-map="fit">全城</button>'+
      '<button data-map="smaller" aria-label="缩小地图">−</button><button data-map="larger" aria-label="放大地图">+</button></div>'+
      '<div class="city-map-key"><span><i></i>当前位置</span><span><i></i>据点</span><span><i></i>标记</span>'+
      '<span><i class="fuel-key"></i>加油站</span><span><i class="pickup-key"></i>载具</span><span><i class="depot-key"></i>货仓</span></div></div>'+
      '<aside class="city-inspector"><div id="mapPicker"></div><p id="mapMessage" class="city-note" role="status"></p>'+
      '<h3>收藏地点</h3><div id="mapPins" class="city-pins"></div>'+
      '<h3 class="city-services-title">附近货仓</h3><div id="mapDepots" class="city-pins"></div>'+
      '<h3 class="city-services-title">载具</h3><div id="mapVehicles" class="city-pins"></div>'+
      '<h3 class="city-services-title">附近加油站</h3><div id="mapServices" class="city-pins"></div>'+
      '<button class="secondary city-directory" data-modal="places">'+icon("pin")+'街上地点</button></aside></div></section>';
  }
  function redrawAtlas() {
    const chart=$("cityAtlas");
    if (!chart || !atlasView) return;
    const area=City.atlas(s.citySeed);
    if (atlasView.frameZoom && atlasView.state.bounds) {
      const frame=Art.frameAtlas(chart,area,atlasView.state.bounds,atlasView.frameZoom);
      centerAtlas(frame,frame.zoom);
    }
    atlasView.transform=Art.drawAtlas(chart,area,atlasView.state,atlasView);
  }
  function refreshMap(frameZoom) {
    const state=mapState(), p=state.selected, editing=userPin(p);
    atlasView.state=state;
    if (frameZoom) {
      atlasView.frameZoom=state.bounds ? frameZoom : null;
      if (!state.bounds) centerAtlas(p,frameZoom);
    }
    const info=state.seconds==null ? "无法步行到达" : state.seconds ?
      (state.driving ? state.driveShort ? "驾车转步行约 " : "驾车约 " : state.pushing ? "推车约 " : "步行约 ")+
      state.seconds+" 秒"+(state.indoors ? " · 先出门" : "") : "当前位置";
    const timing=p.blocked ? "" : '<div class="city-route-summary">'+
      '<small>'+escapeHTML(p.area===p.name ? info : p.area+" · "+info)+'</small>'+
      (state.bounds ? '<button type="button" class="city-fit-route" data-map="route">看全路线</button>' : "")+'</div>';
    const walkDisabled=state.seconds==null || (!state.seconds && !state.indoors);
    const door=state.homeAction ? '<button class="primary" data-map="return">'+icon("home")+state.homeAction+'</button>' : "";
    const walk=state.homeAction && walkDisabled ? "" :
      '<button class="'+(state.homeAction ? 'secondary' : 'primary')+'" data-map="go" '+(walkDisabled ? "disabled" : "")+'>'+
      icon("arrow")+(state.homeAction ? "前往门口" : "沿路前往")+'</button>';
    GameText.setHTML($("mapPicker"), '<div class="city-picked"><strong'+(editing?' translate="no"':'')+'>'+escapeHTML(p.name)+'</strong>'+timing+'</div>'+
      (state.fuelMessage ? '<p class="city-fuel-note">'+state.fuelMessage+'</p>' : "")+
      (state.depotMessage ? '<p class="city-fuel-note">'+state.depotMessage+'</p>' : "")+
      (state.duskMessage ? '<p class="city-dusk">'+state.duskMessage+'</p>' : "")+
      (p.blocked ? "" : '<div class="city-travel">'+door+walk+'</div>'+
        (p.id==="home" ? "" : pinForm(p.name,editing)))+
      '<div class="city-pin-actions">'+(editing?'<button data-map="remove">移除标记</button>':'')+
      (state.active?'<button data-map="stop">停止导航</button>':'')+'</div>');
    const pins=$("mapPins"), scroll=pins.querySelector(".city-saved-pins")?.scrollTop || 0;
    GameText.setHTML(pins, '<button type="button" data-pin="home" aria-pressed="'+(p.id==="home")+'">'+icon("home")+
      '<span>'+escapeHTML(state.baseName)+'</span><small>当前基地</small></button><div class="city-saved-pins">'+state.pins.map(pin=>
      '<button type="button" data-pin="'+pin.id+'" aria-pressed="'+(p.id===pin.id)+'">'+icon("flag")+
      '<span translate="no">'+escapeHTML(pin.name)+'</span></button>').join("")+'</div>');
    pins.querySelector(".city-saved-pins").scrollTop=scroll;
    const stations=[...state.stations].sort((a,b)=>D(a,state.position)-D(b,state.position)).slice(0,2);
    GameText.setHTML($("mapServices"), stations.map(o=>'<button type="button" data-service="'+o.id+'">'+icon("fuel")+
      '<span>'+escapeHTML(o.name)+'</span><small>'+(o.available ? o.stock+" L" : "已空")+'</small></button>').join(""));
    const depot=state.depots.filter(o=>o.count>0).sort((a,b)=>D(a,state.position)-D(b,state.position))[0];
    GameText.setHTML($("mapDepots"), depot ? '<button type="button" data-service="'+depot.id+'">'+icon("crate")+
      '<span>'+escapeHTML(depot.name)+'</span><small>'+depot.count+' 件</small></button>' : '<small>已取完</small>');
    GameText.setHTML($("mapVehicles"), state.vehicles.map(o=>'<button type="button" data-service="'+o.id+'">'+icon(o.id)+
      '<span>'+o.name+'</span><small>'+o.oil+' L · '+o.count+'/'+o.capacity+'</small></button>').join(""));
    GameText.setText($("mapMessage"), state.message);
    redrawAtlas();
  }
  function centerAtlas(point, zoom=atlasView.zoom) {
    Object.assign(atlasView,{x:point.x,y:point.y,zoom});
  }
  function bindAtlas() {
    openMap();
    atlasView={x:mapSelection.x,y:mapSelection.y,zoom:2.5};
    const chart=$("cityAtlas");
    let drag=null;
    chart.addEventListener("pointerdown", e=> {
      if (e.button!==0 || !atlasView.transform) return;
      drag={id:e.pointerId,startX:e.clientX,startY:e.clientY,x:atlasView.x,y:atlasView.y,moved:false};
      chart.setPointerCapture(e.pointerId);
    });
    chart.addEventListener("pointermove",e=> {
      if (drag?.id!==e.pointerId) return;
      const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;
      if (Math.hypot(dx,dy)>5) drag.moved=true;
      if (!drag.moved) return;
      atlasView.frameZoom=null;
      const scale=atlasView.transform.scale;
      centerAtlas({x:drag.x-dx/scale,y:drag.y-dy/scale});
      redrawAtlas();
    });
    chart.addEventListener("pointerup",e=> {
      if (drag?.id!==e.pointerId) return;
      const tap=!drag.moved;
      drag=null;
      if (!tap) return;
      const rect=chart.getBoundingClientRect(), tr=atlasView.transform;
      const x=e.clientX-rect.left,y=e.clientY-rect.top;
      atlasView.frameZoom=null;
      selectMap({x:(x-tr.x)/tr.scale,y:(y-tr.y)/tr.scale},tr.scale);
      refreshMap();
    });
    chart.addEventListener("pointercancel",()=>drag=null);
    chart.addEventListener("wheel",e=> {
      e.preventDefault();
      atlasView.frameZoom=null;
      atlasView.zoom=Math.max(0.6,Math.min(8,atlasView.zoom*(e.deltaY<0?1.16:0.86)));
      redrawAtlas();
    },{passive:false});
    refreshMap(2.5);
  }
  function open(kind, nested = false) {
    if (kind === "ending" && s.ending !== "won") kind = "gameover";
    if (nested && modalKind) modalParents.push(modalKind);
    aimingTin = false;
    modalKind = kind;
    paused = true;
    keys.clear();
    moving = false;
    if (native) return;
    let html = "";
    if (kind === "help") html=modalHelp();
    if (kind === "settings") html=settingsHTML();
    if (kind === "catalog") html = catalogHTML();
    if (kind === "ledger") html = householdLedger();
    if (kind === "city") html = cityHTML();
    if (kind === "location") html = locationHTML();
    if (kind === "vehicle") html = vehicleHTML();
    if (kind === "radio") {
      const site = s.sites[s.base], seconds = Math.ceil(Math.min(S.radio.window, S.daySeconds - s.elapsed));
      const joe = s.day === 2 && s.delivery.status === "shared" ? " · 老乔已留补门备料" : "";
      html = '<small class="modal-over">街区互助台</small><h2 id="dialogTitle">今天去哪儿取货？</h2>' +
        '<p class="radio-reading">体力 <b>' + s.p.hp + '/100</b>　门板 <b>' + site.hp + '/' + site.max + '</b>' + joe + '</p>' +
        (site.hp === 0 ? '<p>入口已破，先修好门板，备用护板才能挡住撞门。</p>' : '') +
        (s.aid.kits || site.panelHits ? '<p>随身急救包 ' + s.aid.kits + ' 份 · 已挂护板可挡 ' + site.panelHits + ' 次</p>' : '') +
        '<p>“今天给你们留一箱。报个地点，我们等 ' + seconds + ' 秒。”</p>' +
        '<button class="radio-choice" data-radio="fieldKit">' + icon("med") +
        '<span><strong>诊所西巷 · 随身急救包</strong><small>体力降到 60 或以下时自动恢复 24 点，用一次。</small></span></button>' +
        '<button class="radio-choice" data-radio="gatePanel">' + icon("board") +
        '<span><strong>修车铺东口 · 备用护板</strong><small>扛回当前据点，可挡 ' + Gear.panelHits[Math.max(1,site.levels.panel)-1] + ' 次普通撞门。重躯仍能直接砸门。</small></span></button>' +
        '<p>有一名感染者跟着交接队。在街上开箱要 4 秒，留到天黑的感染者会来攻门。</p>' +
        '<button class="secondary" data-modal="close">稍后联络</button>';
    }
    if (kind === "supply") {
      const lot=S.supplyManifest(s.elapsed),shared=H.truckChoiceBlocked(s,true),seized=H.truckChoiceBlocked(s,false);
      html = '<small class="modal-over">诊所门前 · 搬运工</small><h2 id="dialogTitle">老乔的补给车</h2>' +
        '<p>老乔说：“给一份罐头，帮我们把箱子送到修车铺。空车借你用到第三夜，今晚再给你留 20 点补门备料。”</p>' +
        '<p>车上余货　'+H.payText(lot.total)+'<br>卸货给你　'+H.payText(lot.player)+'<br>阿渡带回旧车棚　'+H.payText(lot.du)+'</p>'+
        '<p>14:00 前卸完，分货才到手。卸货用 5 秒。截走整批余货，两位搬运工会追来。</p>'+
        '<button class="primary" data-modal="share" '+(shared?'disabled':'')+'>帮忙卸货借车 · '+(shared || '付罐头 ×1')+'</button>'+
        '<button class="secondary" data-modal="seize" '+(seized?'disabled':'')+'>截走余货 · '+(seized || '拿整批')+'</button>'+
        '<button class="secondary" data-modal="close">先离开</button>';
    }
    if (kind === "pause") html=pauseHTML();
    if (kind === "restart") html=restartHTML();
    if (kind === "recruit")
      html =
        '<small class="modal-over">SURVIVOR · MEDIC</small><h2 id="dialogTitle">阿岚</h2><p>“诊所后屋是我的家。分我一份罐头吧。你出门搜东西的时候可以叫我看仓，晚上我得回来守诊所。”</p><button class="primary" data-modal="join" ' +
        (s.bag.food < 1 ? "disabled" : "") +
        '>分享罐头 ×1，结成守望队</button><button class="secondary" data-modal="close">稍后再谈</button>';
    if (kind === "move") {
      const dest = S.building(s.place),
        site = s.sites[s.place];
      html =
        '<small class="modal-over">NEW SHELTER</small><h2 id="dialogTitle">迁入' +
        dest.name +
        "？</h2><p>这里的入口耐久为 " +
        Math.ceil(site.hp) +
        " / " +
        site.max +
        '。今晚的感染者将向这里集结。随身物资跟你走。' + (s.block.post ? '阿岚会步行换岗，抵达前新址的仓要自己看。' : '') + '仓里的撑木、箱里的门料、工作台队列和装好的门、墙、窗与防御器具留在原址。已领取的武器和绷带随身带走。</p><button class="primary" data-modal="move">将这里设为据点</button><button class="secondary" data-modal="close">先看看其他房间</button>';
    }
    if (kind === "credits") html=creditsHTML();
    if (kind === "ending") html=endingHTML();
    if (kind === "gameover") html=gameOverHTML();
    if (kind === "settlement") html=settlementHTML();
    if (kind === "places") {
      const event = S.dayOpportunity(s), drop = S.radioDrop(s);
      html =
        '<small class="modal-over">STREET DIRECTORY</small><h2 id="dialogTitle">街区地点</h2><button class="primary" data-modal="city">'+icon("pin")+'全城地图</button>' +
        (event ? '<button class="primary" data-event="' + event.id + '">' + event.label + ' · ' +
          (event.id === "supply" ? "诊所门前" : event.id === "unload" ? "修车铺外" : event.id === "keybox" ? "旧公寓路边" : "修车铺零件库") + '</button>' : '') +
        (drop ? '<button class="secondary" data-event="' + drop.id + '">' + drop.label + ' · ' + drop.location + '</button>' : '') +
        (s.block.cart && !s.block.cart.pushing ? '<button class="secondary" data-block="handcart">去手推车停放处 · ' + cartLoad() + '</button>' : '') +
        namedPlaces()
          .map(
            (b) =>
              '<button class="secondary" data-dest="' +
              b.id +
              '">' +
              b.name +
              (s.base === b.id ? " · 当前据点" : "") +
              "</button>",
          )
          .join("") +
        (s.phase === "day" ? '<h3 class="dir-heading">公共物资</h3><div class="dir-grid">' +
          '<button class="secondary" data-block="yard-materials">旧货场料架<small>'+H.materialText(s.block.yard)+'</small></button>' +
          Object.entries(H.piles).map(([id,p]) => '<button class="secondary" data-block="pile-' + id + '">' + p.name + ' · ' + s.block.piles[id] + ' 根</button>').join("") + '</div>' : '') +
        '<h3 class="dir-heading">街区载具</h3><div class="dir-grid">'+V.fleet(s).map(car=>
          '<button class="secondary" data-vehicle="open" data-car="'+car.id+'">'+icon(car.id)+V.spec(car).name+'</button>').join("")+'</div>'+
        '<h3 class="dir-heading">四户侧门</h3><div class="dir-grid">' + Object.entries(H.homes).map(([id,h]) =>
          '<button class="secondary" data-block="side-' + id + '">' + h.name + ' · ' + h.room +
          '<small>' + (s.phase === "night" && s.block.people[id].mode === "home" ? '守夜' : H.activity(s.block.people[id])) +
          (s.block.people[id].levels ? ' · '+s.block.people[id].levels.door+' 级门' : '') + '</small></button>').join("") + '</div>';
    }
    GameText.setHTML($("dialogContent"), html);
    dialog.dataset.view=kind;
    $("closeDialog").hidden = kind === "ending" || kind === "gameover";
    const title=$("dialogTitle");
    title.tabIndex=-1;
    if (!dialog.open) dialog.showModal();
    title.focus({preventScroll:true});
    dialog.scrollTop = 0;
    if (kind==="city") bindAtlas();
  }
  function close() {
    if (dialog?.open) dialog.close();
    modalKind = "";
    placeContext=null;
    modalParents.length = 0;
    paused = false;
    last = 0;
    keys.clear();
  }
  function dismissModal() {
    if (modalKind === "ending" || modalKind === "gameover") return;
    const previous = modalParents.pop();
    if (previous) open(previous);
    else close();
  }
  function reset() {
    close();
    s = S.fresh(City.newSeed());
    S.setCity(s.citySeed);
    H.initialize(s);
    Gear.initialize(s);
    V.initialize(s);
    selectedVehicle="pickup";
    sleepFoes();
    clearMotion();
    fx = [];
    pendingBoltImpact = null;
    tab = "status";
    gearFamily = "door"; gearTier = 0;
    zoom = 1;
    mapSelection=null;
    mapMessage="";
    hitCD = hurtCD = allyCD = lampCD = 0;
    time = 0;
    last = 0;
    lastRail = lastMarker = "";
    toastUntil = endCardUntil = 0;
    if (native) {
      nativeMessage = nativePrompt = "";
      save();
      return;
    }
    $("toast").classList.remove("show");
    $("transition").classList.remove("show");
    $("phaseVeil").classList.remove("sweep");
    save();
    renderUI(true);
    showFront("intro");
  }
  function frontSoundLabel() {
    GameText.setText($("frontSound"), muted ? "声音关闭" : "声音开启");
    $("frontSound").setAttribute("aria-pressed",String(!muted));
  }
  function setLanguage(value) {
    const language=GameText.setLanguage(value);
    try { localStorage.setItem(K+".language",language); } catch {}
    document.documentElement.lang=language;
    updateStatic();
    renderPickKinds();
    lastRail=lastMarker="";
    $("saveState").dataset.text="";
    if (toastUntil) GameText.setText($("toast"), toastCopy);
    if (endCardUntil) GameText.setText($("transition"), transitionCopy);
    renderUI(true);
    markerList();
    if (frontView==="menu") showFront("menu");
    open("settings");
    document.querySelector('[name="gameLanguage"]:checked')?.focus({preventScroll:true});
  }
  function showFront(view) {
    clearTimeout(introTimer);
    frontView=view;
    last=0;
    front.hidden=!view;
    gameSurface.inert=!!view;
    for (const name of ["loading","menu","intro"]) $(name+"Screen").hidden=view!==name;
    if (!view) {
      canvas.focus({preventScroll:true});
      return;
    }
    front.dataset.view=view;
    front.scrollTop=0;
    if (view==="menu") {
      const hasRun=s.started || !!s.ending, current=$("frontContinue"), fresh=$("frontNew");
      current.hidden=!hasRun;
      $("frontSave").hidden=!hasRun;
      if (hasRun) {
        button(current,s.ending ? "查看结局" : "继续生存",s.ending ? "journal" : "arrow");
        const shelter=S.building(s.base).name;
        GameText.setText($("frontSave"), (s.ending==="won" ? "已守过三夜" : s.ending ? "本局已结束" : dayNames[s.day]+" · "+(s.phase==="day" ? "白昼" : "守夜"))+"　·　"+shelter);
      }
      fresh.classList.toggle("front-secondary",hasRun);
      button(fresh,hasRun ? "开始新游戏" : "开始生存","arrow");
      frontSoundLabel();
      (hasRun ? current : fresh).focus({preventScroll:true});
    }
    if (view==="intro") {
      $("introSkip").focus({preventScroll:true});
      introTimer=setTimeout(()=>showFront(""),Art.motionReduced() ? 1100 : 3400);
    }
  }
  function returnToMenu() {
    close();
    save();
    showFront("menu");
  }
  function setSound(enabled) {
    muted = !enabled;
    watchSound?.mute(muted);
    try {
      localStorage.setItem(K+".sound",muted ? "off" : "on");
    } catch {}
    play(410,0.1);
    frontSoundLabel();
    renderUI();
  }
  function toggleSound() { setSound(muted); }
  if (native) {
    native.install({
      step(dt) {
        let remaining = Math.max(0, Math.min(0.12, dt));
        while (remaining > 0.0001) {
          const amount = Math.min(0.032, remaining);
          tick(amount);
          remaining -= amount;
        }
        saveTime += dt;
        if (saveTime >= 2.5) {
          if (s.started && !paused && !s.ending) save();
          saveTime = 0;
        }
      },
      view() {
        const winding = s.enemies.find(e => e.windup > 0);
        const warning = winding && S.slamPoint(s.base, winding.place, s.place);
        const cart = s.block.cart;
        return JSON.stringify({
          place:s.place === "annex" ? "annex-" + s.block.inside : s.place,
          outdoor:S.outdoor(s.place), template:s.place === "annex" ? null : S.layout(s.place),
          roomArt:City.building(s.place)?.type,
          citySeed:s.citySeed,
          parcels:S.outdoor(s.place) ? City.nearby(s.citySeed,s.p,3,4).map(t=>({id:t.id,...t.origin})) : [],
          player:s.p, moving, dir,
          foes:s.enemies.filter(e => e.place === s.place && D(e,s.p)<36),
          people:s.place === "street" ? [
            ...Object.values(s.block.people).filter(a => a.mode !== "home").map(({x,y,mode})=>({x,y,mode})),
            ...s.delivery.pursuers.map(({x,y})=>({x,y,mode:"pursuing"})),
          ] : s.place === "clinic" && s.block.people.lan.mode === "home" ? [{x:3.05,y:3.52,mode:"home"}] : [],
          cart:cart && (cart.place || "street") === s.place ? cart : null,
          vehicles:S.outdoor(s.place) ? V.fleet(s) : [],
          marks:sceneObjects(), search:search ? 1 - search.remaining / search.total : null,
          target:queuedPath.at(-1), aiming:aimingTin, range:S.fieldRules.throwRange,
          route:guideLine(),
          warning:warning ? {...warning,radius:S.heavyAttack.radius,heavy:winding.windup <= 0.30} : null,
          effects:fx.filter(f => f.place === s.place), night:s.phase === "night",
          looted:s.sites[s.place]?.looted, lamp:s.sites[s.base].lamp,
          door:S.gate(s.base), atBase:s.place===s.base || S.outdoor(s.place),
        });
      },
      cityArt(id) {
        if (V.get(s,id)) return JSON.stringify(City.vehicleArt(id));
        const tile=City.make(s.citySeed).places.get(id);
        return JSON.stringify(tile ? City.art(tile,tile.hub ? Object.values(H.homes) : []) : null);
      },
      atlas() { return JSON.stringify(City.atlas(s.citySeed)); },
      mapState() { return JSON.stringify(mapState()); },
      status() {
        const site = s.sites[s.base], tonight = s.phase === "night", count = s.block.history.filter(w => w.closed).length;
        const guide=guideTarget(), car=V.driver(s);
        const [goal, tip] = objective();
        const partLabel = {locked:"", key:"检修钥匙", carried:"液压缓冲器", cart:"车上液压缓冲器", delivered:""};
        const place = S.outdoor(s.place) ? S.currentDistrict(s).name : s.place === "annex" ? H.homes[s.block.inside].room : S.building(s.place).name;
        return JSON.stringify({
          day:s.day, night:tonight, alive:s.started, ending:s.ending, place, base:S.building(s.base).name,
          clock:streetClock(s.day,s.phase,s.elapsed), seconds:Math.ceil(Math.max(0,(tonight ? S.nights[s.day-1] : S.daySeconds)-s.elapsed)),
          life:Math.ceil(s.p.hp), door:Math.ceil(site.hp), maxDoor:site.max, level:site.levels.door,
          alert:s.enemies.some(e=>e.windup>0) ? "重躯蓄力 · 退出警戒圈" : s.enemies.some(e=>e.elite && e.recovery>0) ? "重躯收招 · 反击伤害翻倍" : "",
          routeName:guide?.name || "", routeText:guide ? guideText(guide) : "", cartLoaded:returnCargo(),
          driving:!!car,vehicleOil:car ? V.liters(car.fuel) : "0.0",
          vehicleCargo:car ? V.used(car)+"/"+V.spec(car).capacity : "",
          quietDriving:car?.quiet===true,drivingMode:car ? V.drivingMode(car) : "",
          goal, tip, text:toastUntil > time ? nativeMessage : "", prompt:modalKind || nativePrompt || (materialPick ? "materials" : ""),
          baseNear:baseNear(), needsDoor:needsDoor(), bows:s.field.bow, bolts:s.field.bolts,
          tins:s.field.tins, aiming:aimingTin, wraps:s.field.wraps, queued:site.queue.length,
          bag:s.bag, timber:s.block.haul, part:partLabel[s.part] || "", sound:!muted,
          watchLabel:watchRecordLabel(), watched:count, survived:s.survived, defeated:s.foeCount,
          searched:s.scavenged, crafted:s.crafted, moves:s.moves, recruited:s.recruited,
          reason:s.ending === "hurt" ? "体力耗尽" : s.ending === "won" ? "生还" : "防线失守",
        });
      },
      details() {
        const site = s.sites[s.base], here = sceneObjects(), event = S.dayOpportunity(s), drop = S.radioDrop(s);
        const atWorkbench = baseNear(), gain = Gear.available;
        const row = (watch,id) => {
          const gate = watch.gates[id];
          return {id, name:id==="player" ? S.building(watch.base).name+" · 你" : H.homes[id].name,
            hp:gate.hp, endHp:gate.endHp, tier:gate.tier, endTier:gate.endTier, stock:gate.stock, endStock:gate.endStock,
            blocked:gate.spent, delivered:id==="player" && watch.freight ? watch.freight.foot + watch.freight.cart + (watch.freight.motor || 0) : watch.freight?.neighbors?.[id]};
        };
        const pick=materialPick && pickerView();
        return JSON.stringify({
          nearby:S.outdoor(s.place) ? here.filter(o=>D(o,s.p)<11).sort((a,b)=>D(a,s.p)-D(b,s.p)) : here,
          event, drop, cache:S.salvage(s), names:namedPlaces().map(b=>({id:b.id,name:b.name})), current:s.place, base:s.base, city:citySurvey(),
          location:placeContext,
          stock:Object.fromEntries(Object.keys(S.resources).map(k=>[k,gain(s,site,k)])), stored:site.materials,
          recipes:["board","dressing",...Object.keys(vehicleSupplies)].map(id=>({id, ...S.recipes[id],
            vehicle:!!vehicleSupplies[id],cost:costText(S.recipes[id].cost),blocked:!canCraft(id)})),
          equipment:Object.entries(Gear.families).map(([id,f])=>({
            id,name:f.label,icon:f.icon,level:Gear.level(s,site,id),
            items:f.names.map((name,index)=>{
              const tier=index+1;
              return {name,tier, cost:costText(f.costs[index]) || "液压缓冲器 ×1",
                seconds:Gear.time(id,tier), effect:Gear.effect(s,site,id,tier), blocked:Gear.blocked(s,site,id,tier,atWorkbench)};
            })
          })),
          jobs:site.queue.map(j=>({name:jobName(j),left:Math.ceil(j.left),duration:jobTime(j)})), kits:site.kits,
          crate:site.stock, panels:site.panelHits, brace:site.brace, canRadio:S.canCallRadio(s),
          lanDuty:s.block.post, canAssign:H.canAssign(s), pay:H.payItems.map(id=>({id,name:H.payName(id),
            blocked:H.payBlocked(s) || (H.payStock(s,id) < 1 ? "仓里没有" : "")})),
          cart:s.block.cart ? {pushing:s.block.cart.pushing,load:cartLoad()} : null,
          vehicle:V.status(s,V.driver(s) || V.get(s,selectedVehicle)),
          vehicles:V.fleet(s).map(V.vehicleSummary),
          supply:S.dayOpportunity(s)?.id === "supply" ? {
            goods:H.payText(S.supplyManifest(s.elapsed).total), receive:H.payText(S.supplyManifest(s.elapsed).player),
            du:H.payText(S.supplyManifest(s.elapsed).du), share:H.truckChoiceBlocked(s,true), seize:H.truckChoiceBlocked(s,false)
          } : null,
          materials:pick,
          neighbors:Object.entries(H.homes).map(([id,h])=>{
            const a=s.block.people[id];
            return {id,name:h.name,room:h.room,activity:H.activity(a),tier:a.levels.door,
              hp:Math.ceil(a.hp),max:a.max,away:H.away(a),stock:H.materialText(a.workshop.stock),missing:H.materialText(H.missing(a))};
          }),
          watch:s.block.history.filter(w=>w.closed).map(w=>({day:w.day, rows:["player","man","lan","du","qiao"].map(id=>row(w,id)),
            vacant:w.freight?.vacant, foot:w.freight?.foot, cart:w.freight?.cart, motor:w.freight?.motor, part:w.freight?.part})),
          events:s.block.events.slice(-25).reverse().map(e=>({day:e.day,clock:streetClock(e.day,e.phase,e.seconds),text:e.text})),
          journal:s.journal,
        });
      },
      action(name, arg, extra) {
        if (name === "reset") { reset(); return; }
        if (name === "resume") { continueRun(); return; }
        if (name === "save") { keys.clear(); if (s.started) save(); return; }
        if (name === "sound") {
          muted = !arg;
          localStorage.setItem(K+".sound", muted ? "off" : "on");
          return;
        }
        if (name === "close") { nativePrompt=""; close(); closeMaterialPicker(); return; }
        if (s.ending) return;
        switch (name) {
          case "object": go(sceneObjects().find(o => o.id === arg)); break;
          case "ground": if (aimingTin) throwTin(arg); else go(arg); break;
          case "sceneMark": touchSceneMark(arg); break;
          case "sceneTap": touchScene(arg); break;
          case "sceneHold": touchScene(arg,true); break;
          case "locationEnter": useLocation("enter"); break;
          case "locationWalk": useLocation("walk"); break;
          case "locationSave": useLocation("save",arg); break;
          case "visit": visitBuilding(arg); break;
          case "district": travelDistrict(arg); break;
          case "mapOpen": openMap(); break;
          case "mapSelect": selectMap(arg,extra); break;
          case "mapPin": saveMapPin(arg); break;
          case "mapRemove": deleteMapPin(); break;
          case "mapGo": navigateOnMap(); break;
          case "mapStop": stopNavigation(); break;
          case "event": visitEvent(arg); break;
          case "block": visitBlock(arg); break;
          case "home": goHome(); break;
          case "night": beginNight(); break;
          case "craft": craft(arg); break;
          case "upgrade": if (Gear.families[arg]) orderGrade(arg,extra); break;
          case "join": recruit(); break;
          case "move": moveBase(); break;
          case "share": claimSupplies(!!arg); break;
          case "radio": if (S.canCallRadio(s)) open("radio"); break;
          case "takeRadio": callRadio(arg); break;
          case "hold":
            if (arg) {
              if (needsDoor()) go({x:2.24,y:4.6});
              else attack();
              keys.add("Space");
            } else keys.delete("Space");
            break;
          case "attack": if (needsDoor()) go({x:2.24,y:4.6}); else attack(); break;
          case "stop": cancelWalk(); search=null; break;
          case "tin": if (aimingTin) aimingTin=false; else aimTin(); break;
          case "bow": shootBow(); break;
          case "heal": heal(!!arg); break;
          case "wrap": bandage(arg); break;
          case "collect": if (baseNear()) { pickUpGear(s.sites[s.base]); save(); } break;
          case "stash": if (!paused && H.moveMaterials(s,!!arg)) { toast(s.block.events.at(-1).text); save(); } break;
          case "duty":
            if (!paused && H.assign(s,!!arg)) {
              toast(arg ? "阿岚去据点看仓" : "阿岚交班，返回诊所");
              save();
            }
            break;
          case "pay":
            if (!paused && H.payGuard(s,arg)) {
              toast("阿岚收下" + H.payName(arg) + "，回诊所后入仓");
              save();
            }
            break;
          case "park": if (s.block.cart?.pushing) { clearMotion(); H.parkCart(s); save(); } break;
          case "vehicle": useVehicle(arg,extra); break;
          case "findVehicle": useVehicle("open",arg); break;
          case "pick": adjustMaterials(arg,extra); break;
          case "fillMaterials": fillMaterials(); break;
          case "pack": if (materialPick) packMaterials(materialPick.id,materialPick.goods,materialPick.vehicle); break;
        }
      },
    });
    return;
  }
  front.addEventListener("click", (e) => {
    const action=e.target.closest("[data-front]")?.dataset.front;
    if (frontView==="intro" && action==="skip") showFront("");
    if (frontView!=="menu") return;
    if (action==="new") {
      if (s.started && !s.ending) open("restart");
      else reset();
    }
    if (action==="resume") {
      showFront("");
      if (s.ending) open("ending");
      else continueRun();
    }
    if (action==="help") open("help");
    if (action==="settings") open("settings");
    if (action==="sound") toggleSound();
  });
  $("dialogContent").addEventListener("click", (e) => {
    const vehicle=e.target.closest("[data-vehicle]");
    if (vehicle) {
      if (modalKind==="places") close();
      useVehicle(vehicle.dataset.vehicle,vehicle.dataset.car);
      return;
    }
    const family = e.target.closest("[data-family]"), recipe = e.target.closest("[data-recipe-tier]");
    if (family) { gearFamily=family.dataset.family; gearTier=0; open("catalog"); return; }
    if (recipe) { gearTier=Number(recipe.dataset.recipeTier); close(); tab="craft"; renderUI(true); rail.scrollTop=0; return; }
    const radio = e.target.closest("[data-radio]");
    if (radio) { callRadio(radio.dataset.radio); return; }
    const blockId = e.target.closest("[data-block]")?.dataset.block;
    if (blockId) { close(); visitBlock(blockId); return; }
    const eventId = e.target.closest("[data-event]")?.dataset.event;
    if (eventId) {
      close();
      visitEvent(eventId);
      return;
    }
    const pin=e.target.closest("[data-pin]")?.dataset.pin;
    if (pin) {
      selectMap(pin);
      refreshMap(Math.max(2.5,atlasView.zoom));
      return;
    }
    const service=e.target.closest("[data-service]")?.dataset.service;
    if (service) { selectMap(service); refreshMap(Math.max(2.5,atlasView.zoom)); return; }
    const locationAction=e.target.closest("[data-location]")?.dataset.location;
    if (locationAction) { useLocation(locationAction); return; }
    const mapAction=e.target.closest("[data-map]")?.dataset.map;
    if (mapAction) {
      if (mapAction==="go") { close(); navigateOnMap(); return; }
      if (mapAction==="return") { close(); goHome(); return; }
      if (mapAction==="remove") deleteMapPin();
      if (mapAction==="stop") stopNavigation();
      if (mapAction==="route") { refreshMap(4); return; }
      if (mapAction==="locate" || mapAction==="home") {
        selectMap(mapAction==="home"?"home":"here");
        refreshMap(Math.max(atlasView.zoom,2.5));
        return;
      }
      if (mapAction==="fit") {
        atlasView.frameZoom=null;
        const area=City.atlas(s.citySeed);
        centerAtlas({x:area.x+area.w/2,y:area.y+area.h/2},1);
      }
      if (mapAction==="smaller" || mapAction==="larger") {
        atlasView.frameZoom=null;
        atlasView.zoom=mapAction==="smaller" ? Math.max(0.6,atlasView.zoom/1.45) : Math.min(8,atlasView.zoom*1.45);
      }
      refreshMap();
      return;
    }
    const dest = e.target.closest("[data-dest]")?.dataset.dest;
    if (dest) {
      close();
      visitBuilding(dest);
      return;
    }
    const a = e.target.closest("[data-modal]")?.dataset.modal;
    if (a === "close") close();
    if (a === "back") dismissModal();
    if (["restart", "credits", "places", "city", "ledger", "settlement", "settings", "help"].includes(a)) open(a, true);
    if (a === "fresh") reset();
    if (a === "menu") returnToMenu();
    if (a === "join") recruit();
    if (a === "move") moveBase();
    if (a === "share" || a === "seize") claimSupplies(a === "share");
  });
  $("dialogContent").addEventListener("submit",e=> {
    if (e.target.id!=="mapPinForm") return;
    e.preventDefault();
    if (modalKind==="location") { useLocation("save",$("mapPinName").value); return; }
    saveMapPin($("mapPinName").value);
    refreshMap();
  });
  $("dialogContent").addEventListener("change", (e) => {
    if (e.target.name === "gameLanguage") setLanguage(e.target.value);
    if (e.target.name === "gameSound") setSound(e.target.value === "on");
    if (e.target.name === "gameMotion") {
      const mode = e.target.value === "reduce" ? "reduce" : "system";
      document.documentElement.dataset.motion = mode;
      try { localStorage.setItem(K + ".motion", mode); } catch {}
      GameText.setText($("motionStatus"), motionLabel());
    }
  });
  $("closeDialog").onclick = dismissModal;
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    dismissModal();
  });
  $("help").onclick = () => open("help");
  GameText.setHTML($("pause"), icon("pause"));
  GameText.setHTML($("help"), icon("help"));
  $("pause").onclick = () => (s.ending ? open("ending") : open("pause"));
  $("sound").onclick = toggleSound;
  $("statusTab").onclick = () => {
    tab = "status";
    renderUI(true);
  };
  $("craftTab").onclick = () => {
    tab = "craft";
    renderUI(true);
  };
  $("wrapAction").onclick = () => bandage(s.field.wraps.findIndex(n => n>0)+1);
  rail.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.vehicle) { useVehicle(b.dataset.vehicle,b.dataset.car); return; }
    if (b.hasAttribute("data-go-cache")) {
      const cache=S.salvage(s);
      if (!cache || paused || s.ending) return;
      if (s.place===cache.place) go(sceneObjects().find(o=>o.type==="salvage"));
      else if (s.place==="street") go(sceneObjects().find(o=>o.site===cache.place));
      else go({...sceneObjects().find(o=>o.type==="exit"),travelTo:cache.place});
      return;
    }
    if (b.dataset.act==="catalog") { open("catalog"); return; }
    if (b.dataset.box) {
      if (!paused && H.moveMaterials(s,b.dataset.box==="store")) {
        awake(); toast(s.block.events.at(-1).text); save(); renderUI(true);
      }
      return;
    }
    if (b.dataset.family || b.dataset.openGear) {
      gearFamily=b.dataset.family || b.dataset.openGear; gearTier=0; tab="craft"; renderUI(true);
      if (b.dataset.openGear) rail.scrollTop=0;
      return;
    }
    if (b.dataset.tier) { gearTier=Number(b.dataset.tier); renderUI(true); return; }
    if (b.dataset.grade) { orderGrade(gearFamily,Number(b.dataset.grade)); return; }
    if (b.dataset.wrap) { bandage(Number(b.dataset.wrap)); return; }
    if (b.dataset.cart && s.block.cart && !paused && !s.ending) {
      if (b.dataset.cart === "home") goHome();
      else if (b.dataset.cart === "get") visitBlock("handcart");
      else if (s.block.cart.pushing) {
        clearMotion(); H.parkCart(s); save(); renderUI(true);
        toast("车停在这里 · " + cartLoad());
      }
      return;
    }
    if (b.dataset.pay) {
      if (!paused && H.payGuard(s,b.dataset.pay)) {
        awake(); log(s.block.events.at(-1).text);
        toast("阿岚收下"+H.payName(b.dataset.pay)+" ×1，交班后带回诊所"); save(); renderUI(true);
      }
      return;
    }
    if (b.dataset.duty) {
      const watch = b.dataset.duty === "watch";
      if (!paused && H.assign(s, watch)) {
        awake();
        toast(watch ? "阿岚接下今天的看仓班，抵达门前后能拦人" : "看仓结束，阿岚回诊所");
        save();
        renderUI(true);
      }
      return;
    }
    if (b.dataset.act === "ledger") open("ledger");
    if (b.dataset.pickup) visitEvent(b.dataset.pickup);
    if (b.dataset.act === "radio") {
      if (S.canCallRadio(s)) open("radio");
      else if (s.place !== s.base) goHome();
    }
    if (b.dataset.craft) craft(b.dataset.craft);
    if (b.dataset.act === "heal") heal();
    if (b.dataset.act === "eat") heal(true);
  };
  $("mainAction").onclick = () => {
    if (s.ending) {
      open("ending");
      return;
    }
    if (V.driver(s)) { useVehicle("park"); return; }
    if (s.phase === "night") {
      if (needsDoor()) go({ x: 2.24, y: 4.6 });
      else attack();
      return;
    }
    if (daytimeTarget()) {
      attack();
      return;
    }
    const o = nearest();
    if (o) {
      go(o);
      return;
    }
    const drop = S.radioDrop(s), event = S.dayOpportunity(s);
    if (drop) visitEvent(drop.id);
    else if ((s.block.haul || H.materialCount(s.block.materialBag) || s.aid.panels || s.part === "carried" || returnCargo()) && s.place !== s.base) goHome();
    else if (event) visitEvent(event.id);
    else if (S.outdoor(s.place) && S.currentDistrict(s).hub) visitBuilding("clinic");
    else if (S.outdoor(s.place)) open("city");
    else {
      const ob = sceneObjects().find((x) => x.type === "loot" && !x.empty);
      go(ob || sceneObjects().find((x) => x.type === "exit"));
    }
  };
  $("tinAction").onclick = aimTin;
  $("cancelTin").onclick = () => { aimingTin = false; renderUI(true); };
  $("pickClose").onclick = () => { closeMaterialPicker(); canvas.focus({preventScroll:true}); };
  $("pickKinds").onclick = e => {
    const b=e.target.closest("button");
    if (!b || b.disabled || !materialPick || paused || s.ending) return;
    adjustMaterials(b.dataset.plus || b.dataset.minus,b.dataset.plus ? 1 : -1);
    renderMaterialPicker();
  };
  $("pickFull").onclick = () => { fillMaterials(); renderMaterialPicker(); };
  $("pickConfirm").onclick = () => {
    if (materialPick) packMaterials(materialPick.id,materialPick.goods,materialPick.vehicle);
  };
  $("bowAction").onclick = shootBow;
  $("boltAction").onclick = () => go(nearestBolts());
  $("nightAction").onclick = () => {
    if (returnCargo() && s.place!==s.base) { goHome(); return; }
    if (s.phase === "night") {
      if (baseNear()) {
        tab = tab === "craft" ? "status" : "craft";
        renderUI(true);
      } else goHome();
      return;
    }
    if (baseNear()) beginNight();
    else goHome();
  };
  $("markers").onclick = (e) => {
    const el = e.target.closest("[data-obj]");
    if (el) touchSceneMark(el.dataset.obj);
  };
  let scenePress=null;
  function endScenePress() {
    const press=scenePress;
    scenePress=null;
    if (press) clearTimeout(press.timer);
    return press;
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary || paused || s.ending) return;
    endScenePress();
    const rect = canvas.getBoundingClientRect(),
      q = Art.projection.world(e.clientX - rect.left, e.clientY - rect.top);
    canvas.focus({ preventScroll: true });
    if (aimingTin) { throwTin(q); return; }
    const press={id:e.pointerId,x:e.clientX,y:e.clientY,place:s.place,point:q,dragged:false,held:false};
    scenePress=press;
    canvas.setPointerCapture(e.pointerId);
    press.timer=setTimeout(()=>{
      if (scenePress!==press || s.place!==press.place || press.dragged) return;
      press.held=true;
      touchScene(press.point,true);
    },480);
  });
  canvas.addEventListener("pointermove",e=>{
    if (scenePress?.id!==e.pointerId || Math.hypot(e.clientX-scenePress.x,e.clientY-scenePress.y)<=10) return;
    scenePress.dragged=true;
    clearTimeout(scenePress.timer);
  });
  canvas.addEventListener("pointerup",e=>{
    if (scenePress?.id!==e.pointerId) return;
    const press=endScenePress();
    if (!press.held && !press.dragged && s.place===press.place) touchScene(press.point);
  });
  for (const eventName of ["pointercancel","lostpointercapture"]) canvas.addEventListener(eventName,e=>{
    if (scenePress?.id===e.pointerId) endScenePress();
  });
  canvas.addEventListener("contextmenu",e=>e.preventDefault());
  $("zoomIn").onclick = () => (zoom = Math.min(1.65, Math.round((zoom + 0.25) * 100) / 100));
  $("zoomOut").onclick = () => (zoom = Math.max(0.75, Math.round((zoom - 0.25) * 100) / 100));
  $("zoomReset").onclick = () => (zoom = 1);
  $("places").onclick = () => (s.ending ? open("ending") : open("city"));
  $("routeStop").onclick=()=>{stopNavigation(); renderUI(true);};
  $("vehicleQuiet").onclick=()=>useVehicle("quiet");
  window.addEventListener("resize",redrawAtlas);
  window.addEventListener("keydown", (e) => {
    if (dialog.open) return;
    if (frontView) {
      if (frontView==="intro" && e.code==="Escape") {
        e.preventDefault();
        showFront("");
      }
      return;
    }
    if (s.ending) return;
    const k = e.code;
    if (k==="KeyM") { e.preventDefault(); open("city"); return; }
    if (
      [
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
        "ArrowUp",
        "ArrowLeft",
        "ArrowDown",
        "ArrowRight",
        "Space",
        "KeyE",
        "KeyQ",
        "KeyF",
        "Escape",
      ].includes(k)
    ) {
      if (
        k === "Space" &&
        e.target instanceof HTMLButtonElement &&
        e.target !== $("mainAction") &&
        !e.target.closest("#markers") &&
        !keys.has(k) &&
        s.phase !== "night"
      )
        return;
      e.preventDefault();
      if (k === "Escape") {
        if (materialPick) { closeMaterialPicker(); canvas.focus({preventScroll:true}); return; }
        if (aimingTin) { aimingTin = false; renderUI(true); return; }
        open("pause");
        return;
      }
      awake();
      keys.add(k);
      if (k === "KeyQ" && !e.repeat) aimTin();
      if (k === "KeyF" && !e.repeat) shootBow();
      if (k === "KeyE" && !e.repeat) {
        if (materialPick) { packMaterials(materialPick.id,materialPick.goods,materialPick.vehicle); return; }
        const o = nearest();
        if (o) go(o.type==="materials" ? {...o,quick:true} : o);
        else toast("走近门、柜子或工作台再互动");
      }
      if (k === "Space" && !e.repeat) attack();
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());
  document.addEventListener("visibilitychange", () => {
    keys.clear();
    last = 0;
    if (document.hidden && s.started) save();
  });
  window.addEventListener("pagehide", () => {
    if (s.started) save();
  });
  function frame(ts) {
    const dt = last ? Math.max(0, Math.min(0.12, (ts - last) / 1000)) : 0;
    last = ts;
    if (!document.hidden) {
      let left = dt;
      while (left > 0.0001) {
        const t = Math.min(0.032, left);
        tick(t);
        left -= t;
      }
    }
    saveTime += dt;
    uiTime += dt;
    if (saveTime > 2.5) {
      if (!document.hidden && !frontView && s.started && !paused && !s.ending) save();
      saveTime = 0;
    }
    if (toastUntil && time >= toastUntil) {
      $("toast").classList.remove("show");
      toastUntil = 0;
    }
    if (endCardUntil && time >= endCardUntil) {
      $("transition").classList.remove("show");
      endCardUntil = 0;
    }
    Art.draw(canvas, s, {
      zoom,
      t: time,
      dir,
      moving,
      fx,
      aimPoint: aimingTin ? S.tossPoint(s.p,s.place) : null,
      destination: queuedPath.at(-1),
      guide:guideLine(),
      search: search ? { percent: 1 - search.remaining / search.total } : null,
    });
    markerList();
    if (uiTime > 0.16) {
      renderUI();
      uiTime = 0;
    }
    requestAnimationFrame(frame);
  }
  renderUI(true);
  requestAnimationFrame(frame);
  Promise.allSettled([Art.ready, $("frontDay").decode(), $("frontNight").decode(), document.fonts.ready])
    .then(()=>showFront("menu"));
})();
