"""Printable parts for the bottle scale (YZC-131 load cell, 75 mm).
Slotted holes: they take M4 or M5 screws and any hole spacing.
80x80 plates: the coffee machine's bottle holder takes at most an 8 cm square.
Units: mm. Every part is already oriented for printing (flat face on the bed).
Needs: pip install manifold3d trimesh
"""
from pathlib import Path

import trimesh
from manifold3d import Manifold, CrossSection

SEG = 96

# --- parameters ---
T = 4.0            # plate thickness
SLOT_W = 5.5       # slot width (fits M4 and M5; no washers in the counterbore)
CB_W = 10.0        # counterbore width for the screw head
CB_D = 2.5         # counterbore depth
SLOT_X0, SLOT_X1 = 14.0, 34.0   # slots: 14 to 34 mm from the centre (75 mm cell, outer hole at least 3.5 mm from its end)
SPACER = (28.0, 16.0, 3.0)      # spacer length, width, height
PLATE = 80.0       # 80x80 plates
PLATE_R = 10.0     # corner radius: leaves room for the pegs in the holder's corners
OUT_DIR = Path(__file__).resolve().parent / "stl"

# the screw-head counterbore must stay inside the plate
assert SLOT_X1 + CB_W / 2 < PLATE / 2, "slot/counterbore outside the plate"


def slot(x0, x1, w, h, z0=0.0, seg=SEG):
    c0 = Manifold.cylinder(h, w / 2, w / 2, seg).translate([x0, 0, z0])
    c1 = Manifold.cylinder(h, w / 2, w / 2, seg).translate([x1, 0, z0])
    return Manifold.batch_hull([c0, c1])


def box(x, y, z, cx=0, cy=0, z0=0):
    return Manifold.cube([x, y, z], True).translate([cx, cy, z0 + z / 2])


def rounded_plate(S=PLATE, R=PLATE_R):
    core = Manifold.cube([S - 2 * R, S - 2 * R, T], True).translate([0, 0, T / 2])
    corners = [Manifold.cylinder(T, R, R, SEG).translate([sx * (S / 2 - R), sy * (S / 2 - R), 0])
               for sx in (-1, 1) for sy in (-1, 1)]
    return Manifold.batch_hull([core] + corners)


def lower_plate():
    # cell screwed on the LEFT (negative x); screw heads from below -> counterbore on the flat side
    p = rounded_plate()
    p = p - slot(-SLOT_X1, -SLOT_X0, SLOT_W, T + 2, -1)
    p = p - slot(-SLOT_X1, -SLOT_X0, CB_W, CB_D + 1, -1, seg=70)
    return p


def upper_plate():
    # flat plate, cell screwed on the RIGHT; counterbore on the top so the heads don't touch the bottle
    d = rounded_plate()
    d = d - slot(SLOT_X0, SLOT_X1, SLOT_W, T + 2, -1)
    d = d - slot(SLOT_X0, SLOT_X1, CB_W, CB_D + 1, T - CB_D, seg=70)
    return d


def spacer():
    L, W, H = SPACER
    s = box(L, W, H, cx=0)
    # closed slot: 2 mm of wall at both ends (thinner walls get lost in the slicer)
    e = L / 2 - SLOT_W / 2 - 2.0
    s = s - slot(-e, e, SLOT_W, H + 2, -1)
    return s


# --- box for an ESP-WROOM-32 DevKit (about 55x26-28 mm, micro-USB) + HX711 ---
ESP_POCKET = (58.0, 31.0)   # pocket with 1.5 mm of play per side
SPINE_H = 20.0              # the board rests on a 20 mm central rib:
                            # the pins and the female Dupont connectors (14 mm) of the 4 wires stay below it
PCB = 1.6
USB_Z = SPINE_H + PCB + 1.5  # micro-USB centre above the inner floor
HX_LEN = 36.0               # HX711 area (module ~34x20) next to the cable gland
WALL, FLOOR = 2.0, 2.0
BOX_IN = (2 + HX_LEN + 2 + ESP_POCKET[0], ESP_POCKET[1], 32.0)   # 98 x 31 x 32 inside
LID_GAP = 0.3               # play per side of the lid's lip (PETG)


def enclosure():
    L, W, H = BOX_IN
    ox, oy, oz = L + 2 * WALL, W + 2 * WALL, H + FLOOR
    b = box(ox, oy, oz) - box(L, W, H + 1, z0=FLOOR)
    x_esp0 = -L / 2 + 2 + HX_LEN + 2          # start of the ESP32 pocket
    x_esp_c = x_esp0 + ESP_POCKET[0] / 2
    # rib under the middle of the board (between the two pin rows, ~25 mm apart)
    b = b + box(40.0, 10.0, SPINE_H, cx=x_esp_c, z0=FLOOR)
    # micro-USB opening on the ESP32's short side: 13 x 9 mm, wide enough for the plug and tolerances
    b = b - box(WALL + 2, 13.0, 9.0, cx=ox / 2 - WALL / 2, z0=FLOOR + USB_Z - 4.5)
    # load-cell cable gland on the other short side, 7 mm
    b = b - Manifold.cylinder(WALL + 2, 3.5, 3.5, SEG).rotate([0, 90, 0]).translate([-ox / 2 - 1, 0, FLOOR + 8])
    lid = box(ox, oy, 2.0) + box(L - 2 * LID_GAP, W - 2 * LID_GAP, 3.0, z0=2.0)
    assert FLOOR + USB_Z + 4.5 < oz - 3.0, "USB opening below the lid's lip"
    return b, lid


def save(m, name):
    mesh = m.to_mesh()
    tm = trimesh.Trimesh(vertices=mesh.vert_properties[:, :3], faces=mesh.tri_verts)
    OUT_DIR.mkdir(exist_ok=True)
    tm.export(OUT_DIR / f"{name}.stl")
    ext = tm.bounds[1] - tm.bounds[0]
    print(f"{name}.stl  {ext[0]:.1f} x {ext[1]:.1f} x {ext[2]:.1f} mm  watertight={tm.is_watertight}")
    return tm


if __name__ == "__main__":
    import sys
    b, lid = enclosure()
    parts = {
        "1_bottom_plate_80x80": lower_plate,
        "2_top_plate_80x80": upper_plate,
        "3_spacer_x2": spacer,
        "4_esp32_box": lambda: b,
        "5_esp32_lid": lambda: lid,
    }
    # no arguments: rebuild everything; "python make_parts.py 4 5": only the parts named
    # (rebuilding changes the STL bytes even when the shape is the same)
    pick = sys.argv[1:]
    for name, make in parts.items():
        if not pick or name.split("_")[0] in pick:
            save(make(), name)
