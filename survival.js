"use strict";

const Survival = (() => {
  // Shelf life is measured on the game clock. A batch keeps the same date from cabinet to pack.
  const goods = {
    can:    {name:"豆肉罐头", icon:"food", group:"protein", life:120, fill:30, hp:18},
    bread:  {name:"黑麦面包", icon:"bread", group:"grain", life:1.6, fill:26, hp:6},
    meat:   {name:"纸包熟肉", icon:"meat", group:"protein", life:.55, fill:34, hp:8},
    greens: {name:"菜园苹果", icon:"apple", group:"produce", life:2.5, fill:16, hp:4},
    dryRation:{name:"压缩口粮", icon:"bread", group:"grain", life:8, fill:38, hp:0, thirst:10, hint:"耐存放 · 口渴 +10"},
    driedFruit:{name:"密封果干", icon:"apple", group:"produce", life:5, fill:14, hp:2, hint:"耐存放 · 可补果蔬"},
    water:  {name:"瓶装水", icon:"water", life:2},
    cloudy: {name:"浑水", icon:"dirtyWater"},
  };
  const groups = {grain:"谷物", protein:"蛋白质", produce:"果蔬"};
  const training = {
    train:{name:"完整训练", seconds:8, minimum:25, cost:6, gain:8},
    "train-light":{name:"轻量训练", seconds:4, minimum:15, cost:3, gain:3},
  };
  const workTime = {train:training.train.seconds, "train-light":training["train-light"].seconds, boil:4};
  function age(s) {
    const night=s.phase==="night", fraction=Math.min(1,s.elapsed/(night ? Street.nightLength(s) : Street.dayLength(s)));
    return s.day-1+(night ? .7+.3*fraction : .7*fraction);
  }
  function initialize(s) {
    const now=age(s);
    s.survival ??= {fitness:35, satiety:65, hydration:75, diet:{}, lots:[], serial:0,
      filters:0, injectors:0, mutation:0, exposure:0, trained:0, rest:0, lastAge:now, knownCans:0};
    for (const site of Object.values(s.sites)) site.pantrySince ??= now;
    syncCans(s,now);
  }
  function addLot(p,kind,count,until) {
    const lot=p.lots.find(l=>l.kind===kind && l.until===until && !l.spoiled);
    if (lot) lot.count+=count;
    else p.lots.push({id:++p.serial,kind,count,until});
  }
  function syncCans(s,now) {
    const p=s.survival, delta=s.bag.food-p.knownCans;
    if (delta>0) addLot(p,"can",delta,now+goods.can.life);
    if (delta<0) {
      // Existing trade, recruitment and workbench recipes spend the oldest edible cans first.
      let spent=-delta;
      for (const lot of p.lots.filter(l=>l.kind==="can" && !l.spoiled).sort((a,b)=>a.until-b.until)) {
        const take=Math.min(spent,lot.count);
        lot.count-=take; spent-=take;
        if (!spent) break;
      }
      p.lots=p.lots.filter(l=>l.count);
    }
    for (const lot of p.lots) if (lot.kind==="can" && !lot.spoiled && lot.until<=now) {
      lot.spoiled=true;
      s.bag.food-=lot.count;
    }
    p.knownCans=s.bag.food;
    p.nextCanExpiry=p.lots.reduce((next,l)=>l.kind==="can" && !l.spoiled ? Math.min(next,l.until) : next,Number.MAX_SAFE_INTEGER);
  }
  const shelves = {
    home:{2:{bread:1,water:1}}, clinic:{0:{injector:1},2:{meat:1,water:1}}, garage:{2:{cloudy:2,filter:1}},
    apartments:{0:{bread:1,water:1}}, pharmacy:{0:{injector:1},2:{water:1}}, guesthouse:{1:{meat:1,water:1}},
    laundry:{1:{cloudy:2,filter:1}}, bakery:{0:{bread:2}}, grocer:{0:{greens:2,meat:1},1:{driedFruit:1}},
    office:{0:{water:1}}, school:{1:{dryRation:1,greens:1}},
  };
  function contents(site,index) {
    const building=Street.building(site);
    const shelf=shelves[site] || shelves[building.type];
    const extra=Object.entries(shelf?.[index] || {});
    const [,kind,count]=building.loot[index];
    return kind==="food" ? [["can",count],...extra] : extra;
  }
  const sealed=k=>k==="can" || k==="dryRation" || k==="driedFruit";
  function grade(kind,until,now) {
    if (kind==="cloudy") return "污浊";
    if (kind==="water") return until>now ? "清澈" : "污浊";
    if (until<=now) return "已腐坏";
    if (until-now<=goods[kind].life*.35) return "临期";
    return sealed(kind) ? "密封完好" : "新鲜";
  }
  const lifeText=(until,now)=>"余 "+(Math.ceil(Math.max(0,until-now)*10)/10)+" 轮";
  function itemText(kind,until,now) {
    if (kind==="injector") return "抑变针剂";
    if (kind==="filter") return "净水滤芯";
    return goods[kind].name+" · "+grade(kind,until,now);
  }
  function inspect(s,site,index) {
    const since=s.sites[site].pantrySince, now=age(s);
    return contents(site,index).map(([k])=>{
      const until=since+(goods[k]?.life || 0), label=itemText(k,until,now);
      return goods[k]?.life && until>now ? label+" ("+lifeText(until,now)+")" : label;
    }).join(" / ");
  }
  function collect(s,site,index) {
    const now=age(s), p=s.survival, since=s.sites[site].pantrySince, found=[];
    syncCans(s,now);
    for (const [k,count] of contents(site,index)) {
      const until=since+(goods[k]?.life || 0);
      if (k==="injector") p.injectors+=count;
      else if (k==="filter") p.filters+=count;
      else {
        addLot(p,k,count,k==="cloudy" ? 0 : until);
        if (k==="can") { s.bag.food+=count; p.knownCans+=count; }
      }
      if (k!=="can" || grade(k,until,now)!=="密封完好") found.push(itemText(k,until,now)+" ×"+count);
    }
    syncCans(s,now);
    return found;
  }
  function variety(s,now) {
    return Object.keys(groups).filter(g=>s.survival.diet[g]>now);
  }
  function rate(s,now) {
    const p=s.survival;
    const rested=4+p.fitness*.12+variety(s,now).length*2;
    const fed=.35+.65*Math.min(1,p.satiety/55);
    const hydrated=.35+.65*Math.min(1,p.hydration/55);
    const mutationFactor=1-p.mutation*.0075;
    return Math.max(1,Math.round(rested*fed*hydrated*mutationFactor));
  }
  function ageNeeds(s,now) {
    const p=s.survival, days=Math.max(0,now-p.lastAge);
    p.satiety=Math.max(0,p.satiety-days*24);
    p.hydration=Math.max(0,p.hydration-days*30);
    p.lastAge=now;
  }
  function step(s,dt,resting) {
    const p=s.survival, now=age(s);
    ageNeeds(s,now);
    p.mutation=Math.min(p.exposure,p.mutation+dt*1.5);
    if (p.knownCans!==s.bag.food || now>=p.nextCanExpiry) syncCans(s,now);
    if (!resting || s.p.hp>=100) return;
    p.rest+=rate(s,now)*dt/60;
    if (p.rest>=1) { s.p.hp=Math.min(100,s.p.hp+Math.floor(p.rest)); p.rest%=1; }
  }
  function bite(s) {
    s.survival.exposure=Math.min(100,s.survival.exposure+12);
  }
  function clearWatch(s) {
    const now=age(s);
    ageNeeds(s,now);
    syncCans(s,now);
    return Math.round(rate(s,now)*.85);
  }
  function isDirty(l,now) { return l.kind==="cloudy" || (l.kind==="water" && l.until<=now); }
  function row(id,icon,name,detail,enabled=true) { return {id,icon,name,detail,enabled}; }
  function tools(s,now) {
    const p=s.survival, atHome=s.place===s.base, stove=!!s.sites[s.base].stove;
    const dirty=p.lots.some(l=>isDirty(l,now));
    const trainingRows=Object.entries(training).map(([id,plan])=>{
      const done=p.trained===s.day, gain=Math.min(plan.gain,100-p.fitness);
      const detail=done ? "本轮已锻炼" : !gain ? "身体素质已满" :
        plan.seconds+" 秒 · 身体素质 +"+gain+" · 饱食和水分各需 "+plan.minimum+"，消耗各 "+plan.cost;
      return row(id,"fitness",plan.name,detail,atHome && s.phase==="day" && !done && gain>0 &&
        p.satiety>=plan.minimum && p.hydration>=plan.minimum);
    });
    return [
      row("inject","injector","注射抑变剂 ×"+p.injectors,"白桦诊所和药房的药柜有针剂，能清除全部变异。",p.exposure>0 && p.injectors>0),
      row("filter","filter","过滤一瓶水","净水滤芯 ×"+p.filters+" · 消耗一枚",dirty && p.filters>0),
      ...(stove ? [row("boil","stove","烧开一瓶水","据点炉具 · 木料 ×1 · 4 秒",atHome && dirty && s.bag.wood>=1)]
        : [row("stove","stove","安装据点炉具","屋内安装 · 废铁 ×2",atHome && s.bag.metal>=2)]),
      ...trainingRows,
    ];
  }
  function lotRow(s,l,now,count=l.count) {
    const item=goods[l.kind], state=grade(l.kind,l.until,now);
    const dirty=isDirty(l,now), spoiled=state==="已腐坏";
    const action=dirty ? "待净化" : spoiled ? "丢弃" : item.group ? "进食" : "饮用";
    const hint=dirty ? "用滤芯过滤，或带回据点烧开。" : spoiled ? "已经腐坏，只能丢弃。" :
      (count>l.count ? "最早到期 · " : "")+lifeText(l.until,now)+" · "+(item.group ? groups[item.group] : "补水")+(item.hint ? " · "+item.hint : "");
    const enabled=spoiled || (!dirty && (item.group ? s.p.hp<100 || s.survival.satiety<99 || !variety(s,now).includes(item.group) : s.survival.hydration<99));
    return row("lot-"+l.id,dirty ? "dirtyWater" : item.icon,item.name+" ×"+count+" · "+state,action+" · "+hint,enabled);
  }
  function view(s) {
    const p=s.survival, now=age(s);
    syncCans(s,now);
    const stacks=new Map();
    for (const lot of [...p.lots].sort((a,b)=>a.until-b.until)) {
      const key=lot.kind+"/"+grade(lot.kind,lot.until,now);
      const stack=stacks.get(key);
      if (stack) stack.count+=lot.count;
      else stacks.set(key,{first:lot,count:lot.count});
    }
    return {fitness:p.fitness,satiety:Math.round(p.satiety),hydration:Math.round(p.hydration),
      diet:variety(s,now).map(g=>groups[g]),mutation:Math.ceil(p.mutation),exposure:p.exposure,rate:rate(s,now),
      lots:Array.from(stacks.values(),stack=>lotRow(s,stack.first,now,stack.count)),tools:tools(s,now)};
  }
  function remove(p,l) { if (--l.count===0) p.lots.splice(p.lots.indexOf(l),1); }
  function use(s,id) {
    if (s.ending || !s.started || typeof id!=="string") return "";
    const p=s.survival, now=age(s);
    syncCans(s,now);
    const lot=id==="eat-can" ? p.lots.filter(l=>l.kind==="can" && !l.spoiled).sort((a,b)=>a.until-b.until)[0] :
      p.lots.find(l=>id==="lot-"+l.id);
    if (lot) {
      if (!lotRow(s,lot,now).enabled) return "";
      const item=goods[lot.kind], condition=grade(lot.kind,lot.until,now);
      remove(p,lot);
      if (condition==="已腐坏") return "已丢弃腐坏食物";
      if (lot.kind==="can") { s.bag.food--; p.knownCans--; }
      if (item.group) {
        const quality=condition==="临期" ? .65 : 1;
        p.satiety=Math.min(100,p.satiety+Math.round(item.fill*quality));
        s.p.hp=Math.min(100,s.p.hp+Math.round(item.hp*quality));
        p.diet[item.group]=now+1.5;
        if (item.thirst) {
          const before=p.hydration;
          p.hydration=Math.max(0,before-item.thirst);
          return "已进食 · "+item.name+" · 水分减少 "+Math.round(before-p.hydration);
        }
        return "已进食 · "+item.name;
      }
      p.hydration=Math.min(100,p.hydration+38);
      return "已饮用净水";
    }
    if (!tools(s,now).some(r=>r.id===id && r.enabled)) return "";
    if (id==="inject") { p.injectors--; p.mutation=p.exposure=0; return "抑变剂生效 · 变异已清除"; }
    if (id==="stove") { s.bag.metal-=2; s.sites[s.base].stove=true; return "炉具已装在这处据点"; }
    if (Object.hasOwn(training,id)) {
      const {cost,gain:maxGain}=training[id];
      const gain=Math.min(maxGain,100-p.fitness);
      p.trained=s.day; p.satiety-=cost; p.hydration-=cost; p.fitness+=gain;
      return "锻炼完成 · 身体素质 +"+gain;
    }
    const dirty=p.lots.find(l=>isDirty(l,now));
    remove(p,dirty);
    if (id==="boil") s.bag.wood--; else p.filters--;
    addLot(p,"water",1,now+goods.water.life);
    return id==="boil" ? "水已烧开 · 净水 ×1" : "过滤完成 · 净水 ×1";
  }
  return {initialize,inspect,collect,step,bite,clearWatch,view,use,workTime,age};
})();
