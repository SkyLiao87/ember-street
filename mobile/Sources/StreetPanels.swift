import SwiftUI
import UIKit

struct PanelHost: View {
    @ObservedObject var game: GameSession
    var panel: GamePanel

    private var heading: (String, String) {
        switch panel {
        case .pause: return ("leaf", "游戏暂停")
        case .settings: return ("gearshape","设置")
        case .guide: return ("book.closed","生存指南")
        case .restart: return ("arrow.counterclockwise","重新开局")
        case .places: return ("map","城市地图")
        case .location: return ("mappin",game.detail.location?.title ?? "地点")
        case .vehicle: return (gameSymbol(game.detail.vehicle?.id ?? "pickup"),game.detail.vehicle?.name ?? "载具")
        case .workshop: return ("hammer","据点工作台")
        case .body: return (gameSymbol("fitness"),"身体与补给")
        case .bag: return ("backpack","随身背包")
        case .records: return ("book.closed","五家守望记录")
        case .recruit: return ("person.crop.circle.badge.plus","阿岚")
        case .move: return ("flag","迁入\(game.status.place)？")
        case .supply: return ("cart","老乔的补给车")
        case .radio: return ("dot.radiowaves.left.and.right","街区互助台")
        case .materials: return ("shippingbox","挑选门料")
        case .beginNight: return ("shield","落闸之前")
        case .credits: return ("info.circle","制作与素材")
        case .saveSlots: return ("books.vertical",streetCopy("战役与存档","Campaigns & saves"))
        case .campaign: return ("book.pages",streetCopy("街区手记","District journal"))
        }
    }

    var body: some View {
        GeometryReader { g in
            let width = min([.records,.campaign].contains(panel) ? 597 : [.workshop,.saveSlots].contains(panel) ? 464 : panel == .places ? 752 : panel == .vehicle ? 414 : 370, g.size.width-22)
            let wide = [.records,.places,.location,.vehicle,.settings,.guide,.campaign,.saveSlots].contains(panel) || game.screen != .play
            let panelHeight: CGFloat=panel == .location ? 256 : 400
            ZStack(alignment:wide ? .center : .trailing) {
                StreetInk.ink.opacity(wide ? 0.28 : 0.18).ignoresSafeArea()
                    .contentShape(Rectangle()).onTapGesture(perform:game.dismiss)
                    .accessibilityHidden(true)
                VStack(alignment:.leading,spacing:8) {
                    HStack(spacing:10) {
                        Image(systemName:heading.0).font(.system(size:18,weight:.medium)).foregroundStyle(StreetInk.accent)
                        streetCaption(heading.1).font(calligraphy(27)).minimumScaleFactor(0.75).lineLimit(1)
                            .accessibilityAddTraits(.isHeader)
                            .accessibilityIdentifier("panel_title")
                        Spacer(minLength:4)
                        Button(action:game.dismiss) {
                            Image(systemName:"xmark").font(.system(size:13,weight:.bold))
                                .foregroundStyle(StreetInk.ink).frame(width:44,height:44)
                                .background(FieldPlate(cut:5).strokeBorder(StreetInk.border))
                        }.buttonStyle(.plain).accessibilityLabel(streetText("返回")).accessibilityIdentifier("close_panel")
                    }
                    StreetRule(tint:StreetInk.accent.opacity(0.72))
                    ScrollView {
                        contents
                            .padding(.top,3).padding(.bottom,4)
                            .frame(maxWidth:.infinity,alignment:.leading)
                    }.scrollIndicators(.visible)
                }
                .padding(.horizontal,14).padding(.vertical,9)
                .frame(width:width, height:max(150,min(g.size.height-10,panelHeight)), alignment:.topLeading)
                .background {
                    FieldPlate(cut:13).fill(StreetInk.plate)
                        .overlay { FieldPlate(cut:13).strokeBorder(StreetInk.border,lineWidth:1) }
                        .shadow(color:StreetInk.ink.opacity(0.16),radius:10,x:-3)
                }
                .padding(.trailing,wide ? 0 : 9)
                .accessibilityElement(children:.contain)
            }
        }
    }

    @ViewBuilder private var contents: some View {
        switch panel {
        case .places: MapPanel(game:game)
        case .location:
            if let place=game.detail.location { LocationPanel(game:game,place:place) }
        case .vehicle:
            if let vehicle=game.detail.vehicle { VehiclePanel(game:game,vehicle:vehicle) }
        case .workshop: WorkshopPanel(game:game)
        case .body:
            if let body=game.detail.survival { ProvisionsPanel(game:game, supply:body) }
        case .bag: BagPanel(game:game)
        case .records: RecordsPanel(game:game)
        case .materials: MaterialsPanel(game:game)
        case .saveSlots:
            VStack(alignment:.leading,spacing:12) {
                ForEach(StreetMode.allCases, id:\.self) { mode in
                    VStack(alignment:.leading,spacing:7) {
                        Label(mode.title,systemImage: mode == .campaign ? "lightbulb.max" : "shield")
                            .font(calligraphy(22)).foregroundStyle(StreetInk.accent)
                        streetCaption(mode.subtitle).font(.system(size:12)).foregroundStyle(StreetInk.muted)
                        HStack(spacing:6) {
                            if game.status.hasSave(mode) {
                                StreetButton(title:streetCopy("打开存档","Open save"),icon:"play.fill",primary:true,identifier:"load_"+mode.rawValue) { game.loadSlot(mode) }
                            }
                            StreetButton(title:streetCopy("新开一局","Start a new run"),icon:"arrow.right",primary:!game.status.hasSave(mode),identifier:"start_"+mode.rawValue) { game.requestNew(mode:mode) }
                        }
                    }
                    if mode == .campaign { StreetRule() }
                }
            }
        case .campaign:
            if let entry = game.detail.campaign { CampaignPanel(game:game,entry:entry) }
        case .pause:
            VStack(spacing:7) {
                StreetButton(title:"继续游戏",icon:"play.fill",primary:true,identifier:"resume_game",action:game.dismiss)
                StreetButton(title:"五家守望记录",icon:"book.closed",identifier:"pause_records") { game.show(.records,nested:true) }
                StreetButton(title:"设置",icon:"gearshape",identifier:"pause_settings") { game.show(.settings,nested:true) }
                StreetButton(title:"生存指南",icon:"book",identifier:"pause_guide") { game.show(.guide,nested:true) }
                StreetButton(title:"重新开局",icon:"arrow.counterclockwise",identifier:"pause_restart",action:game.requestNew)
                StreetButton(title:"存档并返回主界面",icon:"house",identifier:"save_menu",action:game.menu)
            }
        case .settings:
            VStack(spacing:9) {
                VStack(alignment:.leading,spacing:5) {
                    streetCaption("语言").font(.system(size:13,weight:.semibold))
                    HStack(spacing:6) {
                        StreetButton(title:"English",primary:game.language == .english,identifier:"language_en") { game.setLanguage(.english) }
                        StreetButton(title:"简体中文",primary:game.language == .chinese,identifier:"language_zh") { game.setLanguage(.chinese) }
                    }
                }
                VStack(alignment:.leading,spacing:5) {
                    streetCaption("世界版本").font(.system(size:13,weight:.semibold))
                    HStack(spacing:6) {
                        StreetButton(title:"永夜版",primary:!game.daylight,identifier:"edition_evernight") { game.setEdition(daylight:false) }
                        StreetButton(title:"白天版",primary:game.daylight,identifier:"edition_daylight") { game.setEdition(daylight:true) }
                    }
                }
                SwitchRow(icon:"waveform",title:"游戏声音",note:"脚步外的交互提示、击中、撞门和重躯蓄力",
                          enabled:Binding(get:{game.status.sound},set:{game.act("sound",$0)}))
                SwitchRow(icon:"sparkles",title:"减少动态效果",note:"缩短过场，停用镜头推移和飘散粒子",
                          enabled:Binding(get:{game.localMotion},set:game.setMotion))
                if game.systemMotion { Explanation("正在跟随系统的减少动态效果设置。") }
                StreetButton(title:"制作与素材",icon:"info.circle") { game.show(.credits,nested:true) }
            }
        case .guide:
            VStack(spacing:8) {
                if game.status.mode == .campaign || game.screen == .menu {
                    PanelRow(icon:"book.pages",title:StreetMode.campaign.title,
                             detail:streetCopy("街区手记会标出重建工程、缺料与能去的地点。诊所、货运和配电所依次开工；最后一夜前决定把电送到哪里。", "Open the district journal for worksites, supplies and routes. Restore the clinic, freight line and substation, then choose where the power goes."))
                    PanelRow(icon:"figure.walk",title:streetCopy("撤离与续守","Evacuation & overtime"),
                             detail:streetCopy("门失守时，可从街区手记撤到空屋。原仓物资留在旧址。全队倒下可回到本轮搜寻开始时，复电后可以留在原城继续守夜。", "When the door breaks, evacuate to a vacant building from the district journal. Stored goods stay behind. Retry a wipe from the start of this cycle or keep living here after power returns."))
                }
                PanelRow(icon:"hand.tap",title:"点房间、柜子或地面",detail:WorldEdition.daylight ? "会自动寻找路径。搜索时停住，等进度条走完。" : "点地面走动，拖动街面转动手灯")
                PanelRow(icon:"map",title:"沿街探索城市",detail:"点建筑或长按地面可加标记。当前基地会默认收藏，选中收藏即可沿路前往。")
                PanelRow(icon:"car.side.fill",title:"驾驶与装货",detail:"地图可找车辆、加油站和外围货仓。开车到货仓外挑门料，每件占 1 个货位。「回家卸车」会把门料放进门料箱。")
                PanelRow(icon:gameSymbol("mute"),title:"车声与消音器",detail:"街上的车声会惊动感染者。开车时可切换低噪慢行，也可把做好的消音器带到修车铺门外安装。")
                PanelRow(icon:"person.2",title:"阿岚与街坊",detail:"搜寻时带罐头到诊所招募阿岚。屋主离门够远，才能进侧仓，撞见会被追缴。")
                PanelRow(icon:"hammer",title:"把材料带回据点",detail:"撑木进仓后自动挡普通撞门。制作可排三项，尸潮中也继续。搬家时已装设施留在原址。")
                PanelRow(icon:"shield.lefthalf.filled",title:"在门口按住挥击",detail:"长按会持续反击。门被撞开时留意体力，补门、吃罐头或使用绷带。")
                PanelRow(icon:"exclamationmark.triangle",title:"第三轮的重躯",detail:"走出红圈，等它砸落再回去。收招时挥击伤害翻倍。修车铺的缓冲器可做液压门撑。")
                PanelRow(icon:"cart",title:"搜寻时留意货车和检修钥匙",detail:"第二轮可帮忙卸货借手推车，也可截下余货。第三轮先到旧公寓外取钥匙。")
            }
        case .restart:
            VStack(alignment:.leading,spacing:11) {
                streetCaption(game.newMode.title).font(.headline)
                Explanation(streetCopy("重新开局会替换这个战役的存档。", "Starting over replaces this campaign's save."))
                StreetButton(title:"确认重新开局",icon:"arrow.counterclockwise",primary:true,identifier:"confirm_restart",action:game.startNew)
                StreetButton(title:"返回",identifier:"cancel_restart",action:game.dismiss)
            }
        case .recruit:
            VStack(alignment:.leading,spacing:10) {
                Explanation("“诊所后屋是我的家。给我一份罐头，我搜寻时可以帮你看仓，警报一响就得回来守诊所。”")
                StreetButton(title:"分享罐头 ×1 · 结成守望队",icon:"person.2",primary:true,identifier:"recruit_lan") { game.act("join") }
                    .disabled((game.status.bag["food"] ?? 0) < 1)
                StreetButton(title:"稍后再谈",action:game.dismiss)
            }
        case .move:
            VStack(alignment:.leading,spacing:10) {
                Explanation("今后的感染者会朝这扇门集结。随身物资跟你走，仓库、工作台和已安装的防御设施留在原址。")
                StreetButton(title:"将这里设为据点",icon:"flag",primary:true,identifier:"confirm_move") { game.act("move") }
                StreetButton(title:"先看看其他房间",action:game.dismiss)
            }
        case .supply:
            if let deal = game.detail.supply {
                VStack(alignment:.leading,spacing:8) {
                    Explanation("“给一份罐头，帮我们把箱子送到修车铺。卸完以后，空车借你，这轮我给你留补门备料。”")
                    PanelRow(icon:"shippingbox",title:"车上余货",detail:deal.goods)
                    PanelRow(icon:"person.2",title:"成功卸货的分成",detail:"你拿\(deal.receive)；阿渡拿\(deal.du)")
                    StreetButton(title:deal.share.isEmpty ? "帮忙卸货 · 罐头 ×1" : deal.share,icon:"cart",primary:true,identifier:"share_supply") { game.act("share",true) }
                        .disabled(!deal.share.isEmpty)
                    StreetButton(title:deal.seize.isEmpty ? "截走余货" : deal.seize,icon:"hand.raised",tint:StreetInk.hazard,identifier:"seize_supply") { game.act("share",false) }
                        .disabled(!deal.seize.isEmpty)
                    Explanation("14:00 前完成卸货才能分账。截货后他们会追来。")
                }
            }
        case .radio:
            VStack(alignment:.leading,spacing:9) {
                Explanation("今天只能留出一箱。报个地点，交接队会在街上等你。")
                PanelRow(icon:"cross.case",title:"诊所西巷 · 随身急救包",detail:"体力降到 60 或更低时自动恢复 24 点。") { game.act("takeRadio","fieldKit") }
                PanelRow(icon:"shield",title:"修车铺东口 · 备用护板",detail:"扛回据点就会挂上，可以挡普通撞门。") { game.act("takeRadio","gatePanel") }
            }
        case .beginNight:
            let s = game.status, d = game.detail
            VStack(alignment:.leading,spacing:9) {
                Explanation("第\(nightWord(s.day))轮 · \(s.base) · 距警报 \(s.seconds) 秒")
                PanelRow(icon:"shield",title:"门耐久 \(s.door) / \(s.maxDoor)",detail:"仓内撑木 ×\(d.crate)")
                streetCaption("预计从街口抵达").font(.subheadline.weight(.semibold))
                LazyVGrid(columns:[GridItem(.adaptive(minimum:135),alignment:.leading)],alignment:.leading,spacing:4) {
                    ForEach(d.watchForecast) { group in
                        Label(streetText(group.label)+" ×\(group.count)",systemImage:gameSymbol(group.id))
                    }
                }.font(.caption).foregroundStyle(StreetInk.accent)
                PanelRow(icon:"hammer",title:d.jobs.isEmpty ? "工作台空闲" : "尸潮中继续制作",
                         detail:d.jobs.isEmpty ? "打开工作台" : d.jobs.map(\.name).joined(separator:" → ")) { game.show(.workshop) }
                if !d.duskSupplies.isEmpty {
                    PanelRow(icon:"bell.badge",title:"落闸会错过",detail:d.duskSupplies.joined(separator:"、"))
                }
                HStack {
                    StreetButton(title:"继续准备",action:game.dismiss)
                    StreetButton(title:"落闸守夜",icon:"shield.fill",primary:true,tint:StreetInk.ember,identifier:"confirm_night",action:game.startWatch)
                }
            }
        case .credits:
            VStack(alignment:.leading,spacing:9) {
                PanelRow(icon:"paintbrush",title:"标题插画与过场美术",detail:"ChatGPT 图像生成")
                PanelRow(icon:"map",title:"街景与室内",detail:"《余烬街》自绘墨线街景。部分家具素材来自 Inkline Town，Apache License 2.0。")
                PanelRow(icon:"waveform",title:"守夜拟音",detail:"rubberduck 与 qubodup，CC0 音效。")
            }
        }
    }
}

private struct CampaignPanel: View {
    @ObservedObject var game: GameSession
    let entry: CampaignJournal

    var body: some View {
        let letters = entry.letters ?? [], receipts = entry.receipts ?? []
        let hasMail = !letters.isEmpty || !receipts.isEmpty
        VStack(alignment:.leading,spacing:11) {
            if hasMail {
                HStack(spacing:6) {
                    StreetButton(title:streetCopy("重建工程","Rebuilding"),icon:"wrench.and.screwdriver",primary:!game.readingLetters,identifier:"journal_projects") { game.readingLetters=false }
                    StreetButton(title:streetCopy("街坊来信","Neighbour mail")+(letters.isEmpty ? "" : " · \(letters.count)"),icon:"envelope",primary:game.readingLetters,identifier:"journal_mail") { game.readingLetters=true }
                }
            }
            if hasMail && game.readingLetters {
                ForEach(letters, id:\.day) { letter in
                    VStack(alignment:.leading,spacing:6) {
                        HStack(alignment:.firstTextBaseline) {
                            streetCaption(letter.title).font(calligraphy(22))
                            Spacer(minLength:5)
                            streetCaption("第\(nightWord(letter.day))轮").font(tabular(11)).foregroundStyle(StreetInk.accent)
                        }
                        streetCaption(letter.note).font(.system(size:13)).fixedSize(horizontal:false, vertical:true)
                        Label(streetCopy("取件地 · ","Collect at ")+streetText(letter.from),systemImage:"shippingbox")
                        Label(streetCopy("收件人 · ","For ")+streetText(letter.to),systemImage:"person")
                        streetCaption(letter.state+" · "+letter.cargoSize)
                            .font(tabular(12)).foregroundStyle(StreetInk.accent)
                        ForEach(entry.actions.filter { $0.id.hasPrefix("letter-") && $0.id.hasSuffix("-\(letter.day)") }) { action in
                            actionRow(action,symbol:action.id.hasPrefix("letter-get") ? "shippingbox" : "arrow.right")
                        }
                    }
                    .font(.system(size:12)).foregroundStyle(StreetInk.ink)
                    .accessibilityElement(children:.contain).accessibilityIdentifier("letter_\(letter.day)")
                    StreetRule()
                }
                if !receipts.isEmpty {
                    streetCaption(streetCopy("交货回执","Delivery receipts")).font(calligraphy(20)).foregroundStyle(StreetInk.accent)
                    ForEach(receipts, id:\.day) { receipt in
                        PanelRow(icon:"checkmark.seal",title:"第\(nightWord(receipt.day))轮",detail:receipt.text)
                            .accessibilityIdentifier("receipt_\(receipt.day)")
                    }
                }
            } else {
                works
            }
        }
    }

    private func actionRow(_ action: CampaignAction, symbol: String) -> some View {
        PanelRow(icon:symbol,title:action.label,detail:action.note,available:action.enabled) {
            game.campaignAction(action.id)
        }.accessibilityIdentifier("campaign_"+action.id)
    }

    private var works: some View {
        VStack(alignment:.leading,spacing:11) {
            HStack(alignment:.top,spacing:12) {
                Artwork(name:entry.art,focal:.trailing)
                    .frame(width:133,height:85).clipShape(FieldPlate(cut:6))
                VStack(alignment:.leading,spacing:5) {
                    streetCaption(entry.chapter).font(calligraphy(23)).foregroundStyle(StreetInk.accent)
                    streetCaption(entry.story).font(.system(size:12)).foregroundStyle(StreetInk.muted)
                        .fixedSize(horizontal:false,vertical:true)
                }
                Spacer(minLength:0)
            }
            streetCaption(entry.goal).font(.system(size:15,weight:.semibold))
            if !entry.lights.isEmpty {
                Label(streetText(entry.lights),systemImage:"lightbulb")
                    .font(.system(size:12,weight:.medium)).foregroundStyle(StreetInk.accent)
            }
            if game.status.continued == true, let ending = game.status.outcomeText, !ending.isEmpty {
                HStack(spacing:8) {
                    Artwork(name:game.status.victoryArtwork,focal:.trailing)
                        .frame(width:100,height:65).clipShape(FieldPlate(cut:5)).accessibilityHidden(true)
                    PanelRow(icon:"flag",title:ending,detail:game.status.outcomeStory ?? "",
                             tail:game.status.completedDay.map { streetText("第\(nightWord($0))轮") } ?? "")
                }
            }
            ForEach(entry.actions.filter { $0.group == "relay" }) { action in
                actionRow(action,symbol:"light.beacon.max")
            }
            if let plan=entry.relayPlan, !plan.isEmpty { Explanation(plan) }
            if let receipt=entry.relayReceipt, !receipt.isEmpty { Explanation(receipt) }
            let shifts = entry.actions.filter { $0.group == "shift" }
            if !shifts.isEmpty || entry.shiftReceipt?.isEmpty == false {
                streetCaption(streetCopy("门前木工班","Gate carpentry")).font(calligraphy(20)).foregroundStyle(StreetInk.accent)
                if !shifts.isEmpty {
                    streetCaption("每两小时用一份木料做一根撑木。在家可用备门箱，外出要自带木料。工班以 24 倍计时，可随时收工，最晚留到 18:00。")
                        .font(.system(size:12)).foregroundStyle(StreetInk.muted).fixedSize(horizontal:false, vertical:true)
                    ForEach(shifts) { action in actionRow(action,symbol:"hammer") }
                }
                if let receipt=entry.shiftReceipt, !receipt.isEmpty {
                    Label(receipt,systemImage:"checkmark.seal").font(.system(size:12)).fixedSize(horizontal:false, vertical:true)
                }
                StreetRule()
            }
            ForEach(entry.actions.filter { !$0.id.hasPrefix("letter-") && $0.group != "shift" && $0.group != "relay" }) { action in
                actionRow(action,symbol:action.group == "neighbors" ? "person.2" : action.group == "supply" ? "shippingbox" : "wrench.and.screwdriver")
            }
            if !entry.neighbors.isEmpty {
                StreetRule()
                ForEach(entry.neighbors, id:\.name) { neighbor in
                    HStack(alignment:.firstTextBaseline) {
                        streetCaption(neighbor.name).font(.system(size:13,weight:.semibold))
                        Spacer()
                        streetCaption(neighbor.state).font(.system(size:12)).foregroundStyle(StreetInk.muted)
                    }
                }
            }
        }
    }
}

private struct Explanation: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View {
        streetCaption(text).font(.system(size:13)).foregroundStyle(StreetInk.muted).lineSpacing(3)
            .fixedSize(horizontal:false,vertical:true)
    }
}

private struct SwitchRow: View {
    let icon: String
    let title: String
    let note: String
    @Binding var enabled: Bool

    var body: some View {
        Toggle(isOn:$enabled) {
            VStack(alignment:.leading,spacing:3) {
                Label(streetText(title),systemImage:icon).font(.system(size:14,weight:.semibold)).foregroundStyle(StreetInk.ink)
                streetCaption(note).font(.system(size:11)).foregroundStyle(StreetInk.muted)
            }
        }.tint(StreetInk.sage).padding(10).background(StreetInk.plate)
    }
}

private struct LocationPanel: View {
    let game: GameSession
    let place: LocationMenu
    @State private var name=""

    var body: some View {
        VStack(alignment:.leading,spacing:8) {
            let kind=place.base ? "当前基地 · 已收藏" : place.site != nil || place.indoors ? "标记建筑入口" : "地面位置"
            Explanation(place.area==place.title ? kind : place.area+" · "+kind)
            if place.site != nil {
                StreetButton(title:"进入建筑",icon:"door.left.hand.open",primary:true,identifier:"location_enter") { game.act("locationEnter") }
            }
            if !place.base {
                HStack(spacing:6) {
                    TextField(streetText(place.name),text:$name)
                        .textFieldStyle(.roundedBorder).font(.system(size:14))
                        .accessibilityLabel(streetText("标记名称")).accessibilityIdentifier("location_name").onSubmit(save)
                    Button(streetText(place.saved ? "改名" : "加标记"),action:save)
                        .font(.system(size:13,weight:.semibold)).padding(.horizontal,9).frame(minHeight:40)
                        .background(StreetInk.plate).overlay { Rectangle().strokeBorder(StreetInk.border) }
                        .buttonStyle(.plain).accessibilityIdentifier("location_save")
                }
            }
            StreetButton(title:place.site != nil || place.indoors ? "前往门口" : "沿路前往",
                         icon:"figure.walk",identifier:"location_walk") { game.act("locationWalk") }
        }
        .onAppear { if place.saved { name=place.name } }
    }

    private func save() { game.act("locationSave",name) }
}

private struct VehiclePanel: View {
    let game: GameSession
    let vehicle: VehicleInfo

    var body: some View {
        VStack(alignment:.leading,spacing:7) {
            HStack {
                Label(streetText("油箱 \(vehicle.oil) / \(vehicle.tank) L"),systemImage:"fuelpump.fill")
                Spacer()
                Label(streetText("车况 \(vehicle.condition) / 100"),systemImage:"wrench.and.screwdriver.fill")
            }.font(.system(size:14,weight:.semibold)).foregroundStyle(StreetInk.accent)
            HStack {
                Label(streetText("每 10 地图单位耗油 \(vehicle.rate) L"),systemImage:gameSymbol("consumption"))
                Spacer()
                Label(streetText("载货 \(vehicle.count) / \(vehicle.capacity)"),systemImage:"shippingbox")
            }.font(.system(size:12,weight:.medium)).foregroundStyle(StreetInk.accent)
            Explanation("\(vehicle.muffler ? "已装消音器" : "原装排气") · 常速车声传到 \(vehicle.noise.formatted()) 格")
            if vehicle.count>0 { Explanation(vehicle.cargo) }
            Explanation("随身汽油 \(vehicle.fuel) L · 备用电瓶 \(vehicle.battery) · 维修箱 \(vehicle.kits)" +
                        (vehicle.mufflers>0 ? " · 消音器 \(vehicle.mufflers)" : ""))
            if !vehicle.ready { Explanation("东街修车铺里有维修备件箱。") }
            if vehicle.driving {
                StreetButton(title:"停车下车",icon:"car.side.fill",primary:true,identifier:"vehicle_park") {
                    game.act("vehicle","park")
                }
            } else {
                LazyVGrid(columns:[GridItem(.flexible()),GridItem(.flexible())],spacing:5) {
                    ForEach(vehicle.actions) { action in
                        VStack(spacing:3) {
                            StreetButton(title:action.label,icon:gameSymbol(action.icon),primary:action.id=="board",
                                         identifier:"vehicle_"+action.id) { game.act("vehicle",action.id) }
                                .disabled(!action.blocked.isEmpty)
                            if !action.blocked.isEmpty {
                                streetCaption(action.blocked).font(.system(size:10)).foregroundStyle(StreetInk.muted)
                            }
                        }
                    }
                }
            }
        }.accessibilityIdentifier("vehicle_panel")
    }
}

private struct MapPanel: View {
    @ObservedObject var game: GameSession
    private enum Tab { case local, places, city }
    @State private var tab = Tab.city

    var body: some View {
        let d = game.detail
        VStack(alignment:.leading,spacing:7) {
            HStack(spacing:6) {
                StreetButton(title:"地图",icon:"map",primary:tab == .city,identifier:"map_city") { tab = .city }
                StreetButton(title:"附近",icon:"location",primary:tab == .local,identifier:"map_local") { tab = .local }
                StreetButton(title:"街上地点",icon:"signpost.right",primary:tab == .places,identifier:"map_destinations") { tab = .places }
            }
            if tab == .city, let atlas=game.cityAtlas, let route=game.navigation {
                CityMapPanel(game:game,atlas:atlas,route:route)
            } else if tab == .local {
                Explanation(game.status.tip)
                ForEach(d.nearby.filter { $0.empty != true }) { mark in
                    PanelRow(icon:mark.symbol,title:mark.title) { game.travel("object",mark.id) }
                        .accessibilityIdentifier("object_"+mark.id)
                }
            } else {
                if let event=d.event {
                    PanelRow(icon:event.symbol,title:event.title,detail:"今日行动") { game.travel("event",event.id) }
                        .accessibilityIdentifier("event_"+event.id)
                }
                if let drop=d.drop {
                    PanelRow(icon:drop.symbol,title:drop.title,detail:"互助台交货地点") { game.travel("event",drop.id) }
                        .accessibilityIdentifier("event_"+drop.id)
                }
                if let cache=d.cache, let seconds=cache.seconds {
                    PanelRow(icon:cache.symbol,title:cache.title,detail:"开箱需 \(seconds) 秒") { game.travel("event",cache.id) }
                        .accessibilityIdentifier("event_"+cache.id)
                }
                ForEach(d.names) { name in
                    PanelRow(icon:"house",title:name.name,
                             detail:d.base == name.id ? "你的据点" : "",available:d.current != name.id) { game.travel("visit",name.id) }
                        .accessibilityIdentifier("visit_"+name.id)
                }
                if !game.status.night {
                    PanelRow(icon:"square.stack.3d.up",title:"旧货场料架") { game.travel("block","yard-materials") }.accessibilityIdentifier("public_materials")
                    PanelRow(icon:"square.stack.3d.up",title:"西街木堆") { game.travel("block","pile-west") }.accessibilityIdentifier("public_west")
                    PanelRow(icon:"square.stack.3d.up",title:"河边木堆") { game.travel("block","pile-east") }.accessibilityIdentifier("public_east")
                    ForEach(d.neighbors) { person in
                        PanelRow(icon:"door.left.hand.open",title:person.room,detail:person.name+" · "+person.activity+" · \(person.tier) 级门") {
                            game.travel("block","side-"+person.id)
                        }.accessibilityIdentifier("side_"+person.id)
                    }
                }
            }
        }
    }
}

private struct CityMapPanel: View {
    let game: GameSession
    let atlas: CityAtlas
    let route: NavigationMap
    @State private var center: WorldPoint?
    @State private var zoom = 2.5
    @State private var chartSize = CGSize.zero
    @State private var frameZoom: Double?
    @State private var dragOrigin: WorldPoint?
    @State private var name = ""

    private let current = Color(red:0.475,green:0.788,blue:0.682)
    private let pinColor = Color(red:0.847,green:0.506,blue:0.388)
    private let homeColor = Color(red:0.859,green:0.678,blue:0.451)
    private let fuelColor = Color(red:0.804,green:0.580,blue:0.349)
    private let truckColor = Color(red:0.506,green:0.659,blue:0.733)
    private let depotColor = Color(red:0.620,green:0.675,blue:0.529)
    private let plots = [
        Color(red:0.208,green:0.294,blue:0.290), Color(red:0.294,green:0.275,blue:0.239),
        Color(red:0.278,green:0.251,blue:0.294), Color(red:0.220,green:0.282,blue:0.325),
        Color(red:0.188,green:0.282,blue:0.314),
    ]

    var body: some View {
        ViewThatFits(in:.horizontal) {
            HStack(alignment:.top,spacing:12) {
                chart.frame(minWidth:305,maxWidth:.infinity)
                inspector.frame(width:196)
            }
            VStack(alignment:.leading,spacing:8) {
                chart
                inspector
            }
        }
        .onAppear { name=route.selected.isCustomPin ? route.selected.name : "" }
    }

    private var chart: some View {
        GeometryReader { proxy in
            let tr = transform(proxy.size)
            ZStack(alignment:.topTrailing) {
                Canvas { context,size in
                    let area = CGRect(x:0,y:0,width:size.width,height:size.height)
                    context.fill(Path(area),with:.color(Color(uiColor:StreetInk.paper)))
                    drawRect(context,AtlasRect(x:atlas.x,y:atlas.y,w:atlas.w,h:atlas.h),tr,
                             Color(red:0.125,green:0.184,blue:0.216))
                    drawRect(context,atlas.river,tr,Color(red:0.153,green:0.243,blue:0.290))
                    for road in atlas.roads {
                        drawRect(context,road,tr,Color(red:0.322,green:0.380,blue:0.416))
                    }
                    for plot in atlas.plots { drawRect(context,plot,tr,plots[plot.zone ?? 0]) }
                    if let alternate=route.linenAlternate, let first=alternate.first {
                        var line=Path()
                        line.move(to:land(first,tr))
                        for p in alternate.dropFirst() { line.addLine(to:land(p,tr)) }
                        context.stroke(line,with:.color(route.selected.linenLane=="cut" ? current : StreetInk.ember),style:StrokeStyle(lineWidth:1.5,dash:[2,4]))
                    }
                    if route.preview.count>1 && (route.seconds ?? 0)>0 {
                        var path=Path()
                        for (i,p) in route.preview.enumerated() {
                            let at=land(p,tr)
                            if i==0 { path.move(to:at) } else { path.addLine(to:at) }
                        }
                        context.stroke(path,with:.color(StreetInk.base),style:StrokeStyle(lineWidth:5,lineCap:.round,lineJoin:.round))
                        context.stroke(path,with:.color(route.selected.linenLane=="cut" ? StreetInk.ember : current),style:StrokeStyle(lineWidth:2.4,lineCap:.round,lineJoin:.round,dash:[5,4]))
                    }
                    drawPin(context,land(route.home.point,tr),homeColor)
                    for pin in route.pins { drawPin(context,land(WorldPoint(x:pin.x,y:pin.y),tr),pinColor) }
                    for stop in route.patrol ?? [] { drawPin(context,land(WorldPoint(x:stop.x,y:stop.y),tr),StreetInk.accent) }
                    for stop in route.stations {
                        let p=land(WorldPoint(x:stop.x,y:stop.y),tr)
                        drawService(context,p,stop.available ? fuelColor : StreetInk.muted)
                    }
                    for depot in route.depots {
                        let p=land(WorldPoint(x:depot.x,y:depot.y),tr)
                        let sign=Path(CGRect(x:p.x-3.5,y:p.y-7.5,width:7,height:7))
                        context.fill(sign,with:.color(depot.count>0 ? depotColor : StreetInk.muted))
                        context.stroke(sign,with:.color(.white),lineWidth:1)
                    }
                    if let spot=route.alleyTinSpot {
                        let at=land(spot,tr)
                        context.draw(Text(Image(systemName:gameSymbol("tin"))).font(.system(size:12,weight:.bold))
                            .foregroundColor(StreetInk.ember),at:CGPoint(x:at.x,y:at.y-4))
                    }
                    for car in route.vehicles {
                        drawService(context,land(WorldPoint(x:car.x,y:car.y),tr),truckColor)
                    }
                    for work in route.works ?? [] {
                        let at=land(WorldPoint(x:work.x,y:work.y),tr)
                        let sign=Path(roundedRect:CGRect(x:at.x-7,y:at.y-11,width:14,height:14),cornerRadius:3)
                        context.fill(sign,with:.color(work.online ? StreetInk.accent : StreetInk.plate))
                        context.stroke(sign,with:.color(StreetInk.accent),lineWidth:1.2)
                        context.draw(Text(Image(systemName:work.symbol)).font(.system(size:8,weight:.bold))
                            .foregroundColor(work.online ? .white : StreetInk.accent),at:CGPoint(x:at.x,y:at.y-4))
                    }
                    let player=land(route.position.point,tr)
                    let dot=Path(ellipseIn:CGRect(x:player.x-5,y:player.y-5,width:10,height:10))
                    context.fill(dot,with:.color(current))
                    context.stroke(dot,with:.color(.white),lineWidth:1.5)
                    if route.selected.id != nil || (route.seconds ?? 0)>0 {
                        let target=land(route.selected.point,tr)
                        context.stroke(Path(ellipseIn:CGRect(x:target.x-10,y:target.y-10,width:20,height:20)),
                                       with:.color(pinColor),lineWidth:1.8)
                    }
                }
                .contentShape(Rectangle())
                .gesture(DragGesture(minimumDistance:6)
                    .onChanged { value in
                        if dragOrigin==nil {
                            dragOrigin=tr.center
                            frameZoom=nil
                        }
                        guard let origin=dragOrigin else { return }
                        center=WorldPoint(x:origin.x-value.translation.width/tr.scale,y:origin.y-value.translation.height/tr.scale)
                    }.onEnded { _ in
                        center=transform(proxy.size).center
                        dragOrigin=nil
                    })
                .simultaneousGesture(SpatialTapGesture().onEnded { tap in
                    select(["x":(tap.location.x-tr.x)/tr.scale,"y":(tap.location.y-tr.y)/tr.scale],
                           centerOnSelection:false,scale:tr.scale)
                })
                .accessibilityLabel(streetText("城市路网、当前位置和标记"))
                .accessibilityIdentifier("city_atlas")
                controls.padding(6)
            }
            .overlay(alignment:.topLeading) {
                streetCaption("↑ 北").font(.system(size:10,weight:.semibold)).padding(5)
                    .background(StreetInk.plate).padding(6).allowsHitTesting(false)
            }
            .overlay(alignment:.bottomLeading) {
                HStack(spacing:7) {
                    Label(streetText("当前位置"),systemImage:"circle.fill").foregroundStyle(current)
                    Label(streetText("据点"),systemImage:"diamond.fill").foregroundStyle(homeColor)
                    Label(streetText("标记"),systemImage:"diamond.fill").foregroundStyle(pinColor)
                    Label(streetText("油站"),systemImage:"circle.fill").foregroundStyle(fuelColor)
                    Label(streetText("载具"),systemImage:"circle.fill").foregroundStyle(truckColor)
                    Label(streetText("货仓"),systemImage:"square.fill").foregroundStyle(depotColor)
                }
                .font(.system(size:9,weight:.medium)).padding(5).background(StreetInk.plate)
                .padding(6).allowsHitTesting(false)
            }
            .clipped()
            .overlay { Rectangle().strokeBorder(StreetInk.border).allowsHitTesting(false) }
            .onAppear {
                chartSize=proxy.size
                if center==nil { frameSelection(route,maxZoom:zoom,size:proxy.size) }
            }
            .onChange(of:proxy.size) { _, size in
                chartSize=size
                if let frameZoom { frameSelection(route,maxZoom:frameZoom,size:size) }
            }
        }.frame(height:213)
    }

    private var controls: some View {
        HStack(spacing:3) {
            tool("定位","location","map_locate") { select("here") }
            tool("据点","house","map_home") { select("home") }
            tool("全城","map","map_fit") {
                frameZoom=nil
                zoom=1
                center=WorldPoint(x:atlas.x+atlas.w/2,y:atlas.y+atlas.h/2)
            }
            tool("缩小","minus","map_smaller",iconOnly:true) {
                frameZoom=nil
                zoom=max(0.6,zoom/1.45)
            }
            tool("放大","plus","map_larger",iconOnly:true) {
                frameZoom=nil
                zoom=min(8,zoom*1.45)
            }
        }
    }

    private func tool(_ title: String, _ symbol: String, _ id: String, iconOnly: Bool=false,
                      action: @escaping () -> Void) -> some View {
        Button(action:action) {
            HStack(spacing:3) {
                Image(systemName:symbol)
                if !iconOnly { streetCaption(title) }
            }.font(.system(size:10,weight:.semibold))
                .padding(.horizontal,6).frame(minWidth:34,minHeight:35)
                .background(StreetInk.plate)
                .overlay { Rectangle().strokeBorder(StreetInk.border) }
        }.buttonStyle(.plain).accessibilityLabel(streetText(title)).accessibilityIdentifier(id)
    }

    private var inspector: some View {
        VStack(alignment:.leading,spacing:5) {
            streetCaption(route.selected.name).font(calligraphy(18)).lineLimit(2)
                .accessibilityIdentifier("map_selection")
            if route.selected.blocked != true {
                HStack(alignment:.top,spacing:5) {
                    streetCaption(routeLabel).font(.system(size:11)).foregroundStyle(StreetInk.muted)
                        .accessibilityIdentifier("map_eta")
                    if route.bounds != nil {
                        Spacer(minLength:0)
                        Button(streetText("看全路线")) { frameSelection(route,maxZoom:4,size:chartSize) }
                            .font(.system(size:11,weight:.semibold)).fixedSize()
                            .padding(4).background(StreetInk.plate)
                            .overlay { Rectangle().strokeBorder(StreetInk.border) }
                            .buttonStyle(.plain).accessibilityIdentifier("map_route")
                    }
                }
                if let choices=route.linenOptions {
                    ForEach(choices) { option in
                        PanelRow(icon:gameSymbol(option.id=="cut" ? "shoeCovers" : "lamp"),title:option.name,
                                 detail:option.id=="cut" ? "贴着休眠感染者经过。" : "沿外街绕开巷口。",
                                 tail:"\(option.seconds) "+streetCopy("秒","s")) { select("linen-"+option.id) }
                            .accessibilityAddTraits(option.active ? .isSelected : [])
                            .overlay(alignment:.leading) { if option.active { Rectangle().fill(StreetInk.accent).frame(width:3) } }
                    }
                    if let cover=route.linenCover { streetCaption(cover).font(.system(size:11)) }
                    if route.canWear==true && route.selected.linenLane=="cut" {
                        StreetButton(title:"穿上静步鞋套",icon:gameSymbol("shoeCovers")) { game.mapAction("wearCovers") }
                    }
                    if let hint=route.tinHint { streetCaption(hint).font(.system(size:11)) }
                    if (route.alleyTins ?? 0)>0 {
                        StreetButton(title:"前往投罐点",icon:gameSymbol("tin")) { game.dismiss(); game.act("mapAlleyTin") }
                    }
                }
                if !route.duskMessage.isEmpty {
                    streetCaption(route.duskMessage).font(.system(size:11,weight:.medium))
                        .foregroundStyle(StreetInk.hazard).accessibilityIdentifier("map_dusk")
                }
                if !route.fuelMessage.isEmpty {
                    streetCaption(route.fuelMessage).font(.system(size:11)).foregroundStyle(StreetInk.accent)
                        .accessibilityIdentifier("map_fuel_forecast")
                }
                if !route.depotMessage.isEmpty {
                    streetCaption(route.depotMessage).font(.system(size:11)).foregroundStyle(StreetInk.accent)
                        .accessibilityIdentifier("map_depot_forecast")
                }
                if !route.homeAction.isEmpty {
                    StreetButton(title:route.homeAction,icon:"house",primary:true,identifier:"map_return") {
                        game.dismiss()
                        game.act("home")
                    }
                }
                let canWalk=route.seconds != nil && (route.seconds != 0 || route.indoors)
                if route.homeAction.isEmpty || canWalk {
                    StreetButton(title:route.homeAction.isEmpty ? "沿路前往" : "前往门口",
                                 icon:"figure.walk",primary:route.homeAction.isEmpty,identifier:"map_go") { game.startNavigation() }
                        .disabled(!canWalk)
                }
                if !route.selected.isBase {
                    HStack(spacing:5) {
                        TextField(streetText("标记名称"),text:$name)
                            .font(.system(size:12)).textFieldStyle(.roundedBorder)
                            .accessibilityIdentifier("map_name")
                            .onSubmit(save)
                        Button(streetText(route.selected.isCustomPin ? "改名" : "加标记"),action:save)
                            .font(.system(size:12,weight:.semibold)).padding(7)
                            .background(StreetInk.plate).overlay { Rectangle().strokeBorder(StreetInk.border) }
                            .buttonStyle(.plain).accessibilityIdentifier("map_save")
                    }
                }
            }
            if route.selected.isCustomPin || !route.active.isEmpty {
                HStack(spacing:8) {
                    if route.selected.isCustomPin {
                        Button(streetText("移除"),role:.destructive) { game.mapAction("mapRemove"); name="" }
                            .accessibilityIdentifier("map_remove")
                    }
                    if !route.active.isEmpty {
                        Button(streetText("停止导航")) { game.mapAction("mapStop") }.accessibilityIdentifier("map_stop")
                    }
                }
                .font(.system(size:10,weight:.medium))
            }
            if !route.message.isEmpty {
                streetCaption(route.message).font(.system(size:11)).foregroundStyle(StreetInk.ember)
            }
            StreetRule(tint:StreetInk.border)
            streetCaption("收藏地点").font(.system(size:11,weight:.bold))
            Button { select("home") } label: {
                HStack(spacing:4) {
                    Label(streetText(route.baseName),systemImage:"house.fill").lineLimit(1)
                    Spacer(minLength:3)
                    streetCaption("当前基地").font(.system(size:9)).foregroundStyle(StreetInk.muted)
                }.font(.system(size:11,weight:.medium)).padding(6)
                    .background(route.selected.isBase ? homeColor.opacity(0.16) : StreetInk.plate)
            }.buttonStyle(.plain).accessibilityIdentifier("map_favorite_base")
            if !route.pins.isEmpty {
                ScrollView {
                    VStack(alignment:.leading,spacing:3) {
                        ForEach(route.pins) { pin in
                            Button { select(pin.id) } label: {
                                Label(pin.name,systemImage:"flag.fill").font(.system(size:11,weight:.medium)).lineLimit(1)
                                    .frame(maxWidth:.infinity,alignment:.leading).padding(6)
                                    .background(route.selected.id==pin.id ? pinColor.opacity(0.15) : StreetInk.plate)
                            }.buttonStyle(.plain).accessibilityIdentifier("map_"+pin.id)
                        }
                    }
                }.frame(maxHeight:56)
            }
            if let stops=route.patrol, !stops.isEmpty {
                StreetRule(tint:StreetInk.border)
                streetCaption("夜巡交接图").font(.system(size:12,weight:.bold))
                streetCaption(game.detail.patrol?.medicalTaken==true && game.detail.patrol?.satchel==true ? "两处应急柜已开启" : "每个应急柜需一枚熔芯。沿图走到门口，用手灯找后室。").font(.system(size:11))
                ForEach(stops) { stop in
                    PanelRow(icon:gameSymbol(stop.icon),title:stop.name,detail:stop.address+"\n"+stop.detail) { select(stop.id) }
                }
            } else if game.detail.patrol?.chart==true {
                streetCaption("两处应急柜已开启，街区的布草车也都搜过了。").font(.system(size:11))
            }
            if let works=route.works, !works.isEmpty {
                StreetRule(tint:StreetInk.border)
                streetCaption(streetCopy("公共设施","Public works")).font(.system(size:11,weight:.bold))
                ForEach(works) { work in
                    Button { select(work.id) } label: {
                        HStack(spacing:4) {
                            Label(streetText(work.name),systemImage:work.symbol)
                            Spacer(minLength:3)
                            Image(systemName:work.online ? "checkmark.circle.fill" : "wrench").foregroundStyle(StreetInk.accent)
                        }.font(.system(size:11,weight:.medium)).padding(5).background(StreetInk.plate)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(work.name+" · "+streetCopy(work.online ? "已恢复" : "待修复",work.online ? "Online" : "Needs repair"))
                    .accessibilityIdentifier("map_"+work.id)
                }
            }
            transportStops
        }.foregroundStyle(StreetInk.ink)
    }

    private var transportStops: some View {
        let close=route.stations.sorted { a,b in
            hypot(a.x-route.position.x,a.y-route.position.y)<hypot(b.x-route.position.x,b.y-route.position.y)
        }.prefix(2)
        let depot=route.depots.filter { $0.count>0 }.min { a,b in
            hypot(a.x-route.position.x,a.y-route.position.y)<hypot(b.x-route.position.x,b.y-route.position.y)
        }
        return VStack(alignment:.leading,spacing:4) {
            StreetRule(tint:StreetInk.border)
            streetCaption("附近货仓").font(.system(size:11,weight:.bold))
            if let depot {
                Button { select(depot.id) } label: {
                    HStack(spacing:4) {
                        Label(streetText(depot.name),systemImage:"shippingbox.fill").lineLimit(1)
                        Spacer(minLength:3)
                        streetCaption("\(depot.count) 件").foregroundStyle(StreetInk.muted)
                    }.padding(5).background(StreetInk.plate)
                }.buttonStyle(.plain).accessibilityIdentifier("map_depot_nearest")
            } else {
                streetCaption("已取完").foregroundStyle(StreetInk.muted)
            }
            streetCaption("载具").font(.system(size:11,weight:.bold))
            ForEach(route.vehicles) { car in
                Button { select(car.id) } label: {
                    HStack(spacing:4) {
                        Label(streetText(car.name),systemImage:gameSymbol(car.id))
                        Spacer(minLength:3)
                        streetCaption("\(car.oil) L · \(car.count)/\(car.capacity)").foregroundStyle(StreetInk.muted)
                    }.padding(5).background(StreetInk.plate)
                }.buttonStyle(.plain).accessibilityIdentifier("map_"+car.id)
            }
            streetCaption("附近加油站").font(.system(size:11,weight:.bold))
            ForEach(Array(close)) { stop in
                Button { select(stop.id) } label: {
                    HStack(spacing:4) {
                        Label(streetText(stop.name),systemImage:"fuelpump.fill").lineLimit(1)
                        Spacer(minLength:3)
                        streetCaption(stop.available ? stop.stock+" L" : "已空").foregroundStyle(StreetInk.muted)
                    }.padding(5).background(StreetInk.plate)
                }.buttonStyle(.plain).accessibilityIdentifier("map_"+stop.id)
            }
        }.font(.system(size:11,weight:.medium))
    }

    private var routeLabel: String {
        let mode=route.driving ? (route.driveShort ? "驾车转步行约 " : "驾车约 ") : route.pushing ? "推车约 " : "步行约 "
        let timing = route.seconds.map { $0==0 ? "当前位置" : mode+String($0)+" 秒" } ?? "无法步行到达"
        return (route.selected.area==route.selected.name ? "" : route.selected.area+" · ") +
            timing + (route.indoors && (route.seconds ?? 0)>0 ? " · 先出门" : "")
    }

    private func save() {
        game.mapAction("mapPin",name)
        name=game.navigation?.selected.name ?? name
    }

    private func select(_ value: Any, centerOnSelection: Bool=true, scale: Double?=nil) {
        game.mapAction("mapSelect",value,scale ?? 0)
        guard let updated=game.navigation else { return }
        name=updated.selected.isCustomPin ? updated.selected.name : ""
        if centerOnSelection { frameSelection(updated,maxZoom:max(2.5,zoom),size:chartSize) }
        else { frameZoom=nil }
    }

    private func baseScale(_ size: CGSize) -> Double {
        max(0.05,min((size.width-18)/atlas.w,(size.height-18)/atlas.h))
    }

    private func frameSelection(_ map: NavigationMap, maxZoom: Double, size: CGSize) {
        guard let box=map.bounds, size.width>0, size.height>0 else {
            frameZoom=nil
            center=map.selected.point
            zoom=maxZoom
            return
        }
        frameZoom=maxZoom
        let fits=min((size.width-48)/max(1,box.w),(size.height-68)/max(1,box.h))
        zoom=max(0.6,min(maxZoom,fits/baseScale(size)))
        center=WorldPoint(x:box.x+box.w/2,y:box.y+box.h/2)
    }

    private struct ChartTransform {
        let x: Double
        let y: Double
        let scale: Double
        let center: WorldPoint
    }

    private func transform(_ size: CGSize) -> ChartTransform {
        let scale=baseScale(size)*zoom
        let focus=center ?? route.selected.point
        func clamp(_ n: Double, _ start: Double, _ length: Double, _ span: Double) -> Double {
            let half=span/(scale*2)
            let edge=max(0,half-15/scale)
            return edge*2>=length ? start+length/2 : min(start+length-edge,max(start+edge,n))
        }
        let p=WorldPoint(x:clamp(focus.x,atlas.x,atlas.w,size.width),y:clamp(focus.y,atlas.y,atlas.h,size.height))
        return ChartTransform(x:size.width/2-p.x*scale,y:size.height/2-p.y*scale,scale:scale,center:p)
    }

    private func land(_ p: WorldPoint, _ tr: ChartTransform) -> CGPoint {
        CGPoint(x:tr.x+p.x*tr.scale,y:tr.y+p.y*tr.scale)
    }

    private func drawRect(_ context: GraphicsContext, _ rect: AtlasRect, _ tr: ChartTransform, _ color: Color) {
        let p=land(WorldPoint(x:rect.x,y:rect.y),tr)
        context.fill(Path(CGRect(x:p.x,y:p.y,width:rect.w*tr.scale,height:rect.h*tr.scale)),with:.color(color))
    }

    private func drawPin(_ context: GraphicsContext, _ p: CGPoint, _ color: Color) {
        var path=Path()
        path.move(to:CGPoint(x:p.x,y:p.y+2))
        path.addLine(to:CGPoint(x:p.x-5,y:p.y-4))
        path.addLine(to:CGPoint(x:p.x,y:p.y-10))
        path.addLine(to:CGPoint(x:p.x+5,y:p.y-4))
        path.closeSubpath()
        context.fill(path,with:.color(color))
        context.stroke(path,with:.color(.white),lineWidth:1.3)
    }

    private func drawService(_ context: GraphicsContext, _ p: CGPoint, _ color: Color) {
        let dot=Path(ellipseIn:CGRect(x:p.x-4.3,y:p.y-8.3,width:8.6,height:8.6))
        context.fill(dot,with:.color(color))
        context.stroke(dot,with:.color(.white),lineWidth:1.2)
    }
}

private struct WorkshopPanel: View {
    @ObservedObject var game: GameSession
    @State private var selected = "quick"
    @State private var tier = 1

    var body: some View {
        let d = game.detail
        VStack(alignment:.leading,spacing:8) {
            HStack {
                streetCaption(game.status.base).font(.system(size:13,weight:.semibold)).foregroundStyle(StreetInk.ink)
                Spacer()
                streetCaption("制作队列  \(d.jobs.count) / 3").font(tabular(11)).foregroundStyle(StreetInk.accent)
            }.padding(.horizontal,2)
            if !game.status.baseNear {
                StreetButton(title:"先回据点",icon:"house",identifier:"workshop_home") { game.dismiss(); game.act("home") }
            }
            if !d.jobs.isEmpty {
                HStack(spacing:4) {
                    ForEach(Array(d.jobs.enumerated()),id:\.offset) { _, job in
                        VStack(alignment:.leading,spacing:4) {
                            streetCaption(job.name).font(.system(size:11,weight:.semibold)).lineLimit(1)
                            Meter(current:job.duration-job.left,total:job.duration,color:StreetInk.ember)
                        }.padding(7).frame(maxWidth:.infinity).background(StreetInk.plate)
                    }
                }
            }
            SupplyStrip(counts:d.stock)
            ScrollView(.horizontal) {
                HStack(spacing:4) {
                    tab("基础制作", id:"quick", icon:"hammer", level:0)
                    tab("载具", id:"vehicles", icon:"car.side", level:0)
                    ForEach(d.equipment) { item in
                        tab(item.name,id:item.id,icon:gameSymbol(item.icon),level:item.level)
                    }
                }.padding(.bottom,3)
            }.scrollIndicators(.hidden)
            if selected == "quick" || selected == "vehicles" {
                ForEach(d.recipes.filter { $0.vehicle == (selected == "vehicles") }) { r in
                    PanelRow(icon:gameSymbol(r.icon),title:r.name,
                             detail:"\(r.cost) · \(r.duration) 秒\n\(r.desc)",available:!r.blocked) { game.act("craft",r.id) }
                        .accessibilityIdentifier("craft_"+r.id)
                }
                StreetButton(title:"领取做好的装备",icon:"hands.sparkles",identifier:"collect_equipment") { game.act("collect") }
                    .disabled(!game.status.baseNear)
            } else if let f=d.equipment.first(where:{$0.id==selected}), let item=f.items.first(where:{$0.tier==tier}) {
                HStack(spacing:5) {
                    ForEach(f.items) { grade in
                        StreetButton(title:"\(grade.tier) 级",primary:tier==grade.tier,identifier:"grade_\(grade.tier)") { tier=grade.tier }
                    }
                }
                HStack(alignment:.center,spacing:10) {
                    ItemPicture(family:f.id,tier:item.tier,fallback:gameSymbol(f.icon))
                        .frame(width:75,height:64)
                        .background(FieldPlate(cut:6).fill(StreetInk.plate))
                        .overlay { FieldPlate(cut:6).strokeBorder(StreetInk.border) }
                    VStack(alignment:.leading,spacing:4) {
                        streetCaption(item.name).font(calligraphy(21)).foregroundStyle(StreetInk.ink)
                        Explanation(item.effect)
                        streetCaption(item.cost+"  ·  \(item.seconds) 秒").font(.system(size:11)).foregroundStyle(StreetInk.accent)
                        if !item.blocked.isEmpty { streetCaption(item.blocked).font(.system(size:11,weight:.medium)).foregroundStyle(StreetInk.ember) }
                    }
                    Spacer(minLength:0)
                }
                StreetButton(title:"排入制作队列",icon:"hammer",primary:true,identifier:"queue_"+f.id) { game.act("upgrade",f.id,item.tier) }
                    .disabled(!item.blocked.isEmpty)
                if f.id == "bow" || f.id == "club" {
                    StreetButton(title:"领取做好的装备",icon:"hands.sparkles",identifier:"collect_equipment") { game.act("collect") }
                        .disabled(!game.status.baseNear)
                }
            }
        }
    }

    private func tab(_ name: String,id: String,icon: String,level: Int) -> some View {
        Button {
            selected=id
            tier=min(5,max(1,level+1))
        } label: {
            VStack(spacing:3) {
                Image(systemName:icon).font(.system(size:14,weight:.semibold))
                streetCaption(name).font(.system(size:11,weight:.semibold)).lineLimit(1)
            }
            .padding(.horizontal,9).frame(minWidth:58,minHeight:45)
        }
        .buttonStyle(StencilledButton(primary:selected==id))
        .accessibilityIdentifier("family_"+id)
    }
}

private struct SupplyStrip: View {
    let counts: [String:Int]
    var body: some View {
        HStack(spacing:4) {
            ForEach(MaterialKind.all) { item in
                VStack(spacing:4) {
                    HStack(spacing:4) {
                        Image(systemName:gameSymbol(item.id)).font(.system(size:11))
                        streetCaption(String(counts[item.id] ?? 0)).font(tabular(13))
                    }.foregroundStyle(StreetInk.accent)
                    streetCaption(item.name).font(.system(size:10)).foregroundStyle(StreetInk.muted)
                }
                .padding(.vertical,5)
                .frame(maxWidth:.infinity)
                .background(StreetInk.plate)
                .accessibilityElement(children:.ignore)
                .accessibilityLabel(streetText(item.name+" \(counts[item.id] ?? 0) 份"))
            }
        }
    }
}

private struct ItemPicture: View {
    let family: String
    let tier: Int
    let fallback: String
    var body: some View {
        if let image=UIImage(named:"grade-\(family)-\(tier)") {
            Image(uiImage:image).resizable().scaledToFit().padding(2).accessibilityHidden(true)
        } else {
            Image(systemName:fallback).font(.system(size:25)).foregroundStyle(StreetInk.accent).accessibilityHidden(true)
        }
    }
}

private struct ProvisionsPanel: View {
    @ObservedObject var game: GameSession
    let supply: BodySupplies

    var body: some View {
        VStack(alignment:.leading,spacing:6) {
            PanelRow(icon:gameSymbol("fitness"), title:"身体素质 \(supply.fitness) · 体力 \(game.status.life)/100",
                     detail:"饱食 \(supply.satiety) · 水分 \(supply.hydration)")
            PanelRow(icon:"fork.knife",title:"膳食种类 \(supply.diet.count)/3 · 据点静养 +\(supply.rate) 体力/分钟",
                     detail:supply.diet.isEmpty ? "最近未进食" : supply.diet.joined(separator:" / "))
            PanelRow(icon:gameSymbol("mutation"),title:"变异 \(supply.mutation)"+(supply.exposure>supply.mutation ? " → \(supply.exposure)" : ""),
                     detail:"搜寻时在据点站定可恢复体力。饱食、饮水和搭配饮食有助恢复，变异越高恢复越慢。")
            if supply.exposure>0, let dose=supply.tools.first(where: { $0.id=="inject" }) { provision(dose) }
            streetCaption("随身饮食").font(.headline)
            if supply.lots.isEmpty { streetCaption("背包里没有食物和水。").font(.caption) }
            ForEach(supply.lots) { item in provision(item) }
            streetCaption("面包坊找谷物，配餐柜找蛋白质，杂货店找果蔬。").font(.caption)
            streetCaption("处理与护理").font(.headline)
            ForEach(supply.tools.filter { supply.exposure==0 || $0.id != "inject" }) { item in provision(item) }
        }
    }

    private func provision(_ item: ProvisionRow) -> some View {
        PanelRow(icon:gameSymbol(item.icon),title:item.name,detail:item.detail,available:item.enabled) {
            game.useProvision(item.id)
        }.accessibilityIdentifier("provision_"+item.id)
    }
}

private struct BagPanel: View {
    @ObservedObject var game: GameSession

    var body: some View {
        let d = game.detail, s = game.status
        VStack(alignment:.leading,spacing:7) {
            SupplyStrip(counts:s.bag)
            if let body=d.survival {
                PanelRow(icon:gameSymbol("fitness"),title:"身体与补给",detail:"饱食 \(body.satiety) · 水分 \(body.hydration) · 变异 \(body.mutation)") {
                    game.show(.body,nested:true)
                }
            }
            if let p=d.patrol {
                PanelRow(icon:gameSymbol("patrolMap"),title:"夜巡交接图",
                         detail:p.atLinenFork==true ? "洗衣店 · 选择步行路线" : p.chart ? (p.medicalTaken && p.satchel ? "查找替换鞋套" : "查看巡检地点") : "旧公寓门厅 · 值班桌") {
                    if p.chart {
                        game.show(.places)
                        if p.atLinenFork==true { game.mapAction("mapSelect","patrol:linen") }
                    } else { game.travel("visit","home") }
                }
                if p.chart { PanelRow(icon:gameSymbol("fuse"),title:"陶瓷熔芯",tail:"×\(p.fuses)") }
                if p.satchel { PanelRow(icon:gameSymbol("satchel"),title:"信差挎包",detail:"徒步门料容量升至 4 件") }
                if p.medicalTaken {
                    PanelRow(icon:gameSymbol("shoeCovers"),title:p.quietLeft>0 ? "静步余程 \(p.quietLeft) 格" : "穿上静步鞋套",
                             detail:"每双可步行 40 格。洗衣店布草车有替换鞋套。",tail:"×\(p.covers)",available:p.canWear) { game.act("wearCovers") }
                }
            }
            if !s.part.isEmpty {
                PanelRow(icon:"wrench.adjustable",title:streetCopy("检修物资","Workshop supplies"),detail:s.part)
                    .accessibilityIdentifier("inventory_part")
            }
            ForEach((d.campaign?.letters ?? []).filter { $0.carrier == "pack" }, id:\.day) { letter in
                PanelRow(icon:"envelope",title:letter.title,detail:streetCopy("收件人 · ","For ")+letter.to+" · "+letter.cargoSize)
                    .accessibilityIdentifier("inventory_parcel_\(letter.day)")
            }
            if s.timber>0 { PanelRow(icon:"shippingbox",title:"手上货物",detail:"撑木 ×\(s.timber)") }
            if let vehicle=d.vehicle {
                PanelRow(icon:"fuelpump.fill",title:"随身汽油 \(vehicle.fuel) L",
                         detail:"备用电瓶 \(vehicle.battery) · 便携维修箱 \(vehicle.kits)")
                if vehicle.mufflers>0 {
                    PanelRow(icon:gameSymbol("muffler"),title:"改装消音器 ×\(vehicle.mufflers)",
                             detail:"停在修车铺或修理厂门外后安装")
                }
            }
            ForEach(d.vehicles) { car in
                PanelRow(icon:gameSymbol(car.id),title:car.name,
                         detail:"油箱 \(car.oil) L · 载货 \(car.count)/\(car.capacity)"+(car.count > 0 ? car.cargo.map { " · "+$0 } ?? "" : "")) {
                    game.travel("findVehicle",car.id)
                }.accessibilityIdentifier("find_"+car.id)
            }
            PanelRow(icon:"house",title:"\(s.base)仓库",detail:"撑木 \(d.crate) 根 · 护板可挡 \(d.panels) 次")
            if s.baseNear {
                HStack(spacing:6) {
                    StreetButton(title:"门料放入仓库",icon:"shippingbox") { game.act("stash",true) }
                    StreetButton(title:"取出仓内门料",icon:"shippingbox") { game.act("stash",false) }
                }
            }
            if let cart=d.cart {
                PanelRow(icon:"cart",title:cart.pushing ? "正在推手推车" : "手推车停在街上",detail:cart.load) {
                    if cart.pushing { game.act("park") } else { game.travel("block","handcart") }
                }
            }
            HStack(spacing:5) {
                StreetButton(title:"吃罐头",icon:"fork.knife") { game.act("heal",true) }
                    .disabled((s.bag["food"] ?? 0)==0 || (s.life>=100 && (d.survival?.satiety ?? 100)>=99 && d.survival?.diet.contains("蛋白质")==true))
                StreetButton(title:"用急救包 ×\(d.kits)",icon:"cross.case") { game.act("heal",false) }
                    .disabled(s.life>=100 || d.kits==0 || !s.baseNear)
            }
            ForEach(Array(s.wraps.enumerated()).filter{$0.element>0},id:\.offset) { index,count in
                PanelRow(icon:"bandage",title:d.equipment.first(where:{$0.id=="wrap"})?.items[index].name ?? "绷带",
                         detail:"\(index+1) 级 · \(count) 份",available:s.life<100) { game.act("wrap",index+1) }
            }
            if d.canRadio {
                PanelRow(icon:"dot.radiowaves.left.and.right",title:"听互助台") { game.dismiss(); game.act("radio") }
            }
            if s.recruited {
                let on = d.lanDuty != nil
                PanelRow(icon:"person.fill",title:on ? "让阿岚交班" : "请阿岚看仓",detail:on ? "她会带报酬回诊所" : "她抵达门口后能拦住翻仓者",available:d.canAssign) { game.act("duty",!on) }
                    .accessibilityIdentifier("guard_duty")
                if on {
                    ForEach(d.pay) { item in
                        PanelRow(icon:gameSymbol(item.id == "timber" ? "wood" : item.id),title:"给阿岚\(item.name) ×1",
                                 detail:item.blocked,available:item.blocked.isEmpty) { game.act("pay",item.id) }
                    }
                }
            }
        }
    }
}

private struct MaterialsPanel: View {
    @ObservedObject var game: GameSession

    var body: some View {
        if let p=game.detail.materials {
            let selected=p.selected.values.reduce(0,+)
            VStack(alignment:.leading,spacing:7) {
                Explanation(p.title+"  ·  已选 \(selected) / \(p.capacity) 件")
                Explanation(p.note)
                if !p.danger.isEmpty {
                    Label(streetText(p.danger),systemImage:"exclamationmark.triangle.fill")
                        .font(.system(size:12,weight:.semibold)).foregroundStyle(StreetInk.hazard)
                        .accessibilityIdentifier("depot_danger")
                }
                ForEach(MaterialKind.all.filter { ["wood","metal","parts"].contains($0.id) }) { item in
                    let owned=p.selected[item.id] ?? 0
                    let available=p.stock[item.id] ?? 0
                    HStack(spacing:8) {
                        Image(systemName:gameSymbol(item.id)).foregroundStyle(StreetInk.accent)
                        streetCaption(item.name).font(.system(size:14,weight:.medium))
                        streetCaption("余 \(available)").font(tabular(12)).foregroundStyle(StreetInk.muted)
                        Spacer()
                        StreetButton(title:"−") { game.act("pick",item.id,-1) }.frame(width:45).disabled(owned<1)
                        streetCaption(String(owned)).font(tabular(16)).frame(width:22)
                        StreetButton(title:"+") { game.act("pick",item.id,1) }.frame(width:45).disabled(selected>=p.capacity || owned>=available)
                    }.padding(.leading,8).background(StreetInk.plate)
                }
                HStack(spacing:6) {
                    if p.fill {
                        StreetButton(title:"装满",identifier:"fill_materials") { game.act("fillMaterials") }
                            .disabled(selected>=min(p.capacity,p.stock.values.reduce(0,+)))
                    }
                    StreetButton(title:p.confirm,icon:p.satchel==true ? gameSymbol("satchel") : p.confirm=="装入货舱" ? "shippingbox" : "backpack",primary:true,
                                 identifier:"pack_materials") { game.act("pack") }
                        .disabled(selected==0)
                }
            }
        }
    }
}

private struct RecordsPanel: View {
    @ObservedObject var game: GameSession
    @State private var chosen = 0

    var body: some View {
        let d=game.detail
        VStack(alignment:.leading,spacing:8) {
            ScrollViewReader { reader in
                ScrollView(.horizontal,showsIndicators:false) {
                    HStack(spacing:5) {
                        StreetButton(title:"住户动向",primary:chosen==0,identifier:"record_current") { chosen=0 }
                        ForEach(d.watch) { watch in
                            StreetButton(title:"第\(nightWord(watch.day))轮",primary:chosen==watch.day,identifier:"record_night_\(watch.day)") { chosen=watch.day }
                                .id(watch.day)
                        }
                    }.fixedSize(horizontal:true,vertical:false)
                }
                .onAppear {
                    if game.status.ending != nil, let latest=d.watch.last {
                        chosen=latest.day
                        reader.scrollTo(latest.day,anchor:.trailing)
                    }
                }
            }
            if let watch=d.watch.first(where:{$0.day==chosen}) {
                if let relay=watch.relay, !relay.isEmpty { Explanation(relay) }
                HStack {
                    streetCaption("住户").frame(maxWidth:.infinity,alignment:.leading)
                    streetCaption("门耐久").frame(width:86)
                    streetCaption("入仓撑木").frame(width:62)
                    streetCaption("挡击").frame(width:48)
                }.font(.system(size:11,weight:.semibold)).foregroundStyle(StreetInk.muted).padding(.horizontal,7)
                ForEach(watch.rows) { row in
                    HStack {
                        VStack(alignment:.leading,spacing:2) {
                            streetCaption(row.name).font(.system(size:13,weight:.semibold))
                            if let tier=row.tier {
                                streetCaption(tier == row.endTier ? "\(tier) 级门" : "\(tier) → \(row.endTier ?? tier) 级门")
                                    .font(.system(size:10)).foregroundStyle(StreetInk.muted)
                            }
                        }.frame(maxWidth:.infinity,alignment:.leading)
                        streetCaption("\(row.hp) → \(row.endHp)").frame(width:86)
                        streetCaption(row.delivered.map(String.init) ?? "—").frame(width:62)
                        streetCaption(String(row.blocked)).frame(width:48)
                    }
                    .font(tabular(12)).padding(.vertical,7).padding(.horizontal,7)
                    .background(row.id == "player" ? StreetInk.accent.opacity(0.14) : StreetInk.plate)
                }
                if let vacant=watch.vacant {
                    Explanation("无人看仓 \(String(format:"%.1f",vacant)) 秒 · 徒手入仓 \(watch.foot ?? 0) 根 · 推车入仓 \(watch.cart ?? 0) 根"
                                + ((watch.motor ?? 0)>0 ? " · 汽车入仓 \(watch.motor ?? 0) 根" : "")
                                + (watch.part == nil ? "" : " · 缓冲器已入库"))
                }
            } else {
                ForEach(d.neighbors) { person in
                    PanelRow(icon:"house",title:person.name+" · "+person.room,
                             detail:person.activity+"  ·  \(person.tier) 级门  ·  耐久 \(person.hp) / \(person.max)\n门料 "+person.stock+"  ·  缺 "+person.missing)
                }
            }
            if !d.events.isEmpty {
                streetCaption("街区手记").font(calligraphy(21)).padding(.top,4)
                ForEach(Array(d.events.enumerated()),id:\.offset) { _, entry in
                    HStack(alignment:.top,spacing:8) {
                        streetCaption("第\(nightWord(entry.day))轮  \(entry.clock)").font(tabular(10)).foregroundStyle(StreetInk.accent)
                        streetCaption(entry.text).font(.system(size:12)).foregroundStyle(StreetInk.muted)
                    }.padding(.vertical,3)
                }
            }
        }
    }
}
