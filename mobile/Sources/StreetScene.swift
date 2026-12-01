import SpriteKit
import UIKit

final class StreetScene: SKScene, UIGestureRecognizerDelegate {
    var advance: ((TimeInterval) -> WorldFrame?)?
    var cityArt: ((String) -> CityArt?)?
    var useMark: ((String) -> Void)?
    var walk: ((WorldPoint) -> Void)?
    var hold: ((WorldPoint) -> Void)?
    var reducedMotion = false

    private let field = SKNode()
    private let map = SKSpriteNode()
    private let glow = SKSpriteNode()
    private let hero = SKSpriteNode()
    private var vehicles: [String:(sprite: SKSpriteNode, layer: CityLayer)] = [:]
    private let shadows = SKNode()
    private let markers = SKNode()
    private let effects = SKNode()
    private let aim = SKShapeNode()
    private let route = SKShapeNode(circleOfRadius: 5.5)
    private let guideHalo = SKShapeNode()
    private let guideStroke = SKShapeNode()
    private var actors: [SKSpriteNode] = []
    private var points: [(MapMark, CGPoint, SKNode)] = []
    private var markerKey = ""
    private var lastFrame: WorldFrame?
    private var textures: [String: SKTexture] = [:]
    private struct CityLayer {
        let texture: SKTexture
        let frame: CGRect
        let depth: CGFloat
        let building: Bool
    }
    private final class CityBitmaps {
        let layers: [CityLayer]
        init(_ layers: [CityLayer]) { self.layers = layers }
    }
    private let cityTextures = NSCache<NSString, CityBitmaps>()
    private var cityNodes: [String: [(sprite: SKSpriteNode, building: Bool)]] = [:]
    private var last: TimeInterval = 0
    private var sinceFrame = 0.0
    private var drawnTime = 0.0
    private var cameraOrigin = CGPoint.zero
    private var locationPress: UILongPressGestureRecognizer?
    private weak var activeTouch: UITouch?
    private var touchOrigin: CGPoint?
    private let cream = UIColor(red: 0.98, green: 0.90, blue: 0.74, alpha: 1)
    private let copper = UIColor(red: 1, green: 0.65, blue: 0.36, alpha: 1)

    override func didMove(to view: SKView) {
        view.ignoresSiblingOrder = true
        view.isMultipleTouchEnabled = true
        view.preferredFramesPerSecond = 60
        last = 0
        if locationPress == nil {
            let press=UILongPressGestureRecognizer(target:self,action:#selector(holdGround(_:)))
            press.minimumPressDuration=0.48
            press.allowableMovement=10
            press.delegate=self
            view.addGestureRecognizer(press)
            locationPress=press
        }
        guard field.parent == nil else { return }
        scaleMode = .resizeFill
        addChild(field)
        field.addChild(map)
        map.anchorPoint = CGPoint(x: 466.0 / 1500, y: 1 - 245.0 / 840)
        map.size = CGSize(width: 1500, height: 840)
        map.zPosition = -9000
        cityTextures.countLimit = 30
        field.addChild(glow)
        glow.texture = lanternTexture()
        glow.blendMode = .add
        glow.zPosition = -7500
        field.addChild(shadows)
        shadows.zPosition = -7000
        field.addChild(aim)
        aim.zPosition = -6500
        field.addChild(route)
        route.fillColor = copper.withAlphaComponent(0.28)
        route.strokeColor = cream
        route.lineWidth = 1.8
        route.zPosition = -6000
        field.addChild(guideHalo)
        guideHalo.zPosition = -6160
        guideHalo.strokeColor = cream
        guideHalo.lineWidth = 7
        guideHalo.lineCap = .round
        guideHalo.lineJoin = .round
        field.addChild(guideStroke)
        guideStroke.zPosition = -6150
        guideStroke.strokeColor = UIColor(red:0.20,green:0.41,blue:0.31,alpha:1)
        guideStroke.lineWidth = 4
        guideStroke.lineCap = .round
        guideStroke.lineJoin = .round
        field.addChild(hero)
        field.addChild(markers)
        markers.zPosition = 10000
        field.addChild(effects)
        effects.zPosition = 11000
        backgroundColor = StreetInk.paper
    }

    func warmup(_ finished: @escaping () -> Void) {
        let maps = ["home", "clinic", "garage", "annex-man", "annex-lan", "annex-du", "annex-qiao"]
        let actors = ["you", "npc", "porter", "foe", "heavy"]
        let names = maps.map { "map-"+$0 } +
            actors.flatMap { kind in (0..<3).map { "actor-\(kind)-\($0)" } } +
            ["actor-sleep-0", "actor-windup-0", "actor-cart-0"]
        for name in names { textures[name] = SKTexture(imageNamed: name) }
        SKTexture.preload(Array(textures.values), withCompletionHandler: finished)
    }

    override func update(_ currentTime: TimeInterval) {
        let dt = last > 0 ? min(0.05, max(0, currentTime - last)) : 0
        last = currentTime
        sinceFrame += dt
        if let value = advance?(dt) {
            sinceFrame = 0
            let changed = value.place != lastFrame?.place || value.citySeed != lastFrame?.citySeed
            lastFrame = value
            if changed {
                setupMap(value)
            }
        }
        guard let frame = lastFrame else { return }
        drawnTime += dt
        layoutCamera(frame,dt:dt,immediate:dt == 0)
        if sinceFrame == 0 || dt == 0 {
            if frame.outdoor { drawCity(frame) }
            drawFrame(frame)
        }
    }

    private func setupMap(_ value: WorldFrame) {
        map.isHidden = value.outdoor
        if let room = value.roomArt {
            map.texture = SKTexture(imageNamed:"map-room-"+room)
        } else {
            map.texture = textures["map-"+(value.template ?? value.place)]
        }
        for layers in cityNodes.values { layers.forEach { $0.sprite.removeFromParent() } }
        cityNodes.removeAll(keepingCapacity:true)
        cameraOrigin = .zero
        markerKey = ""
    }

    private func makeLayers(_ parcel: CityParcel, seed: UInt32) -> [CityLayer] {
        let key = "\(seed)/\(parcel.id)" as NSString
        if let saved = cityTextures.object(forKey:key) { return saved.layers }
        guard let art = cityArt?(parcel.id) else { return [] }
        var layers = [raster(art.terrain,depth:-9000,building:false)]
        for item in art.scenery where !item.faces.isEmpty {
            let depth = 1000 - project(item.x,item.y,false).y
            layers.append(raster(item.faces,depth:depth,building:item.site != nil))
        }
        cityTextures.setObject(CityBitmaps(layers),forKey:key)
        return layers
    }

    private func raster(_ faces: [CityFace], depth: CGFloat, building: Bool) -> CityLayer {
        func plane(_ p: [Double]) -> CGPoint {
            let q = project(p[0],p[1],false)
            return CGPoint(x:q.x,y:q.y+p[2]*43)
        }
        let points = faces.flatMap { $0.points.map(plane) }
        let minX = floor(points.map(\.x).min() ?? 0)-2, minY = floor(points.map(\.y).min() ?? 0)-2
        let maxX = ceil(points.map(\.x).max() ?? 0)+2, maxY = ceil(points.map(\.y).max() ?? 0)+2
        let box = CGRect(x:minX,y:minY,width:maxX-minX,height:maxY-minY)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 0.8
        let canvas = UIGraphicsImageRenderer(size:box.size,format:format)
        let image = canvas.image { output in
            let context = output.cgContext
            context.translateBy(x:-box.minX,y:box.maxY)
            context.scaleBy(x:1,y:-1)
            context.setLineWidth(1)
            context.setLineJoin(.round)
            for face in faces {
                context.beginPath()
                context.addLines(between:face.points.map(plane))
                context.closePath()
                context.setFillColor(cityColor(face.fill))
                if let stroke = face.stroke {
                    context.setStrokeColor(cityColor(stroke))
                    context.drawPath(using: .fillStroke)
                } else {
                    context.fillPath()
                }
            }
        }
        return CityLayer(texture:SKTexture(image:image),frame:box,depth:depth,building:building)
    }

    private func drawCity(_ value: WorldFrame) {
        let scale=field.xScale
        let viewport = CGRect(x:-field.position.x/scale,y:-field.position.y/scale,
                              width:size.width/scale,height:size.height/scale).insetBy(dx:-90,dy:-90)
        let player=project(value.player.x,value.player.y,false)
        var visible=Set<String>()
        for parcel in value.parcels {
            let origin=project(parcel.x,parcel.y,false)
            let area=CGRect(x:origin.x-500,y:origin.y-610,width:1450,height:800)
            guard viewport.intersects(area) else { continue }
            visible.insert(parcel.id)
            if cityNodes[parcel.id] == nil {
                cityNodes[parcel.id] = makeLayers(parcel,seed:value.citySeed).enumerated().map { index, layer in
                    let sprite=SKSpriteNode(texture:layer.texture,size:layer.frame.size)
                    sprite.anchorPoint = .zero
                    sprite.position=CGPoint(x:origin.x+layer.frame.minX,y:origin.y+layer.frame.minY)
                    sprite.zPosition = index==0 ? layer.depth-(origin.y/10000) : layer.depth-origin.y
                    field.addChild(sprite)
                    return (sprite,layer.building)
                }
            }
            for layer in cityNodes[parcel.id] ?? [] {
                layer.sprite.color=StreetInk.slate
                layer.sprite.colorBlendFactor=value.night ? 0.42 : 0
                let peek=CGPoint(x:player.x,y:player.y+18)
                let covering=layer.building && layer.sprite.zPosition>1000-player.y && layer.sprite.frame.insetBy(dx:7,dy:3).contains(peek)
                layer.sprite.alpha=covering ? 0.56 : 1
            }
        }
        for id in cityNodes.keys.filter({!visible.contains($0)}) {
            cityNodes.removeValue(forKey:id)?.forEach { $0.sprite.removeFromParent() }
        }
    }

    private func cityColor(_ hex: String) -> CGColor {
        let rgb = UInt32(hex.dropFirst(), radix: 16) ?? 0
        return UIColor(red: CGFloat(rgb >> 16)/255, green: CGFloat((rgb >> 8) & 255)/255,
                       blue: CGFloat(rgb & 255)/255, alpha: 1).cgColor
    }

    private func drawFrame(_ frame: WorldFrame) {
        let inside = !frame.outdoor
        let player = project(frame.player.x, frame.player.y, inside)
        let night = frame.night
        map.color = StreetInk.slate
        map.colorBlendFactor = night ? 0.38 : 0
        backgroundColor = inside ? (night ? StreetInk.slate : StreetInk.paper) : UIColor(cgColor:cityColor(night ? "#818f84" : "#cdd3ba"))
        glow.alpha = night && frame.atBase ? (frame.lamp ? 0.64 : 0.30) : 0
        let glowSize = frame.lamp ? 290.0 : 196.0
        glow.size = CGSize(width: glowSize, height: glowSize * 0.72)
        glow.position = inside ? project(2.24, 4.65, true) : project(frame.door.x,frame.door.y,false)
        glow.position.y += 23

        showActor(hero, kind: "you", position: player, walking: frame.moving, dir: frame.dir, inside: inside)
        hero.isHidden = frame.vehicles.contains(where:\.driving)
        for entry in vehicles.values { entry.sprite.isHidden=true }
        for car in frame.vehicles where hypot(car.x-frame.player.x,car.y-frame.player.y)<28 {
            if vehicles[car.id]==nil, let faces=cityArt?(car.id)?.scenery.first?.faces {
                let layer=raster(faces,depth:0,building:false)
                let sprite=SKSpriteNode(texture:layer.texture,size:layer.frame.size)
                sprite.anchorPoint = .zero
                field.addChild(sprite)
                vehicles[car.id]=(sprite,layer)
            }
            if let (sprite,layer)=vehicles[car.id] {
                let p=project(car.x,car.y,false)
                sprite.isHidden=false
                sprite.xScale=Double(car.dir)
                sprite.position=CGPoint(x:p.x+layer.frame.minX*Double(car.dir),y:p.y+layer.frame.minY)
                sprite.zPosition=1000-p.y
                sprite.color=StreetInk.slate
                sprite.colorBlendFactor=night ? 0.29 : 0
            }
        }
        let roster = frame.people.map { ($0, $0.mode == "pursuing" ? "porter" : "npc") } +
            frame.foes.map { person in
                let kind = person.sleep == true ? "sleep" :
                    (person.windup ?? 0) > 0 ? "windup" : person.elite == true ? "heavy" : "foe"
                return (person, kind)
            } + (frame.cart.map { [($0, "cart")] } ?? [])
        for (i, entry) in roster.enumerated() {
            if actors.count == i {
                let sprite = SKSpriteNode()
                field.addChild(sprite)
                actors.append(sprite)
            }
            let (actor, kind) = entry
            var whereAt = project(actor.x, actor.y, inside)
            if kind == "cart", actor.pushing == true { whereAt.x += Double(frame.dir) * 38 }
            let motion = kind == "foe" || kind == "heavy" || kind == "porter" || (kind == "npc" && actor.mode != "home")
            showActor(actors[i], kind: kind, position: whereAt, walking: motion,
                      dir: (whereAt.x > player.x ? -1 : 1), inside: inside)
        }
        for actor in actors.dropFirst(roster.count) { actor.isHidden = true }

        route.isHidden = frame.target == nil
        if let p = frame.target { route.position = project(p.x, p.y, inside) }
        guideHalo.isHidden = frame.route.count < 2
        guideStroke.isHidden = guideHalo.isHidden
        if !guideHalo.isHidden {
            let path=CGMutablePath()
            path.addLines(between:frame.route.map { project($0.x,$0.y,inside) })
            guideHalo.path=path
            guideStroke.path=path.copy(dashingWithPhase:0,lengths:[12,9])
        }
        aim.isHidden = !frame.aiming
        if frame.aiming {
            aim.path = zone(x: frame.player.x, y: frame.player.y, radius: frame.range, inside: inside)
            aim.strokeColor = cream.withAlphaComponent(0.66)
            aim.fillColor = copper.withAlphaComponent(0.08)
            aim.lineWidth = 2
        }
        drawMarkers(frame, player: player)
        drawEffects(frame, player: player)
    }

    private func showActor(_ sprite: SKSpriteNode, kind: String, position: CGPoint, walking: Bool, dir: Int, inside: Bool) {
        let index = walking && !reducedMotion ? (Int(drawnTime * 9) % 2 + 1) : 0
        sprite.isHidden = false
        sprite.texture = textures["actor-\(kind)-\(index)"] ?? textures["actor-\(kind)-0"]
        sprite.position = position
        sprite.anchorPoint = CGPoint(x: 0.5, y: 1.0/6)
        let scale = inside ? 1.45 : 1.50
        sprite.size = CGSize(width: 64 * scale, height: 72 * scale)
        sprite.xScale = dir < 0 ? -1 : 1
        sprite.zPosition = 1000 - position.y
    }

    private func drawMarkers(_ frame: WorldFrame, player: CGPoint) {
        let key = GameLanguage.selected.rawValue + "\(frame.night)" + frame.marks.map { "\($0.id)\($0.x)\($0.y)\($0.empty == true)\($0.title)\($0.lift ?? 0)" }.joined(separator: "|")
        if key != markerKey {
            markerKey = key
            markers.removeAllChildren()
            points = frame.marks.filter { mark in
                mark.empty != true && !(frame.night && mark.type == "side")
            }.map { mark in
                let foot = project(mark.x, mark.y, !frame.outdoor)
                let node = markerNode(mark, foot: foot)
                markers.addChild(node)
                return (mark, foot, node)
            }
        }
        for (mark, foot, node) in points {
            let distance = hypot(foot.x-player.x, foot.y-player.y)
            let near = distance < (frame.outdoor ? 218 : 142)
            let important = ["event", "pickup", "vehicle", "door", "exit", "bench"].contains(mark.type)
            node.isHidden = frame.outdoor && distance>425
            node.alpha = frame.night && mark.type == "loot" ? 0.4 : (near || important ? 1 : 0.73)
            node.childNode(withName: "label")?.isHidden = !(near || mark.type == "event")
        }
    }

    private func markerNode(_ mark: MapMark, foot: CGPoint) -> SKNode {
        let node = SKNode()
        node.position = foot
        let lift=CGFloat(mark.lift ?? 0)*1.6
        let highlight = mark.type == "event" || mark.type == "bench" || mark.type == "npc"
        let color = UIColor(highlight ? StreetInk.ember : StreetInk.accent)
        let base = SKShapeNode(ellipseOf: CGSize(width: 17, height: 7))
        base.lineWidth = 1.5
        base.strokeColor = color
        base.fillColor = color.withAlphaComponent(0.24)
        node.addChild(base)
        let stem = CGMutablePath()
        stem.move(to: CGPoint(x: 0, y: 4))
        stem.addLine(to: CGPoint(x: 0, y: 19+lift))
        let line = SKShapeNode(path: stem)
        line.lineWidth = 1.4
        line.strokeColor = color.withAlphaComponent(0.66)
        node.addChild(line)
        let chip = SKShapeNode(rectOf: CGSize(width: 33, height: 30), cornerRadius: 5)
        chip.position.y = 32+lift
        chip.name = "chip"
        chip.strokeColor = color.withAlphaComponent(0.8)
        chip.fillColor = StreetInk.paper
        chip.lineWidth = 1.5
        node.addChild(chip)
        if let image = UIImage(systemName: mark.symbol, withConfiguration: UIImage.SymbolConfiguration(pointSize: 22, weight: .semibold)) {
            let sprite = SKSpriteNode(texture: SKTexture(image: image.withTintColor(color, renderingMode: .alwaysOriginal)))
            let width = 20.0
            sprite.size = CGSize(width: width, height: width * image.size.height / image.size.width)
            chip.addChild(sprite)
        }
        let text = ["vehicle","depot"].contains(mark.type) ? mark.title :
            mark.title.replacingOccurrences(of: "进入", with: "").components(separatedBy: " · ").first ?? mark.title
        let label = phrase(text, at: CGPoint(x: 0, y: 62+lift), color: color, width: 155.0, backingColor: StreetInk.paper)
        label.name = "label"
        node.addChild(label)
        return node
    }

    private func drawEffects(_ frame: WorldFrame, player: CGPoint) {
        effects.removeAllChildren()
        shadows.removeAllChildren()
        let inside = !frame.outdoor
        if let threat = frame.warning {
            let ring = SKShapeNode(path: zone(x: threat.x, y: threat.y, radius: threat.radius, inside: inside))
            ring.lineWidth = threat.heavy ? 6 : 3.5
            ring.strokeColor = UIColor(red: 1, green: 0.34, blue: 0.24, alpha: 1)
            ring.fillColor = UIColor(red: 0.52, green: 0.10, blue: 0.08, alpha: threat.heavy ? 0.46 : 0.23)
            shadows.addChild(ring)
        }
        for e in frame.effects {
            let position = project(e.x, e.y, inside)
            let strength = max(0, min(1, e.time / e.life))
            switch e.kind {
            case "swing":
                let path = CGMutablePath()
                let angle = -(e.angle ?? 0)
                path.addArc(center: .zero, radius: 32 + (1-strength)*16,
                            startAngle: angle-0.86, endAngle: angle+0.75, clockwise: false)
                let slash = SKShapeNode(path: path)
                slash.position = CGPoint(x: position.x, y: position.y+23)
                slash.strokeColor = e.connected == true ? copper : cream
                slash.glowWidth = 1.2
                slash.lineWidth = 3.8
                slash.alpha = max(0.32, strength)
                effects.addChild(slash)
            case "down":
                let corpse = SKSpriteNode(texture: textures["actor-sleep-0"], size: CGSize(width: 89, height: 100))
                corpse.position = CGPoint(x: position.x, y: position.y+34)
                corpse.alpha = strength
                shadows.addChild(corpse)
            default:
                if ["hit", "hurt", "counter", "gate-hit", "slam", "gate-break", "bolt-hit"].contains(e.kind ?? "") {
                    let ring = SKShapeNode(ellipseOf: CGSize(width: 25 + 21*(1-strength), height: 16 + 12*(1-strength)))
                    ring.position = CGPoint(x: position.x, y: position.y+18)
                    ring.strokeColor = e.kind == "hurt" ? .systemRed : copper
                    ring.lineWidth = 3
                    ring.alpha = strength
                    effects.addChild(ring)
                }
            }
            if let word = e.word {
                let y = position.y + 56 + (reducedMotion ? 0 : 18*(1-strength))
                let tag = phrase(word, at: CGPoint(x: position.x, y: y),
                                 color: e.kind == "hurt" ? .systemPink : cream, width: 162)
                tag.alpha = max(0.40, strength)
                effects.addChild(tag)
            }
        }
        if let progress = frame.search {
            let strip = SKShapeNode(rectOf: CGSize(width: 47, height: 7), cornerRadius: 2.0)
            strip.position = CGPoint(x: player.x, y: player.y + 52)
            strip.fillColor = .black
            strip.lineWidth = 1.5
            strip.strokeColor = cream
            let amount = max(0, 45*progress)
            let fill = SKShapeNode(rectOf: CGSize(width: amount, height: 5), cornerRadius: 1.5)
            fill.position.x = -22.5 + amount/2
            fill.lineWidth = 0
            fill.fillColor = copper
            strip.addChild(fill)
            effects.addChild(strip)
        }
    }

    private func phrase(_ text: String, at point: CGPoint, color: UIColor, width: CGFloat,
                        backingColor: UIColor = UIColor(white: 0.08, alpha: 0.94)) -> SKNode {
        let label = SKLabelNode(fontNamed: "PingFangSC-Semibold")
        label.text = streetText(text)
        label.fontSize = 18
        label.fontColor = color
        label.verticalAlignmentMode = .center
        if label.frame.width > width-16 { label.setScale((width-16)/label.frame.width) }
        let size = label.frame.width + 16
        let backing = SKShapeNode(rectOf: CGSize(width: size, height: 24), cornerRadius: 3.5)
        backing.position = point
        backing.strokeColor = .clear
        backing.fillColor = backingColor
        backing.addChild(label)
        return backing
    }

    private func layoutCamera(_ value: WorldFrame, dt: Double, immediate: Bool) {
        guard size.width > 1, size.height > 1 else { return }
        let inside = !value.outdoor
        let zoom = inside ? min((size.width-40)/875,(size.height-46)/450) : min(size.width/1690,size.height/890)
        guard zoom > 0 else { return }
        let p = project(value.player.x, value.player.y, inside)
        let centerX = inside ? 142.0 + min(80,max(-80,(p.x-142)*0.43)) : p.x
        let centerY = inside ? -120.0 : p.y+18
        let target = CGPoint(x: size.width*0.5 - centerX*zoom, y: size.height*0.52 - centerY*zoom)
        if immediate || cameraOrigin == .zero {
            cameraOrigin = target
        } else {
            let ease=reducedMotion ? 1 : 1-exp(-12*dt)
            let dx=target.x-cameraOrigin.x,dy=target.y-cameraOrigin.y
            let horizontal: CGFloat=inside ? 0 : 23, vertical: CGFloat=inside ? 0 : 14
            cameraOrigin.x += (dx - min(horizontal,max(-horizontal,dx)))*ease
            cameraOrigin.y += (dy - min(vertical,max(-vertical,dy)))*ease
        }
        field.position = cameraOrigin
        field.setScale(zoom)
    }

    override func willMove(from view: SKView) {
        if let press=locationPress { view.removeGestureRecognizer(press) }
        locationPress=nil
        activeTouch=nil
        touchOrigin=nil
    }

    func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
        lastFrame?.aiming == false
    }

    @objc private func holdGround(_ press: UILongPressGestureRecognizer) {
        guard press.state == .began, let view, let frame=lastFrame else { return }
        let location=field.convert(convertPoint(fromView:press.location(in:view)),from:self)
        hold?(unproject(location,!frame.outdoor))
    }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard activeTouch == nil, let touch=touches.first else { return }
        activeTouch=touch
        touchOrigin=touch.location(in:self)
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard let touch=activeTouch, touches.contains(touch), let origin=touchOrigin else { return }
        let p=touch.location(in:self)
        if hypot(p.x-origin.x,p.y-origin.y)>10 { touchOrigin=nil }
    }

    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard let touch=activeTouch, touches.contains(touch) else { return }
        activeTouch=nil
        touchOrigin=nil
    }

    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard let touch=activeTouch, touches.contains(touch) else { return }
        activeTouch=nil
        defer { touchOrigin=nil }
        guard let origin=touchOrigin, let frame=lastFrame else { return }
        let end=touch.location(in:self)
        guard hypot(end.x-origin.x,end.y-origin.y)<=10 else { return }
        let location = touch.location(in: field)
        if !frame.aiming, let match = points.compactMap({ mark, foot, node -> (MapMark, CGFloat)? in
            guard !node.isHidden else { return nil }
            let tip = CGPoint(x:foot.x,y:foot.y+(node.childNode(withName:"chip")?.position.y ?? 32))
            let gap = hypot(location.x-tip.x,location.y-tip.y)
            let distance = mark.lift == nil ? min(gap,hypot(location.x-foot.x,location.y-foot.y)) : gap
            return distance * field.xScale <= 24 ? (mark,distance) : nil
        }).min(by: {$0.1 < $1.1}) {
            useMark?(match.0.id)
            return
        }
        walk?(unproject(location, !frame.outdoor))
    }

    private func project(_ x: Double, _ y: Double, _ inside: Bool) -> CGPoint {
        inside ? CGPoint(x: 69*x - 55*y, y: -24*x - 35*y) : CGPoint(x: 51*x - 38*y, y: -17*x - 25*y)
    }

    private func unproject(_ p: CGPoint, _ inside: Bool) -> WorldPoint {
        let (a,b,c,d) = inside ? (69.0,-55.0,-24.0,-35.0) : (51.0,-38.0,-17.0,-25.0)
        let det = a*d-b*c
        return WorldPoint(x: (p.x*d-b*p.y)/det, y: (a*p.y-p.x*c)/det)
    }

    private func zone(x: Double, y: Double, radius: Double, inside: Bool) -> CGPath {
        let path = CGMutablePath()
        for i in 0...36 {
            let angle = Double(i) * .pi / 18
            let p = project(x+cos(angle)*radius, y+sin(angle)*radius, inside)
            if i == 0 { path.move(to: p) } else { path.addLine(to: p) }
        }
        path.closeSubpath()
        return path
    }

    private func lanternTexture() -> SKTexture {
        let dimensions = CGSize(width: 160, height: 160)
        let image = UIGraphicsImageRenderer(size: dimensions).image { render in
            let glow = UIColor(red: 0.94, green: 0.49, blue: 0.19, alpha: 0.51)
            let colors = [glow.cgColor, UIColor.clear.cgColor] as CFArray
            guard let gradient = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: [0,1]) else { return }
            render.cgContext.drawRadialGradient(gradient, startCenter: CGPoint(x: 80,y: 80), startRadius: 0,
                                                 endCenter: CGPoint(x: 80,y: 80), endRadius: 111, options: [.drawsBeforeStartLocation,.drawsAfterEndLocation])
        }
        return SKTexture(image: image)
    }
}
