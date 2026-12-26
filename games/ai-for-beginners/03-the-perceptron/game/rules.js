window.MARK1_RULES = (function () {
  const SHIFTS = [
    {
      id: 1,
      name: 'Photocell Basics',
      goal: 'Route +1 signals to PASS and −1 noise to REJECT.',
      speed: 0.22,
      eta: 0.25,
      init: { w1: 0.5, w2: -0.5, b: 0.0 },
      cards: [
        { code: 'A1', x1: 2.4, x2: 2.2, t: 1 },
        { code: 'B2', x1: -2.0, x2: -1.8, t: -1 },
        { code: 'C3', x1: 2.8, x2: 1.0, t: 1 },
        { code: 'D4', x1: -1.4, x2: -2.6, t: -1 },
      ],
    },
    {
      id: 2,
      name: 'The Bias Offset',
      goal: 'All readings are positive—spin the Bias (b) dial to shift the gate!',
      speed: 0.25,
      eta: 0.2,
      init: { w1: 1.0, w2: 1.0, b: 0.0 },
      cards: [
        { code: 'E1', x1: 3.2, x2: 3.0, t: 1 },
        { code: 'F2', x1: 0.8, x2: 0.9, t: -1 },
        { code: 'G3', x1: 2.6, x2: 3.4, t: 1 },
        { code: 'H4', x1: 1.2, x2: 0.6, t: -1 },
        { code: 'J5', x1: 3.6, x2: 2.2, t: 1 },
        { code: 'K6', x1: 0.6, x2: 1.5, t: -1 },
      ],
    },
    {
      id: 3,
      name: 'Narrow Corridor',
      goal: 'High-speed calibration across a tight margin. Keep battery above 0%!',
      speed: 0.29,
      eta: 0.2,
      init: { w1: -0.4, w2: 0.8, b: 0.4 },
      cards: [
        { code: 'M1', x1: -2.4, x2: 2.2, t: 1 },
        { code: 'M2', x1: -2.5, x2: 0.7, t: -1 },
        { code: 'M3', x1: -0.6, x2: 1.8, t: 1 },
        { code: 'M4', x1: -0.8, x2: 0.2, t: -1 },
        { code: 'M5', x1: 1.4, x2: 1.2, t: 1 },
        { code: 'M6', x1: 1.1, x2: -0.4, t: -1 },
        { code: 'M7', x1: 2.8, x2: 0.8, t: 1 },
        { code: 'M8', x1: 2.5, x2: -0.9, t: -1 },
      ],
    },
  ];

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, Math.round(v * 10) / 10));
  }

  function scoreCard(w, card) {
    const z = w.w1 * card.x1 + w.w2 * card.x2 + w.b;
    const pred = z >= 0 ? 1 : -1;
    return { z, pred, correct: pred === card.t };
  }

  function applyUpdateRule(w, card, eta) {
    return {
      w1: clamp(w.w1 + eta * card.t * card.x1, -4, 4),
      w2: clamp(w.w2 + eta * card.t * card.x2, -4, 4),
      b: clamp(w.b + eta * card.t * 1.0, -6, 6),
    };
  }

  return { SHIFTS, clamp, scoreCard, applyUpdateRule };
})();
