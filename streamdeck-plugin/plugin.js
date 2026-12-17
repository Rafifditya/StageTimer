// Stage Timer — Stream Deck plugin (runs inside the Stream Deck app).
// Talks to the Stage Timer app over HTTP: key press → POST <timer>/api/..., live key ← GET <timer>/api/state.
/* global Deck */
const PREFIX = 'com.stagetimer.timer.';
const DEFAULT_TIMER = 'http://127.0.0.1:7070';

let ws, pluginUUID;
let timerUrl = DEFAULT_TIMER;
let timerPin = ''; // only needed when the timer is on another computer and has a PIN
const keys = new Map(); // context → { action, settings, lastImage }

function send(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }
const actionOf = (uuid) => uuid.slice(PREFIX.length);

function cleanTimerUrl(v) {
  let s = String(v || '').trim().replace(/\/+$/, '');
  if (!s) return DEFAULT_TIMER;
  if (/^\d{2,5}$/.test(s)) s = '127.0.0.1:' + s;
  if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
  return s.replace('//localhost', '//127.0.0.1');
}

// ---------- key images (same icons as the app's setup page) ----------
const imgCache = new Map();
function svgToPng(svg) {
  if (imgCache.has(svg)) return Promise.resolve(imgCache.get(svg));
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 144;
      c.getContext('2d').drawImage(img, 0, 0, 144, 144);
      const url = c.toDataURL('image/png');
      if (imgCache.size > 300) imgCache.clear();
      imgCache.set(svg, url);
      resolve(url);
    };
    img.onerror = () => resolve(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
async function setKeyImage(context, spec) {
  const k = keys.get(context);
  if (!k) return;
  const svg = Deck.iconSvg(spec);
  if (k.lastSvg === svg) return;
  k.lastSvg = svg;
  const png = await svgToPng(svg);
  if (png && keys.get(context) === k && k.lastSvg === svg) send({ event: 'setImage', context, payload: { image: png, target: 0 } });
}
const LIVE = new Set(['remaining', 'next']); // keys updated from the timer's state
function paintStatic(context) {
  const k = keys.get(context);
  if (!k || k.action === 'remaining') return;
  setKeyImage(context, Deck.keyIcon({ action: k.action, params: k.settings }));
}

// ---------- key press ----------
async function press(context) {
  const k = keys.get(context);
  if (!k) return;
  const path = Deck.keyPath({ action: k.action === 'remaining' ? 'toggle' : k.action, params: k.settings });
  try {
    const r = await fetch(timerUrl + path, { method: 'POST', headers: { 'X-Stage-Pin': timerPin }, signal: AbortSignal.timeout(2000) });
    if (!r.ok) throw new Error(String(r.status));
    if (k.action !== 'remaining') send({ event: 'showOk', context });
    pollSoon();
  } catch (_) {
    send({ event: 'showAlert', context }); // timer app not open / wrong address
  }
}

// ---------- live remaining-time keys ----------
const PHASE_COLOR = { ok: Deck.C.green, warn: Deck.C.amber, over: Deck.C.red };
let pollTimer = null, online = null;
async function poll() {
  const live = [...keys.entries()].filter(([, k]) => LIVE.has(k.action));
  if (!live.length) { pollTimer = null; return; }
  let st = null;
  try { st = await fetch(timerUrl + '/api/state', { signal: AbortSignal.timeout(1500) }).then((r) => r.json()); } catch (_) {}
  online = !!st;
  for (const [context, k] of live) {
    if (k.action === 'next') { // shows the name of the segment it will load
      const base = Deck.keyIcon({ action: 'next', params: k.settings });
      const cues = (st && st.cues) || [];
      let label = base.label;
      if (st && cues.length) label = st.cue >= cues.length - 1 ? 'LAST ONE' : (st.nextTitle || `SEGMENT ${st.cue + 2}`).toUpperCase().slice(0, 13);
      setKeyImage(context, { ...base, label, color: st && cues.length && st.cue >= cues.length - 1 ? Deck.C.grey : base.color });
      continue;
    }
    if (!st) setKeyImage(context, { live: '--:--:--', label: 'NO TIMER', color: Deck.C.grey });
    else {
      const label = st.blackout ? 'BLACKOUT' : st.running ? (st.phase === 'over' ? 'OVERTIME' : 'REMAINING') : 'PAUSED';
      setKeyImage(context, { live: st.display, label, color: st.running ? PHASE_COLOR[st.phase] || Deck.C.blue : Deck.C.grey });
    }
  }
  pollTimer = setTimeout(poll, online ? 250 : 2000);
}
function pollSoon() {
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = setTimeout(poll, 30);
}

// ---------- Stream Deck connection ----------
// Called by the Stream Deck app when it loads this page.
// eslint-disable-next-line no-unused-vars
function connectElgatoStreamDeckSocket(port, uuid, registerEvent) {
  pluginUUID = uuid;
  ws = new WebSocket('ws://127.0.0.1:' + port);
  ws.onopen = () => {
    send({ event: registerEvent, uuid });
    send({ event: 'getGlobalSettings', context: uuid });
  };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    const ctx = m.context;
    switch (m.event) {
      case 'willAppear':
        keys.set(ctx, { action: actionOf(m.action), settings: (m.payload && m.payload.settings) || {} });
        paintStatic(ctx);
        pollSoon();
        break;
      case 'willDisappear':
        keys.delete(ctx);
        break;
      case 'didReceiveSettings': {
        const k = keys.get(ctx);
        if (k) { k.settings = m.payload.settings || {}; paintStatic(ctx); }
        break;
      }
      case 'didReceiveGlobalSettings':
        timerUrl = cleanTimerUrl(m.payload.settings && m.payload.settings.timerUrl);
        timerPin = String((m.payload.settings && m.payload.settings.pin) || '');
        pollSoon();
        break;
      case 'keyDown':
        press(ctx);
        break;
      case 'sendToPlugin': // property inspector asks: can you reach the timer?
        Promise.all([
          fetch(timerUrl + '/api/state', { signal: AbortSignal.timeout(1500) }).then((r) => r.json()),
          fetch(timerUrl + '/api/info', { headers: { 'X-Stage-Pin': timerPin }, signal: AbortSignal.timeout(1500) }).then((r) => r.json()).catch(() => ({ pinOk: true })),
        ]).then(([st, info]) => (info.pinOk === false ? { ok: false, pin: true } : { ok: true, display: st.display }))
          .catch(() => ({ ok: false }))
          .then((payload) => send({ event: 'sendToPropertyInspector', action: m.action, context: ctx, payload: { ...payload, timerUrl } }));
        break;
    }
  };
}
