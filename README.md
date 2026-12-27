<h1 align="center">☕ Coffee Water Scale</h1>

<p align="center"><b>A tiny scale under the water bottle of a coffee machine that tells you, through Alexa,<br>when it is time to refill: before the pump runs dry halfway through a coffee.</b></p>

<p align="center">
  <a href="https://esphome.io/"><img src="https://img.shields.io/badge/ESPHome-firmware-1b1b19?style=flat-square&logo=esphome&logoColor=white" alt="ESPHome"></a>
  <a href="https://www.home-assistant.io/"><img src="https://img.shields.io/badge/Home_Assistant-automations-1b1b19?style=flat-square&logo=homeassistant&logoColor=white" alt="Home Assistant"></a>
  <img src="https://img.shields.io/badge/ESP32-HX711-1b1b19?style=flat-square&logo=espressif&logoColor=white" alt="ESP32 + HX711">
  <img src="https://img.shields.io/badge/3D_print-PETG-1b1b19?style=flat-square&logo=prusa&logoColor=white" alt="3D printed in PETG">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1b1b19?style=flat-square" alt="MIT license"></a>
</p>

<p align="center"><img src="docs/images/assembled.png" width="760" alt="The assembled scale: a load cell between two printed plates under the bottle, a cable to a small box with the ESP32 and the HX711"></p>

## The problem

Many pod and espresso machines draw their water through a tube from a bottle or tank you cannot see into.
You find out it is empty halfway through a coffee, and a vibration pump that runs dry can lock up.

This project weighs the bottle. Water is 1 g per ml, so the weight is the water level: an ESP32 reads a
load cell under the bottle, Home Assistant turns the level into Alexa announcements, and you can ask Alexa
how many coffees are left.

## What it does

- **Weighs only the bottle**, not the machine: cups on the drip tray never fool it.
- **Ignores the pump.** The vibration pump shakes the reading while a coffee runs, so the firmware updates the
  weight only when 5 readings in a row (10 s) agree within 3 g.
- **Talks through Alexa**:
  - at **50 %**: *"We're at half the water."*
  - at **20, 18, 15 and 10 %**: *"Hey, refill the bottle before you make a coffee."*
  - each threshold must hold for 1 minute, speaks once per bottle and re-arms by itself after a refill;
  - announced at 90 % volume, then the Echo goes back to its previous volume;
  - quiet hours: nothing before 07:00 or after 21:00;
  - lift the bottle to refill and the alerts pause.
- **Answers questions**: *"Alexa, check the scale"* → *"The coffee water is at 63 percent, about 950
  millilitres. That is enough for about 25 coffees."*
- **Calibrates from Home Assistant**: buttons and number fields, no reflashing. Two more buttons set up a
  new bottle in two presses. The buttons refuse the presses that would wipe a good calibration.

Measured over a week of real use: 91 espressos, 36 ml each on average; every announcement came at the right
threshold, none while a coffee was running.

## How it works

```mermaid
flowchart LR
    A["🍶 Bottle"] --> B["YZC-131<br>3 kg load cell"]
    B --> C["HX711<br>24-bit ADC"]
    C --> D["ESP32<br>ESPHome"]
    D -- "Wi-Fi · native API" --> E["Home Assistant"]
    E -- "Alexa Media Player" --> F["🔊 Echo"]
```

| Z stack | Electronics box |
|---|---|
| <img src="docs/images/z-stack.png" alt="The Z stack opened: bottom plate, spacer, load cell, spacer, top plate and the four screws"> | <img src="docs/images/box.png" alt="The open box with the HX711 on the floor and the ESP32 on a rib"> |
| The cell is screwed to the bottom plate at one end and to the top plate at the other, so the bottle's weight bends it in the middle, where the strain gauges are. 26.7 mm in all. | Only the Z stack and a 4-wire cable go into the bottle holder. The ESP32 and the HX711 sit outside, away from steam and drips. |

▶ **Interactive figures**: [assembled scale and Z stack](figures/scale.html) · [wiring](figures/wiring.html)
(download and open them in a browser; they work offline).

## What you need

| Part | Notes |
|---|---|
| YZC-131 load cell, **3 kg** (75 × 12.7 × 12.7 mm bar) | A full 1.5 L bottle weighs ~1.6 kg, a 2 L ~2.1 kg |
| HX711 module | Runs at 3.3 V from the ESP32 |
| ESP32 DevKit with ESP-WROOM-32 (~55 × 26–28 mm, micro-USB) | Any ESP32 supported by ESPHome works; the box fits this size |
| 4-wire cable, ~1 m (e.g. 26 AWG) | Extension from the cell to the box |
| Dupont jumpers (F-F) | HX711 → ESP32 |
| 4 × M4×10 screws, low head (ISO 7380 is ideal) | Head at most 9.5 mm wide and 3 mm tall: it sits in a 10 × 2.5 mm counterbore |
| 5 V USB power supply + micro-USB cable | An old phone charger is fine |
| An Echo and [Alexa Media Player](https://github.com/alandtse/alexa_media_player) in Home Assistant | Only for the announcements and the questions |

## Print the parts

PETG, 0.2 mm layers, 3 perimeters, 30–40 % infill, no supports. Every part is already oriented flat on the bed.

| File | Qty | Size |
|---|---|---|
| [`1_bottom_plate_80x80.stl`](hardware/stl/1_bottom_plate_80x80.stl) | 1 | 80 × 80 × 4 mm, slot and counterbore underneath |
| [`2_top_plate_80x80.stl`](hardware/stl/2_top_plate_80x80.stl) | 1 | 80 × 80 × 4 mm, flat, counterbore on top |
| [`3_spacer_x2.stl`](hardware/stl/3_spacer_x2.stl) | **2** | 28 × 16 × 3 mm |
| [`4_esp32_box.stl`](hardware/stl/4_esp32_box.stl) | 1 | 102 × 35 × 34 mm, micro-USB opening and 7 mm cable gland |
| [`5_esp32_lid.stl`](hardware/stl/5_esp32_lid.stl) | 1 | snap-in lid, 0.3 mm play per side |

The slots run from 14 to 34 mm from the cell's centre, so they take M4 or M5 and any hole spacing of a 75 mm
cell. The plates are 80 × 80 because that is what fit the author's bottle holder: change `PLATE` in
[`hardware/make_parts.py`](hardware/make_parts.py) and rebuild (`pip install manifold3d trimesh`, then
`python hardware/make_parts.py`; `python hardware/make_parts.py 4 5` rebuilds only the box and the lid).

## Wire it

<p align="center"><img src="docs/images/wiring.png" width="760" alt="Wiring: load cell to extension cable to HX711 to ESP32"></p>

| Load cell | HX711 | | HX711 | ESP32 |
|---|---|---|---|---|
| red | E+ | | VCC | **3V3** (never 5 V: the ESP32 pins do not take it) |
| black | E− | | GND | GND |
| green | A+ | | DT | **GPIO4** |
| white | A− | | SCK | **GPIO5** |

If the weight goes down when you press the cell, swap green and white.

## Flash the firmware

```bash
pip install esphome
cd firmware
cp secrets.yaml.example secrets.yaml     # Wi-Fi, API key, OTA password
esphome run coffee-water-scale.yaml      # first time over USB, later over Wi-Fi
```

Home Assistant finds the device by itself (ESPHome integration). Then calibrate, on the finished assembly:

1. Empty plate → press **Zero (empty plate)**.
2. Weigh the full bottle on a kitchen scale, type the grams into **Reference weight**, put the bottle on the
   plate → press **Set scale from reference weight**.
3. Put the empty bottle on the plate and copy the **Weight** value into **Empty bottle tare**.
4. Optional: set **ml per coffee** to what your machine uses (37 ml here).

The calibration is stored on the ESP32 and survives reboots and updates.

## Changing the bottle

There is nothing to reset: the scale just weighs, all the time.

- **Refilling the same bottle.** Lift it and the weight drops below half the empty-bottle tare: after 3 s
  *Bottle present* turns off and the alerts pause. Put it back full and the level is back near 100 %, so
  every threshold re-arms by itself.
- **A different bottle** (smaller, bigger, glass). The load cell's calibration (*Raw zero* and
  *Raw per gram*) stays as it is. Two buttons, under *Settings → Devices & services → ESPHome →
  Coffee water scale → Configuration*, do the rest from the current weight:
  1. put the new bottle on the plate **empty**, wait ~10 s, press **Save tare (empty bottle)** (5–1000 g);
  2. fill it as full as you normally do, put it back, wait ~10 s, press **Save capacity (full bottle)**
     (300–2500 ml, rounded to 10 ml), so that "full" reads 100 %.

  A press is refused, with a warning in the ESPHome log, while the weight is still settling or out of range.
  Do step 1 within a minute: an empty bottle left on the plate in the daytime gets the refill announcements.

  The bottle must still fit the holder, and bottle plus water must stay under the cell's 3 kg.

## Set up Home Assistant and Alexa

1. Copy [`home-assistant/announcements.yaml`](home-assistant/announcements.yaml) and
   [`home-assistant/voice-questions.yaml`](home-assistant/voice-questions.yaml) into two new automations
   (*Settings → Automations → ⋮ → Edit in YAML*).
2. Replace `media_player.echo_show` and `notify.alexa_media_echo_show` with your Echo.
3. Change the quiet hours, thresholds or sentences if you like.
4. For the questions, create one routine per phrase in the Alexa app ("check the scale", "how much coffee
   water is left", "how many coffees can I make"), with the action *Alexa says: "Checking the scale"*. Alexa
   cannot hand a question to Home Assistant by itself: the routine makes it log the phrase, and the
   automation answers 4 s later (about 6–11 s after you speak, since Alexa takes a few seconds to
   report the phrase).

The author's setup speaks Italian; the English sentences here are a translation, so check that the keywords
in `voice-questions.yaml` match the way your Alexa writes the phrase (Developer Tools → States →
`last_called_summary`).

## Layout

| Path | Content |
|---|---|
| `firmware/` | ESPHome configuration and secrets template |
| `home-assistant/` | The two automations |
| `hardware/stl/` | Printable parts |
| `hardware/make_parts.py` | Parametric generator of the STL files |
| `figures/` | Interactive figures (`.html`) and their build scripts (`.mjs`) |
| `docs/images/` | Images of this README |

## Limits

- Tested on one machine, one bottle size (1.5 L PET) and one Echo.
- The level is only as good as the calibration. A new bottle needs a new *Empty bottle tare* and
  *Bottle capacity* (see [Changing the bottle](#changing-the-bottle)); a new load cell needs the full calibration.
- An ESP32 restart is silent by design: thresholds already passed are not announced again.

## License

[MIT](LICENSE). The figures are drawn with [anatomy](https://github.com/wheresryan22/anatomy) (MIT,
© 2026 Ryan); its kit is embedded in the `.html` files and needed to rebuild them
(`ANATOMY_KIT=/path/to/anatomy node figures/scale.mjs`).
