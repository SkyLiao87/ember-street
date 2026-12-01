import SpriteKit
import SwiftUI

struct GameShell: View {
    @ObservedObject var game: GameSession
    @Environment(\.accessibilityReduceMotion) var reduceMotion

    var body: some View {
        ZStack {
            StreetInk.base.ignoresSafeArea()
            if game.screen == .play {
                SpriteView(scene: game.street, options: [.ignoresSiblingOrder])
                    .ignoresSafeArea()
                    .allowsHitTesting(game.panel == nil)
                    .accessibilityHidden(true)
            }
            Group {
                switch game.screen {
                case .loading:
                    LoadingScreen(game: game)
                case .menu:
                    TitleScreen(game: game)
                        .accessibilityHidden(game.panel != nil)
                case .cut(let shot):
                    CutScreen(game: game, shot: shot)
                        .id(shot.rawValue + String(game.status.day))
                case .play:
                    PlayHUD(game: game)
                        .accessibilityHidden(game.panel != nil)
                case .victory:
                    EndingScreen(game: game, won: true)
                case .defeat:
                    EndingScreen(game: game, won: false)
                case .results:
                    ResultsScreen(game: game)
                }
                if let panel = game.panel {
                    PanelHost(game: game, panel: panel)
                        .id(panel)
                }
            }.id(game.language)
        }
        .foregroundStyle(StreetInk.ink)
        .task { await game.load() }
        .onChange(of: reduceMotion, initial: true) { _, value in game.systemMotion = value }
    }
}

private struct LoadingScreen: View {
    @ObservedObject var game: GameSession
    var body: some View {
        ZStack {
            Artwork(name:"menu").ignoresSafeArea().opacity(0.22)
            VStack(alignment: .leading, spacing: 12) {
                Image(systemName: "flame")
                    .font(.system(size: 31, weight: .light)).foregroundStyle(StreetInk.accent)
                streetCaption("余烬街").font(calligraphy(49))
                StreetRule()
                HStack {
                    streetCaption(game.bootError.isEmpty ? "正在载入街区" : game.bootError)
                        .font(.system(size: 14, weight: .medium))
                    Spacer()
                    streetCaption("\(Int(game.bootProgress * 100))%").font(tabular(15)).foregroundStyle(StreetInk.accent)
                }
                Meter(current:Int(game.bootProgress*100), total:100, color:StreetInk.accent)
                if !game.bootError.isEmpty {
                    StreetButton(title:"重新载入",primary:true) { Task { await game.load() } }
                }
            }
            .frame(width:258)
            .accessibilityIdentifier("loading_screen")
        }
    }
}

private struct TitleScreen: View {
    @ObservedObject var game: GameSession
    var body: some View {
        ZStack {
            Artwork(name: "menu", focal: .trailing).ignoresSafeArea()
            LinearGradient(stops: [
                .init(color: StreetInk.base,location:0.22),
                .init(color: StreetInk.base.opacity(0.84),location:0.36),
                .init(color: .clear,location:0.63),
                .init(color:.clear,location:1),
            ],startPoint:.leading,endPoint:.trailing).ignoresSafeArea()
            HStack(spacing: 0) {
                VStack(alignment: .leading, spacing: 11) {
                    HStack(spacing: 8) {
                        Image(systemName: "flame.fill").foregroundStyle(StreetInk.ember)
                        if game.language == .chinese {
                            streetCaption("EMBER STREET").font(tabular(11)).tracking(4)
                        }
                    }
                    .font(.system(size: 12)).foregroundStyle(StreetInk.accent)
                    streetCaption("余烬街").font(calligraphy(game.language == .english ? 52 : 76))
                        .kerning(3).lineLimit(1).minimumScaleFactor(0.75)
                        .accessibilityAddTraits(.isHeader)
                    StreetRule(tint: StreetInk.accent)
                    streetCaption("三夜单人战役").font(.system(size: 14, weight: .medium)).tracking(2)
                        .foregroundStyle(StreetInk.muted)
                    VStack(spacing: 6) {
                        if game.status.alive || game.status.ending != nil {
                            StreetButton(title: game.status.ending == nil ? "继续生存" : "查看结局",
                                         icon: "play.fill", primary: true, identifier:"continue_run", action:game.resume)
                        }
                        StreetButton(title: game.status.alive ? "开始新游戏" : "进入街区",
                                     icon: "arrow.right", primary: !game.status.alive, identifier:"new_run", action:game.requestNew)
                        HStack(spacing: 6) {
                            StreetButton(title:"生存指南",icon:"book",identifier:"menu_guide") { game.show(.guide) }
                            StreetButton(title:"设置",icon:"gearshape",identifier:"menu_settings") { game.show(.settings) }
                        }
                    }
                    .padding(.top, 3)
                    if game.status.alive && game.status.ending == nil {
                        streetCaption("存档  \(game.status.base)  ·  第\(nightWord(game.status.day))\(game.status.night ? "夜" : "天")")
                            .font(.system(size: 11)).foregroundStyle(StreetInk.muted)
                    }
                }
                .frame(width: 270)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 28)
            .padding(.vertical, 12)
        }
    }
}

private struct CutScreen: View {
    @ObservedObject var game: GameSession
    let shot: StreetShot
    @State private var start = Date()

    private var title: String {
        switch shot {
        case .arrival: return "抵达西岸"
        case .dusk: return "第\(nightWord(game.status.day))夜"
        case .dawn: return "第\(nightWord(game.status.day))天"
        }
    }

    var body: some View {
        GeometryReader { geo in
            TimelineView(.animation(minimumInterval: 1.0/30, paused: game.reducedMotion)) { tick in
                let age = max(0,tick.date.timeIntervalSince(start))
                let position = min(1, age / shot.length)
                ZStack(alignment: .bottomLeading) {
                    Artwork(name:shot.art(day:game.status.day))
                        .scaleEffect(game.reducedMotion ? 1 : 1.045 + position * 0.10)
                        .offset(x:game.reducedMotion ? 0 : -9 + 14 * position, y:game.reducedMotion ? 0 : 8 - 12 * position)
                        .ignoresSafeArea()
                        .accessibilityHidden(true)
                    if shot == .dusk {
                        NightRain(reduced:game.reducedMotion).ignoresSafeArea()
                    }
                    VStack(alignment: .leading,spacing:8) {
                        streetCaption(shot == .arrival ? "西岸街区  ·  08:00" : game.status.base + "  ·  " + game.status.clock)
                            .font(tabular(12)).tracking(1.4).foregroundStyle(StreetInk.accent)
                        streetCaption(title).font(calligraphy(43))
                            .accessibilityAddTraits(.isHeader)
                        streetCaption(game.reducedMotion ? shot.lines(day:game.status.day).joined(separator:" ") :
                            shot.lines(day:game.status.day)[position < 0.49 ? 0 : 1])
                            .font(.system(size: 15, weight: .medium))
                            .fixedSize(horizontal:false, vertical:true)
                        Meter(current:Int(position*100),total:100,color:StreetInk.accent).frame(width:139).padding(.top,4)
                    }
                    .frame(maxWidth:324, alignment:.leading)
                    .padding(14)
                    .background { FieldPlate(cut:8).fill(StreetInk.plate.opacity(0.97)) }
                    .overlay { FieldPlate(cut:8).strokeBorder(StreetInk.border) }
                    .padding(.leading, 18).padding(.bottom, 16)
                }
                .frame(width:geo.size.width,height:geo.size.height)
            }
            .overlay(alignment: .topTrailing) {
                StreetButton(title: "跳过", icon:"forward.end.fill", identifier:"skip_cut",action:game.finishCut)
                    .frame(width: 95).padding(.top,14).padding(.trailing,13)
            }
        }
        .task {
            start = Date()
            try? await Task.sleep(for:.seconds(game.reducedMotion ? 1.35 : shot.length))
            if !Task.isCancelled { game.finishCut() }
        }
    }
}

private struct NightRain: View {
    var reduced: Bool
    var body: some View {
        if !reduced {
            TimelineView(.animation(minimumInterval: 1.0/24)) { context in
                Canvas { ctx,size in
                    let seconds = context.date.timeIntervalSinceReferenceDate
                    for index in 0..<36 {
                        let i = Double(index)
                        let travel = (seconds * (0.62 + i/130)).truncatingRemainder(dividingBy: 1)
                        let x = (i*0.619 + travel*0.24).truncatingRemainder(dividingBy:1)*size.width
                        let y = (i*0.277 + travel).truncatingRemainder(dividingBy:1)*size.height
                        var line = Path()
                        line.move(to: CGPoint(x:x,y:y))
                        line.addLine(to: CGPoint(x:x+4,y:y+8+i.truncatingRemainder(dividingBy:7)))
                        ctx.stroke(line,with:.color(.white.opacity(0.16)),lineWidth:0.65)
                    }
                }
            }.allowsHitTesting(false).accessibilityHidden(true)
        }
    }
}

private struct PlayHUD: View {
    @ObservedObject var game: GameSession

    var body: some View {
        let s = game.status
        let tint = s.night ? StreetInk.ember : StreetInk.accent
        VStack(spacing:0) {
            HStack(alignment:.top, spacing:9) {
                VStack(alignment:.leading,spacing:5) {
                    HStack(spacing:6) {
                        Image(systemName:s.night ? "moon.stars.fill" : "sun.max.fill").foregroundStyle(tint)
                        streetCaption(s.night ? "第\(nightWord(s.day))夜" : "第\(nightWord(s.day))天")
                            .font(.system(size:14,weight:.bold))
                        streetCaption(s.clock).font(tabular(16)).foregroundStyle(tint).layoutPriority(1)
                    }
                    NightPips(completed:s.survived,day:s.day,night:s.night)
                }
                .padding(.horizontal,10).padding(.vertical,8)
                .background(plate(tint))
                .accessibilityElement(children:.ignore)
                .accessibilityLabel(streetText("第\(nightWord(s.day))\(s.night ? "夜" : "天")，\(s.clock)"))
                .accessibilityIdentifier("watch_hud")
                HStack(spacing:13) {
                    gauge("体力",icon:"heart.fill",current:s.life,max:100,color:StreetInk.hazard)
                    gauge("门 · \(s.level)级",icon:"shield.lefthalf.filled",current:s.door,max:s.maxDoor,color:StreetInk.sage)
                }
                .padding(.horizontal,10).padding(.vertical,8)
                .background(plate(tint))
                Spacer(minLength: 0)
                IconDock(symbol:"pause.fill", title:"暂停", tint:tint, id:"pause_game") { game.show(.pause) }
            }
            .padding(.top,4)
            HStack(alignment:.top) {
                VStack(alignment:.leading,spacing:3) {
                    Label(streetText(s.place),systemImage:"location.fill").font(.system(size:11,weight:.semibold)).foregroundStyle(tint)
                        .accessibilityIdentifier("current_location")
                    streetCaption(s.alert.isEmpty ? s.goal : s.alert)
                        .font(.system(size:14,weight:.semibold))
                        .foregroundStyle(s.alert.isEmpty ? StreetInk.ink : StreetInk.hazard)
                        .accessibilityIdentifier("watch_objective")
                    if s.driving {
                        Label(streetText("油箱 \(s.vehicleOil) L · 载货 \(s.vehicleCargo)"),systemImage:"fuelpump.fill")
                            .font(.system(size:11,weight:.semibold)).foregroundStyle(StreetInk.accent)
                            .accessibilityIdentifier("vehicle_fuel")
                        Button { game.act("vehicle","quiet") } label: {
                            Label(streetText(s.drivingMode),systemImage:s.quietDriving ? "speaker.wave.1.fill" : "speaker.wave.2.fill")
                                .font(.system(size:12,weight:.semibold)).foregroundStyle(s.quietDriving ? StreetInk.accent : StreetInk.hazard)
                                .padding(.horizontal,8).frame(minHeight:44)
                                .background((s.quietDriving ? StreetInk.sage : StreetInk.hazard).opacity(0.14))
                        }
                        .buttonStyle(.plain)
                        .accessibilityIdentifier("vehicle_quiet")
                        .accessibilityHint(streetText("切换驾驶模式，地图会更新用时"))
                    }
                    if !s.routeText.isEmpty {
                        HStack(spacing:8) {
                            Label(streetText(s.routeText),systemImage:"location.north.line.fill")
                                .font(.system(size:11,weight:.semibold)).lineLimit(1)
                            Button { game.act("mapStop") } label: {
                                Image(systemName:"xmark").font(.system(size:11,weight:.bold)).frame(width:31,height:27)
                            }.buttonStyle(.plain).accessibilityLabel(streetText("停止导航")).accessibilityIdentifier("route_stop")
                        }
                        .foregroundStyle(StreetInk.accent)
                        .accessibilityIdentifier("route_hud")
                    }
                }
                .padding(.horizontal,9).padding(.vertical,6)
                .background(StreetInk.base.opacity(0.88))
                Spacer(minLength:0)
            }.padding(.top,6)
            Spacer(minLength:0)
            HStack(alignment:.bottom,spacing:9) {
                HStack(spacing:6) {
                    IconDock(symbol:"map",title:"地图",tint:tint,id:"world_map") { game.show(.places) }
                    IconDock(symbol:"backpack",title:"背包",tint:tint,id:"inventory") { game.show(.bag) }
                    IconDock(symbol:"hammer",title:"制作",tint:tint,id:"workshop") { game.show(.workshop) }
                }
                Spacer(minLength:0)
                if s.tins > 0 && !s.night {
                    IconDock(symbol:s.aiming ? "xmark" : "wave.3.right",title:s.aiming ? "取消" : "响罐 \(s.tins)",tint:tint,id:"tin") { game.act("tin") }
                }
                if s.bows {
                    IconDock(symbol:"scope",title:"轻弩 \(s.bolts)",tint:tint,id:"bow") { game.act("bow") }
                }
                if let wrap = s.wraps.lastIndex(where:{$0>0}), s.life < 100 {
                    IconDock(symbol:"bandage",title:"包扎",tint:StreetInk.sage,id:"bandage") { game.act("wrap",wrap+1) }
                }
                if !s.baseNear || s.cartLoaded {
                    IconDock(symbol:"house",title:s.cartLoaded ? "回家卸车" : "回家",tint:tint,id:"go_home") { game.act("home") }
                } else if !s.night {
                    IconDock(symbol:"moon.stars",title:"入夜",tint:tint,id:"begin_watch") { game.show(.beginNight) }
                }
                if s.driving {
                    IconDock(symbol:"car.side.fill",title:"停车",tint:tint,id:"park_pickup") {
                        game.act("vehicle","park")
                    }
                } else {
                    AttackControl(game:game, night:s.night, door:s.needsDoor)
                }
            }
            .padding(.bottom,3)
            .overlay(alignment:.top) {
                if !s.text.isEmpty {
                    streetCaption(s.text).font(.system(size:12,weight:.semibold)).lineLimit(2).multilineTextAlignment(.center)
                        .padding(.horizontal,13).padding(.vertical,7)
                        .background(FieldPlate(cut:6).fill(StreetInk.base.opacity(0.94)))
                        .overlay { FieldPlate(cut:6).strokeBorder(tint.opacity(0.38)) }
                        .frame(maxWidth:450)
                        .offset(y:-28)
                        .allowsHitTesting(false)
                        .accessibilityIdentifier("toast")
                }
            }
        }
        .padding(.horizontal,9)
    }

    private func plate(_ tint: Color) -> some View {
        FieldPlate(cut:8).fill(StreetInk.base.opacity(0.94))
            .overlay { FieldPlate(cut:8).strokeBorder(tint.opacity(0.51),lineWidth:1) }
    }

    private func gauge(_ title: String, icon: String, current: Int, max: Int, color: Color) -> some View {
        VStack(alignment:.leading,spacing:5) {
            HStack(spacing:5) {
                Image(systemName:icon).foregroundStyle(color)
                streetCaption(title).foregroundStyle(StreetInk.ink)
                Spacer(minLength:3)
                streetCaption(String(current)).font(tabular(12)).foregroundStyle(color)
            }.font(.system(size:11,weight:.semibold))
            Meter(current:current,total:max,color:color)
        }
        .frame(width:85)
        .accessibilityElement(children:.ignore)
        .accessibilityLabel(streetText("\(title) \(current)／\(max)"))
        .accessibilityIdentifier(icon == "heart.fill" ? "life_readout" : "door_readout")
    }
}

struct IconDock: View {
    let symbol: String
    let title: String
    var tint = StreetInk.accent
    var id = ""
    let action: () -> Void
    var body: some View {
        Button(action:action) {
            VStack(spacing:3) {
                Image(systemName:symbol).font(.system(size:15,weight:.semibold))
                streetCaption(title).font(.system(size:10,weight:.semibold)).lineLimit(1)
            }.frame(width:53,height:45)
        }
        .buttonStyle(StencilledButton(tint:tint))
        .accessibilityLabel(streetText(title))
        .accessibilityIdentifier(id)
    }
}

private struct AttackControl: View {
    @ObservedObject var game: GameSession
    let night: Bool
    let door: Bool
    @State private var pressing = false

    var body: some View {
        let tint = night ? StreetInk.ember : StreetInk.accent
        VStack(spacing:2) {
            Image(systemName:door ? "shield.lefthalf.filled" : "burst.fill")
                .font(.system(size:23,weight:.semibold))
            streetCaption(door ? "守门" : "挥击").font(.system(size:12,weight:.bold))
        }
        .frame(width:65,height:65)
        .background {
            Circle().fill(pressing ? tint : StreetInk.base.opacity(0.96))
                .overlay { Circle().strokeBorder(tint,lineWidth:2) }
                .padding(4)
                .background { Circle().strokeBorder(tint.opacity(0.52),lineWidth:1) }
        }
        .foregroundStyle(pressing ? StreetInk.base : tint)
        .contentShape(Circle())
        .gesture(DragGesture(minimumDistance:0)
            .onChanged { _ in
                if !pressing { pressing = true; game.act("hold",true,updateDetail:false) }
            }
            .onEnded { _ in
                pressing = false
                game.act("hold",false,updateDetail:false)
                if !night { game.act("attack",updateDetail:false) }
            })
        .onDisappear { if pressing { game.act("hold",false,updateDetail:false) } }
        .accessibilityAddTraits(.isButton)
        .accessibilityLabel(streetText(door ? "前往门口守门" : "挥击"))
        .accessibilityHint(streetText("按住连续攻击"))
        .accessibilityIdentifier("attack")
        .accessibilityAction { game.act("attack",updateDetail:false) }
    }
}

private struct EndingScreen: View {
    @ObservedObject var game: GameSession
    let won: Bool

    var body: some View {
        let s = game.status
        let tint = won ? StreetInk.accent : StreetInk.hazard
        ZStack {
            Artwork(name:won ? "dawn" : "lost", focal:.trailing).ignoresSafeArea()
            LinearGradient(stops:[.init(color:StreetInk.base.opacity(0.99),location:0),
                                  .init(color:StreetInk.base.opacity(0.91),location:0.33),
                                  .init(color:StreetInk.base.opacity(0.19),location:0.78),
                                  .init(color:.clear,location:1)],startPoint:.leading,endPoint:.trailing)
                .ignoresSafeArea()
            if !won {
                NightRain(reduced:game.reducedMotion).ignoresSafeArea()
            }
            HStack {
                VStack(alignment:.leading, spacing:10) {
                    Label(streetText(won ? "第三夜 · 08:00" : "GAME OVER · \(s.night ? "第"+nightWord(s.day)+"夜" : "第"+nightWord(s.day)+"天")"),
                          systemImage:won ? "sun.horizon.fill" : "moon.fill")
                        .font(tabular(12)).tracking(1.4).foregroundStyle(tint)
                    streetCaption(won ? "第三夜，天亮了" : "西岸街失守")
                        .font(calligraphy(46)).lineLimit(1).minimumScaleFactor(0.70)
                        .accessibilityAddTraits(.isHeader)
                        .accessibilityIdentifier("ending_title")
                    StreetRule(tint:tint)
                    streetCaption(won ? (s.recruited ? "晨光越过街角，阿岚从诊所门前向你招手。" : "晨光越过街角，你推开了据点的门。") :
                         (s.ending == "hurt" ? "体力已经耗尽。街口的追击声渐渐远去。" : "\(s.base)的最后一道防线倒下了。"))
                        .font(.system(size:14)).foregroundStyle(StreetInk.muted)
                        .fixedSize(horizontal:false,vertical:true)
                    NightPips(completed:s.survived,day:s.day,night:!won)
                    StreetButton(title:"查看本局结算",icon:"list.clipboard",primary:true,tint:tint,identifier:"open_results",action:game.results)
                    HStack(spacing:6) {
                        StreetButton(title:"重新开局",icon:"arrow.counterclockwise",tint:tint,identifier:"ending_restart",action:game.requestNew)
                        StreetButton(title:"返回主界面",icon:"house",tint:tint,identifier:"ending_menu",action:game.menu)
                    }
                    StreetButton(title:s.watchLabel,icon:"book.closed",tint:tint,identifier:"ending_records") { game.show(.records) }
                }
                .frame(width: 333)
                Spacer()
            }.padding(.horizontal,25).padding(.vertical,10)
        }
    }
}

private struct ResultsScreen: View {
    @ObservedObject var game: GameSession

    var body: some View {
        let s = game.status
        let won = s.ending == "won"
        let tint = won ? StreetInk.accent : StreetInk.hazard
        ZStack {
            Artwork(name:won ? "dawn" : "lost").ignoresSafeArea().opacity(0.19)
            VStack(spacing:10) {
                HStack(alignment:.center) {
                    VStack(alignment:.leading,spacing:3) {
                        streetCaption(s.base).font(.system(size:12,weight:.semibold)).tracking(2).foregroundStyle(tint)
                        streetCaption("本局结算").font(calligraphy(37)).accessibilityAddTraits(.isHeader)
                    }
                    Spacer()
                    Label(streetText(s.reason),systemImage:won ? "sun.horizon" : "shield.slash")
                        .font(.system(size:14,weight:.semibold)).padding(10)
                        .background(FieldPlate(cut:6).stroke(tint.opacity(0.62)))
                        .foregroundStyle(tint)
                }
                StreetRule(tint:tint)
                HStack(spacing:8) {
                    stat("守过的夜晚","\(s.survived) / 3","moon.fill",tint)
                    stat("击退感染者","\(s.defeated)","burst",tint)
                    stat("搜过容器","\(s.searched)","shippingbox",tint)
                    stat("完成制作","\(s.crafted)","hammer",tint)
                }
                HStack(spacing:14) {
                    VStack(alignment:.leading,spacing:8) {
                        resultMeter("体力",s.life,100,StreetInk.hazard)
                        resultMeter("门耐久 · \(s.level)级",s.door,s.maxDoor,StreetInk.sage)
                    }
                    .frame(maxWidth: .infinity)
                    VStack(alignment:.leading,spacing:4) {
                        ForEach(game.detail.watch) { watch in
                            if let gate=watch.rows.first {
                                HStack {
                                    streetCaption("第\(nightWord(watch.day))夜").font(.system(size:12,weight:.medium))
                                    Spacer()
                                    streetCaption("\(gate.hp) → \(gate.endHp)").font(tabular(13)).foregroundStyle(tint)
                                }.padding(.vertical,2)
                            }
                        }
                        if game.detail.watch.isEmpty { streetCaption("尚无守夜记录").font(.system(size:12)).foregroundStyle(StreetInk.muted) }
                    }.frame(maxWidth:.infinity).padding(.leading,10)
                }.padding(10).background(StreetInk.plate.opacity(0.9))
                Spacer(minLength:0)
                HStack(spacing:7) {
                    StreetButton(title:"返回结局",icon:"arrow.left",identifier:"results_back",action:game.backFromResults)
                    StreetButton(title:s.watchLabel,icon:"book.closed",identifier:"results_records") { game.show(.records) }
                    StreetButton(title:"重新开局",icon:"arrow.counterclockwise",primary:true,tint:tint,identifier:"results_restart",action:game.requestNew)
                }
            }.padding(.horizontal,24).padding(.vertical,11)
        }
    }

    private func stat(_ label: String, _ value: String, _ symbol: String, _ tint: Color) -> some View {
        VStack(alignment:.leading,spacing:4) {
            streetCaption(value).font(tabular(25)).foregroundStyle(tint).accessibilityIdentifier("result_"+symbol)
            Label(streetText(label),systemImage:symbol).font(.system(size:11,weight:.medium)).foregroundStyle(StreetInk.muted).lineLimit(1)
        }
        .frame(maxWidth:.infinity,alignment:.leading)
        .padding(10)
        .background { FieldPlate(cut:7).fill(StreetInk.plate).overlay { FieldPlate(cut:7).strokeBorder(StreetInk.border) } }
    }

    private func resultMeter(_ label: String, _ current: Int, _ max: Int, _ tint: Color) -> some View {
        VStack(spacing:4) {
            HStack {
                streetCaption(label).font(.system(size:12,weight:.medium))
                Spacer()
                streetCaption("\(current) / \(max)").font(tabular(12)).foregroundStyle(tint)
            }
            Meter(current:current,total:max,color:tint)
        }
    }
}
