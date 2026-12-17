// Stream Deck key catalogue: what each key can do, its URL, its icon, and default layouts.
// Shared by the Stream Deck setup page (browser) and tools/make-icons.js (Node).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Deck = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const C = { green: '#1fae5b', amber: '#ffb020', red: '#ff3b30', blue: '#3d8bfd', grey: '#8b8c90', white: '#f5f5f2', purple: '#a66cff' };

  // glyphs drawn in a 288x288 box, centred around y≈110
  const G = {
    playpause: (c) => `<path d="M96 70 L150 110 L96 150 Z" fill="${c}"/><rect x="166" y="72" width="14" height="76" rx="3" fill="${c}"/><rect x="190" y="72" width="14" height="76" rx="3" fill="${c}"/>`,
    play: (c) => `<path d="M118 66 L182 110 L118 154 Z" fill="${c}"/>`,
    pause: (c) => `<rect x="112" y="68" width="22" height="84" rx="4" fill="${c}"/><rect x="154" y="68" width="22" height="84" rx="4" fill="${c}"/>`,
    reset: (c) => `<path d="M186 86 A50 50 0 1 0 192 128" fill="none" stroke="${c}" stroke-width="16" stroke-linecap="round"/><path d="M170 60 L206 82 L172 106 Z" fill="${c}"/>`,
    plus: (c) => `<rect x="134" y="72" width="20" height="76" rx="4" fill="${c}"/><rect x="106" y="100" width="76" height="20" rx="4" fill="${c}"/>`,
    minus: (c) => `<rect x="106" y="100" width="76" height="20" rx="4" fill="${c}"/>`,
    stopwatch: (c) => `<circle cx="144" cy="118" r="48" fill="none" stroke="${c}" stroke-width="12"/><rect x="132" y="56" width="24" height="12" rx="3" fill="${c}"/><path d="M144 118 L144 88" stroke="${c}" stroke-width="10" stroke-linecap="round"/>`,
    msg: (c) => `<path d="M84 72 h120 a12 12 0 0 1 12 12 v56 a12 12 0 0 1 -12 12 h-74 l-26 22 v-22 h-20 a12 12 0 0 1 -12 -12 v-56 a12 12 0 0 1 12 -12 z" fill="${c}"/>`,
    msgclear: (c) => `${G.msg(c)}<path d="M124 92 L164 132 M164 92 L124 132" stroke="#111" stroke-width="12" stroke-linecap="round"/>`,
    flash: (c) => `<path d="M156 56 L104 124 L142 124 L130 168 L186 96 L148 96 Z" fill="${c}"/>`,
    blackout: (c) => `<rect x="80" y="70" width="128" height="84" rx="8" fill="none" stroke="${c}" stroke-width="10"/><rect x="96" y="86" width="96" height="52" fill="#000"/><path d="M88 160 L200 64" stroke="${c}" stroke-width="10" stroke-linecap="round"/>`,
    clock: (c) => `<circle cx="144" cy="112" r="50" fill="none" stroke="${c}" stroke-width="12"/><path d="M144 82 L144 112 L166 126" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`,
    next: (c) => `<path d="M102 66 L166 110 L102 154 Z" fill="${c}"/><rect x="174" y="66" width="18" height="88" rx="4" fill="${c}"/>`,
    prev: (c) => `<path d="M186 66 L122 110 L186 154 Z" fill="${c}"/><rect x="96" y="66" width="18" height="88" rx="4" fill="${c}"/>`,
    swatch: (c) => `<rect x="94" y="64" width="100" height="100" rx="14" fill="${c}" stroke="#555" stroke-width="4"/>`,
  };

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const FONT = 'Helvetica Neue, Helvetica, Arial, sans-serif';

  // { label, color, glyph } or { label, color, big, sub } → 288×288 SVG
  function iconSvg({ label = '', color = C.white, glyph, big, sub, live }) {
    let body = '';
    if (live != null) {
      body = `<text x="144" y="138" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${live.length > 8 ? 54 : 62}" fill="${color}">${esc(live)}</text>`;
    } else if (big != null) {
      big = String(big);
      const fs = big.length > 5 ? 58 : big.length > 3 ? 82 : 104;
      body = `<text x="144" y="${sub ? 136 : 150}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${fs}" fill="${color}">${esc(big)}</text>`;
    } else if (glyph && G[glyph]) body = G[glyph](color);
    const sublabel = sub ? `<text x="144" y="178" text-anchor="middle" font-family="${FONT}" font-weight="600" font-size="30" fill="${C.grey}">${esc(sub)}</text>` : '';
    const lfs = label.length > 11 ? 26 : 34;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="288" height="288" viewBox="0 0 288 288">
  <rect width="288" height="288" fill="#111214"/>
  <rect x="0" y="270" width="288" height="18" fill="${color}"/>
  ${body}
  ${sublabel}
  <text x="144" y="246" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${lfs}" letter-spacing="1" fill="${C.white}">${esc(label)}</text>
</svg>`;
  }

  // seconds → "1 MIN", "30 SEC", "1:30 MIN"
  function durLabel(s) {
    s = Math.abs(Number(s) || 0);
    if (s % 60 === 0) return `${s / 60} MIN`;
    if (s < 60) return `${s} SEC`;
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} MIN`;
  }
  // "00:05:00" → minutes number if whole minutes, else the time
  function setBig(time) {
    const p = String(time).split(':').map(Number);
    let sec = NaN;
    if (p.length === 3) sec = p[0] * 3600 + p[1] * 60 + p[2];
    else if (p.length === 2) sec = p[0] * 60 + p[1];
    else if (p.length === 1) sec = p[0];
    if (isFinite(sec) && sec % 60 === 0 && sec > 0) return { big: String(sec / 60), sub: 'MIN' };
    return { big: String(time), sub: '' };
  }
  // 300 s → { big: '+5', sub: 'MIN' }, 10 s → { big: '+10', sub: 'SEC' }
  function amountBig(sign, s) {
    s = Math.abs(Number(s) || 60);
    if (s % 60 === 0) return { big: sign + s / 60, sub: 'MIN' };
    if (s < 60) return { big: sign + s, sub: 'SEC' };
    return { big: sign + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), sub: 'MIN' };
  }
  const q = encodeURIComponent;

  // every action a key can have
  const ACTIONS = {
    none: { name: '(empty key)', path: () => null, icon: () => ({ label: '', color: '#2a2b30' }) },
    toggle: { name: 'Start / pause', path: () => '/api/toggle', icon: () => ({ label: 'START/PAUSE', color: C.green, glyph: 'playpause' }) },
    start: { name: 'Start', path: () => '/api/start', icon: () => ({ label: 'START', color: C.green, glyph: 'play' }) },
    pause: { name: 'Pause', path: () => '/api/pause', icon: () => ({ label: 'PAUSE', color: C.amber, glyph: 'pause' }) },
    reset: { name: 'Reset', path: () => '/api/reset', icon: () => ({ label: 'RESET', color: C.white, glyph: 'reset' }) },
    set: {
      name: 'Set time',
      params: [{ key: 'time', label: 'Time (HH:MM:SS)', type: 'text', def: '00:05:00' }, { key: 'start', label: 'Start right away', type: 'checkbox', def: false }],
      path: (p) => `/api/set?time=${q(p.time).replace(/%3A/gi, ':')}${p.start ? '&start=1' : ''}`,
      icon: (p) => ({ label: p.start ? 'SET & GO' : 'SET', color: C.blue, ...setBig(p.time) }),
    },
    add: {
      name: 'Add time',
      params: [{ key: 's', label: 'Seconds', type: 'number', def: 60 }],
      path: (p) => `/api/add?s=${Number(p.s) || 60}`,
      icon: (p) => ({ label: 'ADD', color: C.green, ...amountBig('+', p.s) }),
    },
    sub: {
      name: 'Remove time',
      params: [{ key: 's', label: 'Seconds', type: 'number', def: 60 }],
      path: (p) => `/api/sub?s=${Number(p.s) || 60}`,
      icon: (p) => ({ label: 'REMOVE', color: C.amber, ...amountBig('−', p.s) }),
    },
    remaining: {
      name: 'Show remaining time (live)',
      live: true,
      path: () => '/api/remaining',
      icon: () => ({ label: 'REMAINING', color: C.blue, glyph: 'stopwatch' }),
    },
    message: {
      name: 'Message to speaker',
      params: [{ key: 'text', label: 'Message', type: 'text', def: 'Wrap up' }],
      path: (p) => `/api/message?text=${q(p.text || '')}`,
      icon: (p) => ({ label: String(p.text || 'MESSAGE').toUpperCase().slice(0, 14), color: C.purple, glyph: 'msg' }),
    },
    clearmessage: { name: 'Clear message', path: () => '/api/clearmessage', icon: () => ({ label: 'CLEAR MSG', color: C.grey, glyph: 'msgclear' }) },
    flash: { name: 'Flash screen', path: () => '/api/flash', icon: () => ({ label: 'FLASH', color: C.amber, glyph: 'flash' }) },
    blackout: { name: 'Blackout on/off', path: () => '/api/blackout', icon: () => ({ label: 'BLACKOUT', color: C.red, glyph: 'blackout' }) },
    clock: { name: 'Current time on/off', path: () => '/api/clock', icon: () => ({ label: 'CLOCK', color: C.white, glyph: 'clock' }) },
    // run sheet
    next: {
      name: 'Run sheet: next segment',
      params: [{ key: 'start', label: 'Start right away', type: 'checkbox', def: false }],
      path: (p) => `/api/next${p.start ? '?start=1' : ''}`,
      icon: (p) => ({ label: p.start ? 'NEXT & GO' : 'NEXT', color: C.blue, glyph: 'next' }),
    },
    prev: { name: 'Run sheet: previous segment', path: () => '/api/prev', icon: () => ({ label: 'PREVIOUS', color: C.blue, glyph: 'prev' }) },
    cue: {
      name: 'Run sheet: go to segment',
      params: [{ key: 'n', label: 'Segment number', type: 'number', def: 1 }, { key: 'start', label: 'Start right away', type: 'checkbox', def: false }],
      path: (p) => `/api/cue?n=${Math.max(1, parseInt(p.n, 10) || 1)}${p.start ? '&start=1' : ''}`,
      icon: (p) => ({ label: 'SEGMENT', color: C.blue, big: '#' + Math.max(1, parseInt(p.n, 10) || 1) }),
    },
    bg: {
      name: 'Background colour',
      params: [{ key: 'color', label: 'Colour', type: 'color', def: '#000000' }],
      path: (p) => `/api/settings?bg=${String(p.color || '#000000').replace('#', '')}`,
      icon: (p) => ({ label: 'BACKGROUND', color: p.color || '#000000', glyph: 'swatch' }),
    },
  };

  const k = (action, params = {}) => ({ action, params });
  const add = (min) => k('add', { s: min * 60 });
  // quick add: +5 +10 +15 +30 +45 +60 minutes
  const LAYOUT_15 = [
    k('toggle'), k('reset'), k('sub', { s: 60 }), k('add', { s: 60 }), k('remaining'),
    add(5), add(10), add(15), add(30), add(45),
    add(60), k('message', { text: 'Wrap up' }), k('clearmessage'), k('flash'), k('blackout'),
  ];
  const SIZES = {
    6: { name: 'Stream Deck Mini (6 keys)', cols: 3, rows: 2 },
    8: { name: 'Stream Deck Neo / + (8 keys)', cols: 4, rows: 2 },
    15: { name: 'Stream Deck / MK.2 (15 keys)', cols: 5, rows: 3 },
    32: { name: 'Stream Deck XL (32 keys)', cols: 8, rows: 4 },
  };
  const LAYOUTS = {
    6: [k('toggle'), k('reset'), k('remaining'), k('sub', { s: 60 }), k('add', { s: 60 }), k('set', { time: '00:10:00' })],
    8: [k('toggle'), k('reset'), k('remaining'), k('clearmessage'), add(5), add(10), add(15), add(30)],
    15: LAYOUT_15,
    32: [
      ...LAYOUT_15,
      k('start'), k('pause'), k('sub', { s: 10 }), k('add', { s: 10 }), k('clock'), k('message', { text: 'Slow down' }), k('message', { text: 'Speak up' }), k('message', { text: 'Q&A now' }),
      k('set', { time: '00:05:00' }), k('set', { time: '00:10:00' }), k('set', { time: '00:15:00' }), k('set', { time: '00:30:00' }), k('set', { time: '00:45:00' }), k('set', { time: '01:00:00' }), k('bg', { color: '#000000' }), k('prev'), k('next'),
    ],
  };

  function defaultParams(action) {
    const out = {};
    for (const p of ACTIONS[action].params || []) out[p.key] = p.def;
    return out;
  }
  function keyIcon(key) {
    const a = ACTIONS[key.action] || ACTIONS.none;
    return a.icon({ ...defaultParams(key.action in ACTIONS ? key.action : 'none'), ...(key.params || {}) });
  }
  function keyPath(key) {
    const a = ACTIONS[key.action] || ACTIONS.none;
    return a.path({ ...defaultParams(key.action in ACTIONS ? key.action : 'none'), ...(key.params || {}) });
  }

  return { C, G, iconSvg, ACTIONS, SIZES, LAYOUTS, defaultParams, keyIcon, keyPath, durLabel };
});
