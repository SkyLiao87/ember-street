// Exact offline HTML, disposable profiles, no live saves or remote requests.
// Fixtures establish initial resources only; all following steps are real UI actions.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const {launch}=require("../game-run.cjs");
const {resolve}=require("node:path");
const {pathToFileURL}=require("node:url");
const html=pathToFileURL(resolve(process.argv[2] || "ember-street.html")).href;
const key="ember-street.single.v1";
const bpath=process.env.EMBER_CHROMIUM_PATH;
async function check(browser,zh) {
  const g=launch(91);g.act("resume");g.act("save");const old=g.saved();
  old.day=2;old.place=old.base;old.p={x:2.24,y:4.60,hp:100};
  old.sites.home.looted[0]=true;old.sites.home.materials.wood=1;
  old.bag.cloth=zh ? 2 : 0;old.bag.wood=0;
  const p=await browser.newPage({offline:true, hasTouch:zh,viewport:zh?{width:375,height:667}:{width:1280,height:800},reducedMotion:"reduce"});
  const errors=[],requests=[];
  p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(10000);
  try {
    await p.route("**/*",r=>{
      if(r.request().url()===html)return r.continue();
      requests.push(r.request().url());return r.abort();
    });
    await p.goto(html);await p.locator("#menuScreen").waitFor();
    await p.evaluate(({key,old,zh})=>{
      localStorage.setItem(key,JSON.stringify(old));
      if(zh)localStorage.setItem(key+".language","zh-Hans");
    },{key,old,zh});
    const click=sel=>p.locator(sel).first()[zh?"tap":"click"]();
    const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const inspect=async()=>{
      await click("#craftTab");
      if(!await p.locator("#civicWorkshop").getAttribute("open") && !await p.locator("#civicWorkshop").evaluate(n=>n.open))
        await click("#civicWorkshop summary");
    };
    await p.reload();
    await click("#frontContinue");
    assert.equal((await read()).civic.pack.cloth,1);
    await inspect();
    await click('[data-civic="deposit"]');
    assert.equal((await read()).civic.stores.home.cloth,1);
    const apron=p.locator('[data-civic="apron"]');
    if(!zh){
      assert(await apron.isDisabled());
      assert.match(await apron.innerText(),/Not enough|Missing|materials/i);
      assert.equal((await read()).civic.job,null);
      console.log("PASS desktop English legacy migration + insufficient materials");
    } else {
      await click('[data-civic="apron"]');
      const paid=await read();
      assert.equal(paid.civic.job.id,"apron");
      assert.equal(paid.civic.stores.home.cloth,0);
      assert.equal(paid.sites.home.materials.wood,0);
      assert.equal(paid.bag.cloth,1);
      assert.equal(paid.sites.home.queue.length,1);
      assert(await apron.isDisabled());
      await click("#pause");
      await p.reload();
      await click("#frontContinue");await inspect();
      await click('[data-civic="cancel"]');
      const returned=await read();
      assert.equal(returned.civic.job,null);assert.equal(returned.sites.home.queue.length,0);
      assert.equal(returned.sites.home.materials.wood,1);
      assert.equal(returned.bag.cloth,2);
      assert.equal(returned.civic.stores.home.cloth,1);
      await click('[data-civic="apron"]');
      await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).civic.gear.pump==="apron",key);
      await apron.filter({hasText:"当前等级"}).waitFor();
      assert.equal(await p.locator('[data-civic="cancel"]').count(),0);
      await p.reload();await click("#frontContinue");await inspect();
      await apron.filter({hasText:"当前等级"}).waitFor();
      assert((await read()).civic.pack.cloth===undefined);
      assert.equal((await read()).civic.stores.home.cloth,0);
      console.log("PASS 375×667 touch: migrate → deposit → queue → reload → refund → finish → stable");
    }
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  }finally {await p.close();}
}
(async()=>{
  const b=await chromium.launch(bpath?{executablePath:bpath}:{});
  try{await check(b,false);await check(b,true)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
