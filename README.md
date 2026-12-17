<div align="center">

<img src="docs/icon.png" width="128" alt="Stage Timer icon">

# Stage Timer

**A clean, big countdown for the stage, shown fullscreen on a second monitor and controlled from your Stream Deck.**

[![Latest release](https://img.shields.io/github/v/release/Rafifditya/StageTimer?label=download&color=18c46a)](https://github.com/Rafifditya/StageTimer/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Rafifditya/StageTimer/total?color=3a7bd5)](https://github.com/Rafifditya/StageTimer/releases)
![Platforms](https://img.shields.io/badge/platform-Windows%20%7C%20macOS-555)
![Stream Deck](https://img.shields.io/badge/Stream%20Deck-plugin-ff9f1c)

[**Download**](https://github.com/Rafifditya/StageTimer/releases/latest) · [Stream Deck](#-stream-deck) · [Companion](#-bitfocus-companion) · [Button URLs](#-button-urls-http-api) · [Build](#-building-from-source)

<br>

<img src="docs/display.png" width="820" alt="Display: current time on top, countdown below">

</div>

## ✨ Features

- **Huge, readable countdown** on an extended monitor: `MM:SS` under an hour, `HH:MM:SS` above (frames optional)
- **Colours that warn the speaker**: white, then **amber** near the end (default 1:00), then **red** counting into overtime
- **Current time and date** on top, or as a big clock, or in a corner
- **Messages to the speaker** (“Wrap up”, “5 minutes left”…), **flash**, and **blackout**
- **Run sheet**: type your event's segments once, then step through them with **Next** (control panel, Stream Deck or URL); the display shows what's next
- **Auto-advance** to the next segment at 00:00, and a **chime** for the operator (never on the stage screen)
- **Operator view**: current / next segment, **ahead or behind schedule**, expected end of the event
- **Phone remote**: scan a QR code and control everything from your phone over Wi-Fi, protected by a PIN
- **Quick add** +5 / +10 / +15 / +30 / +45 / +60 min and preset times
- **Stream Deck plugin** with live keys, **Bitfocus Companion** support, or plain HTTP URLs
- Any background / text colour (chroma green for video works)
- Timer keeps running if a window is closed or refreshed; settings are remembered
- Windows installer **updates itself**; portable and Mac versions tell you when an update is out

<div align="center">
<img src="docs/display-warning.png" width="400" alt="Amber countdown with a message">
&nbsp;
<img src="docs/control.png" width="260" alt="Control panel">
</div>

## 📥 Download

Get the files from the **[latest release](https://github.com/Rafifditya/StageTimer/releases/latest)**:

| File | What it is |
|---|---|
| `Stage-Timer-Windows-Setup.exe` | **Windows**: installs to Program Files, Start menu entry, updates itself |
| `Stage-Timer-Windows-Portable.zip` | **Windows, no install**: unzip anywhere (even a USB stick) and run `Stage Timer.exe` |
| `Stage-Timer-macOS.zip` | **Mac** (Intel and Apple Silicon): unzip, drag to Applications |
| `Stage-Timer.streamDeckPlugin` | **Stream Deck plugin**: double-click to install |

<details>
<summary><b>First launch warnings (the app isn't code-signed)</b></summary>

- **Windows**: if SmartScreen says “Windows protected your PC”, click **More info → Run anyway**.
- **Mac**: right-click the app → **Open** → **Open**. If macOS says it is “damaged”, run once in Terminal:
  ```bash
  xattr -cr "/Applications/Stage Timer.app"
  ```
</details>

## 🚀 Quick start

1. Open **Stage Timer**. The control panel opens, and if a second monitor is connected, the timer goes fullscreen there.
2. Click a time (or **+5**, **+10**…) and press **Start**.
3. Choose the screen in the **Display** menu; turn things on and off in **Display settings**.

Keyboard in the control panel: `N` / `P` next / previous segment · `Space` start/pause · `R` reset · `↑`/`↓` ±1 min · `→`/`←` ±10 s · `B` blackout · `F` flash

## 📋 Run sheet

Plan the whole event once, then press **Next** between talks.

1. In the control panel, **Run sheet → Edit**, and type one segment per line, name and time:
   ```
   Opening 5:00
   Keynote 30
   Q&A 10:00
   Coffee break 15m
   Panel discussion 1:00:00
   ```
   A plain number is minutes; you can paste straight from your agenda.
2. Press **Start ▶** / **Next ▶** (or click a segment). The timer loads that segment's time, and its name appears top-left on the display.
3. The display shows **NEXT  Q&A 10:00** under the countdown (turn off with *Show “Next” on display*).
   Tick *Start timer on Next* to start counting as soon as a segment loads.

Tick **Auto-advance at 00:00** to roll into the next segment by itself (exactly on time).

On the Stream Deck, use **Run sheet: next segment** (the key shows the name of the segment it will load),
**previous segment**, or **go to segment #**.

## 🖥 Operator view

**Display → Operator view** (or control panel → *Operator view & phone remote*) opens a screen for the person running the show:
big countdown, current and next segment, what's on stage (message, blackout), quick buttons, and the run sheet with expected start times.
The bar at the top shows when the event started, the planned and expected end, and **ON TIME / 4:00 BEHIND / 2:30 AHEAD**.

<div align="center"><img src="docs/operator.png" width="760" alt="Operator view"></div>

**Chime**: in *Display settings → Timing*, tick *Chime at 00:00* and/or *Chime at amber*. It sounds on the control panel,
operator view and phone remote, never on the stage display; *Mute here* silences one screen.

## 📱 Phone remote

1. In the app menu turn on **Network → Allow control from other computers and phones**.
2. Control panel → **Operator view & phone remote**: set a **PIN**.
3. **Scan the QR code** shown there with the phone camera (same Wi-Fi). It opens the remote and unlocks it with the PIN in one go.
   Or type the address (e.g. `http://192.168.1.20:7070/remote`) and enter the PIN.
4. Start / pause, Next / Prev, add time, messages, blackout, and a chime when time is up.

The QR code contains the PIN, so only show it to your team. (The PIN is after the `#` in the link: it is never sent over the network as part of the address, and the phone hides it from the address bar.)

<div align="center"><img src="docs/remote.png" width="260" alt="Phone remote"></div>

The PIN is needed by every phone and other computer (also Companion or a Stream Deck on another PC: put it in the plugin's *PIN* field,
or add `&pin=1234` / the `X-Stage-Pin` header to URLs). This computer never needs it.

## 🎛 Stream Deck

1. Install `Stage-Timer.streamDeckPlugin` (or in the app: **Help → Install Stream Deck plugin**).
2. A **Stage Timer** category appears in the Stream Deck app. Drag actions onto keys:
   Start/pause, Start, Pause, Reset, Set time, Add time, Remove time, **Remaining time (live)**,
   Message, Clear message, Flash, Blackout, Current time, Background colour, and the run sheet's **Next** / **Previous** / **Go to segment**.
3. Keys show icons, and the live key counts down and turns amber / red.

Stage Timer must be open (installed or portable, either works). Timer on another computer? Set **Timer address**
(e.g. `http://192.168.1.20:7070`) in any Stage Timer key once, and turn on **Network → Allow control from other computers** in the app.

**Setup helper:** **Help → Stream Deck / Companion setup** shows your Stream Deck model, lets you choose what each key does, and gives you the steps and icons for each key.

<div align="center"><img src="docs/streamdeck-setup.png" width="760" alt="Stream Deck setup page"></div>

## 🔌 Bitfocus Companion

1. Companion → **Connections** → add **Generic: HTTP Requests**.
2. On each button add a press action **GET** with a URL from [Button URLs](#-button-urls-http-api).
3. *Live time on buttons (optional)*: in Companion create the custom variables `timer_remaining`, `timer_status`,
   `timer_phase`, `timer_duration`, `timer_message`. Then in Stage Timer, under **Stream Deck & Companion**, enter Companion's address
   (default port 8000: `127.0.0.1:8000`, or just `8000`). Use `$(custom:timer_remaining)` as button text.

## 🔗 Button URLs (HTTP API)

Works with Companion, BarRaider's *API Ticker* / *Web Requests* Stream Deck plugins, or anything that can open a URL.

<details>
<summary><b>All URLs</b></summary>

| Button | URL |
|---|---|
| Start / pause | `http://127.0.0.1:7070/api/toggle` |
| Start | `http://127.0.0.1:7070/api/start` |
| Pause | `http://127.0.0.1:7070/api/pause` |
| Reset (back to set duration) | `http://127.0.0.1:7070/api/reset` |
| Set 5:00 | `http://127.0.0.1:7070/api/set?time=5:00` |
| Set 10 min and start | `http://127.0.0.1:7070/api/set?m=10&start=1` |
| +1 min / −1 min | `http://127.0.0.1:7070/api/add?s=60` / `.../api/sub?s=60` |
| Show message | `http://127.0.0.1:7070/api/message?text=Wrap%20up` |
| Clear message | `http://127.0.0.1:7070/api/clearmessage` |
| Flash screen (3 s) | `http://127.0.0.1:7070/api/flash` |
| Blackout on/off | `http://127.0.0.1:7070/api/blackout` (or `?on=1` / `?on=0`) |
| Current time on/off | `http://127.0.0.1:7070/api/clock` |
| Current time top centre / big / corner | `.../api/clock?on=1&style=top` / `style=big` / `style=corner` |
| +5 / +10 / +15 / +30 / +45 / +60 min | `http://127.0.0.1:7070/api/add?m=5` … `?m=60` |
| Progress bar on / off | `http://127.0.0.1:7070/api/settings?bar=1` / `?bar=0` (off by default) |
| Always show hours on / off | `http://127.0.0.1:7070/api/settings?hours=1` / `?hours=0` (off: `MM:SS` while under an hour) |
| Run sheet: next / previous segment | `http://127.0.0.1:7070/api/next` / `.../api/prev` (add `?start=1` to start it) |
| Run sheet: go to segment 3 | `http://127.0.0.1:7070/api/cue?n=3` |
| Run sheet: replace the list | `http://127.0.0.1:7070/api/cues?list=Opening%205:00\|Keynote%2030` (segments separated by `\|`) |
| Run sheet options | `/api/settings?cuestart=1` start on Next · `?autonext=1` auto-advance at 00:00 · `?shownext=0` hide “Next” on the display |
| Chime on operator screens | `/api/settings?chimezero=1` at 00:00 · `?chimewarn=1` at amber |
| Remaining time as text | `http://127.0.0.1:7070/api/remaining` |

`/api/remaining` returns plain text like `00:04:59` — point the API Ticker plugin's
*display* action at it to show the live time on a Stream Deck key.

Time formats accepted by `time=`: `5:00`, `1:30:00`, `01:30:00:12` (HH:MM:SS:FF), `90` (seconds), `90s`, `5m`, `1h15m`.

The display shows `MM:SS` when the time is set under an hour and `HH:MM:SS` otherwise (tick *Always show hours* to keep `HH:`). To show frames (`HH:MM:SS:FF`), tick *Show frames* in the control panel or call
`/api/settings?frames=1` (`frames=0` to hide). Frame rate defaults to 25 fps: `/api/settings?fps=30`. `/api/remaining` returns `HH:MM:SS` (add `?frames=1` for frames).
`s=` is seconds, `m=` is minutes.

#### Suggested 15-key layout

Ready-made 288×288 icons are in `streamdeck-icons/`. File numbers match the key positions:

| | col 1 | col 2 | col 3 | col 4 | col 5 |
|---|---|---|---|---|---|
| **row 1** | 01 Start/Pause `/api/toggle` | 02 Reset `/api/reset` | 03 −1 min `/api/sub?s=60` | 04 +1 min `/api/add?s=60` | 05 Remaining (live) |
| **row 2** | 06 +5 `/api/add?m=5` | 07 +10 `/api/add?m=10` | 08 +15 `/api/add?m=15` | 09 +30 `/api/add?m=30` | 10 +45 `/api/add?m=45` |
| **row 3** | 11 +60 `/api/add?m=60` | 12 Wrap up `/api/message?text=Wrap%20up` | 13 Clear msg `/api/clearmessage` | 14 Flash `/api/flash` | 15 Blackout `/api/blackout` |

`x-*` files are extras (separate Start / Pause, Clock, ±10 s, Set 5/10/15/30/45/60 min).

To put an icon on a key: select the key in the Stream Deck app → click the small image
square in the settings panel → **Set from File…** → pick the PNG. Clear the key's *Title*
since the label is already in the image. Edit `tools/make-icons.js` and run
`npm run icons` to change colours, labels or add more (macOS).

#### Other settings

`/api/settings?warn=1:00` — turn amber at 1 minute left  
`/api/settings?overtime=0` — stop at 00:00 instead of counting up `+00:12` in red  
`/api/settings?bg=00b140` — background colour (hex, without `#`; e.g. `000000` black, `00b140` chroma green)  
`/api/settings?fg=ffffff` — text colour  
`/api/settings?clock24=0&clockseconds=0` — current time as 2:05 PM instead of 14:05:09  
`/api/settings?title=Session%201` — small title in the top-left of the display
</details>

## 🌐 Single HTML file (no app)

Open [`dist/Stage-Timer.html`](dist/Stage-Timer.html) in Chrome / Edge / Firefox → **Open display window** → drag it to
the second screen → press **F**. Control it with the Stream Deck **Hotkey** action:

| Key | Action | Key | Action |
|---|---|---|---|
| Space | Start / pause | 1 – 5 | Set 5 / 10 / 15 / 30 / 60 min |
| R | Reset | 0 | Set 00:00 |
| ↑ / ↓ | ±1 min | M / X | “Wrap up” message / clear |
| → / ← | ±10 s | L | Flash |
| B | Blackout | C | Clock |
| N | Next segment | P | Previous segment |

Hotkeys go to the focused window, so click the display once and leave it focused.

## 🛠 Building from source

```bash
npm install
npm run app        # run the desktop app
npm start          # or just the server: http://127.0.0.1:7070/control and /display
npm run release    # build everything into release/ (macOS: Mac app, Windows installer + portable, plugin)
```

<details>
<summary><b>More build commands and releasing</b></summary>

```bash
npm run html       # -> dist/Stage-Timer.html
npm run plugin     # -> dist/Stage-Timer.streamDeckPlugin
npm run dist:mac   # -> dist/mac-universal/Stage Timer.app
npm run dist:win   # -> dist/Stage-Timer-Windows-Setup.exe
npm run icon       # build/icon.svg -> build/icon.png (app, installer and plugin icon)
npm run icons      # Stream Deck key icons in streamdeck-icons/
npx electron tools/screenshots.js   # README screenshots in docs/
```

Releasing: bump `version` in `package.json`, then

```bash
npm run release
gh release create vX.Y.Z release/Stage-Timer-macOS.zip release/Stage-Timer-Windows-Setup.exe release/Stage-Timer-Windows-Portable.zip release/Stage-Timer.streamDeckPlugin
git add update/latest.yml && git commit -m "Update feed X.Y.Z" && git push   # only after the release is up
```

The Windows updater reads `update/latest.yml` from `main`, which points at the new installer.

Server options: `PORT=8080 npm start`; `HOST=0.0.0.0 npm start` lets other computers on the network show or control the timer.
</details>

---

<div align="center"><sub>Made for people who run stages, churches, conferences and live streams.</sub></div>
