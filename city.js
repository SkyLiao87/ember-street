"use strict";

const City = (() => {
  const size = 13, middle = 6, defaultSeed = 0x391fa20;
  const bounds = {west:-1.32,east:17.8,north:-0.21,south:10.86};
  const width=bounds.east-bounds.west, height=bounds.south-bounds.north;
  const junction={x:8.35,y:5.25}, bank=1.20;
  const directions = [{key:"e",dx:1,dy:0,opposite:"w"}, {key:"s",dx:0,dy:1,opposite:"n"}];
  const zones = [
    {name:"住区", stems:["槐巷","松荫","榆里"], types:["apartments","laundry","bakery","grocer","apartments","guesthouse"]},
    {name:"商街", stems:["南市","青瓦","柳桥"], types:["grocer","bakery","guesthouse","office","pharmacy","laundry"]},
    {name:"公共区", stems:["梧桐","晨钟","石桥"], types:["school","library","pharmacy","station","office"]},
    {name:"工坊区", stems:["铁轨","锻炉","旧厂"], types:["repair","depot","station","laundry","repair"]},
    {name:"滨水区", stems:["河堤","临渠","水岸"], types:["depot","bakery","repair","grocer","guesthouse"]},
  ];
  const catalog = {
    apartments:{name:"公寓",layout:"home",look:"gable",height:2.63,hp:92,wall:"#ded2b9",roof:"#ad7e65",loot:[["餐边柜","food",2],["旧衣箱","cloth",2],["杂物柜","wood",2]]},
    laundry:{name:"洗衣店",layout:"clinic",look:"shop",height:1.48,hp:80,wall:"#d4d9c8",roof:"#8ca79b",loot:[["布草车","cloth",4],["维修格","metal",2],["员工柜","food",1]]},
    bakery:{name:"面包坊",layout:"home",look:"shop",height:1.58,hp:84,wall:"#e2d3b9",roof:"#b6866d",loot:[["干货柜","food",3],["面粉袋","cloth",2],["烤盘架","metal",1]]},
    grocer:{name:"杂货店",layout:"clinic",look:"shop",height:1.67,hp:82,wall:"#e1d5bc",roof:"#7f998a",loot:[["罐头箱","food",4],["背柜","wood",2],["封箱架","cloth",1]]},
    guesthouse:{name:"旅店",layout:"home",look:"gable",height:2.4,hp:100,wall:"#d9c6ad",roof:"#929c89",loot:[["布草柜","cloth",4],["备餐柜","food",2],["行李架","wood",2]]},
    pharmacy:{name:"药房",layout:"clinic",look:"clinic",height:1.9,hp:79,wall:"#d4ddcf",roof:"#9caf9e",loot:[["药柜","pads",2],["急救柜","cloth",3],["值班抽屉","food",1]]},
    office:{name:"办公楼",layout:"clinic",look:"flat",height:2.68,hp:106,wall:"#d5d0b9",roof:"#9aaca3",loot:[["茶水柜","food",2],["架线箱","metal",3],["设备柜","parts",1]]},
    school:{name:"学校",layout:"home",look:"gable",height:2.41,hp:98,wall:"#e1d7c0",roof:"#b38e79",loot:[["医务箱","pads",1],["食堂柜","food",3],["手工柜","wood",3]]},
    library:{name:"图书馆",layout:"home",look:"flat",height:2.23,hp:96,wall:"#ddd8be",roof:"#a8a891",loot:[["修补桌","cloth",2],["书架材料","wood",3],["管理员柜","food",1]]},
    station:{name:"消防站",layout:"garage",look:"bay",height:1.92,hp:116,wall:"#dfc5ae",roof:"#a18476",loot:[["备勤箱","pads",2],["维修架","metal",3],["救援柜","cloth",3]]},
    repair:{name:"修理厂",layout:"garage",look:"bay",height:1.65,hp:118,wall:"#d7cbb0",roof:"#789589",loot:[["零件盒","parts",2],["工具架","metal",4],["旧帆布","cloth",2]]},
    depot:{name:"货仓",layout:"garage",look:"bay",height:2.19,hp:112,wall:"#d2ccb6",roof:"#899e99",loot:[["板条箱","wood",4],["托运架","metal",3],["库存箱","food",2]]},
  };
  const lots = [[0.12,4.6],[5.13,2.25],[9.43,6.6]];
  const hubBuildings = [
    {...catalog.apartments,id:"home",height:3.44,x:0.15,w:3.8,y:0.19,d:3.02,door:2.53},
    {...catalog.pharmacy,id:"clinic",height:2.55,x:5.5,w:3.55,y:0.20,d:3.01,door:7.38},
    {...catalog.repair,id:"garage",height:2.25,x:10.65,w:4.65,y:0.18,d:3.04,door:13.2},
  ];
  const hubSolids = [
    ...hubBuildings.map(b=>[b.x,b.y,b.w,b.d]),
    [-0.64,5.86,1.51,0.6],[9.4,6,1.51,0.6],
    [14.6,6.34,1.03,0.12],[-0.95,4.05,1.03,0.12],
  ];
  const index = (x,y) => y*size+x;
  const seedValue = seed => Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff ? seed : defaultSeed;
  const newSeed = () => (Math.random()*0x100000000) >>> 0;
  function mix(n) {
    n = Math.imul(n ^ n >>> 16,0x7feb352d);
    n = Math.imul(n ^ n >>> 15,0x846ca68b);
    return (n ^ n >>> 16) >>> 0;
  }
  function rng(seed) {
    let state=seed>>>0;
    return () => mix(state=(state+0x9e3779b9)>>>0)/0x100000000;
  }
  const take = (items,random) => items[Math.floor(random()*items.length)];
  const surveyLabel = tile => zones[tile.zone].name;
  let currentSeed, currentCity;
  function make(seed) {
    seed=seedValue(seed);
    if (currentCity && currentSeed === seed) return currentCity;
    const random=rng(seed);
    const prefix="city-"+seed.toString(36)+"-";
    const tiles=[], places=new Map(), rooms=new Map();
    const crossings=new Set([1+Math.floor(random()*3),6+Math.floor(random()*2),9+Math.floor(random()*3)]);
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const hub=x===middle && y===middle;
      const distance=Math.abs(x-middle)+Math.abs(y-middle);
      const local=rng(mix(seed+index(x,y)*131));
      const zone=x>=9 && x<=10 ? 4 :
        x>=11 || (y>=10 && x>6) ? 3 :
        distance<4 ? take([1,1,2,0],local) : take([0,0,0,1,2,3],local);
      const area=zones[zone];
      const id=hub?"street":prefix+x+"-"+y;
      const tile={id,x,y,zone:hub?0:zone,hub,name:hub?"西岸街区":take(area.stems,local)+" "+(y+1)+"-"+(x+1),
        links:{},buildings:[],variant:Math.floor(local()*4)};
      if (!hub) {
        const used=new Set();
        for (const [slot,[left,width]] of lots.entries()) {
          const options=area.types.filter(type=>!used.has(type));
          const type=take(options,local), spec=catalog[type];
          used.add(type);
          const w=Math.min(width-0.18,2.6+local()*2.45);
          const d=2.1+local()*0.66;
          const bx=left+(width-w)*local();
          const loot=spec.loot.map(([label,res,count])=>[label,res,Math.max(1,count+(local()<0.39?1:0))]);
          const building={...spec,id:id+"-"+slot,district:id,type,
            x:bx,w,y:3.22-d,d,door:bx+w*(0.43+local()*0.15),loot};
          tile.buildings.push(building);
          rooms.set(building.id,building);
        }
      }
      places.set(id,tile);
      tiles.push(tile);
    }
    const lanes=[];
    for (const tile of tiles) for (const dir of directions) {
      const nx=tile.x+dir.dx, ny=tile.y+dir.dy;
      if (nx>=size || ny>=size) continue;
      const next=tiles[index(nx,ny)];
      if (dir.dy && (tile.hub || next.hub)) continue;
      if (dir.dx && tile.x===9 && !crossings.has(tile.y)) continue;
      tile.links[dir.key]=next.id;
      next.links[dir.opposite]=tile.id;
      if (!tile.hub && !next.hub && !(dir.dx && tile.x===9)) lanes.push({tile,next,dir,rank:random()});
    }
    function reachable() {
      const seen=new Set(["street"]), pending=["street"];
      for(let n=0;n<pending.length;n++) {
        for(const id of Object.values(places.get(pending[n]).links)) {
          if (!seen.has(id)) { seen.add(id); pending.push(id); }
        }
      }
      return seen.size===tiles.length;
    }
    for (const {tile,next,dir} of lanes.sort((a,b)=>a.rank-b.rank).slice(0,52)) {
      delete tile.links[dir.key];
      delete next.links[dir.opposite];
      if (!reachable()) {
        tile.links[dir.key]=next.id;
        next.links[dir.opposite]=tile.id;
      }
    }
    const fuel = new Map(), depots = new Map();
    for (const tile of tiles) {
      tile.origin={x:(tile.x-middle)*width,y:(tile.y-middle)*height};
      tile.solids=tile.hub ? hubSolids : tile.buildings.map(b=>[b.x,b.y,b.w,b.d]);
      tile.fuelStops=[];
      function addFuel(kind,name,localX,localY,stock) {
        const id="fuel:"+tile.x+":"+tile.y+":"+kind;
        const stop={id,kind,name,localX,localY,stock,...point(tile,{x:localX,y:localY})};
        tile.fuelStops.push(stop);
        fuel.set(id,stop);
      }
      if ([2,6,11].includes(tile.x) && [2,6,10].includes(tile.y)) {
        addFuel("station",tile.hub ? "西岸加油站" : tile.name+"加油站",tile.hub ? 5.65 : 11.7,7.84,5+tile.variant);
      }
      if (tile.hub) addFuel("shop","修车铺备油桶",15.72,4.42,2);
      const warehouse=tile.buildings.find(b=>b.type==="depot");
      if (warehouse) {
        const localX=warehouse.door+0.9, localY=4.55, id="depot:"+warehouse.id;
        tile.depot={id,name:tile.name+"货仓备料",localX,localY,...point(tile,{x:localX,y:localY}),
          stock:{wood:4+tile.variant%2,metal:3+(tile.variant>1 ? 1 : 0),parts:1+tile.variant%2}};
        depots.set(id,tile.depot);
      }
      if (warehouse && (tile.x+tile.y)%3===0) {
        addFuel("depot","货仓封存油桶",4.72,7.34,2+(tile.variant%2));
      } else if (!tile.hub && (tile.x+tile.y*2)%7===0) {
        addFuel("wreck","废车旁的油桶",4.72,7.33,1+(tile.variant%2));
      }
    }
    currentSeed=seed;
    currentCity={tiles,places,rooms,fuel,depots};
    return currentCity;
  }
  function idSeed(id) {
    if (typeof id!=="string" || !id.startsWith("city-")) return null;
    const end=id.indexOf("-",5);
    if (end===-1) return null;
    const seed=parseInt(id.slice(5,end),36);
    return seedValue(seed)===seed ? seed : null;
  }
  function district(id) {
    const seed=idSeed(id);
    return seed===null ? undefined : make(seed).places.get(id);
  }
  function building(id) {
    const seed=idSeed(id);
    return seed===null ? undefined : make(seed).rooms.get(id);
  }
  function valid(id,seed) {
    return idSeed(id)===seedValue(seed) && !!(district(id) || building(id));
  }
  function route(seed,from,to,shortcuts=false) {
    const {places,tiles}=make(seed);
    if (!places.has(from) || !places.has(to) || from===to) return [];
    const pending=[from], prev=new Map([[from,null]]);
    for(let i=0;i<pending.length && !prev.has(to);i++) {
      const tile=places.get(pending[i]), adjacent=Object.values(tile.links);
      if (shortcuts) for(const [dx,dy] of [[0,-1],[0,1],[1,0],[-1,0]]) {
        const x=tile.x+dx,y=tile.y+dy;
        if (x<0 || x>=size || y<0 || y>=size) continue;
        const neighbor=tiles[index(x,y)];
        if (adjacent.includes(neighbor.id)) continue;
        const a=crossing(tile,neighbor), b=crossing(neighbor,tile);
        if (walkable(seed,a.x,a.y) && walkable(seed,b.x,b.y)) adjacent.push(neighbor.id);
      }
      for(const next of adjacent) {
        if (prev.has(next)) continue;
        prev.set(next,pending[i]);
        pending.push(next);
      }
    }
    if (!prev.has(to)) return [];
    const path=[];
    for(let id=to;id!==from;id=prev.get(id)) path.push(id);
    return path.reverse();
  }
  const buildingsIn = tile => tile.hub ? hubBuildings : tile.buildings;
  const point = (tile,p) => ({x:tile.origin.x+p.x,y:tile.origin.y+p.y});
  function buildingWalls(seed,position,radius) {
    const walls=[];
    for (const tile of nearby(seed,position,Math.ceil(radius/width),Math.ceil(radius/height))) {
      for (const b of buildingsIn(tile)) {
        const x=tile.origin.x+b.x,y=tile.origin.y+b.y,right=x+b.w,front=y+b.d;
        if (right<position.x-radius || x>position.x+radius || front<position.y-radius || y>position.y+radius) continue;
        walls.push([x,y,right,y],[right,y,right,front],[x,front,right,front],[x,y,x,front]);
      }
    }
    return walls;
  }
  function tileAt(seed,x,y) {
    const tx=Math.floor((x-bounds.west)/width)+middle;
    const ty=Math.floor((y-bounds.north)/height)+middle;
    if (!(tx>=0 && tx<size && ty>=0 && ty<size)) return undefined;
    return make(seed).tiles[index(tx,ty)];
  }
  function nearby(seed,position,columns,rows) {
    const tile=tileAt(seed,position.x,position.y);
    if (!tile) return [];
    const {tiles}=make(seed), inside=[];
    for(let y=Math.max(0,tile.y-rows); y<=Math.min(size-1,tile.y+rows); y++) {
      for(let x=Math.max(0,tile.x-columns); x<=Math.min(size-1,tile.x+columns); x++) inside.push(tiles[index(x,y)]);
    }
    return inside;
  }
  const waterSide = tile => tile.x===9 ? "e" : tile.x===10 ? "w" : "";
  function streets(tile) {
    const {west,east,north,south}=bounds;
    const side=waterSide(tile);
    const left=west+(tile.links.w ? 0 : side==="w" ? bank : 1.05);
    const right=east-(tile.links.e ? 0 : side==="e" ? bank : 1.05);
    const roads=[[left,4.04,right-left,2.63]];
    if (tile.links.n) roads.push([7.48,north,1.74,4.33-north]);
    if (tile.links.s) roads.push([7.48,6.48,1.74,south-6.48]);
    return {side,roads};
  }
  function atlas(seed) {
    const city=make(seed);
    if (city.atlas) return city.atlas;
    const {west,north,east,south}=bounds;
    const x=west-middle*width, y=north-middle*height;
    const plots=[], roads=[];
    for (const tile of city.tiles) {
      for (const b of buildingsIn(tile)) {
        plots.push({...point(tile,b),w:b.w,h:b.d,zone:tile.zone});
      }
      for (const [rx,ry,w,h] of streets(tile).roads) roads.push({...point(tile,{x:rx,y:ry}),w,h});
    }
    const river={x:3*width+east-bank,y,w:2*bank,h:size*height};
    city.atlas={seed,x,y,w:size*width,h:size*height,plots,roads,river};
    return city.atlas;
  }
  function walkable(seed,x,y) {
    const tile=tileAt(seed,x,y);
    if (!tile) return false;
    const lx=x-tile.origin.x, ly=y-tile.origin.y;
    const side=waterSide(tile);
    const river=(side==="e" && lx>=bounds.east-bank-0.09) || (side==="w" && lx<=bounds.west+bank+0.09);
    if (river && !(tile.links[side] && ly>3.49 && ly<7.18)) return false;
    const margin=0.14;
    return !tile.solids.some(([bx,by,w,h])=>lx>=bx-margin && lx<=bx+w+margin && ly>=by-margin && ly<=by+h+margin);
  }
  function crossing(tile,next) {
    if (tile.x!==next.x) return point(tile,{x:tile.x<next.x ? bounds.east+0.014 : bounds.west-0.014,y:junction.y});
    return point(tile,{x:junction.x,y:tile.y<next.y ? bounds.south+0.014 : bounds.north-0.014});
  }
  function survey(seed,where,visited,basePlace) {
    const {tiles,places}=make(seed), hops=new Map([[where,0]]), queue=[where];
    for(let i=0;i<queue.length;i++) {
      for(const to of Object.values(places.get(queue[i]).links)) {
        if (hops.has(to)) continue;
        hops.set(to,hops.get(queue[i])+1);
        queue.push(to);
      }
    }
    return {size,tiles:tiles.map(t=>({id:t.id,x:t.x,y:t.y,name:t.name,zone:t.zone,
      district:surveyLabel(t),roads:Object.keys(t.links),current:t.id===where,base:t.id===basePlace,
      visited:!!visited[t.id] || t.hub,hops:hops.get(t.id),buildings:t.hub ? ["旧公寓","白桦诊所","修车铺"] : t.buildings.map(b=>b.name)}))};
  }

  function vehicleArt(id) {
    const faces=[], line="#48594f";
    function face(points,fill) { faces.push({points,fill,stroke:line}); }
    function box(x,y,w,d,z,h,top,side,end) {
      face([[x+w,y,z],[x+w,y+d,z],[x+w,y+d,z+h],[x+w,y,z+h]],end);
      face([[x,y+d,z],[x+w,y+d,z],[x+w,y+d,z+h],[x,y+d,z+h]],side);
      face([[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]],top);
    }
    if (id==="truck") {
      box(-1.24,0.22,0.36,0.25,0.016,0.37,"#747c6d","#505d52","#586559");
      box(0.83,0.22,0.36,0.25,0.016,0.37,"#747c6d","#505d52","#586559");
      box(-1.51,-0.45,2.93,0.90,0.20,0.25,"#a99b82","#7a7765","#716d60");
      box(-1.48,-0.44,1.88,0.88,0.45,0.99,"#d4bc9c","#b59779","#a78670");
      for (const x of [-1.33,-0.94,-0.55,-0.16,0.22]) {
        face([[x,0.445,0.60],[x+0.018,0.445,0.60],[x+0.018,0.445,1.30],[x,0.445,1.30]],"#aa8a6e");
      }
      box(0.47,-0.41,0.92,0.82,0.45,0.48,"#b6beb0","#85988e","#6c8d85");
      box(0.48,-0.42,0.91,0.84,0.39,0.14,"#adbdac","#82907f","#829482");
      face([[1.394,-0.31,0.66],[1.394,0.26,0.66],[1.394,0.26,0.84],[1.394,-0.31,0.84]],"#afc2b8");
      box(1.26,-0.39,0.17,0.78,0.31,0.12,"#b5ac91","#878976","#887e66");
      return {terrain:[],scenery:[{x:0,y:0,faces}]};
    }
    if (id==="sedan") {
      box(-0.87,0.14,0.30,0.21,0.014,0.28,"#7c8580","#536158","#5c6860");
      box(0.63,0.14,0.30,0.21,0.014,0.28,"#7c8580","#536158","#5c6860");
      box(-1.07,-0.34,2.10,0.68,0.16,0.30,"#a6b9b1","#829b94","#718b84");
      face([[-0.64,0.29,0.46],[0.55,0.29,0.46],[0.25,0.24,0.75],[-0.41,0.24,0.75]],"#8da4a0");
      face([[0.55,-0.29,0.46],[0.55,0.29,0.46],[0.25,0.24,0.75],[0.25,-0.24,0.75]],"#adc3bd");
      face([[-0.41,-0.24,0.75],[0.25,-0.24,0.75],[0.25,0.24,0.75],[-0.41,0.24,0.75]],"#c2cfc0");
      box(-0.12,0.30,0.025,0.02,0.48,0.22,"#647d77","#617c74","#647d77");
      face([[1.035,0.13,0.29],[1.035,0.31,0.29],[1.035,0.31,0.38],[1.035,0.13,0.38]],"#e7dab2");
      return {terrain:[],scenery:[{x:0,y:0,faces}]};
    }
    box(-0.96,0.16,0.31,0.23,0.016,0.31,"#758276","#546158","#59665e");
    box(0.70,0.16,0.31,0.23,0.016,0.31,"#758276","#546158","#59665e");
    box(-1.16,-0.36,2.29,0.74,0.14,0.34,"#bd9c72","#a3815f","#8b755a");
    box(-1.11,-0.29,0.91,0.59,0.447,0.05,"#6f7f72","#947b58","#a28963");
    box(-1.14,0.27,1.00,0.085,0.46,0.14,"#c9ad81","#ab8e64","#a2845d");
    box(-0.20,-0.31,0.73,0.65,0.48,0.43,"#dfceb0","#87a39a","#94b1a4");
    box(-0.22,0.32,0.78,0.037,0.473,0.055,"#dac6a6","#b39269","#beaa80");
    box(0.55,-0.32,0.49,0.65,0.46,0.10,"#c9ad83","#b29162","#a6875c");
    face([[1.132,0.19,0.25],[1.132,0.345,0.25],[1.132,0.345,0.36],[1.132,0.19,0.36]],"#ebd6a2");
    return {terrain:[],scenery:[{x:0,y:0,faces}]};
  }

  // Shared isometric artwork. World vertices are projected by Canvas or SpriteKit.
  function art(tile,sideDoors=[],daylight=false) {
    const terrain=[], scenery=[], line="#465349", paving="#dedbca", road="#a8ad9c";
    let faces=terrain;
    function poly(points,fill,stroke=line) { faces.push({points,fill,stroke}); }
    function plane(x,y,w,d,fill,z=0,stroke=null) {
      poly([[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z]],fill,stroke);
    }
    function front(x,y,z,w,h,fill,stroke=line) {
      poly([[x,y,z],[x+w,y,z],[x+w,y,z+h],[x,y,z+h]],fill,stroke);
    }
    function box(x,y,w,d,z,h,top,facing,side) {
      poly([[x+w,y,z],[x+w,y+d,z],[x+w,y+d,z+h],[x+w,y,z+h]],side);
      front(x,y+d,z,w,h,facing);
      plane(x,y,w,d,top,z+h,line);
    }
    function foliage(x,y,z,w,h,fill) {
      const points=Array.from({length:14},(_,i)=>{
        const angle=i*Math.PI/7;
        return [x+Math.cos(angle)*w,y,z+Math.sin(angle)*h];
      });
      poly(points,fill,"#6e7e69");
    }
    const {west,east,north,south}=bounds;
    const {side,roads}=streets(tile), wetX=side==="e" ? east-bank : west;
    const [left,,roadWidth]=roads[0], right=left+roadWidth;
    plane(west-0.026,north-0.026,width+0.052,height+0.052,"#cdd3ba");
    if (side) {
      plane(wetX-0.014,north-0.02,bank+0.028,height+0.04,"#96b8b4");
      for(let y=north+0.65;y<south;y+=1.35) plane(wetX+0.21,y,0.65,0.046,"#b7d0c3");
      const edge=side==="e" ? wetX-0.065 : wetX+bank;
      plane(edge,north,0.08,height,"#a2ad8d");
    }
    plane(left-0.018,3.32,right-left+0.036,4.15,paving);
    plane(left-0.018,4.04,right-left+0.036,2.63,road);
    for(let x=left+0.27;x<right-0.57;x+=1.2) {
      for(const y of [3.37,6.73]) plane(x,y,0.018,0.72,"#b6bcaa",0.012);
      if (Math.abs(x-8.15)>1.17 || (!tile.links.n && !tile.links.s)) plane(x,5.31,0.53,0.042,"#e4e2ce",0.013);
    }
    for (const [x,y,w,h] of roads.slice(1)) {
      plane(x-0.36,y-0.02,w+0.72,h+0.04,paving);
      plane(x,y-0.02,w,h+0.04,road);
    }
    if (tile.links.n || tile.links.s)
      for(const x of [6.57,9.74]) for(let i=0;i<6;i++) plane(x,4.14+0.42*i,0.46,0.15,"#e8e5d4",0.02);
    // Shallow gutter water breaks up the roadway between the few working lamps.
    if (!daylight) for (const [px,py] of [[left+2.6+tile.variant*.19,4.23],[right-2.7-tile.variant*.13,6.49]]) {
      poly([[px-.7,py,.018],[px-.34,py-.08,.018],[px+.75,py-.04,.018],[px+1.12,py+.04,.018],
        [px+.53,py+.12,.018],[px-.48,py+.09,.018]],"#718481",null);
      plane(px-.27,py,.54,.018,"#adb8ad",.019);
    }
    const court=tile.zone===2 ? "#dedaca" : tile.zone===3 ? "#bfc4af" : "#b8c3a5";
    for(const x of [1.48,11.28]) {
      plane(x,8.0,3.75,2.08,court,0.02);
      if (tile.zone===2) for(let k=1;k<5;k++) plane(x+k*0.71,8.04,0.015,1.99,"#c1c5b0",0.023);
    }
    if (side && tile.links[side]) {
      for(const y of [3.46,7.20]) {
        faces=[];
        box(wetX-0.11,y,bank+0.22,0.068,0.02,0.35,"#dbd5c0","#a6aa94","#969e89");
        scenery.push({x:wetX+bank*0.5,y,faces});
      }
    }
    for(const [i,b] of buildingsIn(tile).entries()) {
      faces=[];
      const {x,y,w,d,height:h}=b, end=y+d;
      box(x-0.08,y-0.08,w+0.16,d+0.17,0.005,0.08,"#ddd8c4","#b6b8a4","#a5ae98");
      box(x,y,w,d,0.08,h,b.roof,b.wall,"#b2b7a6");
      if (b.look==="gable") {
        const z=h+0.08,rise=0.73,peak=y+d*0.53;
        poly([[x+w,y,z],[x+w,end,z],[x+w,peak,z+rise]],"#b9bca8");
        poly([[x-0.08,y,z],[x+w+0.08,y,z],[x+w+0.08,peak,z+rise],[x-0.08,peak,z+rise]],b.roof);
        poly([[x-0.09,peak,z+rise],[x+w+0.09,peak,z+rise],[x+w+0.09,end+0.12,z],[x-0.09,end+0.12,z]],b.roof);
        for(let k=1;k<5;k++) {
          const yy=peak+(end-peak)*k/5;
          const zz=z+rise*(end-yy)/(end-peak);
          poly([[x,yy,zz],[x+w,yy,zz],[x+w,yy+0.013,zz-0.007],[x,yy+0.013,zz-0.007]],"#a9947e",null);
        }
      } else if (b.look==="bay") {
        for(const offset of [0.02,0.51]) {
          const ax=x+w*offset, span=w*0.45;
          poly([[ax,y,h+0.09],[ax+span,y,h+0.41],[ax+span,end,h+0.41],[ax,end,h+0.09]],b.roof);
          poly([[ax,end,h+0.09],[ax+span,end,h+0.09],[ax+span,end,h+0.41]],"#a0ada0");
        }
      } else {
        plane(x+0.12,y+0.12,w-0.24,d-0.24,b.roof,h+0.10,line);
        if (i%2===0) box(x+0.21,y+0.27,0.65,0.54,h+0.10,0.2,"#bbc6b3","#9eaa9c","#899f93");
      }
      const door=b.door, eps=end+0.012;
      for(let story=0;story<Math.floor(h/0.82);story++) {
        const z=0.33+story*0.83;
        for(let j=0;j<Math.max(2,Math.floor(w/0.83));j++) {
          const xx=x+0.19+j*0.81;
          if (xx+0.55>x+w || (story===0 && Math.abs(xx+0.22-door)<0.54)) continue;
          front(xx,eps,z,0.52,0.42,daylight ? "#9db6ad" : "#41535c");
          if (!daylight) front(xx+.018,eps+.001,z+.39,.48,.025,"#819199",null);
          front(xx+0.26,eps+0.002,z,0.025,0.42,daylight ? "#5f766e" : "#59666a",null);
        }
      }
      if (b.look==="bay") front(x+0.19,eps+0.008,0.12,Math.min(0.97,w/4),0.9,"#91a59a");
      front(door-0.29,eps+0.022,0.088,0.57,0.89,"#758c7c");
      front(door-0.18,eps+0.024,0.61,0.33,0.22,"#a9bdb1");
      for(const h of sideDoors) if (h.x>=x && h.x<=x+w) {
        front(h.x-0.23,eps+0.044,0.073,0.46,0.82,"#8d9b82");
        front(h.x+0.11,eps+0.046,0.40,0.055,0.044,"#ddd1a9",null);
      }
      if (b.look==="clinic") {
        front(door-0.33,eps+0.027,1.17,0.66,0.36,"#ede8d2");
        front(door-0.061,eps+0.029,1.22,0.122,0.25,"#aa604f",null);
        front(door-0.14,eps+0.030,1.286,0.28,0.104,"#aa604f",null);
      }
      if (b.look==="shop") {
        const cloth=b.type==="bakery" ? "#b28774" : b.type==="laundry" ? "#86a7a2" : "#91a98a";
        for(let j=0;j<7;j++) {
          const ax=door-0.68+0.195*j;
          poly([[ax,eps,1.15],[ax+0.196,eps,1.15],[ax+0.196,eps+0.45,0.98],[ax,eps+0.45,0.98]],j%2?"#e8e0c8":cloth,null);
        }
        front(door-0.68,eps+0.45,0.90,1.365,0.08,cloth);
      }
      box(door-0.38,eps+0.12,0.75,0.21,0.012,0.065,"#e5dfc8","#c8c4ad","#adb299");
      scenery.push({x:door,y:end,site:b.id,faces});
    }
    for (const oil of tile.fuelStops) {
      const x=oil.localX,y=oil.localY;
      if (oil.kind==="station") {
        faces=terrain;
        plane(x-1.62,y-0.38,3.21,2.05,"#d6d7c2",0.021);
        for (const dx of [-1.40,1.28]) {
          faces=[];
          box(x+dx,y+1.13,0.14,0.14,0,1.87,"#b8aa8b","#a6a48d","#939a83");
          scenery.push({x:x+dx,y:y+1.27,faces});
        }
        faces=[];
        for (const dx of [-0.71,0.52]) {
          box(x+dx,y+0.63,0.34,0.30,0.02,0.80,"#d8c2a8","#af795e","#876b58");
          front(x+dx+0.054,y+0.935,0.58,0.24,0.13,"#e6e9d2");
          front(x+dx+0.23,y+0.939,0.19,0.035,0.32,"#605f51",null);
        }
        box(x-1.56,y+0.45,3.11,1.13,1.84,0.21,"#e6deca","#ab765c","#c5b192");
        front(x-0.34,y+1.59,1.89,0.68,0.13,"#f4ead2",null);
        scenery.push({x,y:y+1.58,faces});
      } else {
        faces=[];
        if (oil.kind==="wreck") {
          box(x-0.76,y+0.39,1.48,0.61,0.07,0.30,"#a6ac9d","#8f9586","#798779");
          box(x-0.37,y+0.43,0.67,0.51,0.36,0.27,"#bdc4b5","#809a94","#849b92");
        }
        for (const dx of [0.28,0.55]) {
          box(x+dx,y+0.23,0.24,0.18,0,0.36,"#ae8765","#ad6f55","#8b674f");
          front(x+dx+0.052,y+0.416,0.12,0.13,0.10,"#e6d4b7",null);
        }
        scenery.push({x,y:y+0.86,faces});
      }
    }
    if (tile.depot) {
      const {localX:x,localY:y}=tile.depot;
      faces=[];
      box(x-0.57,y+0.18,1.11,0.51,0.02,0.10,"#c4a277","#a88764","#8d7859");
      box(x-0.49,y+0.22,0.53,0.42,0.12,0.36,"#d0b28b","#af8b69","#93775f");
      box(x+0.06,y+0.24,0.39,0.38,0.12,0.34,"#ccb08b","#a78b6f","#91795f");
      front(x-0.31,y+0.65,0.25,0.21,0.12,"#e2ddbd");
      for (const dx of [x-0.42,x+0.17]) front(dx,y+0.65,0.12,0.039,0.34,"#7f8c77",null);
      scenery.push({x,y:y+0.69,faces});
    }
    if (tile.hub) {
      for(const [x,y,w,d] of hubSolids.slice(3,5)) {
        faces=[];
        box(x,y,w,d,0.11,0.27,"#9fb6aa","#74877e","#6c7f74");
        box(x+0.35,y+0.06,w-0.67,d-0.12,0.38,0.25,"#aac0b6","#899e95","#748b81");
        for(const dx of [0.28,w-0.30]) foliage(x+dx,y+d+0.019,0.13,0.14,0.135,"#59685d");
        scenery.push({x:x+w/2,y:y+d,faces});
      }
    }
    for(const [x,y] of [[0.79,7.95],[4.73,8.9],[12.74,7.78],[15.74,9.77]].sort((a,b)=>17*(a[0]-b[0])+25*(a[1]-b[1]))) {
      if (tile.fuelStops.some(o=>o.kind==="station" && Math.abs(o.localX-x)<1.7 && Math.abs(o.localY-y)<1.5)) continue;
      faces=[];
      if(tile.zone===3) {
        box(x,y,0.66,0.48,0,0.32,"#cab891","#ab9775","#968b6b");
        front(x+0.04,y+0.483,0.035,0.56,0.24,"#bdab86");
      } else {
        plane(x-0.23,y-0.13,0.52,0.4,"#b2bda3",0.019);
        box(x,y,0.115,0.13,0,0.81,"#a39c81","#898b74","#747e69");
        foliage(x+0.14,y+0.05,0.90,0.46,0.33,tile.variant%2?"#a9b999":"#b9bea0");
        foliage(x-0.01,y-0.10,1.17,0.34,0.30,"#b8c2a1");
        foliage(x+0.01,y-0.11,1.40,0.24,0.21,"#c8caab");
      }
      scenery.push({x,y,faces});
    }
    return {terrain,scenery};
  }
  function buildingAt(seed,p) {
    // Pick the same visible faces used to draw the roof and walls.
    const map=atlas(seed), clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
    const near=nearby(seed,{x:clamp(p.x,map.x,map.x+map.w-0.01),y:clamp(p.y,map.y,map.y+map.h-0.01)},1,1);
    let hit, depth=-Infinity;
    for (const tile of near) {
      const x=p.x-tile.origin.x,y=p.y-tile.origin.y;
      const screenX=51*x-38*y,screenY=17*x+25*y;
      for (const part of art(tile).scenery) {
        if (!part.site) continue;
        const order=17*(part.x+tile.origin.x)+25*(part.y+tile.origin.y);
        if (order<depth) continue;
        if (part.faces.some(({points})=>{
          let inside=false;
          for (let i=0,j=points.length-1;i<points.length;j=i++) {
            const [ax,ay,az]=points[i], [bx,by,bz]=points[j];
            const aY=17*ax+25*ay-43*az,bY=17*bx+25*by-43*bz;
            if ((aY>screenY)===(bY>screenY)) continue;
            const aX=51*ax-38*ay,bX=51*bx-38*by;
            if (screenX<aX+(bX-aX)*(screenY-aY)/(bY-aY)) inside=!inside;
          }
          return inside;
        })) { hit=part.site; depth=order; }
      }
    }
    return hit;
  }
  return {size,bounds,junction,defaultSeed,seedValue,newSeed,make,district,building,valid,route,tileAt,nearby,point,buildingWalls,
    walkable,crossing,buildingsIn,survey,surveyLabel,atlas,art,buildingAt,vehicleArt};
})();
