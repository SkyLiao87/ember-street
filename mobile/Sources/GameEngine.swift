import AVFoundation
import JavaScriptCore
import SpriteKit
import SwiftUI
import UIKit

struct WorldPoint: Decodable, Equatable {
    var x: Double
    var y: Double
}

struct SceneLamp: Decodable {
    let x,y,z,radius: Double
    let kind: String
    let visible: Bool?
}

struct HallLight: Decodable, Equatable {
    let x,y,radius,angle: Double
    let color: String
    let points: [[Double]]
}

struct MapMark: Decodable, Identifiable {
    var id: String
    var type: String
    var x: Double
    var y: Double
    var label: String?
    var empty: Bool?
    var cupboard: String?
    var storageArt: String?
    var icon: String?
    var lift: Double?
    var seconds: Int?

    var title: String { label ?? id }
    var propTexture: String? { storageArt ?? cupboard.map { "cupboard-"+$0 } }
    var symbol: String { gameSymbol(icon ?? type) }
}

struct WorldActor: Decodable {
    var followingTin: Bool?
    var returningTin: Bool?
    var relayOwner: String?
    var x: Double
    var y: Double
    var id: Int?
    var hp: Double?
    var max: Double?
    var sleep: Bool?
    var elite: Bool?
    var fast: Bool?
    var windup: Double?
    var recovery: Double?
    var pushing: Bool?
    var mode: String?
}

struct WorldEffect: Decodable {
    var x: Double
    var y: Double
    var kind: String?
    var word: String?
    var angle: Double?
    var time: Double
    var life: Double
    var connected: Bool?
    var elite: Bool?
    var heavy: Bool?
}

struct ThreatZone: Decodable {
    var x: Double
    var y: Double
    var radius: Double
    var heavy: Bool
}

struct RebuiltLandmark: Decodable, Equatable {
    let id: String
    let site: String
    let x: Double
    let y: Double
    let online: Bool
    let visible: Bool?
}

struct GateTrestles: Decodable, Equatable {
    let x,y: Double
    let made: Int
}

struct WorldFrame: Decodable {
    var place: String
    var outdoor: Bool
    var template: String?
    var roomArt: String?
    var citySeed: UInt32
    var parcels: [CityParcel]
    var player: WorldPoint
    var moving: Bool
    var dir: Int
    var foes: [WorldActor]
    var people: [WorldActor]
    var cart: WorldActor?
    var vehicles: [VehicleFrame]
    var marks: [MapMark]
    var search: Double?
    var target: WorldPoint?
    var route: [WorldPoint]
    var guideLane: String?
    var linenChalk: [LinenArrow]?
    var aiming: Bool
    var range: Double
    var warning: ThreatZone?
    var effects: [WorldEffect]
    var night: Bool
    var daylight: Bool
    var hallPools: [HallLight]?
    var lights: [SceneLamp]
    var lamp: Bool
    var door: WorldPoint
    var atBase: Bool
    var landmarks: [RebuiltLandmark]?
    var nightPower: String?
    var clinicStock: Int?
    var litPorches: [WorldPoint]?
    var shiftBench: GateTrestles?
}

struct VehicleFrame: Decodable {
    var id: String
    var type: String?
    var x: Double
    var y: Double
    var dir: Int
    var driving: Bool
}

struct CityFace: Decodable {
    var points: [[Double]]
    var fill: String
    var stroke: String?
}

struct CityParcel: Decodable {
    var id: String
    var x: Double
    var y: Double
}

struct CityScenery: Decodable {
    var x: Double
    var y: Double
    var site: String?
    var faces: [CityFace]
}

struct CityArt: Decodable {
    var terrain: [CityFace]
    var scenery: [CityScenery]
}

struct AtlasRect: Decodable {
    var x: Double
    var y: Double
    var w: Double
    var h: Double
    var zone: Int?
}

struct CityAtlas: Decodable {
    var x: Double
    var y: Double
    var w: Double
    var h: Double
    var river: AtlasRect
    var roads: [AtlasRect]
    var plots: [AtlasRect]
}

struct LinenArrow: Decodable {
    let lane: String
    let points: [WorldPoint]
}

struct LinenOption: Decodable, Identifiable {
    let id, name: String
    let seconds: Int
    let active: Bool
}

struct MapLocation: Decodable {
    var x: Double
    var y: Double
    var id: String?
    var name: String
    var area: String
    var linenLane: String?
    var blocked: Bool?
    var point: WorldPoint { WorldPoint(x:x,y:y) }
    var isBase: Bool { id == "home" }
    var isCustomPin: Bool { id != nil && !isBase }
}

struct MapPin: Decodable, Identifiable {
    var id: String
    var name: String
    var x: Double
    var y: Double
}

struct MapWork: Decodable, Identifiable {
    let id: String
    let name: String
    let icon: String
    let x: Double
    let y: Double
    let online: Bool

    var symbol: String {
        switch icon {
        case "water": return "drop.fill"
        case "lamp": return "bolt.fill"
        default: return "tram.fill"
        }
    }
}

struct PatrolStop: Decodable, Identifiable {
    let id, name, icon, detail, address: String
    let x, y: Double
}

struct PatrolSupplies: Decodable {
    let atLinenFork: Bool?
    let chart, satchel, medicalTaken: Bool
    let fuses, covers, quietLeft: Int
    let canWear: Bool
}

struct NavigationMap: Decodable {
    var position: MapLocation
    var home: MapLocation
    var baseName: String
    var selected: MapLocation
    var seconds: Int?
    var preview: [WorldPoint]
    var bounds: AtlasRect?
    var active: String
    var pins: [MapPin]
    var message: String
    var indoors: Bool
    var pushing: Bool
    var duskMessage: String
    var homeAction: String
    var driving: Bool
    var driveShort: Bool
    var fuelMessage: String
    var depotMessage: String
    var stations: [FuelStop]
    var works: [MapWork]?
    var patrol: [PatrolStop]?
    var linenOptions: [LinenOption]?
    var linenAlternate: [WorldPoint]?
    var linenCover: String?
    var canWear: Bool?
    var alleyTins: Int?
    var alleyTinSpot: WorldPoint?
    var tinHint: String?
    var depots: [DepotStop]
    var vehicles: [VehicleMarker]
}

struct VehicleMarker: Decodable, Identifiable {
    var id: String
    var name: String
    var x: Double
    var y: Double
    var oil: String
    var count: Int
    var capacity: Int
    var cargo: String?
}

struct FuelStop: Decodable, Identifiable {
    var id: String
    var name: String
    var x: Double
    var y: Double
    var stock: String
    var available: Bool
}

struct DepotStop: Decodable, Identifiable {
    var id: String
    var name: String
    var x: Double
    var y: Double
    var count: Int
}

struct LocationMenu: Decodable {
    var site: String?
    var title: String
    var area: String
    var name: String
    var saved: Bool
    var base: Bool
    var indoors: Bool
}

struct CitySurvey: Decodable {
    var size: Int
    var tiles: [CityTile]
}

struct CityTile: Decodable, Identifiable {
    var id: String
    var x: Int
    var y: Int
    var name: String
    var zone: Int
    var district: String
    var roads: [String]
    var current: Bool
    var base: Bool
    var visited: Bool
    var hops: Int
    var buildings: [String]
}

struct GateCall: Decodable, Equatable {
    let text: String
    let button: String
    let action: String
    let note: String
}

struct WatchStatus: Decodable, Equatable {
    struct LastHit: Decodable, Equatable {
        let source, location, health, tip: String
        let clock: String?
    }
    var lastHit: LastHit?
    var outerWalk: Bool?
    var day = 1
    var night = false
    var alive = false
    var ending: String?
    var place = "西岸街区"
    var base = "旧公寓"
    var clock = "08:00"
    var seconds = 135
    var mutation: Int?
    var exposure: Int?
    var cabinetReading: String?
    var life = 100
    var door = 96
    var maxDoor = 96
    var level = 1
    var alert = ""
    var routeName = ""
    var routeText = ""
    var shiftProgress: String?
    var shiftSummary: String?
    var relay: GateCall?
    var cartLoaded = false
    var driving = false
    var vehicleOil = "0.0"
    var vehicleCargo = ""
    var quietDriving = false
    var drivingMode = ""
    var goal = ""
    var tip = ""
    var text = ""
    var prompt = ""
    var baseNear = false
    var needsDoor = false
    var bows = false
    var bolts = 0
    var tins = 0
    var aiming = false
    var wraps: [Int] = []
    var queued = 0
    var bag: [String: Int] = [:]
    var timber = 0
    var part = ""
    var sound = true
    var watchLabel = "查看五家动向"
    var watched = 0
    var survived = 0
    var defeated = 0
    var searched = 0
    var crafted = 0
    var moves = 0
    var recruited = false
    var reason = ""
    var campaign: Bool?
    var chapter: String?
    var totalNights: Int?
    var outcomeText: String?
    var outcomeStory: String?
    var outcome: String?
    var completedDay: Int?
    var continued: Bool?
    var hasClassic: Bool?
    var hasCampaign: Bool?

    var mode: StreetMode { campaign == true ? .campaign : .classic }
    var nightCount: Int { totalNights ?? (mode == .campaign ? 15 : 3) }
    var cycleLabel: String { WorldEdition.daylight ? streetCopy("第\(nightWord(day))天", "Day \(day)") : streetCopy("第\(nightWord(day))轮", "Cycle \(day)") }
    var phaseLabel: String { if WorldEdition.daylight { return night ? streetCopy("守夜","Night watch") : streetCopy("白昼","Daylight") }; return night ? streetCopy("尸潮","Siege") : streetCopy("搜寻","Scavenge") }
    var recordsTitle: String {
        watched > 0 ? streetCopy("守望记录 · \(watched) 轮", "Siege log · \(watched)") : watchLabel
    }
    var victoryArtwork: String {
        guard mode == .campaign else { return "menu" }
        guard let outcome, ["together","apart","alone"].contains(outcome) else { return "campaign-power" }
        return "ending-"+outcome
    }
    func hasSave(_ slot: StreetMode) -> Bool {
        let active = mode == slot && (alive || ending != nil)
        return (slot == .campaign ? hasCampaign : hasClassic) ?? active
    }
}

struct Destination: Decodable, Identifiable {
    var id: String
    var name: String
}

struct WatchGroup: Decodable, Identifiable {
    let id: String
    let label: String
    let count: Int
}

struct WorkshopRecipe: Decodable, Identifiable {
    var id: String
    var name: String
    var icon: String
    var duration: Int
    var desc: String
    var cost: String
    var blocked: Bool
    var vehicle: Bool
}

struct EquipmentGrade: Decodable, Identifiable {
    var id: Int { tier }
    var name: String
    var tier: Int
    var cost: String
    var seconds: Int
    var effect: String
    var blocked: String
}

struct EquipmentFamily: Decodable, Identifiable {
    var id: String
    var name: String
    var icon: String
    var level: Int
    var items: [EquipmentGrade]
}

struct WorkshopJob: Decodable {
    var name: String
    var left: Int
    var duration: Int
}

struct Household: Decodable, Identifiable {
    var id: String
    var name: String
    var room: String
    var activity: String
    var tier: Int
    var hp: Int
    var max: Int
    var away: Bool
    var stock: String
    var missing: String
}

struct GateRecord: Decodable, Identifiable {
    var id: String
    var name: String
    var hp: Int
    var endHp: Int
    var tier: Int?
    var endTier: Int?
    var stock: Int
    var endStock: Int
    var blocked: Int
    var delivered: Int?
}

struct WatchRecord: Decodable, Identifiable {
    var relay: String?
    var id: Int { day }
    var day: Int
    var rows: [GateRecord]
    var vacant: Double?
    var foot: Int?
    var cart: Int?
    var motor: Int?
    var part: String?
}

struct StreetEvent: Decodable {
    var day: Int
    var clock: String
    var text: String
}

struct MaterialSelection: Decodable {
    var satchel: Bool?
    var stock: [String: Int]
    var selected: [String: Int]
    var capacity: Int
    var title: String
    var note: String
    var danger: String
    var confirm: String
    var fill: Bool
}

struct StockPay: Decodable, Identifiable {
    var id: String
    var name: String
    var blocked: String
}

struct Handcart: Decodable {
    var pushing: Bool
    var load: String
}

struct VehicleAction: Decodable, Identifiable {
    var id: String
    var label: String
    var icon: String
    var seconds: Double
    var blocked: String
}

struct VehicleInfo: Decodable {
    var id: String
    var name: String
    var fuel: String
    var battery: Int
    var kits: Int
    var mufflers: Int
    var oil: String
    var tank: Int
    var condition: Int
    var ready: Bool
    var driving: Bool
    var rate: String
    var noise: Double
    var muffler: Bool
    var cargo: String
    var count: Int
    var capacity: Int
    var actions: [VehicleAction]
}

struct SupplyDeal: Decodable {
    var goods: String
    var receive: String
    var du: String
    var share: String
    var seize: String
}

struct CampaignAction: Decodable, Identifiable {
    let id: String
    let group: String?
    let label: String
    let note: String
    let enabled: Bool
}

struct CampaignNeighbor: Decodable {
    let name: String
    let state: String
}

struct DistrictLetter: Decodable {
    let day: Int
    let title: String
    let from: String
    let to: String
    let state: String
    let note: String
    let slots: Int
    let carrier: String?

    var cargoSize: String {
        streetCopy("\(slots) 货位","\(slots) cargo slot"+(slots == 1 ? "" : "s"))
    }
}

struct ParcelReceipt: Decodable {
    let day: Int
    let text: String
}

struct CampaignJournal: Decodable {
    var shiftReceipt: String?
    var relayPlan: String?
    var relayReceipt: String?
    let chapter: String
    let story: String
    let art: String
    let goal: String
    let lights: String
    let actions: [CampaignAction]
    let neighbors: [CampaignNeighbor]
    let letters: [DistrictLetter]?
    let receipts: [ParcelReceipt]?
}

struct ProvisionRow: Decodable, Identifiable {
    let id, icon, name, detail: String
    let enabled: Bool
}

struct BodySupplies: Decodable {
    let fitness, satiety, hydration, mutation, exposure, rate: Int
    let diet: [String]
    let lots, tools: [ProvisionRow]
}

struct StreetDetails: Decodable {
    var survival: BodySupplies?
    var patrol: PatrolSupplies?
    var nearby: [MapMark] = []
    var event: MapMark?
    var drop: MapMark?
    var cache: MapMark?
    var names: [Destination] = []
    var city: CitySurvey?
    var location: LocationMenu?
    var current = ""
    var base = ""
    var stock: [String: Int] = [:]
    var stored: [String: Int] = [:]
    var recipes: [WorkshopRecipe] = []
    var equipment: [EquipmentFamily] = []
    var jobs: [WorkshopJob] = []
    var duskSupplies: [String] = []
    var watchForecast: [WatchGroup] = []
    var kits = 0
    var crate = 0
    var panels = 0
    var brace: String?
    var canRadio = false
    var lanDuty: String?
    var canAssign = false
    var pay: [StockPay] = []
    var cart: Handcart?
    var vehicle: VehicleInfo?
    var vehicles: [VehicleMarker] = []
    var supply: SupplyDeal?
    var materials: MaterialSelection?
    var neighbors: [Household] = []
    var watch: [WatchRecord] = []
    var events: [StreetEvent] = []
    var journal: [String] = []
    var campaign: CampaignJournal?
}

private final class StreetSound {
    private var clips: [String: [AVAudioPlayer]] = [:]
    private let engine = AVAudioEngine()
    private let synth = AVAudioPlayerNode()
    private let format = AVAudioFormat(standardFormatWithSampleRate: 22050, channels: 1)!
    private var tones: [Int: AVAudioPCMBuffer] = [:]

    init() {
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default)
        engine.attach(synth)
        engine.connect(synth, to: engine.mainMixerNode, format: format)
    }

    func load() {
        let names = ["swing", "hit", "counter", "finish", "heavyFinish", "fall", "heavyFall",
                     "guard", "gate", "breach", "hurt", "lan", "windup", "warning", "slam",
                     "braceSlam", "bowRelease", "boltHit", "tin", "siren", "allClear"]
        for name in names {
            guard let url = Bundle.main.url(forResource: name, withExtension: "m4a") else { continue }
            clips[name] = (0..<2).compactMap { _ in
                guard let player = try? AVAudioPlayer(contentsOf: url) else { return nil }
                player.prepareToPlay()
                return player
            }
        }
    }

    func foley(_ cue: String, volume: Double) {
        guard let players = clips[cue], let player = players.first(where: { !$0.isPlaying }) ?? players.first else { return }
        player.currentTime = 0
        player.volume = Float(min(1, volume))
        player.play()
    }

    func tone(_ pitch: Double, duration: Double) {
        let frames = AVAudioFrameCount(format.sampleRate * max(0.04, min(0.4, duration)))
        let key = Int(pitch) * 10000 + Int(frames)
        let buffer: AVAudioPCMBuffer
        if let cached = tones[key] {
            buffer = cached
        } else {
            guard let new = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames),
                  let samples = new.floatChannelData?[0] else { return }
            new.frameLength = frames
            for i in 0..<Int(frames) {
                let progress = Double(i) / Double(frames)
                let phase = Double(i) / format.sampleRate * pitch * (1 - 0.14 * progress)
                samples[i] = Float(sin(phase * 2 * .pi) * 0.084 * min(1, progress * 30) * pow(1 - progress, 2))
            }
            buffer = new
            tones[key] = new
        }
        if !engine.isRunning { try? engine.start() }
        guard engine.isRunning else { return }
        synth.scheduleBuffer(buffer, at: nil, options: .interrupts)
        if !synth.isPlaying { synth.play() }
    }

    func stop() {
        synth.stop()
        for players in clips.values { for player in players { player.stop() } }
    }
}

final class StreetEngine {
    private let context: JSContext
    private let api: JSValue
    private let decoder = JSONDecoder()
    private let audio: StreetSound
    private var errors: Set<String> = []

    enum BootError: LocalizedError {
        case script(String)
        var errorDescription: String? {
            if case let .script(name) = self { return "无法载入 \(name)。" }
            return nil
        }
    }

    init() throws {
        guard let context = JSContext() else { throw BootError.script("街区规则") }
        let audio = StreetSound()
        self.audio = audio
        self.context = context
        var exceptionText: String?
        context.exceptionHandler = { _, exception in
            exceptionText = exception?.toString()
        }
        let read: @convention(block) (String) -> String? = { UserDefaults.standard.string(forKey: $0) }
        let save: @convention(block) (String, String) -> Void = { UserDefaults.standard.set($1, forKey: $0) }
        let tone: @convention(block) (Double, Double) -> Void = { audio.tone($0, duration: $1) }
        let foley: @convention(block) (String, Double) -> Void = { audio.foley($0, volume: $1) }
        context.setObject(read, forKeyedSubscript: "emberLoad" as NSString)
        context.setObject(save, forKeyedSubscript: "emberSave" as NSString)
        context.setObject(tone, forKeyedSubscript: "emberTone" as NSString)
        context.setObject(foley, forKeyedSubscript: "emberFoley" as NSString)
        for name in ["engine-host", "localization", "city", "world", "households", "equipment", "survival", "campaign", "game"] {
            guard let url = Bundle.main.url(forResource: name, withExtension: "js") else { throw BootError.script(name) }
            context.evaluateScript(try String(contentsOf: url, encoding: .utf8), withSourceURL: url)
            if let error = exceptionText {
                NSLog("Ember Street boot %@: %@", name, error)
                throw BootError.script(name)
            }
            if name == "localization" {
                context.evaluateScript("GameText.setLanguage")?.call(withArguments: [GameLanguage.selected.rawValue])
            }
        }
        guard let api = context.objectForKeyedSubscript("emberGame"), api.isObject else {
            throw BootError.script("街区规则")
        }
        self.api = api
        context.exceptionHandler = { _, exception in NSLog("Ember Street rules: %@", exception?.toString() ?? "") }
        audio.load()
    }

    func action(_ name: String, _ value: Any = NSNull(), _ extra: Any = NSNull()) {
        api.invokeMethod("action", withArguments: [name, value, extra])
        if name == "sound", value as? Bool == false { audio.stop() }
    }

    func step(_ dt: TimeInterval) { api.invokeMethod("step", withArguments: [dt]) }
    func setLanguage(_ choice: GameLanguage) {
        context.evaluateScript("GameText.setLanguage")?.call(withArguments: [choice.rawValue])
    }
    func view() -> WorldFrame? { read("view", WorldFrame.self) }
    func status() -> WatchStatus? { read("status", WatchStatus.self) }
    func details() -> StreetDetails? { read("details", StreetDetails.self) }
    func cityArt(_ id: String) -> CityArt? { read("cityArt", CityArt.self, [id]) }
    func atlas() -> CityAtlas? { read("atlas", CityAtlas.self) }
    func mapState() -> NavigationMap? { read("mapState", NavigationMap.self) }

    private func read<T: Decodable>(_ method: String, _ type: T.Type, _ arguments: [Any] = []) -> T? {
        guard let value = api.invokeMethod(method, withArguments: arguments),
              value.isString, let raw = value.toString() else {
            if errors.insert(method).inserted { NSLog("Ember Street snapshot unavailable: %@", method) }
            return nil
        }
        do {
            return try decoder.decode(type, from: Data(raw.utf8))
        } catch {
            let message = "\(method): \(error)"
            if errors.insert(message).inserted { NSLog("Ember Street snapshot %@", message) }
            return nil
        }
    }
}

func gameSymbol(_ icon: String) -> String {
    switch icon {
    case "fitness": return "dumbbell.fill"
    case "mutation": return "waveform.path.ecg"
    case "injector": return "syringe.fill"
    case "water": return "drop.fill"
    case "dirtyWater": return "exclamationmark.triangle.fill"
    case "filter": return "line.3.horizontal.decrease.circle"
    case "stove": return "flame.fill"
    case "meat": return "fork.knife"
    case "apple": return "leaf.fill"
    case "patrolMap": return "map.fill"
    case "fuse": return "bolt.circle"
    case "shoeCovers": return "shoeprints.fill"
    case "satchel": return "bag.fill"
    case "door", "side": return "door.left.hand.open"
    case "home": return "house.fill"
    case "cross": return "cross.fill"
    case "washer": return "washer.fill"
    case "bread": return "oven.fill"
    case "basket": return "basket.fill"
    case "bed": return "bed.double.fill"
    case "office": return "building.2.fill"
    case "school": return "graduationcap.fill"
    case "book": return "book.fill"
    case "fireHelmet": return "fire.extinguisher.fill"
    case "exit": return "rectangle.portrait.and.arrow.right"
    case "arrow", "passage": return "arrow.right"
    case "search", "loot": return "shippingbox"
    case "bench", "tools": return "hammer"
    case "flag": return "flag.fill"
    case "person", "npc": return "person.fill"
    case "wood", "pile", "shelf": return "square.stack.3d.up"
    case "timber": return "rectangle.split.3x1.fill"
    case "key": return "key.fill"
    case "damper": return "link"
    case "muffler": return "engine.combustion.fill"
    case "consumption": return "gauge.with.dots.needle.67percent"
    case "ordinary": return "figure.stand"
    case "fast": return "figure.run"
    case "heavy": return "figure.strengthtraining.traditional"
    case "diverted": return "lightbulb.fill"
    case "metal": return "gearshape.2.fill"
    case "cloth", "wrap", "pads": return "bandage"
    case "food": return "fork.knife"
    case "parts": return "gearshape.fill"
    case "board", "wall": return "shield.lefthalf.filled"
    case "window": return "window.vertical.open"
    case "lamp": return "lantern.fill"
    case "bolt": return "arrow.forward"
    case "bow": return "scope"
    case "club": return "baseball.bat"
    case "med": return "cross.case"
    case "cart", "handcart": return "cart.fill"
    case "crate": return "shippingbox.fill"
    case "pickup": return "car.side.fill"
    case "sedan": return "car.fill"
    case "truck": return "truck.box.fill"
    case "fuel": return "fuelpump.fill"
    case "battery": return "battery.100percent"
    case "toolkit": return "wrench.and.screwdriver.fill"
    case "mute": return "speaker.slash.fill"
    case "brace": return "wrench.adjustable.fill"
    default: return "diamond.fill"
    }
}

struct MaterialKind: Identifiable {
    let id: String
    let name: String
    static let all: [MaterialKind] = [
        .init(id: "wood", name: "木料"), .init(id: "metal", name: "废铁"),
        .init(id: "cloth", name: "布料"), .init(id: "food", name: "罐头"),
        .init(id: "parts", name: "机件"), .init(id: "pads", name: "敷料"),
    ]
}
