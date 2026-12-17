#!/usr/bin/env node
// Builds the Stream Deck plugin: dist/Stage-Timer.streamDeckPlugin (double-click to install).
// Needs macOS (uses sips to turn the SVG icons into PNG, and zip).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const Deck = require('../public/deck.js');
const pkg = require('../package.json');

const ROOT = path.join(__dirname, '..');
const UUID = 'com.stagetimer.timer';
const WORK = path.join(ROOT, 'dist', 'streamdeck-plugin');
const DIR = path.join(WORK, UUID + '.sdPlugin');
const OUT = path.join(ROOT, 'dist', 'Stage-Timer.streamDeckPlugin');

fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(path.join(DIR, 'imgs'), { recursive: true });

// write an SVG and convert it to name.png and name@2x.png
function png(name, svg, size) {
  const svgFile = path.join(WORK, name.replace(/\//g, '_') + '.svg');
  fs.writeFileSync(svgFile, svg);
  for (const [suffix, px] of [['', size], ['@2x', size * 2]]) {
    const out = path.join(DIR, 'imgs', `${name}${suffix}.png`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    execFileSync('sips', ['-s', 'format', 'png', '-z', String(px), String(px), svgFile, '--out', out], { stdio: 'ignore' });
  }
  return `imgs/${name}`;
}

// the app icon (build/icon.png, rendered by tools/render-icon.js) at size and 2x
function appIcon(name, size) {
  for (const [suffix, px] of [['', size], ['@2x', size * 2]]) {
    const out = path.join(DIR, 'imgs', `${name}${suffix}.png`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    execFileSync('sips', ['-z', String(px), String(px), path.join(ROOT, 'build', 'icon.png'), '--out', out], { stdio: 'ignore' });
  }
  return `imgs/${name}`;
}

// small white glyph on a transparent background, for the Stream Deck app's action list
function listSvg(id) {
  const W = Deck.C.white;
  const txt = (t) => `<text x="144" y="134" text-anchor="middle" font-family="Helvetica, Arial" font-weight="700" font-size="70" fill="${W}">${t}</text>`;
  const inner = id === 'set' ? txt('5:00') : id === 'cue' ? txt('#3')
    : Deck.G[{ toggle: 'playpause', start: 'play', pause: 'pause', reset: 'reset', add: 'plus', sub: 'minus', remaining: 'stopwatch',
        message: 'msg', clearmessage: 'msgclear', flash: 'flash', blackout: 'blackout', clock: 'clock', bg: 'swatch', next: 'next', prev: 'prev' }[id]](W);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="64 30 160 160">${inner}</svg>`;
}

const TIPS = {
  toggle: 'Start or pause the countdown', start: 'Start the countdown', pause: 'Pause the countdown', reset: 'Back to the set time',
  set: 'Set the timer to a time (optionally start it)', add: 'Add time', sub: 'Remove time',
  remaining: 'Shows the time left, live. Press to start / pause',
  message: 'Show a message to the speaker', clearmessage: 'Remove the message', flash: 'Flash the display',
  next: 'Load the next segment of the run sheet (the key shows its name)', prev: 'Back to the previous segment of the run sheet',
  cue: 'Load a segment of the run sheet by its number',
  blackout: 'Black out the display (press again to undo)', clock: 'Show / hide the current time', bg: 'Change the display background colour',
};

const actions = Object.entries(Deck.ACTIONS).filter(([id]) => id !== 'none').map(([id, a]) => ({
  UUID: `${UUID}.${id}`,
  Name: a.name,
  Tooltip: TIPS[id] || a.name,
  Icon: png(`actions/${id}`, listSvg(id), 20),
  States: [{ Image: png(`keys/${id}`, Deck.iconSvg(Deck.keyIcon({ action: id })), 72), ShowTitle: false }],
  PropertyInspectorPath: 'pi.html',
  SupportedInMultiActions: true,
  Controllers: ['Keypad'],
}));

const manifest = {
  Name: 'Stage Timer',
  Author: 'Stage Timer',
  Description: 'Control the Stage Timer countdown: start, pause, set time, run sheet, messages, live remaining time on a key.',
  Version: pkg.version.split('.').concat('0', '0', '0').slice(0, 4).join('.'),
  SDKVersion: 2,
  CodePath: 'plugin.html',
  Category: 'Stage Timer',
  CategoryIcon: png('category', listSvg('remaining'), 28),
  Icon: appIcon('plugin', 144), // same as the app icon
  URL: 'https://github.com/Rafifditya/StageTimer',
  OS: [{ Platform: 'mac', MinimumVersion: '10.15' }, { Platform: 'windows', MinimumVersion: '10' }],
  Software: { MinimumVersion: '5.0' },
  Actions: actions,
};
fs.writeFileSync(path.join(DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));

fs.copyFileSync(path.join(ROOT, 'public', 'deck.js'), path.join(DIR, 'deck.js'));
fs.copyFileSync(path.join(ROOT, 'streamdeck-plugin', 'plugin.js'), path.join(DIR, 'plugin.js'));
fs.copyFileSync(path.join(ROOT, 'streamdeck-plugin', 'pi.html'), path.join(DIR, 'pi.html'));
fs.writeFileSync(path.join(DIR, 'plugin.html'),
  '<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>Stage Timer</title></head>\n<body><script src="deck.js"></script><script src="plugin.js"></script></body></html>\n');

// a .streamDeckPlugin file is a zip holding the <uuid>.sdPlugin folder
fs.rmSync(OUT, { force: true });
execFileSync('zip', ['-r', '-X', '-q', OUT, UUID + '.sdPlugin', '-x', '*.DS_Store'], { cwd: WORK });
console.log(`${path.relative(ROOT, OUT)}  (${actions.length} actions, ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
