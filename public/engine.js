// Timer engine: state + actions. Shared by the Node server, the desktop app
// and the single-file HTML version (no dependencies, works in Node and browsers).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TimerEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const defaults = {
    durationMs: 0, // what "reset" goes back to
    remainingMs: 0, // remaining when not running
    running: false,
    endAt: null, // epoch ms when it hits zero (only while running)
    message: '',
    flashUntil: 0,
    blackout: false,
    showClock: false, // show the current time on the display
    clockStyle: 'top', // 'top' = top centre, 'big' = large under the countdown, 'corner' = small, top-right
    showBar: false, // progress bar along the bottom of the display
    alwaysHours: false, // false: MM:SS while under an hour, true: always HH:MM:SS
    clock24: true, // 24-hour (14:05:09) or 12-hour (2:05:09 PM)
    clockSeconds: true,
    warnAtSec: 60, // turn amber at/below this
    overtime: true, // keep counting past zero (shown red with "+")
    title: '',
    fps: 25, // frame rate for the :FF part of the timecode
    showFrames: false, // display HH:MM:SS (false) or HH:MM:SS:FF (true)
    bg: '#000000', // display background colour
    fg: '#f5f5f2', // display text colour (amber/red still used for warning/overtime)
    companion: '', // Bitfocus Companion address, e.g. http://127.0.0.1:8000 ('' = off)
    // run sheet: the event's segments, stepped through with next / prev / cue?n=
    cues: [], // [{ title, ms }]
    cue: -1, // index of the loaded segment (-1 = none)
    cueAutoStart: false, // start the timer when a segment is loaded
    showNext: true, // show "Next: …" on the display
    cueAutoNext: false, // at 00:00, load and start the next segment by itself
    runStartedAt: null, // when the run sheet started (for "ahead / behind schedule")
    chimeZero: false, // chime on the operator screens at 00:00
    chimeWarn: false, // chime when the timer turns amber
    zeroSeq: 0, warnSeq: 0, // count up each time the timer reaches 00:00 / turns amber (clients chime on change)
    pin: '', // PIN asked from phones / other computers for control ('' = none). Never sent to clients.
  };

  function create(saved) {
    const state = { ...defaults, ...(saved || {}), running: false, endAt: null, flashUntil: 0 };
    // saved before 1.3 (no showBar yet): move the clock to the new top-centre default
    if (saved && saved.showBar === undefined && saved.clockStyle === 'big') state.clockStyle = 'top';

    const parseTime = (v) => parseTimeRaw(v);
    function remaining() {
      return state.running ? state.endAt - Date.now() : state.remainingMs;
    }

    // "5:00", "1:30:00", "01:30:00:12", "90", "90s", "5m", "1h30m" -> ms
    function parseTimeRaw(v) {
      if (v == null || v === '') return null;
      v = String(v).trim().toLowerCase();
      let neg = false;
      if (v.startsWith('-')) { neg = true; v = v.slice(1); }
      let sec = null;
      if (/^\d+(\.\d+)?$/.test(v)) sec = parseFloat(v);
      else if (/^\d+:\d{1,2}:\d{1,2}:\d{1,2}$/.test(v)) {
        const [h, m, s, f] = v.split(':').map(Number);
        sec = h * 3600 + m * 60 + s + f / (state.fps || 25);
      } else if (/^\d+(:\d{1,2}){1,2}$/.test(v)) {
        sec = v.split(':').map(Number).reduce((a, n) => a * 60 + n, 0);
      } else if (/^(\d+h)?(\d+m)?(\d+s)?$/.test(v) && v) {
        const m = v.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
        sec = (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
      }
      if (sec == null || !isFinite(sec)) return null;
      return (neg ? -1 : 1) * Math.round(sec * 1000);
    }

    // HH:MM:SS (MM:SS under an hour), :FF added when withFrames
    function fmt(ms, withFrames = state.showFrames) {
      const fps = state.fps || 25;
      const over = ms < 0;
      const a = Math.abs(ms);
      const round = over ? Math.floor : Math.ceil;
      const total = withFrames ? round((a * fps) / 1000) : round(a / 1000) * fps;
      const ff = total % fps;
      let s = Math.floor(total / fps);
      const h = Math.floor(s / 3600); s -= h * 3600;
      const m = Math.floor(s / 60); s -= m * 60;
      const p = (n) => String(n).padStart(2, '0');
      // under an hour (and set under an hour): MM:SS, unless frames or "always show hours" are on
      const st = state;
      const hh = h > 0 || withFrames || st.alwaysHours || (st.durationMs || 0) >= 3600000 ? `${p(h)}:` : '';
      return (over ? '+' : '') + `${hh}${p(m)}:${p(s)}` + (withFrames ? `:${p(ff)}` : '');
    }

    function setClockStyle(v) {
      if (v == null) return;
      v = String(v).toLowerCase();
      if (v === 'top' || v === 'big' || v === 'corner') state.clockStyle = v;
    }

    // run sheet text: one segment per line (or separated by |), e.g. "Opening 5:00", "30:00 Keynote",
    // "Q&A, 10m", "Break 15". The time is the first or last word; a plain number is minutes.
    function parseCues(text) {
      const out = [];
      // a bare number in a run sheet means minutes ("Keynote 30")
      const parseTime = (v) => (/^\d+(\.\d+)?$/.test(v) ? parseTimeRaw(String(Number(v) * 60)) : parseTimeRaw(v));
      for (let line of String(text).split(/\r?\n|\|/)) {
        line = line.trim();
        if (!line) continue;
        let m = line.match(/^(.*?)[\s,;=\t]+(\S+)$/), ms = m ? parseTime(m[2]) : null, title = m ? m[1] : '';
        if (ms == null) { m = line.match(/^(\S+)[\s,;=\t]+(.*)$/); ms = m ? parseTime(m[1]) : null; title = m ? m[2] : ''; }
        if (ms == null) { ms = parseTime(line); title = ''; }
        if (ms == null || ms < 0) throw new Error(`no time in run sheet line "${line}" (write e.g. "Keynote 30:00" or "Keynote 30")`);
        out.push({ title: title.replace(/^[-–·:\s]+|[-–·:\s]+$/g, '').slice(0, 120), ms });
      }
      return out.slice(0, 200);
    }
    // load segment i: its duration and title; start if asked (or "start on load" is on)
    function loadCue(i, q) {
      if (!state.cues.length) throw new Error('the run sheet is empty');
      i = Math.max(0, Math.min(state.cues.length - 1, i));
      const c = state.cues[i];
      state.cue = i;
      if (i === 0) state.runStartedAt = null; // back to the top: the schedule starts again
      state.durationMs = c.ms;
      state.title = c.title;
      actions.reset();
      if (boolArg(q && q.start, state.cueAutoStart)) actions.start();
    }

    function nudge(ms) {
      if (state.running) state.endAt += ms;
      else state.remainingMs += ms;
    }
    function timeFromQuery(q) {
      if (q.time != null) return parseTime(q.time);
      if (q.s != null) return parseTime(q.s);
      if (q.m != null) return parseTime(String(Number(q.m) * 60));
      return null;
    }

    const actions = {
      start() {
        if (state.running) return;
        state.endAt = Date.now() + state.remainingMs;
        state.running = true;
        // first start of the run sheet: the schedule begins now (as if on time up to this segment)
        if (state.cue >= 0 && state.runStartedAt == null) {
          const before = state.cues.slice(0, state.cue).reduce((a, c) => a + c.ms, 0);
          state.runStartedAt = Date.now() - before - Math.max(0, state.durationMs - state.remainingMs);
        }
      },
      pause() {
        if (!state.running) return;
        state.remainingMs = remaining();
        state.running = false;
        state.endAt = null;
      },
      toggle() { state.running ? actions.pause() : actions.start(); },
      reset() {
        state.running = false;
        state.endAt = null;
        state.remainingMs = state.durationMs;
      },
      // set duration (and reset to it). time=5:00 or s=300 or m=5; start=1 to also start
      set(q) {
        const ms = timeFromQuery(q);
        if (ms == null) throw new Error('give time=MM:SS, s=, or m=');
        state.durationMs = Math.max(0, ms);
        actions.reset();
        if (boolArg(q.start, false)) actions.start();
      },
      add(q) { nudge(timeFromQuery(q) ?? 60000); },
      sub(q) { nudge(-(timeFromQuery(q) ?? 60000)); },
      message(q) { state.message = String(q.text ?? q.message ?? '').slice(0, 300); },
      clearmessage() { state.message = ''; },
      flash(q) { state.flashUntil = Date.now() + (parseTime(q.time ?? q.s) ?? 3000); },
      blackout(q) { state.blackout = boolArg(q.on, !state.blackout); },
      // clock?on=1&style=top|big|corner
      clock(q) {
        state.showClock = boolArg(q.on, !state.showClock);
        setClockStyle(q.style);
      },
      // run sheet: cues?list=Opening 5:00|Keynote 30:00 (or POST { list } / { cues: [{title, ms}] })
      cues(q) {
        let list;
        if (Array.isArray(q.cues)) list = q.cues.map((c) => ({ title: String(c.title || '').slice(0, 120), ms: Math.max(0, Number(c.ms) || 0) }));
        else list = parseCues(q.list ?? q.text ?? '');
        state.cues = list;
        if (state.cue >= list.length) state.cue = -1;
        state.runStartedAt = null;
      },
      // go to segment n (1 = first); start=1 / start=0 overrides "start on load"
      cue(q) {
        const n = parseInt(q.n ?? q.cue ?? q.i, 10);
        if (!(n >= 1)) throw new Error('give n=1 for the first segment');
        loadCue(n - 1, q);
      },
      next(q) {
        if (state.cue >= state.cues.length - 1 && state.cue !== -1) throw new Error('already at the last segment');
        loadCue(state.cue + 1, q);
      },
      prev(q) { loadCue(state.cue <= 0 ? 0 : state.cue - 1, q); },
      settings(q) {
        if (q.warn != null) { const w = parseTime(q.warn); if (w != null) state.warnAtSec = Math.max(0, w / 1000); }
        if (q.overtime != null) state.overtime = boolArg(q.overtime, state.overtime);
        if (q.bar != null) state.showBar = boolArg(q.bar, state.showBar);
        if (q.hours != null) state.alwaysHours = boolArg(q.hours, state.alwaysHours);
        if (q.title != null) state.title = String(q.title).slice(0, 120);
        if (q.bg != null) { const c = hexColor(q.bg); if (c) state.bg = c; }
        if (q.fg != null) { const c = hexColor(q.fg); if (c) state.fg = c; }
        setClockStyle(q.clockstyle ?? q.clockStyle);
        if (q.clock24 != null) state.clock24 = boolArg(q.clock24, state.clock24);
        if (q.clockseconds != null || q.clockSeconds != null) state.clockSeconds = boolArg(q.clockseconds ?? q.clockSeconds, state.clockSeconds);
        if (q.companion != null) {
          const u = companionUrl(q.companion);
          if (u == null) throw new Error('Companion address must look like 127.0.0.1:8000 or http://192.168.1.20:8000');
          state.companion = u;
        }
        if (q.cuestart != null) state.cueAutoStart = boolArg(q.cuestart, state.cueAutoStart);
        if (q.shownext != null) state.showNext = boolArg(q.shownext, state.showNext);
        if (q.autonext != null) state.cueAutoNext = boolArg(q.autonext, state.cueAutoNext);
        if (q.chimezero != null) state.chimeZero = boolArg(q.chimezero, state.chimeZero);
        if (q.chimewarn != null) state.chimeWarn = boolArg(q.chimewarn, state.chimeWarn);
        if (q.pin != null) {
          const pin = String(q.pin).trim();
          if (pin && !/^\d{4,8}$/.test(pin)) throw new Error('the PIN must be 4 to 8 digits (empty = no PIN)');
          state.pin = pin;
        }
        if (q.frames != null) state.showFrames = boolArg(q.frames, state.showFrames);
        if (q.fps != null) { const f = Math.round(Number(q.fps)); if (f >= 1 && f <= 120) state.fps = f; }
      },
    };

    // run an action by name; returns a result object, throws on bad input
    function apply(name, q = {}) {
      name = String(name).toLowerCase().replace(/[-_]/g, '');
      const fn = actions[name];
      if (!fn) {
        const err = new Error(`unknown action "${name}"`);
        err.code = 404;
        throw err;
      }
      fn(q);
      lastMs = remaining(); // a change by hand is not a "crossing" for tick()
      return { ok: true, action: name, remaining: fmt(remaining()), running: state.running };
    }

    // call often (a few times a second): notices 00:00 and amber, and auto-advances the run sheet.
    // Returns true when the state changed (send it to the clients).
    let lastMs = remaining();
    function tick() {
      const ms = remaining();
      let changed = false;
      if (state.running) {
        const warn = state.warnAtSec * 1000;
        if (lastMs > warn && ms <= warn && ms > 0) { state.warnSeq++; changed = true; }
        if (lastMs > 0 && ms <= 0) {
          state.zeroSeq++;
          changed = true;
          if (state.cueAutoNext && state.cue >= 0 && state.cue < state.cues.length - 1) {
            const late = -ms; // keep the schedule exact even if we notice a moment late
            loadCue(state.cue + 1, { start: 1 });
            state.endAt -= late;
          }
        }
      }
      lastMs = remaining();
      return changed;
    }

    function snapshot() {
      const ms = remaining();
      // display: ready-made HH:MM:SS text and phase for simple clients (Stream Deck plugin)
      const next = state.cues[state.cue + 1] || null;
      const { pin, ...pub } = state; // the PIN stays on the server
      return { ...pub, hasPin: !!pin, remainingMs: ms, serverNow: Date.now(), display: fmt(ms, false), phase: phase(ms),
        cueTitle: state.cue >= 0 && state.cues[state.cue] ? state.cues[state.cue].title : '',
        nextTitle: next ? next.title : '', nextMs: next ? next.ms : null };
    }

    // what to store between runs
    function persist() {
      const { flashUntil, ...p } = state;
      p.remainingMs = remaining();
      p.running = false;
      p.endAt = null;
      return p;
    }

    // 'ok' | 'warn' | 'over' (same rules as the display colours)
    function phase(ms = remaining()) {
      if (ms <= 0 && (state.running || ms < 0)) return 'over';
      if (ms <= state.warnAtSec * 1000 && (state.running || ms < state.durationMs)) return 'warn';
      return 'ok';
    }

    return { state, remaining, parseTime, fmt, phase, apply, tick, snapshot, persist, actionNames: Object.keys(actions) };
  }

  // accepts 00ff00, #00ff00 or 0f0 (leave out the # in Stream Deck URLs, or write %23)
  function hexColor(v) {
    let h = String(v).trim().replace(/^#/, '').toLowerCase();
    if (/^[0-9a-f]{3}$/.test(h)) h = h.split('').map((c) => c + c).join('');
    return /^[0-9a-f]{6}$/.test(h) ? '#' + h : null;
  }
  function boolArg(v, fallback) {
    if (v == null || v === '') return fallback;
    if (typeof v === 'boolean') return v;
    v = String(v).toLowerCase();
    return v === '1' || v === 'true' || v === 'on' || v === 'yes';
  }

  // Accepts "8000", "127.0.0.1", "localhost:8000", "http://pc:8000/emulator" ...
  // Returns "http://host:port" (Companion's default port is 8000), '' for off, null if invalid.
  function companionUrl(v) {
    let s = String(v ?? '').trim();
    if (s === '' || /^(off|none)$/i.test(s)) return '';
    if (/^\d{2,5}$/.test(s)) s = '127.0.0.1:' + s;
    if (!/^[a-z]+:\/\//i.test(s)) s = 'http://' + s;
    let url;
    try { url = new URL(s); } catch (_) { return null; }
    if (!/^https?:$/.test(url.protocol) || !url.hostname) return null;
    let host = url.hostname.toLowerCase();
    if (host === 'localhost') host = '127.0.0.1'; // Companion listens on IPv4
    const port = url.port || (/^https?:\/\/[^/]*:\d+/i.test(s) ? '' : '8000');
    return `${url.protocol}//${host}${port ? ':' + port : ''}`;
  }

  return { create, defaults, companionUrl };
});
