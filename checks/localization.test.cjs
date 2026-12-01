const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = readFileSync(join(__dirname, "../localization.js"), "utf8");
const gameText = () => runInNewContext(source + "\nGameText");

test("English is the default and Chinese returns the original campaign copy", () => {
  const copies = gameText();
  assert.equal(copies.language(), "en");
  assert.equal(copies.text("第三夜，天亮了"), "Dawn After the Third Night");
  copies.setLanguage("zh-Hans");
  assert.equal(copies.text("第三夜，天亮了"), "第三夜，天亮了");
  assert.equal(copies.setLanguage("fr"), "en");
});

test("localized notices retain live names, counts and the route forecast", () => {
  const copies = gameText();
  assert.equal(copies.text("第 3 天 · 货车惊动了 2 只感染者"), "Day 3 · Truck woke 2 infected");
  assert.equal(copies.text("驾车约 9 秒"), "Drive · About 9 s");
  assert.equal(copies.text("5 级门"), "Tier 5 door");
  assert.equal(copies.text("低噪慢行 · 车声 2.5 格"), "Quiet drive · Noise 2.5 tiles");
});
