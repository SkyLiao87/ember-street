const assert=require("node:assert/strict");
const pw=require("playwright");
// Use a newly created dedicated profile for long runs. A supplied run directory
// must already bear the marker written by this script and can only target loopback.
const fs=require("node:fs"), path=require("node:path"), os=require("node:os");
const resume=process.env.EMBER_RESUME_TEST;
const root=process.env.EMBER_RUN_ROOT||os.tmpdir();
const folder=resume || fs.mkdtempSync(path.join(root,"ember-play-"));
const marker=path.join(folder,".ember-ui-test");
if(!resume)fs.writeFileSync(marker,"isolated test");
assert.equal(fs.readFileSync(marker,"utf8"),"isolated test");
const url=process.env.EMBER_TEST_URL || "http://127.0.0.1:8000/";
assert.ok(["127.0.0.1","localhost","[::1]"].includes(new URL(url).hostname)||new URL(url).protocol==="file:");
const engine=process.env.ENGINE||"chromium", touch=process.argv.includes("--touch"), long=process.argv.includes("--campaign");
const zh=process.argv.includes("--zh"), loss=process.argv.includes("--loss");
const key=long?"ember-street.rebuild.v1":"ember-street.single.v1";
const stamp=Date.now(), log=(...v)=>console.log(((Date.now()-stamp)/1000).toFixed(1),...v);
const options=engine==="chromium" && process.env.EMBER_CHROMIUM_PATH?{executablePath:process.env.EMBER_CHROMIUM_PATH}:{};
(async()=>{
 log("test directory",folder);
 const browser=await pw[engine].launchPersistentContext(path.join(folder,"profile"),{...options,offline:url.startsWith("file:"),viewport:touch?{width:375,height:667}:{width:1280,height:800},hasTouch:touch,reducedMotion:"reduce"});
 const page=browser.pages()[0]||await browser.newPage();
 const errors=[]; page.on("pageerror",e=>errors.push(e.message)); page.setDefaultTimeout(15000);
 await browser.route("**/*",route=>{
   const request=new URL(route.request().url());
   const origin=new URL(url);
   if(origin.protocol==="file:"?request.href===origin.href:request.origin===origin.origin)
     return route.continue();
   errors.push("unexpected non-local resource");
   return route.abort();
 });
 const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 const until=async(test,seconds=25)=>{const stop=Date.now()+seconds*1000; do{const s=await read(); if(s&&test(s))return s; if(s?.ending)throw Error("Unexpected result "+s.ending); await page.waitForTimeout(180);}while(Date.now()<stop);throw Error("Timed out "+test)};
 const click=async sel=>{const el=page.locator(sel).first();await el[touch?"tap":"click"]();log(sel)};
 const summary=async(label)=>{const s=await read(); if(!s)return; const home=s.sites[s.base];log(label,s.citySeed,s.day,s.phase,s.elapsed.toFixed(1),s.place,"health",s.p.hp,"door",home.hp,"timber",home.stock,"delivered",s.block.delivered,"searched",s.scavenged,"recruited",s.recruited,"ending",s.ending,s.campaign?.projects||"");};
 const dialog=page.locator("#dialog");
 const skip=async()=>page.locator('#front').waitFor({state:'hidden'});
 const start=async()=>{await click(long?"#frontNew":"#frontClassic");await skip();await page.locator("[data-outer-walk]").waitFor()};
 try{
 log("start",engine,browser.browser().version(),touch?"touch":"mouse",zh?"zh":"en",long?"campaign":"classic",url);
 await page.goto(url);await page.locator("#menuScreen").waitFor();
 if(resume){
  const old=await read();
  assert(long&&old.campaign&&(!old.ending||old.ending==="won")&&old.day>1);
  log("resume from saved progress",old.citySeed,old.day,old.phase);
  await click("#frontContinue");
  if(old.campaign.trip) {
    await page.locator("#map").focus();
    await page.keyboard.down("Space");
    try{await until(s=>!s.campaign.trip,260)}finally{await page.keyboard.up("Space")}
    await summary("resumed trip");
  }
 }else{
 assert.equal(await read(),null);
 if(long){await click('[data-front="settings"]');await click('label:has(input[name=gameEdition][value=daylight])');await click('[data-modal="back"]')}
 if(zh){await click('[data-front="settings"]');await click('label:has(input[name=gameLanguage][value=zh-Hans])');await click('[data-modal="back"]')}
 await start();log("Sound",await page.locator("#sound").getAttribute("aria-label"));
 if(loss){
  await click('[data-obj="pile-west"]');await until(s=>s.ending==="hurt",55);await dialog.waitFor();
  await summary("Loss");const hit=(await read()).lastHit;assert(hit);log(hit,await dialog.innerText());
  await click('[data-modal="fresh"]');await skip();await page.locator("[data-outer-walk]").waitFor();
  const n=await read();assert(!n.ending&&n.day===1&&n.p.hp===100);assert.deepEqual(errors,[]);log("PASS retry");return;
 }
 await click("[data-outer-walk]");await until(s=>s.block.haul===2);await summary("pickup");
 await click("#nightAction");await until(s=>s.block.delivered===2&&s.place==="home");await summary("deposit");
 for(let i=0;i<3&&!(await read()).scavenged;i++) {
  await click("[data-opening=search]");await page.waitForTimeout(2600);
 }
 await until(s=>s.scavenged>=1);await summary("search");
 for(let i=0;i<3&&!await dialog.isVisible();i++){
  await click("[data-opening=meet]");await page.waitForTimeout(3300);
 }
 await click('[data-modal="join"]');await until(s=>s.recruited);await summary("team");
 if(long){
   for(let i=0;i<3;i++){
    await click('[data-obj="loot:'+i+'"]');await until(s=>s.sites.clinic.looted[i]);await summary("clinic "+i);
   }
 }
 await click("#nightAction");await until(s=>s.place==="home");await summary("home");
 }
 const cdp=touch&&engine==="chromium"?await page.context().newCDPSession(page):null;
 const hold=async down=>{
  const r=await page.locator("#mainAction").boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
  if(cdp)await cdp.send("Input.dispatchTouchEvent",{type:down?"touchStart":"touchEnd",touchPoints:down?[{x,y}]:[]});
  else if(down){await page.mouse.move(x,y);await page.mouse.down()}else await page.mouse.up();
 };
 const watch=async day=>{
  if((await read()).phase==="day"){await click("#nightAction");await click('[data-modal="start-watch"]');await until(s=>s.phase==="night")}
  await hold(true);await summary("alarm");
  let messages=new Set(),stop=Date.now()+360000,checkpoint=0,retreat=false;
  const namedSeen=new Set();
  while(Date.now()<stop){
   const s=await read();
   if(s.ending||s.day!==day)break;
   if(s.elapsed>=checkpoint+45){checkpoint=s.elapsed;await summary("watch checkpoint")}
   if(await page.locator("#heavyStatus").isVisible())messages.add(await page.locator("#heavyIntent").innerText());
   if(process.argv.includes("--named-bosses")) {
    const boss=s.enemies.find(e=>e.boss);
    if(boss)namedSeen.add(boss.boss);
    if(!retreat && await page.locator("#bossInput").isVisible()) {
     await hold(false);
     // Check again after releasing: the command is valid only during the tell.
     const press=page.locator("#bossInput");
     if(await press.isVisible()) {
      const label=await press.innerText();
      await press[touch?"tap":"click"]({timeout:700}).catch(()=>{});
      log("boss response",boss?.boss,label);
      retreat=boss?.boss==="pump";
     }
     if(!retreat)await hold(true);
    }
    if(retreat && (!boss || boss.recovery>0)) {
     retreat=false;await hold(true);
    }
   }
   await page.waitForTimeout(270);
  }
  await hold(false);await summary("all-clear");
  if(messages.size)log("visible warnings",...messages);
  if(day===3)assert(messages.size>0,"heavy-watch visual cue");
  if(namedSeen.size)log("named watch",...namedSeen);
  if(process.argv.includes("--named-bosses") && [7,11,15].includes(day)) {
   const expected={7:"pump",11:"rail",15:"relay"}[day];
   assert(namedSeen.has(expected),"a named arrival was observed");
   assert.equal((await read()).civic.bounties[expected]?.day,day);
  }
  const s=await read();assert.equal(s.survived,day);assert.equal(s.block.history.length,day);
 };
 const craft=async (family,tier)=>{
  await click("#craftTab");
  if(tier){await click('[data-family="'+family+'"]');await click('[data-grade="'+tier+'"]')}
  else await click('[data-craft="'+family+'"]');
  await click("#statusTab");
 };
 const defendRoute=async (done)=>{
  // Keep hands off the world: the map receives the ordinary Space shortcut.
  await page.locator("#map").focus();
  await page.keyboard.down("Space");
  try{await until(done,260)}finally{await page.keyboard.up("Space")}
 };
 const project=async id=>{
  await click("[data-show-projects]");await click('[data-campaign="'+id+'"]');
  await defendRoute(s=>!s.campaign.trip);await summary(id);
 };
 const goHome=async()=>{
  if((await read()).place==="home")return;
  await click("#nightAction");await defendRoute(s=>s.place==="home");await summary("returned");
 };
 const equip=async id=>{
  await click("#craftTab");
  const panel=page.locator("#civicWorkshop");
  if(!await panel.evaluate(n=>n.open))await click("#civicWorkshop summary");
  const bin=page.locator('[data-civic="deposit"]');
  if(await bin.count() && await bin.isEnabled())await click('[data-civic="deposit"]');
  const item=page.locator('[data-civic="'+id+'"]');
  assert.equal(await item.isEnabled(),true,await item.innerText());
  await click('[data-civic="'+id+'"]');
  await until(s=>s.civic.gear.pump===id,30);
  await page.locator('[data-civic="'+id+'"]').filter({hasText:/当前等级|Current/i}).waitFor();
  await click("#statusTab");
  await summary("retrofit "+id);
 };
 const playDay=async day=>{
  const claim=page.locator('[data-civic="claim"]').first();
  if(await page.locator('#dialog[data-view="chapter"]').isVisible())await click('[data-modal="close"]');
  if(await claim.isVisible())await click('[data-civic="claim"]');
  if(day===8 && process.argv.includes("--upgrade-path") && (await read()).civic.gear.pump!=="seal"){
   const c=(await read()).civic;
   assert.equal((c.pack.seal||0)+(c.stores.home?.seal||0),1);
   await equip("seal");
   await click("#craftTab");
   const panel=page.locator("#civicWorkshop");
   if(!await panel.evaluate(n=>n.open))await click("#civicWorkshop summary");
   const other=page.locator('[data-civic="med"]');
   assert(await other.isDisabled());assert.match(await other.innerText(),/锁定|branch installed/i);
   await click("#statusTab");
   log("completed mutually exclusive route", (await read()).civic.gear, (await read()).civic.stores.home);
  }
  if(day===2||day===3) {
   if(!(await read()).salvaged?.[day]){
    await click("[data-go-cache]");await until(s=>s.salvaged?.[day],60);await summary("salvage");
   }
   if(day===3 && process.argv.includes("--upgrade-path") && (await read()).place==="garage"){
    for(const i of [1,2])if(!(await read()).sites.garage.looted[i]){
     await click('[data-obj="loot:'+i+'"]');
     await until(s=>s.sites.garage.looted[i],30);
     await summary("garage materials "+i);
    }
   }
   await goHome();
   await until(s=>s.sites.home.queue.length===0,40);
   if(day===2&&(await read()).sites.home.levels.door<2)await craft("door",2);
   if(day===3){
    if(!(await read()).sites.home.lamp)await craft("lamp");
    if((await read()).field.clubLevel<2)await craft("club",2);
    if(!(await read()).sites.home.kits)await craft("dressing");
   }
   await until(s=>!s.sites.home.queue.length,60);
  }
  if(day===4&&(await read()).field.clubLevel<3){
   await craft("club",3);await until(s=>s.field.clubLevel===3,40)
  }
  if([8,12,15].includes(day)&&(await read()).place==="home"){
   let s=await read();
   if(s.p.hp<96&&s.sites.home.kits){await click("#craftTab");await click('[data-act="heal"]');await click("#statusTab");s=await read()}
   if(s.p.hp<85&&s.field.wraps[2]){await click('[data-wrap="3"]');s=await read()}
   if(s.p.hp<85&&s.bag.food)await click('[data-act="eat"]');
   await summary("care");
  }
  const work=({4:"water",8:"freight",12:"power"})[day];
  if(work){
   for(let j=0;j<8&&!(await read()).campaign.projects[work];j++){
    await project("materials");await project("build-"+work);
   }
   assert((await read()).campaign.projects[work]);
   if(day===12&&(await read()).campaign.power!=="street")await project("grid-street");
  }
  if(day===15&&!(await read()).campaign.finalArmed){
   await project("signal");assert((await read()).campaign.finalArmed);
  }
  await goHome();
  if(day===4 && process.argv.includes("--upgrade-path") && !(await read()).civic.gear.pump){
   if(!(await read()).sites.home.looted[1]){
    await click('[data-obj="loot:1"]');
    await until(s=>s.sites.home.looted[1],30);
   }
   await equip("apron");
  }
 };
 if(!(await read()).ending)for(let day=(await read()).day;day<=(long?15:3);day++){
  if(long){
   if((await read()).phase==="day")await playDay(day);
  }else{
  if(day===2){await click("#craftTab");await click('[data-family="door"]');await click('[data-grade="2"]');await click("#statusTab")}
  if(day===3){assert.equal((await read()).sites.home.levels.door,2);await click("#bodyButton");log("Preparation",await page.locator("#dialogTitle").innerText());await click("#closeDialog")}
  }
  await watch(day);
 }
 assert.equal((await read()).ending,"won");await dialog.waitFor();
 await click('[data-modal="settlement"]');await summary("settlement");
 const before=await read();await page.reload();await click("#frontContinue");await dialog.waitFor();
 assert.equal((await read()).citySeed,before.citySeed);assert.equal((await read()).ending,"won");
 if(long){
  assert.equal(before.campaign.completedDay,15);
  await click('[data-campaign="continue"]');
  const next=await until(s=>s.day===16&&s.phase==="day"&&s.campaign.mode==="endless");
  assert.equal(next.citySeed,before.citySeed);
  assert.deepEqual(next.campaign.projects,before.campaign.projects);
  assert.deepEqual(next.campaign.completed,{water:4,freight:8,power:12});
  assert.equal(next.campaign.power,"street");
  assert.equal(next.block.history.length,15);
  await summary("same city");
  await page.reload();await click("#frontContinue");
  const again=await read();assert.equal(again.citySeed,before.citySeed);
  assert.equal(again.day,16);assert.equal(again.campaign.mode,"endless");
  assert.equal(again.base,before.base);
  await summary("reload after continuation");
  if(process.argv.includes("--named-bosses")) {
   await click('[data-civic="claim"]');
   const final=await read();assert.deepEqual(final.civic.pack.relay,1);
   assert.equal(final.civic.bounties.relay.collected,true);
   log("postgame salvage",final.civic.pack,final.civic.bounties);
  }
 }
 assert.deepEqual(errors,[]);log("PASS",long?"campaign":await page.locator("#dialogTitle").innerText());
 }catch(e){console.error(e.message);await page.screenshot({path:path.join(folder,"stopped.png")}).catch(()=>{});await summary("failure");log(errors,await page.locator("body").innerText().then(t=>t.slice(-1200)));throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
