# Ember Street · 余烬街

**[Play Now · 开始游戏](https://skyliao87.github.io/ember-street-web/)** · [简体中文](#简体中文)

**The sun never rises here. Scavenge in the lull. Hold your door when the siren sounds.** Ember Street is a single-player survival game for browsers and iPhone. Five households share one connected city. You can help your neighbours, take their supplies or go it alone. Each household brings its own goods home and defends its own door.

![An isometric view of the West Bank, with the Old Apartments, Birch Clinic, and East Street Auto Shop](assets/west-bank.webp)

## Play locally in a browser

Use **Code → Download ZIP** on GitHub, then extract the project. You can also clone the repository with Git. With Python 3 installed, open a terminal in the folder containing `index.html` and run this command.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [127.0.0.1:8000](http://127.0.0.1:8000/) and select **Rebuild the City** for the campaign or **West Bank Siege** for the short game. Each mode has its own save. Use the same browser profile and address when returning.

### Play from a single offline file

Run the command below from the project folder, then open `ember-street.html` in your browser. The file includes the game's scripts and assets. Keep it in the same location to continue a saved run.

```sh
python3 build_offline.py ember-street.html
```

## Language and controls

English is selected on first launch. From the title screen or the in-game pause menu, open **Settings → Language** to switch between **English** and **简体中文**. Changing language keeps your current run, and your choice is saved locally.

In the browser, **First outing** leads you to the West Street timber pile, back home to store the timber, then on to a cabinet and Birch Clinic. Take the outer path to avoid the sleepers. Select **Show all** to see the full log and other locations at any time. After a fatal attack, both result screens show the same recorded hit, time, location and health before the hit, even after reopening the saved run. Old saves without a recorded source say so rather than guessing.

The school cafeteria cabinet can hold a compressed ration: it keeps longer and fills you up, but costs 10 hydration. The grocer’s rear cupboard has sealed dried fruit, a smaller source of produce that keeps longer than fresh fruit. Neither counts as a can for trades. At base you can spend one training slot per cycle on light or full training. Fitness improves recovery at rest; training takes time, fullness and water. See the [survival design comparison](docs/survival-reference.md).

In **Pause → Settings → World edition**, choose **Eternal Night** (the default) or **Daylight**, with bright days and night watches. Both use the same run. In Eternal Night, tap to walk. On the street, drag across the pavement to turn your hand lamp in place. Buildings block the beam. An infected and its overhead marker come into view together when you round the corner and shine the light on it. Indoors, tap a wall to aim. Walk around partitions to find cupboards, timber racks and materials boxes in generated buildings and all four neighbours’ storerooms. Changing editions keeps your position and everything you have taken.

| Input | Action |
| --- | --- |
| Click the ground, WASD, or arrow keys | Move |
| Click a door, cabinet, or other marker | Walk over and interact |
| E | Interact with a nearby object |
| Strike button or Space | Hold to strike. During a siege, hold from inside your base to approach the door and defend it. Release to stop striking. |
| Q | Aim a rattle tin, then click inside the ring or press Q again to throw. |
| F | Fire the light crossbow when equipped. |
| M | Open or close the city map. Scroll over a location on the map to zoom in or out around it. |
| Right-click a street location | Open its menu to save a pin or follow a route. |
| Mouse wheel over the scene | Zoom the view. Streets and interiors remember their own zoom while you play. |
| Esc | Pause or close the current panel. |

Your current base is a map favorite. You can also click a building or long-press walkable ground to add a pin. Select a pin and choose **Follow Route** to walk or drive there. A saved warehouse shows its current stock. While driving, you can also see how much fits in your vehicle and how much fuel the trip home via the warehouse will take.

## Rebuild the city

The sky stays dark throughout the campaign. At 19:00 the district siren warns of a siege. At 08:00 the all-clear opens the next scavenging window. Corridors have little light. A workbench bulb lights one corner, and a fitted base lamp lights the entrance. The first three sieges are short. From Cycle 4 the watches get longer. All fifteen cycles take about 2 hours 57 minutes at normal speed. You can bar the door early at home.

| Cycles | What changes |
| --- | --- |
| 1–3 | Establish a home, meet the neighbours and prepare for the first Brute. |
| 4–7 | Restore the firehouse pump. At Birch Clinic, turn cloth into dressings, then collect them from the shelf or take one to a neighbour. |
| 8–11 | Reopen the rail freight terminal. Bring back public cargo, let neighbours collect their signed crates or risk intercepting a shipment. |
| 12–15 | Repair the river substation. Power your door, the streetlights or the clinic. With the streetlights on, a household can signal during the watch. Follow the call to its side door and intercept the two infected marked in amber, or keep guarding home. From Cycle 15, close the main breaker at the substation and hold the next watch to reach the ending. |

Open the **Reconstruction Journal** for routes, supplies and letters. The sender gives a pickup address. A sealed parcel takes up real space in your bag, handcart or vehicle. Deliver it to the household or bring it home to open. Leaving it in a parked vehicle or your former base leaves it at that address.

After the railway reopens, **Gate carpentry** in the journal lets you cut braces at home or for a neighbour short on supplies. Each completed brace costs one wood and two town hours. The first brace commits the trestles to that door for that cycle, up to three braces. The clock runs at 24× during the shift. You can clock out early or stay at the door until 18:00. An absent neighbour collects the braces on returning. The journal after the all-clear shows how many that door used and how much durability remained.

During a breach you can evacuate on foot. Your pack travels with you and stored goods stay at the old address. If your crew goes down, you can retry from the start of this cycle. After the campaign ending, **Stay in this city** keeps your base, neighbours, vehicles, projects and map. Supply trucks keep arriving and another heavy watch comes every five cycles.

## The first three sieges

1. **Find supplies and prepare a base.** Search cabinets, gather timber, and use the workbench to repair the door or upgrade defenses. One tin of food can bring Lan onto your team at Birch Clinic. During the lull, use the workbench at another building to move your base there.
2. **Choose what to risk on a supply run.** Public timber piles and warehouse stockpiles supply larger loads. You can slip into a side storeroom while its owner is out, but they can turn back and reclaim what you took. A rattle tin can lure nearby neighbors and scavenging infected away. In Cycle 2, bring one tin of food to Qiao and finish unloading by 14:00 to borrow the handcart, or seize the remaining cargo and risk pursuit.
3. **Hold the entrance during a siege.** At your base, choose **Bar the door early** to see your door, stored timber, workbench queue and any supplies you would miss. Choose **Keep preparing** to keep scavenging until the siren or **Bar the door** to start the watch. Timber absorbs ordinary hits and crafting continues during the siege. In Cycle 3, find the service key outside the Old Apartments and recover the hydraulic damper from the auto shop to make a door brace. During the third siege, step outside the Brute's warning circle and counter while it recovers.

The Cycle 2 supply crate is at Birch Clinic. The Cycle 3 spares are at the auto shop. Select the crate in **Street Locations** to walk there and open it. Allow four seconds at the crate before the siren. You can move away to interrupt the search.

### Vehicles and cargo

| Vehicle | Fuel tank | Fuel per 10 map units | Cargo slots |
| --- | ---: | ---: | ---: |
| Sedan | 4 L | 0.3 L | 3 |
| Old Pickup | 6 L | 0.5 L | 6 |
| Truck | 10 L | 0.9 L | 10 |

Find vehicles, gas stations, and warehouses on the city map. Check the estimated arrival time and fuel use before setting out. The Old Pickup needs a spare battery from the East Street Auto Shop. Each timber or piece of door material takes one slot, and the hydraulic damper takes two. Choose **Drive home and unload** to deposit the cargo at your base.

On desktop, if a loaded vehicle runs dry, press **M** and select it. The map compares the fuel needed to reach your base with the fuel in the tank and in your can. If the nearest stop is low, you can see how much fuel you would still need and choose a stop with enough for the return trip. The map can still route you to fuel cans near the car after you walk away. Select a stop, choose **Walk to collect fuel**, then select the car and choose **Return to refuel**. Add the fuel at the car and get back in.

You can walk home first and recover the parked car later. Its cargo stays aboard. Click the vehicle shortcut in the Survival Log to return to the last vehicle you inspected. You can stop this route on the map or resume it after loading a save. Once you are driving, WASD or the arrow keys take over from navigation.

**Drive home and unload** brings you inside after three seconds at the door. Choose **Unload on foot** during that countdown to finish outside. If you have already parked, stand by the car and choose **Unload into the base**. Fuel collection, refueling and unloading all resume from a save.

Unloading the hydraulic damper frees both hands. At the receiving base or its front door, open **View brace recipe** to fit the damper in eight seconds. If you move before fitting it, enter the old building and choose **Pick up the damper** in the Survival Log.

The map warns if the siren is due on the way home or while you unload. Both actions continue when it sounds. Swinging at the gate or canceling the unload leaves the whole load in the car. Release the strike control and choose **Unload into the base** to try again.

If you stay in the car, you can hold **Space** during unloading to start guarding as soon as you enter. The household watch record includes timber delivered after the siren. Each of your late timber or damper deliveries shows the time, carrier and destination.

Engine noise can wake infected during the lull. Switch to **Quiet drive** to trade speed for a smaller noise radius. You can also craft a muffler from two pieces of scrap metal and one part, then fit it to a parked vehicle outside an auto or repair shop. The muffler halves the noise radius in either driving mode.

## Run on the iPhone Simulator

On a Mac with Xcode and an iPhone simulator runtime, open [EmberStreet.xcodeproj](mobile/EmberStreet.xcodeproj), select the **EmberStreet** scheme and an iPhone simulator, then choose **Run**. Use the on-screen controls. The iPhone version keeps its own local saves and language preference.

## Project layout and checks

| Path | Purpose |
| --- | --- |
| [`index.html`](index.html) | Browser entry point |
| [`game.js`](game.js) and [`world.js`](world.js) | Shared game loop, world, and transport rules |
| [`city.js`](city.js) and [`households.js`](households.js) | City generation and neighbor behavior |
| [`campaign.js`](campaign.js) | City works, freight movements, household letters and the power grid |
| [`localization.js`](localization.js) | Shared language catalog |
| [`mobile/`](mobile/) | Xcode project and native SwiftUI and SpriteKit interface |

With Node.js installed, run the game rule and language checks from the project folder.

```sh
node --test checks/*.test.cjs
```

## Asset credits

Selected furniture and street props were rendered from Sandro Maglione's [Inkline Town](https://github.com/SandroMaglione/inkline-town) models. See the [Apache 2.0 license](assets/LICENSE-Inkline-Town.txt) and [notice](assets/NOTICE-Inkline-Town.txt). Night-watch Foley uses CC0 sounds by rubberduck and qubodup.

## 简体中文

《余烬街》是一款单机生存游戏。你和四位街坊住在同一座开放城市。搜寻时出门找料、运货或趁邻居外出翻仓，尸潮中各守各家的门。「街区重建」和「西岸围城」各有一个存档，可以来回切换。

### 在本地打开游戏

在 GitHub 点 **Code → Download ZIP**，解压后在有 `index.html` 的文件夹打开终端。安装 Python 3 后运行下面的命令，再点 [127.0.0.1:8000](http://127.0.0.1:8000/) 进入游戏。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

玩单文件离线版时，在同一目录运行 `python3 build_offline.py ember-street.html`，然后用浏览器打开生成的 HTML 文件。续玩时，用同一个浏览器用户配置打开原来的网址或 HTML 文件。

在 Mac 上用 Xcode 打开 [iPhone 工程](mobile/EmberStreet.xcodeproj)，选 **EmberStreet** 和一个 iPhone 模拟器，点 **Run**。手机版使用画面上的触控按钮和独立存档。

### 切换语言与操作

第一次打开默认英文。在主菜单或局内暂停菜单进入 **Settings → Language → 简体中文**。切换后可以继续当前对局，重新打开时会记住选择。

网页版的**首趟路线**会引导你到西街捆木、回家入仓、搜柜，再去白桦诊所结伴。想避开休眠者，可以沿外侧绕行。随时点**显示全部**查看完整手记和其他地点。受到致命攻击后，失败页和详细结算会显示同一条记录：最后一击、时间、遇袭地点和受击前体力。重开存档也不会变；旧档没记录来源时会明确说明。

学校食堂柜有压缩口粮：耐存放、饱腹强，食用会消耗 10 点水分。杂货店背柜有密封果干，补一点果蔬、比鲜果耐放。两者都不能代替罐头做交易。据点每轮可选一次轻量或完整训练，提高自然恢复所用的身体素质，但会花时间、饱食和水分。另见[生存玩法对标](docs/survival-reference.md)。

在 **暂停 → 游戏设置 → 世界版本** 可以随时切换默认的「永夜版」与原有昼夜交替的「白天版」，两版共用当前进度。永夜里，点地面走动，在街面拖动可原地转灯。建筑会挡住光，绕过街角照到感染者，才能看清它和头顶标记。室内点墙也能转灯。在随机城区的建筑和四位街坊的侧仓里，绕过隔墙，照见柜子、撑木架或备门箱，才会出现对应的操作。切换版本后，人物还在原处，搜到的东西也继续带在身上。

| 操作 | 按键或手势 |
| --- | --- |
| 移动与互动 | 点击地面移动，点击门牌或柜子走近互动。也可用 WASD 或方向键移动、E 互动。 |
| 挥击与道具 | 按住挥击按钮或空格连续攻击。尸潮中从基地深处按住，会先走到门边守门，松开停止挥击。Q 瞄准并投响罐，装备轻弩后按 F 射击。 |
| 地图与标记 | M 打开或收起城市地图，滚轮围绕指针所指位置缩放。右键点街上地点、点击建筑或长按地面可加标记，选中后可沿路前往。当前据点默认收藏。 |
| 电脑端视野 | 在场景上滚动鼠标滚轮可缩放。进出建筑时，街道与室内各自记住本次游玩的倍率。 |
| 暂停 | Esc |

收藏的货仓会显示当前库存。开车时，还能看到这辆车能装几件，以及经货仓回家预计要用多少油。

电脑端载货途中断油，按 **M** 选中原车，可以查看车内货物和开回据点还差多少油。最近的油点存量不足时，地图会列出取完还差多少。如果另一处有足够的汽油，可以点**一处取够返程汽油**查看路线。离开原车后，地图仍能导航到停车处附近的油桶。选好油点，点**步行取油**。备好后选中原车，点**到车旁加油**，抵达后加油、上车即可。

也可以先徒步回家，货物会留在原车。点右侧生存手记里的车辆按钮，就能返回上次查看的车。中途可以在地图上停止导航，也可以存档后继续走。开车时按 WASD 或方向键，就能接管方向。

点**回家卸车**，到门口卸货三秒后会自动进屋。想留在门外，可以在倒计时中点**下车卸货**。如果已经停好车，站在车旁点**卸入据点**即可。取油、加油和卸货都会保留存档时的进度。

地图会预告警报在途中响，还是在门前卸货时响。警报响起时，导航和卸货都会继续。在门外挥击或取消卸货，整车货物会留在车上。松开挥击后，点**卸入据点**就能重新开始。

坐在车内等卸货时，可以提前按住**空格**，自动进门就会开始守门。五家守望记录会计入警报后送达的撑木，也会列出你在警报后送回撑木或缓冲器的时间、搬运方式和收货地点。

卸下液压缓冲器就能腾出双手。在收货的据点内或门口点**查看门撑配方**，排入制作后八秒装好。如果先搬了家，回原来的屋里，在生存手记点**取回缓冲器**，就能带去新家。

### 十五轮街区重建

西岸始终处于黑夜。19:00 警报响起，08:00 解除警报，街坊才重新出门。楼道昏暗，工作台旁有一盏小灯，装上守夜灯后，门口也能照亮。前三轮用来熟悉街区。第 4 轮起能修消防泵，在诊所用布条制敷料。第 8 轮起可以打通铁路货运站，让邻居亲自来领挂了户名的货。第 12 轮起修滨河变电所，选择给自家门口、街灯或诊所供电。街灯有电时，街坊守夜中能从侧门示警。你可以跟着信号去拦截两只带琥珀色菱标的感染者，也可以留守自家。最早第 15 轮亲自去合总闸，守过这轮尸潮，结局会记下哪些人还在、谁肯与你守望。

重建手记里能查看每封街坊来信，按地址去药房、学校等建筑取件，选择送去对方门口或拉回自家拆封。包裹占真实货位，停车或搬家后仍能回原址取回。门被撞破可以带着随身物资撤到另一栋房子，全队倒下后可以从本轮搜寻开始时重试。

铁路复通后，在重建手记的「门前木工班」选自家或一户缺撑木的街坊。每做满城内两小时用一份木料制成一根，首根做完就定下当天的工地，最多三根。工班以 24 倍计时，可以随时收工，最晚留到 18:00。屋主外出时，撑木先放门前，回来才入仓。下次警报解除后能在手记里查到该户守门时用了几根、警报解除时还剩多少耐久。

十五轮全部按原速约需 2 小时 57 分。每轮完成准备后也可以在家提前落闸。结局后可留在原城继续生活，基地、车辆、街坊、工程和地图都保留，后续每五轮有一次重型感染者来袭。

### 前三轮怎么守

第二轮的周转箱在白桦诊所，第三轮的备品箱在东街修车铺。在「街区地点」点当天的箱子，角色会走到箱边开箱。警报响前要留出 4 秒开箱时间，途中可以随时改道。

- **第一轮**先搜柜子、搬撑木回家，再上工作台做门和防御。带一个罐头去白桦诊所可以招募阿岚。想换基地，就在搜寻期进入目标建筑，用工作台设为据点。
- 在据点点**提前落闸**，可以看门耐久、仓内撑木、制造队列和当天还来得及取得的补给。点**继续准备**返回搜寻，点**落闸守夜**才会开始守门。排好的制作在尸潮中继续。
- **第二轮**可以带一个罐头去找老乔，在 14:00 前卸完货借手推车，也可以截下余货，承担被追赶的风险。开车去外围货仓可选料装车，回到当前据点卸货。小轿车载 3 件、旧皮卡载 6 件、货车载 10 件。用 2 份废铁和 1 份机件制作消音器，在修车铺门外停车安装后，车声范围减半，还可叠加低噪慢行。
- **第三轮**到旧公寓外找检修钥匙，再去修车铺拆液压缓冲器。搬回工作台可做门撑。第三轮尸潮里，重躯蓄力时先退出警戒圈，等它砸下后再反击。

素材来源见上方[署名与授权](#asset-credits)。
