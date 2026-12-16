// Verify visible, unobscured counters on the actual offline build. An isolated
// first tell is the starting save, not a substitute for an entire campaign.
const {chromium}=require("playwright");
const assert=require("node:assert/strict"),{stage}=require("./civic-encounters.cjs");
const {pathToFileURL}=require("node:url"), {resolve}=require("node:path");
const html=pathToFileURL(resolve(process.argv[2]||"ember-street.html")).href;
const out=process.argv[3],slot="ember-street.rebuild.v1";
async function check(b,id,save,width,height,lang) {
 const page=await b.newPage({hasTouch:true,viewport:{width,height},offline:true,reducedMotion:"reduce"});
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 page.setDefaultTimeout(7500);
 try {
  await page.goto(html);await page.locator("#menuScreen").waitFor();
  await page.evaluate(({slot,save,lang})=>{
    localStorage.setItem(slot,JSON.stringify(save));
    localStorage.setItem("ember-street.single.v1.slot","campaign");
    localStorage.setItem("ember-street.single.v1.edition","daylight");
    localStorage.setItem("ember-street.single.v1.language",lang);
  },{slot,save,lang});
  await page.reload();await page.locator("#frontContinue").tap();
  const button=page.locator("#bossInput");
  await button.waitFor();
  const rect=await button.evaluate(el=>{
   const box=el.getBoundingClientRect(),toast=document.querySelector("#toast");
   const r=toast.getBoundingClientRect(),map=document.querySelector("#viewport").getBoundingClientRect();
   const a=el.closest("#namedWatchDock")?.getBoundingClientRect();
   const dockClear=a && (a.left>=map.right-1 || a.top>=map.bottom-1);
   const rect=sel=>document.querySelector(sel).getBoundingClientRect();
   const ok=rect(".mast .brand").right<=rect(".clock-group").left &&
     rect("#clock").right<=rect(".mast-tools").left;
   return {ok,clear:+getComputedStyle(toast).opacity===0 || r.right<=box.left||r.left>=box.right||r.top>=box.bottom||r.bottom<=box.top,
    hit:document.elementFromPoint(box.left+box.width/2,box.top+box.height/2)===el,
    inside:!!dockClear && box.left>=a.left && box.top>=a.top && box.right<=a.right && box.bottom<=a.bottom &&
     box.bottom<=window.innerHeight && box.right<=window.innerWidth,
    height:box.height,width:box.width,cue:document.querySelector("#heavyIntent").innerText};
  });
  if(out)await page.screenshot({path:resolve(out,id+"-"+lang+"-"+width+"x"+height+".png")});
  assert(rect.ok && rect.clear && rect.hit && rect.inside && rect.width>=44 && rect.height>=44 && rect.cue,JSON.stringify(rect));
  await button.tap();
  const query=async()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),slot);
  if(id==="rail")assert((await query()).enemies.find(e=>e.boss===id).diverted);
  if(id==="relay"){
   const cost=await page.locator("#bossCost").innerText();
   // Post-click the text remains present but collapses together with the control.
   assert.match(cost,/分配电力|assigned power/i);
   assert.equal((await query()).civic.night.cut,true);
  }
  if(id==="pump"){
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).enemies.find(e=>e.boss==="pump")?.recovery>0,slot);
   assert.equal((await query()).p.hp,100);
  }
  assert.deepEqual(errors,[]);
  console.log("PASS",id,width+"x"+height,lang,"cue clear, control contained, tap effective",rect.cue);
 }finally{await page.close();}
}
(async()=>{
 const path=process.env.EMBER_CHROMIUM_PATH;
 const b=await chromium.launch(path?{executablePath:path}:{});
 try{for(const id of ["pump","rail","relay"]){
   const save=stage(id);
   for(const [w,h,lang] of [[320,568,"zh-Hans"],[320,568,"en"],[568,320,"zh-Hans"],[375,667,"zh-Hans"]])await check(b,id,save,w,h,lang);
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
