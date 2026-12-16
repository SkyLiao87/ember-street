// Controlled browser comparison: two copies of one ordinary fresh save.
// No virtual clock, changed inventory, enemy edits or per-frame game calls.
const assert=require("node:assert/strict");
const { chromium }=require("playwright");
const url=process.env.EMBER_TEST_URL || "http://127.0.0.1:8000/";
const key="ember-street.single.v1";
assert(["127.0.0.1","localhost","[::1]"].includes(new URL(url).hostname));
(async()=>{
 const browser=await chromium.launch(process.env.EMBER_CHROMIUM_PATH?{executablePath:process.env.EMBER_CHROMIUM_PATH}:{});
 const start=async raw=>{
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:"reduce"});
  page.setDefaultTimeout(25000);
  if(raw)await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key,raw});
  await page.goto(url);
  await page.locator("#frontClassic").click();
  await page.locator("#front").waitFor({state:"hidden"});
  await page.locator("[data-outer-walk]").waitFor();
  return page;
 };
 try{
  const sample=await start();
  const raw=await sample.evaluate(k=>localStorage.getItem(k),key);
  const first=JSON.parse(raw);
  assert.equal(first.elapsed,0);assert.equal(first.block.delivered,0);assert.equal(first.p.hp,100);
  await sample.close();
  const trips=[];
  for(const route of ["shortcut","outer"]){
   const p=await start(raw);
   const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
   assert.equal((await read()).citySeed,first.citySeed);
   await p.locator(route==="outer"?"[data-outer-walk]":'[data-obj="pile-west"]').click();
   await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).block.haul===2,key);
   const load=await read();assert.equal(load.sites.home.stock,3);
   await p.locator("#nightAction").click();
   await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).block.delivered===2,key);
   const stored=await read();
   const row={route,seed:stored.citySeed,pickup:+load.elapsed.toFixed(2),atHome:+stored.elapsed.toFixed(2),
     before:load.p.hp,after:stored.p.hp,delivered:stored.block.delivered,stock:stored.sites.home.stock};
   console.log(row);trips.push(row);
   assert.equal(stored.place,"home");assert.equal(row.stock,5);
   await p.close();
  }
  assert(trips[0].before<trips[1].before);
  assert(trips[0].after<trips[1].after);
  console.log("PASS: equal timber, different exposure");
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
