#!/usr/bin/env node
// Generates Stream Deck key icons (SVG) into streamdeck-icons/.
// Convert to PNG with: npm run icons
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'streamdeck-icons');
fs.mkdirSync(OUT, { recursive: true });

const { C, iconSvg } = require('../public/deck.js');

function icon({ file, ...spec }) {
  fs.writeFileSync(path.join(OUT, file + '.svg'), iconSvg(spec));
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
