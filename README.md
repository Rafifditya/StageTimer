# Stage Timer

A countdown timer you show fullscreen on an extended monitor and control from a Stream Deck.
Three ways to use it:

| Version | File | Stream Deck control | Install |
|---|---|---|---|
| **Desktop app** (recommended) | `Stage-Timer-macOS.zip` (Mac) · `Stage-Timer-Windows-Setup.exe` (Windows) | Our Stream Deck plugin, Companion, or URLs | Mac: unzip · Windows: installer |
| **Single HTML file** | [`dist/Stage-Timer.html`](dist/Stage-Timer.html) in this repo | Hotkeys (timer window must have focus) | none — open in Chrome/Edge/Firefox |
| Node server (dev) | `npm start` | URLs | Node.js |

## Desktop app

Download from the [latest release](https://github.com/Rafifditya/StageTimer/releases/latest).

- **Windows:** run `Stage-Timer-Windows-Setup.exe`. If SmartScreen says "Windows protected your PC",
  click *More info → Run anyway* (the app isn't code-signed). It installs into *Program Files*, adds *Stage Timer*
  to the Start menu and desktop, and can be removed from *Settings → Apps*.
- **Mac:** double-click `Stage-Timer-macOS.zip` to unzip, drag *Stage Timer* to Applications. First launch: right-click the app → *Open* → *Open*
  (the app isn't notarized). If macOS says it is "damaged", run `xattr -cr "/Applications/Stage Timer.app"` once.

The control window opens; if an extended monitor is connected the display goes fullscreen on it
automatically. **Display** menu: choose which screen shows the timer, toggle fullscreen, close it.
Stream Deck URLs are the same as below (`http://127.0.0.1:7070/api/...`). Only one copy can run at a
time — close `npm start` first if you use it.

**Updates.** Windows: the app checks GitHub releases on start, downloads a new version in the background and asks
to restart (or installs it when you close the app). Mac: the app says when a new version is out and opens the
download page (self-updating needs a paid Apple signing certificate). Either: *Help → Check for updates*.

## Single HTML file

Open `dist/Stage-Timer.html` → click **Open display window** (allow pop-ups if asked) → drag that window to the
extended monitor → press **F** for fullscreen. In the Stream Deck app use the built-in **Hotkey** action:

| Key | Action | Key | Action |
|---|---|---|---|
| Space | Start / pause | 1 / 2 / 3 / 4 / 5 | Set 5 / 10 / 15 / 30 / 60 min |
| R | Reset | 0 | Set 00:00:00 |
| ↑ / ↓ | ±1 min | M / X | "Wrap up" message / clear |
| → / ← | ±10 s | L | Flash |
| B | Blackout | C | Clock |

Hotkeys go to whichever window is focused — click the display (or the control window) once and leave it focused.
Settings are kept in the browser between uses.

## Building

```bash
npm install
npm run app        # run the desktop app without packaging
npm run html       # -> dist/Stage-Timer.html
npm run dist:mac   # -> dist/mac-universal/Stage Timer.app (Intel + Apple Silicon)
npm run plugin     # -> dist/Stage-Timer.streamDeckPlugin (Stream Deck plugin, needs macOS to build)
npm run dist:win   # -> dist/Stage-Timer-Windows-Setup.exe + latest.yml (installer + update info)
npm run release    # all of the above, packaged into release/
```

Releasing a new version: bump `version` in `package.json`, then

```bash
npm run release     # -> release/: Stage-Timer-macOS.zip, Stage-Timer-Windows-Setup.exe, Stage-Timer-Windows-Portable.zip, Stage-Timer.streamDeckPlugin
gh release create v1.3.9 release/Stage-Timer-macOS.zip release/Stage-Timer-Windows-Setup.exe release/Stage-Timer-Windows-Portable.zip release/Stage-Timer.streamDeckPlugin
git add update/latest.yml && git commit -m "Update feed 1.3.9" && git push   # after the release is up
```

The Windows updater reads `update/latest.yml` from the `main` branch (not from the release), which points at the
new installer. Push it only after the release exists, so nobody is sent to a file that isn't there yet.

## Run as a Node server

```bash
npm start
```

Then open:

| Page | URL | What for |
|---|---|---|
| Control panel | http://127.0.0.1:7070/control | Operator screen (your main monitor) |
| Display | http://127.0.0.1:7070/display | Drag this window to the extended monitor, press **F** (or double-click) for fullscreen |

The timer runs on the server, so any number of display/control windows stay in sync, and a
display refresh never loses time. State is saved to `.timer-state.json`.

Options: `PORT=8080 npm start`. To let another computer on the network show the display
(or control it), run `HOST=0.0.0.0 npm start` — note that anyone on that network can then
control the timer.

## Stream Deck setup

The easiest way: open **http://127.0.0.1:7070/streamdeck** (control panel → *Open Stream Deck setup*, or the
app's *Help* menu). Pick **Stream Deck app** or **Bitfocus Companion** and your model; it shows your key layout,
lets you choose what each key does (saved), and gives each key's exact steps, URL and icon download.

### Stream Deck app — our plugin (recommended)

Install `Stage-Timer.streamDeckPlugin` (desktop app: *Help → Install Stream Deck plugin*, or double-click the file).
A **Stage Timer** category appears in the Stream Deck app with Start/pause, Start, Pause, Reset, Set time, Add time,
Remove time, Show remaining time (live), Message, Clear message, Flash, Blackout, Current time and Background colour.
Drag them onto keys and set the time / message in the panel below. Keys get the same icons as the setup page;
the live key counts down and turns amber / red. If the timer runs on another computer, set *Timer address*
(e.g. `http://192.168.1.20:7070`) in any Stage Timer key once. Source: `streamdeck-plugin/`, built by `tools/build-plugin.js`.

### With Bitfocus Companion

1. Companion → *Connections* → add **Generic: HTTP Requests**.
2. On each button add a press action **GET** with a URL from the table below.
3. Live time on buttons (optional): create the custom variables `timer_remaining`, `timer_status`,
   `timer_phase`, `timer_duration`, `timer_message` in Companion, then enter Companion's address
   (Companion's default port is 8000: `127.0.0.1:8000`, `192.168.1.20`, or just `8000` all work) on the setup page
   or with `/api/settings?companion=127.0.0.1:8000`.
   The timer pushes the values (Companion 3 API, `POST /api/custom-variable/<name>/value`).
   Use `$(custom:timer_remaining)` as button text.
4. Companion on another computer: in the desktop app turn on *Network → Allow control from other computers*
   (or `HOST=0.0.0.0 npm start`) and use this computer's IP address instead of `localhost`.

### Stream Deck app without our plugin

Stream Deck buttons send an HTTP request to the timer. Use one of:

- **"API Request"** action from BarRaider's *API Ticker* plugin, or the **"Web Requests"** plugin
  (both free in the Stream Deck Store) — set method to `GET` or `POST` and paste the URL.
- **Bitfocus Companion** — *Generic HTTP* connection, action "GET" with the URL.

Avoid the built-in **Website** action: it opens a browser tab for every press.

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
| Remaining time as text | `http://127.0.0.1:7070/api/remaining` |

`/api/remaining` returns plain text like `00:04:59` — point the API Ticker plugin's
*display* action at it to show the live time on a Stream Deck key.

Time formats accepted by `time=`: `5:00`, `1:30:00`, `01:30:00:12` (HH:MM:SS:FF), `90` (seconds), `90s`, `5m`, `1h15m`.

The display shows `MM:SS` when the time is set under an hour and `HH:MM:SS` otherwise (tick *Always show hours* to keep `HH:`). To show frames (`HH:MM:SS:FF`), tick *Show frames* in the control panel or call
`/api/settings?frames=1` (`frames=0` to hide). Frame rate defaults to 25 fps: `/api/settings?fps=30`. `/api/remaining` returns `HH:MM:SS` (add `?frames=1` for frames).
`s=` is seconds, `m=` is minutes.

### Suggested layout (15-key Stream Deck) + icons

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

### Other settings

`/api/settings?warn=1:00` — turn amber at 1 minute left  
`/api/settings?overtime=0` — stop at 00:00 instead of counting up `+00:12` in red  
`/api/settings?bg=00b140` — background colour (hex, without `#`; e.g. `000000` black, `00b140` chroma green)  
`/api/settings?fg=ffffff` — text colour  
`/api/settings?clock24=0&clockseconds=0` — current time as 2:05 PM instead of 14:05:09  
`/api/settings?title=Session%201` — small title in the top-left of the display

## Keyboard (control panel)

Space start/pause · R reset · ↑/↓ ±1 min · →/← ±10 s · B blackout · F flash
