"use strict";

const GameText = (() => {
  // Complete sentences take precedence over short labels used in composed HUD text.
  const english = new Map(String.raw`
面包坊找谷物，配餐柜找蛋白质，杂货店找果蔬。	Look for grains at bakeries, protein in meal cabinets and fruit at grocers.
条件已变化，查看身体与补给	Supplies or conditions changed. Check Health & provisions.
最早到期	Earliest expiry
身体与补给	Health & provisions
身体素质	Fitness
饱食	Fullness
水分	Hydration
膳食种类	Food groups
变异	Mutation
最近未进食	No recent meals
据点静养	Rest at base
体力/分钟	HP/min
随身饮食	Food & water
处理与护理	Care & preparation
搜寻时在据点站定可恢复体力。身体素质高，静养恢复更快。饱食、饮水和搭配饮食也有帮助，变异会拖慢恢复。	Stand still at base during scavenging to recover. Fitness, food, water and a varied diet speed recovery; mutation slows it.
背包里没有食物和水。	No food or water in your pack.
豆肉罐头	Tinned beans & meat
黑麦面包	Rye bread
压缩口粮	Compressed ration
密封果干	Sealed dried fruit
耐存放	Shelf-stable
口渴	Thirst
可补果蔬	Counts as produce
水分减少	Hydration lost
纸包熟肉	Wrapped cooked meat
菜园苹果	Orchard apple
瓶装水	Bottled water
浑水	Murky water
谷物	Grains
蛋白质	Protein
果蔬	Fruit & vegetables
清澈	Clear
污浊	Contaminated
密封完好	Sealed
新鲜	Fresh
临期	Use soon
已腐坏	Spoiled
补水	Rehydrates
待净化	Treat first
饮用	Drink
进食	Eat
丢弃	Discard
净水滤芯	Water filter
抑变针剂	Mutation suppressant
注射抑变剂	Inject suppressant
白桦诊所和药房的药柜有针剂，能清除全部变异。	One dose clears all mutation. Check a medicine cabinet at Birch Clinic or a pharmacy.
过滤一瓶水	Filter one bottle
消耗一枚	Uses one filter
烧开一瓶水	Boil one bottle
据点炉具	Base stove
安装据点炉具	Fit a stove at this base
屋内安装	Install inside your base
在据点锻炼	Train at base
轻量训练	Light training
完整训练	Full training
本轮已锻炼	Already trained this cycle
身体素质已满	Fitness at maximum
搜寻期间 · 8 秒 · 饱食和水分各需 25，消耗各 6	Scavenge phase · 8 s · Requires 25 fullness and hydration, spends 6 of each
用滤芯过滤，或带回据点烧开。	Use a filter or boil it at your base.
已经腐坏，只能丢弃。	Spoiled beyond use.
已丢弃腐坏食物	Discarded one spoiled ration
已进食	Ate
已饮用净水	Drank clean water
抑变剂生效 · 变异已清除	Suppressant used · Mutation cleared
炉具已装在这处据点	Stove installed at this base
锻炼完成	Training complete
水已烧开 · 净水 ×1	Boiled one bottle of clean water
过滤完成 · 净水 ×1	Filtered one bottle of clean water
正在烧水 · 移动会打断	Boiling water · Moving will interrupt
正在锻炼 · 移动会打断	Training · Moving will interrupt
被咬伤了 · 变异正在累积，去药柜找抑变针剂	Bitten · Mutation is rising. Search a medicine cabinet for a suppressant.
被感染者咬伤	Bitten by an infected
余烬街	Ember Street
夜巡交接图	Patrol map
洗衣店 · 选择步行路线	Choose a walking route to the laundry
窄巷近路	Alley shortcut
巷口投罐点	Alley throwing spot
前往投罐点	Walk to the throwing spot
向侧沟投罐	Toss a tin onto the drain
穿过窄巷	Cross the alley
在巷口朝侧沟投罐，罐声停后它会折返。	Toss a tin onto the drain. The sleeper returns when the rattling stops.
搜药房的值班抽屉可拿到响罐。	Check the pharmacy duty drawer for a rattle tin.
搜药房的配餐柜可拿到响罐。	Check the meal cabinet for a rattle tin.
食物柜里能找到空响罐。	Look for an empty tin in a food cupboard.
外街绕行	Outer street
贴着休眠感染者经过。	Pass close to a sleeping infected.
沿外街绕开巷口。	The outer street gives the alley a wide berth.
鞋套在背包里	Overshoes in pack
鞋套已用完	No overshoes left
巷里响起了拖步声	Shuffling footsteps in the alley
惊动了窄巷里的感染者	Woke the infected in the alley
收起夜巡交接图和熔芯	Pick up the patrol map and fuse
陶瓷熔芯	Ceramic locker fuse
药房夜巡柜	Pharmacy patrol locker
货仓投递柜	Freight dispatch locker
修车铺备件盒	Garage spares box
静步鞋套	Felt overshoes
信差挎包	Courier satchel
装入挎包	Pack satchel
装入挎包 ·	Packed into the satchel ·
用一枚熔芯领取静步鞋套	Use a fuse for felt overshoes
用一枚熔芯领取信差挎包	Use a fuse for a courier satchel
取备用陶瓷熔芯	Take the spare fuse
静步鞋套 ×2、敷料 ×2	2 pairs of felt overshoes and 2 dressings
静步鞋套 ×2、敷料 ×2。更靠近休眠感染者时才会惊动它。	2 pairs of felt overshoes and 2 dressings. Sleepers hear your steps from a shorter distance.
信差挎包 · 徒步门料容量升至 4 件	Courier satchel · Carry 4 door supplies on foot
徒步门料容量升至 4 件	Carry 4 door supplies on foot
备用陶瓷熔芯 ×1	1 spare ceramic fuse
缺陶瓷熔芯	Needs a ceramic fuse
缺陶瓷熔芯，修车铺备件盒里留了一枚。	Needs a fuse. There is a spare in the garage box.
拿到夜巡交接图和一枚熔芯。打开地图选择第一站。	Patrol map and fuse collected. Open the map to choose your first stop.
找到一枚备用陶瓷熔芯	Spare ceramic fuse collected
背上信差挎包，徒步可运四件门料	Courier satchel equipped. You can carry four door supplies on foot.
取到两双静步鞋套和两份敷料	Collected two pairs of felt overshoes and two dressings
静步鞋套 ×1	1 pair of felt overshoes
两处应急柜已开启	Both lockers opened
两处应急柜已开启，街区的布草车也都搜过了。	Both lockers are open. Every laundry cart has been searched.
洗衣店布草车	Laundry linen cart
替换鞋套 ×1 · 无需熔芯	1 spare pair · No fuse needed
查找替换鞋套	Find spare overshoes
旧公寓门厅 · 值班桌	Duty desk in the Old Apartments lobby
查看巡检地点	View patrol stops
巡检地点	Patrol stops
穿上静步鞋套	Put on felt overshoes
鞋底的毡垫已磨尽	The felt soles have worn through
静步余程	Quiet steps left
每双可步行 40 格。洗衣店布草车有替换鞋套。	Each pair lasts 40 street tiles. Check laundry carts for replacements.
每个应急柜需一枚熔芯。沿图走到门口，用手灯找后室。	Each locker needs one fuse. Follow the map to its door, then use your lamp to find the back room.
持有 / 所需	Have / need
预计从街口抵达	Expected from the street
普通感染者	Walkers
快袭感染者	Runners
街灯引开	Diverted by streetlights
定位到据点	Center on your base
显示全城	Show the whole city
余烬街 · Ember Street	Ember Street
白昼	Daylight
守夜	Night watch
点地面走动，点墙转动手灯	Tap the floor to walk or a wall to aim your light
点地面走动，拖动街面转动手灯	Tap to walk. Drag across the street to aim your lamp.
拖动街面转灯 · 右键标记地点	Drag to aim your lamp · Right-click to mark a spot
响罐落地，响声沿街传开	The tin rattles on the pavement
用手灯探索	Explore with your lamp
把物资带出侧仓	Get the supplies out of the side room
世界版本	World edition
永夜版	Eternal Night
白天版	Daylight
语言	Language
住区	Residential
槐巷	Locust Lane
松荫	Pine Shade
榆里	Elm Row
商街	Market District
南市	South Market
青瓦	Green Tile
柳桥	Willow Bridge
公共区	Civic District
梧桐	Plane Tree
晨钟	Morning Bell
石桥	Stone Bridge
工坊区	Workshop District
铁轨	Rail Yard
锻炉	Forge
旧厂	Old Works
滨水区	Waterfront
河堤	Riverbank
临渠	Canal Side
水岸	Waterside
公寓	Apartments
餐边柜	Sideboard
旧衣箱	Old trunk
杂物柜	Utility cabinet
洗衣店	Laundromat
布草车	Linen cart
维修格	Maintenance cubby
员工柜	Staff locker
面包坊	Bakery
干货柜	Pantry
面粉袋	Flour sack
烤盘架	Baking rack
杂货店	General Store
罐头箱	Tin crate
背柜	Back cabinet
封箱架	Packing shelf
旅店	Inn
布草柜	Linen cabinet
备餐柜	Kitchen cabinet
行李架	Luggage rack
药房	Pharmacy
药柜	Medicine cabinet
急救柜	First-aid cabinet
值班抽屉	Duty drawer
办公楼	Office
茶水柜	Break room cabinet
架线箱	Wiring box
设备柜	Equipment cabinet
学校	School
医务箱	Nurse's kit
食堂柜	Canteen cupboard
手工柜	Craft cabinet
图书馆	Library
修补桌	Repair desk
书架材料	Shelf supplies
管理员柜	Librarian's cabinet
消防站	Fire Station
备勤箱	Gear chest
维修架	Maintenance rack
救援柜	Rescue locker
修理厂	Repair Shop
零件盒	Parts box
工具架	Tool rack
旧帆布	Old canvas
货仓	Warehouse
板条箱	Slatted crate
托运架	Freight rack
库存箱	Inventory crate
西岸街区	West Bank
西岸加油站	West Bank Gas Station
加油站	Gas Station
修车铺备油桶	Auto shop fuel can
货仓备料	warehouse supplies
货仓封存油桶	Sealed warehouse fuel
废车旁的油桶	Fuel by the wreck
旧公寓	Old Apartments
白桦诊所	Birch Clinic
修车铺	Auto Shop
起居室	Living room
储藏间	Storeroom
卧室	Bedroom
抽屉	Drawer
储物柜	Storage cabinet
旧衣柜	Old wardrobe
候诊室	Waiting room
诊疗室	Exam room
药品柜	Medicine cabinet
护士柜	Nursing cabinet
配餐柜	Food cabinet
东街修车铺	East Street Auto Shop
维修间	Workshop
零件库	Parts room
休息间	Break room
工具箱	Toolbox
木料架	Lumber rack
帆布袋	Canvas bag
木料	Wood
废铁	Scrap metal
布料	Cloth
罐头	Canned food
机件	Parts
敷料	Dressings
修补门板	Patch the door
修复最多 32 点入口耐久。	Restores up to 32 door durability.
守夜灯	Watch lamp
自动击退接近入口的感染者	Automatically strikes infected near the entrance.
急救包	First-aid kit
存放在据点，可恢复 32 点体力	Stored at the base. Restores 32 HP.
轻弩	Light crossbow
随身携带，配两支可拾回的弩箭。能安静击退一只蛰伏的普通感染者。	Carry it with two recoverable bolts. A hit quietly takes down one dormant infected.
液压门撑	Hydraulic door brace
替门板承受重躯第一次砸击中的 18 点伤害，用后卸压。	Absorbs 18 damage from the Brute's first smash, then depressurizes.
便携维修箱	Repair kit
停车后在车旁使用，恢复最多 45 点车况。	Use beside a parked vehicle to restore up to 45 condition.
改装消音器	Modified muffler
带到修车铺或修理厂门外安装，车声范围减半。	Fit outside an auto or repair shop to halve the range of engine noise.
进入	Enter
交涉补给车	Negotiate for the supply truck
帮老乔卸货	Help Qiao unload
取检修钥匙	Find the service key
拆液压缓冲器	Remove the hydraulic damper
诊所周转箱	Clinic supply crate
车间备品箱	Workshop spare parts
随身急救包	Field first-aid kit
诊所西巷	West alley by the clinic
领取随身急救包	Collect a field first-aid kit
备用护板	Spare barricade
修车铺东口	East entrance of the auto shop
领取备用护板	Collect a spare barricade
第 1 轮 · 抵达西岸街区	Cycle 1 · Arrived in the West Bank
拾弩箭	Recover bolts
· 已搜过	· Searched
搜索	Search
回到街上	Back to the street
打开工作台	Open workbench
在这里建立基地	Establish a base here
招募阿岚	Recruit Lan
旧皮卡	Old Pickup
小轿车	Sedan
货车	Truck
检查维修备件箱	Check the spares box
安装备用电瓶	Fit spare battery
加油	Refuel
使用维修箱	Use repair kit
安装消音器	Fit muffler
把手上的货装车	Load carried supplies
从车上取货	Take cargo
卸入据点	Unload into the base
上车驾驶	Get in and drive
低噪慢行	Quiet drive
常速	Normal speed
· 车声	· Noise
格	tiles
撑木 ×	Timber ×
液压缓冲器 ×1	Hydraulic damper ×1
空车	Empty
货仓备料 ·	Warehouse supplies ·
余	left
件	items
已取空	Empty
装上	loaded
装入料袋 ·	Packed into the bag ·
找到备用电瓶和便携维修箱	Found a spare battery and a repair kit
随身汽油桶已满	Your fuel can is full
这里的汽油已取空	This fuel source is empty
取到汽油	Collected fuel
木堆里没有能装上车的撑木	There is no timber to load
装上撑木 ×	loaded timber ×
· 载货	· Cargo
卸下	unloaded
暂存封签货物	stored sealed parcels
走到	Walk to
旁	nearby
停车后操作	Park first
电瓶已安装	Battery fitted
缺备用电瓶	A spare battery is required
油箱已满	Tank is full
随身油桶没油	Your fuel can is empty
车况良好	Vehicle is in good condition
缺便携维修箱	Requires a repair kit
已装消音器	Muffler fitted
先在工作台制作并领取	Craft and collect one at the workbench
停到修车铺或修理厂门外	Park outside an auto or repair shop
货位已满	Cargo hold is full
缓冲器占 2 个货位	The damper fills 2 cargo slots
手上没有能装的货	You have no cargo to load
先停好手推车	Park the handcart first
需要空出双手	Free up your hands
货舱是空的	Cargo hold is empty
开到当前据点门前	Drive to your base entrance
先安装备用电瓶	Fit a spare battery first
车况为零，先维修	Repair the vehicle before driving
油箱没油	Tank is empty
先给手推车卸货	Unload the handcart first
操作不可用	Action unavailable
备用电瓶已装好	Spare battery fitted
维修完成 · 车况	Repairs complete · Condition
已装消音器 · 常速车声	Muffler fitted · Noise at normal speed
已加	Added
L · 油箱	L · Tank
从	From
取下	took
据点已收下	Base received
已启动	started
汽油耗尽 ·	Out of fuel ·
停在这里，可步行前往油点	is parked here. You can walk to fuel.
已断油，货物留在车上。按 M 查看油点。	is out of fuel. Cargo stays in the vehicle. Press M for fuel stops.
徒步到家	Home on foot
和货物留在	and cargo are in
按 M 找车	Press M to find the vehicle
断油停车	Parked out of fuel
回程备油	Fuel for the return trip
返程约需	Fuel to base ≈
还差约	Still needed ≈
油量已够	Enough fuel to bring the cargo home
途中还需加油	Refuel again en route
车况不足，途中需维修	Repairs needed en route
油箱余	Fuel in tank
查看取油路线	Route to fuel
一处取够返程汽油	Enough fuel in one stop
就近取油	Collect fuel nearby
取后仍差约	Still short after pickup ≈
步行取油	Walk to collect fuel
到车旁加油	Return to refuel
检查车辆	Inspect vehicle
油点余量	Fuel available
附近没有已知的可用油点	No known fuel available nearby
需要维修 · 已停车	needs repair · Parked
门	Door
旧木门	Old wooden door
横闩木门	Barred wooden door
包铁木门	Iron-plated door
披甲钢门	Armored steel door
重型避难门	Heavy shelter door
墙	Wall
旧灰墙	Old plaster wall
厚板夹墙	Reinforced plank wall
砖砌护墙	Brick guard wall
钢板护墙	Steel-plated wall
加固承重墙	Reinforced load-bearing wall
窗	Window
裂纹木窗	Cracked wooden window
木板护窗	Boarded window
铁网纱窗	Wire-mesh window
栅格铁窗	Barred window
重型防风窗	Heavy storm window
铁皮守夜灯	Tin watch lamp
护笼守夜灯	Caged watch lamp
定向守夜灯	Focused watch lamp
双头守夜灯	Twin watch lamp
塔式守夜灯	Tower watch lamp
护板	Barricade
木质备用护板	Spare wooden barricade
交叉木护板	Cross-braced barricade
包边护板	Steel-edged barricade
叠钢护板	Layered steel barricade
铆钉重护板	Heavy riveted barricade
旧式液压门撑	Old hydraulic brace
套筒液压门撑	Sleeved hydraulic brace
复筒液压门撑	Double-tube hydraulic brace
双缸液压门撑	Twin-cylinder hydraulic brace
重载液压门撑	Heavy-duty hydraulic brace
短棍	Club
风化木棍	Weathered club
缠布短棍	Cloth-wrapped club
护套硬木棍	Sleeved hardwood club
包铁巡夜棍	Iron patrol club
黄铜护卫棍	Brass guard club
木身轻弩	Wooden light crossbow
缠皮轻弩	Leather-wrapped crossbow
铁饰轻弩	Iron-trimmed crossbow
青漆巡守弩	Painted patrol crossbow
黄铜守望弩	Brass watch crossbow
绷带	Bandage
已开封的脏绷带	Opened, dirty bandage
重卷布绷带	Rewrapped cloth bandage
普通绷带	Standard bandage
密封急救绷带	Sealed trauma bandage
高级军用绷带	Military trauma bandage
普通绷带 ×1、敷料 ×1	Standard bandage ×1, Dressings ×1
机件 ×1	Parts ×1
门耐久上限	Maximum door durability
破门后的屋内防线	Interior defenses after a breach
点	points
靠近门前的普通与快袭感染者减速	Slows ordinary and fast infected near the door by
门前感染者正常移动	No slow effect near the door
每	Every
秒自动造成	s, automatically deals
点伤害	damage
升阶增挡 2 次 · 补给护板每块挡	Upgrade adds 2 blocks · Each spare board blocks
次	times
挡住 4 次普通撞门	Blocks 4 ordinary hits
完工蓄压一次 · 吸收	Charges once · Absorbs
点重击	heavy damage
挥击伤害	Melee damage
· 间隔	· Interval
秒	s
伤害	Damage
· 射程	· Range
格 · 换箭	tiles · Reload
随身使用 · 恢复	Portable · Restores
点体力	HP
等级无效	Invalid tier
本局已结束	This run has ended
当前等级	Current tier
已经升过	Already upgraded
先升至	Upgrade to
级	tier
前往	Go to
领取	Collect
制作中	Crafting
需返回据点	Return to your base
队列已满	Queue is full
缓冲器已在别处使用	The damper was used elsewhere
需带回液压缓冲器	Bring back the hydraulic damper
缺少	Need
级绷带	tier bandage
材料不足	Insufficient materials
小满	Xiaoman
公寓西厢	West Wing
阿岚	Lan
诊所后屋	Clinic Annex
阿渡	Du
旧车棚	Old Carport
老乔	Qiao
修车铺东库	East Workshop
去货仓取料	Going to the freight yard
在货台装货	Loading at the freight platform
等候救护	Waiting for first aid
正向城外撤离	Leaving the city on foot
从城外步行入城	Walking into the city
同行撤离	Escorting the retreat
空屋	Vacant home
一起卸货	Shared the unloading
目击截货	Saw you seize the shipment
目击失窃	Caught you taking supplies
兑现看仓报酬	Received the promised guard pay
收到署名物资	Received your signed delivery
公平交易	Made a fair trade
自家门前的包裹已入仓	Stored the parcel left at the door
用木料修门	Used a board to repair the door
门被攻破，需要敷料	Door breached. Needs a dressing.
已包扎，可以出门	Bandaged and fit to work
准备撤离西岸	Heading out of West Bank
随车队入城	Arrived with the convoy
已离开这座城	Has left the city
在空屋安顿下来	Settled into the vacant home
在货台取货	Collected freight at the platform
货台已空	The freight platform was empty
把你从门口救回	Pulled you back from the doorway
阿禾	He
小舟	Zhou
阿松	Song
小柚	Youzi
桥生	Qiaosheng
阿棉	Mian
西街木堆	West Street timber pile
河边木堆	Riverside timber pile
在家	At home
去搜木	Going for timber
搜木中	Gathering timber
返家	Heading home
去你家	Heading to your base
翻你家仓	Searching your stores
运补给	Hauling supplies
去你家看仓	On the way to guard your stores
在你家看仓	Guarding your stores
去旧货场找门料	Looking for door supplies at the yard
在料架挑门料	Picking supplies from the rack
去领车棚分货	Collecting a share for the carport
从侧门回街上	Going out by the side door
在家装	Installing
级门	tier door
去你家找木料	Looking for wood at your base
正在翻门料箱	Checking the door supply box
带木料回旧车棚	Carrying wood to the carport
带报酬回诊所	Taking payment to the clinic
扛分货回旧车棚	Carrying supplies to the carport
带门料返家	Carrying door supplies home
折返侧门	Heading back to the side door
走回原处	Returning to their route
前往罐响处	Following the tin's rattle
在落点查看	Checking the noise
空	Empty
你从旧货场料架取走	You took from the old yard
的	's
你的	Your
装好	completed
取仓里撑木 · 余	Take stored timber ·
备门箱 ·	Door supplies ·
装缓冲器上车	Load damper
把撑木装车	Load timber
推起手推车	Take the handcart
家 ·	's place ·
守夜	Siege
· 余	· left
旧货场料架 ·	Old Yard rack ·
货车已离开	The truck has gone
走到诊所门前的补给车旁	Walk to the supply truck outside the clinic
需一份罐头	Requires one tin of food
需腾出	Free space for
根撑木的手位	timbers
帮忙卸货	Help unload
截走余货	Seize remaining cargo
补给车离街	Supply truck leaves
· 你分得	· Your share
，阿渡分得	· Du's share
手推车	Handcart
在	at
根撑木	timbers
液压缓冲器	Hydraulic damper
和	and
你在	At
家的仓架拿起	picked up from the rack
你从	You took from
装车	Load
带走	Took
你带回	You brought back
你将	You
根撑木存入	timbers stored at
，已放入	· Put into
门料箱	Door supply box
你	You
把	put
存入	stored in
取回	Retrieved
在侧仓撞见你，追回	caught you in the side room and recovered
的备门箱带出	's door supplies, you took
在侧仓撞见你	caught you in the side room
，追回	· recovered
的侧仓带出	's side room, you took
撑木	Timber
需在当天看仓时交付	Pay during today's guard shift
等阿岚到岗后交付	Wait for Lan to reach your door
已经装满，交班后带回诊所	Her hands are full. She'll take it back to the clinic after her shift.
回到据点交给阿岚	Return to your base to pay Lan
交给阿岚	Give Lan
约阿岚到	Asked Lan to come to
看仓	guard stores
结束看仓，阿岚回诊所	Shift ended. Lan is returning to the clinic.
带回	Brought back
备门箱	Door supply box
带	carried
根撑木回家	timbers home
阿岚把看仓报酬带回诊所后屋 ·	Lan took her payment back to the Clinic Annex ·
阿渡把分货带回旧车棚 ·	Du brought his share to the Old Carport ·
从备门箱领用	Took from the door supply box
，开始装门	· Started upgrading the door
装上了	fitted
阿渡在	Du at
修车铺卸货点	Auto shop loading area
诊所车位	Clinic parking spot
扛起	picked up
旧车棚升门还缺一份木料，阿渡动身去	The Old Carport needs one Wood for its door. Du is heading to
找料	for supplies
往你家门口去了	headed for your door
警报响了，阿渡放弃找木料，空手回旧车棚	When the siren sounded, Du gave up the search and went back empty-handed.
阿岚到了	Lan reached
门前，开始看仓	· On guard outside
去旧货场补	Went to the old yard for
在料架取到	Found at the rack
赶到时，所缺门料已经被拿走	The supplies were gone by the time they arrived
到了旧址，空手离开	Reached the old address and left empty-handed
你守住了门口，	You held the entrance.
空手离开	left empty-handed
阿岚在你家门前拦下	Lan stopped
，门料保住了	· Your door supplies are safe
，仓木保住了	· Your timber is safe
正在你家的门料箱找木料	Searching your door supply box for wood
正在翻你家的仓	Searching your stores
，再过 6 秒就会离开	· Leaving in 6 s
挑走	selected
带着	carried
往	toward
走了	left
没取到所缺的门料，空手离开	Could not find the missing materials and left empty-handed
从你家带走	took from your base
看仓收班，阿岚回诊所准备守夜	Lan's shift ended. She returned to guard the clinic.
正在折返，侧门外传来脚步声	Heading back. Footsteps outside the side door.
的仓	's stores
击退 ×	Defeated ×
· 看仓 ·	· Guarding stores ·
· 回诊所 ·	· Returning to the clinic ·
· 分货	· Share
· 找木料	· Looking for wood
· 看仓	· Guarding stores
循声	Following noise
重躯蓄力	Brute windup
重躯临砸	Brute about to slam
西岸没有日出。警报停时出门，警报响时守门。	The sun never rises here. Scavenge in the lull. Hold your door when the siren sounds.
声音	Sound
警报响前，把物资带回据点。	Get your supplies home before the siren.
跳过开场	Skip intro
第一轮 · 搜寻	Cycle 1 · Scavenge
街区地图	District map
东库货签	East Workshop inventory
重躯	Brute
感染者	Infected
收起响罐	Stop aiming the tin
生存手记	Survival log
装满	Fill up
点击地面或标记前往	Click the ground or a marker to move
可探索的游戏地图	Explorable game map
西岸街区。点击门牌进入建筑，点击地面移动，方向键或 WASD 移动，E 互动，空格挥击。	West Bank. Click door signs to enter buildings or click the ground to move. Use WASD or the arrow keys to walk, E to interact, and Space to strike.
重躯体力	Brute health
地图上的地点	Map locations
切换低噪慢行，地图会更新用时	Switch quiet drive. Route estimates update automatically.
打开城市地图（M）	Open city map (M)
缩小	Zoom out
重置视野	Reset zoom
放大	Zoom in
随身道具	Carried equipment
幸存者面板	Survivor panel
收起选料	Close supply picker
西岸的钟还在走，天空始终漆黑。	The clocks still run. The sky has been black for years.
听见警报之前，找一扇能关上的门。	Find a door you can bar before the siren sounds.
又到了落闸的时候。	Time to pull the shutters down again.
这一次，门外的脚步更密了。	There are more footsteps out there this watch.
街那头传来一阵钝响。	A dull thud echoes from the far end of the street.
这次，有个大家伙也在往这里走。	Something much bigger is coming this way.
落闸，熄灯。	Bar the door. Put out the lights.
它们顺着声音，找到了这扇门。	They followed the noise to your door.
街口安静下来了。	The street has gone quiet.
有两个人正在诊所门前装货。	Two people are loading supplies outside the clinic.
警报声盖住了动静。路边的工具箱被撞开了。	The siren covered the noise. Something tore open a roadside toolbox.
检修钥匙还在里面。	The service key is still inside.
无法载入	Could not load
街区规则	street rules
正在载入街区	Loading the district
重新载入	Reload
三夜单人战役	Three-night solo campaign
进入街区	Enter the West Bank
设置	Settings
存档	Saved run
抵达西岸	Arrival in the West Bank
西岸街区  ·  08:00	West Bank · 08:00
跳过	Skip
门 ·	Door ·
切换驾驶模式，地图会更新用时	Switch driving mode. The map updates your arrival estimate.
背包	Backpack
取消	Cancel
响罐	Rattle tin
包扎	Bandage
回家	Go home
落闸	Bar the door
守门	Guard door
前往门口守门	Go to the door and defend it
按住连续攻击	Hold to keep attacking
西岸街失守	The West Bank Fell
体力已经耗尽。街口的追击声渐渐远去。	You ran out of health. The sounds of pursuit fade into the distance.
的最后一道防线倒下了。	's last line of defense fell.
重新开局	Start over
门耐久 ·	Door durability ·
尚无守望记录	No night records yet
返回结局	Back to ending
游戏暂停	Paused
地点	Location
据点工作台	Base Workbench
随身背包	Backpack
五家守望记录	Five Bases · Siege Records
挑选门料	Choose door supplies
制作与素材	Credits and assets
继续游戏	Resume game
存档并返回主界面	Save and return to menu
游戏声音	Game sound
脚步外的交互提示、击中、撞门和重躯蓄力	Interaction cues, hits, gate impacts and the Brute's windup
减少动态效果	Reduce motion
缩短过场，停用镜头推移和飘散粒子	Shortens cutscenes and disables camera sweeps and drifting particles.
正在跟随系统的减少动态效果设置。	Following the system's Reduce Motion setting.
点房间、柜子或地面	Tap a room, cabinet or the ground
会自动寻找路径。搜索时停住，等进度条走完。	Your character finds a path. Stay still while searching until the progress bar is full.
沿街探索城市	Explore the city
点建筑或长按地面可加标记。当前基地会默认收藏，选中收藏即可沿路前往。	Tap a building or hold the ground to place a pin. Your base is already saved as a favorite. Select a pin to get directions.
地图可找车辆、加油站和外围货仓。开车到货仓外挑门料，每件占 1 个货位。「回家卸车」会把门料放进门料箱。	Find vehicles, gas stations and warehouses on the map. Each piece of door material takes one cargo slot. Use “Drive home and unload” to deposit materials at your base.
车声与消音器	Engine noise and mufflers
街上的车声会惊动感染者。开车时可切换低噪慢行，也可把做好的消音器带到修车铺门外安装。	Engine noise wakes infected during the lull. Switch to quiet drive or craft a muffler and fit it outside a repair shop.
阿岚与街坊	Lan and the neighbors
搜寻时带罐头到诊所招募阿岚。屋主离门够远，才能进侧仓，撞见会被追缴。	Bring canned food to the clinic to recruit Lan. You can slip into a side room while its owner is away. If caught, any supplies you took there will be reclaimed.
把材料带回据点	Bring materials back to base
撑木进仓后自动挡普通撞门。制作可排三项，尸潮中也继续。搬家时已装设施留在原址。	Stored timber blocks ordinary blows. You can queue three jobs, and crafting continues during a siege. Installed defenses stay when you move.
在门口按住挥击	Hold Attack at the door
长按会持续反击。门被撞开时留意体力，补门、吃罐头或使用绷带。	Holding Attack repeats it. Watch your health after a breach. Patch the door, eat canned food or use bandages.
第三轮的重躯	Siege 3 Brute
走出红圈，等它砸落再回去。收招时挥击伤害翻倍。修车铺的缓冲器可做液压门撑。	Step out of the red circle until the slam lands. Hits deal double damage while the Brute recovers. The auto shop's damper can be made into a door brace.
搜寻时留意货车和检修钥匙	Watch for the truck and service key
第二轮可帮忙卸货借手推车，也可截下余货。第三轮先到旧公寓外取钥匙。	On Cycle 2, help unload to borrow the handcart or seize the cargo. On Cycle 3, look for the key outside the Old Apartments.
开新局会替换目前的生存进度。	A new run replaces your current survival progress.
确认重新开局	Confirm new game
“诊所后屋是我的家。给我一份罐头，我搜寻时可以帮你看仓，警报一响就得回来守诊所。”	“I live behind the clinic. Share a tin of food and I'll watch your stores during the lull. During a siege I have to defend the clinic.”
分享罐头 ×1 · 结成守望队	Share canned food ×1 · Join forces
今后的感染者会朝这扇门集结。随身物资跟你走，仓库、工作台和已安装的防御设施留在原址。	The infected will come for this door from now on. Carried items come with you. Stores, workbench jobs and installed defenses stay behind.
“给一份罐头，帮我们把箱子送到修车铺。卸完以后，空车借你，这轮我给你留补门备料。”	“Share a tin and help us move the crates to the auto shop. When it's done, you can borrow the empty handcart. I'll leave spare wood for your door this watch.”
成功卸货的分成	Shares after unloading
你拿	Your share
；阿渡拿	· Du's share
帮忙卸货 · 罐头 ×1	Help unload · Canned food ×1
14:00 前完成卸货才能分账。截货后他们会追来。	Unload by 14:00 for your share. The crew will give chase if you seize the cargo.
今天只能留出一箱。报个地点，交接队会在街上等你。	We can spare one box today. Choose a spot and we'll meet you out on the street.
体力降到 60 或更低时自动恢复 24 点。	Automatically restores 24 HP at 60 HP or less.
扛回据点就会挂上，可以挡普通撞门。	Carry it to your base to install it. It absorbs ordinary blows.
结束这次搜寻，在	End this supply run and bar the door at
落闸守夜	Bar the door
继续准备	Keep preparing
落闸之前	Before the night watch
距警报	Until the siren
工作台空闲	Workbench idle
尸潮中继续制作	Crafting through the siege
落闸会错过	Left behind when the siren sounds
卸货分成与手推车	Unloading share and handcart
电台补给	Radio supplies
标题插画与过场美术	Title and cutscene art
ChatGPT 图像生成	ChatGPT image generation
街景与室内	Street scenery and interiors
《余烬街》自绘墨线街景。部分家具素材来自 Inkline Town，Apache License 2.0。	Original ink scenery for Ember Street. Selected furniture is from Inkline Town under Apache License 2.0.
rubberduck 与 qubodup，CC0 音效。	CC0 audio by rubberduck and qubodup.
进入建筑	Enter building
车况	Condition
每 10 地图单位耗油	Fuel per 10 tiles
载货	Cargo
附近	Nearby
街上地点	Street locations
按住空格守门	Hold Space to defend the door
按住挥击守门	Hold Attack to defend the door
互助台交货地点	Radio supply handoff
你的据点	Your base
油站	Gas
定位	Locate
移除	Remove
制作队列	Crafting queue
先回据点	Return to base
基础制作	Essentials
领取做好的装备	Collect finished gear
排入制作队列	Add to crafting queue
份	units
备用电瓶	Spare battery
· 便携维修箱	· Repair kit
改装消音器 ×	Modified muffler ×
停在修车铺或修理厂门外后安装	Park outside an auto or repair shop to fit it.
手上货物	Carried cargo
仓库	Stores
根 · 护板可挡	timber · Barricade blocks
门料放入仓库	Store door supplies
取出仓内门料	Withdraw door supplies
正在推手推车	Pushing handcart
手推车停在街上	Handcart parked on the street
吃罐头	Eat canned food
用急救包 ×	Use first-aid kit ×
听互助台	Tune in to the radio
让阿岚交班	End Lan's shift
请阿岚看仓	Ask Lan to watch stores
她会带报酬回诊所	She will carry her pay to the clinic.
她抵达门口后能拦住翻仓者	She can stop intruders once she reaches your door.
给阿岚	Give Lan
·  已选	· Selected
住户动向	Neighbors
挡击	Blocks
根 · 推车入仓	timber · By handcart
· 汽车入仓	· By vehicle
汽车入仓	By vehicle
· 缓冲器已入库	· Damper delivered
级门  ·  耐久	tier door · Durability
门料	Door supplies
·  缺	· Need
街区手记	Street journal
夜，共三夜	nights, three total
一	1
二	2
三	3
第一轮	Cycle 1
第二轮	Cycle 2
第三轮	Cycle 3
装袋 ·	Pack supplies ·
第	Day
天 ·	day ·
甩开了追来的搬运工	Lost the pursuing crew
· 撑木入仓 +	· Timber stored +
· 已进入	· Entered
· 已存	· Stored
· 已挂护板	· Barricade fitted
，把你赶回街上	and forced you back onto the street
带出	Took out
· 回自己家入仓	· Bring it home to store it
回到	Returned to
这条路走不通	This path is blocked
备用护板已挂在新据点门口	Barricade fitted at your new base
搬进	Moved into
已迁入 ·	Moved in ·
阿岚需要一份罐头	Lan asks for one tin of food
与阿岚结成守望队	Teamed up with Lan
阿岚与你结成守望队 · 搜寻时可在手记里请她看仓	Lan joined your team · Ask her to guard your stores from the log
正在收集汽油	Collecting fuel
正在加油	Refueling
正在检查维修备件箱	Checking the spares box
已到达「	Arrived at “
正在取出诊所周转箱里的备品	Opening the clinic supply crate
正在取出车间备品箱里的备品	Opening the workshop crate
正在拾回弩箭	Picking up bolts
正在门前卸车 ·	Unloading at the door ·
秒后物资入仓	s until the supplies are stored
车上余位不够，先把手里的撑木送进据点	Not enough room. Unload your carried timber at the base first.
正在把	Securing
缓冲器	damper
扎到车上 · 3 秒	to the cart · 3 s
推起手推车 · 点公共木堆装车，进屋时车会停在门外	Handcart ready · Tap a public timber pile to load it. The cart stays outside when you enter.
守在	is guarding
门边，等屋主走远再来	· Return once the owner has left
折返途中	while returning
查看罐响时	while checking the rattle
，你进了	· You entered
进了	Entered
的侧仓 ·	side room ·
屋主正在折返，留意出口	The owner is heading back. Watch the exit.
备门箱里放着改门材料	The box holds door upgrade supplies
点仓架取撑木，屋主回来前离开	Take timber from the rack and leave before the owner returns
等警报解除再来取货仓备料	Come back for warehouse supplies after the all-clear
货位已满，先回据点卸货	Cargo hold full · Go home to unload
料袋已满，先送回自己的工作台	Bag full · Empty it at your workbench
箱里没有门料了	The box is empty
正在装车 · 撑木 ×	Loading timber ×
货位已满 · 回到据点卸车	Cargo hold full · Return to base to unload
车已装满，推回据点卸车	Cart full · Push it to your base and unload
缓冲器占着双手，先送回去或装上手推车	Your hands are full. Take the damper home or load it onto the handcart.
抱不下了，先把撑木运回自己家	Your hands are full. Carry the timber home first.
撑木已被拿空	The timber is gone
正在捆扎装车 · 7 秒，最多两根	Securing load · 7 s, up to two timbers
正在从仓架取撑木 · 留意屋主	Taking timber from the rack · Watch for the owner
正在捆公共撑木 · 每捆最多两根	Bundling public timber · Up to two per bundle
正在交接	Picking up
· 留意身后的感染者	· Watch for infected behind you
拆缓冲器要空出双手，先把撑木入仓或装车	Free your hands first. Store or load the timber before removing the damper.
正在卸货 · 当心旁边的感染者	Unloading · Watch the infected nearby
正在翻找检修钥匙	Looking for the service key
正在拆卸 · 响声会引来街上的感染者	Removing the damper · The noise will draw infected
这里已经搜过	Already searched
等尸潮退了再与阿岚交谈	Talk to Lan after the all-clear
当夜据点已确定，警报解除后可以搬家	Your base is set for this watch. Move at the all-clear.
5 级门已完成或正在制作，可自选备料。	The tier 5 door is built or queued. Choose any supplies you need.
自家	Your
还缺	still needs
的材料已齐	has all its supplies
旧货场 · 挑料	Old Yard · Choose supplies
的备门箱 · 挑料	Door supplies · Choose items
装到	Load into
随身料袋 ·	Supply bag ·
附近有醒着的感染者 · 少装几件能早点离开	Infected are awake nearby · Load less to leave sooner
附近有醒着的感染者	Infected are awake nearby
装入货舱	Load cargo
装入料袋	Pack bag
正在取	Taking
· 留意侧门	· Watch the side door
库存	Stock
已选	Selected
箱内	In the box
空箱	Empty
屋主折返	Owner returning
屋主外出	Owner is out
屋主在装	Owner installing
屋主在门边	Owner is at the door
途中带着	Carrying
天	day
入库	stored
· 点车再上路	· Tap the vehicle to get back in
消音器已安装	Muffler fitted
装入	Loaded into
部分门料已被取走 · 实收	Some supplies were taken · Received
· 回家存入工作台	· Put them in the workbench at home
门料装车	Door supplies loaded
门料入袋	Door supplies packed
所选门料已被取走，料袋没有增加	Those supplies were already taken. Your bag is unchanged.
备品已收好	Spares collected
拾回弩箭 ×	Recovered bolts ×
· 随身	· Carried
支	bolts
拾箭 +	Bolts +
装车扎好了 ·	Load secured ·
已装车	Loaded
· 已卸下	· Unloaded
装车 +	Loaded +
根 ·	timbers ·
根撑木 · 带进自己的据点才入仓	timbers · Bring them inside your base to store them
没有可带走的撑木	No timber left to take
撑木 +	Timber +
领到	Collected
随身急救包已收好 · 体力降到 60 时自动包扎	Field kit ready · Automatically treats you at 60 HP
扛起护板 · 带进据点就能挂在门口	Carrying a barricade · Bring it inside your base to fit it
帮老乔卸完货，他把手推车留在卸货点	You helped Qiao unload. The handcart is at the unloading spot.
你分得	Your share
· 阿渡来领旧车棚的那份	· Du will collect the carport's share
找到修车铺的检修钥匙	Found the auto shop service key
拿到钥匙 · 前往修车铺零件库	Key found · Go to the auto shop's parts room
拆下液压缓冲器	Removed the hydraulic damper
抱起缓冲器 ·	Carrying the damper ·
可以出门装车，或带回工作台	Load it outside or take it to the workbench
带回据点工作台装成门撑	Take it to your workbench to make a door brace
里找到	contained
找到	Found
，另捡到一个空响罐	and an empty tin
门口	entrance
正在门前卸车	Unloading at the door
卸车还剩	Unloading finishes in
随后进屋	Then go inside
随后留在门外	Then stay outside
卸完货后自动进屋	You'll go inside once the cargo is stored.
卸完货后留在门外	You'll stay outside once the cargo is stored.
挥击打断卸货，货物还在车上	Your swing interrupted unloading. The cargo is still aboard.
松开挥击再卸货	Release strike to unload
回家 ·	Home ·
前往「	Heading to “
无法步行到达	No route
请选道路、空地或建筑。	Select a road, open ground or a building.
标记已保存	Pin saved
已移除标记	Pin removed
已停车 ·	Parked ·
留在当前位置	stays here
· 点地面或使用地图前往	· Tap the ground or use the map to drive
正在	Now
已停止导航	Navigation stopped
手动驾驶 · 已停止导航	Manual driving · Navigation stopped
取消卸货	Cancel unloading
已取消卸货	Unloading canceled
距警报	Siren in
秒，	s ·
途中会响警报。	The siren will sound on the way.
卸车时会响警报。	The siren will sound while you unload.
· 本车可装	· This vehicle can load
货仓备料已取空	Warehouse supplies depleted
· 经货仓回家约	· Via warehouse and home:
，油量或车况不足	· Not enough fuel or condition
燃油或车况不足，余程步行 ·	Vehicle can't reach the destination · Walk the rest ·
预计耗油	Estimated fuel
L · 油箱余	L · Tank
回家卸车	Drive home and unload
回家进屋	Go home and enter
请选择可步行的地面	Choose walkable ground
点击可行走的地面或地点标记	Tap walkable ground or a location marker
已标记「	Pinned “
约在	Rendezvous at
交接	handoff
电台回音 ·	Radio reply ·
已留箱	A crate is reserved
把备用护板挂在	Fitted a spare barricade at
用随身急救包恢复	Field kit restored
包扎 +	Bandage +
随身包扎 · 体力 +	Field dressing · HP +
接下老乔的货箱，准备到修车铺外卸货	Took Qiao's crates. Deliver them outside the auto shop.
拿走了整批剩余补给	Seized all remaining supplies
抱起货箱 · 14:00 前送到修车铺外的卸货点	Carry the crates to the auto shop before 14:00
截到	Seized
· 搬运工追来了	· The crew is after you
补给车离街，阿渡去诊所车位领自己的份额	The supply truck left. Du is collecting his share from the clinic parking spot.
补给车离街 · 阿渡的货留在诊所车位	Truck departed · Du's share is at the clinic parking spot
警报响起，据点落闸	The siren sounded. The base is barred.
夜 ·	night ·
感染者正在靠近，守住这扇门	Infected approaching · Hold this door
守过第	Survived
夜	night
轮 · 警报解除	cycle · All-clear
诊所门前来了搬运工，正在装走一车补给	The crew is loading a supply truck outside the clinic
旧公寓外的工具箱震开了，修车铺的检修钥匙还在里面	The toolbox outside the Old Apartments fell open. The service key is still inside.
收好轻弩和两支弩箭	Collected a light crossbow and two bolts
轻弩 · 弩箭 +2	Light crossbow · Bolts +2
开始制作	Started crafting
已排入工作台	added to the queue
级 ·	tier ·
· 体力 +	· HP +
完成	complete
已留在屋里，进屋领取	is ready inside for collection
体力充足	Health is full
重躯出现 · 据点即将承受重击	The Brute arrived · Heavy blows incoming
发现重躯	Brute spotted
门外	Outside the door
门内	Inside the door
弩箭	Bolts
重躯倒下	Brute down
击退	Defeated
反击 −	Counter −
重躯已击退	Brute defeated
击退重躯	Take down the Brute
选圈内的空地，或再按 Q 扔到标记处	Pick open ground inside the circle or press Q to throw at the marker
听见罐响，去	heard the tin and went to
西街	West Street
诊所外	the clinic
东街	East Street
查看	Inspect
罐响？	What was that?
只感染者循声转向	infected turned toward the noise
附近没有感染者回应	No infected responded nearby
动身查看罐响 ·	went to check the rattle ·
罐响	Rattle
弩箭击退	Bolt takedown
弩箭命中	Bolt hit
· 箭落在目标处	· Bolt landed at the target
退开	Back off
老乔的备料补门 +	Qiao's spares repaired the door +
· 本夜已用	· Used this watch
补门 +	Door repair +
门板破裂	Door broke
门板 −	Door −
挡下	Blocked
备料补回 +	Spare wood restored +
防线失守 · 守住屋内	Door breached · Defend inside
入口被突破	Entrance breached
重躯抬臂 · 退开门口	Brute winding up · Back away from the door
重躯抬臂 · 避开地上的警戒圈	Brute winding up · Step out of the warning circle
液压门撑卸压，替门板挡下	Door brace depressurized and blocked
门撑挡下重击	Door brace blocked the slam
门撑卸压 ·	Brace depressurized ·
门板只损	Door damage
门板无损	Door unharmed
，现在反击	· Counter now
重躯收招 · 现在反击	Brute recovering · Counter now
循声醒来	Woke up
惊动了	woke
只感染者	infected
重躯已破门 · 保护屋内防线	Brute breached the door · Defend inside
窗障减速	Window slow
护板挡下	Barricade blocked
备用护板挡下最后一次撞门	Spare barricade blocked its last hit
撑木挡下	Timber blocked a hit
油箱余量低于 1 L · 地图可查看附近加油站	Under 1 L of fuel · Find gas stations on the map
错过电台约定的交接	Missed the radio handoff
交接队已带走物资	The crew took the supplies
赶开搬运工	Drive off the crew
挥击感染者	Strike infected
扛过第三轮尸潮	Survived the third siege
街区失守	The district fell
可以在生存记录中查看结局。	See the ending in the survival records.
避开重躯的砸击	Evade the Brute's slam
走到警戒圈外。等它砸下，回到门口反击。	Step outside the warning circle. Return to the door to counter after the slam.
抓住收招空档	Attack while it recovers
靠近挥击，命中重躯可造成双倍伤害。	Move in and strike for double damage against the Brute.
守住	Defend
附近有	Nearby:
名感染者。在门口按住挥击。	infected. Hold the strike button at the door.
按住挥击	Hold to strike
感染者正在进屋。守住室内，尽快修复门板。	Infected are getting inside. Defend the rooms and patch the door quickly.
正往侧门走	is heading to the side door
点出口离开。屋主到门边时，会追回这次从侧仓拿的东西。	Tap the exit. The owner will reclaim anything taken in this raid if they catch you at the door.
趁屋主回来前取货	Take supplies before the owner returns
备门箱装改门材料，仓架放撑木。取货后点出口离开。	Door supplies are in the box and timber is on the rack. Use the exit when done.
点仓架取撑木，再从出口离开。留意屋主折返的脚步声。	Take timber from the rack and leave through the exit. Listen for footsteps.
把门料送回	Deliver the door supplies to
，进自家门就能用于改造。	· Enter the base to use them for upgrades.
根撑木运回家	timbers to carry home
进	Enter
就能入仓。每根撑木能挡一次普通撞门。	to put them in storage. Each timber stops one ordinary hit on the door.
把缓冲器推回	Wheel the damper back to
车上有	On the cart:
。在自家门前卸车，再去工作台装液压门撑。	· Unload at your door, then use the workbench to make a hydraulic brace.
把缓冲器送回	Take the damper back to
缓冲器在	The damper is on the
上。到自家门前卸车，再去工作台装液压门撑。	· Unload at your door, then build a hydraulic brace at the workbench.
去诊所门前的补给车	Go to the supply truck outside the clinic
搬运工正在装车。11:00 运走第一批，14:00 清空。带罐头可谈分成。	The crew is loading up. The first shipment leaves at 11:00 and the rest at 14:00. Bring canned food to negotiate.
只剩最后一批。14:00 前赶去分货，或拿走余货。	The last shipment is left. Get a share or seize what's left before 14:00.
送货到修车铺外	Deliver the cargo outside the auto shop
点东街的卸货点。14:00 前卸完箱，老乔才会分货并交给你补门的备料。	Tap the East Street unloading spot. Finish by 14:00 to get your share and Qiao's spare wood.
甩开搬运工	Lose the crew
带补给进屋，或靠近挥击让追赶者退开。	Carry the supplies inside or strike when the pursuers get close.
用老乔的车运撑木	Carry timber with Qiao's cart
点手推车，再点公共木堆装车。一车能载四根撑木，这轮的备料能补回最多 20 点门板耐久。	Tap the handcart, then a public timber pile. It carries four timbers. Qiao's spares can restore up to 20 door durability this watch.
把截到的货带回家	Bring the seized cargo home
门料可以用于改造，撑木进自家仓后可以挡门。	Use door supplies to upgrade. Store timber at home to block hits.
补给车已经离街	The supply truck left the district
还能搜先前留下的柜子，或回据点为第二轮准备。	You can search the remaining cabinets or return to base to prepare for Siege 2.
取旧公寓外的检修钥匙	Find the key outside the Old Apartments
路边工具箱震开了。拿钥匙去东街修车铺，找能扛住重躯的缓冲器。	The roadside toolbox fell open. Take the key to the East Street Auto Shop for a damper that can take the Brute's slam.
去修车铺零件库	Go to the auto shop's parts room
用检修钥匙拆液压缓冲器。拆件声会把街上的感染者引到铺门。	Use the key to remove the hydraulic damper. The noise will draw infected to the shop door.
把缓冲器带回据点	Bring the damper to your base
可以抱回家，也可以装进汽车，占 2 个货位。回据点后在工作台装成门撑。	Carry it home or load it into two vehicle slots. Use the workbench to make a door brace.
守住装了门撑的据点	Defend the base with the brace
蓄压后可吸收	Once charged, it absorbs
点重击。警戒圈里的人仍会受伤。	heavy damage. People inside the warning circle still take damage.
门撑留在原址	The brace is at your old base
搬家只带走随身物资。要用门撑，可以在警报响前迁回原据点。	Installed gear stays behind when you move. Move back before the siren to use the brace.
搜寻	Search
进屋搜物资，也可在工作台迁入。警报响前记得留出走回据点的时间。	Search buildings for supplies or claim a new base at its workbench. Leave time to get home before the siren.
为这轮备下撑木	Stock timber for this watch
点街上的木堆搜集，或趁屋主走远进侧门取货。把撑木带回自己家，柜子里的材料可用于制造。	Take timber from street piles or raid a side room while its owner is out. Store timber at home. Cabinet supplies go into crafting.
到诊所寻找阿岚	Find Lan at the clinic
带一份罐头去白桦诊所，她在家时可以结成守望队。	Bring a tin of food to Birch Clinic to team up with Lan while she is home.
准备这轮的防线	Prepare this watch's defenses
回到据点，在工作台制作门板或守夜灯。	Return to your base to patch the door or craft a watch lamp.
为第	Prepare for night
夜备货	supplies
继续搜刮，或在据点提前落闸。	Keep scavenging or start the night watch early from your base.
今日已领 ·	Received today ·
今日交接已结束	Today's handoff is over
街区电台 · 选今日补给	District radio · Choose today's supplies
回据点使用电台	Return to your base to use the radio
诊所已收 ·	Clinic received ·
正带回诊所	Taking back to the clinic
阿岚随身携带	Lan is carrying
诊所	Clinic
级门施工中	tier door under construction
诊所门已满级	Clinic door at max tier
材料已齐	Materials ready
看仓报酬	Guard pay
根	timbers
每按一次从据点仓交一件，交班后送回诊所。	Each tap gives one item from your stores. She takes it to the clinic after her shift.
阿岚 ·	Lan ·
阿岚在	Lan is at
门前看仓	guarding the door
阿岚先把手上的货送回诊所	Lan is delivering her own cargo to the clinic first
阿岚正赶往	Lan is heading to
今天已拦下	Stopped today:
警报响时她会回诊所守夜。	She returns to guard the clinic when the siren sounds.
看仓会占用她自己的搜木时间。	Guarding leaves her less time to gather timber.
结束看仓	End her shift
请她看仓	Ask her to guard
推行中	In use
停在街上	Parked on the street
· 撑木	· Timber
· 缓冲器已固定	· Damper secured
· 可加装缓冲器	· Space for damper
老乔的手推车	Qiao's Handcart
停车	Park
去装缓冲器	Go to the damper
去推车	Find the handcart
守夜任务	Watch objectives
本轮行动	This cycle's objective
驾驶中	Driving
油箱	Tank
东街修车铺外 · 缺电瓶	Outside the East Street Auto Shop · Battery needed
当前据点	Current base
入口已破	Door breached
· 屋内防线	· Interior defense
级门撑待命	brace ready
· 门撑已卸压	· Brace spent
· 护板可挡	· Barricade blocks
次撞门	hits
· 老乔备料已补	· Qiao's spares restored
改造据点	Upgrade base
随身物资	Carried supplies
老乔的货箱 · 送往修车铺外	Qiao's crates · Deliver outside the auto shop
检修钥匙 · 修车铺零件库	Service key · Auto shop parts room
液压缓冲器 · 携带中，移动减慢	Hydraulic damper · Carrying it slows you down
随身急救包 ×	Field first-aid kit ×
备用护板 ×	Spare barricades ×
翻看物品图鉴	View item catalog
幸存者	Survivors
你和阿岚	You and Lan
独自行动	Traveling alone
守望队	Watch crew
体力	Health
· 阿岚正赶回诊所	· Lan is returning to the clinic
· 尸潮中协防街口	· Helps guard the street during a siege
· 诊所传来人声	· Voices from the clinic
吃一份罐头 · 体力 +18	Eat canned food · HP +18
街坊与仓储	Neighbors and stores
我家仓内	At your base
手上	Carried
存入随身门料	Store carried door supplies
取回箱中门料	Withdraw stored door supplies
待入仓 ·	Awaiting deposit ·
正在翻你的仓	Searching your stores
正靠近你家	Approaching your base
阿渡正把木料 ×1 带回旧车棚	Du is carrying Wood ×1 back to the Old Carport
查看五家动向与守望记录	View neighbors and night records
前往取备品	Collect spares
开箱需	Opens in
改造类别	Upgrade category
随身	Carried
每次制成一份	Makes one per job
现有	Current
尚未制作	Not crafted
制作	Craft
升至	Upgrade to
改造台	Upgrades
物品图鉴 ↗	Item catalog ↗
选择等级	Choose tier
· 工时	· Build time
第三轮取检修钥匙，到修车铺带回缓冲器。门撑每次安装或升级都会蓄压，挡一次重躯砸击后卸压。	Find the service key on Cycle 3 and bring a damper back from the auto shop. Each installation or upgrade charges the brace for one Brute slam.
安装或取回电台的护板可挡普通撞门。升级增加两次余量，新运来的护板按当前等级补充。	Fit barricades from the radio handoff to stop ordinary hits. Upgrades add two available blocks. New panels replenish blocks at the current tier.
旧公寓储物柜有已开封的脏绷带，诊所药品柜有普通绷带和敷料。第二轮去诊所、第三轮去修车铺，可补充敷料。	The Old Apartments have opened bandages. Birch Clinic has standard bandages and dressings. Find more dressings at the clinic on Cycle 2 and the auto shop on Cycle 3.
修车铺工具箱有机件。第二轮的诊所周转箱、第三轮的车间备品箱也有机件。	Find parts in the auto shop toolbox, the clinic crate on Cycle 2, or the workshop spares on Cycle 3.
设施留在施工的房屋。	Installed upgrades stay with the building.
完工后在制作它的据点领取，搬家时随身携带。	Collect finished gear where it was made. Carry it with you when you move.
西岸街区 · 工坊手记	West Bank · Workshop notes
物品图鉴	Item Catalog
开工后可以出门，也可以继续守门。	Crafting continues while you scavenge or defend.
回到据点或站在入口旁即可开始制造。	Return to your base or stand by its entrance to craft.
等待 ·	Queued ·
制作中 ·	Crafting ·
常用制作	Basic recipes
已安装	Installed
已随身携带	In your pack
已卸压	Spent
使用急救包 ×	Use first-aid kit ×
包扎 ·	Apply bandage ·
级 ×	tier ×
· 恢复	· Restores
投至标记	Throw at marker
响罐 ×	Rattle tins ×
换箭	Reload
拾箭	Recover bolts
点圈内空地投掷，再按 Q 投至标记。Esc 收起。	Throw within the circle. Press Q again to throw at the marker or Esc to cancel.
秒 ·	s ·
只感染者循声	infected following the noise
位街坊查响	neighbors checking
手上正忙，道具收在身边。	Your hands are busy. Gear is stowed.
· 手记里可选择其他绷带。	· Choose another bandage in the log.
上街投罐能引开感染者，附近的屋主也会出门查看。	A rattle tin can draw infected away and lure nearby owners outside.
响罐等警报解除再用。	Save the rattle tin for the next lull.
双手占用，把货装车或送回据点后才能用弩。	Free your hands. Load or store the cargo before using the crossbow.
弩箭落在目标处，点拾箭走过去取回。	Bolts land by the target. Select them to walk over and collect them.
两支箭都留在别处，可回落点拾取。	Both bolts are elsewhere. Return to their markers to collect them.
正在换箭，仍可移动或挥击。	Reloading · You can still move or strike.
轻弩已瞄准最近的感染者。	The crossbow is aimed at the nearest infected.
出门可射击街上的感染者。	Step outside to shoot infected on the street.
投罐可引开感染者和街坊，留意侧门门牌。	A rattle tin can lead infected and neighbors away. Watch the side door signs.
轻弩会瞄准视线内的感染者。	The crossbow targets infected in sight.
蓄力 · 退到圈外	Windup · Step outside the circle
收招 · 反击伤害翻倍	Recovering · Double counter damage
正在逼近据点	Approaching your base
已破门 · 保护防线	Door breached · Defend inside
搜寻	Scavenge
正折返侧门 · 脚步近了	Heading to the side door · Footsteps getting closer
· 取货后从出口离开	· Leave through the exit after taking supplies
在外 · 取货后从侧门离开	Owner away · Leave through the side door when done
点击地面，沿街探索	Click the ground to explore
尸潮巡防	Siege patrol
五户人家 · 抵御三轮尸潮	Five households · Three sieges to survive
/3 已搜索	/3 searched
L · 载货	L · Cargo
停车下车	Park and get out
下车卸货	Unload on foot
前往入口防守	Defend the entrance
挥击防守	Strike
把物资送回据点	Bring supplies back to base
前往白桦诊所	Go to Birch Clinic
查看全城地图	Open the city map
搜寻物资	Scavenge
查看手记	View log
使用工作台	Open workbench
返回据点	Return to base
提前落闸 · 放弃电台补给	Bar the door · Forfeit the radio crate
提前落闸 · 放弃交货	Bar the door · Leave the cargo undelivered
提前落闸 · 放弃余货	Bar the door · Leave the remaining cargo
提前落闸 · 留下零件	Bar the door · Leave the parts
提前落闸	Bar the door early
返回当前据点	Return to your base
查看生存记录	View survival records
本机自动存档	Autosave on this device
本机存档不可用	Local saving unavailable
进度会自动保存在此浏览器	Progress is saved in this browser
此浏览器无法写入本地存档	This browser cannot write local saves
开启声音	Turn sound on
关闭声音	Turn sound off
工作台	Workbench
迁入此处	Move in here
守	Guard
返	Back
门边	At door
家	Home
折返	Returning
出·查响	Out · Checking
出	Out
街木堆	Street timber
堆	Pile
河边堆	Riverside timber
旧货场料架	Old Yard rack
袋满	Bag full
出口	Exit
阿岚看仓	Lan on guard
据点	Base
· 阿岚在门前看仓	· Lan is on guard at the door
无入仓记录	No deliveries recorded
门料入仓	Door supplies stored
小满从	Xiaoman from
取走	took
待卸货 · 修车铺外	Awaiting unloading · Outside the auto shop
你分	Your share
阿渡分	Du's share
阿渡的分货	Du's share of the cargo
待领	Ready to collect
正带回旧车棚	On the way to the Old Carport
· 旧车棚入仓	· Stored at the Old Carport
补给车货单	Supply truck manifest
交付	Hand in
诊所入仓	Stored at the clinic
· 当班未收报酬	· No payment this shift
旧车棚找料记录	Old Carport supply log
结算	Results
守夜中	On watch
住户	Household
入仓撑木	Timber delivered
搜寻时入仓	Before siren
徒手	On foot
已记录入仓	Recorded timber
警报后到货	Deliveries after the siren
警报后的到货从本次读档起计。	After-siren deliveries are counted from the time this save was resumed.
门耐久	Door durability
仓内撑木	Timber in storage
挡门次数	Hits blocked
从本次读档起	Since this save was loaded
搜寻时	Scavenge
无人看仓	Time unguarded
秒 · 徒手入仓	s · Carried in
根 · 手推车	timbers · Handcart
· 汽车	· Vehicle
· 缓冲器	· Damper
徒手送达	Carried on foot
同车送达	Delivered by vehicle
搜寻时看仓 · 阿岚在门前拦下	Store watch · Lan stopped
翻看五家	View five households'
夜记录	night records
查看五家动向	View neighbors
在装	Installing
级门，余	door · Left
门已满级	Door at max tier
升	Upgraded
仓内	In storage
随身报酬	Pay carried
随身分货	Shares carried
返程带着	On the way back with
街坊装门记录	Neighbors' door upgrades
守自家门	Guarding own door
· 扛	· Carrying
五家动向	Five Households
动向	Activity
仓木	Stored timber
外出	Away
备门箱和升门记录	Door supplies and upgrades
公共木堆每捆最多 2 根，私仓每趟最多 3 根。进自家门即入仓，每根可挡一次普通撞门。	Take up to two timbers per bundle from public piles or three per raid. Carry them inside your base. Each stored timber blocks one ordinary hit.
近期街坊动向	Recent neighborhood activity
前往街区地点	Street locations
回到街区	Back to the district
WASD / 方向键	WASD / Arrow keys
移动	Move
互动	Interact
挥击	Strike
挥击或守门	Strike or defend the door
开关地图	Toggle map
滚轮	Wheel
缩放视野	Zoom view
鼠标右键	Right-click
标记街上地点	Mark a street location
点响罐	Throw tin
射箭	Shoot
地图	Map
暂停	Pause
警报与存档	Sirens and saves
19:00 警报响起，08:00 尸潮退去。钟点是街区的换班信号。扛过第三轮尸潮即可生还。离开页面时进度自动保存在此浏览器。	Hold out until 08:00 each siege. Survive Siege 3 to win. Progress saves automatically in this browser.
沿街探索	Explore the streets
点击地面移动。点建筑或长按地面可打开地点菜单并加标记。地图会默认收藏当前基地，选中收藏可查看路线并沿路前往。河道从桥上通过。	Click the ground to walk. Click a building or hold on open ground to open its menu and place a pin. Your base is a favorite by default. Use a bridge to cross the river.
驾驶与装货	Driving and cargo
城市地图标有小轿车、旧皮卡、货车和加油站。点车可查看油耗、油箱和货位。小轿车和货车加油即可开，旧皮卡先装电瓶，备件在东街修车铺内。	The map shows sedans, pickups, trucks and gas stations. Inspect a vehicle to see fuel use, tank size and cargo space. Sedans and trucks only need fuel. The pickup needs a battery from the East Street Auto Shop.
街上的车声会惊动感染者。开车时可切换低噪慢行。消音器可在工作台制作，停车后在修车铺或修理厂门外安装。	Engine noise wakes infected. Switch to quiet drive while driving. Craft a muffler at the workbench and fit it to a parked car outside an auto or repair shop.
开车点公共木堆可以装撑木。城市地图也标出外围货仓，前往院外备料处，可以按剩余货位挑木料、废铁和机件。回家卸车后，撑木入仓，门料进工作台旁的门料箱。	Drive to public timber piles to load timber. The map also shows outlying warehouses. Choose wood, scrap and parts at the outdoor stockpile. At home, unload timber into storage and door supplies into the workbench box.
每份门料和每根撑木各占 1 个货位，缓冲器占 2 个。半路油尽时，货留在车上，可以带油回来，也可以用料袋分批取走。	Each timber or door material takes one slot. The damper takes two. If you run out of fuel, the cargo stays in the vehicle. Return with fuel or carry it home in batches.
据点与街坊	Bases and neighbors
阿岚在家时，带一份罐头到诊所与她结成守望队。搜寻时可在手记里请她看仓，她走到你家门前才能拦人。回到据点可从仓里给她撑木或门料，每趟合计两件。她交班后亲自运回诊所，撑木留作守门，门料攒齐才开工。在其他建筑的旗标处可以搬家，原仓的撑木和箱里的门料留在原址。四位邻居也会自己出门，手上扛的撑木回家才入仓。	Bring canned food to the clinic while Lan is home to team up. Ask her to guard your stores from the log. She can stop raiders once she reaches your door. Pay her up to two pieces of timber or door supplies per shift. She carries them to the clinic, uses timber to block hits and upgrades her door when she has enough supplies. Claim another building at its flag. Old stores stay there. Your four neighbors gather and deliver their own timber.
撑木、门料与侧仓	Timber, door supplies and side rooms
点木堆捆公共撑木，或等门牌变成「出」，点侧门走进私仓。点仓架取货，再从出口离开。你外出时邻居也可能翻你的仓，及时回家可以赶走对方。每根入仓撑木挡一次普通撞门。旧货场每轮警报解除后到一批门料。老乔、小满和空班的阿岚会按下一扇门的配方找料，回自家备门箱交货才能装门。第二轮小满也会翻你家的门料箱，每趟最多带两件。你或阿岚守在门前可以拦住她。随身背包里的材料跟人走，在家可以存取，工作台先用箱里的材料。你也可以去料架，或趁屋主走远去各户备门箱挑料。普通料袋装两件，信差挎包能装四件。点料架或备门箱可挑选数量，选好后花 3.5 秒装袋，回到自家门内入仓。站在箱边按 E 可以直接取现货。修车铺一带的东库货签会注明箱内库存、运回的材料和屋主是否折返。	Gather timber at public piles or enter a private side room when its mark says Out. Take supplies and leave through the exit. Neighbors may raid while you're out. Return to stop them. Each stored timber blocks an ordinary blow. The Old Yard gets door supplies at the start of each cycle. Qiao, Xiaoman and off-duty Lan collect what their next doors need and must bring it home before upgrading. On Cycle 2, Xiaoman may take up to two items from your box. You or Lan can stop her at your door. Your backpack follows you and the workbench uses stored items first. The standard bag carries two supplies per trip. The courier satchel carries four. Choosing and packing supplies takes 3.5 seconds. Carry them inside your own base to store them. Press E near a box for a quick pickup. The East Workshop tag lists stock, incoming supplies and whether Qiao is returning.
货车、电台与缓冲器	Supply truck, radio and damper
第二轮 14:00 前可在诊所门前接货，11:00 前车上货更多。帮忙卸货后，阿渡会把自己的份额分趟带回旧车棚。撑木挡门，木料和废铁用来升门。截货会引来两名搬运工。第三轮旧车棚升门若只差一份木料，阿渡会趁你外出翻门料箱，出门前可请阿岚看仓。第三轮去旧公寓外找检修钥匙，在修车铺拆件，带回据点装门撑。	On Cycle 2, take cargo outside the clinic before 14:00. More is available before 11:00. If you help unload, Du carries his share to the Old Carport in trips. Timber blocks blows, and wood and scrap upgrade doors. If you seize cargo, two crew members give chase. If Du needs just one Wood on Cycle 3, he may search your door box while you're out. Ask Lan to guard. On Cycle 3, find the service key outside the Old Apartments, remove the damper at the shop and build a brace back home.
第二、三轮可从据点电台约一箱急救包或护板。街上交接限时，随身急救包跟人走，备用护板带进据点后留在门口。	In Cycles 2 and 3, use your base radio to arrange a field kit or barricade. Street handoffs are timed. Carry the kit with you or bring the barricade home to fit it at the entrance.
随身装备与制造	Equipment and crafting
旧公寓和诊所的食物柜各有一个响罐。尸潮退去后上街按 Q 或点响罐，再点圈内空地，可引开普通感染者 12 秒。附近的街坊会走到落点查看，再走回原处。侧门门牌亮起后可以进入。看到「折返」时点出口，屋主到门边会收回这次从侧仓拿的东西。	Each food cabinet in the apartments or clinic has a rattle tin. Outside during the lull, press Q or select the tin and choose open ground inside the ring. It draws ordinary infected away for 12 seconds. Nearby neighbors check the noise and return. Enter when a side door is marked Out. Leave when the owner is Returning. They'll reclaim what you took if they catch you at the door.
工作台能制作一把轻弩，配两支箭。按 F 或点轻弩可射击同一场景中最近、没有遮挡的感染者。初级轻弩换箭要 2.4 秒，点落箭处或「拾箭」能把箭捡回来。搬大件时先装车再用弩。	Make a light crossbow with two bolts at the workbench. Use F or tap the icon to fire at the nearest infected in clear sight. The basic crossbow takes 2.4 seconds to reload. Recover bolts at the landing spot. Load carried heavy cargo before using it.
在据点的改造台选择门、墙、窗、守夜灯、武器或绷带，可查看五个等级的图样、材料和效果。维修工具箱里能搜到机件，第二轮的诊所周转箱和第三轮的车间备品箱另有材料。随身绷带可以直接包扎，高级绷带会用掉一份前一级成品。排入配方后仍可离开或守门。尸潮逼近时在门内外按住空格，或按住挥击按钮守门。	The workbench shows five tiers of doors, walls, windows, lamps, weapons and bandages. Find parts in the auto shop toolbox and in the Cycle 2 clinic and Cycle 3 workshop supplies. Use carried bandages directly. Advanced ones consume a lower-tier bandage. Queued jobs run while you go out or defend. During a siege, hold Space or the strike button at the door.
生存指南	Survival Guide
键盘操作	Keyboard controls
点击地面移动，点击门牌或柜子会自动走过去互动。也可以用 WASD 或方向键移动，E 互动。	Click the ground to move or click a doorway or cabinet to approach it. You can also use WASD or the arrow keys, and E to interact.
作品署名	Credits
已减少动效	Motion reduced
已随系统减少动效	Motion reduced by system settings
已随系统开启动效	Motion follows system settings
本机偏好	On-device preferences
游戏设置	Settings
开启	On
关闭	Close
控制街区音效与守夜提示音。	Adjusts street audio and night watch cues.
可缩短开场，减少转场和战斗画面的动态效果。	Shortens the intro and reduces motion in transitions and combat.
跟随系统	Follow system
减少动效	Reduce motion
已暂停	Paused
继续生存	Continue
近期行动	Recent actions
返回主界面	Main menu
重新开始	Restart
重开确认	Confirm restart
重新开始这三天？	Start the three days over?
重新开局会替换当前的本机存档。	Starting over replaces this device's current save.
保留本局	Keep this run
从第一轮开始	Start from Cycle 1
街景模型	Scenery models
小屋、手推车、长椅、路灯、木箱与部分家具，来自 Sandro Maglione（typeonce.games）为 Inkline Town 创作的模型，在《余烬街》中转绘为等距图像。	Selected cottages, handcarts, benches, lamps, crates and furniture were modeled by Sandro Maglione (typeonce.games) for Inkline Town and rendered as isometric art for Ember Street.
Apache 2.0 许可证	Apache 2.0 License
原作署名	Original notices
守夜拟音	Siege audio
使用 rubberduck 与 qubodup 的 CC0 声音素材。	Uses CC0 sounds by rubberduck and qubodup.
这次守夜结束了	The watch is over
这次生存结束了	Your run is over
你的体力耗尽了。	You ran out of health.
最后一击	Last hit
来源未记录	Source not recorded
从旧公寓沿外侧绕到木堆，捆好就回家入仓。	Take the outer path from the Old Apartments. Head home as soon as the bundle is tied.
搜一处柜子	Search a cabinet
走近柜子，用手灯照亮后点它搜寻。	Walk up to a cabinet. Light it with your lamp, then tap it to search.
点柜子走过去搜寻，带回的材料可用于制造。	Tap a cabinet to search it for crafting supplies.
正在捆西街撑木	Bundling timber
捆好后回旧公寓，每根能挡一次撞门。	Head back to the Old Apartments when ready. Each timber blocks one hit.
沿外侧绕行中	Taking the outer path
正走向西街木堆	Heading to the timber pile
到达后自动捆扎，移动可中断。	Bundling starts when you arrive. Move to cancel.
去西街捆撑木	Gather timber
点木堆走近路，或绕远一点避开休眠者。	Tap the pile for a shortcut, or go around the sleepers.
点西街木堆捆扎，带回旧公寓挡门。	Tap the West Street pile. Bring the timber home to brace the door.
沿外侧绕行	Take the outer path
回旧公寓入仓	Store at home
再捆撑木	Gather more
首趟路线	First outing
开	On
关	Off
捆木	Gather
入仓	Store
搜柜	Search
结伴	Team up
显示全部	Show all
收起详情	Show less
正在搜柜	Searching
进度环走满后收好物资，移动会中断。	Wait for the ring to fill. Move to cancel.
正在回旧公寓	Heading home
正在前往	On the way
沿虚线前进，点别处可改道。	Follow the dotted path. Tap elsewhere to change course.
点「回旧公寓入仓」，进门就能存好撑木。	Tap “Store at home” to bring the timber inside.
点亮起的柜子，走近后自动搜寻。	Tap a lit cabinet to walk over and search it.
先走进起居室，手灯照到柜子才能搜寻。	Walk into the living room to light up a cabinet.
走进起居室	Enter the living room
先找到一份罐头	Find canned food
搜食物柜，留一份罐头给阿岚。	Check the food cabinets. Save one can for Lan.
阿岚外出了	Lan is away
先搜物资或加固门板，等她回诊所再去找她。	Collect supplies or reinforce the door until Lan returns.
与阿岚交谈，分享一份罐头就能结伴。	Talk to Lan and share one can to team up.
带一份罐头去白桦诊所，邀请阿岚一起守夜。	Take a can to Birch Clinic and ask Lan to join you.
与阿岚交谈	Talk to Lan
走进诊室	Enter the exam room
搜索抽屉	Search drawer
搜索储物柜	Search cabinet
搜索旧衣柜	Search wardrobe
感染者咬伤	Walker bite
快袭感染者咬伤	Runner bite
重躯砸击	Brute slam
搬运工追击	Porter attack
重躯抬臂时退出警戒圈，落砸后再靠近。	Step out of the ring when the Brute raises its arms. Move back in after the slam.
截货后尽快进屋，搬运工会停止追赶。	After taking the cargo, duck inside a building to lose the porters.
提前回到门内，隔着门板守住入口。	Get inside early and defend from behind the door.
守门时尽早修门，别让感染者冲进屋。	Repair the door early to keep the infected outside.
扛着撑木走得慢。绕开休眠者，进屋就能甩开追击。	Timber slows you down. Give sleepers a wide berth and head indoors to break pursuit.
绕开休眠者，惊醒它们后可以进屋躲避。	Keep clear of sleepers. If they wake up, take cover indoors.
感染者突破了据点最后的防线。	The infected broke through the base's last defense.
最后的据点	Last base
已守过	Survived
再试一次	Try again
查看本局结算	View run results
撞门声终于停了。街对面，阿岚用手遮着灯，向你招了招。	The pounding stops. Across the street, Lan cups a light in one hand and waves.
撞门声终于停了。你拨开门闩，街上只剩自己提灯的光。	The pounding stops. You lift the bar. Your lamp is the only light in the street.
第三轮 · 08:00	Cycle 3 · 08:00
第三轮尸潮退了	The Third Siege Is Over
再走进这条街	Begin another run
扛过的尸潮	Sieges survived
击退感染者	Infected defeated
搜过容器	Containers searched
完成制作	Items crafted
搬家	Bases moved
投出	Threw
个响罐，射出	tins, fired
箭，拾回	bolts, recovered
老乔的备料补回	Qiao's spare materials restored
点门耐久	door durability
第二轮截下补给车上的余货	Seized the remaining supply truck cargo on Cycle 2
液压门撑挡下	The hydraulic brace blocked
备用护板挡下	Spare barricades blocked
次普通撞门	ordinary hits to the door
随身急救包恢复	Field kit restored
本局结算	Run Results
生还	Survived
体力耗尽	Health depleted
防线失守	Defenses breached
据点守望记录	Base Siege Records
轮次	Cycle
撑木挡击	Timber blocks
暂停菜单	Pause menu
结局	Ending
失败页	Game over
返回失败页	Back to Game Over
返回暂停菜单	Back to pause
返回生存指南	Back to guide
返回游戏设置	Back to settings
返回结算	Back to results
返回游戏	Resume game
主界面	Main menu
游戏	Game
返回	Back
标记名称	Pin name
改名	Rename
加标记	Add pin
当前基地 · 已收藏	Current base · Favorited
标记建筑入口	Pin building entrance
地面位置	Ground point
前往门口	Go to Entrance
沿路前往	Follow Route
原装排气	Factory exhaust
· 常速车声传到	· Noise at normal speed reaches
随身汽油	Carried fuel
L · 备用电瓶	L · Spare battery
· 维修箱	· Repair kit
· 消音器	· Muffler
东街修车铺里有维修备件箱。	Find the spares box in the East Street Auto Shop.
城市地图	City Map
城市路网、当前位置和标记	City roads, position and pins
↑ 北	↑ N
地图控制	Map controls
选中当前位置	Select current position
全城	Entire city
缩小地图	Zoom map out
放大地图	Zoom map in
当前位置	You are here
标记	Pin
载具	Vehicles
收藏地点	Favorites
附近货仓	Nearby warehouse
附近加油站	Nearby gas stations
驾车转步行约	Drive then walk · About
驾车约	Drive · About
推车约	Push cart · About
步行约	Walk · About
先出门	Exit the building first
看全路线	View Full Route
移除标记	Remove pin
停止导航	Stop Navigation
当前基地	Current base
已空	Empty
已取完	Depleted
· 老乔已留补门备料	· Qiao left wood for repairs
街区互助台	Neighborhood Radio
今天去哪儿取货？	Where should we drop the supplies?
门板	Door
入口已破，先修好门板，备用护板才能挡住撞门。	The door is breached. Patch it first so a spare barricade can block hits.
份 · 已挂护板可挡	units · Installed barricade blocks
“今天给你们留一箱。报个地点，我们等	“We saved you a box. Pick a spot and we'll wait
诊所西巷 · 随身急救包	Clinic west alley · Field first-aid kit
体力降到 60 或以下时自动恢复 24 点，用一次。	Restores 24 HP once when you fall to 60 HP or less.
修车铺东口 · 备用护板	Auto shop east entrance · Spare barricade
扛回当前据点，可挡	Carry it to your base to block
有一名感染者跟着交接队。在街上开箱要 4 秒，警报响起时仍在街上的感染者会来攻门。	One infected is following the crew. Opening the crate takes 4 seconds. Any infected alive when the siren sounds will join the attack.
稍后联络	Call later
诊所门前 · 搬运工	Clinic entrance · Crew
老乔的补给车	Qiao's Supply Truck
老乔说：“给一份罐头，帮我们把箱子送到修车铺。卸完货，空车就借给你。这轮我再给你留 20 点补门备料。”	Qiao says, “Share a tin and help us get the crates to the auto shop. Unload them and you can borrow the cart. I'll put aside enough wood to mend 20 points of door damage this watch.”
车上余货	Remaining cargo
卸货给你	Your share
阿渡带回旧车棚	Du carries to the Old Carport
14:00 前卸完，分货才到手。卸货用 5 秒。截走整批余货，两位搬运工会追来。	Unload by 14:00 to get your share. Unloading takes 5 seconds. Seizing the cargo makes both workers pursue you.
帮忙卸货借车 ·	Unload to borrow the handcart ·
付罐头 ×1	Pay 1 tin
截走余货 ·	Seize remaining cargo ·
拿整批	Take all
先离开	Leave for now
“诊所后屋是我的家。分我一份罐头吧。你出门搜东西的时候可以叫我看仓，警报一响我得回来守诊所。”	“I live behind the clinic. Share a tin with me. I can guard your stores while you're out, but I have to hold the clinic during a siege.”
分享罐头 ×1，结成守望队	Share one tin and team up
稍后再谈	Talk later
迁入	Move into
这里的入口耐久为	Entrance durability:
。这轮的感染者将向这里集结。随身物资跟你走。	· Infected will come here this watch. Your carried supplies go with you.
阿岚会步行换岗，抵达前新址的仓要自己看。	Lan walks to her new post. Guard the new stores until she arrives.
将这里设为据点	Make this your base
先看看其他房间	View other rooms
街区地点	Street Locations
诊所门前	Clinic entrance
修车铺外	Outside the auto shop
旧公寓路边	Outside the Old Apartments
修车铺零件库	Auto shop parts room
去手推车停放处 ·	Go to the parked handcart ·
· 当前据点	· Current base
公共物资	Public supplies
街区载具	Street vehicles
四户侧门	Four side rooms
声音关闭	Sound off
声音开启	Sound on
查看结局	View Ending
扛过三轮尸潮	Survived all three sieges
开始新游戏	Start New Game
在工作台装液压门撑	Fit the hydraulic door brace
缓冲器存放在	Damper stored at
进原址取回缓冲器，再送到新据点。	Enter the old building to collect the damper, then bring it to your new base.
查看门撑配方	View brace recipe
存放地点 ·	Stored at ·
需到存放处取件	Collect it inside the building where it is stored
需腾出双手	Free both hands first
取回缓冲器	Pick up the damper
缓冲器已到家。把门撑排入制作队列，守门时仍会完工。	The damper is home. Queue the door brace at the workbench. It can finish during the watch.
把车上的缓冲器卸回家	Bring the loaded damper home
在地图上找到载货的车，开回或推回据点卸货。	Find the loaded vehicle on the map, then bring it back to unload at your door.
驾车回家	Drive home
返程中 · 距门口约	Returning · Gate in about
正在驾车返程	Driving back to base
到门口会自动卸车，货物入仓后进屋守门。	The car will unload at the gate. Once the cargo is stored, you’ll go inside to defend the door.
在车里按住空格，卸完进屋就能挥击。	Hold Space in the car to start swinging as soon as you unload and go inside.
卸完留在门外。挥击会中断卸货。	You’ll stay outside after unloading. Swinging interrupts the unload.
撤入这栋建筑	Evacuate to this building
倒灌者	Backwash
空车长	Empty Conductor
巡灯人	Lantern Warden
倒灌水锤	Backwash surge
空车推撞	Boxcar shove
连段余电	Residual arc
旧帆布	Canvas offcut
旧号牌	Salvage plate
旧线圈	Spent coil
泵站回流阀	Pump check valve
货站铜签	Freight tag
变电所瓷芯	Ceramic relay
退入内侧	Fall back
翻信号牌	Flip signal
切断支路	Cut the feed
信号已翻	Signal flipped
翻了信号牌，空车长转头	The Conductor turned toward the signal.
切断支路，今晚暂失分配电力	Feed cut; assigned power is lost until dawn.
已断开支路 · 今夜失去分配电力	Feed cut · Assigned power is off tonight
配重门签挡下 · 本次未用撑木	Counterweight stop · No brace spent
急修标记 · 多修最多 10 点门耐久	Repair chalk · Up to 10 extra door durability
配重门签挡下	Counterweight block
具名守夜记录	Named watch records
昨夜回执	Last watch
守住但未击退 · 无稀有遗留件	Held, not repelled · No rare salvage
未守住 · 无稀有遗留件	Watch lost · No rare salvage
断电后今夜暂停分配电力	Cutting pauses assigned power this watch
守夜遗留件	Watch salvage
回收遗留件	Recover salvage
收回守夜遗留件	Recovered watch salvage
专用旧件入仓	Store salvage parts
取回旧据点专用旧件	Retrieve salvage from the previous shelter
旧据点仓库	Previous shelter stock
改装取消，分别退回原仓和背包	Retrofit cancelled; parts returned to their original sources.
旧件改装	Salvage workshop
待入仓	ready to store
专用旧件先入仓再制造。基础改装完成后可选一条升级分支。	Store salvage parts before building. Each basic retrofit has two mutually exclusive branches.
旧公寓、诊所、修车铺的柜子有可回收旧件。稀有件来自具名重躯。	Search the apartment, clinic and garage cabinets for parts. Named brutes leave rare components.
专用件仓	Salvage store
基础改装	Basic retrofit
二选一升级	Choose one upgrade
确认开工	Queue retrofit
取消并原路退款	Cancel and return materials
这条分支已锁定	Other branch installed
先完成基础装备	Basic retrofit needed
基础图纸尚未解锁	Blueprint not unlocked
已有改装在制作	A retrofit is already queued
需把专用旧件入仓	Store the required part first
已回收	Recovered
待回收	To recover
开始重建战役	Rebuild the City
街区重建 · 15 轮起	Rebuild · 15+ cycles
西岸围城 · 3 轮	West Bank · 3 cycles
无法自动存档。刷新或关闭后，本次进度可能丢失。	Autosave unavailable. You may lose progress if you reload or close this page.
继续重建战役	Continue Rebuilding
西岸围城	West Bank Siege
续玩西岸围城	Continue West Bank Siege
街区重建	City Rebuilding
进入侧仓	Enter side room
查看侧门	Check side door
街区重建手记	Reconstruction Journal
打开重建手记	Open the journal
街区工程	City works
门前木工班	Gate carpentry
收工	Clock out
收起回执	Got it
每两小时用一份木料做一根撑木。在家可用备门箱，外出要自带木料。工班以 24 倍计时，可随时收工，最晚留到 18:00。	Each brace takes one wood and two town hours. Use your door chest at home, or carry wood to a neighbour. Work runs at 24× speed. Clock out anytime or stay until 18:00.
街坊来信	Letters from the block
随身封签	Sealed cargo
寄送记录	Delivery receipts
补给与运输	Supplies and transport
街坊往来	Neighbours
回到街上	Back to the street
撤到附近空屋	Evacuate to a vacant building
从本轮搜寻开始时重试	Retry from the start of this cycle
这个模式的存档无法读取	Could not read this mode’s save
原存档没有被改动。可以下载旧档，或先在本浏览器保留一份副本，再为这个模式开新局。另一个模式的存档不会被覆盖。	Your old save is unchanged. Download it, or keep a copy in this browser before starting this mode again. The other mode’s save will not be overwritten.
无法备份旧档，未开启新局。请先下载旧档或检查浏览器的存储空间。	Could not back up the old save, so no new run was started. Download the old save or check your browser’s storage space.
存档已变化，未开启新局。请返回主界面重新选择。	The save changed. No new run was started. Go back to the title screen and select the mode again.
新存档写入失败，未开启新局。请检查浏览器的存储空间。	Could not write the new save. No new run was started. Check your browser’s storage space.
下载旧档	Download old save
保留副本并开新局	Keep a copy and start a new run
保持原样并返回	Go back without changes
轮初存档无法读取，可从主界面重新开局。	The cycle checkpoint is unavailable. You can start a new run from the title screen.
重新开始这座城市？	Start this city again?
留在原城续守	Stay in this city
五户灯火相望	Lights Across the Street
隔街各有灯火	Separate Lights
城里最后一盏灯	The Last Light
你合上了总闸。街那头的邻居也推开门，来接下一班岗。	You close the main switch. Across the street, a neighbour opens the door and comes to take the next watch.
总闸合上了。街对面也亮着灯，这轮各家仍守着自己的门。	The grid is back. Other windows glow across the street. This watch, each household keeps its own watch.
你合上总闸，沿街只亮起自家那扇窗。电台还在呼叫。	You close the switch. Yours is the only window lit on the street. The radio keeps calling.
屋内防线失守，寻找空屋撤离	The last barricade has fallen. Find another building.
撤往空屋	Evacuating to
撤入新据点	Reached a new shelter
已在新址落脚	Established a new shelter
街坊扶你站了起来	A neighbour helped you to your feet.
街灯引走了一只感染者	The streetlights drew an infected away.
货物留在停车处	Cargo stays with the parked vehicle
手推车上的液压缓冲器	Hydraulic damper on the handcart
液压缓冲器已交工作台	Hydraulic damper committed to the workbench
修好水泵、货运站和配电。最早第十五轮在变电所合闸，再守到警报解除。通关可留在同一座城续守。全队倒下可从本轮搜寻开始时重试。	Restore the pump, freight terminal and grid. From Cycle 15, close the main breaker and hold until the all-clear. You can stay in this city after the ending. If your crew falls, retry from the start of that cycle.
五户人家 · 重建西岸	Five households · Rebuild the West Bank
守望仍在继续	The watch continues
车停在远处 · 物资仍在车上	Vehicle parked away from home · Cargo is still aboard
开始生存	Start Game
检修钥匙	Service key
车上液压缓冲器	Hydraulic damper in vehicle
重躯蓄力 · 退出警戒圈	Brute winding up · Leave the warning circle
重躯收招 · 反击伤害翻倍	Brute recovering · Counter for double damage
· 你	· You
仓里没有	None in storage
阿岚去据点看仓	Lan is heading to your base to guard
阿岚交班，返回诊所	Lan ended her shift and is returning to the clinic
阿岚收下	Lan received
，回诊所后入仓	· She'll store it at the clinic
车停在这里 ·	Parked here ·
×1，交班后带回诊所	×1. She takes it back after her shift.
阿岚接下今天的看仓班，抵达门前后能拦人	Lan is on duty. She can stop intruders once she reaches your door.
看仓结束，阿岚回诊所	Lan ended her shift and returned to the clinic
走近门、柜子或工作台再互动	Move closer to a doorway, cabinet or workbench to interact
正在载入西岸街区	Loading the West Bank
汽油	Fuel
维修箱	Repair kit
消音器	Muffler
每 10 地图单位	Per 10 tiles
地图单位	tiles
画面动效	Motion
停用音效	Off
少拿一份	Remove one
多拿一份	Add one
交给阿岚一	Give Lan one
今日可取	Available today
开始	Start

尸潮	Siege
轮尸潮	sieges
警报解除	All clear
轮	cycle
本轮搜寻开始时	start of this cycle
`.trim().split("\n").filter(Boolean).map(line => line.split("\t")));
  const han=/\p{Script=Han}/u;
  const quote=value=>value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const phrases=new RegExp([...english.keys()].sort((a,b)=>b.length-a.length).map(quote).join("|"),"gu");
  const numerals={一:1,二:2,三:3};
  const attributes=["aria-label","aria-description","alt","placeholder","title"];
  const englishCache=new Map();
  let language="en";

  function setLanguage(value) {
    language=value==="zh-Hans" ? value : "en";
    return language;
  }
  let isDaylight=false;
  const daylightCopy=new Map(String.raw`
随身携带，配两支可拾回的弩箭。能安静击退一只蛰伏的普通感染者。	随身携带，配两支可拾回的弩箭。能安静击退一只白天的普通感染者。	Carry it with two recoverable bolts. A hit quietly takes down one ordinary daytime infected.
第 1 轮 · 抵达西岸街区	第 1 天 · 抵达西岸街区	Day 1 · Arrived in the West Bank
守夜	守夜	Night watch
警报响了，阿渡放弃找木料，空手回旧车棚	天色转暗，阿渡放弃找木料，空手回旧车棚	At dusk, Du gave up the search and went back empty-handed.
西岸没有日出。警报停时出门，警报响时守门。	白天搜寻，入夜守住家门。	Scavenge by day. Hold the door by night.
警报响前，把物资带回据点。	天黑前，把物资带回据点。	Bring supplies home before dark.
第一轮 · 搜寻	第一天 · 白昼	Day 1 · Daylight
西岸的钟还在走，天空始终漆黑。	白天，街上还有活人的脚步。	By daylight, the street still carries the footsteps of the living.
听见警报之前，找一扇能关上的门。	天黑前，你得找到一扇能关上的门。	Before dark, you need a door you can shut.
这一次，门外的脚步更密了。	这一次，门外的脚步更密了。	There are more footsteps out there tonight.
警报声盖住了动静。路边的工具箱被撞开了。	天亮前，有东西撞开了路边的工具箱。	Something tore open a roadside toolbox just before dawn.
落闸	入夜	Nightfall
尚无守望记录	尚无守夜记录	No night records yet
五家守望记录	五家守望记录	Five Bases · Night Records
街上的车声会惊动感染者。开车时可切换低噪慢行，也可把做好的消音器带到修车铺门外安装。	白天的车声会惊动感染者。开车时可切换低噪慢行，也可把做好的消音器带到修车铺门外安装。	Engine noise wakes infected by day. Switch to quiet drive or craft a muffler and fit it outside a repair shop.
搜寻时带罐头到诊所招募阿岚。屋主离门够远，才能进侧仓，撞见会被追缴。	白天带罐头到诊所招募阿岚。屋主离门够远，才能进侧仓，撞见会被追缴。	Bring canned food to the clinic to recruit Lan. You can slip into a side room while its owner is away. If caught, any supplies you took there will be reclaimed.
撑木进仓后自动挡普通撞门。制作可排三项，尸潮中也继续。搬家时已装设施留在原址。	撑木进仓后自动挡普通撞门。制作可排三项，夜里也继续。搬家时已装设施留在原址。	Stored timber blocks ordinary blows. You can queue three jobs, and crafting continues at night. Installed defenses stay when you move.
第三轮的重躯	第三夜的重躯	Night 3 Brute
搜寻时留意货车和检修钥匙	白天留意货车和检修钥匙	Watch for the truck and service key
第二轮可帮忙卸货借手推车，也可截下余货。第三轮先到旧公寓外取钥匙。	第二天可帮忙卸货借手推车，也可截下余货。第三天先到旧公寓外取钥匙。	On Day 2, help unload to borrow the handcart or seize the cargo. On Day 3, look for the key outside the Old Apartments.
“诊所后屋是我的家。给我一份罐头，我搜寻时可以帮你看仓，警报一响就得回来守诊所。”	“诊所后屋是我的家。给我一份罐头，我白天可以帮你看仓，晚上得回来守诊所。”	“I live behind the clinic. Share a tin of food and I'll watch your stores by day. At night I have to defend the clinic.”
“给一份罐头，帮我们把箱子送到修车铺。卸完以后，空车借你，这轮我给你留补门备料。”	“给一份罐头，帮我们把箱子送到修车铺。卸完以后，空车借你，今晚我给你留补门备料。”	“Share a tin and help us move the crates to the auto shop. When it's done, you can borrow the empty handcart. I'll leave spare wood for your door tonight.”
结束这次搜寻，在	结束剩下的白天，在	End the day and start the watch at
距警报	距入夜	Until dusk:
尸潮中继续制作	入夜后继续制作	Crafting through the night
落闸会错过	入夜会错过	Left behind at dusk
第一轮	第一天	Day 1
第二轮	第二天	Day 2
第三轮	第三天	Day 3
阿岚与你结成守望队 · 搜寻时可在手记里请她看仓	阿岚与你结成守望队 · 白天可在手记里请她看仓	Lan joined your team · Ask her to guard your stores from the log
等警报解除再来取货仓备料	白天再来取货仓备料	Come back for warehouse supplies by daylight
等尸潮退了再与阿岚交谈	等天亮再与阿岚交谈	Talk to Lan after dawn
当夜据点已确定，警报解除后可以搬家	当夜据点已确定，天亮后可以迁入	Your base is set for tonight. Move at dawn.
途中会响警报。	途中会天黑。	Night will fall on the way.
卸车时会响警报。	卸车时会天黑。	Night will fall during unloading.
警报响起，据点落闸	据点入夜	Night fell at the base
守过第	守过第	Survived night
· 本夜已用	· 本夜已用	· Used tonight
扛过第三轮尸潮	守过第三夜	Survived the third night
点手推车，再点公共木堆装车。一车能载四根撑木，这轮的备料能补回最多 20 点门板耐久。	点手推车，再点公共木堆装车。一车能载四根撑木，今晚的备料能补回最多 20 点门板耐久。	Tap the handcart, then a public timber pile. It carries four timbers. Qiao's spares can restore up to 20 door durability tonight.
还能搜先前留下的柜子，或回据点为第二轮准备。	还能搜先前留下的柜子，或回据点为第二夜准备。	You can search the remaining cabinets or return to base to prepare for Night 2.
搬家只带走随身物资。要用门撑，可以在警报响前迁回原据点。	搬家只带走随身物资。要用门撑，可以在天黑前迁回原据点。	Installed gear stays behind when you move. Move back before dark to use the brace.
搜寻	白昼	Daylight
进屋搜物资，也可在工作台迁入。警报响前记得留出走回据点的时间。	进屋搜物资，也可在工作台迁入。天黑前记得留出走回据点的时间。	Search buildings for supplies or claim a new base at its workbench. Leave time to get home before dark.
为这轮备下撑木	为今晚备下撑木	Stock timber for tonight
准备这轮的防线	准备今晚的防线	Prepare tonight's defenses
继续搜刮，或在据点提前落闸。	继续搜刮，或在据点提前开始守夜。	Keep scavenging or start the night watch early from your base.
警报响时她会回诊所守夜。	傍晚她会回诊所守夜。	She returns to guard the clinic at dusk.
· 尸潮中协防街口	· 夜里协防街口	· Helps guard the street at night
查看五家动向与守望记录	查看五家动向与守夜记录	View neighbors and night records
第三轮取检修钥匙，到修车铺带回缓冲器。门撑每次安装或升级都会蓄压，挡一次重躯砸击后卸压。	第三天取检修钥匙，到修车铺带回缓冲器。门撑每次安装或升级都会蓄压，挡一次重躯砸击后卸压。	Find the service key on Day 3 and bring a damper back from the auto shop. Each installation or upgrade charges the brace for one Brute slam.
旧公寓储物柜有已开封的脏绷带，诊所药品柜有普通绷带和敷料。第二轮去诊所、第三轮去修车铺，可补充敷料。	旧公寓储物柜有已开封的脏绷带，诊所药品柜有普通绷带和敷料。第二天去诊所、第三天去修车铺，可补充敷料。	The Old Apartments have opened bandages. Birch Clinic has standard bandages and dressings. Find more dressings at the clinic on Day 2 and the auto shop on Day 3.
修车铺工具箱有机件。第二轮的诊所周转箱、第三轮的车间备品箱也有机件。	修车铺工具箱有机件。第二天的诊所周转箱、第三天的车间备品箱也有机件。	Find parts in the auto shop toolbox, the clinic crate on Day 2, or the workshop spares on Day 3.
响罐等警报解除再用。	响罐留到天亮再用。	Save the rattle tin for daylight.
五户人家 · 抵御三轮尸潮	五户人家 · 守过三个夜晚	Five households · Three nights to survive
提前落闸 · 放弃电台补给	提前入夜 · 放弃电台补给	Start night · Forfeit the radio crate
提前落闸 · 放弃交货	提前入夜 · 放弃交货	Start night · Leave the cargo undelivered
提前落闸 · 放弃余货	提前入夜 · 放弃余货	Start night · Leave the remaining cargo
提前落闸 · 留下零件	提前入夜 · 留下零件	Start night · Leave the parts
提前落闸	提前开始守夜	Start night early
搜寻时	白天	Daylight
搜寻时看仓 · 阿岚在门前拦下	白天看仓 · 阿岚在门前拦下	Daytime guard · Lan stopped
警报与存档	昼夜与存档	Day, night and saves
19:00 警报响起，08:00 尸潮退去。钟点是街区的换班信号。扛过第三轮尸潮即可生还。离开页面时进度自动保存在此浏览器。	每晚坚持到 08:00。守过第三夜即可生还。离开页面时进度自动保存在此浏览器。	Hold out until 08:00 each night. Survive Night 3 to win. Progress saves automatically in this browser.
街上的车声会惊动感染者。开车时可切换低噪慢行。消音器可在工作台制作，停车后在修车铺或修理厂门外安装。	白天的车声会惊动感染者。开车时可切换低噪慢行。消音器可在工作台制作，停车后在修车铺或修理厂门外安装。	Daytime engine noise wakes infected. Switch to quiet drive while driving. Craft a muffler at the workbench and fit it to a parked car outside an auto or repair shop.
阿岚在家时，带一份罐头到诊所与她结成守望队。搜寻时可在手记里请她看仓，她走到你家门前才能拦人。回到据点可从仓里给她撑木或门料，每趟合计两件。她交班后亲自运回诊所，撑木留作守门，门料攒齐才开工。在其他建筑的旗标处可以搬家，原仓的撑木和箱里的门料留在原址。四位邻居也会自己出门，手上扛的撑木回家才入仓。	阿岚在家时，带一份罐头到诊所与她结成守望队。白天可在手记里请她看仓，她走到你家门前才能拦人。回到据点可从仓里给她撑木或门料，每趟合计两件。她交班后亲自运回诊所，撑木留作守门，门料攒齐才开工。在其他建筑的旗标处可以搬家，原仓的撑木和箱里的门料留在原址。四位邻居也会自己出门，手上扛的撑木回家才入仓。	Bring canned food to the clinic while Lan is home to team up. Ask her to guard your stores from the log. She can stop raiders once she reaches your door. Pay her up to two pieces of timber or door supplies per shift. She carries them to the clinic, uses timber to block hits and upgrades her door when she has enough supplies. Claim another building at its flag. Old stores stay there. Your four neighbors gather and deliver their own timber.
点木堆捆公共撑木，或等门牌变成「出」，点侧门走进私仓。点仓架取货，再从出口离开。你外出时邻居也可能翻你的仓，及时回家可以赶走对方。每根入仓撑木挡一次普通撞门。旧货场每轮警报解除后到一批门料。老乔、小满和空班的阿岚会按下一扇门的配方找料，回自家备门箱交货才能装门。第二轮小满也会翻你家的门料箱，每趟最多带两件。你或阿岚守在门前可以拦住她。随身背包里的材料跟人走，在家可以存取，工作台先用箱里的材料。你也可以去料架，或趁屋主走远去各户备门箱挑料。普通料袋装两件，信差挎包能装四件。点料架或备门箱可挑选数量，选好后花 3.5 秒装袋，回到自家门内入仓。站在箱边按 E 可以直接取现货。修车铺一带的东库货签会注明箱内库存、运回的材料和屋主是否折返。	点木堆捆公共撑木，或等门牌变成「出」，点侧门走进私仓。点仓架取货，再从出口离开。你外出时邻居也可能翻你的仓，及时回家可以赶走对方。每根入仓撑木挡一次普通撞门。旧货场每天清晨到一批门料。老乔、小满和空班的阿岚会按下一扇门的配方找料，回自家备门箱交货才能装门。第二天小满也会翻你家的门料箱，每趟最多带两件。你或阿岚守在门前可以拦住她。随身背包里的材料跟人走，在家可以存取，工作台先用箱里的材料。你也可以去料架，或趁屋主走远去各户备门箱挑料。普通料袋装两件，信差挎包能装四件。点料架或备门箱可挑选数量，选好后花 3.5 秒装袋，回到自家门内入仓。站在箱边按 E 可以直接取现货。修车铺一带的东库货签会注明箱内库存、运回的材料和屋主是否折返。	Gather timber at public piles or enter a private side room when its mark says Out. Take supplies and leave through the exit. Neighbors may raid while you're out. Return to stop them. Each stored timber blocks an ordinary blow. The Old Yard gets door supplies every morning. Qiao, Xiaoman and off-duty Lan collect what their next doors need and must bring it home before upgrading. On Day 2, Xiaoman may take up to two items from your box. You or Lan can stop her at your door. Your backpack follows you and the workbench uses stored items first. The standard bag carries two supplies per trip. The courier satchel carries four. Choosing and packing supplies takes 3.5 seconds. Carry them inside your own base to store them. Press E near a box for a quick pickup. The East Workshop tag lists stock, incoming supplies and whether Qiao is returning.
第二轮 14:00 前可在诊所门前接货，11:00 前车上货更多。帮忙卸货后，阿渡会把自己的份额分趟带回旧车棚。撑木挡门，木料和废铁用来升门。截货会引来两名搬运工。第三轮旧车棚升门若只差一份木料，阿渡会趁你外出翻门料箱，出门前可请阿岚看仓。第三轮去旧公寓外找检修钥匙，在修车铺拆件，带回据点装门撑。	第二天 14:00 前可在诊所门前接货，11:00 前车上货更多。帮忙卸货后，阿渡会把自己的份额分趟带回旧车棚。撑木挡门，木料和废铁用来升门。截货会引来两名搬运工。第三天旧车棚升门若只差一份木料，阿渡会趁你外出翻门料箱，出门前可请阿岚看仓。第三天去旧公寓外找检修钥匙，在修车铺拆件，带回据点装门撑。	On Day 2, take cargo outside the clinic before 14:00. More is available before 11:00. If you help unload, Du carries his share to the Old Carport in trips. Timber blocks blows, and wood and scrap upgrade doors. If you seize cargo, two crew members give chase. If Du needs just one Wood on Day 3, he may search your door box while you're out. Ask Lan to guard. On Day 3, find the service key outside the Old Apartments, remove the damper at the shop and build a brace back home.
旧公寓和诊所的食物柜各有一个响罐。尸潮退去后上街按 Q 或点响罐，再点圈内空地，可引开普通感染者 12 秒。附近的街坊会走到落点查看，再走回原处。侧门门牌亮起后可以进入。看到「折返」时点出口，屋主到门边会收回这次从侧仓拿的东西。	旧公寓和诊所的食物柜各有一个响罐。白天上街按 Q 或点响罐，再点圈内空地，可引开普通感染者 12 秒。附近的街坊会走到落点查看，再走回原处。侧门门牌亮起后可以进入。看到「折返」时点出口，屋主到门边会收回这次从侧仓拿的东西。	Each food cabinet in the apartments or clinic has a rattle tin. Outside in daylight, press Q or select the tin and choose open ground inside the ring. It draws ordinary infected away for 12 seconds. Nearby neighbors check the noise and return. Enter when a side door is marked Out. Leave when the owner is Returning. They'll reclaim what you took if they catch you at the door.
在据点的改造台选择门、墙、窗、守夜灯、武器或绷带，可查看五个等级的图样、材料和效果。维修工具箱里能搜到机件，第二轮的诊所周转箱和第三轮的车间备品箱另有材料。随身绷带可以直接包扎，高级绷带会用掉一份前一级成品。排入配方后仍可离开或守门。尸潮逼近时在门内外按住空格，或按住挥击按钮守门。	在据点的改造台选择门、墙、窗、守夜灯、武器或绷带，可查看五个等级的图样、材料和效果。维修工具箱里能搜到机件，第二天的诊所周转箱和第三天的车间备品箱另有材料。随身绷带可以直接包扎，高级绷带会用掉一份前一级成品。排入配方后仍可离开或守门。天黑后在门内外按住空格，或按住挥击按钮守门。	The workbench shows five tiers of doors, walls, windows, lamps, weapons and bandages. Find parts in the auto shop toolbox and in the Day 2 clinic and Day 3 workshop supplies. Use carried bandages directly. Advanced ones consume a lower-tier bandage. Queued jobs run while you go out or defend. After dark, hold Space or the strike button at the door.
从第一轮开始	从第一天开始	Start from Day 1
守夜拟音	守夜拟音	Night watch audio
撞门声终于停了。街对面，阿岚用手遮着灯，向你招了招。	晨光越过街角，阿岚从诊所门前向你招手。	Morning light rounds the bend. Lan waves from the clinic door.
撞门声终于停了。你拨开门闩，街上只剩自己提灯的光。	晨光越过街角，你推开了据点的门。	Morning light rounds the bend. You push open the door of your base.
第三轮 · 08:00	第三夜 · 08:00	Night 3 · 08:00
第三轮尸潮退了	第三夜，天亮了	Dawn After the Third Night
扛过的尸潮	守过的夜晚	Nights survived
第二轮截下补给车上的余货	第二天截下补给车上的余货	Seized the remaining supply truck cargo on Day 2
据点守望记录	据点守夜记录	Base Night Records
有一名感染者跟着交接队。在街上开箱要 4 秒，警报响起时仍在街上的感染者会来攻门。	有一名感染者跟着交接队。在街上开箱要 4 秒，留到天黑的感染者会来攻门。	One infected is following the crew. Opening the crate takes 4 seconds. Any infected alive at dusk will join the attack.
老乔说：“给一份罐头，帮我们把箱子送到修车铺。卸完货，空车就借给你。这轮我再给你留 20 点补门备料。”	老乔说：“给一份罐头，帮我们把箱子送到修车铺。卸完货，空车就借给你。今晚我再给你留 20 点补门备料。”	Qiao says, “Share a tin and help us get the crates to the auto shop. Unload them and you can borrow the cart. I'll put aside enough wood to mend 20 points of door damage tonight.”
“诊所后屋是我的家。分我一份罐头吧。你出门搜东西的时候可以叫我看仓，警报一响我得回来守诊所。”	“诊所后屋是我的家。分我一份罐头吧。你出门搜东西的时候可以叫我看仓，晚上我得回来守诊所。”	“I live behind the clinic. Share a tin with me. I can guard your stores while you're out, but I have to hold the clinic at night.”
。这轮的感染者将向这里集结。随身物资跟你走。	。今晚的感染者将向这里集结。随身物资跟你走。	· Infected will come here tonight. Your carried supplies go with you.
扛过三轮尸潮	已守过三夜	Survived all three nights
缓冲器已到家。把门撑排入制作队列，守门时仍会完工。	缓冲器已到家。把门撑排入制作队列，入夜后仍会完工。	The damper is home. Queue the door brace at the workbench. It can finish during the watch.
西岸围城	西岸三夜	Three Nights on the West Bank
街区重建 · 15 轮起	街区重建 · 15 天起	Rebuild · 15+ days
西岸围城 · 3 轮	西岸围城 · 3 夜	West Bank · 3 nights
续玩西岸围城	续玩西岸三夜	Continue Three Nights
从本轮搜寻开始时重试	从今天清晨重试	Retry from dawn
轮初存档无法读取，可从主界面重新开局。	清晨存档无法读取，可从主界面重新开局。	The dawn save is unavailable. You can start a new run from the title screen.
总闸合上了。街对面也亮着灯，这轮各家仍守着自己的门。	总闸合上了。街对面也亮着灯，今晚各家仍守着自己的门。	The grid is back. Other windows glow across the street. Tonight, each household keeps its own watch.
修好水泵、货运站和配电。最早第十五轮在变电所合闸，再守到警报解除。通关可留在同一座城续守。全队倒下可从本轮搜寻开始时重试。	修好水泵、货运站和配电。最早第十五天在变电所合闸，再守到天亮。通关可留在同一座城续守。全队倒下可从当日清晨重试。	Restore the pump, freight terminal and grid. From Day 15, close the main breaker and hold until dawn. You can stay in this city after the ending. If your crew falls, retry from that morning.
尸潮	守夜	Night watch
`.trim().split("\n").map(row=>{
    const [key,zh,en]=row.split("\t"); return [key,{zh,en}];
  }));
  function setDaylight(enabled) {
    if (isDaylight===!!enabled) return;
    isDaylight=!!enabled;
    englishCache.clear();
  }
  function text(value, locale=language) {
    let source=String(value);
    if (isDaylight) {
      const entry=daylightCopy.get(source.trim());
      if (entry) return locale==="zh-Hans" ? entry.zh : entry.en;
      source=source.replace(/第(\s*[一二三\d]+\s*)轮/g,"第$1天")
        .replace(/ · 搜寻$/," · 白昼").replace(/ · 尸潮$/," · 守夜");
    }
    if (locale==="zh-Hans" || !han.test(source)) return source;
    const key=source.trim();
    if (english.has(key)) return english.get(key);
    if (englishCache.has(key)) return englishCache.get(key);
    const translated=key
      .replace(/^(西街木堆|河边木堆) · 余 (\d+)$/,(_,pile,n)=>english.get(pile)+" · "+n+" left")
      .replace(/^把 (\d+) 根撑木运回家$/,(_,n)=>"Bring "+n+" "+(n==="1" ? "timber" : "timbers")+" home")
      .replace(/饱食和水分各需 (\d+)，消耗各 (\d+)/g,(_,need,cost)=>"Requires "+need+" fullness and hydration; spends "+cost+" of each")
      .replace(/余 (\d+(?:\.\d+)?) 轮/g,(_,n)=>n+" cycle"+(+n===1 ? "" : "s")+" left")
      .replace(/^搬家 (\d+) 次$/,(_,n)=>n==="1" ? "Moved base once" : `Moved base ${n} times`)
      .replace(/^翻看五家([一二三]|\d+)[夜轮]记录$/,(_,n)=>`View five households’ records · ${numerals[n] || n} ${(numerals[n] || +n)===1?"siege":"sieges"}`)
      .replace(/第\s*([一二三]|\d+)\s*([天夜轮])/g,(_,n,phase)=>(phase==="夜" ? (isDaylight ? "Night " : "Siege ") : (isDaylight ? "Day " : "Cycle "))+(numerals[n] || n))
      .replace(phrases,phrase=>" "+(isDaylight ? daylightCopy.get(phrase)?.en || english.get(phrase) : english.get(phrase))+" ")
      .replace(/[，。！？：；、]/g,p=>({"，":", ","。":". ","！":"! ","？":"? ","：":": ","；":"; ","、":", "})[p])
      .replace(/「/g,"“").replace(/」/g,"”")
      .replace(/[ \t\u3000]+/g," ")
      .replace(/ +([,.!?:;%)”])/g,"$1")
      .replace(/([“(]) +/g,"$1")
      .replace(/ +(’s|'s)(?=\W|$)/g,"$1")
      .replace(/\b(\d+) tier\b/g,"Tier $1")
      .replace(/\b1 sieges\b/g,"1 siege")
      .replace(/\b1 times\b/g,"1 time")
      .replace(/\b(\d+) night\b/g,(_,n)=>n+(n==="1" ? " night" : " nights"))
      .trim();
    if (englishCache.size>=2048) englishCache.clear();
    englishCache.set(key,translated);
    return translated;
  }

  function displayStrings(root, apply) {
    const nodes=document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.nodeType===1 && node.matches('script, style, [translate="no"]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      },
    });
    while (nodes.nextNode()) {
      const node=nodes.currentNode;
      if (node.nodeType===3) {
        const raw=node.nodeValue, content=raw.trim();
        const source=node.parentElement?.dataset.zh || raw;
        // Spaces either side of an inline count or icon belong to the surrounding sentence.
        if (content && han.test(source)) apply(source, value=>{ node.nodeValue=raw.replace(content,()=>value.trim()); });
      } else {
        for (const attr of attributes) {
          const source=node.getAttribute("data-zh-"+attr) || node.getAttribute(attr);
          if (source && han.test(source)) apply(source,value=>node.setAttribute(attr,value));
        }
      }
    }
  }
  function remember(root) {
    const strings=[];
    displayStrings(root,(source,update)=>strings.push({source,update}));
    return ()=>{
      for (const {source,update} of strings) update(text(source));
    };
  }
  function setText(el,source) {
    const value=text(source);
    if (el.textContent!==value) el.textContent=value;
  }
  function setHTML(el,source) {
    if ((!isDaylight && language==="zh-Hans") || !han.test(source)) { el.innerHTML=source; return; }
    const buffer=document.createElement("template");
    buffer.innerHTML=source;
    displayStrings(buffer.content,(raw,update)=>update(text(raw)));
    el.replaceChildren(buffer.content);
  }

  return {setLanguage,setDaylight,language:()=>language,text,remember,setText,setHTML};
})();
