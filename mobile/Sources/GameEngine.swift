import AVFoundation
import JavaScriptCore
import SpriteKit
import SwiftUI
import UIKit

struct WorldPoint: Decodable {
    var x: Double
    var y: Double
}

struct MapMark: Decodable, Identifiable {
    var id: String
    var type: String
    var x: Double
    var y: Double
    var label: String?
    var empty: Bool?
    var icon: String?
    var lift: Double?

    var title: String { label ?? id }
    var symbol: String { gameSymbol(icon ?? type) }
}

struct WorldActor: Decodable {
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
    var aiming: Bool
    var range: Double
    var warning: ThreatZone?
    var effects: [WorldEffect]
    var night: Bool
    var lamp: Bool
    var door: WorldPoint
    var atBase: Bool
}

struct VehicleFrame: Decodable {
    var id: String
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

struct MapLocation: Decodable {
    var x: Double
    var y: Double
    var id: String?
    var name: String
    var area: String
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

struct WatchStatus: Decodable, Equatable {
    var day = 1
    var night = false
    var alive = false
    var ending: String?
    var place = "西岸街区"
    var base = "旧公寓"
    var clock = "08:00"
    var seconds = 135
    var life = 100
    var door = 96
    var maxDoor = 96
    var level = 1
    var alert = ""
    var routeName = ""
    var routeText = ""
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
}

struct Destination: Decodable, Identifiable {
    var id: String
    var name: String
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

struct StreetDetails: Decodable {
    var nearby: [MapMark] = []
    var event: MapMark?
    var drop: MapMark?
    var cache: WorldPoint?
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
                     "braceSlam", "bowRelease", "boltHit", "tin"]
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
        for name in ["engine-host", "city", "world", "households", "equipment", "game"] {
            guard let url = Bundle.main.url(forResource: name, withExtension: "js") else { throw BootError.script(name) }
            context.evaluateScript(try String(contentsOf: url, encoding: .utf8), withSourceURL: url)
            if let error = exceptionText {
                NSLog("Ember Street boot %@: %@", name, error)
                throw BootError.script(name)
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
    case "door", "side": return "door.left.hand.open"
    case "exit": return "rectangle.portrait.and.arrow.right"
    case "arrow", "passage": return "arrow.right"
    case "search", "loot": return "shippingbox"
    case "bench", "tools": return "hammer"
    case "flag": return "flag.fill"
    case "person", "npc": return "person.fill"
    case "wood", "pile", "shelf": return "square.stack.3d.up"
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
