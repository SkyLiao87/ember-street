// Verify the actual self-contained artifact, not just the source links.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { join, resolve } = require("node:path");
const { pathToFileURL } = require("node:url");

const html = pathToFileURL(resolve(process.argv[2] || "ember-street.html")).href;
const options = process.env.EMBER_CHROMIUM_PATH ? {executablePath:process.env.EMBER_CHROMIUM_PATH} : {};

(async () => {
  const browser = await chromium.launch(options);
  try {
    for (const lang of ["en", "zh-Hans"]) {
      const page = await browser.newPage({offline:true, acceptDownloads:true,
        viewport:{width:375,height:667}, reducedMotion:"reduce"});
      const errors = [];
      page.on("pageerror", e=>errors.push(e.message));
      await page.route("**/*", route=>{
        if (route.request().url()===html) return route.continue();
        errors.push("unexpected external resource");
        return route.abort();
      });
      await page.goto(html);
      await page.locator('[data-front="settings"]').click();
      if (lang!=="en") {
        await page.locator('label:has(input[name=gameLanguage][value=zh-Hans])').click();
        await page.locator('label:has(input[name=gameEdition][value=daylight])').click();
      }
      await page.locator('[data-modal="credits"]').click();
      const credits=await page.locator("#dialog").innerText();
      for (const name of ["Sandro Maglione","Inkline Town","rubberduck","qubodup","CC0"]) {
        assert(credits.includes(name),name);
      }
      for (const kind of ["LICENSE","NOTICE"]) {
        const file=kind+"-Inkline-Town.txt";
        const completed=page.waitForEvent("download",{timeout:9000});
        await page.locator('.credit-links a[download="'+file+'"]').click();
        const download=await completed;
        assert.equal(download.suggestedFilename(),file);
        assert.deepEqual(await readFile(await download.path()),await readFile(join(__dirname,"..","..","assets",file)));
      }
      assert.deepEqual(errors,[]);
      console.log("PASS",lang,"credits visible; embedded LICENSE and NOTICE match source bytes");
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
