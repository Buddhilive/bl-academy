(() => {
  const { SHIFTS, clamp, scoreCard, applyUpdateRule } = window.MARK1_RULES;
  const AUDIO = window.MARK1_AUDIO;

  // Theme sync & host bridge
  const params = new URLSearchParams(window.location.search);
  const sessionStartMs = Date.now();
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t === 'light' ? 'light' : 'dark');
  }
  applyTheme(params.get('theme') || 'dark');
  window.addEventListener('message', (e) => {
    if (!e.data || typeof e.data !== 'object') return;
    if (e.data.type === 'bl:theme') {
      applyTheme(e.data.theme);
    } else if (e.data.type === 'bl:restart') {
      startShift(0);
    }
  });
  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ type: 'ga:ready', buildId: '1.0.0', version: '1.0.0' }, '*');
  }

  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const shiftBadge = document.getElementById('shift-badge');
  const shiftName = document.getElementById('shift-name');
  const batteryPill = document.getElementById('battery-pill');
  const progressPill = document.getElementById('progress-pill');
  const eqReadout = document.getElementById('eq-readout');
  const outW1 = document.getElementById('out-w1');
  const outW2 = document.getElementById('out-w2');
  const outB = document.getElementById('out-b');
  const goalLine = document.getElementById('goal-line');
  const btnTrain = document.getElementById('btn-train');
  const btnMute = document.getElementById('btn-mute');
  const btnPause = document.getElementById('btn-pause');
  const toastEl = document.getElementById('toast');
  const overlay = document.getElementById('overlay');
  const overlayKicker = document.getElementById('overlay-kicker');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayDesc = document.getElementById('overlay-desc');
  const overlayStats = document.getElementById('overlay-stats');
  const btnPrimaryOverlay = document.getElementById('btn-primary-overlay');
  const btnSecondaryOverlay = document.getElementById('btn-secondary-overlay');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let state = 'ready'; // ready | playing | correction | paused | won | lost
  let shiftIdx = 0;
  let weights = { w1: 0.5, w2: -0.5, b: 0.0 };
  let battery = 100;
  let cardIdx = 0;
  let cardProgress = 0.08; // 0..1 across conveyor; gate is at 0.62
  let sortedCards = [];
  let particles = [];
  let gateFlash = 0;
  let gateFlashOk = true;
  let beltOffset = 0;
  let mistakes = 0;
  let updatesUsed = 0;
  let toastTimer = null;
  let lastTime = 0;

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function showToast(msg, kind = '') {
    toastEl.textContent = msg;
    toastEl.className = `toast ${kind}`.trim();
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2400);
  }

  function syncConsole() {
    outW1.textContent = weights.w1.toFixed(1);
    outW2.textContent = weights.w2.toFixed(1);
    outB.textContent = weights.b.toFixed(1);
    const s2 = weights.w2 >= 0 ? `+ ${weights.w2.toFixed(1)}` : `− ${Math.abs(weights.w2).toFixed(1)}`;
    const sb = weights.b >= 0 ? `+ ${weights.b.toFixed(1)}` : `− ${Math.abs(weights.b).toFixed(1)}`;
    eqReadout.innerHTML = `<code>z = ${weights.w1.toFixed(1)}x₁ ${s2}x₂ ${sb}</code>`;
  }

  function syncHud() {
    const shift = SHIFTS[shiftIdx];
    shiftBadge.textContent = `Shift ${shiftIdx + 1} / ${SHIFTS.length}`;
    shiftName.textContent = shift.name;
    goalLine.textContent = shift.goal;
    batteryPill.textContent = `Battery: ${battery}%`;
    batteryPill.classList.toggle('low', battery <= 40);
    progressPill.textContent = `${sortedCards.length} / ${shift.cards.length}`;
    btnPause.disabled = state !== 'playing' && state !== 'correction' && state !== 'paused';
    btnTrain.disabled = state !== 'correction';
  }

  function startShift(idx) {
    shiftIdx = idx;
    const shift = SHIFTS[shiftIdx];
    weights = { ...shift.init };
    battery = 100;
    cardIdx = 0;
    cardProgress = 0.08;
    sortedCards = [];
    particles = [];
    mistakes = 0;
    updatesUsed = 0;
    state = 'playing';
    overlay.hidden = true;
    overlayStats.hidden = true;
    btnSecondaryOverlay.hidden = true;
    syncConsole();
    syncHud();
  }

  function spawnSparks(x, y, color, count = 14) {
    if (reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 40 + Math.random() * 90;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        life: 0.45 + Math.random() * 0.25,
        color,
      });
    }
  }

  function showResult(won) {
    state = won ? 'won' : 'lost';
    syncHud();
    overlay.hidden = false;
    overlayStats.hidden = false;
    const shift = SHIFTS[shiftIdx];

    if (won) {
      AUDIO.win();
      const isFinal = shiftIdx === SHIFTS.length - 1;
      overlayKicker.textContent = isFinal ? 'Calibration Complete' : `Shift ${shift.id} Cleared`;
      overlayTitle.textContent = isFinal ? 'Mark I Fully Calibrated!' : `${shift.name} Cleared`;
      overlayDesc.textContent = isFinal
        ? 'You mastered linear separation, bias shifting, and the Perceptron update rule.'
        : 'All photocell cards sorted accurately. Ready for the next calibration shift?';
      overlayStats.innerHTML = `
        <li>Cards sorted: <strong>${sortedCards.length} / ${shift.cards.length}</strong></li>
        <li>Battery remaining: <strong>${battery}%</strong></li>
        <li>Update rule nudges: <strong>${updatesUsed}</strong> (mistakes: ${mistakes})</li>
      `;
      btnPrimaryOverlay.textContent = isFinal ? 'Play From Shift 1' : 'Next Shift';
      btnPrimaryOverlay.onclick = () => startShift(isFinal ? 0 : shiftIdx + 1);
      btnSecondaryOverlay.hidden = false;
      btnSecondaryOverlay.textContent = 'Replay Shift';
      btnSecondaryOverlay.onclick = () => startShift(shiftIdx);

      if (isFinal && window.parent && window.parent !== window) {
        const stars = battery >= 75 ? 3 : battery >= 40 ? 2 : 1;
        window.parent.postMessage(
          {
            type: 'ga:win',
            score: battery,
            maxScore: 100,
            stars,
            durationMs: Math.max(0, Date.now() - sessionStartMs),
            summary: `Calibrated Rosenblatt's Mark I hyperplane across all shifts with ${battery}% battery remaining.`,
          },
          '*'
        );
      }
    } else {
      overlayKicker.textContent = 'Battery Depleted';
      overlayTitle.textContent = 'Calibration Jammed';
      overlayDesc.textContent = 'Too many misclassifications drained the Mark I battery. Adjust dials earlier or use the Update Rule!';
      overlayStats.innerHTML = `
        <li>Cards sorted: <strong>${sortedCards.length} / ${shift.cards.length}</strong></li>
        <li>Mistakes: <strong>${mistakes}</strong></li>
      `;
      btnPrimaryOverlay.textContent = 'Retry Shift';
      btnPrimaryOverlay.onclick = () => startShift(shiftIdx);
      btnSecondaryOverlay.hidden = true;

      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'ga:loss',
            score: Math.round((sortedCards.length / Math.max(1, shift.cards.length)) * 100),
            durationMs: Math.max(0, Date.now() - sessionStartMs),
            reason: 'Battery depleted before all photocell cards were routed.',
          },
          '*'
        );
      }
    }
  }

  function adjustParam(param, delta) {
    if (state !== 'playing' && state !== 'correction') return;
    AUDIO.click();
    const bounds = param === 'b' ? [-6, 6] : [-4, 4];
    weights[param] = clamp(weights[param] + delta, bounds[0], bounds[1]);
    syncConsole();

    // If in correction bay, check immediately if the jammed card now passes!
    if (state === 'correction') {
      const card = SHIFTS[shiftIdx].cards[cardIdx];
      const res = scoreCard(weights, card);
      if (res.correct) {
        releaseCorrectedCard(card, res);
      }
    }
  }

  function releaseCorrectedCard(card, res) {
    AUDIO.pass();
    gateFlash = 0.4;
    gateFlashOk = true;
    showToast(`Gate locked! z=${res.z.toFixed(1)} → ${card.t > 0 ? '+1 PASS' : '−1 REJECT'}`, 'ok');
    sortedCards.push(card);
    cardIdx++;
    cardProgress = 0.08;
    state = cardIdx >= SHIFTS[shiftIdx].cards.length ? 'won' : 'playing';
    syncHud();
    if (state === 'won') showResult(true);
  }

  function applyRuleNudge() {
    if (state !== 'correction') return;
    const shift = SHIFTS[shiftIdx];
    const card = shift.cards[cardIdx];
    weights = applyUpdateRule(weights, card, shift.eta);
    updatesUsed++;
    AUDIO.nudge();
    syncConsole();
    const res = scoreCard(weights, card);
    if (res.correct) {
      releaseCorrectedCard(card, res);
    } else {
      showToast(`Nudged w += η·t·x (z=${res.z.toFixed(1)}, nudge again!)`, 'warn');
    }
  }

  function step(dt) {
    if (state !== 'playing') {
      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 180 * dt;
        p.life -= dt;
      }
      particles = particles.filter((p) => p.life > 0);
      if (gateFlash > 0) gateFlash = Math.max(0, gateFlash - dt);
      return;
    }

    const shift = SHIFTS[shiftIdx];
    beltOffset = (beltOffset + dt * 42) % 24;
    cardProgress += shift.speed * dt;

    if (gateFlash > 0) gateFlash = Math.max(0, gateFlash - dt);
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 180 * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);

    // Check gate crossing at 0.62
    if (cardProgress >= 0.62 && cardIdx < shift.cards.length) {
      const card = shift.cards[cardIdx];
      const res = scoreCard(weights, card);
      const rect = canvas.getBoundingClientRect();
      const gateX = rect.width * 0.45 + rect.width * 0.55 * 0.62;
      const beltY = rect.height * 0.54;

      if (res.correct) {
        AUDIO.pass();
        gateFlash = 0.35;
        gateFlashOk = true;
        spawnSparks(gateX, beltY, cssVar('--ok'));
        showToast(`${card.code} sorted! z=${res.z.toFixed(1)} (${card.t > 0 ? '+1' : '−1'})`, 'ok');
        sortedCards.push(card);
        cardIdx++;
        cardProgress = 0.08;
        syncHud();
        if (cardIdx >= shift.cards.length) {
          showResult(true);
        }
      } else {
        AUDIO.miss();
        mistakes++;
        battery = Math.max(0, battery - 25);
        gateFlash = 0.5;
        gateFlashOk = false;
        spawnSparks(gateX, beltY, cssVar('--err'));
        cardProgress = 0.62;
        if (battery <= 0) {
          showResult(false);
        } else {
          state = 'correction';
          syncHud();
          showToast(`Jam on ${card.code}! z=${res.z.toFixed(1)} ≠ ${card.t > 0 ? '+1' : '−1'}. Press Space or spin dials.`, 'warn');
        }
      }
    }
  }

  function draw() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(1, Math.floor(rect.width));
    const H = Math.max(1, Math.floor(rect.height));
    if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(H * dpr)) {
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const surface = cssVar('--surface');
    const surface2 = cssVar('--surface-2');
    const ink = cssVar('--ink');
    const muted = cssVar('--muted');
    const border = cssVar('--border');
    const primary = cssVar('--primary');
    const posCol = cssVar('--pos');
    const negCol = cssVar('--neg');
    const okCol = cssVar('--ok');
    const errCol = cssVar('--err');

    ctx.fillStyle = surface;
    ctx.fillRect(0, 0, W, H);

    // Split: Left 44% Radar Scope | Right 56% Conveyor Floor
    const scopeW = Math.floor(W * 0.44);
    const convX = scopeW + 8;
    const convW = W - convX - 8;

    // --- 1. RADAR SCOPE ---
    ctx.fillStyle = surface2;
    ctx.fillRect(8, 8, scopeW - 12, H - 16);
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.strokeRect(8, 8, scopeW - 12, H - 16);

    const cx = 8 + (scopeW - 12) / 2;
    const cy = H / 2;
    const scale = Math.min(scopeW - 24, H - 32) / 9;

    // Axes
    ctx.strokeStyle = muted;
    ctx.beginPath();
    ctx.moveTo(14, cy);
    ctx.lineTo(scopeW - 10, cy);
    ctx.moveTo(cx, 14);
    ctx.lineTo(cx, H - 14);
    ctx.stroke();

    // Decision Beam clipped to scope
    ctx.save();
    ctx.beginPath();
    ctx.rect(9, 9, scopeW - 14, H - 18);
    ctx.clip();

    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.5;
    if (Math.abs(weights.w2) > 0.05) {
      const yA = -(weights.w1 * -5 + weights.b) / weights.w2;
      const yB = -(weights.w1 * 5 + weights.b) / weights.w2;
      ctx.beginPath();
      ctx.moveTo(cx - 5 * scale, cy - yA * scale);
      ctx.lineTo(cx + 5 * scale, cy - yB * scale);
      ctx.stroke();
    } else if (Math.abs(weights.w1) > 0.05) {
      const xL = -weights.b / weights.w1;
      ctx.beginPath();
      ctx.moveTo(cx + xL * scale, 10);
      ctx.lineTo(cx + xL * scale, H - 10);
      ctx.stroke();
    }

    // Plot sorted + active card on scope
    const shift = SHIFTS[shiftIdx];
    const plotPoint = (c, isActive) => {
      const px = cx + c.x1 * scale;
      const py = cy - c.x2 * scale;
      if (isActive) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 11, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (c.t === 1) {
        ctx.fillStyle = posCol;
        ctx.beginPath();
        ctx.arc(px, py, isActive ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = negCol;
        const r = isActive ? 8 : 6;
        ctx.beginPath();
        ctx.moveTo(px, py - r);
        ctx.lineTo(px + r, py);
        ctx.lineTo(px, py + r);
        ctx.lineTo(px - r, py);
        ctx.closePath();
        ctx.fill();
      }
    };

    for (const sc of sortedCards) plotPoint(sc, false);
    if (cardIdx < shift.cards.length) plotPoint(shift.cards[cardIdx], true);
    ctx.restore();

    ctx.fillStyle = muted;
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillText('MARK I SCOPE', 16, 24);

    // --- 2. CONVEYOR FLOOR ---
    const beltY = Math.floor(H * 0.54);
    const beltH = 22;

    // Bins on right
    ctx.fillStyle = surface2;
    ctx.strokeStyle = posCol;
    ctx.lineWidth = 1.5;
    ctx.fillRect(convX + convW - 86, 16, 78, 56);
    ctx.strokeRect(convX + convW - 86, 16, 78, 56);
    ctx.fillStyle = posCol;
    ctx.font = '700 11px Inter, sans-serif';
    ctx.fillText('+1 PASS', convX + convW - 72, 48);

    ctx.fillStyle = surface2;
    ctx.strokeStyle = negCol;
    ctx.fillRect(convX + convW - 86, H - 72, 78, 56);
    ctx.strokeRect(convX + convW - 86, H - 72, 78, 56);
    ctx.fillStyle = negCol;
    ctx.fillText('−1 REJECT', convX + convW - 76, H - 40);

    // Conveyor track & animated rollers
    ctx.fillStyle = surface2;
    ctx.fillRect(convX, beltY, convW - 92, beltH);
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(convX, beltY, convW - 92, beltH);

    ctx.strokeStyle = muted;
    for (let rx = convX + beltOffset; rx < convX + convW - 96; rx += 24) {
      ctx.beginPath();
      ctx.moveTo(rx, beltY + 3);
      ctx.lineTo(rx, beltY + beltH - 3);
      ctx.stroke();
    }

    // Laser Gate
    const gateX = convX + (convW - 92) * 0.68;
    ctx.strokeStyle = gateFlash > 0 ? (gateFlashOk ? okCol : errCol) : primary;
    ctx.lineWidth = gateFlash > 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(gateX, beltY - 58);
    ctx.lineTo(gateX, beltY + beltH + 14);
    ctx.stroke();

    ctx.fillStyle = surface2;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.fillRect(gateX - 28, beltY - 78, 56, 22);
    ctx.strokeRect(gateX - 28, beltY - 78, 56, 22);
    ctx.fillStyle = ink;
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillText('GATE', gateX - 15, beltY - 63);

    // Active Photocell Card on Belt
    if (cardIdx < shift.cards.length) {
      const c = shift.cards[cardIdx];
      const res = scoreCard(weights, c);
      const cardX = convX + (convW - 92) * Math.min(cardProgress / 0.62, 1) * 0.68 - 32;
      const cardY = beltY - 50;

      ctx.fillStyle = surface;
      ctx.strokeStyle = state === 'correction' ? errCol : (c.t === 1 ? posCol : negCol);
      ctx.lineWidth = 2;
      ctx.fillRect(cardX, cardY, 64, 46);
      ctx.strokeRect(cardX, cardY, 64, 46);

      ctx.fillStyle = ink;
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`${c.code} [${c.t > 0 ? '+1' : '−1'}]`, cardX + 5, cardY + 15);
      ctx.fillStyle = muted;
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText(`x:(${c.x1},${c.x2})`, cardX + 5, cardY + 30);
      ctx.fillStyle = res.correct ? okCol : errCol;
      ctx.fillText(`z:${res.z.toFixed(1)}`, cardX + 5, cardY + 42);
    }

    // Sparks
    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
  }

  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;
    step(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // Event bindings
  document.querySelectorAll('.btn-step').forEach((btn) => {
    btn.addEventListener('click', () => {
      adjustParam(btn.dataset.param, parseFloat(btn.dataset.delta));
    });
  });

  btnTrain.addEventListener('click', applyRuleNudge);

  btnMute.addEventListener('click', () => {
    const next = !AUDIO.isMuted();
    AUDIO.setMuted(next);
    btnMute.textContent = next ? '🔇' : '🔊';
  });

  btnPause.addEventListener('click', () => {
    if (state === 'playing' || state === 'correction') {
      const prevState = state;
      state = 'paused';
      syncHud();
      overlay.hidden = false;
      overlayStats.hidden = true;
      overlayKicker.textContent = 'Paused';
      overlayTitle.textContent = 'Shift Paused';
      overlayDesc.textContent = 'Resume calibration or restart this shift.';
      btnPrimaryOverlay.textContent = 'Resume';
      btnPrimaryOverlay.onclick = () => {
        state = prevState;
        overlay.hidden = true;
        syncHud();
      };
      btnSecondaryOverlay.hidden = false;
      btnSecondaryOverlay.textContent = 'Restart Shift';
      btnSecondaryOverlay.onclick = () => startShift(shiftIdx);
    }
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'q') adjustParam('w1', 0.2);
    if (k === 'a') adjustParam('w1', -0.2);
    if (k === 'w') adjustParam('w2', 0.2);
    if (k === 's') adjustParam('w2', -0.2);
    if (k === 'e') adjustParam('b', 0.2);
    if (k === 'd') adjustParam('b', -0.2);
    if (e.code === 'Space' && state === 'correction') {
      e.preventDefault();
      applyRuleNudge();
    }
    if (k === 'p' && !btnPause.disabled) {
      btnPause.click();
    }
  });

  btnPrimaryOverlay.onclick = () => startShift(0);
  syncConsole();
  syncHud();
  requestAnimationFrame(loop);
})();
