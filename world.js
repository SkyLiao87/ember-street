"use strict";

const Street = (() => {
  const buildings = [
    {
      id: "home",
      name: "旧公寓",
      en: "APARTMENTS",
      x: 0.15,
      w: 3.8,
      door: 2.53,
      hp: 96,
      rooms: ["起居室", "储藏间", "卧室"],
      loot: [
        ["抽屉", "wood", 3],
        ["储物柜", "cloth", 2],
        ["旧衣柜", "food", 1],
      ],
    },
    {
      id: "clinic",
      name: "白桦诊所",
      en: "DISPENSARY",
      x: 5.5,
      w: 3.55,
      door: 7.38,
      hp: 76,
      rooms: ["候诊室", "药房", "诊疗室"],
      loot: [
        ["药品柜", "cloth", 4],
        ["护士柜", "metal", 3],
        ["配餐柜", "food", 2],
      ],
    },
    {
      id: "garage",
      name: "东街修车铺",
      en: "MOTOR WORKS",
      x: 10.65,
      w: 4.65,
      door: 13.2,
      hp: 120,
      rooms: ["维修间", "零件库", "休息间"],
      loot: [
        ["工具箱", "metal", 5],
        ["木料架", "wood", 5],
        ["帆布袋", "cloth", 3],
      ],
    },
  ];
  const resources = {
    wood: { name: "木料", icon: "wood" },
    metal: { name: "废铁", icon: "metal" },
    cloth: { name: "布料", icon: "cloth" },
    food: { name: "罐头", icon: "food" },
    parts: { name: "机件", icon: "parts" },
    pads: { name: "敷料", icon: "pads" },
  };
  const recipes = {
    board: {
      name: "修补门板",
      icon: "board",
      cost: { wood: 2, metal: 1 },
      duration: 6,
      desc: "修复最多 32 点入口耐久。",
    },
    lamp: {
      name: "守夜灯",
      icon: "lamp",
      cost: { metal: 2, cloth: 1 },
      duration: 9,
      desc: "自动击退接近入口的感染者",
    },
    dressing: {
      name: "急救包",
      icon: "med",
      cost: { cloth: 2 },
      duration: 5,
      desc: "存放在据点，可恢复 32 点体力",
    },
    bow: {
      name: "轻弩", icon: "bow", cost: { wood: 2, metal: 2 }, duration: 7,
      desc: "随身携带，配两支可拾回的弩箭。能安静击退一只蛰伏的普通感染者。",
    },
    brace: {
      name: "液压门撑", icon: "brace", cost: {}, duration: 8, absorb: 18,
      desc: "替门板承受重躯第一次砸击中的 18 点伤害，用后卸压。",
    },
    toolkit: {
      name: "便携维修箱", icon: "toolkit", cost: { metal: 2, parts: 1 }, duration: 6,
      desc: "停车后在车旁使用，恢复最多 45 点车况。",
    },
    muffler: {
      name: "改装消音器", icon: "muffler", cost: { metal: 2, parts: 1 }, duration: 8,
      desc: "带到修车铺或修理厂门外安装，车声范围减半。",
    },
  };
  const layouts = {
    home: {
      split: 4.25,
      opening: 2.75,
      yDivide: 2.25,
      insideDoor: 6.05,
      points: [
        [1.1, 1.35],
        [5.55, 1.15],
        [6.98, 3.68],
      ],
      bench: [2.68, 1.1],
    },
    clinic: {
      split: 4.1,
      opening: 3.0,
      yDivide: 2.46,
      insideDoor: 6.08,
      points: [
        [1.3, 1.2],
        [6.65, 1.25],
        [7.3, 4.1],
      ],
      bench: [2.55, 1.25],
    },
    garage: {
      split: 4.7,
      opening: 2.98,
      yDivide: 2.28,
      insideDoor: 6.55,
      points: [
        [1.45, 1.28],
        [6.05, 1.2],
        [7.18, 3.72],
      ],
      bench: [3.1, 1.22],
    },
  };
  const byId = Object.assign(Object.create(null), Object.fromEntries(buildings.map(b=>[b.id,b])));
  const building = id => byId[id] || City.building(id);
  const outdoor = id => id === "street";
  const districtOf = id => building(id)?.district || "street";
  const layout = id => building(id)?.layout || id;
  let edition = "evernight";
  const setEdition = value => { edition = value === "daylight" ? value : "evernight"; };
  const daylight = () => edition === "daylight";
  const hasHandLamp = id => outdoor(id) || id==="annex" || !!building(id);
  const darkHall = s => !daylight() && !outdoor(s.place);
  const beam = { reach: 2.65, angle: Math.PI / 4, near: .72 };
  const streetBeam = { reach: 4.8, angle: Math.PI * .22, near: .82 };
  const sightRadius=12;
  let streetWallCache;
  function streetWalls(s) {
    const {x,y}=s.p;
    if (!streetWallCache || streetWallCache.x!==x || streetWallCache.y!==y || streetWallCache.seed!==s.citySeed)
      streetWallCache={x,y,seed:s.citySeed,walls:City.buildingWalls(s.citySeed,s.p,sightRadius)};
    return streetWallCache.walls;
  }
  const lampHeading = p => Number.isFinite(p.lampAngle) ? p.lampAngle : -Math.PI / 2;
  function rayLength(p, dx, dy, limit, segments) {
    let length = limit;
    for (const [ax,ay,bx,by] of segments) {
      const sx=bx-ax, sy=by-ay, cross=dx*sy-dy*sx;
      if (Math.abs(cross)<1e-8) continue;
      const x=ax-p.x, y=ay-p.y, t=(x*sy-y*sx)/cross, u=(x*dy-y*dx)/cross;
      if (t>=0 && t<length && u>=0 && u<=1) length=t;
    }
    return length;
  }
  function clearSight(a,b,segments) {
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    return d<.001 || rayLength(a,dx/d,dy/d,d,segments)>=d-.0001;
  }
  function inHandLight(s,point,light,segments) {
    const dx=point.x-s.p.x, dy=point.y-s.p.y, d=Math.hypot(dx,dy);
    if (d<.001) return true;
    const angle=Math.atan2(dy,dx)-lampHeading(s.p);
    if (d > light.reach*.86 || (d > light.near*.88 && Math.cos(angle)<Math.cos(light.angle*.89))) return false;
    return clearSight(s.p,point,segments);
  }
  const hallVisible = (s,p) => !darkHall(s) || inHandLight(s,p,beam,walls(s.place));
  const streetVisible = (s,p) => daylight() || !outdoor(s.place) || inHandLight(s,p,streetBeam,streetWalls(s));
  const visibleFoes = s => s.enemies.filter(e=>e.place===s.place && dist(s.p,e)<36 && streetVisible(s,e));
  function visibleEffect(s,f) {
    if (f.place!==s.place) return false;
    if (f.targetPlace!=="street" || !f.targetId || daylight() || !outdoor(s.place)) return true;
    return streetVisible(s,s.enemies.find(e=>e.id===f.targetId) || f.body || f);
  }
  function visibleWindup(s) {
    return s.enemies.find(e=>{
      if (!(e.windup>0)) return false;
      const impact=slamPoint(s.base,e.place,s.place);
      return impact && (daylight() || !outdoor(s.place) || (e.place===s.place && streetVisible(s,e)) || dist(s.p,impact)<=heavyAttack.radius);
    });
  }
  // Sample the cone and both sides of each wall end, so the shadow stops precisely at a doorway.
  function lightFan(origin, heading, spread, radius, segments) {
    const angles=[], full=spread===Math.PI, steps=full ? 32 : 20;
    for (let i=0;i<=steps;i++) angles.push(-spread+2*spread*i/steps);
    for (const [ax,ay,bx,by] of segments) for (const [x,y] of [[ax,ay],[bx,by]]) {
      const a=Math.atan2(y-origin.y,x-origin.x)-heading;
      const relative=Math.atan2(Math.sin(a),Math.cos(a));
      for (const offset of [-.001,.001]) if (Math.abs(relative+offset)<spread) angles.push(relative+offset);
    }
    const points=full ? [] : [[origin.x,origin.y]];
    for (const a of angles.sort((a,b)=>a-b)) {
      const dx=Math.cos(heading+a),dy=Math.sin(heading+a),len=rayLength(origin,dx,dy,radius,segments);
      points.push([origin.x+dx*len,origin.y+dy*len]);
    }
    return points;
  }
  let previousHallKey="", previousPools;
  function hallPools(s,lights) {
    if (daylight()) return null;
    const outside=outdoor(s.place), p=s.p, heading=lampHeading(p), light=outside ? streetBeam : beam;
    const lamps=(lights || lightSources(s)).slice(1).filter(l=>!outside || (l.visible && dist(p,l)<=sightRadius+l.radius/65));
    const key=[s.citySeed,s.place,p.x,p.y,heading,...lamps.map(l=>[l.x,l.y,l.radius,l.kind].join(","))].join("/");
    if (key===previousHallKey) return previousPools;
    const segments=outside ? streetWalls(s) : walls(s.place), pools=[];
    function add(origin,angle,spread,radius,color) {
      const local=outside ? segments.filter(([ax,ay,bx,by])=>
        bx>=origin.x-radius && ax<=origin.x+radius && by>=origin.y-radius && ay<=origin.y+radius) : segments;
      pools.push({x:origin.x,y:origin.y,radius,color,angle,points:lightFan(origin,angle,spread,radius,local)});
    }
    // A practical lamp can light a distant wall, but the observer still has to see that wall.
    add(p,0,Math.PI,sightRadius,"sight");
    for (const l of lamps) add(l,0,Math.PI,l.radius/(outside ? 65 : 110),l.kind==="cold" ? "cold" : "bulb");
    add(p,0,Math.PI,light.near,"near");
    add(p,heading,light.angle,light.reach,"beam");
    previousHallKey=key;
    return previousPools=pools;
  }
  // Radii use the artwork's unscaled projection in both renderers.
  function lightSources(s) {
    const power=s.campaign?.projects?.power && s.campaign.power;
    const lamps=[];
    function lamp(x,y,z,radius,kind) { lamps.push({x,y,z,radius,kind}); }
    if (outdoor(s.place)) {
      const base=gate(s.base);
      if (dist(s.p,base)<30) lamp(base.x+.36,base.y-.08,.7,power==="base" ? 156 : s.sites[s.base].lamp ? 111 : 66,"amber");
      for (const tile of City.nearby(s.citySeed,s.p,1,1)) {
        const o=tile.origin;
        if (power==="street") {
          for (const dx of [3.7,12.5]) lamp(o.x+dx,o.y+4.1,.9,118,"amber");
        } else if (tile.hub || tile.variant===2) {
          // A few doors still have a battery light during a grid outage.
          lamp(o.x+7.8,o.y+3.26,.72,54,"cold");
        }
      }
      if (s.campaign) for (const porch of Rebuild.litPorches(s)) {
        if (dist(s.p,porch)<25) lamp(porch.x-.19,porch.y-.14,.68,75,"amber");
      }
      lamps.sort((a,b)=>dist(s.p,a)-dist(s.p,b));
    } else {
      const room=layouts[layout(s.place)];
      const cold=layout(s.place)==="clinic";
      lamp(room ? room.bench[0] : 3.2,.23,1.05,cold ? 100 : 112,cold ? "cold" : "amber");
      if (s.sites[s.place]?.lamp || (s.place===s.base && power==="base")) {
        lamp(2.64,5.08,.54,power==="base" && s.place===s.base ? 174 : 133,"amber");
      }
      if (s.place==="clinic" && power==="clinic") lamp(5.58,3.12,1.05,153,"cold");
    }
    const nearby=lamps.slice(0,7);
    if (!daylight()) {
      const outside=outdoor(s.place), segments=outside ? streetWalls(s) : walls(s.place);
      for (const l of nearby) l.visible=(!outside || dist(s.p,l)<=sightRadius) && clearSight(s.p,l,segments);
    }
    return [{x:s.p.x,y:s.p.y,z:.38,radius:outdoor(s.place) ? 96 : 88,kind:"hand"},...nearby];
  }
  let citySeed=City.defaultSeed;
  const setCity = seed => { citySeed=seed; City.make(seed); };
  const currentDistrict = s => outdoor(s.place) ? City.tileAt(citySeed,s.p.x,s.p.y) : City.make(citySeed).places.get(districtOf(s.place));
  function gate(id,y=3.6) {
    const b=building(id), tile=City.district(b.district), p={x:b.door,y};
    return tile ? City.point(tile,p) : p;
  }
  const buildingIcons={clinic:"cross",pharmacy:"cross",garage:"tools",repair:"tools",depot:"crate",
    laundry:"washer",bakery:"bread",grocer:"basket",guesthouse:"bed",office:"office",
    school:"school",library:"book",station:"fireHelmet"};
  function doorMark(b) {
    return {...gate(b.id),id:"door:"+b.id,type:"door",site:b.id,label:"进入"+b.name,icon:buildingIcons[b.type || b.id] || "home"};
  }
  const daySeconds = 135,
    nights = [43, 51, 60];
  // Each chapter gives the crew time for longer round trips. Players can still bar the door early.
  const dayLength = (s, day=s.day) => !s.campaign || day<=3 ? daySeconds : day<=7 ? 600 : day<=11 ? 690 : 780;
  const nightLength = (s, day=s.day) => day<=3 ? nights[day-1] : day<=7 ? 120 : day<=11 ? 150 : 180;
  const bossNight = s => s.campaign?.mode==="endless" ? (s.day-s.campaign.completedDay)%5===0 :
    s.day===3 || !!s.campaign && (s.day===7 || s.day===11 || s.campaign.finalArmed);
  const delivery = {
    partialAt: daySeconds * 3 / 11, leavesAt: daySeconds * 6 / 11, repair: 20,
    cart: { id: "supply", type: "event", place: "street", x: 8.08, y: 5.48, icon: "person", label: "交涉补给车" },
    drop: { id: "unload", type: "event", place: "street", x: 11.96, y: 5.48, icon: "wood", label: "帮老乔卸货" },
  };
  const keybox = { id: "keybox", type: "event", place: "street", x: 1.55, y: 5.46, icon: "key", label: "取检修钥匙" };
  const damper = { id: "damper", type: "event", place: "garage", x: 7.67, y: 1.04, icon: "damper", label: "拆液压缓冲器" };
  const salvageMark = {id:"salvage",type:"salvage",icon:"parts",seconds:4};
  const salvageSites = {
    2: {...salvageMark,place:"clinic", label:"诊所周转箱", x:4.97, y:3.48, cargo:{parts:1,pads:2,cloth:2}},
    3: {...salvageMark,place:"garage", label:"车间备品箱", x:5.45, y:3.63, cargo:{parts:2,pads:1,metal:2}},
  };
  const salvage = s => s.phase === "day" && !s.salvaged?.[s.day] ? salvageSites[s.day] : null;
  const fieldRules = { throwRange: 4.6, hearing: 4.5, ringing: 12, bowRange: 4.2, reload: 2.4, pickup: 1.6 };
  function freshField(sites) {
    const tins = buildings.reduce((n, b) => n + b.loot.filter((item, i) => item[1] === "food" && sites[b.id].looted[i]).length, 0);
    return { tins, bow: false, bolts: 0, reload: 0, lure: null, drops: [], thrown: 0, lured: 0, shots: 0, recovered: 0 };
  }
  function tossPoint(p, place = "street") {
    // Aim toward a nearby stretch of pavement, away from the player's loading spot.
    const here = City.tileAt(citySeed,p.x,p.y)?.origin || {x:0,y:0};
    const dx = p.x-here.x < 8 ? 2.8 : -2.8;
    const cy = here.y+(p.y-here.y < 5.4 ? 6.9 : 4.1);
    const choices = [{ x: p.x + dx, y: cy }, { x: p.x - dx, y: cy }, { x: p.x, y: cy }];
    return choices.find(q => validToss(p, q, place)) || { x: p.x, y: p.y };
  }
  function validToss(p, q, place = "street") {
    return dist(p, q) <= fieldRules.throwRange && walkable(place, q.x, q.y);
  }
  function bowTarget(s, reach = fieldRules.bowRange) {
    let target = null, best = reach;
    for (const e of s.enemies) {
      const d = dist(e, s.p);
      if (e.place === s.place && d <= best && streetVisible(s,e) && clearEdge(s.place, s.p, e)) { target = e; best = d; }
    }
    return target;
  }
  function applyCrewRepair(s, site) {
    const deal = s.delivery;
    if (s.day !== 2 || s.phase !== "night" || deal.status !== "shared") return 0;
    const used = Math.min(delivery.repair - deal.repairUsed, site.max - site.hp);
    if (used <= 0) return 0;
    site.hp += used;
    deal.repairUsed += used;
    deal.repaired = deal.repairUsed >= delivery.repair;
    return used;
  }
  const radio = {
    window: 35, pickup: 4, healthThreshold: 60, heal: 24, panelHits: 4,
    stops: {
      fieldKit: { id: "fieldKit", type: "pickup", place: "street", x: 5.02, y: 6.74, icon: "med", name: "随身急救包", location: "诊所西巷", label: "领取随身急救包" },
      gatePanel: { id: "gatePanel", type: "pickup", place: "street", x: 15.28, y: 5.46, icon: "board", name: "备用护板", location: "修车铺东口", label: "领取备用护板" },
    },
  };
  function freshAid() {
    return { order: null, kits: 0, panels: 0, kitsUsed: 0, hitsBlocked: 0 };
  }
  function radioAvailableToday(s) {
    return s.phase === "day" && !s.ending && s.day >= 2 &&
      s.aid.order?.day !== s.day && s.elapsed + radio.pickup < dayLength(s);
  }
  function canCallRadio(s) {
    return s.place === s.base && radioAvailableToday(s);
  }
  function reserveDrop(s, kind) {
    if (!Object.hasOwn(radio.stops, kind) || !canCallRadio(s)) return false;
    s.aid.order = { day: s.day, kind, status: "reserved", until: Math.min(dayLength(s), s.elapsed + radio.window) };
    return true;
  }
  function radioDrop(s) {
    const order = s.aid.order;
    if (!order || order.day !== s.day || order.status !== "reserved" || s.phase !== "day" ||
      s.ending || s.elapsed >= order.until) return null;
    return radio.stops[order.kind];
  }
  function newDelivery(day = 1, phase = "day", elapsed = 0) {
    const missed = day > 2 || (day === 2 && (phase === "night" || elapsed >= delivery.leavesAt));
    return { status: missed ? "gone" : "waiting", cargo: null, repaired: false, repairUsed: 0, pursuers: [], chaseUntil: 0 };
  }
  function dayOpportunity(s) {
    if (s.phase !== "day" || s.ending) return null;
    if (s.day === 2 && s.elapsed < delivery.leavesAt) {
      if (s.delivery.status === "waiting") return delivery.cart;
      if (s.delivery.status === "hauling") return delivery.drop;
    }
    if (s.day === 3 || (s.campaign && s.day>3)) {
      if (s.part === "locked") return keybox;
      if (s.part === "key") return damper;
    }
    return null;
  }
  function suppliesBeforeDusk(s) {
    if (s.phase !== "day" || s.ending) return [];
    const event = dayOpportunity(s);
    const damper = s.campaign ? null : "液压缓冲器";
    const truckOrPart = {supply:"老乔的补给车", unload:"卸货分成与手推车", keybox:damper, damper};
    const radioSupply = radioDrop(s)?.name || (radioAvailableToday(s) ? "电台补给" : "");
    return [truckOrPart[event?.id], radioSupply, salvage(s)?.label].filter(Boolean);
  }
  function supplyShare(elapsed, split) {
    const early = elapsed < delivery.partialAt;
    if (split) return early ? { wood: 2, metal: 1 } : { wood: 1, metal: 0 };
    return early ? { wood: 4, metal: 3 } : { wood: 2, metal: 1 };
  }
  function supplyManifest(elapsed) {
    const early=elapsed<delivery.partialAt;
    const total={...supplyShare(elapsed,false),timber:early ? 2 : 1};
    const player={...supplyShare(elapsed,true),timber:early ? 1 : 0};
    const du={wood:total.wood-player.wood,metal:total.metal-player.metal,timber:total.timber-player.timber};
    return {total,player,du};
  }
  function cartCrew(elapsed) {
    const trip = (elapsed % 16) / 8;
    const offset = trip < 1 ? trip : 2 - trip;
    return [{ x: 8.46, y: 5.71 }, { x: 8.74 + 3.3 * offset, y: 5.39, moving: true }];
  }
  const spawnTimes = [
    [5, 9, 15, 24, 25.5, 32],
    [4, 6.5, 11.5, 16.2, 16.9, 18, 22, 30.8, 31.2, 31.4, 36],
    [3, 5, 8, 10, 13, 15, 23, 25, 27, 32, 34, 37, 41, 43, 46, 47.5],
  ];
  const laterWaves = [[120,6],[150,7],[180,9]].map(([length,count])=>
    Array.from({length:3*count},(_,i)=>6+Math.floor(i/count)*(length-20)/3+(i%count)*2.1));
  // Three bursts leave time to mend the door and collect finished gear between attacks.
  const campaignWaves = Array.from({length:20}, (_,n) => {
    const day = n+4, total = Math.min(40, day+15+(day>=8 ? 1 : 0)+(day>=12 ? 1 : 0));
    const gap = (nightLength({day})-20)/3, times = [];
    for (let group=0; group<3; group++) {
      const count = Math.floor((group+1)*total/3)-times.length;
      for (let j=0; j<count; j++) times.push(6+group*gap+j*2.1);
    }
    return times;
  });
  const reinforced = s => s.campaign && s.day>=4 && (s.phase!=="night" || s.watchPattern===2);
  function waveTimes(s) {
    if (s.day<=3) return spawnTimes[s.day-1];
    if (reinforced(s)) return campaignWaves[Math.min(s.day-4,campaignWaves.length-1)];
    return laterWaves[s.day<=7 ? 0 : s.day<=11 ? 1 : 2];
  }
  function waveKind(s,i) {
    if (bossNight(s) && i===6) return "heavy";
    const extraFast = reinforced(s) && s.day>=8 && i%6===4 &&
      i>=Math.floor(waveTimes(s).length*(s.day>=12 ? 1 : 2)/3);
    return s.day>1 && (i%3===2 || extraFast) ? "fast" : "ordinary";
  }
  function bruteHealth(s) {
    return heavyAttack.hp + (reinforced(s) ? 4*Math.min(4,Math.floor((s.day-3)/4)) : 0);
  }
  const heavyAttack = {
    hp: 28, windup: 1.8, recovery: 2.6, radius: 1.45,
    doorDamage: 24, coreDamage: 20, bodyDamage: 18,
  };
  // Defeat animation runs on the watch clock and stays separate from health and movement.
  const defeatCues = {
    fast: { life: 0.34, fallAt: 0.025, landAt: 0.13, fadeAt: 0.20 },
    normal: { life: 0.45, fallAt: 0.045, landAt: 0.19, fadeAt: 0.28 },
    heavy: { life: 0.93, fallAt: 0.15, landAt: 0.48, fadeAt: 0.66 },
  };
  const defeatCue = (enemy) => defeatCues[enemy.elite ? "heavy" : enemy.fast ? "fast" : "normal"];
  function nightSpawn(index, shelter, base=shelter?.id) {
    const district=City.district(districtOf(base));
    const west = district ? 0.09 : -0.42, east = 16.46;
    const fromEast = shelter ? east - shelter.door < shelter.door - west : index % 2 === 1;
    const p = { x: fromEast ? east : west, y: 4.5 + (index % 3) * 0.48 };
    return district ? City.point(district,p) : p;
  }
  function slamPoint(base, enemyPlace, viewPlace) {
    if (outdoor(enemyPlace)) {
      if (outdoor(viewPlace)) return gate(base,3.64);
      if (viewPlace === base) return { x: 2.24, y: 4.82 };
    } else if (viewPlace === base && enemyPlace === base) return { x: 2.8, y: 3.45 };
    return null;
  }
  function advanceSlam(enemy, dt, atTarget) {
    if (enemy.recovery > 0) {
      enemy.recovery = Math.max(0, enemy.recovery - dt);
    } else if (enemy.windup > 0) {
      enemy.windup = Math.max(0, enemy.windup - dt);
      if (!enemy.windup) {
        enemy.recovery = heavyAttack.recovery;
        return "impact";
      }
    } else if (atTarget) {
      enemy.windup = heavyAttack.windup;
      return "windup";
    }
    return "";
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function newSite(b) {
    return {hp:b.hp,max:b.hp,core:40,looted:b.loot.map(()=>false),queue:[],lamp:false,
      kits:0,brace:null,panelHits:0,stock:0,materials:{}};
  }
  function fresh(seed = City.defaultSeed) {
    const sites = Object.fromEntries(buildings.map(b=>[b.id,newSite(b)]));
    return {
      version: 1,
      citySurface: 2,
      citySeed: City.seedValue(seed),
      cityVisits: {},
      cityHazards: {},
      pins: [],
      day: 1,
      phase: "day",
      elapsed: 0,
      started: false,
      base: "home",
      place: "street",
      p: { x: 2.75, y: 4.05, hp: 100 },
      sites,
      bag: { wood: 2, metal: 1, cloth: 0, food: 1, parts: 0, pads: 0 },
      delivery: newDelivery(),
      field: freshField(sites),
      aid: freshAid(),
      part: "locked",
      recruited: false,
      foeCount: 0,
      scavenged: 0,
      moves: 0,
      crafted: 0,
      survived: 0,
      enemies: [],
      waveIndex: 0,
      nextSpawn: 2,
      serial: 0,
      nightBase: null,
      ending: null,
      journal: ["第 1 轮 · 抵达西岸街区"],
    };
  }
  function partitions(id) {
    const a = layouts[id],
      s = a.split,
      o = a.opening,
      d = a.yDivide,
      h = a.insideDoor;
    return [
      [s, 0, s, o - 0.57],
      [s, o + 0.57, s, 5.35],
      [s, d, h - 0.55, d],
      [h + 0.55, d, 8.65, d],
    ];
  }
  const partitionsByPlace = Object.fromEntries(buildings.map((b) => [b.id, partitions(b.id)]));
  // The receiving aisle wraps around a short return at the stockroom doorway.
  partitionsByPlace.annex = [[0,3.68,6.2,3.68],[6.2,2.77,6.2,3.68],[7.4,3.68,8.65,3.68]];
  const walls = id => partitionsByPlace[layout(id)];
  const solids = {
    annex: [[4.98, 0.42, 2.7, 0.73], [0.46, 0.45, 1.8, 0.85]],
    home: [
      [0.3, 0.23, 1.28, 0.52],
      [6.86, 2.67, 1.27, 0.69],
    ],
    clinic: [
      [6.55, 3.06, 1.43, 0.68],
      [6.55, 4.28, 1.43, 0.68],
    ],
    garage: [
      [0.8, 2.27, 1.51, 0.6],
      [6.17, 2.76, 1.51, 0.65],
    ],
  };
  const barriers = Object.fromEntries(
    Object.entries(solids).map(([place, boxes]) => [
      place,
      [
        ...(partitionsByPlace[place] || []),
        ...boxes.flatMap(([x, y, w, h]) => [
          [x, y, x + w, y],
          [x + w, y, x + w, y + h],
          [x, y + h, x + w, y + h],
          [x, y, x, y + h],
        ]),
      ],
    ]),
  );
  function segmentDistance(x, y, ax, ay, bx, by) {
    const dx = bx - ax,
      dy = by - ay,
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - dx * t, y - ay - dy * t);
  }
  function walkable(place, x, y) {
    if (outdoor(place)) return City.walkable(citySeed,x,y);
    if (x < 0.3 || x > 8.3 || y < 0.34 || y > 5.06) return false;
    const room=layout(place);
    if (!solids[room] || solids[room].some(([ax, ay, w, h]) => x >= ax && x <= ax + w && y >= ay && y <= ay + h))
      return false;
    return barriers[room].every((s) => segmentDistance(x, y, ...s) > 0.15);
  }
  function restoreAnnexFooting(p) {
    if (!partitionsByPlace.annex.some(w=>segmentDistance(p.x,p.y,...w)<=.15)) return;
    // Older runs could save on the footprint of the new partition.
    for (const [dx,dy] of [[0,.18],[0,-.18],[.18,0],[-.18,0],[.18,.18],[-.18,.18],[.18,-.18],[-.18,-.18]]) {
      if (walkable("annex",p.x+dx,p.y+dy)) { p.x+=dx; p.y+=dy; return; }
    }
  }
  function clearEdge(place, a, b) {
    const dx = b.x - a.x,
      dy = b.y - a.y;
    if (outdoor(place)) {
      const samples=Math.max(1,Math.ceil(Math.hypot(dx,dy)/0.14));
      for(let i=0;i<=samples;i++) {
        if (!walkable(place,a.x+dx*i/samples,a.y+dy*i/samples)) return false;
      }
      return true;
    }
    for (const [ax, ay, bx, by] of barriers[layout(place)]) {
      const sx = bx - ax,
        sy = by - ay,
        den = dx * sy - dy * sx;
      if (Math.abs(den) > 1e-8) {
        const t = ((ax - a.x) * sy - (ay - a.y) * sx) / den,
          u = ((ax - a.x) * dy - (ay - a.y) * dx) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return false;
      }
      if (
        Math.min(
          segmentDistance(ax, ay, a.x, a.y, b.x, b.y),
          segmentDistance(bx, by, a.x, a.y, b.x, b.y),
          segmentDistance(a.x, a.y, ax, ay, bx, by),
          segmentDistance(b.x, b.y, ax, ay, bx, by),
        ) <= 0.15
      )
        return false;
    }
    return true;
  }
  function cupboardArt(place,index,empty) {
    if (empty) return "empty";
    if (place==="home" && index===1) return "wrap";
    if (index===0 && (place==="clinic" || City.building(place)?.type==="pharmacy")) return "medical";
    return "plain";
  }
  function objects(s) {
    const opportunity = dayOpportunity(s);
    const bolts = s.field.drops.filter(d => d.place === s.place).map(d => ({
      ...d, type: "bolt", icon: "bolt", label: "拾弩箭" + (d.count > 1 ? " ×" + d.count : ""),
    }));
    if (outdoor(s.place)) {
      const doors = City.nearby(citySeed,s.p,2,3).flatMap(t=>(t.hub ? buildings : t.buildings).map(doorMark))
        .filter(mark=>dist(s.p,mark)<=26);
      if (opportunity?.place === s.place) doors.push(opportunity);
      const drop = radioDrop(s);
      if (drop?.place === s.place) doors.push(drop);
      return doors.concat(bolts);
    }
    const b = building(s.place),
      l = layouts[layout(b.id)],
      site = s.sites[b.id];
    const out = b.loot.map((v, i) => ({
      id: "loot:" + i,
      type: "loot",
      index: i,
      x: l.points[i][0],
      y: l.points[i][1],
      label: site.looted[i] ? v[0] + " · 已搜过" : "搜索" + v[0],
      icon: "search",
      empty: site.looted[i],
      cupboard: cupboardArt(b.id,i,site.looted[i]),
    }));
    out.push(
      { id: "exit", type: "exit", x: 2.24, y: 4.91, label: "回到街上", icon: "door" },
      {
        id: "bench",
        type: "bench",
        x: l.bench[0],
        y: l.bench[1],
        label: s.base === b.id ? "打开工作台" : "在这里建立基地",
        icon: s.base === b.id ? "tools" : "flag",
      },
    );
    if (b.id === "clinic" && !s.recruited)
      out.push({ id: "npc", type: "npc", x: 3.05, y: 3.52, label: "招募阿岚", icon: "person" });
    if (opportunity?.place === s.place) out.push(opportunity);
    const cache = salvage(s);
    if (cache?.place === s.place) out.push(cache);
    return out.concat(bolts);
  }
  function path(place, from, to) {
    if (!(walkable(place,from.x,from.y) && walkable(place,to.x,to.y))) return [];
    if (clearEdge(place, from, to)) return [{ x: to.x, y: to.y }];
    if (!outdoor(place)) return gridPath(place,from,to);
    const start=City.tileAt(citySeed,from.x,from.y), goal=City.tileAt(citySeed,to.x,to.y);
    if (start.id===goal.id) return gridPath(place,from,to,start);
    const {places}=City.make(citySeed);
    for (const shortcuts of [true,false]) {
      let tile=start,last=from;
      const steps=City.route(citySeed,start.id,goal.id,shortcuts), route=[];
      for(const id of steps) {
        const next=places.get(id), across=City.crossing(tile,next);
        const leg=clearEdge(place,last,across) ? [across] : gridPath(place,last,across,tile);
        if (!leg.length) break;
        route.push(...leg);
        last=across;
        tile=next;
      }
      if (tile!==goal) continue;
      const tail=clearEdge(place,last,to) ? [{x:to.x,y:to.y}] : gridPath(place,last,to,tile);
      if (tail.length) return route.concat(tail);
    }
    return [];
  }
  const hearing={steps:1.12,felt:.64};
  const hubSleepers=[{x:4.68,y:5.84},{x:11.58,y:5.12},{x:2.01,y:5.76}];
  function districtSleepers(tile,day,campaign) {
    if (tile.hub) return [hubSleepers[day===3 ? 2 : 0],hubSleepers[1]].slice(0,day===1 ? 1 : 2);
    const at=tile.variant, positions=[City.point(tile,{x:4.1+2.2*at,y:at%2 ? 4.25 : 6.47})];
    if (campaign && day>=4 && at<(day>=12 ? 3 : day>=8 ? 2 : 1)) {
      const x=at%2 ? 3.2 : 13.8;
      positions.push(City.point(tile,{x,y:8.7}));
      if (day>=12 && tile.zone===3) positions.push(City.point(tile,{x:17-x,y:8.2}));
    }
    return positions;
  }
  const pathClearance=(p,points)=>points.reduce((best,b,i)=>i ?
    Math.min(best,segmentDistance(p.x,p.y,points[i-1].x,points[i-1].y,b.x,b.y)) : best,Infinity);
  function linenTinPocket(cut,leg,pass,guard) {
    const side=Math.atan2(guard.y-pass.y,guard.x-pass.x);
    for (const lead of [2.8,2.1,3.5,1.8,4.2]) {
      let next=leg, from=pass, left=lead;
      while (next>0) {
        const a=cut[next-1], length=dist(from,a);
        if (length>left) {
          from={x:from.x+(a.x-from.x)*left/length,y:from.y+(a.y-from.y)*left/length};
          break;
        }
        from=a; left-=length; next--;
      }
      if (dist(from,guard)<1.6 || pathClearance(guard,[...cut.slice(0,next),from])<hearing.steps+.12) continue;
      for (const turn of [0,.5,-.5,1,-1,1.55,-1.55,2.15,-2.15,Math.PI]) for (const reach of [2.3,1.6,3,4,1.2]) {
        const angle=side+turn, drain={x:guard.x+reach*Math.cos(angle),y:guard.y+reach*Math.sin(angle)};
        if (!validToss(from,drain) || pathClearance(drain,cut)<1.45 || dist(from,drain)<1.55 || !clearEdge("street",from,drain)) continue;
        if (!clearEdge("street",guard,drain)) {
          // A recessed drain can be audible around the corner. Leave time to reach it while it rings.
          const detour=path("street",guard,drain);
          if (!detour.length || pathClearance(from,[guard,...detour])<hearing.steps ||
              detour.reduce((length,p,i)=>length+dist(i ? detour[i-1] : guard,p),0)>fieldRules.ringing/2) continue;
        }
        return {from,drain,next};
      }
    }
    return null;
  }
  function linenVerge(walk,point) {
    if (!walk) return point;
    const clear=p=>pathClearance(p,walk.cut)>hearing.steps+.18 && pathClearance(p,walk.outer)>hearing.steps+.32;
    if (clear(point)) return point;
    const tile=City.tileAt(citySeed,point.x,point.y);
    for (const radius of [1.65,3.3,4.95]) for (const [dx,dy] of [[0,1],[1,0],[-1,0],[0,-1],[1,1],[-1,1]]) {
      const p={x:point.x+dx*radius,y:point.y+dy*radius};
      if (City.tileAt(citySeed,p.x,p.y)===tile && walkable("street",p.x,p.y) && clear(p)) return p;
    }
    return point;
  }
  let lastLinenWalk;
  function linenWalk(pharmacy,laundry) {
    if (!building(pharmacy) || !building(laundry)) return null;
    if (lastLinenWalk?.pharmacy===pharmacy && lastLinenWalk.laundry===laundry) return lastLinenWalk.plan;
    const from=gate(pharmacy,3.91), to=gate(laundry), candidates=[];
    const verges=City.make(citySeed).tiles.filter(t=>
      Math.abs(t.origin.x+8-(from.x+to.x)/2)<Math.abs(from.x-to.x)/2+30 &&
      Math.abs(t.origin.y+5-(from.y+to.y)/2)<Math.abs(from.y-to.y)/2+18)
      .flatMap(t=>t.hub ? hubSleepers : districtSleepers(t,12,true));
    function add(bends) {
      const points=[from];
      let length=0;
      for (const end of [...bends,to]) {
        const start=points.at(-1), d=dist(start,end);
        if (d<.015) continue;
        if (!clearEdge("street",start,end)) return;
        points.push(end); length+=d;
      }
      const clearance=Math.min(...verges.map(p=>pathClearance(p,points)));
      candidates.push({points,length,clearance});
    }
    add([]);
    add(path("street",from,to));
    const tiles=new Set([City.tileAt(citySeed,from.x,from.y),City.tileAt(citySeed,to.x,to.y)]);
    for (const tile of tiles) {
      const o=tile.origin, buildings=City.buildingsIn(tile);
      if (Math.abs(to.y-from.y)>2) {
        const lanes=[City.junction.x,City.bounds.west+.7,City.bounds.east-.7];
        for (let i=1;i<buildings.length;i++) lanes.push((buildings[i-1].x+buildings[i-1].w+buildings[i].x)/2);
        for (const local of lanes) {
          const x=o.x+local;
          add([{x,y:from.y},{x,y:to.y}]);
        }
      }
      if (Math.abs(to.x-from.x)>2) for (const local of [4.1,5.25,7.65,9.85]) {
        const y=o.y+local;
        add([{x:from.x,y},{x:to.x,y}]);
      }
    }
    function pair() {
      candidates.sort((a,b)=>Number(b.clearance>=hearing.felt+.08)-Number(a.clearance>=hearing.felt+.08) || a.length-b.length);
      for (const cut of candidates) {
        const outer=candidates.filter(r=>r.length>=cut.length+5.5)
          .sort((a,b)=>Number(b.clearance>=hearing.steps+.18)-Number(a.clearance>=hearing.steps+.18) ||
            Math.abs(a.length-cut.length-12)-Math.abs(b.length-cut.length-12));
        for (const wide of outer) {
          for (let i=1;i<cut.points.length;i++) {
            const a=cut.points[i-1], b=cut.points[i], d=dist(a,b);
            if (d<2.8) continue;
            for (const t of [.5,.3,.7]) for (const side of [-1,1]) {
              const pass={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
              const offset=side*(hearing.steps+hearing.felt)/2;
              const guard={x:pass.x-(b.y-a.y)/d*offset,y:pass.y+(b.x-a.x)/d*offset};
              if (!clearEdge("street",pass,guard) || dist(guard,from)<2.1 || dist(guard,to)<2.1 ||
                  pathClearance(guard,cut.points)<hearing.felt+.1 || pathClearance(guard,wide.points)<2.25) continue;
              const tin=linenTinPocket(cut.points,i,pass,guard);
              if (tin) return {cut:cut.points,outer:wide.points,guard,pass,tin};
            }
          }
        }
      }
      return null;
    }
    let plan=pair();
    if (!plan) {
      // When buildings across district lines block every right-angle shortcut, use the outer pavement.
      const tile=City.tileAt(citySeed,to.x,to.y);
      for (const x of [1,8.35,15.8]) {
        const corner=City.point(tile,{x,y:9.85});
        const out=path("street",from,corner), back=path("street",corner,to);
        if (out.length && back.length) add([...out,...back]);
      }
      plan=pair();
    }
    if (plan) {
      plan.chalk=[];
      const {x,y}=plan.tin.drain;
      const grill=(dx,dy)=>({x:x+dx,y:y+dy});
      plan.chalk.push({lane:"drain",points:[grill(-.28,-.17),grill(.28,-.17),grill(.28,.17),grill(-.28,.17),grill(-.28,-.17)]});
      for (const dx of [-.16,0,.16]) plan.chalk.push({lane:"drain",points:[grill(dx,-.17),grill(dx,.17)]});
      for (const lane of ["cut","outer"]) {
        const points=plan[lane];
        for (let i=1;i<points.length;i++) {
          const a=points[i-1], b=points[i], d=dist(a,b), dx=(b.x-a.x)/d,dy=(b.y-a.y)/d;
          for (let n=1;n<d-.35;n+=4.5) {
            const x=a.x+n*dx,y=a.y+n*dy;
            const tip={x:x+.18*dx,y:y+.18*dy};
            plan.chalk.push({lane,points:[{x:x-.12*dx-.14*dy,y:y-.12*dy+.14*dx},tip,
              {x:x-.12*dx+.14*dy,y:y-.12*dy-.14*dx}]});
          }
        }
      }
    }
    lastLinenWalk={pharmacy,laundry,plan};
    return plan;
  }
  // Only bends around nearby buildings or interior partitions need the fine grid.
  function gridPath(place,from,to,tile) {
    const step = 0.28,
      {west,east,north,south}=City.bounds,
      maxX = tile ? Math.ceil((east-west)/step) : 33,
      maxY = tile ? Math.ceil((south-north)/step) : 21,
      ox = tile ? tile.origin.x+west+0.08 : 0.02,
      oy = tile ? tile.origin.y+north+0.08 : 0.03;
    const cv = (v, o) => Math.round((v - o) / step),
      pos = (i, j) => ({ x: ox + i * step, y: oy + j * step });
    const valid = (i, j) =>
      i >= 0 && j >= 0 && i < maxX && j < maxY && walkable(place, ox + i * step, oy + j * step);
    function nearest(p) {
      const ii = cv(p.x, ox),
        jj = cv(p.y, oy);
      let best = null,
        bestDist = Infinity;
      for (let u = -3; u <= 3; u++)
        for (let v = -3; v <= 3; v++)
          if (valid(ii + u, jj + v)) {
            const a = pos(ii + u, jj + v),
              dd = dist(a, p);
            if (dd < bestDist && clearEdge(place, p, a)) {
              best = [ii + u, jj + v];
              bestDist = dd;
            }
          }
      return best;
    }
    const a = nearest(from),
      b = nearest(to);
    if (!a || !b) return [];
    const start = a[1] * maxX + a[0],
      end = b[1] * maxX + b[0],
      prev = new Int16Array(maxX * maxY).fill(-1),
      open = [start];
    prev[start] = start;
    for (let n = 0; n < open.length && prev[end] < 0; n++) {
      const at = open[n],
        i = at % maxX,
        j = (at / maxX) | 0;
      for (const [di, dj] of [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        const ni = i + di,
          nj = j + dj,
          id = nj * maxX + ni;
        if (!valid(ni, nj) || prev[id] >= 0) continue;
        if (di && dj && (!valid(i + di, j) || !valid(i, j + dj))) continue;
        if (!clearEdge(place, pos(i, j), pos(ni, nj))) continue;
        prev[id] = at;
        open.push(id);
      }
    }
    if (prev[end] < 0) return [];
    const list = [];
    for (let at = end; at !== start; at = prev[at]) list.push(pos(at % maxX, (at / maxX) | 0));
    list.push(pos(a[0], a[1]));
    list.reverse();
    list.push({ x: to.x, y: to.y });
    const turns = [];
    let last = from;
    for (let i = 0; i < list.length; ) {
      let j = i;
      while (j + 1 < list.length && clearEdge(place, last, list[j + 1])) j++;
      turns.push(list[j]);
      last = list[j];
      i = j + 1;
    }
    return turns;
  }
  function walkTo(p, goal, amount, place) {
    const d = dist(p, goal);
    if (d < 0.00001) return true;
    const f = Math.min(1, amount / d),
      nx = p.x + (goal.x - p.x) * f,
      ny = p.y + (goal.y - p.y) * f;
    if (walkable(place, nx, ny)) {
      p.x = nx;
      p.y = ny;
    } else if (walkable(place, nx, p.y)) p.x = nx;
    else if (walkable(place, p.x, ny)) p.y = ny;
    return dist(p, goal) < 0.00001;
  }
  return {
    buildings,
    byId,
    building, outdoor, districtOf, currentDistrict, layout, gate, doorMark, setCity, newSite, lightSources,
    setEdition, daylight, hasHandLamp, darkHall, hallVisible, streetVisible, visibleFoes, visibleEffect, visibleWindup, hallPools, cupboardArt,
    layouts,
    resources, salvage,
    recipes,
    fieldRules, freshField, tossPoint, validToss, bowTarget, applyCrewRepair,
    delivery, newDelivery, dayOpportunity, suppliesBeforeDusk, supplyShare, supplyManifest, cartCrew,
    radio, freshAid, canCallRadio, reserveDrop, radioDrop,
    daySeconds, dayLength, nightLength, waveTimes, waveKind, bruteHealth, bossNight,
    nights,
    spawnTimes,
    heavyAttack,
    defeatCue,
    nightSpawn,
    slamPoint,
    advanceSlam,
    fresh,
    dist,hearing,districtSleepers,linenWalk,linenVerge,
    walls, restoreAnnexFooting,
    walkable,
    objects,
    path,
    walkTo,
  };
})();

const Transport = (() => {
  const carry=10, wear=0.24, damperSize=2;
  const specs={
    pickup:{name:"旧皮卡",speed:8.25,noise:3.5,tank:6,fuelRate:0.05,capacity:6,start:{x:13.13,y:7.02,condition:54,ready:false}},
    sedan:{name:"小轿车",speed:9.1,noise:2.5,tank:4,fuelRate:0.03,capacity:3,start:{x:1.96,y:7.54,condition:76,ready:true}},
    truck:{name:"货车",speed:6.4,noise:5,tank:10,fuelRate:0.09,capacity:10,start:{x:8.87,y:8.71,condition:70,ready:true}},
  };
  const ids=Object.keys(specs);
  const rack={id:"vehicle-spares",type:"vehicle-spares",label:"检查维修备件箱",icon:"battery",x:3.43,y:3.3};
  const actions=[
    {id:"battery",label:"安装备用电瓶",icon:"battery",seconds:3},
    {id:"refuel",label:"加油",icon:"fuel",seconds:2.5},
    {id:"repair",label:"使用维修箱",icon:"toolkit",seconds:3},
    {id:"muffler",label:"安装消音器",icon:"muffler",seconds:4},
    {id:"load",label:"把手上的货装车",icon:"crate",seconds:3},
    {id:"take",label:"从车上取货",icon:"crate",seconds:2},
    {id:"unload",label:"卸入据点",icon:"home",seconds:3},
    {id:"board",label:"上车驾驶",icon:"pickup",seconds:0},
  ];
  const liters=value=>Math.max(0,value).toFixed(1);
  const get=(s,id)=>ids.includes(id) ? s.transport[id] : null;
  const fleet=s=>ids.map(id=>s.transport[id]);
  const driver=s=>s.transport[ids.find(id=>s.transport[id].driving)];
  const spec=car=>specs[car.id];
  const speed=car=>spec(car).speed*(car.quiet ? 0.65 : 1);
  const noiseRadius=(car,quiet=car.quiet)=>spec(car).noise*(car.muffler ? 0.5 : 1)*(quiet ? 0.4 : 1);
  const drivingMode=car=>(car.quiet ? "低噪慢行" : "常速")+" · 车声 "+Math.round(noiseRadius(car)*100)/100+" 格";
  const parcelSlots=holder=>typeof Rebuild==="undefined" ? 0 : Rebuild.parcelSlots(holder);
  const ordinarySlots=car=>car.wood+(car.damper ? damperSize : 0)+Households.materialCount(car.materials);
  const used=car=>ordinarySlots(car)+parcelSlots(car);
  const space=car=>spec(car).capacity-used(car);
  const cargoText=(wood,damper,goods)=>[wood>0 ? "撑木 ×"+wood : "",damper ? "液压缓冲器 ×1" : "",
    Households.materialCount(goods) ? Households.materialText(goods) : ""].filter(Boolean).join("、") || "空车";
  function loadText(car) {
    return [ordinarySlots(car) ? cargoText(car.wood,car.damper,car.materials) : "",
      parcelSlots(car) ? Rebuild.parcelLabel(car) : ""].filter(Boolean).join(" · ") || "空车";
  }
  function initialize(s) {
    const t=s.transport ??= {};
    const number=(n,max)=>Number.isFinite(n) ? Math.max(0,Math.min(max,n)) : 0;
    t.fuel=number(t.fuel,carry);
    t.battery=Math.floor(number(t.battery,1));
    t.kits=Math.floor(number(t.kits,1000));
    t.mufflers=Math.floor(number(t.mufflers,1000));
    t.sparesTaken=t.sparesTaken===true;
    t.fuelTaken ??= {};
    t.depotTaken ??= {};
    let mounted=false, damperStored=false;
    for (const id of ids) {
      const {start,tank,capacity}=specs[id];
      const car=t[id] ??= {...start};
      car.id=id;
      if (!Street.walkable("street",car.x,car.y)) { car.x=start.x; car.y=start.y; }
      car.fuel=number(car.fuel,tank);
      car.condition=number(car.condition,100);
      car.dir=car.dir===-1 ? -1 : 1;
      car.ready=car.ready===true;
      car.quiet=car.quiet===true;
      car.muffler=car.muffler===true;
      car.driving=!mounted && car.driving===true && car.ready && car.fuel>0 && car.condition>0 && Street.outdoor(s.place);
      if (car.driving) { mounted=true; car.x=s.p.x; car.y=s.p.y; }
      car.damper=!damperStored && s.part==="vehicle" && car.damper===true;
      damperStored ||= car.damper;
      const room=Math.max(0,capacity-parcelSlots(car)-(car.damper ? damperSize : 0));
      car.wood=Math.floor(number(car.wood,room));
      car.materials=Households.pickMaterials(car.materials || {},room-car.wood);
    }
    if (s.part==="vehicle" && !damperStored) s.part="carried";
  }
  const range=(car,fuel=car.fuel)=>Math.min(fuel/spec(car).fuelRate,car.condition/wear);
  const fuelSpace=s=>Math.max(0,carry-s.transport.fuel);
  const near=(s,car)=>Street.outdoor(s.place) && Street.dist(s.p,car)<1.15;
  function atRepairShop(s,car) {
    const tile=City.tileAt(s.citySeed,car.x,car.y);
    return tile && City.buildingsIn(tile).some(b=>(b.id==="garage" || b.type==="repair") && Street.dist(car,Street.gate(b.id))<2);
  }
  const stopAt=(s,id)=>City.make(s.citySeed).fuel.get(id);
  const atFuelStop=(s,stop)=>!!stop && Street.outdoor(s.place) && Street.dist(s.p,stop)<.95;
  const stock=(s,stop)=>Math.max(0,stop.stock-(s.transport.fuelTaken[stop.id]||0));
  const fuelInView=(position,stop)=>Street.dist(position,stop)<22;
  const nearbyFuel=(s,position)=>City.nearby(s.citySeed,position,1,2)
    .flatMap(tile=>tile.fuelStops.filter(stop=>fuelInView(position,stop)));
  const mark=car=>({id:car.id,type:"vehicle",x:car.x,y:car.y,icon:car.id,name:spec(car).name,
    label:spec(car).name+(used(car) ? " · "+used(car)+"/"+spec(car).capacity : "")});
  function marks(s) {
    if (s.place==="garage") return s.transport.sparesTaken ? [] : [rack];
    if (!Street.outdoor(s.place)) return [];
    const out=fleet(s).filter(car=>!car.driving && Street.dist(s.p,car)<26).map(mark);
    for (const tile of City.nearby(s.citySeed,s.p,1,2)) {
      const depot=tile.depot;
      if (depot && Street.dist(s.p,depot)<19) {
        const count=Households.materialCount(depotStock(s,depot));
        out.push({id:depot.id,type:"depot",x:depot.x,y:depot.y,icon:"crate",
          label:"货仓备料 · "+(count ? "余 "+count+" 件" : "已取空"),empty:!count});
      }
      for (const stop of tile.fuelStops) {
        if (!fuelInView(s.p,stop)) continue;
        const left=stock(s,stop);
        out.push({id:stop.id,type:"vehicle-fuel",x:stop.x,y:stop.y,icon:"fuel",
          label:stop.name+" · "+(left>0.001 ? "余 "+liters(left)+" L" : "已取空"),empty:left<=0.001});
      }
    }
    return out;
  }
  function stations(s) {
    return Array.from(City.make(s.citySeed).fuel.values()).filter(o=>o.kind==="station")
      .map(o=>({id:o.id,name:o.name,x:o.x,y:o.y,stock:liters(stock(s,o)),available:stock(s,o)>0.001}));
  }
  const depotAt=(s,id)=>City.make(s.citySeed).depots.get(id);
  function depotStock(s,spot) {
    const taken=s.transport.depotTaken[spot.id] || {};
    return Object.fromEntries(Object.entries(spot.stock).map(([k,n])=>[k,Math.max(0,n-(taken[k] || 0))]));
  }
  function depots(s) {
    return Array.from(City.make(s.citySeed).depots.values(),spot=>{
      const {id,name,x,y}=spot, count=Households.materialCount(depotStock(s,spot));
      return {id,name,x,y,count};
    });
  }
  function atDepot(s,spot,car) {
    return s.phase==="day" && Street.outdoor(s.place) && Street.dist(s.p,spot)<0.95 &&
      (!car || (near(s,car) && Street.dist(car,spot)<0.95));
  }
  function takeDepot(s,spot,car,wanted) {
    if (!atDepot(s,spot,car) || car?.driving) return {};
    const goods=Households.pickMaterials(depotStock(s,spot),car ? space(car) : Households.bagSpace(s),wanted);
    if (!Households.materialCount(goods)) return goods;
    const t=s.transport, taken=t.depotTaken[spot.id] ??= {};
    const dest=car ? car.materials : s.block.materialBag;
    Households.transfer(null,dest,goods);
    Households.transfer(null,taken,goods);
    Households.record(s,(car ? spec(car).name+"装上" : "装入料袋 · ")+Households.materialText(goods)+" · "+spot.name,
      {kind:"depotLoad",goods,vehicle:car?.id,depot:spot.id});
    return goods;
  }
  function collect(s,id) {
    const t=s.transport;
    if (id===rack.id && !t.sparesTaken && s.place==="garage" && Street.dist(s.p,rack)<0.95) {
      t.sparesTaken=true;
      t.battery++;
      t.kits++;
      return "找到备用电瓶和便携维修箱";
    }
    const stop=stopAt(s,id);
    if (!atFuelStop(s,stop)) return "";
    const space=fuelSpace(s);
    if (space<0.001) return "随身汽油桶已满";
    const amount=Math.min(space,stock(s,stop));
    if (amount<0.001) return "这里的汽油已取空";
    t.fuel+=amount;
    t.fuelTaken[id]=(t.fuelTaken[id]||0)+amount;
    return "取到汽油 "+liters(amount)+" L";
  }
  function pileAmount(s,car,pile) {
    const spot=Households.piles[pile];
    return spot && s.phase==="day" && near(s,car) && Street.dist(car,spot)<0.95 ?
      Math.min(space(car),s.block.piles[pile]) : 0;
  }
  function loadPile(s,car,pile,limit) {
    const n=Households.takePublicWood(s,pile,Math.min(limit,pileAmount(s,car,pile)));
    if (!n) return "木堆里没有能装上车的撑木";
    car.wood+=n;
    const text=spec(car).name+"装上撑木 ×"+n;
    Households.record(s,text+" · "+Households.piles[pile].name);
    return text+" · 载货 "+used(car)+"/"+spec(car).capacity;
  }
  const atUnloadPoint=(point,gate)=>Street.dist(point,gate)<0.95;
  const unloadNear=(s,car)=>near(s,car) && atUnloadPoint(car,Street.gate(s.base)) && atUnloadPoint(s.p,Street.gate(s.base));
  function unload(s,car) {
    if (!unloadNear(s,car) || !used(car)) return "";
    const name=spec(car).name, text=loadText(car);
    if (car.wood || car.damper) Households.unloadCargo(s,car.wood,car.damper,"motor",name);
    Households.depositMaterials(s,car.materials,name+"卸下");
    if (parcelSlots(car)) Rebuild.storeParcels(s,car);
    car.wood=0;
    car.damper=false;
    car.materials={};
    car.driving=false;
    return text;
  }
  const canTakeDamper=(s,car)=>car.damper && !s.block.haul && !s.aid.panels && s.delivery.status!=="hauling";
  function blocked(s,car,id) {
    const t=s.transport, {name,tank}=spec(car);
    if (!near(s,car)) return "走到"+name+"旁";
    if (driver(s)) return "停车后操作";
    switch (id) {
      case "battery": return car.ready ? "电瓶已安装" : !t.battery ? "缺备用电瓶" : "";
      case "refuel": return tank-car.fuel<0.001 ? "油箱已满" : t.fuel<0.001 ? "随身油桶没油" : "";
      case "repair": return car.condition>=99.999 ? "车况良好" : !t.kits ? "缺便携维修箱" : "";
      case "muffler":
        if (car.muffler) return "已装消音器";
        if (!t.mufflers) return "先在工作台制作并领取";
        return atRepairShop(s,car) ? "" : "停到修车铺或修理厂门外";
      case "load":
        if (!space(car)) return "货位已满";
        if (s.block.haul>0 || Households.materialCount(s.block.materialBag)) return "";
        if (s.part==="carried") return space(car)<damperSize ? "缓冲器占 2 个货位" : "";
        return "手上没有能装的货";
      case "take":
        if (s.block.cart?.pushing) return "先停好手推车";
        if (Households.materialCount(car.materials) && Households.bagSpace(s)>0) return "";
        return canTakeDamper(s,car) || (car.wood>0 && Households.woodRoom(s)>0) ? "" : "需要空出双手";
      case "unload": return !used(car) ? "货舱是空的" : !unloadNear(s,car) ? "开到当前据点门前" : "";
      case "board":
        if (!car.ready) return "先安装备用电瓶";
        if (car.condition<=0.001) return "车况为零，先维修";
        if (car.fuel<=0.001) return "油箱没油";
        if (s.block.cart?.pushing && (s.block.cart.wood || s.part==="cart" || parcelSlots(s.block.cart))) return "先给手推车卸货";
        return "";
    }
    return "操作不可用";
  }
  function service(s,car,id) {
    const reason=blocked(s,car,id);
    if (reason) return reason;
    const t=s.transport, {name,tank}=spec(car);
    if (id==="battery") { t.battery--; car.ready=true; return "备用电瓶已装好"; }
    if (id==="repair") { t.kits--; car.condition=Math.min(100,car.condition+45); return "维修完成 · 车况 "+Math.ceil(car.condition)+"/100"; }
    if (id==="muffler") {
      t.mufflers--;
      car.muffler=true;
      return name+"已装消音器 · 常速车声 "+noiseRadius(car,false)+" 格";
    }
    if (id==="refuel") {
      const amount=Math.min(t.fuel,tank-car.fuel);
      car.fuel+=amount;
      t.fuel-=amount;
      return "已加 "+liters(amount)+" L · 油箱 "+liters(car.fuel)+" / "+tank+" L";
    }
    if (id==="load") {
      const damper=s.part==="carried" && space(car)>=damperSize;
      if (damper) { car.damper=true; s.part="vehicle"; }
      const wood=Math.min(s.block.haul,space(car));
      car.wood+=wood;
      s.block.haul-=wood;
      const goods=Households.pickMaterials(s.block.materialBag,space(car));
      Households.transfer(s.block.materialBag,car.materials,goods);
      return name+"装上"+cargoText(wood,damper,goods);
    }
    if (id==="take") {
      const damper=canTakeDamper(s,car);
      if (damper) {
        car.damper=false;
        s.part="carried";
      }
      const wood=Math.max(0,Math.min(car.wood,Households.woodRoom(s)));
      car.wood-=wood;
      s.block.haul+=wood;
      const goods=Households.pickMaterials(car.materials,Households.bagSpace(s));
      Households.transfer(car.materials,s.block.materialBag,goods);
      return "从"+name+"取下"+cargoText(wood,damper,goods);
    }
    if (id==="unload") return "据点已收下"+unload(s,car);
    car.driving=true;
    s.p.x=car.x;
    s.p.y=car.y;
    return name+"已启动";
  }
  function park(s) {
    const car=driver(s);
    if (car) car.driving=false;
  }
  function drive(s,car,moved,dir) {
    car.x=s.p.x; car.y=s.p.y; car.dir=dir;
    car.fuel=Math.max(0,car.fuel-moved*spec(car).fuelRate);
    car.condition=Math.max(0,car.condition-moved*wear);
    if (car.fuel<=0.001) {
      car.fuel=0;
      park(s);
      return "汽油耗尽 · "+spec(car).name+"停在这里，可步行前往油点";
    }
    if (car.condition<=0.001) {
      car.condition=0;
      park(s);
      return spec(car).name+"需要维修 · 已停车";
    }
    return "";
  }
  function vehicleSummary(car) {
    const {tank,capacity,fuelRate}=spec(car);
    return {...mark(car),oil:liters(car.fuel),tank,capacity,rate:liters(10*fuelRate),noise:noiseRadius(car,false),muffler:car.muffler,driving:car.driving,
      count:used(car),cargo:loadText(car),ready:car.ready,condition:Math.ceil(car.condition)};
  }
  function status(s,car) {
    const t=s.transport;
    const useful=({id})=>id==="battery" ? !car.ready : id==="muffler" ? !car.muffler : id==="load" ? s.block.haul>0 || s.part==="carried" || Households.materialCount(s.block.materialBag)>0 :
      id==="take" ? ordinarySlots(car)>0 : id==="unload" ? used(car)>0 && unloadNear(s,car) : true;
    return {...vehicleSummary(car),fuel:liters(t.fuel),battery:t.battery,kits:t.kits,mufflers:t.mufflers,
      actions:car.driving ? [] : actions.filter(useful).map(a=>({...a,blocked:blocked(s,car,a.id)}))};
  }
  return {liters,initialize,get,fleet,driver,spec,speed,noiseRadius,drivingMode,used,space,range,fuelSpace,near,atUnloadPoint,stopAt,atFuelStop,stock,nearbyFuel,mark,marks,stations,collect,
    depotAt,depotStock,depots,atDepot,takeDepot,pileAmount,loadPile,unloadNear,unload,
    actions,blocked,service,park,drive,status,vehicleSummary};
})();
