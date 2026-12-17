// Shared client: keeps a live copy of the server's timer state.
(function () {
  const listeners = [];
  let state = null;
  let offset = 0; // serverNow - localNow
  let connected = false;

  function connect() {
    const es = new EventSource('/events');
    es.onmessage = (e) => {
      state = JSON.parse(e.data);
      offset = state.serverNow - Date.now();
      connected = true;
      listeners.forEach((fn) => fn(state));
    };
    es.onerror = () => {
      connected = false;
      listeners.forEach((fn) => fn(state));
    };
  }

  function serverNow() { return Date.now() + offset; }

  function remaining() {
    if (!state) return 0;
    return state.running ? state.endAt - serverNow() : state.remainingMs;
  }

  // HH:MM:SS, or HH:MM:SS:FF when the "show frames" setting is on (frames at state.fps)
  function fmt(ms, overtime = true, withFrames = !!(state && state.showFrames)) {
    if (ms < 0 && !overtime) ms = 0;
    const fps = (state && state.fps) || 25;
    const over = ms < 0;
    const a = Math.abs(ms);
    // counting down rounds up (hits 00:00:00:00 exactly at zero); overtime rounds down
    const round = over ? Math.floor : Math.ceil;
    const total = withFrames ? round((a * fps) / 1000) : round(a / 1000) * fps;
    const ff = total % fps;
    let s = Math.floor(total / fps);
    const h = Math.floor(s / 3600); s -= h * 3600;
    const m = Math.floor(s / 60); s -= m * 60;
    const p = (n) => String(n).padStart(2, '0');
    // under an hour (and set under an hour): MM:SS, unless frames or "always show hours" are on
    const st = (state || {});
    const hh = h > 0 || withFrames || st.alwaysHours || (st.durationMs || 0) >= 3600000 ? `${p(h)}:` : '';
    return (over ? '+' : '') + `${hh}${p(m)}:${p(s)}` + (withFrames ? `:${p(ff)}` : '');
  }

  // 'ok' | 'warn' | 'over'
  function phase(ms) {
    if (!state) return 'ok';
    if (ms <= 0 && (state.running || ms < 0)) return 'over';
    if (ms <= state.warnAtSec * 1000 && (state.running || ms < state.durationMs)) return 'warn';
    return 'ok';
  }

  // PIN for phones / other computers (this computer never needs one); kept on the device
  const PIN_KEY = 'stageTimer.pin';
  const getPin = () => { try { return localStorage.getItem(PIN_KEY) || ''; } catch (_) { return ''; } };
  const setPin = (p) => { try { localStorage.setItem(PIN_KEY, p || ''); } catch (_) {} };
  const pinListeners = [];

  function send(action, params = {}) {
    const qs = new URLSearchParams(params).toString();
    return fetch(`/api/${action}${qs ? '?' + qs : ''}`, { method: 'POST', headers: { 'X-Stage-Pin': getPin() } })
      .then((r) => r.json())
      .then((r) => { if (r && r.pin) pinListeners.forEach((fn) => fn()); return r; })
      .catch(() => ({ ok: false, error: 'Cannot reach the timer' }));
  }

  window.Timer = {
    connect,
    onState: (fn) => listeners.push(fn),
    get state() { return state; },
    get connected() { return connected; },
    serverNow, remaining, fmt, phase, send,
    getPin, setPin, onPinNeeded: (fn) => pinListeners.push(fn),
  };
})();
