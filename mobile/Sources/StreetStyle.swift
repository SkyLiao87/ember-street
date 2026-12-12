import SwiftUI
import UIKit
import JavaScriptCore

enum GameLanguage: String {
    case english = "en"
    case chinese = "zh-Hans"

    static let key = "ember-street.single.v1.language"
    static var selected = GameLanguage(rawValue: UserDefaults.standard.string(forKey: key) ?? "") ?? .english
}

enum WorldEdition {
    static let key = "ember-street.single.v1.edition"
    static var daylight: Bool { UserDefaults.standard.string(forKey:key) == "daylight" }
}

private enum GameCopy {
    static let context: JSContext? = {
        guard let url = Bundle.main.url(forResource: "localization", withExtension: "js"),
              let source = try? String(contentsOf: url, encoding: .utf8), let context = JSContext() else { return nil }
        context.evaluateScript(source, withSourceURL: url)
        return context
    }()
    static var cache: [String: String] = [:]
}

func streetText(_ source: String) -> String {
    guard (GameLanguage.selected == .english || WorldEdition.daylight), source.unicodeScalars.contains(where: { (0x3400...0x9FFF).contains($0.value) }) else { return source }
    let key=GameLanguage.selected.rawValue + (WorldEdition.daylight ? "/day/" : "/night/") + source
    if let result = GameCopy.cache[key] { return result }
    GameCopy.context?.evaluateScript("GameText.setDaylight")?.call(withArguments:[WorldEdition.daylight])
    let result = GameCopy.context?.evaluateScript("GameText.text")?.call(withArguments: [source, GameLanguage.selected.rawValue])?.toString() ?? source
    if GameCopy.cache.count >= 2048 { GameCopy.cache.removeAll(keepingCapacity: true) }
    GameCopy.cache[key] = result
    return result
}

func streetCaption(_ source: String) -> Text { Text(verbatim: streetText(source)) }
func streetCopy(_ chinese: String, _ english: String) -> String { GameLanguage.selected == .english ? english : chinese }

enum StreetInk {
    static var paper: UIColor { WorldEdition.daylight ? UIColor(red: 238/255, green: 237/255, blue: 222/255, alpha: 1) : UIColor(red:0.072,green:0.11,blue:0.14,alpha:1) }
    static var base: Color { Color(uiColor:paper) }
    static var plate: Color { WorldEdition.daylight ? Color(red: 247/255, green: 246/255, blue: 236/255) : Color(red:0.113,green:0.16,blue:0.19) }
    static var border: Color { WorldEdition.daylight ? Color(red: 185/255, green: 193/255, blue: 176/255) : Color(red:0.27,green:0.34,blue:0.36) }
    static var ink: Color { WorldEdition.daylight ? Color(red: 38/255, green: 59/255, blue: 50/255) : Color(red:0.86,green:0.90,blue:0.88) }
    static var muted: Color { WorldEdition.daylight ? Color(red: 84/255, green: 99/255, blue: 89/255) : Color(red:0.66,green:0.72,blue:0.73) }
    static var accent: Color { WorldEdition.daylight ? Color(red: 47/255, green: 78/255, blue: 64/255) : Color(red:0.70,green:0.80,blue:0.74) }
    static var ember: Color { WorldEdition.daylight ? Color(red: 148/255, green: 73/255, blue: 47/255) : Color(red:0.91,green:0.68,blue:0.45) }
    static var sage: Color { WorldEdition.daylight ? Color(red: 70/255, green: 109/255, blue: 82/255) : Color(red:0.51,green:0.73,blue:0.63) }
    static var hazard: Color { WorldEdition.daylight ? Color(red: 143/255, green: 55/255, blue: 44/255) : Color(red:0.96,green:0.58,blue:0.46) }
}

enum StreetArt {
    private static let archive = NSCache<NSString, UIImage>()
    static func image(_ name: String) -> UIImage? {
        if let saved = archive.object(forKey: name as NSString) { return saved }
        guard let url = Bundle.main.url(forResource: name, withExtension: "jpg"),
              let image = UIImage(contentsOfFile: url.path) else { return nil }
        archive.setObject(image, forKey: name as NSString)
        return image
    }
}

func calligraphy(_ size: CGFloat) -> Font { .custom("SongtiSC-Black", fixedSize: size) }
func tabular(_ size: CGFloat) -> Font { .system(size: size, weight: .semibold, design: .monospaced) }
func nightWord(_ day: Int) -> String {
    let opening = ["", "一", "二", "三"]
    return opening.indices.contains(day) ? opening[day] : String(day)
}

struct Artwork: View {
    let name: String
    var focal: Alignment = .center
    var body: some View {
        GeometryReader { g in
            let key = (name == "arrival" && !WorldEdition.daylight) ? "menu" : name
            if let image = (WorldEdition.daylight ? StreetArt.image("day-"+key) : nil) ?? StreetArt.image(key) {
                Image(uiImage: image)
                    .resizable().scaledToFill()
                    .frame(width: g.size.width, height: g.size.height, alignment: focal)
                    .clipped()
            } else {
                StreetInk.base
            }
        }
        .accessibilityHidden(true)
    }
}

struct StreetButton: View {
    var title: String
    var icon: String = ""
    var primary = false
    var tint: Color = StreetInk.accent
    var identifier = ""
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 8) {
                if !icon.isEmpty { Image(systemName: icon).font(.system(size: 13, weight: .semibold)) }
                streetCaption(title).lineLimit(2)
            }
            .font(.system(size: 14, weight: .semibold))
            .frame(maxWidth: .infinity)
            .frame(minHeight: 44)
            .padding(.horizontal, 10)
        }
        .buttonStyle(StencilledButton(primary: primary, tint: tint))
        .accessibilityIdentifier(identifier)
    }
}

struct StencilledButton: ButtonStyle {
    var primary = false
    var tint = StreetInk.accent
    @Environment(\.isEnabled) private var enabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .foregroundStyle(primary ? StreetInk.base : tint)
            .background {
                FieldPlate(cut: 7)
                    .fill(primary ? tint : StreetInk.plate.opacity(0.94))
                    .overlay { FieldPlate(cut: 7).strokeBorder(tint.opacity(primary ? 0.9 : 0.54), lineWidth: 1) }
            }
            .opacity(enabled ? (configuration.isPressed ? 0.73 : 1) : 0.44)
    }
}

struct FieldPlate: InsettableShape {
    var cut: CGFloat = 9
    var insetAmount: CGFloat = 0

    func path(in rect: CGRect) -> Path {
        let r = rect.insetBy(dx: insetAmount, dy: insetAmount)
        let c = min(cut,r.width/3,r.height/3)
        var path = Path()
        for (i,p) in [CGPoint(x:r.minX+c,y:r.minY),CGPoint(x:r.maxX,y:r.minY),CGPoint(x:r.maxX,y:r.maxY-c),
                      CGPoint(x:r.maxX-c,y:r.maxY),CGPoint(x:r.minX,y:r.maxY),CGPoint(x:r.minX,y:r.minY+c)].enumerated() {
            if i == 0 { path.move(to: p) } else { path.addLine(to: p) }
        }
        path.closeSubpath()
        return path
    }

    func inset(by amount: CGFloat) -> some InsettableShape {
        var result = self
        result.insetAmount += amount
        return result
    }
}

struct StreetRule: View {
    var tint = StreetInk.border
    var body: some View {
        HStack(spacing: 4) {
            Rectangle().fill(tint.opacity(0.65)).frame(width: 20, height: 1)
            Rectangle().fill(tint).frame(width: 5, height: 5).rotationEffect(.degrees(45))
            Rectangle().fill(tint.opacity(0.53)).frame(maxWidth: .infinity).frame(height: 1)
        }
        .accessibilityHidden(true)
    }
}

func nightProgressText(_ completed: Int, total: Int) -> String {
    total > 0 && completed <= total ? "\(completed) / \(total)" : String(completed)
}

struct NightPips: View {
    let completed: Int
    let day: Int
    var night = false
    var total = 3
    var body: some View {
        if total == 3 {
            classic
        } else {
            HStack(spacing: 6) {
                Image(systemName: total == 0 ? "infinity" : "shield")
                Text(nightProgressText(completed,total:total)).font(tabular(11))
                if total > 0 && completed <= total {
                    HStack(spacing: 3) {
                        ForEach([3,7,11,15], id: \.self) { last in
                            Capsule().fill(completed >= last ? StreetInk.sage : StreetInk.border)
                                .frame(width: 8, height: 3)
                        }
                    }
                }
            }
            .font(.system(size: 10, weight: .semibold)).foregroundStyle(StreetInk.accent)
            .accessibilityLabel(streetCopy("守过 \(completed) 轮", "Sieges survived · \(completed)"))
        }
    }

    private var classic: some View {
        HStack(spacing: 6) {
            ForEach(1...3, id: \.self) { index in
                Image(systemName: index <= completed ? "checkmark" : "shield.fill")
                    .font(.system(size: 9, weight: .bold))
                    .frame(width: 24, height: 18)
                    .foregroundStyle(index <= completed || index == day ? StreetInk.base : StreetInk.muted)
                    .background {
                        FieldPlate(cut: 4).fill(index <= completed ? StreetInk.sage :
                            index == day ? (night ? StreetInk.ember : StreetInk.accent) : StreetInk.plate)
                    }
            }
        }
        .accessibilityLabel(streetText("已守过 \(completed) 轮，共三轮"))
    }
}

struct Meter: View {
    let current: Int
    let total: Int
    let color: Color
    var body: some View {
        GeometryReader { g in
            let fraction = Double(max(0,min(total,current))) / Double(max(1,total))
            ZStack(alignment: .leading) {
                Rectangle().fill(StreetInk.border.opacity(0.48))
                Rectangle().fill(color).frame(width: g.size.width * fraction)
                HStack(spacing: 0) {
                    ForEach(0..<9) { _ in
                        Spacer(minLength: 0)
                        Rectangle().fill(StreetInk.base.opacity(0.58)).frame(width: 1)
                    }
                }
            }
        }
        .frame(height: 4)
        .accessibilityHidden(true)
    }
}

struct PanelRow: View {
    let icon: String
    let title: String
    var detail = ""
    var tail = ""
    var available = true
    var action: (() -> Void)? = nil

    private var content: some View {
        HStack(spacing: 10) {
            FieldPlate(cut: 5).fill(StreetInk.base)
                .frame(width: 37,height: 35)
                .overlay { Image(systemName: icon).font(.system(size: 15, weight: .semibold)).foregroundStyle(StreetInk.accent) }
            VStack(alignment: .leading, spacing: 3) {
                streetCaption(title).font(.system(size: 14, weight: .semibold)).foregroundStyle(StreetInk.ink)
                if !detail.isEmpty {
                    streetCaption(detail).font(.system(size: 11)).foregroundStyle(StreetInk.muted).fixedSize(horizontal: false, vertical: true)
                }
            }
            Spacer(minLength: 4)
            if !tail.isEmpty {
                streetCaption(tail).font(tabular(12)).foregroundStyle(StreetInk.accent)
            } else if action != nil {
                Image(systemName: "chevron.right").font(.system(size: 10, weight: .bold)).foregroundStyle(StreetInk.accent)
            }
        }
        .padding(.horizontal, 8).padding(.vertical, 5)
        .frame(minHeight: 46)
        .background(StreetInk.plate.opacity(0.94))
        .overlay(alignment: .bottom) { Rectangle().fill(StreetInk.border.opacity(0.55)).frame(height: 1) }
        .contentShape(Rectangle())
    }

    var body: some View {
        if let action {
            Button(action: action) { content }
                .buttonStyle(.plain).disabled(!available)
                .opacity(available ? 1 : 0.47)
        } else {
            content
        }
    }
}
