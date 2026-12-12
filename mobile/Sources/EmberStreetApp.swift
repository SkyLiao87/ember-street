import SpriteKit
import SwiftUI

@main
struct EmberStreetApp: App {
    @StateObject private var game = GameSession()
    @Environment(\.scenePhase) private var lifecycle

    var body: some Scene {
        WindowGroup {
            GameShell(game: game)
                .preferredColorScheme(game.daylight ? .light : .dark)
                .statusBarHidden(true)
                .persistentSystemOverlays(.hidden)
                .onChange(of: lifecycle) { _, phase in game.setActive(phase == .active) }
        }
    }
}

enum StreetShot: String, Equatable {
    case arrival, dusk, dawn

    var length: Double {
        switch self {
        case .arrival: return 4.3
        case .dusk: return 2.4
        case .dawn: return 2.8
        }
    }

    func art(day: Int) -> String {
        switch (self,day) {
        case (.dawn,2): return "truck-dawn"
        case (.dawn,3): return "garage-dawn"
        case (.dusk,2): return "ending-apart"
        case (.dusk,3): return "heavy-night"
        default: return "menu"
        }
    }

    func lines(day: Int) -> [String] {
        switch (self,day) {
        case (.arrival,_): return ["西岸的钟还在走，天空始终漆黑。", "听见警报之前，找一扇能关上的门。"]
        case (.dusk,2): return ["又到了落闸的时候。", "这一次，门外的脚步更密了。"]
        case (.dusk,3): return ["街那头传来一阵钝响。", "这次，有个大家伙也在往这里走。"]
        case (.dusk,_): return ["落闸，熄灯。", "它们顺着声音，找到了这扇门。"]
        case (.dawn,2): return ["街口安静下来了。", "有两个人正在诊所门前装货。"]
        case (.dawn,_): return ["警报声盖住了动静。路边的工具箱被撞开了。", "检修钥匙还在里面。"]
        }
    }
}

enum Screen: Equatable {
    case loading, menu, play, cut(StreetShot), victory, defeat, results
}

enum StreetMode: String, CaseIterable {
    case campaign, classic

    var title: String {
        switch self {
        case .campaign: return streetCopy("五户重建", "Rebuild West Bank")
        case .classic: return streetCopy("西岸围城", "West Bank Siege")
        }
    }

    var subtitle: String {
        switch self {
        case .campaign: return streetCopy("十五轮 · 诊所、货运与全城复电", "15 cycles · Restore the clinic, freight line and power")
        case .classic: return streetCopy("三轮 · 从旧公寓守到重躯来临", "3 sieges · Hold the block through the Brute's arrival")
        }
    }
}

enum GamePanel: String, Equatable {
    case pause, settings, guide, restart, places, location, vehicle, workshop, bag, body, records
    case recruit, move, supply, radio, materials, beginNight, credits, saveSlots, campaign

    var pausesTime: Bool {
        [.pause, .settings, .guide, .restart, .records, .credits, .beginNight, .places, .location, .vehicle, .saveSlots, .campaign].contains(self)
    }
}

final class GameSession: ObservableObject {
    @Published var screen: Screen = .loading
    @Published var panel: GamePanel?
    @Published var status = WatchStatus()
    @Published var detail = StreetDetails()
    @Published var navigation: NavigationMap?
    @Published var cityAtlas: CityAtlas?
    @Published var bootError = ""
    @Published private(set) var newMode: StreetMode = .campaign
    @Published var bootProgress = 0.08
    @Published var localMotion = UserDefaults.standard.bool(forKey: "ember.mobile.reduce")
    @Published private(set) var daylight = WorldEdition.daylight
    @Published private(set) var language = GameLanguage.selected
    @Published var readingLetters = false
    var systemMotion = false { didSet { street.reducedMotion = reducedMotion } }
    var reducedMotion: Bool { systemMotion || localMotion }
    let street = StreetScene(size: CGSize(width: 874, height: 402))
    private var engine: StreetEngine?
    private var active = true
    private var parents: [GamePanel] = []
    private var frameTime = 0.0
    private var hudTime = 0.0
    private var detailTime = 0.0
    private var loaded = false
    private var resultReturn: Screen = .victory

    init() {
        street.advance = { [weak self] dt in self?.advance(dt) }
        street.cityArt = { [weak self] id in self?.engine?.cityArt(id) }
        street.useMark = { [weak self] id in self?.sceneInput("sceneMark",id) }
        street.walk = { [weak self] p in self?.sceneInput("sceneTap",["x":p.x,"y":p.y]) }
        street.aimLamp = { [weak self] p in self?.sceneInput("sceneAim",["x":p.x,"y":p.y]) }
        street.hold = { [weak self] p in self?.sceneInput("sceneHold",["x":p.x,"y":p.y]) }
        street.reducedMotion = reducedMotion
    }

    @MainActor func load() async {
        guard !loaded else { return }
        loaded = true
        bootError = ""
        screen = .loading
        bootProgress = 0.1
        do {
            await Task.yield()
            let engine = try StreetEngine()
            self.engine = engine
            status = engine.status() ?? status
            bootProgress = 0.42
            await withCheckedContinuation { continuation in
                street.warmup { continuation.resume() }
            }
            bootProgress = 0.94
            // Read the art before entering the menu so its first frame is complete.
            for name in ["menu", "arrival", "dusk", "dawn", "lost", "truck-dawn", "garage-dawn", "lantern-night", "heavy-night"] {
                _ = StreetArt.image(name)
            }
            bootProgress = 1
            try? await Task.sleep(for: .milliseconds(240))
            screen = .menu
        } catch {
            bootError = error.localizedDescription
            loaded = false
        }
    }

    func setActive(_ enabled: Bool) {
        active = enabled
        if !enabled { engine?.action("save") }
    }

    func setMotion(_ enabled: Bool) {
        localMotion = enabled
        UserDefaults.standard.set(enabled, forKey: "ember.mobile.reduce")
        street.reducedMotion = reducedMotion
    }

    func setEdition(daylight enabled: Bool) {
        engine?.action("edition", enabled ? "daylight" : "evernight")
        daylight=WorldEdition.daylight
        if let frame=engine?.view() { street.present(frame) }
        refreshDetails()
        updateHUD()
    }

    func setLanguage(_ choice: GameLanguage) {
        GameLanguage.selected = choice
        UserDefaults.standard.set(choice.rawValue, forKey: GameLanguage.key)
        engine?.setLanguage(choice)
        language = choice
        refreshDetails()
        updateHUD()
    }

    func requestNew() {
        requestNew(mode: status.mode)
    }

    func requestNew(mode: StreetMode) {
        newMode = mode
        if status.hasSave(mode) { show(.restart, nested: panel != nil) }
        else { startNew() }
    }

    func startNew() {
        engine?.action(newMode == .campaign ? "newCampaign" : "reset")
        readingLetters = false
        cityAtlas=nil
        navigation=nil
        panel = nil
        parents = []
        status = engine?.status() ?? status
        refreshDetails()
        screen = .cut(.arrival)
    }

    func loadSlot(_ mode: StreetMode) {
        guard status.hasSave(mode) else { return }
        engine?.action("loadMode", mode.rawValue)
        readingLetters = false
        cityAtlas = nil
        navigation = nil
        status = engine?.status() ?? status
        refreshDetails()
        resume()
    }

    func resume() {
        panel = nil
        parents = []
        if status.ending != nil {
            showEnding()
        } else {
            engine?.action("resume")
            status = engine?.status() ?? status
            refreshDetails()
            screen = .play
        }
    }

    func campaignAction(_ id: String) {
        engine?.action("close")
        panel = nil
        parents = []
        engine?.action("campaign", id)
        if id == "retry" || id == "continue" {
            cityAtlas = nil
            navigation = nil
            status = engine?.status() ?? status
            refreshDetails()
            if status.ending == nil {
                engine?.action("resume")
                screen = .play
            } else {
                showEnding()
            }
        } else {
            updateHUD()
        }
    }

    func finishCut() {
        guard case let .cut(shot) = screen else { return }
        if shot == .arrival {
            engine?.action("resume")
            status = engine?.status() ?? status
        }
        screen = .play
    }

    func menu() {
        engine?.action("close")
        engine?.action("save")
        panel = nil
        parents = []
        status = engine?.status() ?? status
        screen = .menu
    }

    func showEnding() {
        engine?.action("save")
        panel = nil
        parents = []
        resultReturn = status.ending == "won" ? .victory : .defeat
        screen = resultReturn
        refreshDetails()
    }

    func results() {
        refreshDetails()
        screen = .results
    }

    func backFromResults() { screen = resultReturn }

    func show(_ next: GamePanel, nested: Bool = false) {
        engine?.action("hold", false)
        if nested, let last = panel { parents.append(last) }
        else if !nested { parents = [] }
        refreshDetails()
        if next == .places {
            engine?.action("mapOpen")
            navigation=engine?.mapState()
            if cityAtlas == nil { cityAtlas=engine?.atlas() }
        }
        panel = next
    }

    func dismiss() {
        if let previous = parents.popLast() {
            panel = previous
            return
        }
        engine?.action("close")
        panel = nil
        if let now = engine?.status() { status = now }
    }

    func travel(_ kind: String, _ id: String) {
        dismiss()
        act(kind, id)
    }

    func useProvision(_ id: String) {
        if id == "train" || id == "boil" {
            parents.removeAll()
            dismiss()
        }
        act("provision",id)
    }

    func startWatch() {
        dismiss()
        act("night")
    }

    func act(_ action: String, _ value: Any = NSNull(), _ extra: Any = NSNull(), updateDetail: Bool = true) {
        engine?.action(action, value, extra)
        updateHUD()
        if updateDetail && panel != nil { refreshDetails() }
    }

    func mapAction(_ action: String, _ value: Any = NSNull(), _ extra: Any = NSNull()) {
        engine?.action(action,value,extra)
        navigation=engine?.mapState()
        updateHUD()
    }

    private func sceneInput(_ action: String, _ value: Any) {
        guard screen == .play, panel == nil else { return }
        act(action,value,updateDetail:false)
    }

    func startNavigation() {
        dismiss()
        act("mapGo")
    }

    private func refreshDetails() {
        if let value = engine?.details() { detail = value }
    }

    private func advance(_ dt: Double) -> WorldFrame? {
        guard let engine, active, screen == .play, panel?.pausesTime != true else { return nil }
        engine.step(dt)
        frameTime += dt
        hudTime += dt
        detailTime += dt
        if hudTime >= 0.09 {
            hudTime = 0
            updateHUD()
        }
        if detailTime >= 0.4 && screen == .play && panel != nil && panel != .places {
            detailTime = 0
            refreshDetails()
        }
        if frameTime >= 1.0/30 || dt == 0 {
            frameTime = 0
            return engine.view()
        }
        return nil
    }

    private func updateHUD() {
        guard let now = engine?.status() else { return }
        let before = status
        if now != before { status = now }
        guard screen == .play else { return }
        if now.ending != nil {
            showEnding()
            return
        }
        if now.night != before.night {
            panel = nil
            parents = []
            engine?.action("close")
            refreshDetails()
            screen = .cut(now.night ? .dusk : .dawn)
            return
        }
        if now.prompt != before.prompt {
            if let next = GamePanel(rawValue: now.prompt) {
                show(next)
            } else if let current = panel, ["recruit","move","supply","radio","materials","location","vehicle"].contains(current.rawValue) {
                panel = nil
            }
        }
    }
}
