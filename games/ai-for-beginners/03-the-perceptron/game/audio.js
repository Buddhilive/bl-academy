window.MARK1_AUDIO = (function () {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, dur, type = 'triangle', gainVal = 0.08, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainVal, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  return {
    setMuted(v) { muted = Boolean(v); },
    isMuted() { return muted; },
    click() { tone(320, 0.045, 'square', 0.04); },
    pass() {
      tone(523.25, 0.11, 'triangle', 0.09, 0);
      tone(659.25, 0.14, 'triangle', 0.08, 0.06);
    },
    miss() {
      tone(175, 0.16, 'sawtooth', 0.07, 0);
      tone(130, 0.22, 'sawtooth', 0.06, 0.08);
    },
    nudge() {
      tone(440, 0.08, 'sine', 0.07, 0);
      tone(554.37, 0.1, 'sine', 0.07, 0.05);
    },
    win() {
      tone(523.25, 0.12, 'triangle', 0.09, 0);
      tone(659.25, 0.12, 'triangle', 0.09, 0.09);
      tone(783.99, 0.16, 'triangle', 0.1, 0.18);
      tone(1046.5, 0.28, 'triangle', 0.1, 0.28);
    },
  };
})();
