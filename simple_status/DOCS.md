# Simple Status: the sentence as a sensor

This app runs the Simple Status card without a screen, inside your Home Assistant, and writes what it says into one
sensor: `sensor.simple_status`. Put that sensor in a widget on your phone, in a notification, or let a voice read it.

It only reads your home. It never calls a service, so it cannot switch, lock or open anything.

## Setting it up

1. **Start** the app, and turn on **Start on boot** and **Watchdog**.
2. That is all. It finds the Simple Status card on your dashboards and uses that card's options, so the sensor says
   what the card says. Without a card on any dashboard it reads your home with the card's defaults.

**Dashboard** (optional): the address of the dashboard whose card to follow, such as `home`, when more than one
dashboard has a Simple Status card. Left empty, the first card found is followed.

## The sensor

| | |
|---|---|
| State | The sentence: "All is well.", "The back door is still unlocked.", "2 visits, a package." |
| `tone` | `calm`, `note` (something is left open or on) or `alarm` (smoke, gas, carbon monoxide, water) |
| `people` | Who is home: "Everyone home", "Out since 2:05" |
| `detail` | What stands under the sentence: what was checked, or why this is worth a word |
| `next` | What comes next, by your schedule or your habits: "The lights dim at 9:30" |

The sentence carries no "for 20 min": it changes when your home does, not with every minute.

In lists it is called **Simple Status now**. The plain "Simple Status" beside it is the update entry that HACS makes
for the card, and only says Off or On.

When the app stops, the sensor becomes `unavailable`: a sentence nobody keeps true does not stay.

Which widget of the iPhone app holds a whole sentence, the lines for the Lock Screen, and how to keep a widget
fresh, is in the
[README](https://github.com/papptronix/ha-simple-status#the-sentence-as-a-sensor).
