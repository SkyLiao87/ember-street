const { chromium, firefox } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { pathToFileURL }=require("node:url");
const url=process.env.EMBER_TEST_URL || "http://127.0.0.1:8000/";
assert(["127.0.0.1","localhost","[::1]"].includes(new URL(url).hostname));
const html=pathToFileURL(path.resolve(process.argv[2]||"ember-street.html")).href;
const key="ember-street.single.v1";
const check=async(type,src)=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"ember-offline-"));
 let expected;
 const isFile=src===html;
 for(let pass=0;pass<2;pass++){
  const config=type===chromium&&process.env.EMBER_CHROMIUM_PATH?{executablePath:process.env.EMBER_CHROMIUM_PATH}:{};
  const context=await type.launchPersistentContext(dir,{...config,reducedMotion:"reduce",offline:isFile,viewport:{width:1024,height:760}});
  try{
   const p=context.pages()[0]||await context.newPage(),errors=[],unexpected=[];
   p.on("pageerror",e=>errors.push(e.message));
   await context.route("**/*",async route=>{
    const u=new URL(route.request().url());
    if(u.protocol==="file:"?u.href===html:(!isFile&&u.origin===new URL(url).origin))return route.continue();
    unexpected.push(u.href.slice(0,100));await route.abort();
   });
   await p.goto(src);await p.locator("#menuScreen").waitFor({timeout:20000});
   const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
   if(!pass){
    assert.equal(await read(),null);
    await p.locator("#frontClassic").click();
    await p.locator("#front").waitFor({state:"hidden"});
    await p.locator("[data-outer-walk]").click();
    await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.block.haul===2,key,{timeout:25000});
    await p.locator("#nightAction").click();
    await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.block.delivered===2,key,{timeout:20000});
    await p.locator("#pause").click();
    expected=await read();assert.equal(expected.place,"home");
   }else{
    const s=await read();assert.equal(s?.citySeed,expected.citySeed);
    assert.equal(s.block.delivered,2);assert.equal(s.sites.home.stock,5);
    await p.locator("#frontContinue").click();
    await p.locator("[data-opening=search]").waitFor({timeout:10000});
   }
   assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
   console.log(type.name(),isFile?"offline file":"isolated loopback",pass?"PASS cold launch":"created",expected.citySeed);
  }finally{await context.close()}
 }
 fs.rmSync(dir,{recursive:true,force:true});
};
(async()=>{
 for(const t of [process.env.ENGINE==="firefox"?firefox:chromium])for(const src of [html,url])try{await check(t,src)}catch(e){console.error(t.name(),src,e);process.exitCode=1}
})().catch(e=>{console.error(e);process.exitCode=1});
