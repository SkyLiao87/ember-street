// Offline UI checks only. Each fixture is a disposable stored game; all
// spending, searching, picking a family, recovery and reloading use the page.
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const {launch}=require("../game-run.cjs"),{resolve}=require("node:path"),{pathToFileURL}=require("node:url");
const html=pathToFileURL(resolve(process.argv[2]||"ember-street.html")).href,out=process.argv[3];
const base="ember-street.single.v1",campaign="ember-street.rebuild.v1";
const seed=(long=false,day=2)=>{
 const g=launch(109);if(long)g.act("newCampaign");g.act("resume");g.act("save");const s=g.saved();
 s.day=day;s.place=s.base;s.p={x:2.24,y:4.60,hp:100};s.elapsed=0;
 s.bag.cloth=1;s.bag.wood=1;s.sites.home.materials.wood=1;
 return s;
};
async function fixture(b,s,{long=false,zh=true,width=320,height=568,edition="daylight"}={},fn){
 const slot=long?campaign:base;
 const p=await b.newPage({offline:true,hasTouch:zh,viewport:{width,height},reducedMotion:"reduce"});
 const errors=[],requests=[];
 p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(10000);
 try {
  await p.route("**/*",r=>{
   if(r.request().url()===html)return r.continue();
   requests.push(r.request().url());return r.abort();
  });await p.goto(html);
  await p.evaluate(({s,slot,base,long,zh,edition})=>{
   localStorage.setItem(slot,JSON.stringify(s));
   localStorage.setItem(base+".edition",edition);
   localStorage.setItem(base+".language",zh?"zh-Hans":"en");
   localStorage.setItem(base+".slot",long?"campaign":"classic");
  },{s,slot,base,long,zh,edition});
  const click=sel=>p.locator(sel).first()[zh?"tap":"click"]();
  const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),slot);
  const reopen=async()=>{await p.reload();await click("#frontContinue");};
  const inspect=async()=>{
   await click("#craftTab");
   if(!await p.locator("#civicWorkshop").evaluate(n=>n.open))await click("#civicWorkshop summary");
  };
  const snap=async name=>{
   if(out)await p.screenshot({path:resolve(out,name+".png")});
  };
  await reopen();
  await fn({p,click,read,inspect,snap,reopen});
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 } finally{await p.close()}
}
(async()=>{
 const b=await chromium.launch(process.env.EMBER_CHROMIUM_PATH?{executablePath:process.env.EMBER_CHROMIUM_PATH}:{});
 try{
  // No civic structure in this fixture: exercises legacy loading, real pickup,
  // then exact depletion from the store. Extra wood in the pack remains.
  await fixture(b,seed(),{},async({p,click,read,inspect,snap})=>{
   const apron=p.locator('[data-plan="apron"]');
   await inspect();
   await apron.locator(".civic-lead").waitFor();
   assert.equal(await p.locator(".civic-recipe:visible").count(),3);
   assert.match(await apron.innerText(),/缺少专用件/);
   assert.match(await apron.locator(".civic-lead").innerText(),/搜 旧公寓 · 抽屉/);
   assert.match(await apron.locator('[data-material="wood"]').innerText(),/仓扣 1 · 包扣 0/);
   assert.match(await apron.locator('[data-material="cloth"]').first().innerText(),/专用仓 0 · 背包 0 · 缺 1/);
   const label=apron.locator('[data-material="wood"] .item-name');
   assert(await label.evaluate(e=>getComputedStyle(e).clipPath==="none" && e.getBoundingClientRect().width>10));
   await apron.locator("strong").evaluate(e=>{
    const scroller=e.closest(".rail");
    scroller.scrollTop+=e.getBoundingClientRect().top-scroller.getBoundingClientRect().top-49;
   });
   await snap("classic-pocket-cue");
   await click("#statusTab");await click('[data-obj="loot:0"]');
   await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).civic.pack.cloth===1,base);
   await inspect();
   assert.match(await apron.locator(".civic-lead").innerText(),/在背包/);
   await click('[data-civic="deposit"]');
   assert.equal((await read()).civic.stores.home.cloth,1);
   await click('[data-civic="apron"]');
   const state=await read();
   assert.equal(state.civic.job.charged.store.wood,1);
   assert.equal(state.civic.job.charged.bag.cloth,1);
   assert.equal(state.civic.job.charged.bag.wood,0);
   assert.equal(state.civic.stores.home.cloth,0);
   console.log("PASS classic touch 320×568: no-ownership clue → drawer search → bag and deposit → precise store/pack charge");
  });
  // Controlled old same-city day16, before claiming the final reward. Model
  // currency is already split so the whole branch can finish without extra trips.
  const late=seed(true,1),e=launch(109,late,"zh-Hans",{civic:true});e.act("resume");e.act("save");
  const s=e.saved();
  s.day=16;s.place=s.base;s.p={x:2.24,y:4.60,hp:100};s.elapsed=0;
  s.campaign.mode="endless";s.campaign.completedDay=15;s.campaign.projects={water:true,freight:true,power:true};
  s.civic.gear.relay="liner";s.civic.bounties.relay={day:15,place:"home",collected:false};
  s.sites.home.materials.parts=1;s.bag.parts=1;
  await fixture(b,s,{long:true,zh:false,width:1280,height:800},async({p,click,read,inspect,snap,reopen})=>{
   await inspect();
   const before=await read();
   const choose='[data-retrofit-family="relay"]';
   await click(choose);assert.equal(await p.locator(choose).getAttribute("aria-pressed"),"true");
   assert.deepEqual((await read()).civic,before.civic);
   const hold=p.locator('[data-plan="hold"]'),patch=p.locator('[data-plan="patch"]');
   assert.match(await hold.locator(".civic-lead").innerText(),/Recover Ceramic relay at /i);
   assert.match(await hold.locator('[data-material="parts"]').innerText(),/Use store 1 · pack 1/);
   assert.match(await patch.locator(".civic-lead").innerText(),/Recover Ceramic relay /i);
   await p.locator('[data-retrofit-section="relay"] .civic-fork').evaluate(e=>e.scrollIntoView({block:"start"}));
   await snap("rebuild-branch-compare");
   await click('[data-civic="claim"]');
   assert.equal((await read()).civic.pack.relay,1);
   assert.match(await hold.locator(".civic-lead").innerText(),/in your pack/i);
   await click('[data-civic="deposit"]');await click('[data-civic="hold"]');
   const paid=await read();
   assert.equal(paid.civic.job.charged.store.parts,1);
   assert.equal(paid.civic.job.charged.bag.parts,1);
   await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).civic.gear.relay==="hold",campaign);
   await p.locator('[data-civic="patch"]').filter({hasText:/Other branch installed/i}).waitFor();
   await reopen();
   await inspect();await click(choose);
   const again=await read();
   assert.equal(again.citySeed,before.citySeed);assert.equal(again.day,16);
   assert.equal(again.civic.stores.home.relay,0);
   assert.equal(again.civic.bounties.relay.collected,true);
   assert.equal(await p.locator('[data-civic="claim"]').count(),0);
   assert(await p.locator('[data-civic="patch"]').isDisabled());
   console.log("PASS controlled Day 16 desktop: original reward → bag → store → mixed charge → branch lock → reopen same city");
  });
  // Missed drop is not a shopping hint or an instruction to store nonexistent stock.
  const missed=seed(true,8);missed.campaign.projects.water=true;
  await fixture(b,missed,{long:true,width:375,height:667},async({p,inspect})=>{
   await inspect();
   assert.match(await p.locator('[data-plan="seal"] .civic-lead').innerText(),/错过了该遗留件，无法补领/);
   assert.equal(await p.locator('[data-civic="claim"]').count(),0);
   console.log("PASS missed nightly salvage gets an honest recovery limit in Rebuild");
  });
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
