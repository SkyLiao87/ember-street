"use strict";
const Art = (() => {
  const ink = "#414e42";
  const systemMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const motionReduced = () => systemMotion.matches || document.documentElement.dataset.motion === "reduce";
  const imgs = {},
    cache = new Map();
  for (const n of [
    "hand-beam",
    "cottage",
    "park-lamp",
    "park-bench",
    "crate-wood",
    "chest",
    "cart-furniture-4",
    "chair",
  ]) {
    const img = new Image();
    img.onload = () => cache.clear();
    img.src = "assets/" + n + ".png";
    imgs[n] = img;
  }
  let ctx,
    interior = false;
  const P = (x, y, z = 0) =>
    interior ? [69 * x - 55 * y, 24 * x + 35 * y - 60 * z] : [51 * x - 38 * y, 17 * x + 25 * y - 43 * z];
  function poly(p, fill, stroke = ink, width = 1.4) {
    ctx.beginPath();
    p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke && width) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  function line(p, col = ink, w = 1.5) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  const wp = (v, fill, stroke = ink, w = 1.4) =>
    poly(
      v.map((q) => P(...q)),
      fill,
      stroke,
      w,
    );
  const wl = (v, col = ink, w = 1.4) =>
    line(
      v.map((q) => P(...q)),
      col,
      w,
    );
  function ellipse(px, py, rx, ry, fill, stroke = null, w = 1) {
    ctx.beginPath();
    ctx.ellipse(px, py, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = w;
      ctx.stroke();
    }
  }
  function ground(x, y, w, d, col, z = 0, stroke = null, sw = 1) {
    wp(
      [
        [x, y, z],
        [x + w, y, z],
        [x + w, y + d, z],
        [x, y + d, z],
      ],
      col,
      stroke,
      sw,
    );
  }
  function box(x, y, w, d, z, h, top, front, side, edge = ink, sw = 1.4) {
    const X = x + w,
      Y = y + d,
      Z = z + h;
    wp(
      [
        [x, Y, z],
        [X, Y, z],
        [X, Y, Z],
        [x, Y, Z],
      ],
      front,
      edge,
      sw,
    );
    wp(
      [
        [X, y, z],
        [X, Y, z],
        [X, Y, Z],
        [X, y, Z],
      ],
      side,
      edge,
      sw,
    );
    wp(
      [
        [x, y, Z],
        [X, y, Z],
        [X, Y, Z],
        [x, Y, Z],
      ],
      top,
      edge,
      sw,
    );
  }
  function front(x, y, z, w, h, color, edge = ink, sw = 1.3) {
    wp(
      [
        [x, y, z],
        [x + w, y, z],
        [x + w, y, z + h],
        [x, y, z + h],
      ],
      color,
      edge,
      sw,
    );
  }
  function side(x, y, z, w, h, color, edge = ink, sw = 1.3) {
    wp(
      [
        [x, y, z],
        [x, y + w, z],
        [x, y + w, z + h],
        [x, y, z + h],
      ],
      color,
      edge,
      sw,
    );
  }
  function textFace(x, y, z, text, size, col = "#f5e8ca", align = "center") {
    const p = P(x, y, z);
    ctx.save();
    ctx.translate(...p);
    ctx.transform(1, interior ? 24 / 69 : 17 / 51, 0, 1, 0, 0);
    ctx.fillStyle = col;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.font = "bold " + size + "px Georgia, 'Songti SC', serif";
    ctx.fillText(GameText.text(text), 0, 0);
    ctx.restore();
  }
  function seed(n) {
    const a = Math.sin(n * 731.7 + 0.22) * 43758.54;
    return a - Math.floor(a);
  }
  function sprite(id, x, y, width, z = 0) {
    const im = imgs[id];
    if (!im || !im.naturalWidth) return;
    const [a, b] = P(x, y, z),
      h = (width * im.height) / im.width;
    if (id === "cart-furniture-4") {
      ctx.save();
      ctx.translate(a - width / 2, b - h);
      ctx.scale(width / im.width, h / im.height);
      ctx.beginPath();
      const outline = [
        [51, 0],
        [129, 0],
        [129, 148],
        [0, 148],
        [0, 112],
        [42, 104],
        [48, 94],
        [53, 88],
        [49, 76],
        [58, 68],
        [51, 61],
      ];
      outline.forEach(([u, v], i) => (i ? ctx.lineTo(u, v) : ctx.moveTo(u, v)));
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(im, 0, 0);
      ctx.restore();
    } else ctx.drawImage(im, a - width / 2, b - h, width, h);
  }
  function tree(x, y, height, tint = 0) {
    const [a, b] = P(x, y),
      h = height * 43,
      r = h * 0.25;
    ellipse(a + 6, b, 1.12 * r, r * 0.35, "#5d694c28");
    const pal =
      tint === 1
        ? ["#8e9876", "#aeb292", "#c0bf98"]
        : tint === 2
          ? ["#a9926d", "#c2b087", "#d6c397"]
          : ["#86977a", "#a1ae8b", "#b5c09a"];
    poly(
      [
        [a - 2.3, b],
        [a + 2.6, b],
        [a + 2, b - h * 0.62],
        [a - 1, b - h * 0.66],
      ],
      "#8e8265",
      ink,
      1.2,
    );
    for (let k = 0; k < 5; k++) {
      const off = (k % 2 ? 1 : -1) * r * (0.22 + seed(k + height) * 0.35),
        by = b - h * (0.36 + k * 0.1);
      line(
        [
          [a, by + 7],
          [a + off, by - 6],
        ],
        ink,
        1.35,
      );
    }
    const clouds = [
      [-0.4, 0.57, 0.76],
      [0.37, 0.64, 0.75],
      [-0.2, 0.77, 0.79],
      [0.25, 0.83, 0.65],
      [-0.03, 0.91, 0.55],
    ];
    for (let k = 0; k < clouds.length; k++) {
      const [dx, yy, rr] = clouds[k],
        cx = a + dx * r,
        cy = b - h * yy,
        R = r * rr;
      const ps = Array.from({ length: 14 }, (_, i) => {
        let ang = (i * 2 * Math.PI) / 14,
          rad = R * (0.88 + 0.14 * seed(i + k * 21 + tint));
        return [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * 0.88];
      });
      poly(ps, pal[k === 0 ? 0 : k > 2 ? 2 : 1], ink, 1.15);
      for (let j = 0; j < 4; j++) {
        const px = cx + R * (seed(j + k * 12) - 0.6),
          py = cy + R * (seed(j + k * 12 + 45) - 0.45);
        line(
          [
            [px, py],
            [px + 3, py - 2],
          ],
          "#66765b",
          0.75,
        );
      }
    }
  }
  function bush(x, y, r = 8) {
    const [a, b] = P(x, y);
    for (let i = 0; i < 4; i++)
      ellipse(
        a + (i - 1.5) * r * 0.5,
        b - 2 - r * (i % 2) * 0.17,
        r * 0.57,
        r * (0.4 + (i % 2) * 0.1),
        ["#a6b38b", "#96a981", "#bbc39b"][i % 3],
        ink,
        1,
      );
  }
  function windowF(x, y, z, w = 0.55, h = 0.65, lit = false) {
    front(x - 0.04, y, z - 0.05, w + 0.08, h + 0.1, "#d9d1b8");
    front(x, y + 0.008, z, w, h, lit ? "#ddbe7a" : (Street.daylight() ? "#879c94" : "#34454f"), ink, 1.4);
    front(x + 0.04, y + 0.011, z + h * 0.5, w - 0.08, h * 0.4, lit ? "#edce92" : (Street.daylight() ? "#b7c8b7" : "#4d6069"), null);
    wl(
      [
        [x + w / 2, y + 0.02, z],
        [x + w / 2, y + 0.02, z + h],
      ],
      ink,
      1.1,
    );
    wl(
      [
        [x, y + 0.02, z + h * 0.45],
        [x + w, y + 0.02, z + h * 0.45],
      ],
      ink,
      1,
    );
    box(x - 0.075, y - 0.015, w + 0.15, 0.1, z - 0.068, 0.07, "#e4dfc8", "#c1bda6", "#afa88f", ink, 0.9);
  }
  function windowS(x, y, z, w = 0.55, h = 0.65) {
    side(x, y, z, w, h, (Street.daylight() ? "#869990" : "#37454d"), ink, 1.5);
    side(x + 0.015, y + 0.04, z + h * 0.5, w - 0.08, h * 0.43, (Street.daylight() ? "#aab8a8" : "#53616a"), null);
    wl(
      [
        [x + 0.02, y + w / 2, z],
        [x + 0.02, y + w / 2, z + h],
      ],
      ink,
      1,
    );
  }
  function windowGuard(x,y,z,w,h,rank) {
    if (rank === 1) return;
    if (rank === 2 || rank === 5) {
      const color = rank===5 ? "#728b7a" : "#b19a70";
      for(let i=0;i<3;i++) front(x,y,z+i*h/3,w,h/3-0.014,color,ink,0.85);
      if(rank===5) front(x+w*0.22,y+0.01,z+h*0.49,w*0.56,h*0.12,"#384f45");
      return;
    }
    const count=rank===3?6:3;
    for(let i=1;i<=count;i++) {
      const xx=x+w*i/(count+1);
      wl([[xx,y,z],[xx,y,z+h]],"#53695d",rank===3?0.8:2.9);
    }
    for(let j=1;j<=(rank===3?4:1);j++) {
      const zz=z+h*j/(rank===3?5:2);
      wl([[x,y,zz],[x+w,y,zz]],"#576b5d",rank===3?0.8:2.2);
    }
  }
  function wrapProp(x,y,rank) {
    const cloth=["#a78b64","#c8b996","#f1edda","#e5e8db","#617762"][rank-1];
    if(rank<=3) {
      poly([[x-5,y-4],[x+3,y-6],[x+10,y-1],[x+6,y+1],[x+4,y-1],[x+2,y+1],[x-3,y]],cloth,ink,0.85);
      ellipse(x-3,y-3,4.7,3.9,cloth,ink,1);
      ellipse(x-3,y-3,2.1,1.7,null,rank===1?"#78654a":"#a5987e",0.8);
    } else {
      poly([[x-7,y-5],[x+3,y-8],[x+8,y-4],[x+7,y+1],[x-3,y+4],[x-8,y]],cloth,ink,1.2);
      line([[x-3,y-2],[x+3,y-3]],rank===5?"#eee6c1":"#9a7766",1.7);
      line([[x,y-5],[x,y]],rank===5?"#eee6c1":"#9a7766",1.7);
    }
  }
  function doorF(x, y, w = 0.66, h = 1.18, color = "#718276") {
    front(x, y, 0.08, w, h, color);
    front(x + 0.07, y + 0.015, 0.54, w - 0.14, h - 0.61, "#a9bbab");
    front(x + 0.09, y + 0.02, 0.15, w - 0.18, 0.29, color);
    const [a, b] = P(x + w - 0.1, y + 0.025, 0.55);
    ellipse(a, b, 1.4, 1.4, "#dbc48b", ink, 0.6);
  }
  function roof(x, y, w, d, h, rise, colors) {
    const m = y + d / 2;
    wp(
      [
        [x + w, y, h],
        [x + w, m, h + rise],
        [x + w, y + d, h],
      ],
      "#d2c7ae",
    );
    wp(
      [
        [x - 0.11, y - 0.13, h],
        [x + w + 0.11, y - 0.13, h],
        [x + w + 0.11, m, h + rise],
        [x - 0.11, m, h + rise],
      ],
      colors[1],
    );
    wp(
      [
        [x - 0.11, m, h + rise],
        [x + w + 0.11, m, h + rise],
        [x + w + 0.11, y + d + 0.13, h],
        [x - 0.11, y + d + 0.13, h],
      ],
      colors[0],
    );
    for (let j = 1; j < 7; j++) {
      const t = j / 7,
        v = m + (d / 2 + 0.13) * t,
        z = h + rise * (1 - t);
      wl(
        [
          [x - 0.1, v, z],
          [x + w + 0.1, v, z],
        ],
        colors[2],
        0.85,
      );
      for (let k = 0; k < 8; k++) {
        const xx = x - 0.08 + ((k + (j % 2) * 0.5) * (w + 0.12)) / 8;
        if (xx > x + w + 0.08) continue;
        wl(
          [
            [xx, v, z],
            [xx, v + d / 18, z - rise / 9],
          ],
          colors[2],
          0.7,
        );
      }
    }
    wl(
      [
        [x - 0.12, m, h + rise + 0.02],
        [x + w + 0.12, m, h + rise + 0.02],
      ],
      ink,
      2,
    );
  }
  function fence(x, y, len, axis = "x") {
    for (let i = 0; i <= len; i += 0.52) {
      const u = x + (axis === "x" ? i : 0),
        v = y + (axis === "y" ? i : 0);
      box(u, v, 0.055, 0.055, 0.02, 0.42, "#c0c0a4", "#9c9f83", "#89927c", ink, 0.8);
    }
    for (const h of [0.18, 0.36])
      wl(
        [
          [x, y, h],
          [x + (axis === "x" ? len : 0), y + (axis === "y" ? len : 0), h],
        ],
        "#798571",
        2,
      );
  }
  function drain(x, y) {
    ground(x, y, 0.4, 0.27, "#8a9386", 0.01, ink, 0.8);
    for (let i = 1; i < 6; i++)
      wl(
        [
          [x + i * 0.055, y + 0.03, 0.015],
          [x + i * 0.055, y + 0.24, 0.015],
        ],
        "#536257",
        0.8,
      );
  }
  function brickwork(x, y, w, h, col, seedN) {
    for (let k = 0; k < 38; k++) {
      const u = x + seed(k + seedN) * w,
        z = 0.12 + seed(k + seedN + 97) * (h - 0.26);
      wl(
        [
          [u, y + 0.01, z],
          [u + 0.12 + seed(k + 7) * 0.12, y + 0.01, z],
        ],
        col,
        0.8,
      );
      if (k % 4 === 0)
        wl(
          [
            [u, y + 0.01, z],
            [u, y + 0.01, z + 0.065],
          ],
          col,
          0.7,
        );
    }
  }
  function planks(x, y, z, w, h) {
    for (let i = 0; i < 2; i++) {
      const lo = z + 0.05 + i * h * 0.4,
        hi = lo + h * 0.28;
      wp(
        [
          [x - 0.04, y, lo],
          [x + w + 0.04, y, hi],
          [x + w + 0.04, y, hi + 0.095],
          [x - 0.04, y, lo + 0.095],
        ],
        i ? "#bd9975" : "#b08e6b",
        "#685d4b",
        0.95,
      );
      for (const u of [0.06, w - 0.06]) {
        const p = P(x + u, y, lo + 0.047 + (u / w) * (hi - lo));
        ellipse(...p, 0.75, 0.75, "#554d40");
      }
    }
  }
  function vines(x, y, z, len) {
    for (let i = 0; i < 3; i++) {
      const at = x + i * 0.09,
        end = len * (0.6 + seed(i + 26) * 0.4);
      const seg = [];
      for (let j = 0; j < 8; j++) {
        const a = at + Math.sin(j * 1.2 + i) * 0.065,
          b = z - (j * end) / 7;
        seg.push([a, y, b]);
        if (j > 0) {
          const p = P(a, y, b);
          poly(
            [
              [p[0], p[1]],
              [p[0] + (j % 2 ? 5 : -5), p[1] + 1],
              [p[0] + (j % 2 ? 2 : -1), p[1] + 4],
            ],
            j % 3 ? "#89936b" : "#74866a",
            "#657456",
            0.65,
          );
        }
      }
      wl(seg, "#758063", 0.95);
    }
  }
  function barrier(x, y) {
    for (const dx of [0.16, 0.82]) {
      box(x + dx, y, 0.075, 0.12, 0.03, 0.44, "#b6aa8b", "#9f9477", "#837e6a", ink, 0.9);
      box(x + dx - 0.04, y - 0.07, 0.16, 0.25, 0.02, 0.06, "#9b9e87", "#818a77", "#747d6d", ink, 0.7);
    }
    front(x, y + 0.09, 0.26, 1.03, 0.27, "#d2b576", ink, 1);
    for (let i = 0; i < 4; i++) {
      let a = x + 0.08 + i * 0.24;
      wp(
        [
          [a, y + 0.098, 0.28],
          [a + 0.09, y + 0.098, 0.28],
          [a + 0.2, y + 0.098, 0.51],
          [a + 0.11, y + 0.098, 0.51],
        ],
        "#675e4c",
        null,
      );
    }
  }
  function apt(b) {
    const x = b.x,
      y = 0.03,
      w = b.w,
      d = 3.05,
      Y = y + d,
      h = 2.92;
    box(x - 0.1, y - 0.1, w + 0.2, d + 0.23, -0.02, 0.16, "#c9c6ae", "#b7b49e", "#a6ae98");
    box(x, y, w, d, 0.14, h - 0.14, "#c6beaa", "#ddcbb0", "#c5b99d");
    brickwork(x, Y, w - 0.18, h, "#ad9678", 12);
    for (const z of [1.16, 2.11])
      box(x - 0.035, y - 0.015, w + 0.07, d + 0.07, z, 0.07, "#ded4bb", "#c5baa0", "#ada78f", ink, 0.75);
    for (const z of [1.4, 2.32])
      for (const q of [0.25, 1.17, 2.1, 3.02]) windowF(x + q, Y + 0.018, z, 0.48, 0.46);
    for (const q of [0.3, 1.25, 3.03]) windowF(x + q, Y + 0.018, 0.38, 0.54, 0.59, q === 0.3);
    for (const z of [0.47, 1.45, 2.34]) for (const q of [0.52, 1.74]) windowS(x + w, y + q, z, 0.6, 0.48);
    doorF(b.door - 0.3, Y + 0.04, 0.6, 1.12, "#677b69");
    box(b.door - 0.46, Y + 0.02, 0.9, 0.38, 0.035, 0.13, "#d9d1b9", "#b2b49b", "#a3a790");
    box(b.door - 0.47, Y - 0.03, 0.95, 0.39, 1.19, 0.085, "#849287", "#728073", "#606f65");
    roof(x - 0.01, y, w, d, h, 0.88, ["#b68065", "#cfaa86", "#896b56"]);
    box(x + 0.58, y + 1, 0.3, 0.32, h + 0.39, 0.73, "#b17e60", "#a97b61", "#947158");
    box(x + 0.55, y + 0.97, 0.36, 0.38, h + 1.07, 0.09, "#c99d7e", "#a8795e", "#926c58");
    for (const u of [1.08, 2.04]) {
      box(x + u, Y, 0.72, 0.29, 1.33, 0.08, "#b5bba5", "#929e87", "#849580");
      for (let j = 0; j < 5; j++)
        wl(
          [
            [x + u + j * 0.17, Y + 0.29, 1.4],
            [x + u + j * 0.17, Y + 0.29, 1.69],
          ],
          ink,
          0.85,
        );
      wl(
        [
          [x + u, Y + 0.29, 1.69],
          [x + u + 0.72, Y + 0.29, 1.69],
        ],
        ink,
        1.3,
      );
    }
    wl(
      [
        [x + w + 0.025, Y - 0.24, 2.89],
        [x + w + 0.025, Y - 0.24, 0.36],
        [x + w + 0.025, Y - 0.11, 0.19],
      ],
      "#798478",
      2.1,
    );
    front(x + 0.14, Y + 0.025, 1.05, 0.45, 0.18, "#556e59");
    textFace(x + 0.365, Y + 0.03, 1.13, "17", 6);
    planks(x + 1.25, Y + 0.07, 0.4, 0.54, 0.56);
    planks(x + 3.01, Y + 0.07, 1.41, 0.5, 0.43);
    vines(x + 0.04, Y + 0.06, 2.88, 1.1);
    wl(
      [
        [x + 3.62, Y + 0.045, 1.31],
        [x + 3.48, Y + 0.045, 1.22],
        [x + 3.53, Y + 0.045, 1.12],
        [x + 3.39, Y + 0.045, 1.03],
      ],
      "#817a62",
      1.25,
    );
    front(b.door - 0.83, Y + 0.045, 0.64, 0.21, 0.26, "#ebdbb5", "#918268", 0.8);
    for (let j = 0; j < 3; j++)
      wl(
        [
          [b.door - 0.8, Y + 0.05, 0.7 + j * 0.045],
          [b.door - 0.66, Y + 0.05, 0.7 + j * 0.045],
        ],
        "#93866c",
        0.6,
      );
  }
  function clinic(b) {
    const x = b.x,
      y = 0.2,
      w = b.w,
      d = 2.92,
      Y = y + d,
      h = 2.12;
    box(x - 0.1, y - 0.1, w + 0.2, d + 0.3, -0.02, 0.16, "#ced0b7", "#b7bba4", "#a9ae99");
    box(x, y, w, d, 0.14, h - 0.14, "#a7b3a0", "#d4d7bc", "#afbca9");
    brickwork(x, Y, w - 0.18, h, "#a2ad93", 67);
    box(x - 0.07, y - 0.07, w + 0.14, d + 0.14, h, 0.13, "#c8cec0", "#a3b09b", "#919f90");
    box(x + 0.12, y + 0.12, w - 0.24, d - 0.24, h + 0.13, 0.025, "#b8c2ae", "#a8b39c", "#9ca992", ink, 0.8);
    for (const q of [0.35, 1.12, 2.02, 2.8]) windowF(x + q, Y + 0.015, 1.52, 0.48, 0.43);
    for (const q of [0.46, 1.82]) windowS(x + w, y + q, 0.45, 0.78, 0.63);
    windowF(x + 0.3, Y + 0.025, 0.34, 0.88, 0.77);
    windowF(x + 2.47, Y + 0.025, 0.34, 0.75, 0.77);
    doorF(b.door - 0.36, Y + 0.04, 0.72, 1.17, "#5b8175");
    front(x + 0.12, Y + 0.03, 1.15, w - 0.24, 0.32, "#658b7d");
    textFace(x + w / 2, Y + 0.045, 1.31, "BIRCH  DISPENSARY", 8);
    for (let i = 0; i < 7; i++) {
      const a = x + 0.19 + (i * (w - 0.38)) / 7;
      wp(
        [
          [a, Y + 0.02, 1.15],
          [a + (w - 0.38) / 7, Y + 0.02, 1.15],
          [a + (w - 0.38) / 7, Y + 0.36, 0.99],
          [a, Y + 0.36, 0.99],
        ],
        i % 2 ? "#adbca1" : "#d9debf",
        ink,
        0.6,
      );
    }
    box(x + 0.46, y + 0.43, 0.83, 0.74, h + 0.13, 0.44, "#d4d4bd", "#b8bfaa", "#a2b09b");
    for (let i = 0; i < 6; i++)
      wl(
        [
          [x + 0.53 + i * 0.11, y + 0.51, h + 0.58],
          [x + 0.53 + i * 0.11, y + 1.04, h + 0.58],
        ],
        "#81947f",
        1.1,
      );
    for (const q of [0.32, 0.64])
      wl(
        [
          [x + w - 0.88 + q - 0.32, Y - 0.12, h + 0.14],
          [x + w - 0.88 + q - 0.32, Y - 0.12, h + 0.47],
        ],
        ink,
        2,
      );
    front(x + w - 1.05, Y - 0.12, h + 0.41, 0.69, 0.62, "#ede9d6", ink, 1.6);
    front(x + w - 0.8, Y - 0.11, h + 0.49, 0.19, 0.44, "#a33f34", null);
    front(x + w - 0.94, Y - 0.1, h + 0.63, 0.46, 0.16, "#a33f34", null);
    planks(x + 2.46, Y + 0.07, 0.38, 0.77, 0.66);
    front(x + 0.08, Y + 0.065, 0.45, 0.18, 0.3, "#ddc18d", "#97816a", 0.8);
    wl(
      [
        [x + w - 0.25, y + 1.05, h + 0.18],
        [x + w - 0.25, y + 1.05, h + 0.97],
      ],
      ink,
      1.4,
    );
    for (const h1 of [0.69, 0.82, 0.93])
      wl(
        [
          [x + w - 0.46, y + 1.05, h + h1],
          [x + w - 0.06, y + 1.05, h + h1],
        ],
        ink,
        1,
      );
  }
  function garage(b) {
    const x = b.x,
      y = -0.18,
      w = b.w,
      d = 3.27,
      Y = y + d,
      h = 1.82;
    box(x - 0.12, y - 0.12, w + 0.24, d + 0.28, -0.01, 0.15, "#c8c3ac", "#b5b29b", "#a0a690");
    box(x, y, w, d, 0.14, h - 0.14, "#c1b697", "#cfbe98", "#b8ad91");
    brickwork(x, Y, w - 0.22, h, "#a99b79", 115);
    for (let j = 0; j < 3; j++) {
      const a = x + (j * w) / 3,
        q = w / 3;
      wp(
        [
          [a, y, h],
          [a + q - 0.24, y, h + 0.43],
          [a + q - 0.24, Y + 0.07, h + 0.43],
          [a, Y + 0.07, h],
        ],
        j === 1 ? "#a7aba0" : "#b4b6a6",
      );
      wp(
        [
          [a + q - 0.24, y, h + 0.43],
          [a + q, y, h],
          [a + q, Y + 0.07, h],
          [a + q - 0.24, Y + 0.07, h + 0.43],
        ],
        "#82998d",
      );
      wp(
        [
          [a, Y + 0.075, h],
          [a + q - 0.24, Y + 0.075, h + 0.43],
          [a + q, Y + 0.075, h],
        ],
        "#c5bca4",
      );
      for (let k = 1; k < 8; k++) {
        const v = y + (d * k) / 8;
        wl(
          [
            [a, v, h],
            [a + q - 0.24, v, h + 0.43],
          ],
          "#7a887c",
          0.8,
        );
      }
    }
    for (const q of [0.26, 1.6]) {
      front(x + q, Y + 0.025, 0.16, 1.17, 1.22, "#75877e");
      for (let j = 0; j < 10; j++)
        wl(
          [
            [x + q + 0.025, Y + 0.04, 0.2 + j * 0.115],
            [x + q + 1.14, Y + 0.04, 0.2 + j * 0.115],
          ],
          "#485d54",
          1,
        );
      for (let j = 0; j < 3; j++)
        front(x + q + 0.1 + j * 0.32, Y + 0.05, 1.02, 0.25, 0.17, "#c6d0b7", ink, 0.7);
    }
    doorF(x + 3.38, Y + 0.03, 0.64, 1.17, "#927d60");
    front(x + 0.16, Y + 0.055, 1.4, w - 0.38, 0.32, "#ab8050");
    textFace(x + w * 0.48, Y + 0.065, 1.57, "EAST ST.  ·  MOTOR WORKS", 8.5);
    for (const q of [0.35, 1.38, 2.3]) windowS(x + w, y + q, 0.7, 0.55, 0.57);
    box(x + 3.72, y + 0.38, 0.3, 0.33, h + 0.12, 0.82, "#98a296", "#8c9488", "#6c7c70");
    for (let j = 0; j < 2; j++)
      box(x + w + 0.12, y + 1 + j * 0.36, 0.38, 0.32, 0.01, 0.35, "#c2ae83", "#b09b75", "#96876b");
    for (let j = 0; j < 6; j++)
      wl(
        [
          [x + 0.34 + j * 0.17, Y + 0.06, 0.58],
          [x + 0.45 + j * 0.17, Y + 0.06, 0.72],
        ],
        "#bcab78",
        1.75,
      );
    vines(x + w - 0.18, Y + 0.04, 1.78, 0.71);
    for (let j = 0; j < 3; j++) {
      const p = P(x + w + 0.24, y + 2.6, 0.12 + j * 0.13);
      ellipse(...p, 10.3, 4.2, "#738071", ink, 1.2);
      ellipse(p[0], p[1] - 0.4, 4.1, 1.8, "#a4aa90", ink, 0.7);
    }
  }
  function car(x, y, color) {
    box(x, y, 1.51, 0.6, 0.13, 0.27, "#c0c0a8", color, "#7b8572");
    wp(
      [
        [x + 0.23, y + 0.56, 0.4],
        [x + 0.44, y + 0.52, 0.68],
        [x + 0.94, y + 0.52, 0.68],
        [x + 1.17, y + 0.56, 0.4],
      ],
      color,
    );
    wp(
      [
        [x + 0.44, y + 0.08, 0.68],
        [x + 0.94, y + 0.08, 0.68],
        [x + 0.94, y + 0.52, 0.68],
        [x + 0.44, y + 0.52, 0.68],
      ],
      "#b8bfa7",
    );
    wp(
      [
        [x + 0.94, y + 0.08, 0.68],
        [x + 1.17, y + 0.04, 0.4],
        [x + 1.17, y + 0.56, 0.4],
        [x + 0.94, y + 0.52, 0.68],
      ],
      "#98a99c",
      ink,
      0.9,
    );
    wp(
      [
        [x + 0.31, y + 0.568, 0.43],
        [x + 0.47, y + 0.53, 0.64],
        [x + 0.64, y + 0.53, 0.64],
        [x + 0.64, y + 0.57, 0.43],
      ],
      "#899d91",
      ink,
      0.85,
    );
    wp(
      [
        [x + 0.7, y + 0.565, 0.43],
        [x + 0.7, y + 0.53, 0.64],
        [x + 0.92, y + 0.53, 0.64],
        [x + 1.09, y + 0.565, 0.43],
      ],
      "#aab8a5",
      ink,
      0.85,
    );
    for (const q of [0.28, 1.24]) {
      let [a, b] = P(x + q, y + 0.61, 0.15);
      ellipse(a, b, 5.3, 6.0, "#445348", ink);
      ellipse(a, b, 2.0, 2.6, "#b8b8a0");
    }
    front(x + 1.3, y + 0.61, 0.28, 0.17, 0.075, "#dbbd81", null);
    wl(
      [
        [x + 0.68, y + 0.61, 0.18],
        [x + 0.68, y + 0.61, 0.4],
      ],
      ink,
      0.9,
    );
  }
  function pole(x, y) {
    box(x - 0.035, y - 0.035, 0.07, 0.07, 0.02, 2.42, "#ac9c7e", "#8d876d", "#746f5c");
    wl(
      [
        [x - 0.28, y, 2.28],
        [x + 0.28, y, 2.28],
      ],
      ink,
      2.6,
    );
    for (const dx of [-0.23, 0.23])
      box(x + dx - 0.032, y - 0.035, 0.064, 0.075, 2.28, 0.095, "#ced1b8", "#9cae98", "#94a390");
  }
  function cable(x, y, X, Y, h = 2.38) {
    for (const off of [-0.23, 0.23]) {
      const a = P(x + off, y, h),
        b = P(X + off, Y, h);
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 16, ...b);
      ctx.strokeStyle = "#626e5f";
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }
  function street() {
    // The street is printed as a single, edged piece of terrain.
    ground(-1.48, -1.65, 18.58, 9.7, "#64775e21", -0.34);
    box(-1.65, -1.9, 18.45, 9.7, -0.3, 0.3, "#c6c9aa", "#b7b197", "#a0aa8e", ink, 1.8);
    ground(-1.5, -1.75, 18.15, 5.36, "#c3c8a7", 0.006);
    for (let i = 0; i < 950; i++) {
      const x = -1.55 + seed(i + 67) * 18.2,
        y = -1.84 + seed(i + 1912) * 9.51;
      if (y > 3.65 && y < 7.1) continue;
      const [a, b] = P(x, y, 0.012);
      line(
        [
          [a, b],
          [a + 1.4 + seed(i + 8) * 2, b - 0.7],
        ],
        i % 4 ? "#8e9c7c" : "#d9dbc1",
        0.65,
      );
    }
    ground(-1.64, 3.68, 18.42, 3.08, "#a9afa0", 0.018, ink, 1.4);
    for (let i = 0; i < 270; i++) {
      const x = -1.57 + seed(i + 717) * 18.22,
        y = 3.72 + seed(i + 3000) * 2.93;
      const [a, b] = P(x, y, 0.025);
      line(
        [
          [a, b],
          [a + 2 + seed(i + 5) * 3, b + 0.6],
        ],
        i % 2 ? "#959f90" : "#bac0ad",
        0.65,
      );
    }
    for (let i = -1.4; i < 16.4; i += 1.2) ground(i, 5.2, 0.55, 0.042, "#e5e1c4", 0.032);
    for (const v of [3.11, 6.76]) {
      box(-1.62, v, 18.35, 0.71, 0.015, 0.065, "#dcd9c1", "#b9bea8", "#9fa990", ink, 0.85);
      for (let x = -1.34; x < 16.7; x += 0.61)
        wl(
          [
            [x, v, 0.088],
            [x, v + 0.7, 0.088],
          ],
          "#a1aa95",
          0.8,
        );
      wl(
        [
          [-1.6, v + 0.35, 0.089],
          [16.7, v + 0.35, 0.089],
        ],
        "#b2b9a2",
        0.6,
      );
    }
    for (const u of [4.38, 10.0])
      for (let j = 0; j < 7; j++) ground(u, 3.97 + j * 0.37, 0.42, 0.18, "#dfddc0", 0.028);
    const cracks = [
      [0.4, 5.7],
      [6.3, 4.4],
      [10.3, 6.1],
      [15.0, 4.7],
      [3.65, 6.16],
      [12.6, 5.6],
    ];
    for (const [x, y] of cracks)
      wl(
        [
          [x, y, 0.03],
          [x + 0.16, y + 0.12, 0.03],
          [x + 0.21, y + 0.09, 0.03],
          [x + 0.39, y + 0.22, 0.03],
          [x + 0.5, y + 0.17, 0.03],
        ],
        "#818e7c",
        0.9,
      );
    for (const x of [0.1, 5.7, 12.3, 15.7]) drain(x, 6.37);
    for (const [x, y] of [
      [3.78, 4.11],
      [4.07, 4.36],
      [6.27, 6.18],
      [13.54, 5.7],
      [13.78, 5.61],
      [0.18, 4.88],
      [7.8, 3.91],
    ]) {
      ground(x, y, 0.13, 0.11, "#e7dec2", 0.033, "#9c9a80", 0.6);
      wl(
        [
          [x + 0.025, y + 0.03, 0.037],
          [x + 0.092, y + 0.03, 0.037],
        ],
        "#9a9077",
        0.6,
      );
    }
    for (const [x, y, h, t] of [
      [-1.03, -0.96, 2.15, 0],
      [0.22, -1.12, 2.42, 1],
      [2.35, -1.42, 2.24, 0],
      [4.4, -1.1, 2.66, 2],
      [8.52, -1.3, 2.18, 0],
      [10.1, -1.2, 2.5, 1],
      [15.7, -1.0, 2.4, 2],
      [16.2, 0.26, 2.15, 0],
    ])
      tree(x, y, h, t);
    sprite("cottage", 4.74, -0.46, 105);
    fence(-0.9, -0.35, 2.1);
    fence(8.86, -0.35, 1.9);
    for (const b of Street.buildings) {
      const x = b.x;
      wp(
        [
          [x + 0.12, 0.5],
          [x + b.w + 0.3, 0.6],
          [x + b.w + 0.86, 3.55],
          [x + 0.59, 3.55],
        ],
        "#56665036",
        null,
      );
    }
    apt(Street.buildings[0]);
    bush(4.16, 2.56, 10);
    sprite("crate-wood", 4.48, 2.99, 23);
    sprite("park-lamp", 4.71, 3.3, 17);
    clinic(Street.buildings[1]);
    bush(5.1, 2.4, 12);
    bush(9.31, 2.38, 12);
    sprite("park-bench", 9.46, 3.32, 46);
    garage(Street.buildings[2]);
    sprite("crate-wood", 15.56, 2.8, 29);
    sprite("crate-wood", 15.92, 3.04, 22);
    for (const [x, y] of [
      [-0.95, 2.99],
      [9.91, 3.05],
      [16.05, 3.16],
    ])
      pole(x, y);
    cable(-0.95, 2.99, 9.91, 3.05);
    cable(9.91, 3.05, 16.05, 3.16);
    car(-0.64, 5.86, "#83998a");
    car(9.4, 6.0, "#b59a75");
    barrier(14.6, 6.34);
    barrier(-0.95, 4.05);
    for (const [x, y, r] of [
      [1.31, 7.52, 8],
      [1.72, 7.58, 9],
      [7.09, 7.57, 11],
      [14.4, 7.56, 10],
      [15.16, 7.56, 9],
    ])
      bush(x, y, r);
    for (const x of [2.18, 7.3, 14.56]) {
      ground(x - 0.34, 7.02, 0.7, 0.58, "#adae8f", 0.096, ink, 0.8);
      tree(x, 7.3, 1.46 + (x % 1.1) * 0.52, Math.floor(x) % 3);
    }
    sprite("park-bench", 4.72, 7.4, 48);
    sprite("park-lamp", 6.14, 7.29, 18);
    sprite("cart-furniture-4", 12.4, 7.42, 48);
  }
  function drawPatrolCache({x,y,kind}) {
    if (kind==="chart") {
      for (const dx of [-.32,.24]) box(x+dx,y-.28,.07,.29,0,.39,"#9f8565","#877158","#74634f",ink,.9);
      box(x-.39,y-.4,.78,.46,.39,.07,"#b19b77","#8d785d","#80715b",ink,1.1);
      ground(x-.29,y-.33,.39,.27,"#ddceaa",.47,ink,.8);
      wl([[x-.24,y-.13,.475],[x-.15,y-.25,.475],[x-.04,y-.17,.475],[x+.05,y-.26,.475]],"#587f74",1.3);
      box(x+.16,y-.29,.09,.19,.47,.06,"#e7d8b8","#bbab86","#8b775b",ink,.8);
      return;
    }
    const medical=kind==="medical", spare=kind==="spare", h=spare ? .32 : .57;
    box(x-.37,y-.46,.74,.43,.025,h,medical ? "#b4c6b6" : spare ? "#a3afb0" : "#cbaa83",
      medical ? "#7f9b8c" : spare ? "#75878b" : "#aa8361",medical ? "#697e71" : spare ? "#626e75" : "#8a6e53");
    front(x-.3,y-.022,.09,.6,h-.1,medical ? "#93aa98" : spare ? "#909e9f" : "#b69370");
    if (medical) {
      front(x-.16,y-.017,.19,.07,.19,"#ece4c9");
      front(x-.22,y-.016,.25,.19,.07,"#ece4c9");
    } else {
      wl([[x-.2,y-.014,h*.78],[x-.09,y-.014,h*.46],[x+.03,y-.014,h*.78]],"#ede0bd",1.7);
    }
    front(x+.17,y-.012,h*.42,.065,.09,"#ddd0ac");
  }
  function drawCupboard(x,y,kind) {
    if (kind.startsWith("patrol-")) { drawPatrolCache({x,y,kind:kind.slice(7)}); return; }
    const empty=kind==="empty";
    const c = empty ? "#b6b5a0" : "#b09a72";
    box(x - 0.33, y - 0.52, 0.69, 0.38, 0.02, 0.46, empty ? "#ceccb5" : "#d5ba91", c, "#958c70");
    front(x - 0.22, y - 0.133, 0.1, 0.48, 0.23, empty ? "#aaa991" : "#c4ac85");
    wl(
      [
        [x - 0.05, y - 0.122, 0.25],
        [x + 0.1, y - 0.122, 0.25],
      ],
      ink,
      2,
    );
    if (!empty)
      box(x - 0.15, y - 0.38, 0.19, 0.13, 0.48, 0.09, "#e4d1a7", "#baab84", "#a39470", ink, 0.65);
    if (kind==="wrap" || kind==="medical") {
      const [px,py]=P(x+0.14,y-0.3,0.49);
      wrapProp(px,py,kind==="wrap"?1:3);
    }
  }
  function room(siteId, s, bakeCupboards) {
    const id = Street.layout(siteId), type = City.building(siteId)?.type;
    const site = s.sites[siteId];
    const l = Street.layouts[id],
      sy = l.yDivide;
    const tone = {bakery:"#d6c0a1",school:"#c1c7aa",library:"#d1c6a4",grocer:"#c7ccae",laundry:"#bfcfc3",
      office:"#c0c4ba",station:"#cdc1ac",depot:"#c6c8ae"}[type] ||
      (id === "clinic" ? "#becbb8" : id === "garage" ? "#c4bd9e" : "#cfbb9f");
    box(-0.12, -0.12, 8.9, 5.64, -0.27, 0.27, "#ded4b7", "#b6ad92", "#9ca78d", ink, 2);
    ground(0.01, 0.01, 8.6, 5.3, id === "garage" ? "#c6c4ad" : "#ded2b8", 0.01);
    ground(l.split, 0.02, 8.59 - l.split, sy - 0.02, tone, 0.016);
    ground(l.split, sy, 8.59 - l.split, 5.29 - sy, id === "clinic" ? "#d5d7c1" : "#d3c9b1", 0.018);
    const dw = id === "home" ? 0.36 : 0.57;
    for (let y = 0.12, i = 0; y < 5.3; y += dw, i++) {
      wl(
        [
          [0, y, 0.026],
          [8.57, y, 0.026],
        ],
        "#a5aa91",
        0.85,
      );
      for (let x = 0.11 + (i % 2) * 0.72; x < 8.58; x += id === "home" ? 1.45 : 0.64)
        wl(
          [
            [x, y, 0.026],
            [x, Math.min(y + dw, 5.3), 0.026],
          ],
          "#a5aa91",
          0.67,
        );
    }
    box(
      -0.096,
      -0.085,
      8.86,
      0.12,
      0.0,
      1.18,
      "#ece2cb",
      id === "clinic" ? "#d4ddc6" : "#dfd4b8",
      "#aeb7a0",
      ink,
      1.6,
    );
    box(-0.1, 0.03, 0.12, 5.36, 0.0, 1.18, "#e4dcc3", "#c4c5aa", "#c5cbb0", ink, 1.5);
    const levels=site.levels;
    if (levels.wall>1) {
      for (const x of [0.08,2.02,4.15,6.85]) {
        const color=["","#b9a885","#ba987b","#8b9d90","#92a396"][levels.wall-1];
        front(x,0.045,0.08,0.71,0.98,color);
        if (levels.wall===2) wl([[x,0.06,0.1],[x+0.71,0.06,1.02]],"#756951",2);
        else for (let j=1;j<=3;j++) {
          const z=j*0.24;
          wl([[x,0.06,z],[x+0.71,0.06,z]],"#6f7866",1);
          if (levels.wall===3) wl([[x+(j%2?0.24:0.46),0.06,z],[x+(j%2?0.24:0.46),0.06,z+0.24]],"#736c5a",1);
        }
        if(levels.wall===5) box(x-0.04,0.045,0.8,0.15,1.03,0.1,"#cfceb2","#a8b29b","#879b87");
      }
    }
    for (const x of [1.0, 3.1, 5.8, 7.32]) {
      windowF(x, 0.05, 0.44, 0.8, 0.58);
      windowGuard(x,0.077,0.44,0.8,0.58,levels.window);
    }
    for (const y of [1.2, 3.48]) windowS(0.03, y, 0.46, 0.8, 0.52);
    if (!Street.daylight()) {
      // A single exposed cable leads to the work light in each dark room.
      const bx=l.bench[0];
      wl([[.24,.088,.18],[.24,.088,1.08],[bx-.22,.088,1.08],[bx-.09,.088,.99],[bx,.23,1.05]],"#555c59",1.5);
      front(.14,.094,.36,.19,.29,"#6e746f",ink,0.8);
      for (const offset of [0,.16,.29]) {
        const px=7.06+offset;
        wl([[px,.082,1.16],[px-.035,.082,.97],[px+.02,.082,.89-offset]],"#9da298",1.1);
      }
    }
    // Rear furniture leaves the door openings and routes between the rooms visible.
    if (id === "home") {
      box(0.3, 0.23, 1.28, 0.52, 0.05, 0.44, "#b49b74", "#9e8b6e", "#897b60");
      if (type === "bakery") {
        box(6.86,2.67,1.27,0.69,0.04,0.78,"#8d9c8e","#a4a68c","#788578");
        for (const z of [0.20,0.5]) front(7.01,3.37,z,0.91,0.17,"#6f7869");
        for (const x of [0.45,0.79,1.13]) box(x,0.4,0.24,0.18,0.49,0.10,"#d6b281","#ba9465","#ad8a62");
      } else if (type === "school" || type === "library") {
        box(6.86,2.67,1.27,0.69,0.04,0.48,"#bdad84","#a59470","#8e8767");
        for (const x of [7.03,7.53]) box(x,2.85,0.26,0.28,0.52,0.065,"#b7c3a8","#8ea68e","#7c9481");
        if (type === "school") {
          front(3.91,0.09,0.45,1.36,0.57,"#889e8c");
          front(4.03,0.10,0.59,0.88,0.026,"#e3e1cd",null);
        }
      } else {
        box(6.86, 2.67, 1.27, 0.69, 0.08, 0.32, "#b6bba0", "#a8ad91", "#8c9b84");
        box(6.89, 2.7, 0.3, 0.63, 0.4, 0.09, "#e8dfc7", "#c7c4ac", "#bbbaa5");
        ground(7.24, 2.7, 0.84, 0.63, type === "guesthouse" ? "#8faca1" : "#ad8166", 0.412, ink, 0.7);
      }
      ground(0.64, 2.23, 2.5, 1.5, "#bb9979", 0.034, ink, 0.8);
      ground(0.74, 2.34, 2.3, 1.28, "#cdb193", 0.038, "#8a8069", 0.9);
      for (let x = 1; x < 2.92; x += 0.25)
        wl(
          [
            [x, 2.47, 0.043],
            [x, 3.45, 0.043],
          ],
          "#b09878",
          0.65,
        );
      sprite("chair", 1.08, 2.66, 29);
      sprite("chest", 8.04, 3.16, 38);
      box(0.22, 3.48, 1.34, 0.58, 0.05, 0.26, "#aa967c", "#918269", "#7d765f");
      box(0.24, 3.47, 1.31, 0.14, 0.3, 0.24, "#c4a087", "#a18672", "#92836b");
      for (const dx of [0.3, 0.87])
        box(dx, 3.65, 0.51, 0.34, 0.3, 0.08, "#c3a68e", "#ad937b", "#9b8a71", ink, 0.8);
      box(7.35, 0.24, 0.92, 0.28, 0.02, 0.87, "#b49c78", "#aa9475", "#8c8169");
      for (const z of [0.29, 0.62]) {
        front(7.4, 0.53, z, 0.82, 0.2, "#756e58");
        for (let j = 0; j < 6; j++)
          front(
            7.43 + j * 0.12,
            0.55,
            z + 0.015,
            0.075,
            0.13 + (j % 3) * 0.019,
            ["#b4a283", "#809787", "#bb9275"][j % 3],
            ink,
            0.6,
          );
      }
    } else if (id === "clinic") {
      const medical = !type || type === "pharmacy";
      for (const x of [0.68, 1.52, 2.36]) sprite("chair", x, 2.18, 29);
      for (const y of [3.06, 4.28]) {
        if (medical) {
          box(6.55, y, 1.43, 0.68, 0.12, 0.32, "#dddcca", "#bbc7b4", "#a4b19e");
          box(6.62, y + 0.04, 0.3, 0.56, 0.44, 0.1, "#eae8d5", "#cdd0bc", "#b7bdac");
          ground(7.08, y + 0.03, 0.78, 0.6, "#93afa0", 0.46, ink, 0.6);
        } else if (type === "laundry") {
          for (const x of [6.55,7.29]) {
            box(x,y,0.65,0.64,0.04,0.63,"#daded2","#c4cec0","#9cad9d");
            const [px,py]=P(x+0.32,y+0.645,0.35);
            ellipse(px,py,9.7,11.4,"#819e98",ink,1.25);
            ellipse(px,py,5.2,6.1,"#a5bab1",null);
          }
        } else {
          box(6.55,y,1.43,0.68,0.07,0.42,"#c0b490","#ac9d7b","#928b70");
          for (const [j,x] of [6.74,7.26,7.60].entries()) {
            box(x,y+0.14,type==="office" ? 0.36 : 0.23,0.24,0.49,type==="office" ? 0.06 : 0.18,
              ["#dbcaa5","#a9b99e","#c9a990"][j],"#aa9b7a","#929780");
          }
        }
      }
      if (medical) {
        front(3.82, 0.065, 0.57, 0.13, 0.38, "#a45644", null);
        front(3.69, 0.07, 0.68, 0.4, 0.13, "#a45644", null);
      } else {
        front(3.55,0.085,0.57,0.83,0.33,"#c3cbb4");
        front(3.67,0.091,0.68,0.59,0.072,"#829b85",null);
      }
      for (const z of [0.38, 0.69]) {
        box(5.26, 0.07, 0.99, 0.3, z, 0.055, "#d6d6bc", "#a9b8a1", "#99a98e", ink, 0.8);
        for (let j = 0; j < 5; j++) {
          const xx = 5.32 + j * 0.17;
          box(
            xx,
            0.17,
            0.1,
            0.1,
            z + 0.055,
            0.155,
            ["#c4bc91", "#d6c7a9", "#91a698"][j % 3],
            "#c9c2a5",
            "#a6ac93",
            ink,
            0.65,
          );
          box(xx + 0.017, 0.186, 0.065, 0.07, z + 0.21, 0.04, "#89978a", "#7e8a7b", "#718071", ink, 0.55);
        }
      }
      if (medical) wl(
        [
          [8.12, 3.36, 0.03],
          [8.12, 3.36, 1.05],
          [7.99, 3.36, 1.05],
        ],
        "#738c80",
        1.55,
      );
      if (medical) box(7.95, 3.31, 0.13, 0.075, 0.78, 0.24, "#d6d9be", "#cad4c0", "#b2c6b6", ink, 0.75);
    } else {
      if (type === "depot") {
        for (const x of [0.81,1.63]) box(x,2.18,0.72,0.86,0.05,0.64,"#c3af86","#a59772","#918669");
      } else car(0.8, 2.27, type === "station" ? "#af7766" : "#81988d");
      box(6.17, 2.76, 1.51, 0.65, 0.03, 0.47, "#b0ad90", "#a1916e", "#8f876a");
      for (let j = 0; j < 3; j++) {
        box(5.33 + j * 0.72, 0.3, 0.58, 0.58, 0.02, 0.66, "#b2a487", "#968c73", "#897f67");
      }
      front(3.68, 0.055, 0.33, 1.3, 0.7, "#b19d7d");
      for (let j = 0; j < 5; j++) {
        const x = 3.83 + j * 0.213;
        wl(
          [
            [x, 0.07, 0.86],
            [x + 0.06, 0.07, 0.56 + (j % 2) * 0.08],
          ],
          "#5d6759",
          2.4,
        );
        const p = P(x, 0.072, 0.88);
        ellipse(...p, 2.2, 1.8, null, "#5e695b", 0.85);
      }
      for (const x of [7.51, 7.92]) {
        const p = P(x, 0.93, 0.1);
        ellipse(...p, 11.5, 4.1, "#738074", ink, 1.4);
        ellipse(p[0], p[1] - 0.5, 5, 1.9, "#a8ac93", ink, 0.8);
      }
    }
    drawPartitions(siteId);
    if (bakeCupboards) for (const [index,[x,y]] of l.points.entries())
      drawCupboard(x,y,Street.cupboardArt(siteId,index,site.looted[index]));
    const [wx, wy] = l.bench;
    box(wx - 0.43, wy - 0.48, 0.83, 0.43, 0.04, 0.45, "#af9672", "#968568", "#827963");
    box(wx - 0.48, wy - 0.51, 0.93, 0.48, 0.49, 0.07, "#c6ae85", "#ab9575", "#8e8268");
    wl(
      [
        [wx - 0.23, wy - 0.32, 0.58],
        [wx + 0.14, wy - 0.21, 0.58],
      ],
      "#536658",
      2.7,
    );
    box(wx + 0.17, wy - 0.39, 0.12, 0.13, 0.57, 0.15, "#a3b4a2", "#849686", "#798878");
    if (site.lamp) {
      let [a, d] = P(wx, wy - 0.24, 0.78);
      ellipse(a, d, 5, 8, "#ebbe65", "#526149", 1);
    }
    for (const [x, w] of [
      [0, 1.66],
      [2.85, 5.73],
    ])
      box(x, 5.3, w, 0.11, 0.01, 0.2, "#ddd6bd", "#b9b99e", "#adb19a");
    box(8.59, 0.04, 0.105, 5.37, 0.01, 0.22, "#d9d3b8", "#adbaa0", "#a8b099");
    ground(1.72, 5.35, 1.03, 0.32, "#c1bba3", 0.05, ink, 1);
  }
  const projection = {
    sync(w, h, place, zoom = 1, focus = null, seed = 0, now = 0) {
      interior = !Street.outdoor(place);
      const small = w < 560,
        bw = interior ? 984 : 1100,
        bh = interior ? 577 : 660;
      const scale = Math.max(0.10,Math.min((w - (small ? 8 : 26)) / bw, (h - (small ? 42 : 67)) / bh) * zoom);
      const baseX = 143, baseY = 132;
      let centerX = baseX,
        centerY = baseY;
      if (focus && !interior) {
        const [x,y]=P(focus.x,focus.y);
        const reset=this.place!==place || this.seed!==seed || this.cx==null || Math.hypot(x-this.cx,y-this.cy)>570;
        const dt=Math.max(0,Math.min(0.1,now-(this.time ?? now)));
        const fraction=reset || motionReduced() ? 1 : 1-Math.exp(-12*dt);
        const follow=(at,target,margin)=>at+(target-at-Math.max(-margin,Math.min(margin,target-at)))*fraction;
        centerX=reset ? x : follow(this.cx,x,24/scale);
        centerY=reset ? y-18 : follow(this.cy,y-18,14/scale);
      } else if (focus && (small || zoom > 1.02)) {
        const q = P(focus.x, focus.y);
        const roomW = w / (2 * scale);
        const lo = baseX - bw / 2 + roomW,
          hi = baseX + bw / 2 - roomW;
        centerX = lo < hi ? Math.max(lo, Math.min(hi, q[0])) : baseX;
        if (zoom > 1.1) centerY = baseY * 0.64 + q[1] * 0.36;
      }
      this.scale = scale;
      this.ox = w / 2 - centerX * scale;
      this.oy = h / 2 + 13 - centerY * scale;
      this.w = w;
      this.h = h;
      this.place = place;
      this.cx=centerX;
      this.cy=centerY;
      this.seed=seed;
      this.time=now;
    },
    screen(x, y, z = 0) {
      const p = P(x, y, z);
      return { x: this.ox + p[0] * this.scale, y: this.oy + p[1] * this.scale };
    },
    world(x, y) {
      const a = (x - this.ox) / this.scale,
        b = (y - this.oy) / this.scale;
      return this.vector(a, b);
    },
    vector(a, b) {
      const ux = interior ? 69 : 51,
        vx = interior ? -55 : -38,
        uy = interior ? 24 : 17,
        vy = interior ? 35 : 25,
        d = ux * vy - vx * uy;
      return { x: (a * vy - b * vx) / d, y: (b * ux - a * uy) / d };
    },
  };
  function drawPartitions(place) {
    for (const [ax,ay,bx,by] of Street.walls(place)) {
      const w=Math.max(.085,bx-ax+.06), d=Math.max(.085,by-ay+.06);
      box(ax-.035,ay-.035,w,d,.025,.42,"#e1dbc4","#b3baa0","#a9b39a",ink,1.2);
      box(ax-.035,ay-.035,.085,.085,.44,.32,"#cec6af","#b5ac92","#a3a78c",ink,1);
    }
  }
  function sideRack(count) {
    for (const x of [5.08,7.43]) box(x,0.46,0.12,0.67,0,1.12,"#bdab85","#9c8d6b","#897f64");
    for (const z of [0.17,0.8]) box(5.02,0.43,2.58,0.74,z,0.1,"#cdb58d","#a9956e","#8d8064");
    for (let i=0;i<Math.min(6,count);i++)
      planks(5.18+(i%3)*.68,1.12,.28+Math.floor(i/3)*.62,.55,.22);
  }
  function sideRoom(id) {
    const tone = { man: "#a27661", lan: "#7a998a", du: "#9c9270", qiao: "#8795a0" }[id];
    box(-0.12,-0.12,8.9,5.64,-0.27,0.27,"#ded4b7","#b6ad92","#9ca78d",ink,2);
    ground(0,0,8.65,5.36,"#d6c8a8");
    for (let y = 0.25; y < 5.25; y += 0.39) wl([[0,y,0.015],[8.6,y,0.015]],"#b4ad91",0.9);
    box(0,0,8.65,0.16,0,1.49,"#d4d0b8","#cbc7ac","#a7b09a");
    box(-0.04,0,0.14,5.36,0,1.38,"#ded7bd","#c7c1a6","#b9bea6");
    front(3.25,0.17,0.5,1.1,0.73,tone);
    front(3.36,0.19,0.59,0.88,0.52,"#cdd7c4");
    wl([[3.81,0.2,0.59],[3.81,0.2,1.12]],ink,1.4);
    box(0.45,0.44,1.8,0.86,0,0.3,"#b4a384","#9b9078","#95896f");
    box(0.49,0.46,1.63,0.78,0.3,0.1,tone,tone,"#8f947d");
    box(0.59,0.52,0.44,0.56,0.4,0.12,"#e6dec6","#cec6af","#c3bea7");
    drawPartitions("annex");
    textFace(6.28,0.175,1.21,Households.homes[id].name + "的仓",12,"#475c4c");
    sprite("chair",0.66,2.32,36);
    for (const [x,w] of [[0,1.63],[2.91,5.7]]) box(x,5.32,w,0.11,0,0.2,"#d9d0b5","#b6ac91","#a5a385");
    ground(1.68,5.33,1.17,0.29,"#c8b58e",0.04,ink);
    box(8.62,0,0.1,5.39,0,0.2,"#d8d1b6","#c0b79a","#acaa90");
  }
  function sheet(s, bakeCupboards=!Street.darkHall(s)) {
    const id = s.place,
      site = s.sites[id],
      key = (Street.daylight() ? "day/" : "dark/") + id + (id === "annex" ? s.block.inside : "") + (site ? (bakeCupboards ? site.looted.join("") : "") + site.lamp + "/" + site.levels.wall + "/" + site.levels.window : "");
    if (cache.has(key)) return cache.get(key);
    const cvs = document.createElement("canvas"),
      ratio = 1.45;
    cvs.width = 1500 * ratio;
    cvs.height = 840 * ratio;
    const prior = ctx;
    ctx = cvs.getContext("2d");
    ctx.scale(ratio, ratio);
    ctx.translate(466, 245);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    interior = !Street.outdoor(id);
    if (id === "annex") sideRoom(s.block.inside);
    else if (interior) room(id,s,bakeCupboards);
    else street();
    ctx = prior;
    const result = { cvs, ratio };
    cache.set(key, result);
    if (cache.size > 9) cache.delete(cache.keys().next().value);
    return result;
  }
  const cityLayers=new Map();
  function cityBitmaps(tile,seed,night) {
    const key=tile.id+"/"+seed+"/"+(Street.daylight() ? night ? "night" : "day" : "dark");
    if (cityLayers.has(key)) {
      const layer=cityLayers.get(key);
      cityLayers.delete(key);
      cityLayers.set(key,layer);
      return layer;
    }
    function raster(faces) {
      const projected=faces.map(face=>({...face,points:face.points.map(p=>P(...p))}));
      const points=projected.flatMap(face=>face.points);
      const x=Math.floor(Math.min(...points.map(p=>p[0])))-2;
      const y=Math.floor(Math.min(...points.map(p=>p[1])))-2;
      const w=Math.ceil(Math.max(...points.map(p=>p[0])))-x+2;
      const h=Math.ceil(Math.max(...points.map(p=>p[1])))-y+2;
      const cvs=document.createElement("canvas"), ratio=0.76;
      cvs.width=Math.ceil(w*ratio);
      cvs.height=Math.ceil(h*ratio);
      const prior=ctx;
      ctx=cvs.getContext("2d");
      ctx.scale(cvs.width/w,cvs.height/h);
      ctx.translate(-x,-y);
      ctx.lineJoin="round";
      for(const face of projected) poly(face.points,face.fill,face.stroke,1);
      if (night && Street.daylight()) {
        ctx.globalCompositeOperation="source-atop";
        ctx.fillStyle="#263d4b75"; ctx.fillRect(x,y,w,h);
      }
      ctx=prior;
      return {cvs,x,y,w,h};
    }
    const art=City.art(tile,tile.hub ? Object.values(Households.homes) : [],Street.daylight());
    // Depth is measured at the object's feet in tile units, not at the bitmap's pixel origin.
    const layer={terrain:raster(art.terrain),scenery:art.scenery.map(({faces,x,y,site})=>({
      anchor:{x,y},site,...raster(faces)
    }))};
    cityLayers.set(key,layer);
    if (cityLayers.size>36) cityLayers.delete(cityLayers.keys().next().value);
    return layer;
  }
  function drawTerrain(s,pr,night) {
    const minX=-pr.ox/pr.scale,minY=-pr.oy/pr.scale;
    const maxX=minX+pr.w/pr.scale,maxY=minY+pr.h/pr.scale;
    ctx.fillStyle=Street.daylight() ? (night ? "#818f84" : "#cdd3ba") : "#a0aba4";
    ctx.fillRect(minX,minY,maxX-minX,maxY-minY);
    const {west,east,north,south}=City.bounds;
    const props=[];
    for(const t of City.make(s.citySeed).tiles) {
      const [x,y]=P(t.origin.x,t.origin.y);
      if(x+51*east-38*north<minX-70 || x+51*west-38*south>maxX+70 ||
         y+17*east+25*south<minY-50 || y+17*west+25*north-180>maxY+70) continue;
      const layer=cityBitmaps(t,s.citySeed,night), base=layer.terrain;
      ctx.drawImage(base.cvs,x+base.x,y+base.y,base.w,base.h);
      for(const item of layer.scenery) props.push({
        p:City.point(t,item.anchor), scenery:item, x:x+item.x, y:y+item.y,
      });
    }
    return props;
  }
  const atlasScale=(w,h,atlas)=>Math.max(0.05,Math.min((w-18)/atlas.w,(h-18)/atlas.h));
  function frameAtlas(canvas,atlas,bounds,maxZoom) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const fits=Math.min((w-48)/Math.max(1,bounds.w),(h-68)/Math.max(1,bounds.h));
    const zoom=Math.max(0.6,Math.min(maxZoom,fits/atlasScale(w,h,atlas)));
    return {x:bounds.x+bounds.w/2,y:bounds.y+bounds.h/2,zoom};
  }
  function drawAtlas(canvas,atlas,state,view) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!(w>0 && h>0)) return null;
    const dpi=Math.min(2,window.devicePixelRatio || 1);
    const pw=Math.round(w*dpi),ph=Math.round(h*dpi);
    if (canvas.width!==pw || canvas.height!==ph) { canvas.width=pw; canvas.height=ph; }
    const c=canvas.getContext("2d");
    c.setTransform(dpi,0,0,dpi,0,0);
    const scale=atlasScale(w,h,atlas)*view.zoom;
    const center=(value,low,length,span)=>{
      const pad=span/(2*scale);
      return pad*2>=length ? low+length/2 : Math.max(low+pad,Math.min(low+length-pad,value));
    };
    const gutter=15/scale;
    view.x=center(view.x,atlas.x-gutter,atlas.w+2*gutter,w);
    view.y=center(view.y,atlas.y-gutter,atlas.h+2*gutter,h);
    const x=w/2-view.x*scale,y=h/2-view.y*scale;
    const at=p=>[x+p.x*scale,y+p.y*scale];
    const rect=(p,color)=>{
      const [px,py]=at(p),pw=p.w*scale,ph=p.h*scale;
      if(px+pw<0 || py+ph<0 || px>w || py>h) return;
      c.fillStyle=color; c.fillRect(px,py,pw,ph);
    };
    c.fillStyle="#132028"; c.fillRect(0,0,w,h);
    rect(atlas,"#202f37");
    rect(atlas.river,"#273e4a");
    for (const road of atlas.roads) rect(road,"#52616a");
    const plots=["#354b4a","#4b463d","#47404b","#384853","#304850"];
    for (const plot of atlas.plots) rect(plot,plots[plot.zone]);
    if (state.linenAlternate?.length) {
      c.beginPath(); state.linenAlternate.forEach((p,i)=>i?c.lineTo(...at(p)):c.moveTo(...at(p)));
      c.strokeStyle=state.selected.linenLane==="cut" ? "#8ab0a7" : "#c59772";
      c.lineWidth=1.5; c.setLineDash([2,4]); c.stroke(); c.setLineDash([]);
    }
    if(state.preview.length>1 && state.seconds>0) {
      c.beginPath();
      state.preview.forEach((p,i)=>i?c.lineTo(...at(p)):c.moveTo(...at(p)));
      c.lineCap="round"; c.lineJoin="round";
      c.strokeStyle="#101b20"; c.lineWidth=5; c.stroke();
      c.strokeStyle=state.selected?.linenLane==="cut" ? "#e4ae78" : "#9bd6be"; c.lineWidth=2.5; c.setLineDash([5,4]); c.stroke(); c.setLineDash([]);
    }
    function dot(p,r,color) {
      const [x,y]=at(p);
      c.beginPath(); c.arc(x,y,r,0,Math.PI*2);
      c.fillStyle=color; c.fill(); c.strokeStyle="#d7e1dc"; c.lineWidth=1.5; c.stroke();
    }
    function pin(p,color) {
      const [x,y]=at(p);
      c.beginPath(); c.moveTo(x,y+2); c.lineTo(x-5,y-4); c.lineTo(x,y-10); c.lineTo(x+5,y-4); c.closePath();
      c.fillStyle=color; c.fill(); c.strokeStyle="#d7e1dc"; c.lineWidth=1.3; c.stroke();
    }
    pin(state.home,"#dbad73");
    for (const p of state.pins) pin(p,"#d88163");
    for (const work of state.works || []) pin(work,work.online ? "#447a66" : "#b17c42");
    for (const stop of state.patrol || []) pin(stop,"#548a80");
    if (state.alleyTinSpot) {
      const [px,py]=at(state.alleyTinSpot);
      c.fillStyle="#293b3a"; c.strokeStyle="#f1ca97"; c.lineWidth=1.5;
      c.fillRect(px-4,py-6,8,7); c.strokeRect(px-4,py-6,8,7);
      c.beginPath(); c.ellipse(px,py-6,4,1.8,0,0,Math.PI*2); c.fill(); c.stroke();
    }
    for (const o of state.stations || []) dot({x:o.x,y:o.y-4/scale},4.1,o.available ? "#cd9459" : "#aaa692");
    for (const depot of state.depots) {
      const [px,py]=at(depot);
      c.fillStyle=depot.count ? "#9eac87" : "#aaa692";
      c.fillRect(px-3.5,py-7.5,7,7);
      c.strokeStyle="#d7e1dc"; c.lineWidth=1;
      c.strokeRect(px-3.5,py-7.5,7,7);
    }
    for (const car of state.vehicles) dot({x:car.x,y:car.y-4/scale},4.4,"#81a8bb");
    dot(state.position,5.1,"#79c9ae");
    if (state.seconds>0 || state.selected.id) {
      const [px,py]=at(state.selected);
      c.beginPath(); c.arc(px,py,10,0,Math.PI*2);
      c.strokeStyle="#e0a17b"; c.lineWidth=2; c.stroke();
    }
    return {x,y,scale};
  }
  // Native vector silhouettes, drawn in the world at the same ground anchors
  // as the former heavy actor. Pose follows combat state; it never sets it.
  function namedActorScale(scale) { return Math.max(interior?1.55:1.38, .82/scale); }
  function namedActor(p, dir, step, pose) {
    const [x,y]=P(p.x,p.y), edge="#252b2a";
    const raised=p.windup>0 && !(p.boss==="rail" && p.diverted), down=p.recovery>0;
    ctx.save();
    ctx.translate(x,y);
    const z=namedActorScale(projection.scale);
    ctx.scale(z,z);
    ellipse(0,1,13,3.6,"#252b2a55");
    if (pose) {
      ctx.translate(pose.x,pose.y);
      ctx.rotate(pose.lean);
      ctx.scale(1,pose.height);
    }
    ctx.scale(dir<0?-1:1,1);
    const shape=(pts,c)=>poly(pts,c,edge,1.8);
    const path=(pts,c,w)=>line(pts,c,w);
    const body=(c)=>pose?.flash || c;
    if(p.boss==="pump"){
      // A bent station worker, all boiler and low weight. The hose arches
      // above the housings on charge and hangs limp on recovery.
      path([[-10,-13],[-10+step,-2],[-14+step,0]],edge,5);
      path([[5,-11],[5-step,-2],[10-step,0]],edge,5);
      shape([[-14,-15],[-13,-25],[-6,-28],[6,-26],[10,-19],[11,-11],[-7,-8]],body("#667b74"));
      const h=raised?-37:-30;
      shape([[-17,-16],[-18,h+7],[-12,h],[-5,h],[-1,h+5],[1,-17],[-5,-13]],body("#397f84"));
      path([[-15,h+8],[-4,h+7]],"#b3d4bf",2.3);
      path([[-14,h+12],[-4,h+11]],edge,2);
      const n=down?4:raised?-6:0;
      shape([[4,-24+n],[12,-24+n],[17,-20+n],[16,-14+n],[8,-13+n],[3,-17+n]],"#92a895");
      path([[3,-19+n],[17,-19+n]],"#d1c592",2.4);
      const q=raised?-35:down?-5:-13;
      path([[-15,h+5],[-20,h+9],[-19,-13],[-11,-8],[9,-9],[17,q+5],[20,q]],edge,4);
      path([[-15,h+5],[-20,h+9],[-19,-13],[-11,-8],[9,-9],[17,q+5],[20,q]],"#a0c4a9",1.5);
    } else if(p.boss==="rail") {
      // Tall, square step; takes the front of a freight car with him.
      path([[-9,-16],[-11+step,-3],[-16+step,0]],edge,5);
      path([[7,-16],[10-step,-4],[16-step,0]],edge,5);
      shape([[-12,-31],[2,-34],[12,-29],[13,-13],[-11,-12]],body("#7e6854"));
      shape([[-9,-32],[-8,-39],[0,-41],[7,-37],[7,-31]],"#ad9877");
      path([[-10,-34],[8,-34]],"#d8c7a0",2.2);
      ctx.save();
      ctx.translate(raised?2:p.diverted?-12:10,raised?-28:down?-10:-18);
      ctx.rotate(raised?-.12:p.diverted?.68:down?.8:.31);
      shape([[-15,-12],[13,-12],[13,10],[-15,10]],body("#9d8054"));
      path([[-13,-9],[11,-9]],"#e2c08a",2);
      for(let k=-10;k<=10;k+=7)path([[k,-6],[k,7]],"#4e5044",1.6);
      path([[-13,6],[10,-8]],"#c4ac78",2.7);
      ctx.restore();
    } else {
      // Narrow bell coat and an unmistakable lantern at the end of a hook.
      path([[-5,-10],[-4+step,-1],[-8+step,0]],edge,3.6);
      path([[4,-9],[5-step,-1],[9-step,0]],edge,3.6);
      const dip=down?9:0;
      shape([[-8,-32+dip],[4,-35+dip],[9,-26+dip],[6,-19],[13,-8],[5,-5],[-11,-8],[-8,-18]],body("#626755"));
      shape([[-10,-34+dip],[-6,-45+dip],[1,-47+dip],[7,-39+dip],[5,-33+dip]],"#41483c");
      path([[-8,-37+dip],[6,-37+dip]],"#d0bb8a",2.2);
      path([[-3,-29+dip],[-4,-15],[0,-8]],"#a3a487",1.6);
      const lamp=raised?(p.pulses===1?-46:-34):down?-13:-24;
      path([[4,-26+dip],[13,-23+dip],[18,lamp-10],[22,lamp-9],[23,lamp-5]],edge,3.1);
      shape([[17,lamp-5],[24,lamp-5],[26,lamp+3],[23,lamp+9],[18,lamp+9],[15,lamp+3]],"#e4c774");
      path([[20,lamp-3],[20,lamp+7]],"#fff0b6",2);
      if(raised && p.pulses===1) path([[27,lamp-7],[30,lamp-3],[28,lamp],[32,lamp+4]],"#fff1bd",1.4);
    }
    ctx.restore();
  }
  function heroScale() {
    return Math.max(interior ? 1.16 : 1, Math.min(1.8, .68 / projection.scale));
  }
  function actor(p, type, t, move = false, dir = 1, elite = false, pose, gear) {
    const [a, b] = P(p.x, p.y),
      runner = type === "foe" && p.fast,
      big = elite ? 1.38 : 1,
      step = move ? Math.sin(t * (runner ? 14 : 10) + p.x) * (runner ? 3 : 2.2) : 0;
    ctx.save();
    ctx.translate(a, b);
    const size=type==="you" ? heroScale() : big * (interior ? 1.16 : 1);
    ctx.scale(size,size);
    const hero = type === "you",
      npc = type === "npc",
      dead = type === "foe",
      sk = dead ? "#a5ad86" : "#d4b589";
    ellipse(1, 1, 10, 3.6, "#3a453a39");
    if (hero) {
      ellipse(0, 0.2, 13, 5, null, "#a75733", 2);
      ellipse(0, 0.2, 15.2, 6.1, null, "#fff4d3", 1.1);
    }
    if (pose) {
      ctx.translate(pose.x, pose.y);
      ctx.rotate(pose.lean);
      ctx.scale(1, pose.height);
    }
    ctx.scale(dir < 0 ? -1 : 1, 1);
    if (runner) ctx.transform(1,0,-0.16,0.94,0,0);
    const jacket = pose?.flash || (hero ? "#eb914c" : npc ? "#658a79" : type === "porter" ? "#80585a" : elite ? "#80655a" : runner ? "#a77a57" : "#87916f"),
      pants = hero ? "#485d57" : "#606d58";
    if (type === "sleep") {
      ellipse(0, -3, 11.4, 4.5, "#8c9577", ink, 1.2);
      ellipse(8, -5, 4.3, 4.2, sk, ink);
      line(
        [
          [-10, -4],
          [-14, -2],
        ],
        ink,
        2,
      );
      ctx.restore();
      return;
    }
    line(
      [
        [-2.3, -10],
        [-3.4 - step, -2],
        [-1 - step, -1],
      ],
      ink,
      4.4,
    );
    line(
      [
        [2, -10],
        [2.4 + step, -2],
        [5.1 + step, -1],
      ],
      ink,
      4.4,
    );
    line(
      [
        [-2.2, -10],
        [-3.3 - step, -3],
      ],
      pants,
      2.4,
    );
    line(
      [
        [2, -10],
        [2.3 + step, -3],
      ],
      pants,
      2.4,
    );
    poly(
      [
        [-3.7, -19],
        [1.9, -19],
        [4.8, -15],
        [4.4, -9],
        [-4.7, -9],
        [-5.1, -14],
      ],
      jacket,
      ink,
      1.3,
    );
    if (hero) {
      poly(
        [
          [-5.8, -18],
          [-3.1, -18],
          [-3.7, -11],
          [-6.8, -11],
        ],
        "#758270",
        ink,
        0.9,
      );
      line(
        [
          [-2, -18],
          [0.5, -13],
        ],
        "#dfb381",
        1.2,
      );
    }
    if (runner) {
      line([[-4.5,-15],[1,-17]],"#ebd7ae",1.3);
      line([[-4.5,-12],[1,-14]],"#ebd7ae",1.3);
    }
    if (dead) {
      if (elite && p.windup > 0) {
        const lift = motionReduced() ? 1 : 0.68 + 0.32 * ease((Street.heavyAttack.windup - p.windup) / 0.35);
        for (const side of [-1, 1]) {
          const hand = [side * 8, -17 - 18 * lift];
          const arm = [[side * 3, -17], [side * 10, -19 - 6 * lift], hand];
          line(arm, "#453d32", 5.8);
          line(arm, jacket, 3.7);
          ellipse(...hand, 2.5, 2.8, "#d7b888", "#493d32", 1.4);
        }
      } else {
        line([[1.2, -16], [5.3, -15], [10, -15 + step]], jacket, 3.1);
        line([[-1, -14], [4, -12], [8.5, -12]], sk, 1.9);
      }
    } else
      line(
        [
          [2, -16],
          [4.7, -12 + step * 0.3],
          [6, -11 + step * 0.4],
        ],
        ink,
        2.2,
      );
    ellipse(0.2, -22, 4.2, 4.9, sk, ink, 1.25);
    if (!dead) {
      poly(
        [
          [-4.4, -23],
          [-3.4, -26.8],
          [0.8, -28],
          [4, -25.9],
          [6.0, -23.1],
          [1, -24],
        ],
        hero ? "#5b6450" : "#768c72",
        ink,
        1,
      );
    } else
      line(
        [
          [-3, -24.1],
          [0, -25.8],
          [3, -25],
        ],
        "#687761",
        1.6,
      );
    ellipse(2.4, -22.4, 0.72, 0.73, dead ? "#8f503e" : ink);
    if (hero || npc)
      line(
        [
          [-2, -18.9],
          [2, -18.1],
          [4, -19.0],
        ],
        hero ? "#e0ae71" : "#d1b778",
        1.5,
      );
    if (type === "porter") {
      poly([[-5,-24],[-3,-28],[2,-29],[5,-26],[6,-24]], "#b98f5a", ink, 1.2);
      line([[-5,-19],[3,-15]], "#e0bf83", 2.3);
    }
    if (hero && gear) {
      const rank=gear.clubLevel;
      const tint=["#997e55","#b49974","#c5ae8e","#89988d","#b9a063"][rank-1];
      line([[5,-10],[13,-17-rank]],ink,3+rank*0.38);
      line([[5,-10],[13,-17-rank]],tint,1.6+rank*0.38);
      if (rank>=2) line([[6,-11],[8,-13]],"#e2d1a8",2.4);
      if (rank>=4) line([[10,-17],[12,-16]],rank===5?"#e2be70":"#617b69",2);
      if (gear.bow) {
        const wood=["#91734d","#ab8965","#82957e","#527e78","#807c4e"][gear.bowLevel-1];
        line([[-8,-7],[-6,-23]],ink,3.2); line([[-8,-7],[-6,-23]],wood,1.8);
        line([[-13,-21],[-8,-23],[-2,-23],[1,-21]],wood,2.2);
        line([[-13,-21],[-7,-13],[1,-21]],"#dfce9e",0.8);
      }
    }
    ctx.restore();
  }
  function drawHandcart(s, dir) {
    const c = s.block.cart;
    if (!c || (c.place || "street") !== s.place) return;
    const [x, y] = P(c.x, c.y);
    ctx.save();
    ctx.translate(x + (c.pushing ? dir * 13 : 0), y + 2);
    ctx.scale(c.pushing ? dir : 1, 1);
    ellipse(3, 1, 16, 4, "#4a453840");
    ellipse(11, -4, 3.2, 4.4, "#676957", ink, 1.3);
    line([[-14,-12],[-10,-13],[-5,-5],[12,-7]], ink, 2.6);
    poly([[-8,-7],[9,-13],[18,-10],[1,-4]], "#cda575");
    poly([[-8,-7],[1,-4],[1,-1],[-8,-4]], "#a07e59");
    poly([[1,-4],[18,-10],[18,-7],[1,-1]], "#b29165");
    for (let i = 0; i < c.wood; i++) {
      const a = (i % 2) * 2.7, b = -Math.floor(i / 2) * 3;
      poly([[-8+a,-10+b],[10+a,-16+b],[13+a,-14+b],[-5+a,-8+b]], "#d7b381", ink, 0.9);
    }
    if (s.part === "cart") {
      const h = c.wood ? -6 : 0;
      line([[-6,-12+h],[11,-17+h]], ink, 5.4);
      line([[-6,-12+h],[11,-17+h]], "#68877f", 3.4);
      line([[4,-17+h],[6,-12+h]], "#e4b16f", 2);
    }
    ellipse(2, -1, 3.5, 4.8, "#616b62", ink, 1.4);
    ellipse(2, -1, 1.1, 1.6, "#dccaa0");
    ctx.restore();
  }
  const vehicleFaces=new Map();
  function drawVehicle(car) {
    const [cx,cy]=P(car.x,car.y);
    ellipse(cx,cy+1,car.id==="truck" ? 61 : 51,13,"#393f3340");
    if (car.driving) ellipse(cx,cy,42,15,null,"#eadcba",2);
    if (!vehicleFaces.has(car.id)) vehicleFaces.set(car.id,City.vehicleArt(car.id).scenery[0].faces);
    for(const face of vehicleFaces.get(car.id)) {
      const points=face.points.map(([x,y,z])=>{
        const q=P(car.x+x,car.y+y,z);
        if (car.dir<0) q[0]=2*cx-q[0];
        return q;
      });
      poly(points,face.fill,face.stroke,1.1);
    }
    if (car.driving) {
      const [x,y]=P(car.x+0.91,car.y+0.19,0.30);
      ellipse(car.dir<0 ? 2*cx-x : x,y,7,3,"#f1d69d",null);
    }
  }
  function drawCivicWork(point,t) {
    const {id,x,y,online}=point, light=online ? "#f5cf7f" : "#bbaa93";
    box(x-.46,y-.29,.86,.54,0,.14,"#d4cbb2","#aa9e86","#938e7c");
    if (id==="water") {
      box(x-.35,y-.19,.52,.36,.15,.4,"#9eb7a2","#7d9d90","#66867d");
      const [px,py]=P(x+.18,y+.10,.49);
      ellipse(px,py,12,16,"#a9bcaa","#4c675e",2);
      for (let i=0;i<4;i++) {
        const a=i*Math.PI/2+(online && !motionReduced() ? t*1.7 : 0);
        line([[px,py],[px+10*Math.cos(a),py+13*Math.sin(a)]],"#516e62",2.4);
      }
      ellipse(px,py,3,3,light,ink);
    } else if (id==="freight") {
      planks(x-.32,y+.10,.18,.66,.13);
      if (online) sprite("crate-wood",x+.18,y-.08,30,.19);
    } else {
      box(x-.30,y-.15,.6,.35,.15,.6,"#a7b5a0","#819885","#697f77");
      for (const dx of [-.16,.06,.24]) {
        const [px,py]=P(x+dx,y,.80);
        line([[px,py],[px,py-10]],"#4c5951",2);
        ellipse(px,py-5,3.8,1.9,light,ink,1);
      }
    }
  }
  function drawDayFind(s) {
    const drop = Street.radioDrop(s);
    if (drop && s.place === "street") {
      sprite("crate-wood", drop.x, drop.y + 0.12, 28);
      const [x, y] = P(drop.x, drop.y, 0.36);
      if (drop.id === "fieldKit") {
        poly([[x-8,y-4],[x+3,y-6],[x+8,y-2],[x-4,y+2]], "#ede5c9");
        line([[x-4,y-2],[x+3,y-3]], "#9b5346", 2);
        line([[x-1,y-5],[x+1,y]], "#9b5346", 2);
      } else planks(drop.x - 0.18, drop.y + 0.12, 0.32, 0.5, 0.25);
    }
    const o = Street.dayOpportunity(s);
    if (!o || o.place !== s.place || !Street.hallVisible(s,o)) return;
    if (o.id === "supply") {
      sprite("cart-furniture-4", o.x, o.y + 0.25, 60);
      sprite("crate-wood", o.x - 0.19, o.y, 19, 0.24);
      if (s.elapsed < Street.delivery.partialAt) sprite("crate-wood", o.x + 0.22, o.y, 21, 0.24);
    } else if (o.id === "unload") {
      const cart = Street.delivery.cart;
      sprite("cart-furniture-4", cart.x, cart.y + 0.25, 60);
      sprite("crate-wood", o.x + 0.32, o.y + 0.05, 24);
    } else if (o.id === "keybox") {
      sprite("chest", o.x - 0.14, o.y + 0.12, 30);
      const [x, y] = P(o.x, o.y, 0.35);
      ellipse(x, y, 3.4, 2.6, null, "#a67635", 2);
      line([[x+3,y],[x+10,y-2],[x+11,y]], "#996f35", 2.3);
    } else {
      box(o.x - 0.36, o.y - 0.24, 0.62, 0.38, 0, 0.25, "#afaf97", "#8f957f", "#747c70");
      wl([[o.x-0.17,o.y,0.42],[o.x+0.24,o.y,0.42]], ink, 8);
      wl([[o.x-0.17,o.y,0.42],[o.x+0.24,o.y,0.42]], "#c5a36d", 5);
    }
  }
  function gradedDoor(x,y,doorLevel) {
    const z=interior?0.04:0.1, h=interior?0.62:0.97;
    front(x-0.35,y+0.06,z,0.7,h,["","#ab8a62","#a78a65","#7c9482","#607b6b"][doorLevel-1]);
    for(const f of [0.2,0.76]) front(x-0.35,y+0.075,z+h*f,0.7,0.072,doorLevel>=3?"#566659":"#c4a173");
    if(doorLevel===2) wl([[x-0.32,y+0.09,z+h*.25],[x+0.3,y+0.09,z+h*.77]],"#705d42",2.8);
    if(doorLevel===4) front(x-0.17,y+0.085,z+h*.56,0.32,0.12,"#465b4d");
    if(doorLevel===5) {
      const [px,py]=P(x,y+0.1,z+h*.48);
      ellipse(px,py,5,5.8,null,"#dec48a",2.1); line([[px-4,py-2],[px+4,py+2]],"#d7b97d",1.5);
    }
  }
  function materialCrate(point,stock) {
    const x=point.x,y=point.y-0.28;
    box(x-0.37,y-0.22,0.75,0.43,0,0.27,"#c4ac85","#aa9273","#8d8169");
    if (stock.wood) planks(x-0.35,y+0.10,0.29,0.42,0.16);
    if (stock.metal) box(x+0.07,y-0.12,0.24,0.22,0.27,0.11,"#a6b4a2","#7c8f80","#687b6d");
    if (stock.parts) box(x-0.11,y-0.13,0.16,0.14,0.29,0.18,"#c9b384","#a0906e","#877c60");
  }
  function drawGate(s, t, b) {
    const site = s.sites[b.id],
      night = s.phase === "night",
      target = b.id === s.base && night;
    const {x,y}=interior ? {x:2.23,y:5.26} : Street.gate(b.id,3.245);
    const doorLevel=site.levels.door;
    if (doorLevel>=2 && site.hp>0) {
      gradedDoor(x,y,doorLevel);
    } else if (site.max > b.hp && site.hp > 0) {
      planks(x - 0.35, y + 0.05, interior ? 0.09 : 0.21, 0.69, interior ? 0.32 : 0.68);
    }
    if (!interior && site.levels.window>1) windowGuard(x-1.1,y+0.06,0.42,0.64,0.55,site.levels.window);
    if (site.brace && site.hp > 0) {
      const rank=site.levels.brace, z = site.brace === "armed" ? 0.75 : 0.33;
      for(const dx of (rank>=4 ? [-0.11,0.11] : [0])) {
        const start=[x-0.29+dx,y+0.18,0.08], tip=[x+0.26+dx,y+0.12,z];
        wl([start,tip],ink,5+rank*0.5);
        wl([start,tip],site.brace==="armed" ? "#d5ae6c" : "#898f82",2.5+rank*0.4);
        if (rank>=2) wl([start,[x+dx,y+0.15,z*.6]],rank===2?"#6f927e":"#99a691",4+rank*0.5);
      }
      if(rank===5) box(x-0.46,y+0.03,0.47,0.26,0.03,0.16,"#c4b177","#87947b","#6f816c");
    }
    if (site.panelHits > 0 && site.hp > 0) {
      const rank=site.levels.panel, left=x-0.72;
      front(left,y+0.19,0.06,0.43,0.5,["#b49974","#b69b70","#aa9778","#859486","#657d6c"][rank-1]);
      if(rank===2) wl([[left,y+0.21,0.1],[left+0.43,y+0.21,0.52]],"#795e43",2.1);
      if(rank>=3) wl([[left,y+0.21,0.07],[left,y+0.21,0.55],[left+0.42,y+0.21,0.55]],rank===5?"#d3b677":"#637468",2.8);
      for (let i=0;i<Math.min(4,site.panelHits);i++)
        wl([[left+0.02,y+0.20,0.11+i*0.10],[left+0.4,y+0.20,0.11+i*0.10]],rank>=4?"#566e62":"#8c7959",1.6);
    }
    if (site.hp <= 0) {
      for (let i = 0; i < 3; i++)
        wp(
          [
            [x - 0.41 + i * 0.24, y, 0.02],
            [x - 0.34 + i * 0.24, y + 0.04, 0.02],
            [x - 0.21 + i * 0.24, y + 0.32, 0.02],
            [x - 0.3 + i * 0.24, y + 0.3, 0.02],
          ],
          "#bd9d77",
          ink,
          0.8,
        );
    }
    if (site.lamp || target) {
      const q = P(x + 0.4, y, interior ? 0.56 : 0.97);
      const lamp=site.levels.lamp;
      if (night) {
        const r = (site.lamp ? 18 : 9) + Math.sin(t * 2.3);
        const g = ctx.createRadialGradient(...q, 1, ...q, r);
        g.addColorStop(0, site.lamp ? "#ffe4a3c9" : "#e7bd7b7a");
        g.addColorStop(1, "#f6d89900");
        ctx.fillStyle = g;
        ctx.fillRect(q[0] - r, q[1] - r, r * 2, r * 2);
      }
      poly(
        [
          [q[0] - 3, q[1] - 5],
          [q[0] + 3, q[1] - 5],
          [q[0] + 4, q[1] + 3],
          [q[0] - 4, q[1] + 3],
        ],
        night ? "#e8c079" : "#b4ab84",
        ink,
        0.9,
      );
      if(lamp>=2) {
        line([[q[0]-4,q[1]+4],[q[0]-4,q[1]-6],[q[0]+3,q[1]-7],[q[0]+4,q[1]+3]],"#5e654d",1.3);
        if(lamp>=3) poly([[q[0]-7,q[1]-3],[q[0]-3,q[1]-10],[q[0]+4,q[1]-10],[q[0]+7,q[1]-4]],"#86967a",ink,0.9);
        if(lamp>=4) for(const dx of (lamp===5?[-9,0,9]:[-7,7])) {
          ellipse(q[0]+dx,q[1]-6,4.4,4.9,"#c4a164",ink,1.2);
          ellipse(q[0]+dx,q[1]-6,2.7,3.2,night?"#ffe5a4":"#e5c68e");
        }
      }
    }
    if (target) {
      const q = P(x, y + 0.04, interior ? 0.56 : 1.34),
        w = 28;
      ctx.fillStyle = "#38463b";
      ctx.fillRect(q[0] - w / 2 - 1, q[1] - 2, w + 2, 4);
      ctx.fillStyle = site.hp < site.max * 0.35 ? "#d99869" : "#daca8d";
      ctx.fillRect(q[0] - w / 2, q[1] - 1, (w * site.hp) / site.max, 2);
    }
  }
  const lightMap=document.createElement("canvas");
  function nightLighting(s,pr,dpi) {
    const w=pr.w,h=pr.h, scale=.5;
    if (lightMap.width!==Math.ceil(w*scale) || lightMap.height!==Math.ceil(h*scale)) {
      lightMap.width=Math.ceil(w*scale);
      lightMap.height=Math.ceil(h*scale);
    }
    const mask=lightMap.getContext("2d");
    mask.setTransform(lightMap.width/w,0,0,lightMap.height/h,0,0);
    mask.globalCompositeOperation="source-over";
    const lamps=Street.lightSources(s), pools=Street.hallPools(s,lamps);
    mask.fillStyle=interior ? "#060b11" : "#263640";
    mask.fillRect(0,0,w,h);
    if (!interior) {
      const focus=pr.screen(s.p.x,s.p.y,0), radius=Math.max(w,h)*.61;
      const falloff=mask.createRadialGradient(focus.x,focus.y,radius*.14,focus.x,focus.y,radius);
      falloff.addColorStop(0,"#08101800"); falloff.addColorStop(1,"#08101895");
      mask.fillStyle=falloff; mask.fillRect(0,0,w,h);
    }
    mask.globalCompositeOperation="lighten";
    mask.save();
    const zoom=pr.scale;
    // Light is cast on the horizontal plane at hand height.
    if (interior) mask.transform(69*zoom,24*zoom,-55*zoom,35*zoom,pr.ox,pr.oy-18*zoom);
    else mask.transform(51*zoom,17*zoom,-38*zoom,25*zoom,pr.ox,pr.oy-12*zoom);
    for (const pool of pools) {
      const {x,y,radius,points}=pool;
      const color={near:"224,207,167",beam:"250,231,184",bulb:"164,125,83",cold:"101,145,151"}[pool.color];
      if (pool.color!=="sight") mask.save();
      mask.beginPath();
      points.forEach(([px,py],i)=>i ? mask.lineTo(px,py) : mask.moveTo(px,py));
      mask.closePath(); mask.clip();
      if (pool.color==="sight") {
        if (interior) mask.fillStyle="#151f29";
        else {
          const sky=mask.createRadialGradient(x,y,0,x,y,radius);
          sky.addColorStop(0,"#42545f"); sky.addColorStop(.55,"#384951"); sky.addColorStop(1,"#33444d00");
          mask.fillStyle=sky;
        }
        mask.fillRect(x-radius,y-radius,2*radius,2*radius);
        continue;
      }
      if (pool.color==="beam" && imgs["hand-beam"].naturalWidth) {
        mask.translate(x,y); mask.rotate(pool.angle);
        mask.drawImage(imgs["hand-beam"],0,-radius,radius,radius*2);
        mask.restore(); continue;
      }
      const gradient=mask.createRadialGradient(x,y,0,x,y,radius);
      gradient.addColorStop(0,"rgb("+color+")");
      gradient.addColorStop(.55,"rgba("+color+",.83)");
      gradient.addColorStop(1,"rgba("+color+",0)");
      mask.fillStyle=gradient; mask.fillRect(x-radius,y-radius,2*radius,2*radius);
      mask.restore();
    }
    mask.restore();
    ctx.save();ctx.setTransform(dpi,0,0,dpi,0,0);
    ctx.globalCompositeOperation="multiply";
    ctx.drawImage(lightMap,0,0,w,h);
    ctx.restore();
    // The bulb and its narrow reflection are emissive; furniture catches only the spill.
    for (const lamp of lamps) {
      if (lamp.kind==="hand" || lamp.visible===false) continue;
      const [x,y]=P(lamp.x,lamp.y,lamp.z), amber=lamp.kind==="amber";
      const halo=ctx.createRadialGradient(x,y,0,x,y,12);
      halo.addColorStop(0,amber ? "#ffb154b8" : "#a8cfceb8");
      halo.addColorStop(1,amber ? "#ff9f3f00" : "#8bc5c800");
      ctx.fillStyle=halo;ctx.fillRect(x-12,y-12,24,24);
      line([[x-4,y-4],[x+4,y-2]],"#111b20",2);
      ellipse(x,y,3.2,1.8,amber ? "#ffda9d" : "#c8e3dd");
      if (!interior) {
        const [gx,gy]=P(lamp.x+.02,lamp.y+.45);
        for (let i=0;i<3;i++) line([[gx-i*2.7-3,gy+i*2.6],[gx-i*2.7+4-i,gy+i*2.6+1]],
          amber ? "#d39a644b" : "#afccc445",1.3);
      }
    }
  }
  function background(w, h, night) {
    ctx.fillStyle = Street.daylight() ? (night ? "#65776c" : "#eeedde") : "#4a555e";
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = Street.daylight() ? (night ? "#a1ac9825" : "#93a18225") : "#7d8a9619";
    const g = 48;
    for (let x = -h * 2; x < w + h * 2; x += g) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h * 2, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x - h * 2, h);
      ctx.stroke();
    }
    for (let i = 0; i < 140; i++) {
      const x = seed(i + 850) * w,
        y = seed(i + 602) * h;
      ctx.fillStyle = Street.daylight() ? (night ? "#c5ceb536" : "#83927940") : "#9eacb532";
      ctx.fillRect(x, y, 1.2, 0.9);
    }
    ctx.strokeStyle = Street.daylight() ? (night ? "#bbc8ac44" : "#8a987a50") : "#7d909d44";
    for (const [x, y] of [
      [16, 14],
      [w - 16, 14],
      [16, h - 14],
      [w - 16, h - 14],
    ]) {
      line(
        [
          [x - 3, y],
          [x + 3, y],
        ],
        ctx.strokeStyle,
        0.7,
      );
      line(
        [
          [x, y - 3],
          [x, y + 3],
        ],
        ctx.strokeStyle,
        0.7,
      );
    }
  }
  const unit = (n) => Math.max(0, Math.min(1, n));
  const ease = (n) => unit(n) ** 2 * (3 - 2 * unit(n));
  function crowdPoint(p, id, gate) {
    if (!gate) return p;
    const spread = 1 - unit((Street.dist(p, gate) - 0.24) / 0.52);
    if (!spread) return p;
    const lane = (id % 5 - 2) * spread;
    return { ...p, x: p.x + lane * 0.13, y: p.y - lane * 0.10 };
  }
  function infectedMark(e,s,pr) {
    if (e.relayOwner) {
      const [px,py]=P(e.x,e.y,0), size=4/pr.scale, y=py-32-size;
      poly([[px,y-size],[px+size,y],[px,y+size],[px-size,y]],"#f5cf83","#554d3c",1/pr.scale);
    }
    if (s.field.lure?.targets.includes(e.id) || e.returningTin) {
      const [px, py] = P(e.x, e.y, 0.91);
      const zoom=interior ? 1 : Math.max(1,1/pr.scale);
      ctx.font = "bold "+(11*zoom)+"px sans-serif"; ctx.textAlign = "center";
      const heard=GameText.text(e.returningTin ? "折返" : "循声");
      ctx.lineWidth = 3*zoom; ctx.strokeStyle = Street.daylight() ? "#f3ebd5" : "#182421"; ctx.strokeText(heard, px, py - 5*zoom);
      ctx.fillStyle = Street.daylight() ? "#365b43" : "#f2dfad"; ctx.fillText(heard, px, py - 5*zoom);
    }
    if (e.hp < e.max || e.elite) {
      const q = P(e.x, e.y);
      const bossTop=e.boss==="pump" ? (e.windup>0 ? 37 : 30) : e.boss==="rail" ? 44 : e.boss==="relay" ? (e.windup>0 && e.pulses===1 ? 57 : 47) : 0;
      const bar = q[1] - (bossTop ? bossTop*namedActorScale(pr.scale)+7/pr.scale : e.elite ? (e.windup > 0 ? (interior ? 63 : 55) : 44) : 34);
      ctx.fillStyle = "#4d574a";
      ctx.fillRect(q[0] - 7, bar, 14, 2.6);
      ctx.fillStyle = "#d79b78";
      ctx.fillRect(q[0] - 7, bar, (14 * e.hp) / e.max, 2.6);
    }
  }
  function groundRing(point, radius) {
    return Array.from({ length: 36 }, (_, i) => {
      const a = (2 * Math.PI * i) / 36;
      return P(point.x + radius * Math.cos(a), point.y + radius * Math.sin(a), 0.04);
    });
  }
  const cueColors = {
    hit: ["#383b32", "#fff0cc"],
    bow: ["#2f4840", "#d9f4d8"],
    defeat: ["#344a3f", "#e4efca"],
    gate: ["#4b3c2d", "#f6dbab"],
    charge: ["#572c2a", "#ffddb1"],
  };
  function cueTag(label, x, y, kind, opacity, progress) {
    label=GameText.text(label);
    const u = Math.max(1, 1 / projection.scale);
    const [background, light] = cueColors[kind];
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.font = "bold " + (12 * u) + "px 'PingFang SC',sans-serif";
    const half = (ctx.measureText(label).width + 33 * u) / 2;
    const margin = 5 / projection.scale;
    const leftEdge = -projection.ox / projection.scale + margin;
    const rightEdge = leftEdge + projection.w / projection.scale - 2 * margin;
    const center = Math.max(leftEdge + half, Math.min(rightEdge - half, x));
    ctx.translate(center, y);
    ctx.scale(u, u);
    const w = half / u, h = 10;
    poly([[-w, -6], [-w + 4, -h], [w - 4, -h], [w, -6], [w, 6], [w - 4, h], [-w + 4, h], [-w, 6]],
      background, light, 1);
    const icon = -w + 11;
    if (kind === "defeat") {
      line([[icon, -5], [icon, 2], [icon - 3, -1], [icon, 2], [icon + 3, -1]], light, 1.4);
      line([[icon - 4, 5], [icon + 4, 5]], light, 1.4);
    } else if (kind === "charge") {
      poly([[icon, -5], [icon + 5, 5], [icon - 5, 5]], null, light, 1.2);
      line([[icon, -1.5], [icon, 1.9]], light, 1.2);
    } else if (kind === "bow") {
      line([[icon - 4, 0], [icon + 4, 0], [icon + 1, -3]], light, 1.4);
      line([[icon + 4, 0], [icon + 1, 3]], light, 1.4);
    } else if (kind === "gate") {
      line([[icon - 3, -4], [icon + 3, -4], [icon + 3, 4], [icon - 3, 4], [icon - 3, -4]], light, 1.2);
      line([[icon - 3, -1], [icon + 3, -1]], light, 1.1);
    } else {
      line([[icon - 3.5, 4], [icon + 3.5, -4]], light, 1.7);
      line([[icon + 1.5, 2.5], [icon + 4, 0]], light, 1);
    }
    ctx.fillStyle = light;
    ctx.font = "bold 12px 'PingFang SC',sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, -w + 20, 0);
    if (progress != null) ctx.fillRect(-w + 4, h - 2.5, (2 * w - 8) * progress, 1.5);
    ctx.restore();
  }
  function hitBearing(f) {
    const [x, y] = P(f.dx, f.dy);
    const length = Math.hypot(x, y) || 1;
    return [x / length, y / length];
  }
  function actorReaction(f) {
    if (!f || f.time > f.life) return;
    const age = f.life - f.time, [dx, dy] = hitBearing(f);
    const still = motionReduced();
    const fall = f.timing ? still ? 1 : ease((age - f.timing.fallAt) / (f.timing.landAt - f.timing.fallAt)) : 0;
    const recoil = still ? 0 : (1 - unit(age / 0.19)) ** 2 * (f.counter || f.kind === "hurt" ? 8 : f.elite ? 4.5 : 6);
    const offset = recoil + fall * (still ? 0 : f.elite ? 12 : 7);
    return {
      x: dx * offset, y: dy * offset * 0.46,
      lean: (dx < 0 ? -1 : 1) * (fall * 1.30 + recoil * 0.018), height: 1 - fall * 0.44,
      flash: age < 0.075 && !fall ? f.kind === "hurt" ? "#e9a485" : f.source === "lan" ? "#a6b69a" : "#dec18d" : null,
    };
  }
  function dust(x, y, age, heavy, opacity) {
    const progress = unit(age / (heavy ? 0.40 : 0.22)),
      spread = motionReduced() ? 0.42 : progress;
    ctx.globalAlpha = opacity * (1 - progress) * 0.62;
    ellipse(x, y + 1, (heavy ? 13 : 6) + spread * (heavy ? 16 : 7), 2.8 + spread * 2, "#a8a184");
    if (heavy && !motionReduced()) {
      ellipse(x - 12 - spread * 13, y - spread * 3, 6 + spread * 4, 3, "#c5b894");
      ellipse(x + 13 + spread * 12, y - spread * 3, 7 + spread * 4, 3, "#c5b894");
    }
    ctx.globalAlpha = 1;
  }
  function contactFlash(f, x, y, age) {
    const duration = f.counter ? 0.18 : f.kind === "defeat" ? 0.19 : 0.13;
    if (age >= duration) return;
    const lamp = f.source === "lamp";
    const anchored = !!f.side || lamp;
    const [dx, dy] = hitBearing(f), axis = Math.atan2(dy, dx);
    if (f.source === "bow") {
      ctx.globalAlpha = 1 - age / duration * 0.82;
      ellipse(x, y, 5, 3.4, "#f4e4ae", "#3d5546", 1.6);
      line([[x - dx * 11, y - dy * 11], [x + dx * 4, y + dy * 4]], "#fff1b5", 2.5);
      ctx.globalAlpha = 1;
      return;
    }
    const count = motionReduced() ? 2 : lamp ? 7 : anchored ? 4 : 3;
    const reach = 4 + (motionReduced() ? 0 : age / duration * 7);
    const light = lamp ? "#ffc77d" : f.kind === "hurt" ? "#ffe0b9" : f.source === "lan" ? "#e4edc8" : "#fff4d5";
    ctx.globalAlpha = 1 - age / duration * 0.78;
    if (lamp) {
      ellipse(x, y, reach + 11, reach + 6, "#f4b44f52", light, 2.3);
      ellipse(x, y, 5, 4.2, "#fff1b1", "#bd7743", 1.5);
    }
    for (let i = 0; i < count; i++) {
      const a = axis + (anchored ? i * Math.PI * 2 / count : (i / (count - 1) - 0.5) * 1.65);
      const length = f.counter ? 13 : f.kind === "defeat" || lamp ? 9 : 7;
      const ax = Math.cos(a), ay = Math.sin(a);
      const tipX = x + ax * (reach + length), tipY = y + ay * (reach + length);
      const baseX = x + ax * reach, baseY = y + ay * reach;
      poly([[baseX - 1.6 * ay, baseY + 1.6 * ax], [tipX, tipY],
        [baseX + 1.6 * ay, baseY - 1.6 * ax]], light, f.color, 1.4);
    }
    ctx.globalAlpha = 1;
  }
  function gateImpact(f, x, y, age) {
    const progress = age / f.life, still = motionReduced();
    const broken = f.kind === "gate-break", blocked = f.kind === "gate-block";
    if (blocked) {
      ctx.globalAlpha = (1 - progress) * 0.93;
      line([[x - 8, y - 12], [x - 10, y - 3], [x - 7, y + 4]], "#f0eac7", 3.7);
      line([[x - 8, y - 12], [x - 10, y - 3], [x - 7, y + 4]], f.color, 1.9);
      ctx.globalAlpha = 1;
      return;
    }
    const count = still ? (broken ? 3 : 1) : broken ? 10 : f.heavy ? 4 : 2;
    const flight = still ? 1 : unit(age / (broken ? 0.34 : 0.19));
    for (let i = 0; i < count; i++) {
      const sign = i % 2 ? -1 : 1;
      const width = broken ? 4.2 + i % 3 : 2.8;
      const chipX = x + sign * (3 + flight * (7 + i * 3.5));
      const lift = broken ? 12 + i % 4 * 4 : 7 + i % 3 * 2;
      const chipY = y - 13 * (1 - flight) - 4 * flight * (1 - flight) * lift + 1.8 * (i % 3);
      ctx.globalAlpha = 1 - progress * 0.86;
      poly([[chipX - width / 2, chipY + sign * 1.7], [chipX, chipY - 2],
        [chipX + width / 2, chipY - sign * 1.1], [chipX + 0.4, chipY + 2.1]], "#d9b584", "#72513c", 1.12);
    }
    if (broken) dust(x, y, Math.max(0, age - 0.23), true, 0.62);
    ctx.globalAlpha = 1;
  }
  function bladeSweep(f, x, y, remaining) {
    const sweep = motionReduced() ? 0.46 : 1 - remaining;
    const radius = f.connected ? 30 : 24;
    const start = f.angle - 1.36 + sweep * 0.76;
    const from = [], to = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, a = start + t * 1.76, dx = Math.cos(a), dy = Math.sin(a);
      const inner = radius - Math.sin(Math.PI * t) ** 0.8 * (f.connected ? 7.4 : 4.4);
      from.push([x + dx * radius, y + dy * radius * 0.77]);
      to.push([x + dx * inner, y + dy * inner * 0.77]);
    }
    ctx.globalAlpha = Math.min(1, remaining * 2.4) * (f.connected ? 1 : 0.68);
    poly([...from, ...to.reverse()], "#fff0ca", "#755544", 1.4);
    line(from.slice(6, 11), "#fffaf0", 1.3);
  }
  function slamCue(f, age) {
    const still = motionReduced(), [x, y] = P(f.x, f.y);
    const reach = Street.heavyAttack.radius * (still ? 0.80 : 0.18 + 0.82 * ease(age / 0.38));
    const shock = groundRing(f, reach);
    ctx.globalAlpha = (1 - age / f.life) * 0.83;
    poly(shock, "#bd965d35", "#664d39", 7);
    poly(shock, null, f.braced ? "#f1d799" : "#ffe0a7", 3.2);
    if (f.braced) {
      const vent = still ? .5 : ease(age / .33);
      ctx.globalAlpha = (1 - age / f.life) * 0.62;
      ellipse(x - 7 - vent * 10, y - 7 - vent * 15, 5 + vent * 3, 4, "#c7d9cd", "#6d7c6d", 1);
      ellipse(x + 8 + vent * 8, y - 5 - vent * 13, 4 + vent * 3, 3, "#e2e7d0", "#6d7c6d", 1);
      ctx.globalAlpha = 1;
      dust(x, y, age * 0.74, false, .60);
      return;
    }
    const flight = still ? 0.63 : ease(age / 0.43);
    for (let i = 0; i < (still ? 6 : 12); i++) {
      const angle = i * 2.399, dx = Math.cos(angle), dy = Math.sin(angle);
      const length = 22 + 14 * (i % 4);
      const px = x + dx * (13 + flight * length), py = y + dy * flight * length * 0.47;
      const air = 4 * flight * (1 - flight) * (11 + 3 * (i % 4));
      poly([[px - 3, py - air], [px + dx * 8, py - air + dy * 5], [px + 1, py + 2 - air]],
        i % 3 ? "#c7a078" : "#f2d3a0", "#6e5541", 1.2);
    }
    if (!still && age < 0.13) {
      ctx.globalAlpha = 0.82 * (1 - age / 0.13);
      const core = groundRing(f, 0.31 + age * 2.1);
      poly(core, "#fff6ce", "#f7bd76", 2.5);
    }
    ctx.globalAlpha = 1;
    dust(x, y, age * 0.74, true, 0.86);
  }
  function drawCue(f, point, routed = false) {
    const age = f.life - f.time, remaining = f.time / f.life;
    const gate = f.kind?.startsWith("gate-");
    const [x, y] = P(point.x, gate ? (interior ? 5.24 : 3.20) : point.y);
    if (f.kind === "bandage") { wrapProp(x+16,y-20,f.tier); return; }
    if (f.kind === "bolt-flight") {
      const from = P(f.x, f.y, 0.46), to = P(f.to.x, f.to.y, 0.4);
      const dx = to[0] - from[0], dy = to[1] - from[1];
      const length = Math.max(1, Math.hypot(dx, dy));
      const fraction = unit(age / f.travel);
      const tip = motionReduced() ? to : [from[0] + dx * fraction, from[1] + dy * fraction];
      const trail = Math.min(22 / length, fraction);
      const tail = [tip[0] - dx * trail, tip[1] - dy * trail];
      ctx.globalAlpha = remaining;
      if (!motionReduced()) line([from, tip], "#f4ead29c", 1.6);
      line([tail, tip], "#f4e9ce", 4);
      line([tail, tip], "#375744", 1.8);
    } else if (f.kind === "swing") {
      bladeSweep(f, x, y - 14, remaining);
    } else if (f.kind === "slam") {
      slamCue(f, age);
    } else if (f.word) {
      if (gate) gateImpact(f, x, y, age);
      else if (f.kind) {
        const height = f.side ? 12 : f.elite ? 24 : 17;
        contactFlash(f, x, y - height, age);
        if (f.side && f.timing && age >= f.timing.landAt) {
          const groundX = x + (f.elite ? 16 : 10);
          dust(groundX, y + 9, age - f.timing.landAt, f.elite, 0.82);
          ctx.globalAlpha = Math.min(0.85, remaining * 3);
          line([[groundX - 10, y + 7], [groundX, y + 10], [groundX + 7, y + 9]], "#64735d", f.elite ? 5 : 3.5);
        }
      }
      if (routed) {
        ctx.globalAlpha = 1;
        return;
      }
      const rise = motionReduced() ? 0 : (1 - remaining) * (f.kind ? 8 : 16);
      const size = f.kind ? Math.max(14, 11 / projection.scale) : 14;
      const bowOffset = f.source === "bow" && f.kind === "hit" ? size + 8 : 0;
      const labelY = y - (gate ? 16 : f.side ? 33 : f.elite ? 46 : 33) - rise - bowOffset;
      ctx.globalAlpha = Math.min(1, remaining * 3);
      ctx.fillStyle = f.color || "#753e29";
      ctx.strokeStyle = "#f4e9ce";
      ctx.lineWidth = f.kind ? 3.1 : 2.5;
      ctx.font = "bold " + size + "px 'PingFang SC',sans-serif";
      ctx.textAlign = "center";
      const label = GameText.text(f.label || f.word);
      ctx.strokeText(label, x, labelY);
      ctx.fillText(label, x, labelY);
      if (f.side) {
        ctx.font = "bold " + size * 0.84 + "px 'PingFang SC',sans-serif";
        const side=GameText.text(f.side);
        ctx.strokeText(side, x, labelY - size - 1);
        ctx.fillText(side, x, labelY - size - 1);
      }
    } else {
      const radius = (motionReduced() ? 0.42 : 1 - remaining) * 22 + 7;
      ctx.globalAlpha = Math.min(1, remaining * 3);
      ellipse(x, y - 7, radius, radius * 0.46, null, f.color || "#deab60", 2.8);
    }
    ctx.globalAlpha = 1;
  }
  function drawGateCues(fx, door, warningY) {
    const gap = Math.max(1, 0.87 / projection.scale);
    const belowCues = warningY - 23 * Math.max(1, 1 / projection.scale);
    const gate = fx.findLast((f) => f.kind?.startsWith("gate-"));
    if (gate) {
      const [x, y] = P(gate.x, interior ? 5.24 : 3.20);
      cueTag(gate.word, x - 41 * gap, Math.min(y + 34 * gap, belowCues),
        "gate", Math.min(1, gate.time / 0.12));
    }
    if (!door) return;
    const [x, y] = P(door.x, door.y);
    for (const kind of ["hit", "defeat"]) {
      const hits = fx.filter((f) => f.kind === kind && (f.side || Street.dist(f, door) < 1.05));
      const f = hits.findLast((f) => f.elite || f.source === "player") || hits.at(-1);
      if (!f) continue;
      if (kind === "hit") {
        const partner = hits.findLast((other) => other.targetId === f.targetId &&
          (other.source === "bow") !== (f.source === "bow"));
        const melee = f.source === "bow" ? partner : f;
        const arrow = f.source === "bow" ? f : partner;
        const top = Math.min(y - 36 * gap, belowCues), left = x - 62 * gap;
        if (melee) cueTag([melee.side, melee.label].filter(Boolean).join(" "), left, top,
          "hit", Math.min(1, melee.time / 0.12));
        if (arrow) cueTag([arrow.side, arrow.label].filter(Boolean).join(" "), left,
          top - (melee ? 23 * Math.max(1, 1 / projection.scale) : 0), "bow", Math.min(1, arrow.time / 0.12));
        continue;
      }
      const count = hits.filter((item) => item.side === f.side && !item.elite).length;
      const label = !f.elite && count > 1 ? "击退 ×" + count : f.label;
      cueTag([f.side, label].filter(Boolean).join(" "), x + 82 * gap,
        Math.min(y + 23 * gap, belowCues), kind, Math.min(1, f.time / 0.12));
    }
  }
  function draw(canvas, s, v) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const dpi = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpi) || canvas.height !== Math.round(h * dpi)) {
      canvas.width = Math.round(w * dpi);
      canvas.height = Math.round(h * dpi);
    }
    ctx = canvas.getContext("2d");
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    projection.sync(w, h, s.place, v.zoom, s.p, s.citySeed, v.t);
    const night = s.phase === "night",
      pr = projection;
    if (Street.darkHall(s)) {
      ctx.fillStyle="#000";
      ctx.fillRect(0,0,w,h);
    } else if (interior) background(w,h,night);
    ctx.save();
    ctx.translate(pr.ox, pr.oy);
    ctx.scale(pr.scale, pr.scale);
    const scenery=interior ? [] : drawTerrain(s,pr,night);
    if (interior) ctx.drawImage(sheet(s).cvs,-466,-245,1500,840);
    if (night && Street.daylight()) {
      if (interior) {
        ctx.fillStyle="#293a4a62";
        ctx.fillRect(-pr.ox/pr.scale,-pr.oy/pr.scale,w/pr.scale,h/pr.scale);
      }
      const g=Street.gate(s.base,3.55), c=interior ? P(2.24,4.86) : P(g.x,g.y,0.18),
        rr = s.sites[s.base].lamp || s.campaign?.power==="base" ? 100 : 60;
      if (!interior || s.place === s.base) {
        const grad = ctx.createRadialGradient(...c, 1, ...c, rr);
        grad.addColorStop(0, "#ffe3a18c");
        grad.addColorStop(1, "#ffdc8a00");
        ctx.fillStyle = grad;
        ctx.fillRect(c[0] - rr, c[1] - rr, rr * 2, rr * 2);
      }
    }
    if (s.place === "annex") {
      const owner=s.block.people[s.block.inside], bin=Households.bins[owner.id];
      if (Street.hallVisible(s,Households.shelf)) sideRack(owner.stock);
      if (bin && Street.hallVisible(s,bin)) materialCrate(bin,owner.workshop.stock);
    } else if (interior) {
      if (Street.darkHall(s)) for (const [i,[x,y]] of Street.layouts[Street.layout(s.place)].points.entries()) {
        if (Street.hallVisible(s,{x,y})) drawCupboard(x,y,Street.cupboardArt(s.place,i,s.sites[s.place].looted[i]));
      }
      drawGate(s,v.t,Street.building(s.place));
    }
    else if (s.place === "street") {
      materialCrate(Households.yard,s.block.yard);
      for (const [id,p] of Object.entries(Households.piles)) {
        ground(p.x - 0.45,p.y - 0.24,0.91,0.51,"#a59672",0.01,ink);
        for (let row = 0; row < Math.min(3,Math.ceil(s.block.piles[id] / 3)); row++)
          planks(p.x - 0.39,p.y + 0.12,0.03 + row * 0.105,0.81,0.12);
      }
    }
    const stop=Gear.patrolMark(s);
    if (stop && Street.hallVisible(s,stop)) drawPatrolCache(stop);
    const salvage=Street.salvage(s);
    if(salvage?.place===s.place && Street.hallVisible(s,salvage)) {
      sprite("crate-wood",salvage.x,salvage.y-0.28,32);
      const [px,py]=P(salvage.x,salvage.y-0.28,0.37);
      wrapProp(px,py,4);
    }
    for (const arrow of Gear.linenChalk(s)) {
      line(arrow.points.map(p=>P(p.x,p.y,.018)),arrow.lane==="drain" ? "#87958c" : arrow.lane==="cut" ? "#d6a575" : "#8ab4a7",2.3);
    }
    drawDayFind(s);
    drawHandcart(s, v.dir);
    if (v.aimPoint) {
      ctx.setLineDash([6, 6]);
      poly(groundRing(s.p, Street.fieldRules.throwRange), null, "#55735c", 2);
      ctx.setLineDash([]);
      poly(groundRing(v.aimPoint, 0.32), "#ebd8a2", "#4a654b", 3);
    }
    if (s.field.lure && (s.field.lure.place || "street") === s.place) {
      const lure = s.field.lure, [x, y] = P(lure.x, lure.y);
      const pulse = motionReduced() ? 0.55 : 0.28 + (v.t % 1.2) * 0.48;
      poly(groundRing(lure, pulse), null, "#668068", 2.2);
      poly([[x - 4,y - 1],[x - 5,y - 9],[x + 4,y - 11],[x + 5,y - 3]], "#b5c4ab", ink, 1.5);
      line([[x - 4,y - 8],[x + 4,y - 10]], "#536855", 1.4);
    }
    for (const d of s.field.drops) if (d.place === s.place) {
      const [x, y] = P(d.x, d.y);
      line([[x - 7, y + 3],[x + 6, y - 3]], ink, 2.6);
      line([[x - 5, y - 1],[x - 6, y + 2],[x - 2, y + 4]], "#91a689", 2);
    }
    const winding = Street.visibleWindup(s);
    const warning = winding && Street.slamPoint(s.base, winding.place, s.place);
    const hazard=winding && Civic.bosses[winding.boss];
    const warningRing = warning && groundRing(warning, hazard?.reach || Street.heavyAttack.radius);
    const charge = warning ? 1 - winding.windup / (hazard?.warn || Street.heavyAttack.windup) : 0;
    const finalBeat = warningRing && winding.windup <= 0.30;
    const visibleFx = v.fx.filter((f) => f.time <= f.life && Street.visibleEffect(s,f));
    const door = night ? Street.slamPoint(s.base, "street", s.place) : null;
    const hurt = visibleFx.findLast((f) => f.kind === "hurt");
    const chars = Transport.driver(s) ? [] : [{ p: s.p, type: "you", move: v.moving, dir: v.dir, reaction: hurt }];
    if (s.campaign && s.place==="clinic" && s.campaign.projects.water) {
      box(5.35,3.1,.84,.38,0,.55,"#c6b28e","#b29d7c","#9f8c71");
      if (Rebuild.nightPower(s)==="clinic") {
        const [px,py]=P(5.6,3.25,.25);
        ellipse(px,py,29,10,"#f7dfa360");
        const [lx,ly]=P(5.58,3.12,1.42);
        ellipse(lx,ly,5,3,"#ffe7a7",ink,1);
      }
      for (let i=0;i<Math.min(4,s.campaign.clinic.pads);i++) {
        const [x,y]=P(5.52+(i%2)*.34,3.22,.62+.15*Math.floor(i/2)); wrapProp(x,y,3);
      }
    }
    if (s.place === "street") {
      if (s.campaign) {
        const bench=Rebuild.shiftBench(s);
        if (bench) chars.push({p:bench,type:"trestles"});
        for (const p of Rebuild.landmarks(s)) if (p.visible && Street.dist(s.p,p)<28) chars.push({p,type:"work"});
        const van=Rebuild.van(s);
        if (van && Street.dist(s.p,van)<28) chars.push({p:{...van,id:"truck",dir:1},type:"vehicle"});
        for (const porch of Rebuild.litPorches(s)) {
          if (Street.dist(porch,s.p)>28) continue;
          const [px,py]=P(porch.x,porch.y,.02), [lx,ly]=P(porch.x-.19,porch.y-.14,.68);
          ellipse(px,py,16,6,"#ffe0a766");
          ellipse(lx,ly,3,4,"#ffe4a0",ink,1);
        }
        if (Rebuild.nightPower(s)==="street") {
          for (const tile of City.nearby(s.citySeed,s.p,1,1)) for (const dx of [3.7,12.5]) {
            const [px,py]=P(tile.origin.x+dx,tile.origin.y+4.1);
            ellipse(px,py,36,13,"#ffe5a955"); line([[px,py],[px,py-34]],"#64766c",2.4); ellipse(px,py-34,4,3,"#ffe1a3");
          }
        }
      }
      for (const car of Transport.fleet(s)) {
        if (Street.dist(s.p,car)<28) chars.push({p:car,type:"vehicle"});
      }
      for (const a of Object.values(s.block.people)) {
        if (!Households.visibleActor(a)) continue;
        const home = Households.homes[a.id];
        chars.push({ p: a, type: a.id === "lan" ? "npc" : "porter", move: !!a.path.length,
          dir: a.path.length && a.path[0].x < a.x ? -1 : 1, resident: Households.nameOf(s,a.id) +
            (a.inquiry ? " · " + Households.activity(a) : a.payFrom ? (a.mode==="onPost" ? " · 看仓 · " : " · 回诊所 · ")+Households.payText(Households.payCargo(a)) : a.workshop?.loadSource==="truck" ? " · 分货 "+Households.payText(Households.carriedCargo(a)) : Households.materialCount(a.workshop?.load) ? " · "+Households.materialText(a.workshop.load) :
              a.woodRaidSite && (a.mode==="prowling" || a.mode==="taking") ? " · 找木料" : a.mode === "onPost" ? " · 看仓" : ""), pack: a.pack, materials:a.workshop?.load });
        if (!night) continue;
        const watch = s.block.history.at(-1), row=watch?.gates[a.id];
        if (!row) continue;
        const relayed=watch.relay?.owner===a.id ? watch.relay.waves : [];
        const next = Households.impactAt(s.day, row.next, a.id,s), left = next - s.elapsed;
        const approach={x:home.x+left*.49,y:3.8+left*.48};
        if (row.next < Households.waveCount(s.day) && left > 0 && left < 2.8 && !relayed.some(w=>w.index===row.next && w.foe) && Street.streetVisible(s,approach))
          chars.push({p:approach,type:"foe",move:true,dir:-1});
        const since = s.elapsed - Households.impactAt(s.day, row.next - 1, a.id,s);
        if (row.next > 0 && since >= 0 && since < 0.55 && !relayed.some(w=>w.index===row.next-1 && w.stopped)) {
          const q = P(home.x,3.65,0.52);
          ellipse(...q,13,6,null,"#f1bd77",2);
        }
      }
    } else if (s.place === "clinic" && Households.lanAtClinic(s))
      chars.push({ p: { x: 3.05, y: 3.52 }, type: "npc", dir: 1 });
    const visibleEnemies = Street.visibleFoes(s);
    const anchors = new Map();
    for (const e of visibleEnemies) {
      const point = e.elite || e.relayOwner ? e : crowdPoint(e, e.id, door);
      anchors.set(e.id, point);
      chars.push({
        p: point,
        type: e.sleep ? "sleep" : "foe",
        move: !e.sleep && !e.windup && !e.recovery,
        dir: e.x > s.p.x ? -1 : 1,
        elite: e.elite,
        reaction: visibleFx.findLast((f) => f.kind === "hit" && f.targetId === e.id && f.targetPlace === s.place),
      });
    }
    for (const f of v.fx) if (f.body?.place === s.place && Street.streetVisible(s,f.body)) {
      const point = f.elite ? f.body : crowdPoint(f.body, f.targetId, door);
      anchors.set(f.targetId, point);
      chars.push({ p: point, type: "foe", dir: f.body.dir, elite: f.elite, reaction: f, fallen: true });
    }
    chars.push(...scenery);
    chars.sort((a, b) => P(a.p.x, a.p.y)[1] - P(b.p.x, b.p.y)[1]);
    const subjects=[P(s.p.x,s.p.y),...visibleEnemies.filter(e=>!interior && Street.dist(e,s.p)<=5).map(e=>P(e.x,e.y))];
    for (const a of chars) {
      if (a.type==="trestles") {
        const {x,y,made}=a.p;
        for (const dx of [-.32,.24]) box(x+dx,y-.09,.10,.41,0,.36,"#bdab89","#99896b","#80755c");
        box(x-.46,y-.14,.99,.46,.36,.065,"#d4c09b","#aa8e6e","#a18d6b");
        for (let i=0;i<made;i++) planks(x-.46,y+.49,.025+i*.085,.87,.10);
        continue;
      }
      if (a.type==="work") { drawCivicWork(a.p,v.t); continue; }
      if (a.type==="vehicle") { drawVehicle(a.p); continue; }
      if (a.scenery) {
        const item=a.scenery;
        const depth=P(a.p.x,a.p.y)[1];
        if (subjects.some(([x,y])=>depth>y && x>a.x+8 && x<a.x+item.w-8 && y-16>a.y+4 && y<a.y+item.h))
          ctx.globalAlpha=0.32;
        ctx.drawImage(item.cvs,a.x,a.y,item.w,item.h);
        if (item.site && s.sites[item.site]) {
          const b=Street.building(item.site);
          drawGate(s,v.t,b);
          if (!b.district) for(const [id,h] of Object.entries(Households.homes)) {
            if (h.x<b.x || h.x>b.x+b.w) continue;
            const resident=s.block.people[id];
            if (resident.levels.door>=2 && resident.hp>0) gradedDoor(h.x,3.26,resident.levels.door);
            if (resident.hp>0 && resident.mode==="home") front(h.x-0.16,3.30,0.60,0.29,0.15,resident.hp ? "#e8c885" : "#685f58");
          }
        }
        ctx.globalAlpha=1;
        continue;
      }
      const pose = actorReaction(a.reaction);
      if (a.fallen) {
        const f = a.reaction, age = f.life - f.time;
        if (age >= f.timing.landAt) {
          const [x, y] = P(a.p.x, a.p.y);
          dust(x + pose.x, y + pose.y, age - f.timing.landAt, a.elite, 0.9);
        }
        ctx.globalAlpha = Math.min(1, f.time / (f.life - f.timing.fadeAt));
        actor(a.p, a.type, v.t, false, a.dir, a.elite, pose);
        ctx.globalAlpha = 1;
        continue;
      }
      if (a.p.boss && Civic.bosses[a.p.boss]) {
        const step=a.move && !motionReduced() ? Math.sin(v.t*10+a.p.x)*1.8 : 0;
        namedActor(a.p,a.dir,step,pose);
      } else actor(a.p, a.type, v.t, a.move, a.dir, a.elite, pose, a.type==="you"?s.field:null);
      if (a.resident && a.p.mode !== "home") {
        const [px,py] = P(a.p.x,a.p.y,0.9);
        ctx.font = "bold 10px sans-serif";
        const name=GameText.text(a.resident);
        ctx.textAlign = "center"; ctx.lineWidth = 2.8; ctx.strokeStyle = "#eee5cd"; ctx.strokeText(name,px,py);
        ctx.fillStyle = "#394c3e"; ctx.fillText(name,px,py);
      }
      if (a.pack || (a.type === "you" && s.block.haul))
        planks(a.p.x - 0.12,a.p.y + 0.12,0.27,0.42,0.14);
      const goods=a.type==="you" ? s.block.materialBag : a.materials;
      if (Households.materialCount(goods)) {
        const [x,y]=P(a.p.x+0.13,a.p.y+0.14,0.34);
        poly([[x-5,y-4],[x+2,y-6],[x+7,y-3],[x+6,y+3],[x,y+5],[x-5,y+2]],"#b39770",ink,1.3);
        if (goods.wood) line([[x-4,y-3],[x+2,y-6]],"#d6bd8d",2.8);
        if (goods.metal) poly([[x-2,y-5],[x+3,y-7],[x+6,y-5],[x+1,y-2]],"#90a79b",ink,1);
        if (goods.parts) ellipse(x+3,y-6,2.9,2.1,"#cbaa6b",ink,1);
      }
      if (a.type === "you" && s.delivery.status === "hauling") sprite("crate-wood", a.p.x + 0.06 * a.dir, a.p.y + 0.06, 14, 0.18);
      if (a.type === "you" && s.aid.panels) planks(a.p.x - 0.14, a.p.y + 0.1, 0.16, 0.28, 0.25);
      if (a.type === "you" && s.part === "carried") {
        const [x, y] = P(a.p.x, a.p.y);
        line([[x - 5, y - 12], [x + 7, y - 10]], ink, 5);
        line([[x - 5, y - 12], [x + 7, y - 10]], "#c3a26d", 3);
      }

    }
    if (!Street.daylight()) nightLighting(s,pr,dpi);
    if (!Transport.driver(s)) {
      const [x,y]=P(s.p.x,s.p.y), u=1/pr.scale;
      const top=y-32*heroScale()-6*u;
      if (!hurt && !v.search) poly([[x-6*u,top-5*u],[x,top-3*u],[x+6*u,top-5*u],[x,top+2*u]],"#ffd28a","#392e22",1.4*u);
      if (pr.scale<.68) {
        ellipse(x,y+u,9*u,3.7*u,null,"#382619",3*u);
        ellipse(x,y+u,9*u,3.7*u,null,"#ffc37a",1.6*u);
      }
      if (s.p.hp<100) {
        ctx.fillStyle="#221d1a";
        ctx.fillRect(x-16*u,y+9*u,32*u,5*u);
        ctx.fillStyle=s.p.hp<=30 ? "#ff7252" : "#ffd28a";
        ctx.fillRect(x-15*u,y+10*u,30*u*s.p.hp/100,3*u);
      }
    }
    for (const e of visibleEnemies) if (!e.sleep) infectedMark(anchors.get(e.id),s,pr);
    if (warningRing) {
      poly(warningRing, finalBeat ? "#8c342653" : "#70382d3b", "#4d302d", 4.9);
      if (!motionReduced())
        poly(groundRing(warning, (hazard?.reach || Street.heavyAttack.radius) * Math.max(0,Math.min(1,charge))), "#bf63452b", null);
      ctx.setLineDash([8, 5]);
      poly(warningRing, null, finalBeat ? "#ffe3b4" : "#ffc89d", finalBeat ? 3.2 : 2.2);
      ctx.setLineDash([]);
    }
    if (v.guide?.length>1) {
      const points=v.guide.map(p=>P(p.x,p.y));
      line(points,"#f5efda",6.8);
      ctx.setLineDash([11,8]);
      line(points,v.guideLane==="cut" ? "#a26539" : "#3e7156",3.8);
      ctx.setLineDash([]);
      const [x,y]=points.at(-1);
      ellipse(x,y,8,3.8,"#aa583f","#f8ead6",1.5);
    } else if (v.destination) {
      const q = P(v.destination.x, v.destination.y);
      ellipse(...q, 7, 3, null, "#a3603f", 1.5);
    }
    for (const f of visibleFx) {
      const target = !f.side && anchors.get(f.targetId);
      const routed = f.kind?.startsWith("gate-") ||
        ((f.kind === "hit" || f.kind === "defeat") && door && (f.side || Street.dist(f, door) < 1.05));
      drawCue(f, f.kind === "hurt" ? s.p : target || f, routed);
    }
    const warningY = warningRing
      ? Math.max(...warningRing.map((q) => q[1])) + 13 * Math.max(1, 0.87 / pr.scale)
      : Infinity;
    drawGateCues(visibleFx, door, warningY);
    if (warningRing) {
      const [x] = P(warning.x, warning.y);
      cueTag(hazard ? hazard.attack[GameText.language()==="en" ? 1 : 0] : finalBeat ? "重躯临砸" : "重躯蓄力", x, warningY, "charge", 1, motionReduced() ? null : charge);
    }
    if (v.search) {
      const [x,y]=P(s.p.x,s.p.y), u=1/pr.scale;
      const top=y-32*heroScale()-12*u;
      ellipse(x,top,10*u,10*u,"#18252c", "#fff1cf", u);
      ctx.strokeStyle = "#ffc478";
      ctx.lineWidth = 3*u;
      ctx.beginPath();
      ctx.arc(x,top,6.5*u,-Math.PI/2,-Math.PI/2+Math.PI*2*v.search.percent);
      ctx.stroke();
    }
    ctx.restore();
  }
  const ready = Promise.allSettled(Object.values(imgs).map(img => img.decode()));
  return { draw, drawAtlas, frameAtlas, projection, ready, motionReduced };
})();
