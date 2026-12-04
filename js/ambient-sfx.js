/* =========================================================
 *  야간 당직실 (NIGHT SCHOOL) 사운드 엔진 (AmbientSfx)
 *  - 복도 운동화/실내화, 유리문·교실문 노크, 문손잡이, 빗소리·시계·형광등·책상 끌림
 * ========================================================= */
window.AmbientSfx = (() => {
  let sfxVol = 0.8;
  let audioCtx = null;
  let noiseBuf = null;
  const activeEls = new Set();
  const timers = new Set();

  function isMuted() { return !!(window.Sound && window.Sound.muted); }
  function masterVol() {
    if (isMuted()) return 0;
    const base = window.Sound ? window.Sound.volume : 0.85;
    return Math.max(0, Math.min(1, base * sfxVol));
  }
  function setVolume(v) {
    sfxVol = Math.max(0, Math.min(1, Number(v)));
    activeEls.forEach(a => { try { a.volume = masterVol() * (a._scale || 0.6); } catch (e) {} });
  }
  function ensureCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    if (!noiseBuf && audioCtx) {
      const len = Math.floor(audioCtx.sampleRate * 1.5);
      noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return audioCtx;
  }
  function synthTone(freq, dur, type = 'sine', gain = 0.1, delay = 0, endFreq = null) {
    const vol = masterVol(); if (vol <= 0) return;
    const ctx = ensureCtx(); if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * vol), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.03);
  }
  function synthNoise(dur, freq, q = 1.2, gain = 0.08, delay = 0, filterType = 'bandpass') {
    const vol = masterVol(); if (vol <= 0) return;
    const ctx = ensureCtx(); if (!ctx || !noiseBuf) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter(); flt.type = filterType;
    flt.frequency.setValueAtTime(freq, t); flt.Q.setValueAtTime(q, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * vol), t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(t); src.stop(t + dur + 0.03);
  }
  function playFile(relName, scale = 0.55, onFail = null) {
    const vol = masterVol(); if (vol <= 0) return null;
    try {
      const a = new Audio(`assets/audio/sfx/visitor/${relName}.mp3`);
      a._scale = scale; a.volume = Math.max(0, Math.min(1, vol * scale));
      activeEls.add(a);
      const clean = () => activeEls.delete(a);
      a.addEventListener('ended', clean, { once: true });
      a.addEventListener('error', () => { clean(); if (onFail) onFail(); }, { once: true });
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(err => { clean(); if (err && err.name !== 'NotAllowedError' && onFail) onFail(); });
      return a;
    } catch (e) { if (onFail) onFail(); return null; }
  }
  function schedule(fn, ms) {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id); return id;
  }
  function stopAll() {
    timers.forEach(id => clearTimeout(id)); timers.clear();
    activeEls.forEach(a => { try { a.pause(); a.src = ''; } catch (e) {} });
    activeEls.clear();
  }

  function playFootsteps(loc = 'school', speed = 'normal', exiting = false) {
    if (speed === 'silent' || masterVol() <= 0) return;
    const file = speed === 'fast' ? 'footsteps_fast' : speed === 'slow' ? 'footsteps_slow' : 'footsteps_normal';
    playFile(file, exiting ? 0.34 : 0.48, () => {
      const steps = speed === 'fast' ? 4 : 3;
      const gap = speed === 'fast' ? 0.15 : speed === 'slow' ? 0.34 : 0.24;
      for (let i = 0; i < steps; i++) {
        const vol = exiting ? 0.06 * (1 - i * 0.2) : 0.05 + i * 0.015;
        synthNoise(0.06, 780 - i * 35, 1.5, vol, i * gap);
      }
    });
  }
  function playKnock(loc = 'school', count = 1) {
    if (masterVol() <= 0) return;
    const doOnce = delayMs => schedule(() => {
      playFile('knock_wood', 0.55, () => {
        for (let i = 0; i < 3; i++) {
          synthTone(410 - i * 12, 0.05, 'sine', 0.11, i * 0.14, 210);
          synthNoise(0.04, 1750, 1.9, 0.07, i * 0.14);
        }
      });
    }, delayMs);
    doOnce(0);
    if (count > 1) doOnce(410);
  }
  function playDoor() {
    if (masterVol() <= 0) return;
    playFile('door_handle', 0.42, () => {
      synthTone(220, 0.05, 'triangle', 0.09, 0, 110);
      synthNoise(0.08, 950, 1.4, 0.06, 0.06);
    });
  }
  function playPaperSlide() {
    if (masterVol() <= 0) return;
    synthNoise(0.14, 2400, 1.0, 0.09, 0);
    synthNoise(0.1, 3200, 1.3, 0.05, 0.05);
  }
  function playTerminalCheck() {
    if (masterVol() <= 0) return;
    synthTone(130, 0.12, 'sine', 0.14, 0, 58);
  }

  function playAmbientEvent(type) {
    if (masterVol() <= 0) return;
    if (type === 'wave') synthNoise(1.5, 460, 0.7, 0.055, 0, 'bandpass');
    else if (type === 'gull') { synthTone(680, 0.22, 'sine', 0.035, 0, 820); synthTone(550, 0.3, 'sine', 0.025, 0.18, 480); }
    else if (type === 'wood') { synthTone(110, 0.3, 'triangle', 0.035, 0, 70); synthNoise(0.32, 430, 1.1, 0.035, 0.05); }
    else if (type === 'clock') { if (window.Sound && Sound.clockTick) Sound.clockTick(); else synthNoise(0.018, 3800, 3.0, 0.03, 0, 'highpass'); }
    else if (type === 'rain') synthNoise(1.2, 1200, 0.7, 0.03, 0, 'bandpass');
    else if (type === 'fluorescent') synthTone(120, 0.5, 'sawtooth', 0.015, 0);
    else if (type === 'deskScrape') synthNoise(0.24, 340, 2.4, 0.04, 0, 'bandpass');
    else if (type === 'distantDoor') { synthTone(105, 0.09, 'sine', 0.045, 0, 48); synthNoise(0.06, 500, 1.4, 0.03, 0.02); }
    else if (type === 'paStatic') synthNoise(0.16, 2200, 1.1, 0.025, 0, 'bandpass');
  }

  return { setVolume, stopAll, playFootsteps, playKnock, playDoor, playPaperSlide, playTerminalCheck, playAmbientEvent };
})();
