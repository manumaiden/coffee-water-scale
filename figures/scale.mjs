// Isometric plates of the bottle scale, drawn with the anatomy kit (https://github.com/wheresryan22/anatomy, MIT). Units: mm.
// ANATOMY_KIT=/path/to/anatomy node figures/scale.mjs  ->  figures/scale.html  (--dark -> figures/scale-dark.html)
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const KIT = process.env.ANATOMY_KIT;
if (!KIT) throw new Error("set ANATOMY_KIT to a checkout of https://github.com/wheresryan22/anatomy");
const k = await import(join(KIT, "kit/iso-kit.mjs"));
const G = await import(join(KIT, "kit/lathe.mjs"));
const T = await import(join(KIT, "kit/tube.mjs"));
const { kitScript } = await import(join(KIT, "scripts/inline-kit.mjs"));

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--dark") ? "dark" : "light";

// ---- real sizes (hardware/make_parts.py) ----
const PLATE = { x: -40, y: -40, w: 80, d: 80, r: 10 }; // 80x80 plates, R10 corners
const PT = 4; // plate thickness
const SP = { w: 28, d: 16, h: 3 }; // spacer
const CELL = { x: -37.5, y: -6.35, w: 75, d: 12.7, r: 0.6 }; // YZC-131
const CH = 12.7;
const HOLES = [5, 15]; // cell holes from its ends (measured)
const Z0 = 0, ZSP1 = PT, ZCELL = PT + SP.h, ZSP2 = ZCELL + CH, ZUP = ZSP2 + SP.h, ZTOP = ZUP + PT; // 26,7
// water model: same numbers as the firmware and the Home Assistant automation
const CAP_ML = 1500, TARE_G = 39, ML_PER_COFFEE = 37, THRESHOLDS = [50, 20, 18, 15, 10];
// ESP-WROOM-32 box (make_parts.py): 102x35x34, 98x31x32 inside
const BOX = { x: -51, y: 88, w: 102, d: 35, r: 2 };
const BOX_Z = -3, BOX_H = 34, WALL = 2;
const BCY = BOX.y + BOX.d / 2;                 // long axis of the box
const SPINE = { x: 0, y: BCY - 5, w: 40, d: 10, r: 0.6 }, SPINE_H = 20;
const USB_Z = BOX_Z + WALL + SPINE_H + 1.6 + 1.5; // micro-USB centre
const GLAND_Z = BOX_Z + WALL + 8;
const ESPB = { x: -7, y: BCY - 14, w: 55, d: 28, r: 1 }; // board ~55x28, micro-USB towards +x

const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);

// ---------- parts shared by the plates ----------
function plateSvg(P, z, side, { screws = true } = {}) {
  // side: -1 bottom plate (slot on the left), +1 top plate (slot on the right)
  const at = (p) => k.iso(p, P);
  const out = [S(k.slabOf(PLATE, z, PT, P, 10, 1), { tone: "mid" })];
  const top = z + PT;
  const slot = side > 0 ? { x: 14 - 2.75, y: -2.75, w: 20 + 5.5, d: 5.5, r: 2.75 } : { x: -34 - 2.75, y: -2.75, w: 20 + 5.5, d: 5.5, r: 2.75 };
  if (side > 0) {
    // screw-head counterbore on the top side
    out.push(L(k.planOutline({ x: 9, y: -5, w: 30, d: 10, r: 5 }, top, P, 10), { tone: "lo" }));
    out.push(L(k.planOutline(slot, top, P, 10), { tone: "faint" }));
  } else {
    out.push(L(k.planOutline(slot, top, P, 10), { tone: "lo" }));
  }
  out.push(L(k.planOutline(k.insetPlan(PLATE, 4), top, P, 10), { tone: "faint" }));
  out.push(D(k.corners(PLATE, 9).map(([x, y]) => at([x, y, top])), { size: 0.45, tone: "lo" }));
  if (screws && side > 0) out.push(screwHeadsSvg(P, top - 0.3, +1));
  return out.join("");
}

function screwHeadsSvg(P, z, side) {
  const out = [];
  for (const h of HOLES) {
    const x = side * (37.5 - h);
    out.push(S(k.cylinder(x, 0, 3.8, z - 2.2, 2.2, P, 24, 0.4), { tone: "hi" }));
    out.push(L(k.ring(x, 0, 1.4, z, P, 6), { tone: "lo" })); // hex socket
  }
  return out.join("");
}

function spacerSvg(P, cx, z) {
  const plan = { x: cx - SP.w / 2, y: -SP.d / 2, w: SP.w, d: SP.d, r: 1 };
  return [
    S(k.slabOf(plan, z, SP.h, P, 3, 0.4), { tone: "mid" }),
    L(k.planOutline({ x: cx - 12, y: -2.75, w: 24, d: 5.5, r: 2.75 }, z + SP.h, P, 8), { tone: "lo" }),
  ].join("");
}

function cellSvg(P, z) {
  const at = (p) => k.iso(p, P);
  const out = [S(k.slabOf(CELL, z, CH, P, 2, 0.5), { tone: "hi" })];
  const top = z + CH;
  // through holes at the ends
  for (const s of [-1, 1]) for (const h of HOLES) out.push(L(k.ring(s * (37.5 - h), 0, 2, top, P, 16), { tone: "lo" }));
  // double "bone" hole on the side (+y), where the cell bends
  const fy = CELL.y + CELL.d;
  out.push(L(k.sideRing([-6.5, fy, z + CH / 2], 4.2, "y", P), { tone: "lo" }));
  out.push(L(k.sideRing([6.5, fy, z + CH / 2], 4.2, "y", P), { tone: "lo" }));
  out.push(L(k.segment([-2.54, fy, z + CH / 2 + 1.4], [2.54, fy, z + CH / 2 + 1.4], P), { tone: "lo" }));
  out.push(L(k.segment([-2.54, fy, z + CH / 2 - 1.4], [2.54, fy, z + CH / 2 - 1.4], P), { tone: "lo" }));
  // strain gauges under the white resin: the one lit part
  out.push(S(k.slabOf({ x: -8, y: -4.5, w: 16, d: 9, r: 3 }, top, 1.2, P, 6), { tone: "hi", lit: true }));
  return out.join("");
}

const LEVELS = 60;
function levelPaths(P, z, H) {
  const F = G.frameOf([0, 0, z], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
  return Array.from({ length: LEVELS + 1 }, (_, i) => G.arcOf(F, 3 + (i / LEVELS) * (H - 6), 45, P));
}
function bottleSvg(P, z, H) {
  const F = G.frameOf([0, 0, z], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
  // H: drawn height; the real bottle is ~310 mm tall
  const prof = [[0, 30], [1.5, 37, 1], [5, 42.5, 1], [11, 45, 1], [H, 45]];
  const out = [S(G.solidOf(prof, F, P), { tone: "hi", inner: L(G.arcOf(F, 22, 45, P), { tone: "faint" }) })];
  // cut: wall and water
  out.push(L(k.ring(0, 0, 43.6, z + H, P, 72), { tone: "lo" }));
  out.push(L(k.ring(0, 0, 18, z + H, P, 48), { tone: "faint" }));
  out.push(L(k.ring(0, 0, 30, z + H, P, 60), { tone: "faint" }));
  return out.join("");
}

// electronics box: closed (Fig 1) or open with the long front wall cut (Fig 3)
function boxClosedSvg(P) {
  const at = (p) => k.iso(p, P);
  const ox = BOX.x + BOX.w;
  return [
    `<path class="iso-halo" d="${k.haloOf(BOX, -3, 0.1, P)}"/>`,
    S(k.slabOf(BOX, BOX_Z, BOX_H, P, 3, 0.4), { tone: "mid", inner: L(k.sideSeam(BOX, BOX_Z + BOX_H - 1, P, 3), { tone: "faint" }) }),
    S(k.slabOf(BOX, BOX_Z + BOX_H, 2, P, 3, 0.4), { tone: "mid" }),
    D(k.corners(BOX, 3.5).map(([x, y]) => at([x, y, BOX_Z + BOX_H + 2])), { size: 0.45, tone: "lo" }),
    L(k.pathOf([[ox, BCY - 6.5, USB_Z - 4.5], [ox, BCY + 6.5, USB_Z - 4.5], [ox, BCY + 6.5, USB_Z + 4.5], [ox, BCY - 6.5, USB_Z + 4.5], [ox, BCY - 6.5, USB_Z - 4.5]].map(at)), { tone: "lo" }),
    S(k.slabOf({ x: ox, y: BCY - 5, w: 9, d: 10, r: 1.5 }, USB_Z - 3, 6, P, 4, 0.3), { tone: "mid" }), // micro-USB plug
  ].join("");
}

// ======================= PLATE 1: assembled =======================
let FIG1 = null, FIG2 = null;
function figAssembled() {
  const W = 640, H = 440;
  const LIFT = 46, BH = 40;
  const FLOOR = { x: -68, y: -73, w: 136, d: 146, r: 6 };
  const BX = [180, BCY - 50 > 0 ? -(BCY - 50) : 0]; // the box (local BOX coordinates) moved out to the right
  const BRICK = { x: 252, y: 40, w: 26, d: 20, r: 3 };
  const BOXW = { x: BOX.x + BX[0], y: BOX.y + BX[1], w: BOX.w, d: BOX.d, r: 2 };
  const P = k.fitProjection(
    [...k.boxCorners(FLOOR, -3, 60), ...k.boxCorners(BOXW, -3, 20), ...k.boxCorners(BRICK, -3, 24), [0, 0, ZTOP + LIFT + BH]],
    W, H, { pad: 26, azimuth: 38 },
  );
  const at = (p) => k.iso(p, P);
  const out = [];
  const halo = (plan, z) => `<path class="iso-halo" d="${k.haloOf(plan, z, 0.1, P)}"/>`;

  // black bottle holder, cut away: floor, full back walls, front walls cut low
  out.push(halo(FLOOR, -3));
  out.push(S(k.slabOf(FLOOR, -3, 3, P, 6, 0.6), { tone: "lo" }));
  for (let x = -60; x <= 60; x += 12) out.push(L(k.planOutline({ x: x - 1.5, y: -62, w: 3, d: 20, r: 1.5 }, 0, P, 4), { tone: "faint" })); // slots in the floor
  out.push(S(k.slabOf({ x: -68, y: -73, w: 3, d: 146, r: 0.5 }, 0, 60, P, 2, 0.4), { tone: "lo" }));
  out.push(S(k.slabOf({ x: -65, y: -73, w: 133, d: 3, r: 0.5 }, 0, 60, P, 2, 0.4), { tone: "lo" }));
  const pin = ([x, y]) => S(k.cylinder(x, y, 4, 0, 30, P, 24, 0.4), { tone: "lo" });
  out.push(pin([-60, -65]), pin([60, -65]), pin([-60, 65]));

  // cell cable (inside): leaves the fixed end, drops to the floor, runs to the hole
  const route = G.fillet([[-37.5, 0, ZCELL + 6], [-47, 0, ZCELL + 6], [-47, 0, 1.6], [-47, 50, 1.6], [58, 50, 1.6], [64, 50, 5], [96, 50, 5], [BOXW.x - 8, 50, GLAND_Z], [BOXW.x, 50, GLAND_Z]], 4, 7, { P, tube: 1.5 });
  const total = G.pathLength(route);
  const grom = (() => { let best = 0, d = 1e9; for (let s = 0; s < total; s += 0.25) { const p = G.pointAlong(route, s); const e = Math.abs(p[0] - 66.5) + (p[1] < 45 ? 99 : 0); if (e < d) { d = e; best = s; } } return best; })();
  const pieces = T.tubePieces(route, 1.5, P, { maxLength: 12, gaps: [[grom - 1.6, grom + 1.6]] });
  const inside = pieces.filter((p) => p.mid[0] < 65), outside = pieces.filter((p) => p.mid[0] >= 65);
  out.push(...inside.map((p) => T.tubeSvg(p, { tone: "hi" })));

  // Z stack
  out.push(halo(PLATE, 0));
  out.push(plateSvg(P, Z0, -1));
  out.push(spacerSvg(P, -23.5, ZSP1));
  out.push(cellSvg(P, ZCELL));
  out.push(spacerSvg(P, 23.5, ZSP2));
  out.push(plateSvg(P, ZUP, +1));
  out.push(`<path data-part="axis" class="iso-line" data-tone="faint" data-free="both" stroke-dasharray="2 2" d="${k.segment([0, 0, ZTOP + 1.2], [0, 0, ZTOP + LIFT], P)}"/>`);
  const lv = levelPaths(P, ZTOP, BH);
  out.push(`<g data-part="bottle" transform="${k.translateAlong(P, [0, 0, LIFT])}">${bottleSvg(P, ZTOP, BH)}<path data-part="level" class="iso-line" data-tone="blue" data-free="both" style="stroke-width:1.3" d="${lv[LEVELS]}"/></g>`);
  FIG1 = { P, LIFT, ZTOP, lv };

  // front walls, cut low, with the hole and the grommet
  out.push(S(k.slabOf({ x: -65, y: 70, w: 133, d: 3, r: 0.5 }, 0, 10, P, 2, 0.4), { tone: "lo" }));
  out.push(S(k.slabOf({ x: 65, y: -70, w: 3, d: 140, r: 0.5 }, 0, 10, P, 2, 0.4), { tone: "lo" }));
  out.push(pin([60, 65]));
  out.push(S(G.ringBand(0, 1.2, 1.6, 3.4, G.frameAlong([68, 50, 5], [1, 0, 0]), P), { tone: "mid" }));
  out.push(...outside.map((p) => T.tubeSvg(p, { tone: "hi" })));

  out.push(`<g transform="${k.translateAlong(P, [BX[0], BX[1], 0])}">${boxClosedSvg(P)}</g>`);
  const ox = BOXW.x + BOXW.w;
  const usb = G.fillet([[ox + 9, 50, USB_Z], [ox + 16, 50, USB_Z], [ox + 24, 50, BOX_Z + 12], [BRICK.x, 50, BOX_Z + 12]], 4, 7, { P, tube: 1.1 });
  out.push(...T.tubePieces(usb, 1.1, P, { maxLength: 30 }).map((p) => T.tubeSvg(p, { tone: "lo" })));
  out.push(halo(BRICK, -3));
  out.push(S(k.slabOf(BRICK, -3, 26, P, 4, 0.6), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(BRICK, 3), 23, P, 4), { tone: "faint" }));
  out.push(k.faceTextSvg(k.topMatrix([BRICK.x + BRICK.w / 2, BRICK.y + BRICK.d / 2 + 1], 23, P, "x"), "5V", { size: 4, tone: "lo", anchor: "middle" }));

  const svg = k.figureSvg({
    width: W, height: H,
    label: "The assembled bottle scale: in the black bottle holder, cut away, the Z stack (bottom plate, spacer, load cell, spacer, top plate) carries the bottle. The cell cable runs along the floor, leaves through a hole with a grommet and enters the outside box with the HX711 and the ESP32 (ESP-WROOM-32), powered by a 5 V micro-USB supply.",
    body: out,
  });
  return k.plateHtml({
    fig: "Fig 1",
    title: "Assembled scale",
    hint: "space: lift/put back · ↓ one coffee",
    readout: "bottle lifted · alerts paused",
    keys: [
      { mark: "lit", label: "Strain gauges of the cell: here the weight becomes a signal" },
      { mark: "raised", label: "3D-printed parts: plates, spacers, box, lid" },
      { mark: "blue", label: "Water level, to scale on the shortened bottle (1.5 L, 37 ml per coffee)" },
    ],
    caption: "The loop: a full bottle, one coffee after another. At 50% Alexa says \"We're at half the water\", at 20, 18, 15 and 10% \"refill the bottle\" (07:00–21:00 only, volume 90%, each threshold must stay crossed for 1 minute). Lifting the bottle pauses the alerts; after a refill every threshold re-arms by itself. Only the Z stack and the 4-wire cell cable go inside the holder. The cable leaves through a ~6 mm hole in the wall and reaches the box, which sits outside the holder (away from steam and drips) and protects the HX711 and the ESP32.",
    body: `<div class="iso-stage" data-fig="1" tabindex="0" role="img" aria-label="Scale: space lifts or puts back the bottle, arrow down makes a coffee">${svg}</div>`,
  });
}

// ======================= PLATE 2: the Z stack opens and closes =======================
// every part is drawn assembled and rises by idx·GAP·s (s = 0 assembled, 1 open)
const GAP = 22;
const IDX = { lowScrews: -2.1, plate1: 0, sp1: 1, cell: 2, sp2: 3, plate2: 4, topScrews: 5.6 };
function figExploded() {
  const W = 640, H = 440;
  const P = k.fitProjection([...k.boxCorners(PLATE, IDX.lowScrews * GAP, ZTOP + IDX.topScrews * GAP)], W, H, { pad: 30, azimuth: 38 });
  const out = [];
  const g = (part, body) => `<g data-part="${part}" data-idx="${IDX[part] ?? IDX[part.replace(/-.*/, "")]}" transform="${k.translateAlong(P, [0, 0, (IDX[part] ?? IDX[part.replace(/-.*/, "")]) * GAP])}">${body}</g>`;
  const shank = (x, z0) => S(k.cylinder(x, 0, 2, z0, 10, P, 16), { tone: "hi", crease: "none" }) + L([z0 + 2.5, z0 + 5, z0 + 7.5].map((zz) => k.sideArc(x, 0, 2, zz, P, 10)).join(""), { tone: "lo" });
  // bottom screws: head in the bottom plate's counterbore, shank into the cell's left end
  out.push(g("lowScrews", HOLES.map((h) => { const x = -(37.5 - h); return S(k.cylinder(x, 0, 3.8, 0, 2.2, P, 24, 0.3), { tone: "hi" }) + shank(x, 2.2); }).join("")));
  out.push(`<path class="iso-halo" d="${k.haloOf(PLATE, 0, 0.1, P)}"/>`);
  out.push(g("plate1", plateSvg(P, Z0, -1)));
  // screw axes: recomputed by the live script, visible only when open
  const axes = [];
  const axisSlot = (x, from, z0, to, z1) => { axes.push({ x, from: IDX[from], z0, to: IDX[to], z1 }); return `<path data-axis="${axes.length - 1}" class="iso-line" data-tone="faint" data-free="both" stroke-dasharray="2 2" opacity="0" d=""/>`; };
  out.push(g("sp1", spacerSvg(P, -23.5, ZSP1)));
  for (const h of HOLES) out.push(axisSlot(-(37.5 - h), "sp1", ZSP1 + SP.h, "cell", ZCELL));
  out.push(g("cell", cellSvg(P, ZCELL)));
  for (const h of HOLES) out.push(axisSlot(37.5 - h, "cell", ZSP2, "sp2", ZSP2));
  out.push(g("sp2", spacerSvg(P, 23.5, ZSP2)));
  for (const h of HOLES) out.push(axisSlot(37.5 - h, "sp2", ZUP, "plate2", ZUP));
  out.push(g("plate2", plateSvg(P, ZUP, +1, { screws: false })));
  // top screw shanks: drawn after the plate and clipped live at its face, so the part already inside is hidden
  out.push(`<clipPath id="fig2-shank"><path d=""/></clipPath><g clip-path="url(#fig2-shank)">${g("topScrews-out", HOLES.map((h) => shank(37.5 - h, ZTOP - 2.5 - 10)).join(""))}</g>`);
  out.push(g("topScrews", HOLES.map((h) => { const x = 37.5 - h; return S(k.cylinder(x, 0, 3.8, ZTOP - 2.5, 2.2, P, 24, 0.3), { tone: "hi" }) + L(k.ring(x, 0, 1.4, ZTOP - 0.3, P, 6), { tone: "lo" }); }).join("")));
  FIG2 = { P, axes, holes: HOLES.map((h) => 37.5 - h) };
  const svg = k.figureSvg({
    width: W, height: H,
    label: "The Z stack opening and closing: bottom plate, left spacer, load cell, right spacer, top plate. Two screws go up into the left end of the cell from below, two go down into the right end from above.",
    body: out,
  });
  return k.plateHtml({
    fig: "Fig 2",
    title: "Z stack",
    hint: "move the mouse: left closes, right opens",
    readout: "assembled · 26.7 mm",
    keys: [
      { mark: "raised", label: "Bottom plate: slot on the left, counterbore underneath" },
      { mark: "raised", label: "Top plate: slot on the right, counterbore on top" },
      { mark: "dashed", label: "Screw axes (4 × M4×10)" },
    ],
    caption: "From the bottom: plate 4 mm, spacer 3, cell 12.7, spacer 3, plate 4 = 26.7 mm. Each plate holds the cell at one end only: the left end on the bottom plate, the right end on the top plate. So the bottle's weight bends the cell in the middle, where the strain gauges are. The cell's holes sit 5 and 15 mm from its ends; the long slots also take other hole spacings.",
    body: `<div class="iso-stage" data-fig="2" tabindex="0" role="slider" aria-label="Z stack: arrows open and close it" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">${svg}</div>`,
  });
}

// ======================= PLATE 3: open box =======================
// seen from front-left (azimuth 128): the USB wall is at the back and does not hide the board
function figBox() {
  const W = 640, H = 420;
  const P = k.fitProjection([...k.boxCorners({ x: BOX.x - 26, y: BOX.y, w: BOX.w + 52, d: BOX.d, r: 2 }, -3, BOX_H)], W, H, { pad: 24, azimuth: 128 });
  const at = (p) => k.iso(p, P);
  const out = [];
  const fz = BOX_Z + WALL, ox = BOX.x + BOX.w, pcb = fz + SPINE_H;
  const rowY = [BCY - 12.7, BCY + 12.7]; // pin rows ~25.4 mm apart (approximate)
  // back: micro-USB plug and cable outside the right wall
  out.push(...T.tubePieces([[ox + 24, BCY, USB_Z], [ox + 9, BCY, USB_Z]], 1.1, P, { maxLength: 30 }).map((p) => T.tubeSvg(p, { tone: "lo" })));
  out.push(S(k.slabOf({ x: ox, y: BCY - 5, w: 9, d: 10, r: 1.5 }, USB_Z - 3, 6, P, 4, 0.3), { tone: "mid" }));
  out.push(`<path class="iso-halo" d="${k.haloOf(BOX, -3, 0.1, P)}"/>`);
  out.push(S(k.slabOf(BOX, BOX_Z, WALL, P, 3, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf({ x: ox - WALL, y: BOX.y, w: WALL, d: BOX.d, r: 0.4 }, fz, BOX_H - WALL, P, 2, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf({ x: BOX.x, y: BOX.y, w: BOX.w - WALL, d: WALL, r: 0.4 }, fz, BOX_H - WALL, P, 2, 0.4), { tone: "mid" }));
  const ix = ox - WALL;
  out.push(L(k.pathOf([[ix, BCY - 6.5, USB_Z - 4.5], [ix, BCY + 6.5, USB_Z - 4.5], [ix, BCY + 6.5, USB_Z + 4.5], [ix, BCY - 6.5, USB_Z + 4.5], [ix, BCY - 6.5, USB_Z - 4.5]].map(at)), { tone: "lo" }));
  // HX711 on the floor, next to the cable gland
  const HX = { x: -47, y: BCY - 10, w: 34, d: 20, r: 1 };
  out.push(S(k.slabOf(HX, fz, 1.6, P, 2), { tone: "mid" }));
  out.push(S(k.slabOf({ x: -33, y: BCY - 4, w: 8, d: 8, r: 0.5 }, fz + 1.6, 1.2, P, 2), { tone: "lo" }));
  out.push(k.faceTextSvg(k.topMatrix([-29, BCY + 7], fz + 1.6, P, "x"), "HX711", { size: 3, tone: "faint", anchor: "middle" }));
  const hxIn = [-3.75, -1.25, 1.25, 3.75].map((d) => [-45, BCY + d]);
  const hxOut = [-3.75, -1.25, 1.25, 3.75].map((d) => [-15, BCY + d]);
  out.push(D([[-45, BCY - 6.25], [-45, BCY + 6.25], ...hxIn, ...hxOut].map(([x, y]) => at([x, y, fz + 1.6])), { size: 0.55, tone: "hi" }));
  // female Dupont connectors under the board (3V3 and GND on the far row, GPIO4 and GPIO5 on the near row: approximate positions)
  const dup = [[2.0, 0], [9.6, 0], [20, 1], [25.1, 1]].map(([x, r]) => [x, rowY[r]]);
  const dupTop = pcb - 2.5, dupBot = dupTop - 14;
  const housing = ([x, y]) => S(k.slabOf({ x: x - 1.27, y: y - 1.27, w: 2.54, d: 2.54, r: 0.2 }, dupBot, 14, P, 2), { tone: "lo" });
  // HX711 → Dupont wires: VCC→3V3 red, GND black, DT→GPIO4 blue, SCK→GPIO5 green
  const jTone = ["red", "lo", "blue", "green"];
  const jumper = (i) => k.wireSvg(at([...hxOut[i], fz + 1.6]), at([dup[i][0], dup[i][1], dupBot]), { via: [at([-8, hxOut[i][1], fz + 3 + i]), at([dup[i][0] - 4, dup[i][1], fz + 2 + i * 0.6])], tone: jTone[i], size: 0.7 });
  // far row: pin header and connectors, then the rib, then the near row
  out.push(S(k.slabOf({ x: ESPB.x + 3, y: rowY[0] - 1.27, w: 48.3, d: 2.54, r: 0.3 }, pcb - 2.5, 2.5, P, 2), { tone: "lo" }));
  out.push(housing(dup[0]), housing(dup[1]), jumper(0), jumper(1));
  out.push(S(k.slabOf(SPINE, fz, SPINE_H, P, 2, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf({ x: ESPB.x + 3, y: rowY[1] - 1.27, w: 48.3, d: 2.54, r: 0.3 }, pcb - 2.5, 2.5, P, 2), { tone: "lo" }));
  out.push(housing(dup[2]), housing(dup[3]), jumper(2), jumper(3));
  // ESP32 board on the rib
  out.push(S(k.slabOf(ESPB, pcb, 1.6, P, 2, 0.3), { tone: "mid" }));
  const top = pcb + 1.6;
  out.push(D(rowY.flatMap((y) => Array.from({ length: 19 }, (_, i) => at([ESPB.x + 4.3 + i * 2.54, y, top])) ), { size: 0.45, tone: "lo" }));
  out.push(S(k.slabOf({ x: ESPB.x, y: BCY - 9, w: 25.5, d: 18, r: 0.4 }, top, 0.8, P, 2), { tone: "mid" })); // WROOM module
  out.push(L(k.onTop([[ESPB.x + 1.5, BCY - 7], [ESPB.x + 1.5, BCY + 7], [ESPB.x + 3.5, BCY + 7], [ESPB.x + 3.5, BCY - 7], [ESPB.x + 5.5, BCY - 7], [ESPB.x + 5.5, BCY + 7]], top + 0.8, P), { tone: "faint", free: true })); // PCB antenna
  out.push(S(k.slabOf({ x: ESPB.x + 7, y: BCY - 8.4, w: 17.6, d: 16.8, r: 0.4 }, top + 0.8, 2.4, P, 2, 0.3), { tone: "hi", lit: true })); // ESP32 metal shield
  out.push(S(k.slabOf({ x: ESPB.x + 34, y: BCY - 3, w: 5, d: 5, r: 0.3 }, top, 1, P, 2), { tone: "lo" })); // CP2102
  for (const y of [BCY - 9, BCY + 6]) out.push(S(k.slabOf({ x: ESPB.x + 46, y, w: 4, d: 3, r: 0.4 }, top, 1.6, P, 2), { tone: "mid" }), S(k.cylinder(ESPB.x + 48, y + 1.5, 0.9, top + 1.6, 0.6, P, 12), { tone: "lo" })); // EN, BOOT
  out.push(S(k.slabOf({ x: ESPB.x + 51.5, y: BCY - 3.75, w: 5, d: 7.5, r: 0.6 }, top, 2.8, P, 3), { tone: "hi" })); // micro-USB socket
  // front: cell cable from the gland, its 4 wires to the HX711 pads
  const wireTone = ["red", "lo", "hi", "green"];
  hxIn.forEach(([x, y], i) => out.push(k.wireSvg(at([-47.5, BCY - 0.6 + i * 0.4, GLAND_Z]), at([x, y, fz + 1.6]), { via: [at([-46.5, (BCY + y) / 2, GLAND_Z - 1.5])], tone: wireTone[i], size: 0.7 })));
  out.push(...T.tubePieces([[-47.5, BCY, GLAND_Z], [BOX.x - 26, BCY, GLAND_Z]], 1.5, P, { maxLength: 8 }).map((p) => T.tubeSvg(p, { tone: "hi" })));
  // front walls cut low
  out.push(S(k.slabOf({ x: BOX.x, y: BOX.y + WALL, w: WALL, d: BOX.d - WALL, r: 0.4 }, fz, 3, P, 2, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf({ x: BOX.x + WALL, y: BOX.y + BOX.d - WALL, w: BOX.w - 2 * WALL, d: WALL, r: 0.4 }, fz, 3, P, 2, 0.4), { tone: "mid" }));
  const svg = k.figureSvg({
    width: W, height: H,
    label: "The open box: the cell cable enters on the left and its 4 wires go to the HX711; four wires carry 3V3, GND, GPIO4 and GPIO5 to the Dupont connectors on the pins under the ESP-WROOM-32 board, which rests on a 20 mm rib; the micro-USB plug is at the far end.",
    body: out,
  });
  return k.plateHtml({
    fig: "Fig 3",
    title: "ESP32 box, open",
    hint: "seen from the cable side · front walls cut away",
    readout: "102×35×34 mm",
    keys: [
      { mark: "lit", label: "ESP32 (WROOM-32 module): reads the HX711 and sends the weight over Wi-Fi" },
      { mark: "red", label: "Cell → HX711: red E+, black E−, white A−, green A+" },
      { mark: "blue", label: "HX711 → ESP32: VCC→3V3 red, GND black, DT→GPIO4 blue, SCK→GPIO5 green" },
    ],
    caption: "The ESP-WROOM-32 board (about 55×28 mm, micro-USB) rests on a 20 mm central rib, with the pins and the female Dupont connectors of the 4 wires below it. The HX711 lies on the floor next to the 7 mm cable gland. The pin positions on the board are approximate.",
    body: `<div class="iso-stage">${svg}</div>`,
  });
}

const pages = figAssembled() + figExploded() + figBox();
const live = `
const still = matchMedia("(prefers-reduced-motion: reduce)");
const follow = (v, t, dt, sec) => (still.matches ? t : v + (t - v) * (1 - Math.exp(-dt / sec)));
function looper(stage, tick) {
  let frame = 0, last = 0, visible = false;
  const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(loop); } };
  function loop(now) { const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60; last = now; const go = tick(dt); frame = visible && go ? requestAnimationFrame(loop) : 0; }
  new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
  return run;
}

// ---------- Fig 1: bottle, level and alerts (same logic as the automation) ----------
{
  const F = ${JSON.stringify({ P: FIG1.P, LIFT: FIG1.LIFT, ZTOP: FIG1.ZTOP, lv: FIG1.lv })};
  const M = ${JSON.stringify({ CAP_ML, TARE_G, ML_PER_COFFEE, THRESHOLDS })};
  const stage = document.querySelector('[data-fig="1"]');
  const readout = stage.closest(".iso-plate").querySelector("[data-readout]");
  const bottle = stage.querySelector('[data-part="bottle"]'), level = stage.querySelector('[data-part="level"]'), axis = stage.querySelector('[data-part="axis"]');
  const st = { lift: F.LIFT, liftT: F.LIFT, ml: M.CAP_ML, shown: M.CAP_ML, fired: [], msg: "", clock: 0, touring: !still.matches, idle: 0 };
  const present = () => st.liftT === 0;
  function coffee() { if (!present() || st.ml < M.ML_PER_COFFEE) return; st.ml -= M.ML_PER_COFFEE; check(); }
  // like the automation: each threshold announces once (50% half, 20/18/15/10% refill), is used up silently if the bottle is lifted, and re-arms when the percentage goes back above it
  function check() { const pct = 100 * st.ml / M.CAP_ML; for (const s of M.THRESHOLDS) { if (pct >= s) st.fired = st.fired.filter((x) => x !== s); else if (!st.fired.includes(s)) { st.fired.push(s); if (present()) st.msg = s === 50 ? "Alexa: half the water" : "Alexa: refill (" + s + "%)"; } } if (!st.fired.length) st.msg = ""; }
  function toggle() { if (present()) st.liftT = F.LIFT; else { if (st.ml / M.CAP_ML * 100 < 50) st.ml = M.CAP_ML; st.liftT = 0; check(); } }
  function text() {
    if (!present() && st.lift > 1) return "bottle lifted · alerts paused";
    const pct = Math.round(100 * st.ml / M.CAP_ML), n = Math.floor(st.ml / M.ML_PER_COFFEE);
    let t = (st.ml + M.TARE_G) + " g · " + st.ml + " ml · " + pct + "% · " + n + " coffees";
    if (st.msg) t += " · " + st.msg;
    return t;
  }
  // tour: full bottle → a coffee every 0.3 s, a pause at each announcement, down below 10% → lifted
  let step = 0, wait = 1.2;
  function tour(dt) {
    wait -= dt; if (wait > 0) return;
    if (step === 0) { st.ml = M.CAP_ML; check(); st.liftT = 0; step = 1; wait = 1.2; }
    else if (step === 1) { const n = st.fired.length; coffee(); wait = st.fired.length > n ? 2.2 : 0.3; if (st.fired.includes(10)) { step = 3; wait = 2.4; } }
    else { st.liftT = F.LIFT; step = 0; wait = 2; }
  }
  function draw() {
    bottle.setAttribute("transform", translateAlong(F.P, [0, 0, st.lift]));
    const i = Math.max(0, Math.min(F.lv.length - 1, Math.round(st.shown / M.CAP_ML * (F.lv.length - 1))));
    level.setAttribute("d", F.lv[i]);
    const a = iso([0, 0, F.ZTOP + 1.2], F.P), b = iso([0, 0, F.ZTOP + Math.max(1.2, st.lift)], F.P);
    axis.setAttribute("d", "M" + a[0].toFixed(1) + " " + a[1].toFixed(1) + "L" + b[0].toFixed(1) + " " + b[1].toFixed(1));
    axis.setAttribute("opacity", Math.min(1, st.lift / 12).toFixed(2));
    const t = text(); if (readout.textContent !== t) readout.textContent = t;
  }
  const run = looper(stage, (dt) => {
    if (st.touring) tour(dt); else if ((st.idle -= dt) <= 0 && !still.matches) { st.touring = true; step = 0; wait = 0.6; }
    st.lift = follow(st.lift, st.liftT, dt, 0.32); if (Math.abs(st.lift - st.liftT) < 0.02) st.lift = st.liftT;
    st.shown = follow(st.shown, st.ml, dt, 0.25); if (Math.abs(st.shown - st.ml) < 0.5) st.shown = st.ml;
    draw();
    return !still.matches;
  });
  const hand = () => { st.touring = false; st.idle = 6; run(); };
  stage.addEventListener("click", () => { hand(); toggle(); });
  stage.addEventListener("keydown", (e) => {
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); hand(); toggle(); }
    if (e.key === "ArrowDown") { e.preventDefault(); hand(); coffee(); }
  });
  if (still.matches) { st.lift = st.liftT = 0; st.ml = st.shown = 140; check(); }
  draw();
}

// ---------- Fig 2: the stack opens and closes ----------
{
  const F = ${JSON.stringify({ ...FIG2, GAP, IDX, ZTOP })};
  const stage = document.querySelector('[data-fig="2"]');
  const readout = stage.closest(".iso-plate").querySelector("[data-readout]");
  const parts = [...stage.querySelectorAll("[data-part]")].map((el) => ({ el, idx: Number(el.dataset.idx), name: el.dataset.part }));
  const clip = stage.querySelector("#fig2-shank path");
  const axes = [...stage.querySelectorAll("[data-axis]")];
  let s = 0, target = 0, clock = 0, touring = !still.matches, idle = 0;
  function draw() {
    const g = F.GAP * s;
    for (const p of parts) p.el.setAttribute("transform", translateAlong(F.P, [0, 0, p.idx * g]));
    // clip: everything above the top plate's face (the shank circle at that height + the column above it)
    const zt = F.ZTOP + F.IDX.plate2 * g;
    clip.setAttribute("d", F.holes.map((x) => {
      const ring = Array.from({ length: 24 }, (_, i) => iso([x + 2.6 * Math.cos(i * Math.PI / 12), 2.6 * Math.sin(i * Math.PI / 12), zt], F.P));
      const c = iso([x, 0, zt], F.P), w = Math.max(...ring.map((p) => Math.abs(p[0] - c[0])));
      return "M" + (c[0] - w).toFixed(1) + " -2000H" + (c[0] + w).toFixed(1) + "V" + c[1].toFixed(1) + "H" + (c[0] - w).toFixed(1) + "Z" + "M" + ring.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z";
    }).join(""));
    axes.forEach((el) => {
      const a = F.axes[Number(el.dataset.axis)];
      const p = iso([a.x, 0, a.z0 + a.from * g], F.P), q = iso([a.x, 0, a.z1 + a.to * g], F.P);
      el.setAttribute("d", "M" + p[0].toFixed(1) + " " + p[1].toFixed(1) + "L" + q[0].toFixed(1) + " " + q[1].toFixed(1));
      el.setAttribute("opacity", Math.max(0, Math.min(1, (s - 0.25) / 0.5)).toFixed(2));
    });
    // the shank (10 mm, head in a 2.5 mm counterbore) clears the plate once the screw has risen 12.5 mm more than the plate
    const out = (F.IDX.topScrews - F.IDX.plate2) * g > 12.5;
    const t = s < 0.01 ? "assembled · 26.7 mm" : "open " + Math.round(s * 100) + "%" + (out ? " · screws out" : " · screws in");
    if (readout.textContent !== t) readout.textContent = t;
    stage.setAttribute("aria-valuenow", String(Math.round(s * 100)));
  }
  const run = looper(stage, (dt) => {
    if (touring) { clock += dt; target = Math.floor(clock / 2.6) % 2; } else if ((idle -= dt) <= 0 && !still.matches) { touring = true; clock = 0; }
    s = follow(s, target, dt, 0.45); if (Math.abs(s - target) < 0.001) s = target;
    draw();
    return touring || s !== target;
  });
  const steer = (v) => { touring = false; idle = 4; target = Math.max(0, Math.min(1, v)); run(); };
  stage.addEventListener("pointermove", (e) => { const b = stage.getBoundingClientRect(); steer(((e.clientX - b.left) / b.width - 0.25) / 0.5); });
  stage.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); steer(target + 0.25); }
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); steer(target - 0.25); }
  });
  if (still.matches) { s = target = 1; touring = false; }
  draw();
}
`;
const name = theme === "light" ? "scale.html" : "scale-dark.html";
writeFileSync(join(HERE, name), k.pageHtml({ title: "Coffee water scale", theme, body: pages, script: kitScript() + live, width: 760 }));
console.log("wrote", name);
