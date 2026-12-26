// Wiring of cell → extension cable → HX711 → ESP-WROOM-32, drawn with the anatomy kit (https://github.com/wheresryan22/anatomy, MIT). Units: mm.
// ANATOMY_KIT=/path/to/anatomy node figures/wiring.mjs  ->  figures/wiring.html
// YZC-131 cell colours: red excitation +, black excitation −, green signal +, white signal −.
// ESP32 pins from the board silkscreen: "GND" row and "3V3" row; 2.54 mm pitch, rows ~22.9 mm apart.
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

const S = (paths, style) => k.solidSvg(paths, style);
const D = (points, style) => k.dotsSvg(points, style);
const COL = { red: "#e5484d", black: "#2b2b2b", white: "#ffffff", green: "#30a46c", blue: "#3e63dd", yellow: "#e8b100" };

// ---- connections (one source for the drawing, the legend and the readout) ----
const CONN = [
  { c: "red", txt: "red: cell → extension → HX711 E+ (excitation +)" },
  { c: "black", txt: "black: cell → extension → HX711 E− (excitation −)" },
  { c: "white", txt: "white: cell → extension → HX711 A− (signal −)" },
  { c: "green", txt: "green: cell → extension → HX711 A+ (signal +)" },
  { c: "red", txt: "red: HX711 VCC → ESP32 3V3" },
  { c: "black", txt: "black: HX711 GND → ESP32 GND" },
  { c: "blue", txt: "blue: HX711 DT → ESP32 G4 (GPIO4)" },
  { c: "yellow", txt: "yellow: HX711 SCK → ESP32 G5 (GPIO5)" },
];

// ---- geometry ---- (the camera looks from +y: positive y = towards the viewer)
const CELL = { x: -200, y: -6.35, w: 75, d: 12.7, r: 0.6 }, CH = 12.7;
const P2Y = [-6.35, -3.81, -1.27, 1.27, 3.81, 6.35], P2N = ["E+", "E-", "A-", "A+", "B-", "B+"];
const P1Y = [-3.81, -1.27, 1.27, 3.81], P1N = ["GND", "DT", "SCK", "VCC"];
const HX = { x: -20, y: -10.5, w: 34, d: 21, r: 0.6 }, HXZ = 2.5, P2X = -16.5, P1X = 10.5; // PCB on top of the header plastic
const HXT = HXZ + 1.6;
const ESP = { x: 30, y: -13, w: 55, d: 26, r: 0.8 }, EZ = 16.5, ET = EZ + 1.6; // board raised: Dupont connectors below
const RY = 11.43, PIN0 = ESP.x + ESP.w - 4.3, PITCH = 2.54;
const NEAR = ["GND", "G23", "G22", "TXD", "RXD", "G21", "GND", "G19", "G18", "G5", "G17", "G16", "G4", "G0", "G2", "G15", "SD1", "SD0", "CLK"];
const FAR = ["3V3", "EN", "SP", "SN", "G34", "G35", "G32", "G33", "G25", "G26", "G27", "G14", "G12", "GND", "G13", "SD2", "SD3", "CMD", "V5"];
const px = (i) => PIN0 - i * PITCH;
const USED = { near: { 9: 7, 12: 6 }, far: { 0: 4, 13: 5 } }; // pin index → connection

function scene(P) {
  const at = (p) => k.iso(p, P);
  const o = [];
  const wire = (pts, i, r = 2) => {
    const d = k.pathOf(G.fillet(pts, r, 6).map(at));
    return `<g class="w" data-conn="${i}"><path class="w-o" d="${d}"/><path class="w-c" style="stroke:${COL[CONN[i].c]}" d="${d}"/></g>`;
  };
  const housing = (x, y, z, i) => `<g data-conn="${i}" class="h">${S(k.slabOf({ x: x - 1.27, y: y - 1.27, w: 2.54, d: 2.54, r: 0.25 }, z, 14, P, 2), { tone: "lo" })}</g>`;
  const label = (x, y, z, t, strong, along = "y") => k.faceTextSvg(k.topMatrix([x, y], z, P, along), t, { size: 1.5, tone: strong ? "hi" : "faint", anchor: "middle" });

  // --- back: USB power supply and micro-USB cable (behind everything) ---
  const BRICK = { x: -10, y: -52, w: 22, d: 18, r: 3 };
  o.push(`<path class="iso-halo" d="${k.haloOf(BRICK, 0, 0.1, P)}"/>`, S(k.slabOf(BRICK, 0, 16, P, 4, 0.6), { tone: "mid" }));
  o.push(k.faceTextSvg(k.topMatrix([BRICK.x + 11, BRICK.y + 10], 16, P, "x"), "5V", { size: 3.5, tone: "lo", anchor: "middle" }));
  const usb = G.fillet([[BRICK.x + 22, -43, 6], [24, -43, 6], [24, 0, ET + 1.4], [ESP.x - 5, 0, ET + 1.4]], 6, 7, { P, tube: 1.1 });
  o.push(...T.tubePieces(usb, 1.1, P, { maxLength: 20 }).map((p) => T.tubeSvg(p, { tone: "lo" })));

  // --- load cell ---
  o.push(`<path class="iso-halo" d="${k.haloOf(CELL, 0, 0.1, P)}"/>`, S(k.slabOf(CELL, 0, CH, P, 2, 0.4), { tone: "mid" }));
  for (const dx of [5, 15, 60, 70]) o.push(S(k.cylinder(CELL.x + dx, 0, 2, CH - 0.01, 0.02, P, 20), { tone: "lo", flat: true }));
  o.push(S(k.slabOf({ x: CELL.x + 26, y: -6.6, w: 23, d: 13.2, r: 1.5 }, CH - 1, 2.2, P, 3, 0.5), { tone: "hi" })); // white resin over the strain gauges
  // cell wires (20 cm, shortened) → heat-shrink joints → extension
  const lane = [-4.5, -1.5, 1.5, 4.5]; // red, black, white, green = E+, E−, A−, A+
  const X0 = CELL.x + CELL.w, XJ = -100, XJ1 = -90, XE0 = -84, XE1 = -46;
  lane.forEach((y, i) => o.push(wire([[X0 - 22, 6.4, CH - 2], [X0 - 22, 7.5, CH - 2], [X0 - 4, 7.5, 1], [X0 + 4, y * 0.5, 0.9], [XJ, y, 0.9]], i, 3)));
  lane.forEach((y, i) => o.push(`<g data-conn="${i}">${T.tubePieces([[XJ - 1, y, 0.9], [XJ1, y, 0.9]], 1.25, P, { maxLength: 12 }).map((p) => T.tubeSvg(p, { tone: "lo" })).join("")}</g>`));
  lane.forEach((y, i) => o.push(wire([[XJ1, y, 0.9], [XE0 - 2, y * 0.3, 1.6], [XE0, 0, 1.6]], i, 2)));
  const jacket = G.fillet([[XE0, 0, 1.6], [-74, 0, 1.6], [-66, -12, 1.6], [-56, 12, 1.6], [XE1, 0, 1.6]], 6, 8, { P, tube: 1.8 });
  o.push(...T.tubePieces(jacket, 1.8, P, { maxLength: 10 }).map((p) => T.tubeSvg(p, { tone: "hi" })));

  // --- HX711 ---
  o.push(`<path class="iso-halo" d="${k.haloOf(HX, 0, 0.1, P)}"/>`);
  o.push(S(k.slabOf({ x: P2X - 1.27, y: -7.6, w: 2.54, d: 15.2, r: 0.3 }, 0, HXZ, P, 2), { tone: "lo" }));
  o.push(S(k.slabOf({ x: P1X - 1.27, y: -5.1, w: 2.54, d: 10.2, r: 0.3 }, 0, HXZ, P, 2), { tone: "lo" }));
  o.push(S(k.slabOf(HX, HXZ, 1.6, P, 2, 0.3), { tone: "mid" }));
  o.push(S(k.slabOf({ x: -6, y: -5, w: 10, d: 10, r: 0.4 }, HXT, 1.5, P, 2), { tone: "hi", lit: true })); // HX711 chip
  for (const [x, y] of [[-3, 7], [3, 7], [-3, -8], [4, -7.5]]) o.push(S(k.slabOf({ x, y, w: 2, d: 1.2, r: 0.2 }, HXT, 0.6, P, 1), { tone: "lo" }));
  o.push(D([[HX.x + HX.w - 4, 7.5], [HX.x + HX.w - 4, -7.5]].map(([x, y]) => at([x, y, HXT])), { size: 1.6, tone: "lo" }));
  P2Y.forEach((y, j) => o.push(label(P2X - 2.8, y, HXT, P2N[j].replace("-", "−"), j < 4, "x")));
  P1Y.forEach((y, j) => o.push(label(P1X + 3.6, y, HXT, P1N[j], true, "x")));
  o.push(k.faceTextSvg(k.topMatrix([-1, 9], HXT, P, "x"), "HX711", { size: 1.8, tone: "faint", anchor: "middle" }));
  // unused pins B− B+
  o.push(D([at([P2X, P2Y[4], HXT + 4]), at([P2X, P2Y[5], HXT + 4])], { size: 0.5, tone: "lo" }));
  for (const j of [4, 5]) o.push(S(k.slabOf({ x: P2X - 0.32, y: P2Y[j] - 0.32, w: 0.64, d: 0.64, r: 0 }, HXT, 6, P, 1), { tone: "mid" }));
  // Dupont connectors on the pins: P2 (E+ E− A− A+) and P1 (GND DT SCK VCC), wires leaving from the top
  [0, 1, 2, 3].forEach((j) => o.push(housing(P2X, P2Y[j], HXT, j)));
  [0, 1, 2, 3].forEach((j) => o.push(housing(P1X, P1Y[j], HXT, [5, 6, 7, 4][j])));
  // extension → P2: the wires leave the jacket and rise to the connectors
  lane.forEach((y, i) => o.push(wire([[XE1, 0, 1.6], [XE1 + 4, y * 0.6, 1.6], [-30, P2Y[i], 6], [P2X - 6, P2Y[i], HXT + 18], [P2X, P2Y[i], HXT + 18], [P2X, P2Y[i], HXT + 14]], i, 3)));
  // P1 → ESP32. GND on the far side (the GND pin of the 3V3 row), the others on the near side, no crossings
  const top = (y) => [[P1X, y, HXT + 14], [P1X, y, HXT + 18]];
  o.push(wire([...top(P1Y[0]), [P1X + 8, -14, HXT + 14], [20, -27, 0.9], [px(13), -27, 0.9], [px(13), -RY - 1.27, 0.9]], 5, 4));
  // red VCC → 3V3: goes round the antenna end and arrives from behind
  o.push(wire([...top(P1Y[3]), [P1X + 8, 14, HXT + 12], [22, 23, 0.9], [ESP.x + ESP.w + 6, 23, 0.9], [ESP.x + ESP.w + 6, -RY, 0.9], [px(0) + 1.27, -RY, 0.9]], 4, 4));

  // --- ESP32: parts under the board (back to front) ---
  o.push(`<path class="iso-halo" d="${k.haloOf(ESP, 0, 0.1, P)}"/>`);
  for (const x of [ESP.x + 6, ESP.x + ESP.w - 12]) o.push(S(k.slabOf({ x, y: -6, w: 6, d: 12, r: 0.6 }, 0, EZ, P, 2, 0.4), { tone: "lo" })); // standoffs under the board
  o.push(housing(px(0), -RY, 0.01, 4), housing(px(13), -RY, 0.01, 5));
  o.push(S(k.slabOf({ x: px(18) - 1.27, y: RY - 1.27, w: 19 * PITCH, d: 2.54, r: 0.3 }, EZ - 2.5, 2.5, P, 2), { tone: "lo" }));
  o.push(S(k.slabOf({ x: px(18) - 1.27, y: -RY - 1.27, w: 19 * PITCH, d: 2.54, r: 0.3 }, EZ - 2.5, 2.5, P, 2), { tone: "lo" }));
  // pins under the near row (those without a connector)
  NEAR.forEach((_, i) => { if (!(i in USED.near)) o.push(S(k.slabOf({ x: px(i) - 0.32, y: RY - 0.32, w: 0.64, d: 0.64, r: 0 }, EZ - 8.5, 6, P, 1), { tone: "mid" })); });
  o.push(housing(px(12), RY, 0.01, 6), housing(px(9), RY, 0.01, 7));
  // board and micro-USB plug
  o.push(S(k.slabOf({ x: ESP.x - 6, y: -4.5, w: 6, d: 9, r: 1 }, ET - 1.2, 5, P, 3, 0.3), { tone: "mid" })); // micro-USB plug
  o.push(S(k.slabOf(ESP, EZ, 1.6, P, 2, 0.3), { tone: "mid" }));
  const MOD = { x: PIN0 - 24.5 + 4.3, y: -9, w: 25.5, d: 18, r: 0.4 };
  o.push(S(k.slabOf(MOD, ET, 0.8, P, 2), { tone: "mid" }));
  o.push(S(k.slabOf({ x: MOD.x, y: -7.5, w: 17.5, d: 15, r: 0.5 }, ET + 0.8, 2.2, P, 2, 0.3), { tone: "hi" })); // ESP-32 shield
  for (let i = 0; i < 3; i++) o.push(k.lineSvg(k.onTop([[MOD.x + 19.5 + i * 1.8, -9], [MOD.x + 19.5 + i * 1.8, 9]], ET + 0.8, P), { tone: "faint" }));
  o.push(S(k.slabOf({ x: ESP.x + 18, y: -2.5, w: 5, d: 5, r: 0.3 }, ET, 1, P, 2), { tone: "lo" })); // CP2102
  o.push(S(k.slabOf({ x: ESP.x + 11, y: 3, w: 6.5, d: 7, r: 0.3 }, ET, 1.6, P, 2), { tone: "mid" })); // 3.3 V regulator
  for (const y of [-9, 6]) o.push(S(k.slabOf({ x: ESP.x + 1.5, y, w: 4, d: 3, r: 0.4 }, ET, 1.6, P, 2), { tone: "mid" }), S(k.cylinder(ESP.x + 3.5, y + 1.5, 0.9, ET + 1.6, 0.6, P, 12), { tone: "lo" })); // EN, BOOT
  o.push(S(k.slabOf({ x: ESP.x, y: -3.75, w: 5, d: 7.5, r: 0.6 }, ET, 2.8, P, 3), { tone: "hi" })); // micro-USB socket
  o.push(D([[ESP.x + 2.5, -10.5], [ESP.x + 2.5, 10.5], [ESP.x + ESP.w - 2.5, -10.5], [ESP.x + ESP.w - 2.5, 10.5]].map(([x, y]) => at([x, y, ET])), { size: 1.4, tone: "lo" }));
  // pads and labels: all of them, the used ones highlighted
  o.push(D([...NEAR.map((_, i) => at([px(i), RY, ET])), ...FAR.map((_, i) => at([px(i), -RY, ET]))], { size: 0.75, tone: "mid" }));
  NEAR.forEach((t, i) => o.push(label(px(i), RY - 3.2, ET, t, i in USED.near)));
  FAR.forEach((t, i) => o.push(label(px(i), -RY + 3.2, ET, t, i in USED.far)));
  for (const [i, c] of Object.entries(USED.near)) o.push(`<g data-conn="${c}"><circle class="pad" cx="${at([px(+i), RY, ET])[0].toFixed(1)}" cy="${at([px(+i), RY, ET])[1].toFixed(1)}" r="2.2" style="stroke:${COL[CONN[c].c]}"/></g>`);
  for (const [i, c] of Object.entries(USED.far)) o.push(`<g data-conn="${c}"><circle class="pad" cx="${at([px(+i), -RY, ET])[0].toFixed(1)}" cy="${at([px(+i), -RY, ET])[1].toFixed(1)}" r="2.2" style="stroke:${COL[CONN[c].c]}"/></g>`);
  // front wires: DT → G4 (blue), SCK → G5 (yellow), leaving the bottom of the connectors
  o.push(wire([...top(P1Y[1]), [P1X + 8, 12, HXT + 14], [22, 17, 0.9], [px(12), 17, 0.9], [px(12), RY + 1.27, 0.9]], 6, 4));
  o.push(wire([...top(P1Y[2]), [P1X + 8, 13, HXT + 13], [22, 20, 0.9], [px(9), 20, 0.9], [px(9), RY + 1.27, 0.9]], 7, 4));
  return o;
}

const CSS = `<style>
.w-o{fill:none;stroke:var(--anatomy-strong);stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round;opacity:.55}
.w-c{fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.pad{fill:none;stroke-width:1.4}
.iso-stage svg{overflow:hidden}
.iso-stage [data-conn]{transition:opacity .35s ease}
.iso-stage[data-focus] [data-conn]:not(.on){opacity:.15}
</style>`;

function plate(fig, title, P, W, H, hint, caption, keys) {
  const svg = k.figureSvg({ width: W, height: H, label: caption, body: scene(P) });
  return k.plateHtml({ fig, title, hint, readout: "8 connections", keys, caption, body: `<div class="iso-stage" data-fig="${fig}" tabindex="0">${svg}</div>` });
}

const W = 760, H = 440;
const all = [...k.boxCorners({ x: CELL.x, y: -28, w: ESP.x + ESP.w - CELL.x, d: 92, r: 0 }, 0, 22)];
const P1 = k.fitProjection(all, W, H, { pad: 22, azimuth: 66, elevation: 48 });
const close = [...k.boxCorners({ x: -48, y: -54, w: ESP.x + ESP.w + 58, d: 84, r: 0 }, 0, 22)];
const P2 = k.fitProjection(close, W, 560, { pad: 16, azimuth: 62, elevation: 58 });
const keys = [
  { mark: "red", label: "Red: E+ (cell) and VCC → 3V3 (ESP32)" },
  { mark: "green", label: "Green A+ · white A− · black E− and GND" },
  { mark: "blue", label: "Blue DT → G4 · yellow SCK → G5" },
];
const body = CSS + [
  plate("Fig 1", "Cell → HX711 → ESP32", P1, W, H, "hover a wire · ← → to step through",
    "The whole chain: the 4 cell wires are soldered to the 4 wires of the same colour of the extension cable (joints covered with heat-shrink tubing); the extension ends in 4 female Dupont connectors on the HX711 pins E+, E−, A−, A+. On the other side of the HX711, four F-F Dupont jumpers go to the ESP32. The extension is 1 m long, shortened in the drawing. On the HX711 header P2, from the far side: E+ red, E− black, A− white, A+ green; B− and B+ stay free.", keys),
  plate("Fig 2", "HX711 → ESP32, close up", P2, W, 560, "hover a wire · ← → to step through",
    "The ESP32 pins point down: the Dupont connectors go on from below, and the pin names are printed on top of the board, along its edge. VCC goes to 3V3 (never to V5: the ESP32 pins do not take 5 V), GND to any GND (here the one in the 3V3 row), DT to G4, SCK to G5.", keys),
].join("");

const live = `
const CONN = ${JSON.stringify(CONN.map((c) => c.txt))};
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
for (const stage of document.querySelectorAll(".iso-stage[data-fig]")) {
  const plate = stage.closest(".iso-plate") || stage.parentElement;
  const out = plate.querySelector(".iso-readout") || plate.querySelector("[data-readout]");
  const parts = [...stage.querySelectorAll("[data-conn]")];
  let cur = -1, idle = 0, visible = false;
  const show = (i) => {
    cur = i;
    if (i < 0) { stage.removeAttribute("data-focus"); parts.forEach((p) => p.classList.remove("on")); if (out) out.textContent = "8 connections"; return; }
    stage.setAttribute("data-focus", "");
    parts.forEach((p) => p.classList.toggle("on", +p.dataset.conn === i));
    if (out) out.textContent = CONN[i];
  };
  stage.addEventListener("pointermove", (e) => { const g = e.target.closest("[data-conn]"); idle = performance.now(); if (g) show(+g.dataset.conn); });
  stage.addEventListener("pointerleave", () => { idle = performance.now(); show(-1); });
  stage.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault(); idle = performance.now();
    show(((cur < 0 ? (e.key === "ArrowRight" ? -1 : 0) : cur) + (e.key === "ArrowRight" ? 1 : -1) + CONN.length) % CONN.length);
  });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(stage);
  if (!reduce) setInterval(() => { if (visible && performance.now() - idle > 5000) show((cur + 2) % (CONN.length + 1) - 1); }, 2200);
}
`;
const html = k.pageHtml({ title: "Coffee water scale: wiring", theme: "light", body, script: kitScript() + live, width: 760 });
writeFileSync(join(HERE, "wiring.html"), html);
console.log("wrote wiring.html");
