// Optional acceptance test: serve this checkout locally and provide Playwright + Chromium.
const pw = require("playwright");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { launch, waitFor } = require("../game-run.cjs");
const classicKey="ember-street.single.v1", campaignKey="ember-street.rebuild.v1";
const url=process.env.EMBER_TEST_URL || "http://127.0.0.1:8000/";
assert.ok(["127.0.0.1","localhost","[::1]"].includes(new URL(url).hostname),"Run on a local development server only");

function freshSave(mode) {
  const game=launch(78);
  game.act(mode==="campaign" ? "newCampaign" : "resume");
  game.act("save");
  return JSON.stringify(game.saved());
}

async function check(browser,{mode,refuse,stale,withoutOther=false,zh=false,raw='{"version":999,"citySeed":1234567}'}){
  const other=mode==="classic" ? "campaign" : "classic";
  const badKey=mode==="classic" ? classicKey : campaignKey;
  const goodKey=mode==="classic" ? campaignKey : classicKey;
  const good=withoutOther ? null : freshSave(other);
  const dawn=mode==="campaign" ? freshSave("campaign") : good;
  const page=await browser.newPage({viewport:zh ? {width:375,height:667} : {width:1280,height:800},
    reducedMotion:"reduce",acceptDownloads:true});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  try{
    await page.addInitScript(({classicKey,campaignKey,badKey,goodKey,other,good,raw,dawn,refuse,zh})=>{
      // Each case has its own fresh browser context. Never re-seed on reload.
      if(!localStorage.getItem("ember-acceptance-fixture")){
        localStorage.setItem("ember-acceptance-fixture","1");
        localStorage.setItem(badKey,raw);
        if(good!==null) localStorage.setItem(goodKey,good);
        if(dawn!==null) localStorage.setItem(campaignKey+".dawn",dawn);
        localStorage.setItem(classicKey+".slot",good ? other : "classic");
        if(zh) localStorage.setItem(classicKey+".language","zh-Hans");
      }
      if(refuse){
        const write=Storage.prototype.setItem;
        Storage.prototype.setItem=function(key,value){
          if ((refuse==="backup" && key.includes(".recovery.")) || (refuse==="primary" && key===badKey))
            throw new DOMException("simulated quota","QuotaExceededError");
          return write.call(this,key,value);
        };
      }
    },{classicKey,campaignKey,badKey,goodKey,other,good,raw,dawn,refuse,zh});
    const inspect=()=>page.evaluate(({classicKey,campaignKey,badKey,goodKey})=>({
      bad:localStorage.getItem(badKey), good:localStorage.getItem(goodKey), active:localStorage.getItem(classicKey+".slot"),
      dawn:localStorage.getItem(campaignKey+".dawn"),
      recovery:Object.keys(localStorage).filter(k=>k.startsWith(badKey+".recovery.") && !k.endsWith(".dawn"))
        .map(k=>({raw:localStorage.getItem(k),dawn:localStorage.getItem(k+".dawn")}))
    }),{classicKey,campaignKey,badKey,goodKey});
    const menu=page.locator("#menuScreen");
    await page.goto(url,{waitUntil:"domcontentloaded"});
    await menu.waitFor();
    const button=mode==="classic" ? "#frontClassic" : "#frontNew";
    const before=await inspect();
    assert.deepEqual(before,{bad:raw,good,active:good ? other : "classic",dawn,recovery:[]});
    await page.locator(button).click();
    const dialog=page.locator("#dialog");
    await dialog.waitFor();
    assert.match(await dialog.innerText(),zh ? /这个模式的存档无法读取/ : /Could not read this mode’s save/);
    assert.deepEqual(await inspect(),before);
    const savedFile=page.waitForEvent("download");
    await page.locator('[data-modal="download-slot"]').click();
    assert.equal(await readFile(await (await savedFile).path(),"utf8"),raw);
    await page.locator('#dialogContent [data-modal="close"]').click();
    assert.deepEqual(await inspect(),before);
    await page.reload({waitUntil:"domcontentloaded"});
    await menu.waitFor();
    assert.deepEqual(await inspect(),before);
    await page.locator(button).click();
    if(stale) {
      // Simulate an external write after displaying the prompt, before confirmation.
      const key=stale==="dawn" ? campaignKey+".dawn" : badKey;
      await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key,value:freshSave(mode)+" "});
    }
    const atConfirm=await inspect();
    const copies=[{raw,dawn:mode==="campaign" ? dawn : null}];
    await page.locator('[data-modal="recover-slot"]').click();
    if(stale) {
      assert.match(await dialog.innerText(),/The save changed/);
      assert.deepEqual(await inspect(),atConfirm);
      assert.equal(await page.locator('[data-modal="recover-slot"]').count(),0);
    } else if(refuse) {
      assert.match(await dialog.innerText(),refuse==="backup" ? /Could not back up/ : /Could not write the new save/);
      assert.deepEqual(await inspect(),refuse==="backup" ? before : {...before,recovery:copies});
    } else {
      await page.locator("#introScreen").waitFor();
      const after=await inspect(), newRun=JSON.parse(after.bad);
      assert.equal(after.good,before.good);
      assert.equal(after.active,mode);
      assert.deepEqual(after.recovery,copies);
      assert.equal(newRun.day,1);
      assert.equal(Boolean(newRun.campaign),mode==="campaign");
      if(mode==="classic") assert.equal(after.dawn,dawn);
      else assert.equal(JSON.parse(after.dawn).citySeed,newRun.citySeed);
      await page.reload({waitUntil:"domcontentloaded"});
      await menu.waitFor();
      assert.deepEqual(await inspect(),after);
      // Classic does not show Continue until the player's first action.
      await page.locator(newRun.started ? "#frontContinue" : button).click();
      await page.locator("[data-outer-walk]").waitFor();
      const resumed=await inspect();
      assert.equal(JSON.parse(resumed.bad).citySeed,newRun.citySeed);
      assert.equal(resumed.good,before.good);
      assert.equal(resumed.active,mode);
      assert.deepEqual(resumed.recovery,copies);
    }
    assert.deepEqual(errors,[]);
    console.log("PASS",mode,refuse ? "refused "+refuse : stale ? "changed "+stale :
      withoutOther ? "only one damaged slot" : "other slot preserved",zh ? "zh-Hans" : "en");
  } finally {await page.close();}
}
// Produce both fixtures by running the ordinary game engine rather than editing fields.
// The browser starts at the defeat screen; this is not a browser playthrough from Day 1.
async function validSlots(browser) {
  const classic=launch(78), campaign=launch(192);
  classic.act("resume");
  campaign.act("newCampaign");
  for(const game of [classic,campaign]) {
    game.act("visit","home");
    waitFor(game,()=>game.map().place==="home");
    game.act("night");
    game.advance(3);
    game.act("save");
    assert.equal(game.saved().phase,"night");
  }
  waitFor(campaign,()=>!!campaign.status().ending,55);
  const snapshots={
    [classicKey]:JSON.stringify(classic.saved()),
    [campaignKey]:JSON.stringify(campaign.saved()),
    [campaignKey+".dawn"]:JSON.stringify(campaign.saved(campaignKey+".dawn")),
    [classicKey+".slot"]:"campaign"
  };
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:"reduce"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const stored=key=>page.evaluate(key=>localStorage.getItem(key),key);
  const click=selector=>page.locator(selector).click({timeout:9000});
  const menu=async()=>{await click("#pause");await click('[data-modal="menu"]');};
  try {
    await page.addInitScript(saves=>{
      if(localStorage.getItem("ember-acceptance-fixture")) return;
      localStorage.setItem("ember-acceptance-fixture","1");
      for(const [key,value] of Object.entries(saves)) localStorage.setItem(key,value);
    },snapshots);
    await page.goto(url,{waitUntil:"domcontentloaded"});
    await click("#frontContinue");
    await click('[data-campaign="retry"]');
    await menu();
    const retried=await stored(campaignKey);
    assert.equal(await stored(classicKey),snapshots[classicKey]);
    assert.equal(await stored(campaignKey+".dawn"),snapshots[campaignKey+".dawn"]);
    assert.equal(JSON.parse(retried).phase,"day");
    assert.equal(JSON.parse(retried).ending,null);
    assert.equal(JSON.parse(retried).citySeed,campaign.saved().citySeed);

    await click("#frontClassic");
    assert.equal(await stored(classicKey+".slot"),"classic");
    await page.reload({waitUntil:"domcontentloaded"});
    await click("#frontContinue");
    await menu();
    const resumed=await stored(classicKey);
    assert.equal(JSON.parse(resumed).phase,"night");
    assert.equal(JSON.parse(resumed).citySeed,classic.saved().citySeed);
    assert.ok(JSON.parse(resumed).elapsed>=classic.saved().elapsed);
    assert.equal(await stored(campaignKey),retried);

    await click("#frontNew");
    await menu();
    assert.equal(await stored(classicKey+".slot"),"campaign");
    assert.equal(await stored(classicKey),resumed);
    assert.equal(JSON.parse(await stored(campaignKey)).citySeed,campaign.saved().citySeed);
    assert.deepEqual(errors,[]);
    console.log("PASS campaign defeat → dawn retry → switch → classic night reload → switch back");
  } finally {await page.close();}
}


// Existing storage may become unreadable without losing write permission.
// A blank-looking title must never replace the old city in that case.
async function unavailable(browser,reason) {
  const page=await browser.newPage({viewport:{width:320,height:568},reducedMotion:"reduce"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(12000);
  const primary=freshSave("campaign");
  const records=reason==="read" ? {
    [classicKey]:freshSave("classic"), [campaignKey]:primary,
    [campaignKey+".dawn"]:primary, [classicKey+".slot"]:"campaign"
  } : {[classicKey+".language"]:"zh-Hans"};
  try {
    await page.addInitScript(({reason,records})=>{
      for(const [k,v] of Object.entries(records)) localStorage.setItem(k,v);
      const read=Storage.prototype.getItem;
      window.inspectTestSlots=()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,read.call(localStorage,k)]));
      if(reason==="read") Storage.prototype.getItem=()=>{throw new DOMException("denied","SecurityError")};
      else Storage.prototype.setItem=()=>{throw new DOMException("full","QuotaExceededError")};
    },{reason,records});
    await page.goto(url);
    const warning=page.locator("#frontStorage");
    await warning.waitFor();
    assert.match(await warning.innerText(),reason==="read" ? /Autosave unavailable/ : /无法自动存档/);
    for(const [selector,pattern] of [["#frontNew",/15/],["#frontClassic",/3/]]) {
      const button=page.locator(selector);
      assert.match(await button.innerText(),pattern);
      const bounds=await button.boundingBox();
      assert(bounds.x>=0 && bounds.x+bounds.width<=321 && bounds.y+bounds.height<=568);
    }
    assert.deepEqual(await page.evaluate(()=>window.inspectTestSlots()),records);
    await page.locator("#frontNew").click();
    await page.locator("#front").waitFor({state:"hidden"});
    await page.locator("#pause").click();
    await page.locator('[data-modal="menu"]').click();
    await warning.waitFor();
    assert.deepEqual(await page.evaluate(()=>window.inspectTestSlots()),records);
    assert.deepEqual(errors,[]);
    console.log("PASS",reason,"denied: preflight warning, 320×568 menu, no writes to old saves");
  } finally {await page.close();}
}

(async()=>{
  const engine=process.env.ENGINE || "chromium";
  const options=engine==="chromium" && process.env.EMBER_CHROMIUM_PATH ? {executablePath:process.env.EMBER_CHROMIUM_PATH} : {};
  const browser=await pw[engine].launch(options);
  try{
    await unavailable(browser,"read");
    await unavailable(browser,"write");
    await validSlots(browser);
    for(const [name,corrupt] of [
      ["missing resident",s=>delete s.block.people.lan],
      ["missing lots",s=>s.survival.lots=null],
      ["missing projects",s=>s.campaign.projects=null],
      ["invalid salvage-store record",s=>s.civic={pack:{},stores:[],gear:{}}],
    ]){
      const s=JSON.parse(freshSave("campaign"));
      corrupt(s);
      await check(browser,{mode:"campaign",withoutOther:true,raw:JSON.stringify(s)});
      console.log("  restored from",name);
    }
    for(const fixture of [
      {mode:"classic"},{mode:"campaign"},{mode:"classic",refuse:"backup"},
      {mode:"classic",withoutOther:true,zh:true,raw:"{损坏的存档"},
      {mode:"campaign",refuse:"primary"},{mode:"classic",stale:"primary"},
      {mode:"campaign",stale:"dawn"},{mode:"campaign",withoutOther:true,raw:""}
    ]) await check(browser,fixture);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
