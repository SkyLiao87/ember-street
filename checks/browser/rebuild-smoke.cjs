// A genuine fresh browser campaign first night, not a fifteen-night claim.
const assert=require("node:assert/strict"),{chromium}=require("playwright"),
 {resolve}=require("node:path"),{pathToFileURL}=require("node:url");
const url=pathToFileURL(resolve(process.argv[2]||"ember-street.html")).href;
const key="ember-street.rebuild.v1";
(async()=>{
 const b=await chromium.launch(process.env.EMBER_CHROMIUM_PATH?{executablePath:process.env.EMBER_CHROMIUM_PATH}:{});
 const p=await b.newPage({offline:true,viewport:{width:1280,height:800}});
 const errors=[],bad=[];p.on("pageerror",x=>errors.push(x.message));
 try{
  await p.route("**/*",r=>{if(r.request().url()===url)return r.continue();bad.push(r.request().url());return r.abort()});
  await p.goto(url);const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(await read(),null);
  await p.locator("#frontNew").click();
  await p.locator("#front").waitFor({state:"hidden"});
  const fresh=await read();
  assert.equal(fresh.day,1);assert.equal(fresh.campaign.mode,"story");
  await p.locator("#nightAction").click();await p.locator('[data-modal="start-watch"]').click();
  const main=p.locator("#mainAction"),r=await main.boundingBox();
  await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();
  await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.day===2,key,{timeout:70000});
  await p.mouse.up();
  const dawn=await read();assert.equal(dawn.survived,1);
  assert(!dawn.civic.bounties.pump);assert.equal(await p.locator("#namedWatchDock").innerHTML(),"");
  await p.reload();await p.locator("#frontContinue").click();
  await p.locator("#craftTab").click();await p.locator("#civicWorkshop summary").click();
  const after=await read();assert.equal(after.citySeed,fresh.citySeed);assert.equal(after.day,2);
  assert.equal(await p.locator(".civic-recipe:visible").count(),3);
  assert.match(await p.locator('[data-civic="apron"]').innerText(),/Blueprint/);
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  console.log("PASS fresh exact-file Rebuild: first watch survived on normal clock, original Day 2 reopened, early blueprint locked",after.citySeed);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
