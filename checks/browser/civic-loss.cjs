// Offline QA only: isolate a low-HP first tell to test boss-specific last-hit
// copy and persistence. The full campaign never creates or injects this data.
const {chromium}=require("playwright");
const {stage}=require("./civic-encounters.cjs");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url"),{resolve}=require("node:path");
const file=pathToFileURL(resolve(process.argv[2]||"ember-street.html")).href;
const slot="ember-street.rebuild.v1",out=process.argv[3];
async function loss(browser,id,source,tip) {
  const page=await browser.newPage({hasTouch:true,offline:true,viewport:{width:320,height:568},reducedMotion:"reduce"});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));page.setDefaultTimeout(15000);
  try {
    const save=stage(id);
    save.p.hp=5;
    await page.goto(file);await page.locator("#menuScreen").waitFor();
    await page.evaluate(({slot,save})=>{
      localStorage.setItem(slot,JSON.stringify(save));
      localStorage.setItem("ember-street.single.v1.slot","campaign");
      localStorage.setItem("ember-street.single.v1.language","zh-Hans");
    },{slot,save});
    const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),slot);
    await page.reload();
    await page.locator("#frontContinue").tap();
    await page.locator("#bossInput").waitFor();
    const hit=page.locator("#dialog .last-hit");
    await hit.waitFor();
    const txt=await hit.innerText(), before=await read();
    assert.equal(before.ending,"hurt");
    assert.equal(before.lastHit.kind,id);
    assert(txt.includes(source)&&txt.includes(tip)&&txt.includes(before.lastHit.clock)&&txt.includes("旧公寓"),txt);
    assert.equal(before.civic.bounties[id],undefined);
    assert.equal(before.block.history.at(-1).civic.result,"lost");
    assert(await hit.evaluate(n=>n.scrollWidth<=n.clientWidth));
    if(out)await page.screenshot({path:resolve(out,id+"-last-hit.png")});
    await page.locator('[data-modal="settlement"]').tap();
    assert.equal(await hit.innerText(),txt);
    await page.reload();await page.locator("#frontContinue").tap();
    assert.equal(await hit.innerText(),txt);
    assert.deepEqual((await read()).lastHit,before.lastHit);
    assert.deepEqual(errors,[]);
    console.log("PASS",id,"miss → final hit → settlement → reload",txt.replaceAll("\n"," / "));
  }finally{await page.close();}
}
(async()=>{
  const path=process.env.EMBER_CHROMIUM_PATH;
  const b=await chromium.launch(path?{executablePath:path}:{});
  try{
    await loss(b,"pump","倒灌水锤","退出圈");
    await loss(b,"rail","空车推撞","翻信号牌");
    await loss(b,"relay","连段余电","切断支路");
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
