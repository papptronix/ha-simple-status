<p align="center"><img src="docs/brand/logo@2x.png" alt="HA Simple Status" width="560"></p>

<h3 align="center">Your whole home in one sentence.</h3>

<p align="center">
  <a href="https://github.com/papptronix/ha-simple-status/releases/latest"><img src="https://img.shields.io/github/v/release/papptronix/ha-simple-status?color=c8922a&label=release" alt="Release"></a>
  <a href="https://github.com/papptronix/ha-simple-status/releases"><img src="https://img.shields.io/github/downloads/papptronix/ha-simple-status/total?color=c8922a" alt="Downloads"></a>
  <a href="https://www.home-assistant.io/"><img src="https://img.shields.io/badge/Home%20Assistant-2026.2%2B-41BDF5?logo=homeassistant&logoColor=white" alt="Home Assistant 2026.2 or later"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/papptronix/ha-simple-status?color=c8922a" alt="MIT license"></a>
</p>
<p align="center">
  <a href="https://github.com/papptronix/ha-simple-status/actions/workflows/tests.yml"><img src="https://github.com/papptronix/ha-simple-status/actions/workflows/tests.yml/badge.svg" alt="Tests"></a>
  <a href="https://github.com/papptronix/ha-simple-status/actions/workflows/hacs.yml"><img src="https://github.com/papptronix/ha-simple-status/actions/workflows/hacs.yml/badge.svg" alt="HACS validation"></a>
  <a href="https://github.com/papptronix/ha-simple-status/actions/workflows/codeql.yml"><img src="https://github.com/papptronix/ha-simple-status/actions/workflows/codeql.yml/badge.svg" alt="CodeQL security scan"></a>
</p>

<p align="center"><img src="docs/hero.png" alt="Three phone screens. “The back door has been unlocked for 1 h 20 min, and the garage lights on for 40 min.” with one button, “Lock up, lights off”. “All is well.” with the words “warming to 70°” touched and the thermostat’s minus and plus in the button’s place. “Water at the kitchen sink.” on red, with “Shut off the water”" width="880"></p>

Most dashboards show everything. This card shows only what matters now: one sentence, why it says so, and one button
that puts it right. When nothing needs you, it says that and stays quiet.

- 🏠 **One sentence:** a door left unlocked and for how long, lights nobody uses, a TV playing to an empty house, a leak
- 📊 **It knows what's normal:** it learns from your home's last ten days, so your usual evening is never news
- 👆 **One button:** it names what it will do, asks again before it locks or closes, and then says whether it worked
- ✍️ **Every word is a control:** touch “TV”, “5 rooms” or “70°” and the button becomes Pause, Turn all off, or − and +. A word’s underline shows
  how far along it is: the robot’s round, the way to 70°
- 🕘 **The day as a line:** thick while someone was home, amber where something was left too long. Drag back to see what it
  would have said then, forward to see what comes and to start it early
- 🚨 **Danger first:** smoke, gas, carbon monoxide and water take over the whole screen
- 🔎 **The proof:** when all is well, tap to see everything that was checked

One card, nothing else to install, and nothing to set up: it reads the doors, locks, lights, motion sensors, TVs and
people you already have. It runs in your browser and talks only to your Home Assistant.

## Install

[![Open HA Simple Status in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=papptronix&repository=ha-simple-status&category=plugin)

1. Press the button and download **HA Simple Status**. Or in HACS (Settings → Marketplace in Home Assistant 2026.11 and
   later), open **Custom repositories** and add `papptronix/ha-simple-status` as a **Dashboard**.
2. Reload the page, then add the **HA Simple Status** card to a dashboard. It is made to have a page of its own.

It works best when lights, sensors and doors are in their areas, and people have a phone or tracker in Home Assistant.

## Teach it

When it brings up something that is fine, touch its name and tell it:

| Tap | What happens |
|---|---|
| **Fine tonight** | Quiet until morning (by day **Fine today**: until this evening) |
| **Always fine at night** | Offered right after. Not brought up again at this time of day, while someone is home |

To take it back, tap the line under the sentence, then the thing, then **Flag it again**.

<details>
<summary><b>Options</b></summary>
<br>

None are needed. The first nine are in the card's editor.

| Option | What it does |
|---|---|
| `theme` | `auto` follows Home Assistant, `paper` is light, `night` is dark |
| `height` | The card's height, such as `600px` |
| `wide` | `true` uses the whole width on an unfolded phone or a tablet, where Home Assistant keeps a section to 500 pixels. For a page where this card is alone |
| `exclude` | Entities to leave out. `*` stands for anything: `camera.*_snapshot` |
| `may_be_offline` | Labels (their ids) of things that are never news when they don't answer |
| `water_valve` | Your main water valve, offered when there is a leak |
| `low_battery` | Mention a battery at or under this percent. Without it: 15 |
| `learn_moves` | `false` stops it from suggesting what you start by hand every evening |
| `store` | Two text helpers, 255 characters long, that keep what you taught it for every device |
| `night` | The hours when an open door is always worth a word: `[0, 6]` |
| `locks`, `covers` | For a sensor that only sees a door: the lock or cover that moves it |
| `motion` | More motion sensors for an area, by its name or id |
| `protect` | While an entity is on, nothing in these areas (names or ids) is switched: a sleeping baby |
| `package` | A sensor for a parcel at the door, with a camera and a page to open |
| `schedule` | What your home does by the clock or the sun, in your words |
| `moves` | Your words for scripts and scenes it suggests |
| `h24` | `true` for 21:30, `false` for 9:30 PM. Without it: as in Home Assistant |

```yaml
type: custom:simple-status-card
water_valve: valve.main_water
store:
  hush: input_text.status_hush
  normal: input_text.status_normal
locks:
  binary_sensor.side_door_lock: lock.side_door
motion:
  kitchen:
    - binary_sensor.hallway_motion
protect:
  - entity: input_boolean.baby_asleep
    areas: [nursery]
package:
  entity: binary_sensor.package
  camera: camera.front_door
  path: /dashboard-home/cameras
  where: at the front door
schedule:
  - at: "21:30"
    say: the lights dim
  - sun: sunset
    offset: "-00:15:00"
    say: the porch light comes on
moves:
  script.good_night: good night
```

</details>

<details>
<summary><b>Good to know</b></summary>
<br>

- **It says only what it can know.** A door, lock or alarm that hasn't answered for two minutes is not called closed,
  locked or quiet. Then it is "All seems well." instead of "All is well."
- **It is no alarm system.** It speaks only while it is on a screen. Keep your smoke and leak notifications.
- **What counts as unusual:** something that was so at this hour on at most one of the last ten days, or that is on for
  much longer than it usually is. That needs seven days of history. Until then it goes by the plain rules: nobody
  home, the night for doors and locks, a danger.
- **What it takes for a door:** a cover or sensor whose type ("Show as" in its settings) is a door, window, gate or
  garage door. A person without a phone or tracker isn't counted. A wet rain or plant sensor is no leak: put one it
  takes for a leak under `exclude`.
- **What it switches:** only what a button names, only after a tap, and doors and locks only to close and lock them.
  It can also start a script or scene that you start by hand every evening, after you tap twice.
- **How far along:** a robot needs a percent sensor on its own device; heating counts from where it began to warm.
- **Screens:** phones, foldables (closed, open and sideways), tablets. On a wide one the button stands beside the sentence.
- **The history** is what your recorder keeps. Entities left out of the recorder have no habits.
- The card speaks English.
- Without HACS: copy `dist/ha-simple-status.js` to `/config/www/` and add `/local/ha-simple-status.js` as a JavaScript
  module resource.

</details>

<details>
<summary><b>Development</b></summary>
<br>

`npm ci`, then `npm test` for what it says, `npm run demo` for the card on a made-up home at four moments, and
`npm run build && pytest test_browser` for the browser tests (`pip install pytest playwright`, then
`playwright install chromium webkit`). Commit `dist` with your change.

</details>

## Help

[Open an issue](https://github.com/papptronix/ha-simple-status/issues). A picture of the card shows names in your home,
so only attach one if you're comfortable with everyone seeing it.

Found a security problem? See [SECURITY.md](SECURITY.md).

MIT License.
