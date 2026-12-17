// HTML version, control window: runs the timer engine in the page (no server)
// and pushes state to the display window(s) with postMessage.
(function () {
  const KEY = 'stageTimer.state';
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (_) {}
  const engine = TimerEngine.create(saved);
  const listeners = [];
  const displays = new Set();
  let state = engine.snapshot();

  function emit() {
    state = engine.snapshot();
    listeners.forEach((fn) => fn(state));
    for (const w of displays) {
      try {
        if (w.closed) { displays.delete(w); continue; }
        w.postMessage({ stageTimer: 'state', state }, '*');
      } catch (_) { displays.delete(w); }
    }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(engine.persist())); } catch (_) {}
  }

  addEventListener('message', (e) => {
    const d = e.data;
    if (!d || !d.stageTimer) return;
    if (e.source) displays.add(e.source);
    if (d.stageTimer === 'hello') emit();
    // a key pressed on the display window (e.g. a Stream Deck Hotkey) → handle it here
    if (d.stageTimer === 'key') dispatchEvent(new KeyboardEvent('keydown', { key: d.key }));
  });
  addEventListener('beforeunload', save);

  function fmt(ms, overtime = true, withFrames = !!state.showFrames) {
    if (ms < 0 && !overtime) ms = 0;
    return engine.fmt(ms, withFrames);
  }
  function phase(ms) {
    if (ms <= 0 && (state.running || ms < 0)) return 'over';
    if (ms <= state.warnAtSec * 1000 && (state.running || ms < state.durationMs)) return 'warn';
    return 'ok';
  }

  window.Timer = {
    standalone: true,
    connect() {
      emit(); setInterval(emit, 2000);
      setInterval(() => { if (engine.tick()) { emit(); save(); } }, 100); // 00:00 / amber, run sheet auto-advance
    },
    onState: (fn) => listeners.push(fn),
    get state() { return state; },
    get connected() { return true; },
    serverNow: () => Date.now(),
    remaining: () => engine.remaining(),
    fmt, phase,
    send(action, params = {}) {
      let r;
      try { r = engine.apply(action, params); } catch (e) { r = { ok: false, error: e.message }; }
      emit();
      save();
      return Promise.resolve(r);
    },
    openDisplay() {
      const w = window.open(location.href.split('#')[0] + '#display', 'stageTimerDisplay', 'width=1280,height=720');
      if (w) displays.add(w);
      else alert('The browser blocked the display window. Allow pop-ups for this file and try again.');
    },
  };
})();
