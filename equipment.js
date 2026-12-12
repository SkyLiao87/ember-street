"use strict";

const Gear = (() => {
  const families = {
    door: { label: "门", icon: "door", scope: "site",
      names: ["旧木门", "横闩木门", "包铁木门", "披甲钢门", "重型避难门"],
      costs: [{wood:1}, {wood:2,metal:1}, {wood:2,metal:2}, {wood:2,metal:2,parts:1}, {wood:2,metal:3,parts:2}] },
    wall: { label: "墙", icon: "wall", scope: "site",
      names: ["旧灰墙", "厚板夹墙", "砖砌护墙", "钢板护墙", "加固承重墙"],
      costs: [{wood:1}, {wood:2,cloth:1}, {wood:3,metal:1}, {wood:2,metal:2,parts:1}, {wood:2,metal:3,parts:2}] },
    window: { label: "窗", icon: "window", scope: "site",
      names: ["裂纹木窗", "木板护窗", "铁网纱窗", "栅格铁窗", "重型防风窗"],
      costs: [{wood:1}, {wood:1,cloth:1}, {wood:1,metal:2}, {metal:2,cloth:1,parts:1}, {wood:2,metal:2,parts:2}] },
    lamp: { label: "守夜灯", icon: "lamp", scope: "site",
      names: ["铁皮守夜灯", "护笼守夜灯", "定向守夜灯", "双头守夜灯", "塔式守夜灯"],
      costs: [{metal:2,cloth:1}, {metal:1,cloth:1}, {wood:1,metal:1,cloth:1}, {metal:2,parts:1}, {wood:2,metal:2,parts:2}] },
    panel: { label: "护板", icon: "board", scope: "site",
      names: ["木质备用护板","交叉木护板","包边护板","叠钢护板","铆钉重护板"],
      costs: [{wood:2,metal:1},{wood:1,cloth:1},{wood:2,metal:1},{metal:2,parts:1},{wood:2,metal:2,parts:2}] },
    brace: { label: "液压门撑", icon: "brace", scope: "site",
      names: ["旧式液压门撑","套筒液压门撑","复筒液压门撑","双缸液压门撑","重载液压门撑"],
      costs: [{},{metal:1,cloth:1},{metal:2,wood:1},{metal:2,parts:1},{metal:3,parts:2}] },
    club: { label: "短棍", icon: "club", scope: "pack",
      names: ["风化木棍", "缠布短棍", "护套硬木棍", "包铁巡夜棍", "黄铜护卫棍"],
      costs: [{wood:1}, {wood:1,cloth:1}, {wood:2,cloth:2}, {wood:1,metal:2,parts:1}, {metal:3,cloth:1,parts:2}] },
    bow: { label: "轻弩", icon: "bow", scope: "pack",
      names: ["木身轻弩", "缠皮轻弩", "铁饰轻弩", "青漆巡守弩", "黄铜守望弩"],
      costs: [{wood:2,metal:2}, {wood:1,cloth:1}, {wood:2,metal:1}, {metal:2,parts:1}, {wood:2,metal:2,parts:2}] },
    wrap: { label: "绷带", icon: "wrap", scope: "pack",
      names: ["已开封的脏绷带", "重卷布绷带", "普通绷带", "密封急救绷带", "高级军用绷带"],
      costs: [{cloth:1}, {cloth:1}, {cloth:1,pads:1}, {cloth:1,pads:1}, {cloth:2,pads:2}] },
  };
  const doorBonus = [0,16,34,56,84], coreMax = [40,52,67,85,108], slow = [0,12,22,32,42];
  const clubDamage = [2,3,3,4,5], swing = [0.49,0.49,0.44,0.44,0.42];
  const bowDamage = [2,2,3,3,4], reload = [2.4,2.15,2,1.85,1.65], range = [4.2,4.5,4.8,5.1,5.4];
  const lampDamage = [2,2,2,3,3], pulse = [2.8,2.4,2.1,1.8,1.55], healing = [12,20,32,44,60];
  const panelHits = [4,6,8,10,12], absorption = [18,19,20,22,24];
  const timed = [5,6,7,9,11];
  const patrolStops = {
    chart:{site:"home", x:2.08,y:3.26, icon:"patrolMap", name:"夜巡交接图", label:"收起夜巡交接图和熔芯"},
    medical:{x:7.84,y:1.55, icon:"shoeCovers", name:"药房夜巡柜", label:"用一枚熔芯领取静步鞋套", detail:"静步鞋套 ×2、敷料 ×2。更靠近休眠感染者时才会惊动它。"},
    freight:{x:7.84,y:1.55, icon:"satchel", name:"货仓投递柜", label:"用一枚熔芯领取信差挎包", detail:"信差挎包 · 徒步门料容量升至 4 件"},
    spare:{site:"garage",x:7.84,y:1.55, icon:"fuse", name:"修车铺备件盒", label:"取备用陶瓷熔芯", detail:"备用陶瓷熔芯 ×1"}
  };
  const coverRange=40;
  function chartSites(s) {
    const city=City.make(s.citySeed);
    const hops=new Map(City.survey(s.citySeed,"street",{},"street").tiles.map(t=>[t.id,t.hops]));
    const origin=Street.gate("home");
    function choose(type,target,fallback) {
      let site=fallback, best=Infinity;
      for (const b of city.rooms.values()) {
        if (b.type!==type) continue;
        const score=Math.abs(hops.get(b.district)-target)*1000+Street.dist(Street.gate(b.id),origin);
        if (score<best) { best=score; site=b.id; }
      }
      return site;
    }
    return {medical:choose("pharmacy",1,"clinic"),freight:choose("depot",2,"home")};
  }
  function patrolAvailable(p,id) {
    if (id==="chart") return !p.chart;
    return !!p.chart && (id==="medical" ? !p.medicalTaken : id==="freight" ? !p.satchel : !p.spareTaken);
  }
  function patrolMark(s) {
    const p=s.field?.patrol;
    if (!p || s.phase!=="day" || s.ending || Street.outdoor(s.place)) return null;
    for (const [id,stop] of Object.entries(patrolStops)) {
      if ((stop.site || p.chart?.[id])!==s.place || !patrolAvailable(p,id)) continue;
      const needsFuse=(id==="medical" || id==="freight") && !p.fuses;
      return {...stop,id:"patrol:"+id,kind:id,type:"patrol",place:s.place,cupboard:"patrol-"+id,
        label:needsFuse ? stop.name+" · 缺陶瓷熔芯" : stop.label,needsFuse};
    }
    return null;
  }
  function nearestLinen(s,from) {
    let nearest=null,best=Infinity;
    for (const b of City.make(s.citySeed).rooms.values()) {
      if (b.type!=="laundry" || s.sites[b.id]?.looted[0]) continue;
      const d=Street.dist(from,Street.gate(b.id));
      if (d<best) { best=d; nearest=b.id; }
    }
    return nearest;
  }
  function linenWalk(s) {
    const p=s.field?.patrol;
    return p?.linenSite ? Street.linenWalk(p.chart.medical,p.linenSite) : null;
  }
  function prepareLinen(s) {
    const p=s.field.patrol;
    if (!p.chart || !p.medicalTaken || s.phase!=="day" || s.ending) return;
    if (p.linenSite===undefined) p.linenSite=nearestLinen(s,Street.gate(p.chart.medical));
    if (p.linenWatchDay===s.day) return;
    const walk=linenWalk(s);
    if (!walk || (Street.outdoor(s.place) && Street.dist(s.p,walk.guard)<3.8)) return;
    // Older runs can already have an untouched roadside sleeper at its original spawn.
    for (const foe of s.enemies) {
      if (!foe.day || !foe.sleep || foe.place!=="street" || foe.linenWatch || foe.engineTrace || foe.heardGarage) continue;
      const tile=City.tileAt(s.citySeed,foe.x,foe.y);
      if (!tile || (Street.outdoor(s.place) && Street.dist(s.p,foe)<12)) continue;
      if (Street.districtSleepers(tile,s.day,!!s.campaign).some(p=>Street.dist(p,foe)<.001)) {
        Object.assign(foe,Street.linenVerge(walk,{x:foe.x,y:foe.y}));
      }
    }
    s.enemies.push({id:++s.serial,place:"street",...walk.guard,hp:2,max:2,day:true,sleep:true,elite:false,speed:.55,cd:0,linenWatch:true});
    p.linenWatchDay=s.day;
  }
  function linenChalk(s) {
    if (!Street.outdoor(s.place)) return [];
    const walk=linenWalk(s);
    return walk ? walk.chalk.filter(c=>Street.dist(s.p,c.points[1])<16 && c.points.every(p=>Street.streetVisible(s,p))) : [];
  }
  function patrolPins(s) {
    const p=s.field?.patrol;
    if (!p?.chart) return [];
    function pin(id,site,stop) {
      const gate=Street.gate(site);
      return {...gate,id:"patrol:"+id,site,name:stop.name,icon:stop.icon,detail:stop.detail,
        address:City.tileAt(s.citySeed,gate.x,gate.y).name};
    }
    const pins=["medical","freight","spare"].filter(id=>patrolAvailable(p,id)).map(id=>{
      const stop=patrolStops[id];
      return pin(id,stop.site || p.chart[id],stop);
    });
    if (p.medicalTaken) {
      const from=Street.outdoor(s.place) ? s.p : s.place==="annex" ? Households.entrance(s.block.inside) : Street.gate(s.place);
      const nearest=p.linenSite && !s.sites[p.linenSite]?.looted[0] ? p.linenSite : nearestLinen(s,from);
      if (nearest) pins.push(pin("linen",nearest,{name:"洗衣店布草车",icon:"shoeCovers",detail:"替换鞋套 ×1 · 无需熔芯"}));
    }
    return pins;
  }
  function takePatrol(s,id) {
    const mark=patrolMark(s), p=s.field.patrol;
    if (!mark || mark.kind!==id || mark.needsFuse || Street.dist(s.p,mark)>.88 || !Street.hallVisible(s,mark)) return "";
    if (id==="chart") {
      p.chart=chartSites(s); p.fuses++;
      return "拿到夜巡交接图和一枚熔芯。打开地图选择第一站。";
    }
    if (id==="spare") { p.spareTaken=true; p.fuses++; return "找到一枚备用陶瓷熔芯"; }
    p.fuses--;
    if (id==="freight") { p.satchel=true; return "背上信差挎包，徒步可运四件门料"; }
    p.medicalTaken=true; p.covers+=2; s.bag.pads+=2;
    prepareLinen(s);
    return "取到两双静步鞋套和两份敷料";
  }
  function canWearCovers(s) {
    const p=s.field.patrol;
    return !s.ending && s.phase==="day" && !p.quietLeft && p.covers>0 && !Transport.driver(s) && !s.block.cart?.pushing;
  }
  function wearCovers(s) {
    if (!canWearCovers(s)) return false;
    const p=s.field.patrol;
    p.covers--; p.quietLeft=coverRange;
    return true;
  }
  function cabinetBonus(s,site,index) {
    if (s.field.patrol?.medicalTaken && index===0 && City.building(site)?.type==="laundry") {
      s.field.patrol.covers++; return "静步鞋套 ×1";
    }
    if (site==="home" && index===1) {
      s.field.wraps[0]++; return name("wrap",1)+" ×1";
    }
    if (site==="clinic" && index===0) {
      s.field.wraps[2]++; s.bag.pads++; return "普通绷带 ×1、敷料 ×1";
    }
    if (site==="garage" && index===0) { s.bag.parts++; return "机件 ×1"; }
    return "";
  }
  function initialize(s) {
    s.field.patrol ??= {chart:null,fuses:0,spareTaken:false,medicalTaken:false,satchel:false,covers:0,quietLeft:0};
    prepareLinen(s);
    s.field.clubLevel ??= 1;
    s.field.bowLevel ??= s.field.bow ? 1 : 0;
    if (!s.field.wraps) {
      s.field.wraps=[0,0,0,0,0];
      // An ongoing older run cannot search an already emptied cupboard again.
      if (!s.ending) for (const [id,site] of Object.entries(s.sites))
        site.looted.forEach((empty,i)=>{ if (empty) cabinetBonus(s,id,i); });
    }
    s.salvaged ??= {};
    for (const site of Object.values(s.sites)) {
      site.levels ??= {door:1,wall:1,window:1,lamp:site.lamp ? 1 : 0};
      site.levels.panel ??= site.panelHits ? 1 : 0;
      site.levels.brace ??= site.brace ? 1 : 0;
      site.braceAbsorbed ??= site.brace === "spent" ? absorption[0] : 0;
      site.rack ??= {};
    }
  }
  const name = (id, tier) => families[id].names[tier-1];
  const firstTime = {lamp:9,bow:7,brace:8};
  const time = (id, tier) => tier === 1 ? firstTime[id] || timed[0] : timed[tier-1];
  function level(s, site, id) {
    if (id === "wrap") return 0;
    if (id === "bow") return s.field.bow ? Math.max(1,s.field.bowLevel) : 0;
    if (id === "club") return s.field.clubLevel;
    return id === "lamp" && site.lamp ? Math.max(1,site.levels.lamp) : site.levels[id];
  }
  function effect(s, site, id, tier) {
    const i = tier-1;
    switch (id) {
      case "door": return "门耐久上限 " + (site.max - doorBonus[site.levels.door-1] + doorBonus[i]);
      case "wall": return "破门后的屋内防线 " + coreMax[i] + " 点";
      case "window": return i ? "靠近门前的普通与快袭感染者减速 " + slow[i] + "%" : "门前感染者正常移动";
      case "lamp": return "每 " + pulse[i] + " 秒自动造成 " + lampDamage[i] + " 点伤害";
      case "panel": return i ? "升阶增挡 2 次 · 补给护板每块挡 " + panelHits[i] + " 次" : "挡住 4 次普通撞门";
      case "brace": return "完工蓄压一次 · 吸收 " + absorption[i] + " 点重击";
      case "club": return "挥击伤害 " + clubDamage[i] + " · 间隔 " + swing[i] + " 秒";
      case "bow": return "伤害 " + bowDamage[i] + " · 射程 " + range[i] + " 格 · 换箭 " + reload[i] + " 秒";
      case "wrap": return "随身使用 · 恢复 " + healing[i] + " 点体力";
    }
  }
  function pending(s, site, id) {
    if (id === "wrap") return null;
    const sites = families[id].scope === "site" ? [site] : Object.values(s.sites);
    return sites.find(p => p.rack[id] || (id === "bow" && p.bowReady) ||
      p.queue.some(j => (j.id === "upgrade" && j.family === id) || j.id === id));
  }
  function available(s,site,key) {
    return (s.bag[key] || 0)+(site.materials?.[key] || 0);
  }
  function hasDamper(s,site) {
    return s.part==="carried" || (s.part==="stored" && s.sites[s.partSite]===site);
  }
  function pay(s,site,cost) {
    for (const [key,n] of Object.entries(cost)) {
      const stored=Math.min(site.materials?.[key] || 0,n);
      if (stored) site.materials[key]-=stored;
      s.bag[key]-=n-stored;
    }
  }
  function blocked(s, site, id, tier, near) {
    if (!families[id] || !Number.isInteger(tier) || tier < 1 || tier > 5) return "等级无效";
    if (s.ending) return "本局已结束";
    if (id !== "wrap") {
      const current = level(s,site,id);
      if (tier <= current) return tier === current ? "当前等级" : "已经升过";
      if (tier !== current+1) return "先升至 " + (tier-1) + " 级";
      const source = pending(s,site,id);
      if (source) return source.rack[id] || (id === "bow" && source.bowReady) ?
        "前往" + Street.building(Object.keys(s.sites).find(key=>s.sites[key]===source)).name + "领取" : "制作中";
    }
    if (!near) return "需返回据点";
    if (site.queue.length >= 3) return "队列已满";
    if (id === "brace" && tier === 1 && !hasDamper(s,site)) {
      if (s.part==="stored") return "缓冲器存放在"+Street.building(s.partSite).name;
      return s.part === "used" ? "缓冲器已在别处使用" : "需带回液压缓冲器";
    }
    if (id === "wrap" && tier > 1 && !s.field.wraps[tier-2]) return "缺少 " + (tier-1) + " 级绷带";
    if (Object.entries(families[id].costs[tier-1]).some(([k,n])=>available(s,site,k)<n)) return "材料不足";
    return "";
  }
  function order(s, site, id, tier, near) {
    if (s.ending || blocked(s,site,id,tier,near)) return false;
    pay(s,site,families[id].costs[tier-1]);
    if (id === "wrap" && tier>1) s.field.wraps[tier-2]--;
    if (id === "brace" && tier===1) {
      if (s.part==="carried" && s.block?.freight) Households.noteFreight(s,"player","foot",0,true);
      s.part="used";
      delete s.partSite;
    }
    site.queue.push({id:"upgrade",family:id,tier,left:time(id,tier)});
    return true;
  }
  function finish(site, id, tier) {
    if (families[id].scope === "pack") {
      if (id === "wrap") site.rack["wrap"+tier]=(site.rack["wrap"+tier] || 0)+1;
      else site.rack[id]=tier;
      return;
    }
    const old=site.levels[id]-1;
    if (id === "door") {
      const gain=doorBonus[tier-1]-doorBonus[old];
      site.max+=gain; site.hp=Math.min(site.max,site.hp+gain);
    }
    if (id === "wall") site.core=Math.min(coreMax[tier-1],site.core+coreMax[tier-1]-coreMax[old]);
    if (id === "lamp") site.lamp=true;
    if (id === "panel") site.panelHits+=tier===1 ? panelHits[0] : panelHits[tier-1]-panelHits[old];
    if (id === "brace") site.brace="armed";
    site.levels[id]=tier;
  }
  function collect(s, site) {
    const received=[];
    for (const [key,value] of Object.entries(site.rack)) {
      if (key.startsWith("wrap")) {
        const t=Number(key.slice(4));
        s.field.wraps[t-1]+=value; received.push(name("wrap",t)+" ×"+value);
      } else {
        if (key === "bow" && !s.field.bow) { s.field.bow=true; s.field.bolts+=2; }
        s.field[key+"Level"]=value; received.push(name(key,value));
      }
      delete site.rack[key];
    }
    return received;
  }
  function useWrap(s, tier) {
    if (s.ending || !s.field.wraps[tier-1] || s.p.hp >= 100 || s.p.hp <= 0) return 0;
    const gain=Math.min(100-s.p.hp,healing[tier-1]);
    s.p.hp+=gain; s.field.wraps[tier-1]--;
    return gain;
  }
  return {families,initialize,cabinetBonus,name,time,level,effect,blocked,order,finish,collect,useWrap,coreMax,slow,available,hasDamper,pay,
    patrolMark,patrolPins,takePatrol,canWearCovers,wearCovers,coverRange,linenWalk,prepareLinen,linenChalk,
    clubDamage,swing,bowDamage,reload,range,lampDamage,pulse,healing,panelHits,absorption};
})();
