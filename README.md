<img src="docs/banner.png" alt="Simple Status" width="100%">

[![Release](https://img.shields.io/github/v/release/papptronix/ha-simple-status?color=c8922a&label=release)](https://github.com/papptronix/ha-simple-status/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/papptronix/ha-simple-status/total?color=c8922a)](https://github.com/papptronix/ha-simple-status/releases)
[![Home Assistant](https://img.shields.io/badge/Home%20Assistant-2026.2%2B-41BDF5?logo=homeassistant&logoColor=white)](https://www.home-assistant.io/)
[![HACS](https://img.shields.io/badge/HACS-Default-41BDF5?logo=homeassistantcommunitystore&logoColor=white)](https://my.home-assistant.io/redirect/hacs_repository/?owner=papptronix&repository=ha-simple-status&category=plugin)
[![License: MIT](https://img.shields.io/github/license/papptronix/ha-simple-status?color=c8922a)](LICENSE)

[![Tests](https://github.com/papptronix/ha-simple-status/actions/workflows/tests.yml/badge.svg)](https://github.com/papptronix/ha-simple-status/actions/workflows/tests.yml)
[![HACS validation](https://github.com/papptronix/ha-simple-status/actions/workflows/hacs.yml/badge.svg)](https://github.com/papptronix/ha-simple-status/actions/workflows/hacs.yml)
[![CodeQL](https://github.com/papptronix/ha-simple-status/actions/workflows/codeql.yml/badge.svg)](https://github.com/papptronix/ha-simple-status/actions/workflows/codeql.yml)

**Your whole home in one sentence, with one button.** It is this simple because so much goes into it. The card reads every lock,
door, window, light, leak sensor, smoke alarm, thermostat, TV, speaker and robot you have, who is home, who came by and what was
delivered, and it knows from your last ten days what is usual at this hour. What needs you becomes the sentence. When nothing
does, it says "All is well.", and a tap on the small ⌄ shows everything behind those three words.

<p align="center"><img src="docs/hero.gif" alt="Simple Status in use: “The back door is still unlocked, and the garage lights are still on.” The button “Lock up, lights off” is tapped twice, and it says “All is well.” Then “68° → 70°” is touched, the button turns into minus and plus, and the thermostat goes to 72°" width="800"></p>

<p align="center"><img src="docs/checked.png" alt="What one sentence holds, on three phones. Left: “All is well.” and one grey line, with a gold ring around the small ⌄ at its end. Middle: the same screen after a tap on it: the TV is on in the living room, lights are on in 4 rooms, everyone home, 70°, 3 doors locked, 11 doors and windows closed, 6 leak sensors dry, 5 alarms quiet, nothing on that is usually off, the lights dim at 9:30. Right: bedtime, “The back door is still unlocked, and the garage lights are still on.”, and under it, opened: locked and off at this hour on 10 of the last 10 nights; in gold, 2 of 3 doors locked, and hall washing machine not answering" width="800"></p>

<p align="center"><sub><b>Left:</b> what you see. <b>Middle:</b> one tap on ⌄, and everything that went into it. <b>Right:</b> bedtime with two loose ends: why they count, and in gold what is not as it should be.</sub></p>

## Why Simple Status

- 🏠 **One sentence.** "The back door is still unlocked." No rows of tiles to read through.
- 🔎 **Everything is in it.** Ten sensors or a hundred, it stays one sentence. Tap the small ⌄ for all that was checked, in a few lines: what is fine, what isn't (in gold), and what doesn't answer and so can't be known.
- 👆 **One button.** It names what it will do, asks again before it locks or closes, then tells you whether it worked.
- ✍️ **Every word is a control.** Touch "TV", "5 rooms" or "70°" and the button becomes Pause, Turn all off, or − and +.
- 📊 **It knows what's normal.** It learns from your home's last ten days, so your usual evening is never news.
- 🤔 **"Why didn't it?"** A light that should have come on and didn't: tap ⌄ and read the reason. "Office lights stayed off: Guest mode was on."
- 🕰️ **It knows what you do about now.** The coffee maker at 6:45, the radio, "good night": offered when it is time, one quiet button.
- 🎨 **Four looks.** One line, Pages, One thing, Margin: the same home, said in the form you like. Pick one in the card's settings.
- 🕘 **Your day under a finger.** Slide sideways: who came by, when the package came, which lights were on last Friday at three. Whatever happened there becomes the sentence.
- 🚪 **Nobody home? It becomes your trip.** "All quiet", or "2 visits, a package" with their pictures, from when you left until now.
- 🚨 **Danger first.** Smoke, gas, carbon monoxide and water take over the whole screen.
- 📱 **Fits every screen.** Phones, foldables (closed, open or sideways) and wall tablets. On a page of its own the page is the card: no frame, just the words.
- ⚡ **Nothing to set up.** It reads the doors, locks, lights, sensors, TVs and people you already have.
- 📲 **On your Lock Screen too.** The same sentence as a sensor, for a widget, a notification or a voice.
- 🔒 **Private.** It runs in your browser, or inside your Home Assistant, and talks to nothing else.

<p align="center"><img src="docs/screens.png" alt="Simple Status on three phones: a calm evening with “68° → 70°” touched and the thermostat's minus and plus in the button's place; bedtime, “The back door is still unlocked, and the garage lights are still on”, with one button, “Lock up, lights off”; and water at the kitchen sink on red, with “Shut off the water”" width="800"></p>

<p align="center"><img src="docs/away.png" alt="Simple Status while nobody is home, on three phones: “All quiet.” on a quiet morning; “2 visits, a package.”, the picture of the last visit, and all three of them on the line at the foot; and the same with the back door left unlocked: the sentence says so, the picture stays, and the button to lock it stands under it" width="800"></p>

<p align="center"><img src="docs/foldable.png" alt="Simple Status on a foldable phone. Open on its side: the sentence on the left, and on the right “Back door unlocked since 9:30” with the buttons Lock and Snooze. Closed: nobody home, “2 visits, a package.”, and the picture of a driver leaving a box" width="800"></p>

## Four looks

<p align="center"><img src="docs/looks.png" alt="The same moment in the four looks, on four phones: One line, with the sentence “2 visits, a package.”, one grey line under it and the picture; Pages, with the same and three small dots at the foot; One thing, with a large picture of a driver and the words “Driver leaving a box.” under it; and Margin, with the hours of the visits down the right edge" width="900"></p>

What the card knows and says is the same in all of them. Choose under **Look** in the card's settings, or with `look:`.

| Look | What you see | What a finger does |
|---|---|---|
| **One line** (the default) | A sentence, one grey line with the most useful facts, and one thing under it: a button, a picture, or nothing. At the foot a dot with a bit of line that fades away: now, and a hint that the page slides. While you are out and something happened, the whole line, with its pictures | Slide sideways anywhere for the day; the gold full stop becomes its dot. Flick the picture up to put it away |
| **Pages** | The sentence, and a small dot for each thing that happened | Swipe right for the thing before, left to come back. Slide along the dots for the day. Flick the picture up to put it away |
| **One thing** | Large words, a picture or a button, in the middle | Flick a picture to the side: the next one is behind it. Drag the dot at the foot for the day |
| **Margin** | The hours of the day down the right edge | Slide a thumb along the edge; draw it inwards to go slower. The six days before today are at its top |

The picture of a package at the door can be put away like that too: the line still says it is there, and the next package
brings a new picture.

The flick upwards works where the card has a page of its own. Among other cards a finger going up scrolls, so there **Clear**
stands under the picture instead. It is always behind the ⌄ too.

## How it works

The card looks at what your doors, locks, lights, sensors, TVs and people are doing now, and at the same hour on the last
ten days. Something that was so on at most one of those days, or that is on for much longer than it usually is, becomes
the sentence. So do an open door in the middle of the night, anything left on in an empty house, a house that gets cold
though the heating is on, and any danger. All the words are built from fixed rules, with no AI and no cloud: the same home always gives the same sentence.

The card speaks only while it is on a screen. With [the app](#the-sentence-as-a-sensor) the same sentence is also a sensor
that is always up to date. Neither is an alarm system: keep your smoke and leak notifications.

## Install (about 2 minutes)

1. **Get it.** [![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=papptronix&repository=ha-simple-status&category=plugin)
   then **Download**. By hand: open HACS (Settings → Marketplace in Home Assistant 2026.11 and later), search for
   **Simple Status** and download it. It is in the HACS default list: no custom repository needed.
2. **Reload the page**, so your browser loads the card.
3. **Add the card.** Edit a dashboard → **Add card** → **Simple Status**. It is made to have a page of its own: turn on
   **This card has a page of its own**, and the frame goes.
4. **Done.** It works best when lights, sensors and doors are in their areas, and people have a phone or tracker in Home
   Assistant. What is usual in your home shows after seven days of history; if your Home Assistant has that already, right away.

---

## Using it

### The sentence and its words

The grey line under the sentence says what is on, who came by today (in the morning also: last night) and how warm it is; while
nobody is home, since when you are out, how many rooms are lit, or what the camera saw last. (In Pages and Margin a small line over
the sentence does.) The small ⌄ at its end opens what was checked: tap it, or a calm sentence. The same ⌄ closes it.

Who came by is a word for each kind: in "2 visits, 3 packages today", **3 packages** shows the last of them with its picture, and **1 of 3**
behind its hour leads to the one before it. (In One line.)

The sentence says what needs you, and the few words under it for how long. That it is unusual for your home, and how sure
that is, is under what was checked: "Locked and off at this hour on 10 of the last 10 nights."

Golden words need you. Dark words are what is going on. Touch either and the button becomes that thing's own:

| Touch | The button becomes |
|---|---|
| A door or lock | Lock or Close, and **Snooze** |
| Lights | Turn off, or **Turn all off** for several rooms |
| A TV or music | What it can do: Pause, Play, Turn off |
| The temperature | − and + |
| Your bed | − and +, and **Turn off** at the end of its line |
| A robot vacuum | Pause, and Send home |
| A package | Its picture, and the page you choose |

Touch the word again, or wait a minute, to go back. A thermostat in Auto (heat/cool) has two targets: − and + move the
one it is working on, or the nearer one while it rests, and the line above them says which: "heat to 68°".

A heated or cooled bed is said while it is on, and only then: "Your bed is at 88°", or "cooling" while it only moves
air. "Your" on the screen of the person whose name it carries, "Sam’s" on everyone else's; with two on, "Your bed is at
88°, Sam’s at 84°". − and + move its degrees, or its air in the bed's own steps. It is found by itself: a BedJet, an
Eight Sleep, a sleepme, or any climate entity called a bed, a mattress pad or a blanket. It is never taken for the
house's thermostat, and never called a loose end.

<p align="center"><img src="docs/timely.png" alt="Simple Status on three phones: late evening, “All is well.” and “Bed at 88°, bedroom lit”; the bed touched, “Your bed, warming since 10:45” with Turn off at the end of the line and minus, 88°, plus under it; and a weekday morning with one button, “Coffee maker”" width="800"></p>

A room with its lights on is a word of its own: "the bedroom and the garage" are two, and behind "3 rooms" each name in
the line over **Turn all off** is one. So is a door, lock or sensor that does not answer, a low battery and a camera
that is offline: touched, each says what is known of it, and its name then opens its own page in Home Assistant.

A room whose power may be gone is the sentence too: "The garage may have lost power.", and under it "3 things there
stopped answering at 6:40 PM". It is said when three devices or more in one room fall silent within twenty minutes, by two
integrations or more, and at least two of them are no lamps: a switch on the wall, or one integration that broke, is not
that. Three rooms at once is "Much of the house is not answering.", since that may as well be the network. Touch the room
for the names; **Snooze** lets it be. Any other device that has not answered for half an hour is named only under
what was checked: "Not answering: Bedroom fan". Give a thing that is meant to be off at times a label, and name that label
in `may_be_offline`: then it is never said.

### Why didn't it?

You walk into the office and it stays dark. Tap the small ⌄: the list begins with what did **not** happen, and why.

<p align="center"><img src="docs/why.png" alt="Why something did not happen, on three phones. Left: “All is well.”, opened: in gold “Living room lights are usually on by now: the automation is switched off”, and “Office lights stayed off: Guest mode was on”. Middle: “Office lights” touched: “Office lights on motion automation stopped at 7:37 PM”, and the button “Turn the office lights on”. Right: bedtime with two loose ends, opened: in gold “Garage lights stayed on: Garage motion is not answering”, and “Back door stayed unlocked: Movie night was on”" width="800"></p>

It is told for three things:

- **Just now:** lights, switches and TVs that an automation or script set out to turn on in the last ten minutes and didn't.
  (By day not a lamp that only waits for the evening.)
- **By now:** lights that are on at this hour on nine of ten days and have not been on today. The reason is that of the
  automation which turned them on, at about that hour, on the days before.
- **Left on, unlocked or open:** why the automation that turns it off, locks it or closes it did not.

The reason is the condition that stopped it, in plain words: "Guest mode was on", "Den brightness was 140 lx, not under 50 lx",
"the automation runs only from 10 PM to 6 AM", "House mode was Evening, not Night". Gold means that something failed: the
automation stopped with an error or is switched off, its sensor doesn't answer, or the light didn't.

Touch the line for the automation behind it, by name, and a button that turns the lights on by hand. Touch the name to open it.

It works with automations made in the editor, in YAML and from blueprints, with scripts, scenes, devices, areas, floors and
labels. There is nothing to set up. A reason it can't read, such as a long template of your own, is left out and never guessed: give that
condition a name in the editor (**Rename**), and the name is told. An automation that was never set off stopped at nothing; that
is said only where you would miss it: "the automation has not run today". And Home Assistant tells administrators only what
became of an automation: other people see what is missing, without the reason.

### The day

In One line, slide a finger sideways anywhere on the page: the day comes up at its foot, and its dot goes from now as your
finger goes. In Pages, slide along the dots. A finger that only rests on the page changes nothing. (In Margin the day is the
right edge, and what follows about its form is different there.)

The line is **thick** while someone was home, **thin** while nobody was, and **amber** where something was left too long: exactly
where the card said so. The small rings ahead are what comes next. Behind now, **who came by has a face**: the
picture of each visit and each package in a circle, at its hour; what has no picture (a TV that was on, a door) is a dot. It runs from 6 AM to 6 AM; in the morning it begins at 6 PM the evening before, so the
night is on it.

**Hold at its left end and it turns back a day**, and another for as long as you hold: last Friday at three is a second and a
half away. It goes as far back as your history (ten days, or what your recorder keeps). The right end brings you forward again.

The hour follows your finger, and what your finger comes to becomes the sentence:

- **Something that happened** is told in full, with its picture if there is one: "Driver leaving a box.", "Someone rang.",
  "The TV was on in the den for 25 min, until 3:40." What your camera app wrote about the picture is the sentence, or the
  line under it; the picture itself stays clear. Touch it to open the recording.
- **One dot can hold several things.** All of them are in the sentence, the small ones too: "A visit, music in the kitchen, TV
  in the den 2 times." Each has its own line and picture as your finger goes over the dot.
- **Between dots** it is what the card would have said then, told in the past ("The back door was still unlocked."), or on a trip what had happened by then: "By 11:25 AM", "Someone walking a dog past at 10:24."
- **Ahead of now** it is what is set to happen, or something you usually do later, which you can start early.

The ring under your finger goes where you go and eases onto each thing. What it finds stays until you are well past it or reach
the next one, and for a minute after you let go.

**Back to now** takes no aim. While you look at something that has happened, a visit, a package, an hour, the line ends at now:
slide all the way to the right and you are back. (A slide that sets out from now still goes on to what comes next.) Now is a
small bright point there, and draws the dot in when it comes near. Or tap: in One line anywhere that is no button, in Pages the last dot, in One thing and Margin **Back**.

In the Home Assistant app on a phone you feel one firm tick for each thing you pass, so a tick always means that something is there, and two beats as you come
back to now or fly past it, however fast. A finger on the line moves only the line: the page behind it holds still.

**Where things stand close together, hold still for a moment and the line stretches**, as a film does when you trim it on a
phone: a few hours of the day fill it, what you hold stays under your finger, and a small move is a few minutes. A word you tap
("3 packages", "TV in the den") opens it that way by itself, so what you read about is always to be seen on the line. Move off its
end, or go back to now, and the line is whole again. Where there is nothing to tell apart, it stays as it is.

What you do by hand at about the same time on most days is learned: a script or scene you start, and a switch, a light, a
fan, a speaker or a blind you switch on yourself (in the app or on a dashboard; what an automation does is not yours).
Around its time it is offered as the button, and starts on a second tap; with the first tap **Not tonight** (by
day: **Not today**) stands beside it and puts it away. Each screen offers its own person's habits: what somebody else switches on every night is
not offered on yours.

With Best Nest Camera the faces are its recordings of the day, without the
street, the cameras indoors and your own coming and going: for visits while you are home, turn on **Record also while
someone is home** for the outside cameras in its options.

<p align="center"><img src="docs/visits.png" alt="Simple Status at home in the evening, on three phones: “All is well.” and under it “TV on, 3 rooms lit, 4 visits today, 70°”; a finger slid to 6:34 PM, “Someone rang”, “Neighbour with a watering can” and the picture, with the day's visits as small round pictures on the line; and to 2:12 PM, when nobody was home, “Gardener raking by the fence”" width="800"></p>

### A package at the door

With a package sensor under `package`, its picture stands under a calm sentence for as long as the package lies there; touch
it and the page you chose opens. The line keeps every delivery of the day, also those that came while you were home: who
brought it, with their picture where your cameras have one (Best Nest Camera), else the package itself. The household is
usually left out of who came by, by the doors that open. A courier is not, also when you open the door a minute after them.
A sensor whose attributes say when the newest package was seen (`seen_at`) and what it is (`what`) is told in those words,
and one more beside the first is a delivery of its own.

<p align="center"><img src="docs/package.png" alt="A package at the door in the evening, on three phones: “All is well.” over the picture of a box by the door; a finger slid to 8:55 PM, “Two brown boxes by the door” and the driver who brought them; and the first again in the look One thing" width="800"></p>

### While nobody is home

Five minutes after the last one leaves, the card tells the trip: since when you are out, and what happened. The line runs from when you left until now, with a small picture for everyone who came by or rang, a
package, and any door that opened, and a dot for the small things. What is new since you last looked is larger. Slide along it, or touch one.

- **Someone who came in** is one thing with a length: a door into the house that opens and movement inside in the ten minutes
  after it. "Someone came in for 2 h.", with the picture of whoever was seen at the door just before; while it lasts,
  "Someone is inside, since 10:02." A home without motion sensors is told that a door opened.
- **Every package**, not only the first: from what the camera wrote ("Driver leaving a box"), from your package sensor, and with
  Best Nest Camera 0.14 also one that nobody was seen bringing: "A large box by the pillar.", with the two times it came between.
- **Movement inside**, but not a robot at work, nor in a room that moved on three or more of the days the house stood empty
  and on at least half of them: a pet's room is said once, under what was checked.
- **What switched by itself**: a TV or music that started, lights that came on or went off. What an automation, a script or
  a scene did is left out, and so is what you did from the Home Assistant app.
- **A leak or an alarm** that came and went, and the hours Home Assistant itself was not running, when that began within the days that are read.

A door left unlocked, lights left on or a house that gets cold still comes first: that is the sentence. In One line it does not
push away who came by: the newest picture stands under it with its hour, the button that puts things right is there too, and
all of the trip is on the line at the foot, to touch or to slide along. A danger has the screen to itself. A flick (or **Clear**) puts away what you have
seen: the sentence then tells only what is new ("All quiet."), and the line keeps the rest as small dots that are still told
when touched. With the two helpers under `store`, what is cleared or closed on one device is so on all of them, and for the
sensor; without them, on that device alone. Back home, the sentence is about now again, and what happened stays for an hour, longer after a longer trip (about
seven hours after a week away), or until you put it away. A trip longer than the history (ten days, or what your recorder
keeps) is told from where the history begins: "Out 10+ days".

It takes this from your cameras and doorbells that can tell a person: event entities (Nest, Ring and others) or person sensors
(UniFi Protect, Frigate, Reolink and others). Pictures and captions come with
[Best Nest Camera](https://github.com/papptronix/ha-best-nest-camera), found by itself, or with a sensor of your own under
`timeline`. Its attribute `entries` is a list like this:

```yaml
entries:
  - t: 1770835260          # when, in seconds
    k: [person]            # person, ring or package
    n: Front door          # which camera
    c: Driver leaving a box
    picture: /local/front-door-1241.jpg
    path: /dashboard-home/cameras
```

### Teach it

When it brings up something that is fine, touch its name and tell it:

| Tap | What happens |
|---|---|
| **Snooze until 6 AM** | Quiet until morning (by day **Snooze until 5 PM**) |
| **Always snooze at night** | A second button, offered right after for a few seconds. Not brought up again at this time of day, while someone is home |

To take it back, open what was checked (⌄), then the thing, then **End snooze**.

## The sentence as a sensor

For a widget on your phone, a notification or a voice, the sentence has to be there when no dashboard is open. The
**Simple Status app** runs the same card without a screen, inside your Home Assistant, and writes what it says into
one sensor, `sensor.simple_status`. It only reads your home: it never calls a service, so it cannot switch, lock or
open anything.

| | |
|---|---|
| State | The sentence: "All is well.", "The back door is still unlocked.", "2 visits, a package." |
| `tone` | `calm`, `note` (something is left open or on) or `alarm` (smoke, gas, carbon monoxide, water) |
| `people` | Who is home: "Everyone home", "Out since 2:05" |
| `detail` | More about it: how the house stands, or why this is worth a word |
| `next` | What comes next, by your schedule or your habits: "The lights dim at 9:30" |

The sentence carries no "for 20 min", so it changes when your home does and not with every minute.

### Install the app (about 1 minute)

It needs Home Assistant OS or a Supervised install: that is where apps (called add-ons until 2026) run.

1. [![Add the repository](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fpapptronix%2Fha-simple-status)
   By hand: **Settings → Apps → App store → ⋮ → Repositories**, add `https://github.com/papptronix/ha-simple-status`.
2. Open **Simple Status** in the store, **Install**, then **Start**. Turn on **Start on boot** and **Watchdog**.
3. Done. It finds the card on your dashboards and uses that card's options, so the sensor says what the card says.
   With cards on several dashboards, name the one to follow under the app's **Configuration** (`dashboard: home`).

### On an iPhone

In lists the sensor is called **Simple Status now**. The plain "Simple Status" beside it is the update entry that HACS
makes for the card: it only ever says Off or On.

In the Home Assistant app's widgets (touch and hold the Home Screen or the Lock Screen, then add a widget, **Home Assistant**):

- **Home Screen:** the **Sensors** widget in its **medium** size, with **Simple Status now** as its only entry. A tile
  keeps each line on one line: alone in a medium widget the sentence has the whole width, in a small one it is cut
  after about 16 letters. A tap opens the sensor in the app. A tile in a **Custom** widget can open the card's page instead.
- **Lock Screen:** the **Details** widget, source **Template** (administrators only), with these three lines. The
  `or '?'` matters: when one of the three comes back empty the app shows a sample reading instead of yours, and `?`
  is its word for "no line".

  ```jinja
  {{ states('sensor.simple_status') }}
  {{ state_attr('sensor.simple_status', 'people') or '?' }}
  {{ state_attr('sensor.simple_status', 'detail') or '?' }}
  ```

  With source **Entity** it shows the name and the sentence.

On Android, the Home Assistant app's **Entity state** and **Template** widgets take the same sensor.

iOS refreshes a widget when it likes, about every 15 minutes at best. To have it follow the sentence, let Home Assistant
ask the phone for a refresh when the sentence changes:

```yaml
alias: "Simple Status: refresh the widgets"
mode: restart
triggers:
  - trigger: state
    entity_id: sensor.simple_status
conditions:
  - condition: template
    value_template: "{{ trigger.from_state is none or trigger.from_state.state != trigger.to_state.state }}"
actions:
  - delay: 3
  - action: notify.mobile_app_your_iphone
    data:
      message: update_widgets
```

When the app stops, the sensor becomes `unavailable`: a sentence that nobody keeps true does not stay on your phone.

## Options

None are needed. The first ten are in the card's editor.

| Option | What it does |
|---|---|
| `look` | `one-line`, `pages`, `one-thing` or `margin`. Without it: `one-line` (see [Four looks](#four-looks)) |
| `theme` | `auto` follows Home Assistant, `paper` is light, `night` is dark |
| `height` | The card's height, such as `600px` |
| `wide` | `true` for a page where this card is alone. It has the whole width, where Home Assistant keeps a section to 500 pixels, and no frame: the page takes the card's colour, light by day, dark by night, red in danger. A page with a background of its own keeps it, and the card its frame |
| `exclude` | Entities to leave out. `*` stands for anything: `camera.*_snapshot` |
| `may_be_offline` | Labels (their ids) of things that are never news when they don't answer |
| `water_valve` | Your main water valve, offered when there is a leak |
| `low_battery` | Mention a battery at or under this percent. Without it: 15 |
| `learn_moves` | `false` stops it from suggesting what you start or switch on by hand at about the same time every day |
| `beds` | More beds than it finds by itself: climate entities. `false`: none is a bed |
| `store` | Two text helpers, 255 characters long, that keep what you taught it, and what you cleared or closed, for every device |
| `night` | The hours when an open door is worth a word by itself: `[0, 6]` |
| `locks`, `covers` | For a sensor that only sees a door: the lock or cover that moves it |
| `motion` | More motion sensors for an area, by its name or id |
| `protect` | While an entity is on, nothing in these areas (names or ids) is switched: a sleeping baby |
| `package` | A sensor for a parcel at the door, a camera that shows it while it lies there, and a page to open |
| `timeline` | A sensor that lists what your cameras saw, with pictures. Best Nest Camera's is found by itself |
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

## Good to know

- **It says only what it can know.** A door, lock or alarm that hasn't answered for two minutes is not called closed,
  locked or quiet. Then it is "All seems well." instead of "All is well." The same while Home Assistant is still
  starting, when everything it watches falls silent at once, and until your home's history has been read.
- **Without a connection** the screen stays as it stood, in faded ink: "Not connected · last heard 10:50 PM". When
  the connection is back, or the phone wakes, it reads your home again before it says anything new.
- **What a silent thing last said still counts** when it is watched for safety. Smoke or water whose sensor then went
  silent stays on red, with its button, until the sensor answers clear or you tap **It's handled** (and for as long as
  the ten days that are read still hold what it last said). A door or lock is
  said as what it was: "The front door was unlocked when it stopped answering at 11:31 PM." A light, TV, speaker or
  robot that stops answering just leaves the sentence: it was most likely switched off. (After half an hour it is named
  under what was checked, and several in one room at once are the sentence.)
- **What switched by itself** is what nobody asked Home Assistant for: a switch on the wall, a remote, the thing's
  own app or timer, a TV woken by its streaming box. The logbook is asked whose doing each change was, once, in a
  question of half a minute; a logbook that cannot be read tells nothing. A TV and the speaker under it are one, a
  blink under a minute is nothing, and a thing that switches by itself more than three times, on three or more days,
  is said once, under what was checked. What an automation switches more than ten seconds before the thing answers (a long fade, a slow TV)
  can be taken for the thing's own.
- **It is no alarm system.** The card speaks only while it is on a screen, and a widget shows the sensor when the
  phone decides to refresh it. Keep your smoke and leak notifications.
- **What counts as unusual:** something that was so at this hour on at most one of the last ten days, or that is on for
  much longer than it usually is. That needs seven days of history. Until then it goes by the plain rules: nobody
  home, the night for doors and locks, a danger. A lamp you add later goes with the other lights until it is a week old.
- **Open every night:** a window or door that only a sensor sees, open at this hour on at least seven of the last ten
  nights, is said quietly under "All is well.": "The bedroom window is open, as usual at this hour." The same in an
  empty house, when it was left open and stood open on the earlier days nobody was home. A lock, a garage door or a
  gate is always said.
- **What it takes for a door:** a cover or sensor whose type ("Show as" in its settings) is a door, window, gate or
  garage door. A door sensor named after an appliance or a piece of furniture (the fridge, the dishwasher, a
  cabinet, the mailbox) is no door of the house: it is only said when it is open much longer than it usually is.
  A person without a phone or tracker isn't counted. A wet rain or plant sensor is no leak: put one it
  takes for a leak under `exclude`.
- **What it switches:** only what a button names, only after a tap, and doors and locks only to close and lock them.
  It can also start what you start or switch on by hand at about the same time on most days (a script, a scene, a
  switch, a light, a fan, a speaker, a blind), after you tap twice. Never a lock, a garage door, a gate, a door or
  window that moves, or the main water valve; nothing in a room that is guarded just now; nothing that is on already.
  A bed is only ever stepped or switched off, never on.
- **While it works** the button says so: "Locking…", "Turning off…". All of a fix goes out at once, and what happened
  is read from your home, not from the call: "Back door did not lock.", "The thermostat stayed at 70°." A thing that
  never answers gives the button back after 12 to 45 seconds.
- **A cold house:** under 50 °F (10 °C), well under what the thermostat is set to, and not getting warmer. "It’s only 39°
  inside." One that is meant to be cold is let off with **Snooze**, or left out under `exclude`.
- **How far along:** a robot needs a percent sensor on its own device; heating counts from where it began to warm.
- **Screens:** phones, foldables (closed, open and sideways), tablets. On a wide one the button or the picture stands beside the sentence.
- **The history** is what your recorder keeps. Entities left out of the recorder have no habits. A history that
  could not be read is asked again by itself, and **Read it again** under what was checked asks at once.
- The card speaks English.
- Without HACS: copy `dist/ha-simple-status.js` to `/config/www/` and add `/local/ha-simple-status.js` as a JavaScript
  module resource.

## Privacy

Everything happens in your browser, with your own Home Assistant. Nothing is sent anywhere else. What you teach the card
is kept in that browser, or in two text helpers of your own if you name them under `store`. The app runs inside your
Home Assistant and talks only to it; what it writes is the one sensor.

## Development

`npm ci`, then `npm test` for what it says, `npm run demo` for the card on a made-up home at its moments, and
`npm run build && pytest test_browser` for the browser tests (`pip install pytest playwright pillow`, then
`playwright install chromium webkit`). The app is `app/` (the card on a stand-in for a page, and the line to Home
Assistant) built into `simple_status/status.mjs`; `HA_URL=… HA_TOKEN=… node simple_status/status.mjs --dry` runs it by
hand and writes nothing. Commit `dist` and `simple_status` with your change.

## Help

[Open an issue](https://github.com/papptronix/ha-simple-status/issues). A picture of the card shows names in your home,
so only attach one if you're comfortable with everyone seeing it. Found a security problem? See [SECURITY.md](SECURITY.md).

## Licence

MIT
