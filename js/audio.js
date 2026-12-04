/* =========================================================
 *  Web Audio API 절차적 사운드 엔진 — 야간 당직실 (NIGHT SCHOOL)
 *  외부 음원 의존성 없음 · 2003 한국 고등학교 야간 당직실 사운드스케이프
 * ========================================================= */
window.Sound = (() => {
  let ctx = null, comp = null, master = null, sfxBus = null, ambBus = null, revBus = null;
  let muted = false, ambientOn = true, volume = 0.85;
  let ambientRunning = false, currentDay = 1;
  let clockTimer = null, nightEventTimer = null, rainSrc = null, fluoOsc = null;
  let noiseBuf = null, brownBuf = null;
  let mirrorNodes = null, lastHeartAt = 0, lastHoverAt = 0;
  let bgmEl = null, bgmTrack = null, bgmFadeTimer = null;
  let bgmDuck = false, bgmVol = 0.85, sfxVol = 0.85;

  function bgmTargetVol() {
    if (muted) return 0;
    const base = Math.max(0, Math.min(1, volume * bgmVol * 0.28));
    return bgmDuck ? base * 0.3 : base;
  }
  function setDuck(active) {
    bgmDuck = !!active;
    if (bgmEl) fadeBgmTo(bgmTargetVol(), bgmDuck ? 250 : 600);
  }
  function setBgmVolume(v) {
    bgmVol = Math.max(0, Math.min(1, Number(v)));
    if (bgmEl) fadeBgmTo(bgmTargetVol(), 120);
  }
  function setSfxVolume(v) {
    sfxVol = Math.max(0, Math.min(1, Number(v)));
    if (sfxBus && ctx) sfxBus.gain.setTargetAtTime(sfxVol, ctx.currentTime, 0.04);
  }
  function fadeBgmTo(target, ms = 600, onDone) {
    if (!bgmEl) { if (onDone) onDone(); return; }
    clearInterval(bgmFadeTimer);
    const start = bgmEl.volume;
    const steps = Math.max(1, Math.round(ms / 40));
    let i = 0;
    bgmFadeTimer = setInterval(() => {
      i++;
      if (!bgmEl) { clearInterval(bgmFadeTimer); return; }
      const t = i / steps;
      bgmEl.volume = Math.max(0, Math.min(1, start + (target - start) * t));
      if (i >= steps) {
        clearInterval(bgmFadeTimer);
        if (onDone) onDone();
      }
    }, 40);
  }
  function playBGM(track) {
    if (!track) return;
    if (bgmTrack === track && bgmEl) {
      if (bgmEl.paused) bgmEl.play().catch(() => {});
      fadeBgmTo(bgmTargetVol(), 500);
      return;
    }
    stopBGM(true);
    bgmTrack = track;
    try {
      const a = new Audio('assets/audio/' + track + '.mp3');
      a.loop = true;
      a.volume = 0;
      bgmEl = a;
      a.play().then(() => {
        if (bgmEl === a) fadeBgmTo(bgmTargetVol(), 900);
      }).catch(() => {});
    } catch (e) {}
  }
  function stopBGM(immediate = false) {
    clearInterval(bgmFadeTimer);
    if (!bgmEl) { bgmTrack = null; return; }
    const old = bgmEl;
    bgmEl = null;
    bgmTrack = null;
    if (immediate) {
      try { old.pause(); old.src = ''; } catch (e) {}
      return;
    }
    const start = old.volume;
    let i = 0;
    const t = setInterval(() => {
      i++;
      old.volume = Math.max(0, start * (1 - i / 10));
      if (i >= 10) {
        clearInterval(t);
        try { old.pause(); old.src = ''; } catch (e) {}
      }
    }, 40);
  }

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.18;
    comp.connect(ctx.destination);

    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(comp);

    sfxBus = ctx.createGain(); sfxBus.gain.value = 1.0; sfxBus.connect(master);
    ambBus = ctx.createGain(); ambBus.gain.value = ambientOn ? 0.85 : 0; ambBus.connect(master);

    const conv = ctx.createConvolver();
    conv.buffer = makeImpulse(2.0, 3.0);
    revBus = ctx.createGain();
    revBus.gain.value = 0.45;
    revBus.connect(conv);
    conv.connect(master);

    noiseBuf = makeWhiteNoise(2.5);
    brownBuf = makeBrownNoise(3.0);
  }

  function resume() {
    init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function makeWhiteNoise(sec) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function makeBrownNoise(sec) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.2;
    }
    return buf;
  }

  function makeImpulse(sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }

  function tone(freq, dur, type = 'sine', vol = 0.15, delay = 0, bus = sfxBus, endFreq = null) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.03);
  }

  function noise(dur, freq, q = 1, vol = 0.12, delay = 0, filterType = 'bandpass', bus = sfxBus) {
    if (!ctx || muted || !noiseBuf) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, t);
    flt.Q.setValueAtTime(q, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(bus || sfxBus);
    src.start(t); src.stop(t + dur + 0.04);
  }

  /* ---------- 기본 UI / 서류 사운드 ---------- */
  function click() { tone(760, 0.045, 'triangle', 0.09, 0, sfxBus, 320); }
  function hover() {
    if (!ctx || muted) return;
    const now = performance.now();
    if (now - lastHoverAt < 90) return;
    lastHoverAt = now;
    tone(1100, 0.025, 'sine', 0.022, 0, sfxBus, 820);
  }
  function paper() { noise(0.16, 2200, 0.9, 0.14); noise(0.12, 3400, 1.2, 0.08, 0.04); }
  function paperSoft() { noise(0.09, 2600, 1.1, 0.08); }
  function bookFlip() { paper(); noise(0.11, 1800, 1.4, 0.1, 0.08); }
  function cardClack() { tone(420, 0.05, 'square', 0.06, 0, sfxBus, 180); noise(0.04, 1500, 2, 0.08); }
  function docInteract(key, drag) {
    if (key === 'studentId') cardClack();
    else if (key === 'registry' || key === 'yearbook') bookFlip();
    else drag ? paperSoft() : paper();
  }

  function stamp(choice) {
    if (choice === 'pass') {
      tone(130, 0.14, 'sine', 0.25, 0, sfxBus, 55);
      noise(0.08, 900, 1.5, 0.18);
      tone(520, 0.09, 'triangle', 0.08, 0.04, revBus, 660);
    } else if (choice === 'check') {
      tone(440, 0.08, 'triangle', 0.12, 0, sfxBus, 550);
      tone(587, 0.09, 'triangle', 0.1, 0.07, sfxBus);
    } else {
      tone(100, 0.18, 'sawtooth', 0.18, 0, sfxBus, 45);
      noise(0.1, 650, 1.2, 0.2);
    }
  }

  function knock(eerieMode = false) {
    const gap = eerieMode ? 0.24 : 0.15;
    for (let i = 0; i < 3; i++) {
      tone(145 - i * 8, 0.09, 'triangle', 0.16, i * gap, revBus, 65);
      noise(0.06, 700, 1.6, 0.12, i * gap, 'bandpass', revBus);
    }
  }

  function footstepsExit(type) {
    if (type === 'vanish') {
      noise(0.45, 500, 0.8, 0.09, 0, 'lowpass', revBus);
      return;
    }
    for (let i = 0; i < 4; i++) {
      noise(0.08, 950 - i * 80, 1.4, 0.09 * (1 - i * 0.18), i * 0.22, 'bandpass', revBus);
    }
  }

  function slipperDrag() {
    noise(0.28, 1200, 1.8, 0.07, 0, 'bandpass', revBus);
    noise(0.26, 1050, 1.8, 0.06, 0.42, 'bandpass', revBus);
  }

  function abacus(neg = false) {
    tone(neg ? 290 : 680, 0.06, 'triangle', 0.09, 0, sfxBus);
  }

  function voiceBlip(v) {
    if (!ctx || muted) return;
    let base = 240;
    if (v && v.gender === 'f') base = 360;
    if (v && v.role === 'staff') base = 200;
    tone(base + (Math.random() * 40 - 20), 0.032, 'triangle', 0.045, 0, sfxBus);
  }

  /* ---------- 학교 전용 사운드 ---------- */
  function cctvSwitch() {
    noise(0.07, 3200, 0.7, 0.16);
    tone(1800, 0.03, 'square', 0.05, 0, sfxBus, 600);
  }

  function phoneRing() {
    if (!ctx || muted) return;
    // 2003 한국 유선전화 따르릉 (이중 톤 펄스)
    for (let i = 0; i < 6; i++) {
      const d = i * 0.07;
      tone(1050, 0.045, 'triangle', 0.11, d, revBus);
      tone(1320, 0.045, 'triangle', 0.09, d + 0.02, revBus);
    }
  }

  function paChime() {
    // 교내 방송 차임벨 (딩-동-댕-동)
    const notes = [523.25, 659.25, 783.99, 523.25];
    notes.forEach((f, i) => tone(f, 0.48, 'sine', 0.12, i * 0.32, revBus));
  }

  function schoolBell() {
    // Harbor warning bell: a slow bronze peal.
    for (let i = 0; i < 3; i++) {
      tone(392, 1.2, 'sine', 0.16, i * 1.15, revBus, 350);
      tone(784, 0.8, 'triangle', 0.07, i * 1.15, revBus, 710);
    }
  }

  function pianoNote(eerieMode = true) {
    const notes = eerieMode ? [293.66, 311.13, 277.18, 261.63] : [261.63, 329.63, 392.0];
    notes.forEach((f, i) => {
      tone(f, 1.3, 'triangle', 0.085, i * 0.55, revBus);
      tone(f * 2, 0.9, 'sine', 0.03, i * 0.55, revBus);
    });
  }

  function basketball() {
    for (let i = 0; i < 3; i++) {
      tone(125, 0.12, 'sine', 0.09, i * 0.45, revBus, 55);
      noise(0.05, 420, 2.2, 0.06, i * 0.45, 'bandpass', revBus);
    }
  }

  function clockTick() {
    if (!ctx || muted || !ambientOn) return;
    noise(0.018, 3800, 3.0, 0.035, 0, 'highpass', ambBus);
  }

  /* ---------- 감식기 / 위험도 / 괴담 ---------- */
  function reveal() { tone(540, 0.2, 'sine', 0.1, 0, revBus, 860); }
  function startMirrorHum() {
    if (!ctx || muted || mirrorNodes) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 110;
    g.gain.value = 0.035;
    o.connect(g); g.connect(sfxBus);
    o.start();
    mirrorNodes = { o, g };
  }
  function updateMirrorProximity(prox, isAnomaly) {
    if (!ctx || !mirrorNodes) return;
    mirrorNodes.o.frequency.setTargetAtTime(110 + prox * (isAnomaly ? 180 : 60), ctx.currentTime, 0.06);
    if (isAnomaly && prox > 0.6) heartbeat(prox * 100);
  }
  function stopMirrorHum() {
    if (!mirrorNodes) return;
    try { mirrorNodes.o.stop(); } catch (e) {}
    mirrorNodes = null;
  }

  function heartbeat(risk = 50) {
    if (!ctx || muted) return;
    const now = performance.now();
    const minGap = risk > 75 ? 480 : 800;
    if (now - lastHeartAt < minGap) return;
    lastHeartAt = now;
    const vol = 0.1 + Math.min(0.18, risk / 500);
    tone(58, 0.14, 'sine', vol, 0, sfxBus, 36);
    tone(52, 0.16, 'sine', vol * 0.85, 0.17, sfxBus, 32);
  }

  function eerie() {
    tone(196, 1.1, 'sawtooth', 0.05, 0, revBus, 185);
    tone(207, 1.1, 'sine', 0.07, 0.05, revBus, 195);
  }
  function yokaiReveal() {
    eerie();
    noise(0.35, 1800, 0.8, 0.14, 0, 'bandpass', revBus);
  }
  function wrong() {
    tone(210, 0.18, 'sawtooth', 0.12, 0, sfxBus, 150);
    tone(155, 0.25, 'sawtooth', 0.12, 0.14, sfxBus, 110);
  }
  function good() {
    tone(523.25, 0.12, 'triangle', 0.1, 0, sfxBus);
    tone(659.25, 0.18, 'triangle', 0.1, 0.09, sfxBus);
  }
  function coin() {
    tone(987, 0.09, 'sine', 0.09, 0, sfxBus);
    tone(1318, 0.15, 'sine', 0.09, 0.07, sfxBus);
  }
  function loreUnlock() {
    tone(440, 0.16, 'triangle', 0.1, 0, revBus);
    tone(554.37, 0.16, 'triangle', 0.1, 0.1, revBus);
    tone(659.25, 0.3, 'triangle', 0.11, 0.2, revBus);
  }
  function gong() {
    tone(130, 1.4, 'sine', 0.14, 0, revBus, 98);
    tone(260, 0.9, 'triangle', 0.06, 0, revBus, 195);
  }
  function endingTheme(toneName) {
    const seq = toneName === 'blood' ? [220, 207, 196, 146] :
                toneName === 'loop'  ? [330, 311, 330, 293] :
                toneName === 'truth' ? [261, 329, 392, 523] :
                                       [293, 349, 440, 523];
    seq.forEach((f, i) => tone(f, 0.9, 'triangle', 0.1, i * 0.38, revBus));
  }

  /* ---------- 2003 당직실 배경음 ---------- */
  function startAmbient(dayNum = 1) {
    currentDay = dayNum;
    if (!ctx) return;
    if (ambientRunning) return;
    ambientRunning = true;

    // Low surf and sea wind through the existing ambient bus.
    if (brownBuf && !rainSrc) {
      const src = ctx.createBufferSource();
      src.buffer = brownBuf; src.loop = true;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass'; flt.frequency.value = 560;
      const g = ctx.createGain(); g.gain.value = 0.11;
      src.connect(flt); flt.connect(g); g.connect(ambBus);
      src.start();
      rainSrc = src;
    }

    // Do not play the school fluorescent hum or clock in the harbor.

    const eventLoop = () => {
      if (!ambientRunning) return;
      if (ambientOn && !muted) {
        const r = Math.random();
        if (r < 0.28) noise(1.4, 480, 0.8, 0.05, 0, 'lowpass', ambBus); // breaking wave
        else if (r < 0.42) {
          tone(720, 0.25, 'sine', 0.025, 0, revBus, 880); // distant gull
          tone(590, 0.3, 'sine', 0.018, 0.22, revBus, 520);
        } else if (r < 0.56) noise(0.38, 310, 1.1, 0.04, 0, 'bandpass', ambBus); // pier creak
      }
      nightEventTimer = setTimeout(eventLoop, 9000 + Math.random() * 9000);
    };
    nightEventTimer = setTimeout(eventLoop, 5000);
  }

  function stopAmbient() {
    ambientRunning = false;
    clearTimeout(clockTimer);
    clearTimeout(nightEventTimer);
    stopMirrorHum();
    if (rainSrc) { try { rainSrc.stop(); } catch (e) {} rainSrc = null; }
    if (fluoOsc) { try { fluoOsc.stop(); } catch (e) {} fluoOsc = null; }
  }

  function setMuted(m) {
    muted = !!m;
    if (muted) stopMirrorHum();
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.04);
    if (bgmEl) fadeBgmTo(bgmTargetVol(), 120);
    if (window.Voice) Voice.setMuted(muted);
  }
  function setAmbient(on) {
    ambientOn = !!on;
    if (ambBus && ctx) ambBus.gain.setTargetAtTime(ambientOn ? 0.85 : 0, ctx.currentTime, 0.08);
    // Ambient switch controls only the ambience bus; BGM has its own volume.
  }
  function setVolume(v) {
    volume = Math.max(0, Math.min(1, Number(v)));
    if (master && ctx && !muted) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.04);
    if (bgmEl) bgmEl.volume = bgmTargetVol();
  }
  function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  return {
    resume, click, hover, paper, paperSoft, bookFlip, cardClack, docInteract,
    stamp, knock, footstepsExit, slipperDrag, abacus, voiceBlip,
    cctvSwitch, phoneRing, paChime, schoolBell, pianoNote, basketball,
    reveal, startMirrorHum, updateMirrorProximity, stopMirrorHum, heartbeat,
    eerie, yokaiReveal, wrong, good, coin, loreUnlock, gong, endingTheme,
    startAmbient, stopAmbient, playBGM, stopBGM, setDuck, setBgmVolume, setSfxVolume, setMuted, setAmbient, setVolume, vibrate,
    get muted() { return muted; },
    get ambientOn() { return ambientOn; },
    get volume() { return volume; }
  };
})();
