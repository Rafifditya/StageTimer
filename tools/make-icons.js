#!/usr/bin/env node
// Generates Stream Deck key icons (SVG) into streamdeck-icons/.
// Convert to PNG with: npm run icons
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'streamdeck-icons');
fs.mkdirSync(OUT, { recursive: true });

const Deck = require('../public/deck.js');
const { iconSvg } = Deck;

function icon({ file, ...spec }) {
  fs.writeFileSync(path.join(OUT, file + '.svg'), iconSvg(spec));
}

// 01–15 follow the default 15-key layout (same as the setup page); x-* are extras
const name = (k) => {
  const p = { ...Deck.defaultParams(k.action), ...k.params };
  if (k.action === 'add' || k.action === 'sub') return `${k.action === 'add' ? 'plus' : 'minus'}-${p.s % 60 ? p.s + 's' : p.s / 60 + 'm'}`;
  if (k.action === 'set') return 'set-' + p.time.replace(/:/g, '');
  if (k.action === 'message') return 'msg-' + String(p.text).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return { toggle: 'start-pause', remaining: 'live-time', clearmessage: 'msg-clear' }[k.action] || k.action;
};
const pad = (n) => String(n).padStart(2, '0');
const icons = Deck.LAYOUTS[15].map((k, i) => ({ file: `${pad(i + 1)}-${name(k)}`, ...Deck.keyIcon(k) }));
for (const k of [
  { action: 'start' }, { action: 'pause' }, { action: 'clock' },
  { action: 'add', params: { s: 10 } }, { action: 'sub', params: { s: 10 } },
  ...['00:05:00', '00:10:00', '00:15:00', '00:30:00', '00:45:00', '01:00:00'].map((time) => ({ action: 'set', params: { time } })),
]) icons.push({ file: 'x-' + name(k), ...Deck.keyIcon(k) });
icons.forEach(icon);
console.log(`wrote ${icons.length} SVG icons to ${OUT}`);
