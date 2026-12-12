"""Rasterize the project's isometric artwork for SpriteKit using local Chrome."""
import base64
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / "mobile/Resources/Art"
CHROME = os.environ.get("EMBER_CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
SOURCE = (ROOT / "paint.js").read_text()
EXPORT = '''
  function layers() {
    const result = {};
    const rooms = Object.fromEntries(Array.from(City.make(City.defaultSeed).rooms.values(), b=>[b.type,b]));
    const generated = Object.values(rooms).map(b=>b.id);
    for (const id of ["street", "home", "clinic", "garage", ...Object.keys(Households.homes).map(key => "annex-"+key), ...generated]) {
      for (const edition of (id==="street" ? ["evernight"] : ["evernight","daylight"])) {
        Street.setEdition(edition);
        const s = Street.fresh();
        Households.initialize(s);
        const room = City.building(id);
        if (room) s.sites[id] = Street.newSite(room);
        Gear.initialize(s);
        s.place = id.startsWith("annex-") ? "annex" : id;
        if (s.place === "annex") s.block.inside = id.slice(6);
        const {cvs, ratio} = sheet(s,!Street.hasHandLamp(s.place));
        ctx = cvs.getContext("2d");
        ctx.save();
        ctx.scale(ratio,ratio);
        ctx.translate(466,245);
        interior = id !== "street";
        if (s.place === "street") {
          for (const b of Street.buildings) drawGate(s,0,b);
          for (const h of Object.values(Households.homes)) doorF(h.x-0.31,3.13,0.56,0.97,"#798b78");
          materialCrate(Households.yard,s.block.yard);
          for (const p of Object.values(Households.piles)) {
            ground(p.x-0.45,p.y-0.24,0.91,0.51,"#a59672",0.01,ink);
            for (let n=0;n<3;n++) planks(p.x-0.39,p.y+0.12,0.03+n*0.105,0.81,0.12);
          }
        } else if (s.place !== "annex") drawGate(s,0,Street.building(s.place));
        ctx.restore();
        const name=room ? "room-"+room.type : id;
        const image=cvs.toDataURL("image/png");
        if (edition==="evernight" || image!==result["map-"+name]) result[(edition==="daylight" ? "map-day-" : "map-")+name]=image;
      }
    }
    interior=true;
    for (const kind of ["plain","wrap","medical","empty","patrol-chart","patrol-medical","patrol-freight","patrol-spare"]) {
      const tile=document.createElement("canvas");
      tile.width=96; tile.height=96;
      ctx=tile.getContext("2d"); ctx.translate(48,64); ctx.lineJoin="round"; ctx.lineCap="round";
      drawCupboard(0,0,kind);
      result["cupboard-"+kind]=tile.toDataURL("image/png");
    }
    for (const family of ["rack","bin"]) {
      const anchor=family==="rack" ? Households.shelf : Households.bins.qiao;
      const [x,y]=P(anchor.x,anchor.y);
      for (let n=0;n<=(family==="rack" ? 6 : 7);n++) {
        const tile=document.createElement("canvas");
        tile.width=288; tile.height=180;
        ctx=tile.getContext("2d"); ctx.translate(64-x,148-y); ctx.lineJoin="round"; ctx.lineCap="round";
        if (family==="rack") sideRack(n);
        else materialCrate(anchor,{wood:n&1,metal:n&2,parts:n&4});
        result["side-"+family+"-"+n]=tile.toDataURL("image/png");
      }
    }
    Street.setEdition("evernight");
    interior = false;
    for (const type of ["you","npc","porter","foe","sleep","heavy","windup","cart"]) {
      for (let frame=0;frame<(type==="sleep"||type==="cart"||type==="windup" ? 1 : 3);frame++) {
        const sprite = document.createElement("canvas");
        sprite.width = 192;
        sprite.height = 216;
        ctx = sprite.getContext("2d");
        ctx.scale(3,3);
        ctx.translate(32,60);
        ctx.lineJoin="round";
        ctx.lineCap="round";
        if (type === "cart") drawHandcart({place:"street",block:{cart:{x:0,y:0,wood:0}}},1);
        else {
          const heavy = type === "heavy" || type === "windup";
          actor({x:0,y:0,windup:type==="windup"?0.8:0},heavy?"foe":type,
            frame===1?0.157:0.471,frame!==0,1,heavy,undefined,{clubLevel:1});
        }
        result["actor-"+type+"-"+frame] = sprite.toDataURL("image/png");
      }
    }
    return result;
  }
'''
needle = "  return { draw, drawAtlas, frameAtlas, projection, ready, motionReduced };"
if needle not in SOURCE:
    raise RuntimeError("Could not find renderer export")
source = SOURCE.replace(needle, EXPORT + "  return {ready, layers};")
with tempfile.TemporaryDirectory(prefix="ember-map-") as temp:
    scratch = Path(temp)
    page = scratch / "export.html"
    page.write_text(
        f'<!doctype html><meta charset="utf-8"><base href="{ROOT.as_uri()}/"><pre id="output"></pre><script>' +
        "\n".join((ROOT / name).read_text() for name in ["localization.js","city.js","world.js", "households.js", "equipment.js"]) +
        source +
        '\nArt.ready.then(() => { document.getElementById("output").textContent = JSON.stringify(Art.layers()); })'
        '.catch(e => { document.getElementById("output").textContent = e.stack; });</script>'
    )
    markup = subprocess.run(
        [CHROME, "--headless", "--disable-gpu", "--allow-file-access-from-files", "--dump-dom",
         f"--user-data-dir={scratch / 'profile'}", "--virtual-time-budget=5000", page.as_uri()],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True,
    ).stdout.decode()
    data = json.loads(re.search(r'<pre id="output">(.*?)</pre>', markup, re.DOTALL).group(1))
    DEST.mkdir(exist_ok=True, parents=True)
    for name, url in data.items():
        (DEST / (name + ".png")).write_bytes(base64.b64decode(url.split(",", 1)[1]))
    print(f"{len(data)} map and character textures exported.")
