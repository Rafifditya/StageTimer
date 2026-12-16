#!/usr/bin/env node
// Generates Stream Deck key icons (SVG) into streamdeck-icons/.
// Convert to PNG with: npm run icons
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'streamdeck-icons');
fs.mkdirSync(OUT, { recursive: true });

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
};

function icon({ file, label, color, glyph, big, sub }) {
  const body = big
    ? `<text x="144" y="${sub ? 136 : 150}" text-anchor="middle" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="700" font-size="${big.length > 3 ? 82 : 104}" fill="${color}">${big}</text>`
    : G[glyph](color);
  const sublabel = sub ? `<text x="144" y="178" text-anchor="middle" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="600" font-size="30" fill="${C.grey}">${sub}</text>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="288" height="288" viewBox="0 0 288 288">
  <rect width="288" height="288" fill="#111214"/>
  <rect x="0" y="270" width="288" height="18" fill="${color}"/>
  ${body}
  ${sublabel}
  <text x="144" y="246" text-anchor="middle" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="700" font-size="34" letter-spacing="1" fill="${C.white}">${label}</text>
</svg>`;
  fs.writeFileSync(path.join(OUT, file + '.svg'), svg);
}

const icons = [
  { file: '01-start-pause', label: 'START/PAUSE', color: C.green, glyph: 'playpause' },
  { file: '02-reset', label: 'RESET', color: C.white, glyph: 'reset' },
  { file: '03-minus-1m', label: '−1 MIN', color: C.amber, glyph: 'minus' },
  { file: '04-plus-1m', label: '+1 MIN', color: C.green, glyph: 'plus' },
  { file: '05-live-time', label: 'REMAINING', color: C.blue, glyph: 'stopwatch' },
  { file: '06-set-5m', label: 'SET', color: C.blue, big: '5', sub: 'MIN' },
  { file: '07-set-10m', label: 'SET', color: C.blue, big: '10', sub: 'MIN' },
  { file: '08-set-15m', label: 'SET', color: C.blue, big: '15', sub: 'MIN' },
  { file: '09-set-30m', label: 'SET', color: C.blue, big: '30', sub: 'MIN' },
  { file: '10-set-60m', label: 'SET', color: C.blue, big: '60', sub: 'MIN' },
  { file: '11-msg-wrap-up', label: 'WRAP UP', color: C.purple, glyph: 'msg' },
  { file: '12-msg-clear', label: 'CLEAR MSG', color: C.grey, glyph: 'msgclear' },
  { file: '13-flash', label: 'FLASH', color: C.amber, glyph: 'flash' },
  { file: '14-blackout', label: 'BLACKOUT', color: C.red, glyph: 'blackout' },
  { file: '15-clock', label: 'CLOCK', color: C.white, glyph: 'clock' },
  // extras
  { file: 'x-start', label: 'START', color: C.green, glyph: 'play' },
  { file: 'x-pause', label: 'PAUSE', color: C.amber, glyph: 'pause' },
  { file: 'x-plus-10s', label: '+10 SEC', color: C.green, glyph: 'plus' },
  { file: 'x-minus-10s', label: '−10 SEC', color: C.amber, glyph: 'minus' },
  { file: 'x-set-1m', label: 'SET', color: C.blue, big: '1', sub: 'MIN' },
  { file: 'x-set-3m', label: 'SET', color: C.blue, big: '3', sub: 'MIN' },
  { file: 'x-set-20m', label: 'SET', color: C.blue, big: '20', sub: 'MIN' },
  { file: 'x-set-45m', label: 'SET', color: C.blue, big: '45', sub: 'MIN' },
];
icons.forEach(icon);
console.log(`wrote ${icons.length} SVG icons to ${OUT}`);
