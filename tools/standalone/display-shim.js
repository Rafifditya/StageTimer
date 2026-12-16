// HTML version, display window: receives state from the control window
// (its opener) and forwards key presses back to it.
(function () {
  const engine = TimerEngine.create(); // only used for formatting
  const listeners = [];
  let state = null;
  let last = 0;

  addEventListener('message', (e) => {
    const d = e.data;
    if (!d || d.stageTimer !== 'state') return;
    state = d.state;
    last = Date.now();
    engine.state.fps = state.fps;
    listeners.forEach((fn) => fn(state));
  });

  function hello() {
    const o = window.opener;
    if (o && !o.closed) o.postMessage({ stageTimer: 'hello' }, '*');
  }
  setInterval(() => { if (Date.now() - last > 3000) hello(); }, 1000);

  // Stream Deck Hotkeys land here when the display has focus: pass them on
  addEventListener('keydown', (e) => {
    if (e.key === 'f' || e.key === 'F' || e.metaKey || e.ctrlKey || e.altKey) return; // F = fullscreen
    const o = window.opener;
    if (o && !o.closed) { o.postMessage({ stageTimer: 'key', key: e.key }, '*'); e.preventDefault(); }
  });

  const status = document.getElementById('status');
  if (status && !window.opener) status.textContent = 'Open this display from the control window ("Open display window").';

  window.Timer = {
    standalone: true,
    connect() { hello(); },
    onState: (fn) => listeners.push(fn),
    get state() { return state; },
    get connected() { return !!state && Date.now() - last < 6000; },
    serverNow: () => Date.now(),
    remaining() {
      if (!state) return 0;
      return state.running ? state.endAt - Date.now() : state.remainingMs;
    },
    fmt(ms, overtime = true, withFrames = !!(state && state.showFrames)) {
      if (ms < 0 && !overtime) ms = 0;
      return engine.fmt(ms, withFrames);
    },
    phase(ms) {
      if (!state) return 'ok';
      if (ms <= 0 && (state.running || ms < 0)) return 'over';
      if (ms <= state.warnAtSec * 1000 && (state.running || ms < state.durationMs)) return 'warn';
      return 'ok';
    },
    send() { return Promise.resolve({ ok: false }); },
  };
})();
