# Ember Street · 余烬街

**[Play Now · 开始游戏](https://skyliao87.github.io/ember-street-web/)** · [简体中文](#简体中文)

**Scavenge by day. Hold the door by night.** Ember Street is a single-player survival game with a browser version and an iPhone project. Search a connected city for supplies, haul them home, and defend your base until dawn after the third night. Four neighboring households have their own stores, supply runs, and doors to defend.

![An isometric view of the West Bank, with the Old Apartments, Birch Clinic, and East Street Auto Shop](assets/street-day.webp)

## Play locally in a browser

Use **Code → Download ZIP** on GitHub, then extract the project. You can also clone the repository with Git. With Python 3 installed, open a terminal in the folder containing `index.html` and run this command.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [127.0.0.1:8000](http://127.0.0.1:8000/) and select **Start Game**. On later visits, select **Continue**. Use the same browser profile and address to access the same save.

### Play from a single offline file

Run the command below from the project folder, then open `ember-street.html` in your browser. The file includes the game's scripts and assets. Keep it in the same location to continue a saved run.

```sh
python3 build_offline.py ember-street.html
```

## Language and controls

English is selected on first launch. From the title screen or the in-game pause menu, open **Settings → Language** to switch between **English** and **简体中文**. Changing language keeps your current run, and your choice is saved locally.

| Input | Action |
| --- | --- |
| Click the ground, WASD, or arrow keys | Move |
| Click a door, cabinet, or other marker | Walk over and interact |
| E | Interact with a nearby object |
| Space | Strike. Hold to keep attacking. |
| Q | Aim a rattle tin, then click inside the ring or press Q again to throw. |
| F | Fire the light crossbow when equipped. |
| M | Open the city map. |
| Esc | Pause or close the current panel. |

Your current base is a map favorite. Click a building or long-press walkable ground to add a pin. Select a pin and choose **Follow Route** to walk or drive there.

## Survive three nights

1. **Find supplies and prepare a base.** Search cabinets, gather timber, and use the workbench to repair the door or upgrade defenses. One tin of food can bring Lan onto your team at Birch Clinic. During daylight, use the workbench at another building to move your base there.
2. **Choose what to risk on a supply run.** Public timber piles and warehouse stockpiles supply larger loads. You can slip into a side storeroom while its owner is out, but they can turn back and reclaim what you took. A rattle tin can lure nearby neighbors and daytime infected away. On Day 2, bring one tin of food to Qiao and finish unloading by 14:00 to borrow the handcart, or seize the remaining cargo and risk pursuit.
3. **Hold the entrance at night.** Timber stored at your base absorbs ordinary hits. Crafting continues after dark, so queue door repairs and defenses before you need them. On Day 3, find the service key outside the Old Apartments and recover the hydraulic damper from the auto shop to make a door brace. On the third night, step outside the Brute's warning circle and counter while it recovers.

### Vehicles and cargo

| Vehicle | Fuel tank | Fuel per 10 map units | Cargo slots |
| --- | ---: | ---: | ---: |
| Sedan | 4 L | 0.3 L | 3 |
| Old Pickup | 6 L | 0.5 L | 6 |
| Truck | 10 L | 0.9 L | 10 |

Find vehicles, gas stations, and warehouses on the city map. Check the estimated arrival time and fuel use before setting out. The Old Pickup needs a spare battery from the East Street Auto Shop. Each timber or piece of door material takes one slot, and the hydraulic damper takes two. Choose **Drive home and unload** to deposit the cargo at your base.

Engine noise can wake infected by day. Switch to **Quiet drive** to trade speed for a smaller noise radius. You can also craft a muffler from two pieces of scrap metal and one part, then fit it to a parked vehicle outside an auto or repair shop. The muffler halves the noise radius in either driving mode.

## Run on the iPhone Simulator

On a Mac with Xcode and an iPhone simulator runtime, open [EmberStreet.xcodeproj](mobile/EmberStreet.xcodeproj), select the **EmberStreet** scheme and an iPhone simulator, then choose **Run**. Use the on-screen controls. The iPhone version keeps its own local saves and language preference.

## Project layout and checks

| Path | Purpose |
| --- | --- |
| [`index.html`](index.html) | Browser entry point |
| [`game.js`](game.js) and [`world.js`](world.js) | Shared game loop, world, and transport rules |
| [`city.js`](city.js) and [`households.js`](households.js) | City generation and neighbor behavior |
| [`localization.js`](localization.js) | Shared language catalog |
| [`mobile/`](mobile/) | Xcode project and native SwiftUI and SpriteKit interface |

With Node.js installed, run the game rule and language checks from the project folder.

```sh
node --test checks/*.test.cjs
```

## Asset credits

Selected furniture and street props were rendered from Sandro Maglione's [Inkline Town](https://github.com/SandroMaglione/inkline-town) models. See the [Apache 2.0 license](assets/LICENSE-Inkline-Town.txt) and [notice](assets/NOTICE-Inkline-Town.txt). Night-watch Foley uses CC0 sounds by rubberduck and qubodup.

## 简体中文

《余烬街》是一款单机生存游戏。白天在城市里搜物资、搬运和制作，夜里守住据点，撑到第三夜结束后的清晨。四位街坊各有自己的家，会外出找料、升级门板，也可能趁你不在来翻仓。

### 在本地打开游戏

在 GitHub 点 **Code → Download ZIP**，解压后在有 `index.html` 的文件夹打开终端。安装 Python 3 后运行下面的命令，再点 [127.0.0.1:8000](http://127.0.0.1:8000/) 进入游戏。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

玩单文件离线版时，在同一目录运行 `python3 build_offline.py ember-street.html`，然后用浏览器打开生成的 HTML 文件。续玩时，用同一个浏览器用户配置打开原来的网址或 HTML 文件。

在 Mac 上用 Xcode 打开 [iPhone 工程](mobile/EmberStreet.xcodeproj)，选 **EmberStreet** 和一个 iPhone 模拟器，点 **Run**。手机版使用画面上的触控按钮和独立存档。

### 切换语言与操作

第一次打开默认英文。在主菜单或局内暂停菜单进入 **Settings → Language → 简体中文**。切换后可以继续当前对局，重新打开时会记住选择。

| 操作 | 按键或手势 |
| --- | --- |
| 移动与互动 | 点击地面移动，点击门牌或柜子走近互动。也可用 WASD 或方向键移动、E 互动。 |
| 挥击与道具 | 空格挥击，按住可连续攻击。Q 瞄准并投响罐，装备轻弩后按 F 射击。 |
| 地图与标记 | M 打开城市地图。点击建筑或长按地面加标记，选中地点后可沿路前往。当前据点默认收藏。 |
| 暂停 | Esc |

### 三晚怎么守

- **第一天**先搜柜子、搬撑木回家，再上工作台做门和防御。带一个罐头去白桦诊所可以招募阿岚。想换基地，就在白天进入目标建筑，用工作台设为据点。
- **第二天**可以带一个罐头去找老乔，在 14:00 前卸完货借手推车，也可以截下余货，承担被追赶的风险。开车去外围货仓可选料装车，回到当前据点卸货。小轿车载 3 件、旧皮卡载 6 件、货车载 10 件。用 2 份废铁和 1 份机件制作消音器，在修车铺门外停车安装后，车声范围减半，还可叠加低噪慢行。
- **第三天**到旧公寓外找检修钥匙，再去修车铺拆液压缓冲器。搬回工作台可做门撑。第三晚重躯蓄力时先退出警戒圈，等它砸下后再反击。

素材来源见上方[署名与授权](#asset-credits)。
