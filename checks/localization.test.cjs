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
  assert.equal(copies.text("第三轮尸潮退了"), "The Third Siege Is Over");
  copies.setLanguage("zh-Hans");
  assert.equal(copies.text("第三轮尸潮退了"), "第三轮尸潮退了");
  assert.equal(copies.setLanguage("fr"), "en");
});

test("legacy results explicitly say the hit source was not recorded", () => {
  const copies=gameText();
  assert.equal(copies.text("来源未记录"),"Source not recorded");
  copies.setLanguage("zh-Hans");
  assert.equal(copies.text("来源未记录"),"来源未记录");
});

test("first outing controls explain the next step in both languages", () => {
  const copies=gameText();
  const controls=["首趟路线","显示全部","收起详情","走进起居室","搜索抽屉","先找到一份罐头","阿岚外出了","与阿岚交谈"];
  assert.deepEqual(controls.map(t=>copies.text(t)),["First outing","Show all","Show less","Enter the living room","Search drawer","Find canned food","Lan is away","Talk to Lan"]);
  copies.setLanguage("zh-Hans");
  assert.deepEqual(controls.map(t=>copies.text(t)),controls);
});

test("localized notices retain live names, counts and the route forecast", () => {
  const copies = gameText();
  assert.equal(copies.text("最后一击 · 感染者咬伤 −5"),"Last hit · Walker bite −5");
  assert.equal(copies.text("西街木堆 · 体力 5 → 0"),"West Street timber pile · Health 5 → 0");
  assert.equal(copies.text("西街木堆 · 余 15"),"West Street timber pile · 15 left");
  assert.equal(copies.text("返回失败页"),"Back to Game Over");
  assert.equal(copies.text("把 2 根撑木运回家"),"Bring 2 timbers home");
  assert.equal(copies.text("最后一击 · 搬运工追击 · 阿渡 −6"),"Last hit · Porter attack · Du −6");
  assert.equal(copies.text("第 3 轮 · 货车惊动了 2 只感染者"), "Cycle 3 · Truck woke 2 infected");
  assert.equal(copies.text("驾车约 9 秒"), "Drive · About 9 s");
  assert.equal(copies.text("步行约 6 秒 · 先出门"), "Walk · About 6 s · Exit the building first");
  assert.equal(copies.text("旧公寓 · 徒步到家 · 小轿车和货物留在青瓦 4-7 · 按 M 找车"),
    "Old Apartments · Home on foot · Sedan and cargo are in Green Tile 4-7 · Press M to find the vehicle");
  assert.equal(copies.text("正在加油"), "Refueling");
  assert.equal(copies.text("警报后到货"), "Deliveries after the siren");
  assert.equal(copies.text("19:20 · 小轿车 → 旧公寓 · 撑木 ×1、液压缓冲器 ×1"),
    "19:20 · Sedan → Old Apartments · Timber ×1, Hydraulic damper ×1");
  assert.equal(copies.text("缓冲器存放在旧公寓"), "Damper stored at Old Apartments");
  assert.equal(copies.text("取回缓冲器"), "Pick up the damper");
  assert.equal(copies.text("一处取够返程汽油"), "Enough fuel in one stop");
  assert.equal(copies.text("取后仍差约 0.09 L"), "Still short after pickup ≈ 0.09 L");
  assert.equal(copies.text("已到达「白桦诊所门口」"), "Arrived at “Birch Clinic entrance”");
  assert.equal(copies.text("开箱需 4 秒"), "Opens in 4 s");
  assert.equal(copies.text("正在取出诊所周转箱里的备品"), "Opening the clinic supply crate");
  assert.equal(copies.text("正在取出车间备品箱里的备品"), "Opening the workshop crate");
  assert.equal(copies.text("5 级门"), "Tier 5 door");
  assert.equal(copies.text("低噪慢行 · 车声 2.5 格"), "Quiet drive · Noise 2.5 tiles");
  assert.equal(copies.text("0 轮尸潮"), "0 sieges");
  assert.equal(copies.text("1 轮尸潮"), "1 siege");
  assert.equal(copies.text("搬家 1 次"), "Moved base once");
  assert.equal(copies.text("搬家 2 次"), "Moved base 2 times");
  assert.equal(copies.text("1 次"), "1 time");
  const ledger=copies.text("搜寻时无人看仓 28.0 秒 · 徒手入仓 2 根 · 手推车 0 根 · 汽车入仓 2 根 · 缓冲器同车送达。");
  assert.doesNotMatch(ledger,/\p{Script=Han}/u);
  assert.match(ledger,/By vehicle 2 timbers/);
});
