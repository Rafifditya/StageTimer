// Chime for the operator screens (control panel, operator view, phone remote) — never on the stage
// display. Plays when the timer reaches 00:00 or turns amber, if switched on in the settings.
// Each screen can be muted on its own (remembered on that device).
(function () {
  let ctx = null;
  function audio() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // browsers only allow sound after a click / tap on the page: get ready on the first one
  addEventListener('pointerdown', () => audio(), { passive: true });

  function tone(c, freq, at, dur, vol) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(c.destination);
    o.start(at);
    o.stop(at + dur + 0.05);
  }
  function play(kind) {
    const c = audio();
    if (!c) return;
    const t = c.currentTime + 0.03;
    if (kind === 'zero') [988, 784, 988].forEach((f, i) => tone(c, f, t + i * 0.34, 1.3, 0.35)); // time's up: three bells
    else tone(c, 740, t, 1.0, 0.22); // amber: one soft bell
  }

  const KEY = 'stageTimer.chimeMuted';
  const muted = () => { try { return localStorage.getItem(KEY) === '1'; } catch (_) { return false; } };
  const setMuted = (m) => { try { localStorage.setItem(KEY, m ? '1' : '0'); } catch (_) {} };

  function watch(T) {
    let last = null;
    T.onState((s) => {
      if (!s) return;
      const now = { z: s.zeroSeq || 0, w: s.warnSeq || 0 };
      if (last && !muted()) {
        if (now.z > last.z && s.chimeZero) window.Chime.play('zero');
        else if (now.w > last.w && s.chimeWarn) window.Chime.play('warn');
      }
      last = now;
    });
  }

  window.Chime = { watch, play, muted, setMuted };
})();
