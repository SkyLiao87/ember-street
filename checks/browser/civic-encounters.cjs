// Controlled, offline rendered encounters from the real engine's scheduled first
// tell. Each starts with the other actors removed to isolate the counter.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const {launch,waitFor}=require("../game-run.cjs");
const {resolve,join}=require("node:path");
const fs=require("node:fs"),os=require("node:os");
const {pathToFileURL}=require("node:url");
const html=pathToFileURL(resolve(process.argv[2]||"ember-street.html")).href;
const key="ember-street.rebuild.v1";
const spec={
  pump:{day:7,work:"water",title:"倒灌者",command:"退入内侧",rare:"seal"},
  rail:{day:11,work:"freight",title:"空车长",command:"翻信号牌",rare:"tag"},
  relay:{day:15,work:"power",title:"Lantern Warden",command:"Cut the feed",rare:"relay"}
};
function stage(id) {
  const b=spec[id], src=launch(24);
  src.act("newCampaign");const s=src.saved();
  s.day=b.day;s.place=s.base;s.p={x:2.24,y:4.6,hp:100};s.field.clubLevel=3;
  s.sites.home.stock=60;
  s.campaign.projects[b.work]=true;
  if(id==="relay"){
    s.campaign.projects.water=s.campaign.projects.freight=true;
    s.campaign.power="street";s.campaign.finalArmed=true;
  }
  const opts={civic:true}, run=launch(24,s,"zh-Hans",opts);
  run.act("resume");run.act("night");
  const boss=()=>{run.act("save");return run.saved().enemies.find(e=>e.boss===id)};
  waitFor(run,()=>boss(),85);
  const fresh=run.saved();
  fresh.enemies=fresh.enemies.filter(e=>e.boss===id);
  fresh.waveIndex=100;
  fresh.sites.home.hp=96;
  fresh.p={x:2.24,y:4.6,hp:100};
  return fresh;
}
async function check(options,id,shotDir) {
  const b=spec[id], touch=id!=="relay", data=stage(id);
  const dir=fs.mkdtempSync(join(os.tmpdir(),"ember-civic-"));
  const ctx=await chromium.launchPersistentContext(dir,{...options,offline:true,hasTouch:touch,reducedMotion:"reduce",
    viewport:touch?{width:375,height:667}:{width:1280,height:800}});
  const p=ctx.pages()[0]||await ctx.newPage();const errors=[];
  p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(10000);
  try {
    await p.route("**/*",r=>{
      if(r.request().url()===html)return r.continue();
      errors.push("non-local request");return r.abort();
    });
    await p.goto(html);await p.locator("#menuScreen").waitFor();
    await p.evaluate(({key,data,touch})=>{
      localStorage.setItem(key,JSON.stringify(data));
      localStorage.setItem("ember-street.single.v1.slot","campaign");
      localStorage.setItem("ember-street.single.v1.edition","daylight");
      if(touch)localStorage.setItem("ember-street.single.v1.language","zh-Hans");
    },{key,data,touch});
    const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const click=(sel,timeout=3000)=>p.locator(sel).first()[touch?"tap":"click"]({timeout});
    const cdp=touch?await ctx.newCDPSession(p):null;
    const hold=async down=>{
      const r=await p.locator("#mainAction").boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
      if(cdp)await cdp.send("Input.dispatchTouchEvent",{type:down?"touchStart":"touchEnd",touchPoints:down?[{x,y}]:[]});
      else if(down){await p.mouse.move(x,y);await p.mouse.down()}else await p.mouse.up();
    };
    await p.reload();await click("#frontContinue");
    assert.match(await p.locator("#sound").getAttribute("aria-label"),/Turn sound on|开启声音/);
    await p.locator("#bossInput").waitFor();
    assert.equal(await p.locator("#heavyTitle").innerText(),b.title);
    assert.equal(await p.locator("#bossInput").innerText(),b.command);
    const r=await p.locator("#bossInput").boundingBox();
    const main=await p.locator("#mainAction").boundingBox();
    assert(r.width>=44 && r.height>=44 && r.y+r.height<main.y);
    if(shotDir)await p.screenshot({path:resolve(shotDir,id+"-tell.png")});
    if (id==="relay") await p.keyboard.press("KeyR");
    else await click("#bossInput");
    if(shotDir)await p.screenshot({path:resolve(shotDir,id+".png")});
    if(id==="pump"){
      await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).enemies.find(e=>e.boss==="pump")?.recovery>0,key);
    }
    await hold(true);
    const stop=Date.now()+15000;
    while(Date.now()<stop && !(await read()).civic.bounties[id]){
      if(await p.locator("#bossInput").isVisible() && id!=="pump") {
        await hold(false);await click("#bossInput",700).catch(()=>{});await hold(true);
      }
      await p.waitForTimeout(130);
    }
    await hold(false);
    const end=await read();
    assert.equal(end.civic.bounties[id]?.day,b.day);
    assert.equal(end.civic.bounties[id]?.collected,false);
    assert.equal(end.civic.pack[b.rare],undefined);
    if(id==="rail")assert.equal(end.sites.home.hp,96);
    if(id==="relay")assert.equal(end.civic.night.cut,true);
    const state=async()=>{const x=await read();return [x.citySeed,x.day,x.elapsed,x.civic.bounties,x.enemies.filter(e=>e.boss).length];};
    console.log(id,"before reopen",await state());
    await p.reload();await p.locator("#menuScreen").waitFor();
    console.log(id,"reopened title",await state());
    await click("#frontContinue");await p.waitForTimeout(400);
    console.log(id,"continued",await state());
    assert.equal((await read()).civic.bounties[id]?.day,b.day);
    assert.equal((await read()).enemies.some(e=>e.boss===id),false);
    assert.deepEqual(errors,[]);
    console.log("PASS",id,touch?"375×667 zh touch":"1280×800 en mouse","muted tell / control / victory / reload",end.p.hp,end.sites.home.hp);
  } finally {await ctx.close();fs.rmSync(dir,{recursive:true,force:true});}
}
async function heldOnly(browser) {
  const data=stage("pump");
  data.elapsed=119.4;
  const page=await browser.newPage({offline:true,hasTouch:true,reducedMotion:"reduce",viewport:{width:375,height:667}});
  try{
    await page.goto(html);await page.locator("#menuScreen").waitFor();
    await page.evaluate(({key,data})=>{
      localStorage.setItem(key,JSON.stringify(data));
      localStorage.setItem("ember-street.single.v1.slot","campaign");
      localStorage.setItem("ember-street.single.v1.language","zh-Hans");
    },{key,data});
    await page.reload();
    await page.locator("#frontContinue").tap();
    await page.locator('#dialog[data-view="chapter"]').waitFor();
    await page.locator('[data-modal="close"]').tap();
    await page.getByText("守住但未击退 · 无稀有遗留件",{exact:false}).waitFor();
    const inspect=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const s=await inspect();assert.equal(s.day,8);
    assert.deepEqual(s.block.history.at(-1).civic,{id:"pump",result:"held"});
    assert.deepEqual(s.civic.bounties,{});
    assert.equal(await page.locator('[data-civic="claim"]').count(),0);
    await page.reload();await page.locator("#frontContinue").tap();
    await page.getByText("守住但未击退 · 无稀有遗留件",{exact:false}).waitFor();
    assert.deepEqual((await inspect()).civic.bounties,{});
    console.log("PASS held watch without defeating: progress and receipt, no salvage, survives reload");
  }finally{await page.close();}
}
module.exports={stage,spec};
if(require.main===module)(async()=>{
  const executablePath=process.env.EMBER_CHROMIUM_PATH;
  const options=executablePath?{executablePath}:{};
  for(const id of Object.keys(spec))await check(options,id,process.argv[3]);
  const b=await chromium.launch(options);
  try{await heldOnly(b)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
