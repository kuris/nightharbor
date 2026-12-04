/* =========================================================
 *  해적섬 야간 검문소 (NIGHT HARBOR) — 메인 게임 엔진
 *  Night School 검문 루프를 활용한 1715년 항구 근무 시스템
 * ========================================================= */
(() => {
  'use strict';
  const D = window.GAME_DATA;
  const CFG = D.config;
  const IMG_DIR = 'assets/img/';
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const isMobile = () => window.matchMedia('(max-width: 768px)').matches;

  const FORM_NAMES = {
    wonhon: '1615년 미귀가 원혼 — 이상 반응 감지',
    ghost: '거울/화장실 괴담 존재 — 비정상 생체 반응',
    anomaly: '신원 불일치 / 그림자 미검출 이상 존재'
  };

  /* ---------------- 상태 ---------------- */
  let S = null;
  let cur = null;
  let busy = false;
  let zTop = 20;
  let mirrorActive = false;
  let settleTransitioning = false;
  let settleIsLast = false;
  let storageWarned = false;
  const ENABLE_SETTLE_INTERSTITIAL = false;
  const docs = {};

  function notifyStorageUnavailable() {
    if (storageWarned || (Store.isWritable && Store.isWritable())) return;
    storageWarned = true;
    toast('브라우저 저장이 제한되어 새로고침 시 이어하기가 불가능합니다. 현재 플레이는 계속할 수 있습니다.', '', 4200);
  }

  const newState = () => ({
    dayIdx: 0,
    score: CFG.startScore,
    warnings: 0,
    risk: 0,
    flags: {},
    miniGames: {},
    stats: { correct: 0, wrong: 0, total: 0, anomaliesFound: 0, anomaliesMissed: 0, ruleViolations: 0 },
    dayLog: null,
    visitorIdx: 0
  });
  const day = () => D.days[S.dayIdx];

  /* ---------------- 이미지 탐색 ---------------- */
  const imgCache = {};
  function findImage(base) {
    if (!base) return Promise.resolve(null);
    if (imgCache[base] !== undefined) return Promise.resolve(imgCache[base]);
    const file = (D.images || {})[base];
    if (!file) { imgCache[base] = null; return Promise.resolve(null); }
    return new Promise(resolve => {
      const src = IMG_DIR + file;
      const im = new Image();
      im.onload = () => { imgCache[base] = src; resolve(src); };
      im.onerror = () => { imgCache[base] = null; resolve(null); };
      im.src = src;
    });
  }
  function cssUrl(src) {
    try { return `url("${new URL(src, document.baseURI).href}")`; } catch (e) { return `url("${src}")`; }
  }
  function preloadArt() {
    findImage('title').then(src => {
      if (src) { const t = $('#screen-title'); t.style.setProperty('--title-img', cssUrl(src)); t.classList.add('has-img'); }
    });
    findImage('scene-bg').then(src => {
      if (src) { const s = $('#scene'); s.style.setProperty('--scene-img', cssUrl(src)); s.classList.add('has-img'); }
    });
    findImage('desk').then(src => {
      if (src) { const d = $('#desk-surface'); d.style.setProperty('--desk-img', cssUrl(src)); d.classList.add('has-img'); }
    });
    Object.keys(D.images || {}).forEach(k => findImage(k));
  }

  async function portraitHTML(v, form) {
    const imgKey = v.imgBase || v.id;
    const human = await findImage(imgKey);
    if (!form) {
      return human
        ? { html: `<img src="${human}" alt="${v.name}" draggable="false">`, img: true }
        : { html: Portraits.render(v.look, null), img: false };
    }
    const tsrc = await findImage(v.id + '-true');
    if (tsrc) return { html: `<img src="${tsrc}" alt="" draggable="false">`, img: true };
    if (human) {
      return { html: `<img class="morph-${form}" src="${human}" alt="" draggable="false">`, img: true };
    }
    return { html: Portraits.render(v.look, form), img: false };
  }

  /* ---------------- 화면 전환 / 모달 / 토스트 ---------------- */
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    $('#' + id).classList.add('active');
  }
  function toast(msg, type = '', ms = 3200) {
    const t = el('div', 'toast ' + type, msg);
    $('#toast-layer').appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 350); }, ms);
  }
  function openModal(html) {
    $('#modal-body').innerHTML = html;
    $('#modal').classList.add('open');
    $('#modal').setAttribute('aria-hidden', 'false');
  }
  window.openGameModal = openModal;
  function closeModal() {
    $('#modal').classList.remove('open');
    $('#modal').setAttribute('aria-hidden', 'true');
  }
  function flash(type) {
    const f = $('#fx-flash');
    f.className = ''; void f.offsetWidth; f.className = type;
  }

  /* ---------------- 사운드 & 접근성 설정 ---------------- */
  function applyAccessibility() {
    const st = Store.getSettings();
    const app = $('#app');
    app.classList.toggle('no-flicker', !!st.noFlicker);
    app.classList.toggle('no-shake', !!st.noShake);
    app.classList.toggle('large-text', !!st.largeText);
    const animOff = st.fastMode || st.visitorAnim === 'off';
    const animSimple = !animOff && st.visitorAnim === 'simple';
    app.classList.toggle('anim-off', animOff);
    app.classList.toggle('anim-simple', animSimple);
    if (window.AmbientSfx) AmbientSfx.setVolume(st.ambientSfxVolume ?? 0.8);
    if (window.SceneEffects) SceneEffects.setLevel(st.sceneFx || 'normal');
  }
  function syncSoundButtons() {
    const m = Sound.muted;
    ['#btn-mute', '#btn-mute-title'].forEach(s => {
      const b = $(s);
      if (b) { b.textContent = m ? '🔇' : '🔊'; b.classList.toggle('off', m); }
    });
    const amb = $('#btn-ambient');
    if (amb) amb.classList.toggle('off', !Sound.ambientOn);
  }
  function toggleMute() {
    Sound.resume();
    Sound.setMuted(!Sound.muted);
    Store.setSettings({ muted: Sound.muted });
    syncSoundButtons();
  }
  function toggleAmbient() {
    Sound.resume();
    Sound.setAmbient(!Sound.ambientOn);
    Store.setSettings({ ambient: Sound.ambientOn });
    syncSoundButtons();
    toast(Sound.ambientOn ? '🌙 항구 환경음을 켰습니다.' : '항구 환경음을 껐습니다.', '', 1600);
  }

  /* ---------------- 콘솔 탭 전환 (서류 / 망원경 / 전화·방송) ---------------- */
  function switchConsole(mode) {
    Sound.resume(); Sound.click();
    document.querySelectorAll('.con-tab').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
    document.querySelectorAll('.mode-panel').forEach(p => p.classList.remove('active'));
    const target = $('#panel-' + mode);
    if (target) target.classList.add('active');
    if (mode === 'cctv') CCTV.selectCam(CCTV.CHANNELS[0].id);
  }

  /* =========================================================
   *  타이틀
   * ========================================================= */
  function refreshTitle() {
    $('#btn-continue').disabled = !Store.getSave();
    $('#codex-count').textContent = `(${Store.getLore().length}/${D.lore.length})`;
    $('#endings-count').textContent = `(${Store.getEndings().length}/${D.endings.length})`;
  }
  function newGame() {
    Sound.resume(); Sound.click();
    S = newState();
    Store.setSave(S);
    notifyStorageUnavailable();
    goIntro();
  }
  function continueGame() {
    Sound.resume(); Sound.click();
    const s = Store.getSave();
    if (!s) return;
    S = Object.assign(newState(), s);
    goIntro();
  }

  /* =========================================================
   *  일차 소개
   * ========================================================= */
  function goIntro() {
    const d = day();
    if (!S.dayLog || S.dayLog.day !== S.dayIdx) {
      S.dayLog = { day: S.dayIdx, entries: [], anomalies: 0, violations: 0, newLore: [] };
      S.visitorIdx = 0;
    }
    $('#intro-hanja').textContent = d.hanja;
    $('#intro-title').textContent = d.title;
    $('#intro-sub').textContent = `${d.subtitle} · 검은산호 항구`;
    $('#intro-story').innerHTML = d.intro.map(p => `<p>${p}</p>`).join('');
    $('#intro-events').innerHTML = '';
    $('#intro-bang').innerHTML = `<h3>항구 검문 수칙 <small>${d.date}</small></h3>${Rules.listHTML(d, false)}`;
    Store.setSave(S);
    show('screen-intro');
    Sound.resume(); Sound.gong();
  }

  /* =========================================================
   *  당직 시작
   * ========================================================= */
  function startDay() {
    Sound.resume(); Sound.click();
    const d = day();
    Rules.resetForDay();
    CCTV.resetForDay(d.date, d.clockStart);
    Comms.resetForDay();

    if (!Sound.ambientOn) Sound.setAmbient(false);
    Sound.startAmbient(d.id);
    Sound.playBGM('bgm_day_01');
    if (window.Voice) {
      Voice.stop(true);
      if (d.id === 1 && d.introVoice) Voice.play('intro_narration', d.introVoice, { priority: 2 });
    }

    $('#tb-day').textContent = `DAY ${d.id}`;
    $('#tb-date').textContent = d.subtitle;
    $('#tb-clock').textContent = d.clockStart;
    renderRulesPanel();

    const mb = $('#btn-mirror');
    mb.classList.toggle('locked', d.mirror === 'locked');
    setMirror(false);
    switchConsole('desk');
    updateTopbar();
    clearDesk(true);
    lockStamps(true);
    $('#speech-name').textContent = '항구 검문소';
    $('#speech-text').textContent = '방문객이 다가오는 중…';
    show('screen-game');
    $('#desk-hint').classList.remove('hide');
    $('#desk-hint').textContent = d.id === 1
      ? '선원 신분증·상륙 허가증·선원 명부를 대조하세요'
      : '서류를 끌어 나란히 놓고 대조하십시오';

    // 일차 시작 시 망원경 이상현상 및 방송 예약
    (d.cctvAnomalies || []).forEach((anom, idx) => {
      setTimeout(() => {
        if ($('#screen-game').classList.contains('active')) {
          CCTV.triggerAnomaly(anom);
          if (anom.voice && window.Voice) Voice.play(anom.id, anom.voice, { priority: 1 });
        }
      }, 2800 + idx * 6000);
    });

    if (window.VisitorAnim) VisitorAnim.cancel();
    if (window.SceneEffects) SceneEffects.start('harbor', Store.getSettings().sceneFx || 'normal');
    nextVisitor();
  }

  function renderRulesPanel() {
    const d = day();
    const panel = $('#rules-panel');
    panel.innerHTML = `<h3>항구 검문 수칙 <small>${d.date}</small></h3>${Rules.listHTML(d, true)}`;
    panel.querySelectorAll('.rule-check-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.ridx);
        const r = d.rules[idx];
        Sound.resume(); Sound.click();
        if (r && r.forged) {
          Rules.markForged(idx);
          S.flags.verifiedForgedRule = true;
          Sound.good();
          toast('⚓ 항구 관리인 확인: 위조된 검문 수칙입니다.', 'good', 3800);
          renderRulesPanel();
        }
      });
    });
  }

  function updateTopbar() {
    const d = day();
    $('#tb-score').textContent = S.score.toLocaleString();
    $('#tb-risk').textContent = `${S.risk}%`;
    $('#tb-risk-wrap').classList.toggle('high', S.risk >= 60);
    $('#tb-warn').textContent = S.warnings;
    $('#tb-visitor').textContent = `입항자 ${Math.min(S.visitorIdx + 1, d.visitors.length)} / ${d.visitors.length}`;
  }
  function bumpStat(sel) {
    const n = $(sel)?.parentElement;
    if (!n) return;
    n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump');
  }

  function addRisk(amount) {
    if (!amount) return;
    S.risk = clamp(S.risk + amount, 0, CFG.riskMax);
    updateTopbar();
    bumpStat('#tb-risk');
    if (S.risk >= 60) Sound.heartbeat(S.risk);
  }

  /* =========================================================
   *  방문객 등장 & 시간 진행
   * ========================================================= */
  async function nextVisitor() {
    const d = day();
    if (S.risk >= CFG.riskMax) {
      return showEnding('missing');
    }
    if (S.visitorIdx >= d.visitors.length) return endDay();

    const v = d.visitors[S.visitorIdx];
    HarborMini.restore(v);
    const presets = window.ANIMATION_PRESETS;
    const pattern = presets ? presets.pickPattern(v, d, S.visitorIdx) : null;
    const hesitationAction = presets ? presets.pickHesitationAction(v, d) : '';
    cur = { v, pattern, revealed: false, decided: false, ready: false, checked: false, asked: new Set() };
    busy = false;
    lockStamps(true);
    $('#speech-name').textContent = '항구 검문소';
    $('#speech-text').textContent = '방문객이 다가오는 중…';
    $('#question-list').innerHTML = '';
    updateTopbar();
    setMirror(false);

    // 방문객별 시간 갱신
    const [hh, mm] = (v.permit?.time || d.clockStart).split(':');
    const timeStr = (hh && mm) ? `${hh}:${mm.slice(0, 2)}` : d.clockStart;
    $('#tb-clock').textContent = timeStr;
    CCTV.setTime(d.date, timeStr);

    // 전화 / 방송 이벤트 트리거
    (d.phoneEvents || []).forEach(pe => {
      if (pe.atVisitor === S.visitorIdx) setTimeout(() => Comms.incomingCall(pe), 900);
    });
    (d.paEvents || []).forEach(pa => {
      if (pa.atVisitor === S.visitorIdx) {
        setTimeout(() => { Comms.incomingPA(pa); if (pa.lore) unlockLoreWithToast(pa.lore); }, 1400);
      }
    });

    $('#scene-caption').className = 'scene-caption';
    $('#lens').classList.remove('yokai');
    $('#lens-caption').textContent = '';
    $('#reveal').classList.remove('yokai', 'full');

    const unlockReady = () => {
      if (!cur || cur.v.id !== v.id || cur.decided) return;
      renderQuestions();
      cur.ready = true;
      lockStamps(false);
      if (d.id === 1 && S.visitorIdx === 0) {
        toast('💡 첫 방문: 신분증·상륙 허가증의 이름과 선박명을 선원 명부와 대조하세요.', '', 4500);
      }
    };

    if (window.VisitorAnim) {
      await VisitorAnim.playEntrance({
        visitor: v, dayData: d, index: S.visitorIdx, hospitalId: 'harbor',
        pattern, hesitationAction, isStatic: !!v.trueForm,
        settings: Store.getSettings(),
        onRenderPortrait: async () => {
          const [h, t] = await Promise.all([portraitHTML(v, null), portraitHTML(v, v.trueForm)]);
          if (!cur || cur.v.id !== v.id) return;
          const ph = $('#portrait-human'), pt = $('#portrait-true');
          ph.innerHTML = h.html; pt.innerHTML = t.html;
          [[ph, h], [pt, t]].forEach(([p, r]) => { p.className = 'portrait-wrap is-hidden' + (r.img ? ' img' : ''); });
          $('#reveal').classList.toggle('yokai', !!v.trueForm);
        },
        onShowDialogue: () => {
          if (!cur || cur.v.id !== v.id) return;
          say(v.title, v.dialogue);
          if (v.voice && window.Voice) Voice.play(v.id, v.voice, { priority: 2 });
        },
        onRenderDocs: () => {
          if (!cur || cur.v.id !== v.id || cur.decided) return;
          spawnDocs(v); Sound.paper();
        },
        onReady: unlockReady
      });
    } else {
      const [h, t] = await Promise.all([portraitHTML(v, null), portraitHTML(v, v.trueForm)]);
      if (!cur || cur.v.id !== v.id) return;
      const ph = $('#portrait-human'), pt = $('#portrait-true');
      ph.innerHTML = h.html; pt.innerHTML = t.html;
      [[ph, h], [pt, t]].forEach(([p, r]) => { p.className = 'portrait-wrap' + (r.img ? ' img' : ''); void p.offsetWidth; p.classList.add('enter'); });
      $('#reveal').classList.toggle('yokai', !!v.trueForm);
      Sound.knock(v.trueForm === 'wonhon');
      say(v.title, v.dialogue);
      setTimeout(() => {
        if (!cur || cur.v.id !== v.id || cur.decided) return;
        spawnDocs(v); Sound.paper(); unlockReady();
      }, 350);
    }
  }

  /* ---------------- 대사 (타자기) ---------------- */
  let typeTimer = null, sayQueue = [], typing = false, fullText = '';
  function say(name, lines, response = false) {
    $('#speech-name').textContent = name;
    $('#speech').classList.toggle('response', response);
    sayQueue = Array.isArray(lines) ? lines.slice() : [lines];
    nextLine();
  }
  function nextLine() {
    const txt = sayQueue.shift();
    if (txt == null) return;
    clearInterval(typeTimer);
    const box = $('#speech-text');
    fullText = txt;
    const st = Store.getSettings();
    const speedMode = st.fastMode ? 'instant' : (st.typeSpeed || 'normal');
    if (speedMode === 'instant') { finishTyping(); return; }
    const stepMs = speedMode === 'fast' ? 11 : 22;
    box.textContent = ''; typing = true;
    $('#speech').classList.remove('has-more');
    let i = 0;
    typeTimer = setInterval(() => {
      i++;
      box.textContent = fullText.slice(0, i);
      if (i % 3 === 0) Sound.voiceBlip(cur && cur.v);
      if (i >= fullText.length) finishTyping();
    }, stepMs);
  }
  function finishTyping() {
    clearInterval(typeTimer); typing = false;
    $('#speech-text').textContent = fullText;
    $('#speech').classList.toggle('has-more', sayQueue.length > 0);
  }
  function onSpeechClick() {
    if (typing) finishTyping();
    else if (sayQueue.length) { Sound.paperSoft(); nextLine(); }
  }

  function renderQuestions() {
    const box = $('#question-list'); box.innerHTML = '';
    (cur.v.questions || []).forEach((q, i) => {
      const b = el('button', 'q-chip', '💬 ' + q.q);
      b.addEventListener('click', () => {
        if (!cur || cur.decided) return;
        Sound.click();
        cur.asked.add(i); b.classList.add('asked');
        $('#speech-name').textContent = cur.v.title;
        sayQueue = [q.a]; nextLine();
      });
      box.appendChild(b);
    });
    HarborMini.buttonFor(cur.v);
  }

  /* =========================================================
   *  책상과 항구 서류
   * ========================================================= */
  const field = (lbl, val) => `<div class="field"><span class="lbl">${lbl}</span><span class="val">${val}</span></div>`;
  const sealHTML = txt => txt === '닻과 별 밀랍 인장'
    ? `<span class="wax-seal" title="${txt}" aria-label="${txt}">⚓</span>`
    : txt ? `<span class="seal-mark">${txt}</span>` : `<span class="seal-none">직인 없음</span>`;

  async function makeStudentId(v) {
    const sid = v.studentId;
    const photo = await portraitHTML(v, null);
    return `<div class="id-header"><span>⚓ 검은산호 항구 선원 신분증</span><small>${sid.issued}</small></div>
      <div class="id-body">
        <div class="id-photo">${photo.html}</div>
        <div class="id-fields">
          ${field('성명', sid.name)}
          ${field('등록번호', sid.idNo)}
          ${field('직책 / 선박', sid.cls)}
        </div>
      </div>
      <div class="seal-row"><span>Anno Domini 1715</span>${sealHTML(sid.seal)}</div>`;
  }

  function makePermit(p) {
    return `<div class="doc-title">상륙 허가증</div><div class="doc-sub">LANDING PERMIT · PORT BLACK CORAL</div>
      ${field('성명', p.name)}${field('선박명', p.cls)}${field('목적', p.reason)}${field('입항 시각', p.time)}${field('유효 기한', p.expires)}
      <div class="seal-row"><span>항구 관리인</span>${sealHTML(p.seal)}</div>`;
  }

  function makeShip(v) {
    return `<div class="doc-title">선박 등록증</div><div class="doc-sub">PORT BLACK CORAL · 1715</div>
      ${field('등록 선박', v.ship)}${field('명부 선박', v.manifestShip)}
      ${field('등재 선원', v.manifestName)}<div class="seal-row"><span>항구 선박 대장</span>${sealHTML('⚓')}</div>`;
  }

  function makeCargo(v) {
    return `<div class="doc-title">화물 목록</div><div class="doc-sub">CARGO MANIFEST</div>
      ${field('선박', v.ship)}${field('신고 품목', v.cargo)}
      <div class="seal-row"><span>선장 제출 원본</span>${sealHTML('⚓')}</div>`;
  }

  function makeRegistry() {
    const rows = D.registry.filter(r => r.fromDay <= day().id).map(r =>
      `<tr class="${r.missing ? 'missing' : ''} ${r.fromDay === day().id ? 'fresh' : ''}">
        <td>${r.name}</td><td>${r.cls}<br><small>${r.idNo}</small></td><td>${r.status}</td>
      </tr>`).join('');
    return `<div class="doc-title">선원 명부 · 항구 기록</div>
      <div class="reg-scroll"><table class="reg-table"><thead><tr><th>성명</th><th>직책/선박</th><th>상태</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function makeYearbook() {
    const items = D.yearbook.map(y => `<div class="yb-item"><b>[${y.year}] ${y.title}</b><br>${y.text}</div>`).join('');
    return `<div class="doc-title">항구 기록 · 특이사항</div><div class="reg-scroll">${items}</div>`;
  }

  function makeRulesDoc() {
    const d = day();
    return `<div class="doc-title">항구 검문 수칙 <small>${d.date}</small></div>${Rules.listHTML(d, false)}`;
  }

  function clearDesk(instant) {
    Object.keys(docs).forEach(k => {
      const n = docs[k];
      if (instant) n.remove();
      else { n.classList.remove('slide-in'); n.classList.add('slide-out'); setTimeout(() => n.remove(), 400); }
      delete docs[k];
    });
    $('#desk-tabs').innerHTML = '';
  }

  const LAYOUT = {
    pc: { studentId: [0.025, 0.055], permit: [0.35, 0.05], registry: [0.675, 0.06], ship: [0.675, 0.06], cargo: [0.675, 0.06], yearbook: [0.675, 0.06], rules: [0.2, 0.2] },
    mobile: { studentId: [0.03, 0.04], permit: [0.38, 0.05], registry: [0.1, 0.08], ship: [0.1, 0.08], cargo: [0.1, 0.08], yearbook: [0.15, 0.12], rules: [0.08, 0.06] }
  };

  async function spawnDocs(v) {
    const d = day();
    const sidHtml = await makeStudentId(v);
    const list = [
      { key: 'studentId', label: '선원 신분증', cls: 'student-id' + (v.studentId.old ? ' old-id' : ''), html: sidHtml },
      { key: 'permit', label: '상륙 허가증', cls: 'permit school-paper', html: makePermit(v.permit) },
      { key: 'ship', label: '선박 등록증', cls: 'ship school-paper', html: makeShip(v) },
      { key: 'cargo', label: '화물 목록', cls: 'cargo school-paper', html: makeCargo(v) }
    ];
    if (d.registry) list.push({ key: 'registry', label: '선원 명부', cls: 'registry school-paper', html: makeRegistry() });
    if (d.yearbook) list.push({ key: 'yearbook', label: '항구 기록', cls: 'yearbook', html: makeYearbook() });
    list.push({ key: 'rules', label: '검문 수칙', cls: 'rules-doc school-paper', html: makeRulesDoc(), mobileOnly: true });

    const surf = $('#desk-surface');
    const lay = isMobile() ? LAYOUT.mobile : LAYOUT.pc;
    const narrowDesk = !isMobile() && surf.clientWidth < 850;
    const tabs = $('#desk-tabs');
    tabs.innerHTML = '';

    list.forEach((it, i) => {
      if (!(it.mobileOnly && !isMobile())) {
        const n = el('div', 'doc slide-in ' + it.cls, it.html);
        n.dataset.key = it.key;
        n.style.setProperty('--rot', ((Math.random() * 5) - 2.5).toFixed(1) + 'deg');
        n.style.animationDelay = (i * 0.07) + 's';
        surf.appendChild(n);
        const [px, py] = narrowDesk && it.key !== 'studentId' ? [0.51, 0.055] : lay[it.key];
        setPos(n, px * surf.clientWidth, py * surf.clientHeight);
        n.style.zIndex = ++zTop;
        makeDraggable(n);
        docs[it.key] = n;
        if (!isMobile() && !(narrowDesk ? ['studentId', 'permit'] : ['studentId', 'permit', 'registry']).includes(it.key)) n.classList.add('stowed');
      }
      const tab = el('button', 'desk-tab' + (it.mobileOnly ? ' mobile-only' : ''), it.label);
      tab.dataset.key = it.key;
      tab.addEventListener('click', () => focusDoc(it.key));
      tabs.appendChild(tab);
    });
    if (isMobile() && docs.studentId) bringToFront(docs.studentId);
  }

  function setPos(n, x, y) {
    const surf = $('#desk-surface');
    const W = surf.clientWidth, H = surf.clientHeight, w = n.offsetWidth, h = n.offsetHeight;
    x = clamp(x, -w * 0.3, Math.max(0, W - w * 0.65));
    y = clamp(y, -h * 0.15, Math.max(0, H - Math.min(h, 75)));
    n.style.left = x + 'px'; n.style.top = y + 'px';
  }
  function bringToFront(n) {
    if (!n) return;
    n.style.zIndex = ++zTop;
    document.querySelectorAll('.desk-tab').forEach(t => t.classList.toggle('active', t.dataset.key === n.dataset.key));
  }
  function focusDoc(key) {
    switchConsole('desk');
    const n = docs[key];
    if (!n) return;
    if (!isMobile()) {
      if ($('#desk-surface').clientWidth < 850 && key !== 'studentId') {
        ['permit', 'registry', 'ship', 'cargo', 'yearbook'].forEach(k => docs[k]?.classList.toggle('stowed', k !== key));
      } else if (!['studentId', 'permit'].includes(key)) {
        ['registry', 'ship', 'cargo', 'yearbook'].forEach(k => docs[k]?.classList.toggle('stowed', k !== key));
      }
    }
    Sound.docInteract(key, false);
    bringToFront(n);
    if (isMobile()) {
      const surf = $('#desk-surface');
      setPos(n, (surf.clientWidth - n.offsetWidth) / 2, 8);
    }
    n.classList.remove('focus'); void n.offsetWidth; n.classList.add('focus');
  }
  function makeDraggable(n) {
    n.addEventListener('pointerdown', e => {
      if (e.button != null && e.button > 0) return;
      if (e.target.closest('.reg-scroll') && e.pointerType !== 'mouse') { bringToFront(n); return; }
      e.preventDefault();
      Sound.resume();
      bringToFront(n);
      Sound.docInteract(n.dataset.key, true);
      $('#desk-hint').classList.add('hide');
      const sx = e.clientX, sy = e.clientY, ox = n.offsetLeft, oy = n.offsetTop;
      let moved = false;
      try { n.setPointerCapture(e.pointerId); } catch (err) {}
      n.classList.add('dragging');
      const move = ev => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!moved && Math.hypot(dx, dy) > 6) { moved = true; Sound.paperSoft(); }
        setPos(n, ox + dx, oy + dy);
      };
      const up = () => {
        n.classList.remove('dragging');
        n.removeEventListener('pointermove', move);
        n.removeEventListener('pointerup', up);
        n.removeEventListener('pointercancel', up);
      };
      n.addEventListener('pointermove', move);
      n.addEventListener('pointerup', up);
      n.addEventListener('pointercancel', up);
    });
  }

  /* =========================================================
   *  사진 대조 및 이상 감식기 (M)
   * ========================================================= */
  let lensPos = { x: 0, y: 0 };
  function lensRadius() { return $('#lens').offsetWidth / 2 || 56; }
  function faceCenter() {
    const scene = $('#scene').getBoundingClientRect();
    const p = $('#portrait-human').getBoundingClientRect();
    return { x: p.left - scene.left + p.width * 0.5, y: p.top - scene.top + p.height * 0.38 };
  }
  function setMirror(on) {
    mirrorActive = on;
    $('#booth').classList.toggle('mirror-on', on);
    $('#btn-mirror').classList.toggle('active', on);
    if (on) {
      Sound.startMirrorHum();
      const fc = faceCenter();
      moveLens(fc.x + 25, fc.y + 15);
    } else {
      Sound.stopMirrorHum();
      $('#reveal').style.clipPath = 'circle(0px at -200px -200px)';
    }
  }
  function toggleMirror() {
    Sound.resume();
    if (day().mirror === 'locked') {
      Sound.wrong();
      toast('🔒 감식기는 DAY 2부터 항구 검문소에 지급됩니다.', 'bad');
      return;
    }
    if (!cur || cur.decided) return;
    setMirror(!mirrorActive);
    if (mirrorActive) Sound.reveal();
    else Sound.click();
  }
  function moveLens(x, y) {
    const scene = $('#scene');
    x = clamp(x, 0, scene.clientWidth); y = clamp(y, 0, scene.clientHeight);
    lensPos = { x, y };
    const lens = $('#lens');
    lens.style.left = x + 'px'; lens.style.top = y + 'px';
    const r = lensRadius();
    $('#reveal').style.clipPath = `circle(${r}px at ${x}px ${y}px)`;
    if (cur && !cur.decided) {
      const fc = faceCenter();
      const dist = Math.hypot(fc.x - x, fc.y - y);
      const prox = 1 - Math.min(1, dist / (r * 2.4));
      Sound.updateMirrorProximity(prox, !!cur.v.trueForm);
    }
    checkReveal();
  }
  function checkReveal() {
    if (!cur || cur.revealed || cur.decided) return;
    const fc = faceCenter();
    if (Math.hypot(fc.x - lensPos.x, fc.y - lensPos.y) < lensRadius() * 0.72) {
      cur.revealed = true;
      const v = cur.v, cap = $('#scene-caption'), lc = $('#lens-caption');
      if (v.trueForm) {
        Sound.yokaiReveal(); Sound.vibrate([90, 40, 160]);
        $('#lens').classList.add('yokai');
        lc.textContent = '이상 반응!';
        cap.textContent = '⚠ ' + (FORM_NAMES[v.trueForm] || '이상 반응 감지');
        cap.className = 'scene-caption show';
        $('#booth').classList.add('shake'); setTimeout(() => $('#booth').classList.remove('shake'), 450);
      } else {
        Sound.good();
        lc.textContent = '정상 생체';
        cap.textContent = '감식 결과: 정상 인간 (특이사항 없음)';
        cap.className = 'scene-caption show human';
        setTimeout(() => cap.classList.remove('show'), 2000);
      }
    }
  }
  function bindLens() {
    const scene = $('#scene');
    let dragging = false;
    const rel = e => { const r = scene.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    scene.addEventListener('pointerdown', e => {
      if (!mirrorActive) return;
      dragging = true;
      try { scene.setPointerCapture(e.pointerId); } catch (err) {}
      const p = rel(e); moveLens(p.x, p.y);
    });
    scene.addEventListener('pointermove', e => {
      if (!mirrorActive) return;
      if (dragging || e.pointerType === 'mouse') { const p = rel(e); moveLens(p.x, p.y); }
    });
    const end = () => { dragging = false; };
    scene.addEventListener('pointerup', end);
    scene.addEventListener('pointercancel', end);
  }

  /* =========================================================
   *  판정 (상륙 허가 / 재검문 / 상륙 거부)
   * ========================================================= */
  function lockStamps(lock) {
    $('#btn-pass').disabled = lock;
    $('#btn-check').disabled = lock;
    $('#btn-deny').disabled = lock;
  }

  function recheckIdentity() {
    if (!cur || !cur.ready || cur.decided || busy) return;
    Sound.resume();
    Sound.stamp('check');
    cur.checked = true;
    const findings = HarborRules.inspect(cur.v);
    const msg = findings.join(' ') || '서류·선원 명부·항구 기록이 일치한다.';
    toast(`🔍 재검문: ${msg}`, findings.length ? 'bad' : 'good', 4200);
    if (cur.v.questions && cur.v.questions.length && cur.asked.size === 0) {
      const q0 = cur.v.questions[0];
      cur.asked.add(0);
      say(cur.v.title, q0.a);
    }
  }

  function decide(choice) {
    if (!cur || !cur.ready || cur.decided || busy) return;
    Sound.resume();
    cur.decided = true; busy = true;
    lockStamps(true);
    finishTyping(); sayQueue = [];
    setMirror(false);

    const btn = choice === 'pass' ? $('#btn-pass') : $('#btn-deny');
    btn.classList.add('pressed'); setTimeout(() => btn.classList.remove('pressed'), 200);

    const permit = docs.permit;
    if (permit) {
      focusDoc('permit');
      const mark = el('div', 'stamp-mark ' + choice, choice === 'pass' ? '許' : '留');
      mark.style.setProperty('--srot', (Math.random() * 20 - 10).toFixed(1) + 'deg');
      setTimeout(() => {
        permit.appendChild(mark);
        Sound.stamp(choice); Sound.vibrate(45);
        const surf = $('#desk-surface'); surf.classList.remove('thud'); void surf.offsetWidth; surf.classList.add('thud');
      }, 100);
    }
    setTimeout(() => resolveDecision(choice), 720);
  }

  function getOutcome(v, choice) {
    const base = (v.outcomes && v.outcomes[choice]) || {};
    const o = Object.assign({ coins: [], flags: [], risk: 0 }, JSON.parse(JSON.stringify(base)));
    o.correct = base.correct !== undefined ? base.correct : (choice === HarborRules.verdict(v));
    if (!o.correct && !o.citation) {
      o.citation = choice === 'pass' ? (HarborRules.inspect(v).join(' ') || '항구 검문 수칙 위반') : '정상 방문객 상륙 거부 (오판)';
    }
    o.line = (v.lines && v.lines[choice]) || '...';
    o.epilogue = (v.epilogue && v.epilogue[choice]) || '';
    return o;
  }

  function unlockLoreWithToast(loreId) {
    if (loreId && Store.unlockLore(loreId)) {
      const l = D.lore.find(x => x.id === loreId);
      if (l) {
        if (S && S.dayLog) S.dayLog.newLore.push(l.title);
        setTimeout(() => {
          Sound.loreUnlock();
          toast(`📓 항구 비밀 기록에 「${l.title}」이(가) 기록되었습니다.`, 'lore', 3400);
        }, 700);
      }
    }
  }

  async function resolveDecision(choice) {
    const v = cur.v;
    const o = getOutcome(v, choice);
    S.stats.total++;
    if (o.correct) {
      S.stats.correct++;
    } else {
      S.stats.wrong++;
      S.warnings++;
      S.stats.ruleViolations++;
      if (S.dayLog) S.dayLog.violations++;
    }
    o.flags.forEach(f => { S.flags[f] = true; });
    if (o.risk) addRisk(o.risk);

    S.dayLog.entries.push({
      id: v.id, name: v.name, choice, correct: o.correct,
      citation: o.citation || null, coins: o.coins, epilogue: o.epilogue
    });

    say(v.title, o.line, true);
    if (choice === 'deny' && window.Voice && v.imgBase) {
      Voice.play('deny_' + v.id, 'characters/' + v.imgBase + '_deny.mp3', { priority: 3 });
    }
    if (o.fx === 'eerie') { Sound.yokaiReveal(); Sound.vibrate([60, 40, 120]); }
    if (o.fx === 'wisp') { flash('wisp'); }

    if (!o.correct) {
      Sound.wrong(); Sound.vibrate([30, 60, 30]);
      showCitation(o.citation);
      bumpStat('#tb-warn');
    } else if (o.coins.length) {
      Sound.coin();
      o.coins.forEach(c => toast(`🏅 ${c.label} +${c.amount.toLocaleString()}금화`, 'good'));
    }

    if (v.lore) unlockLoreWithToast(v.lore);
    updateTopbar();
    Store.setSave(Object.assign({}, S, { visitorIdx: S.visitorIdx + 1 }));

    await wait(2200);
    const exit = o.exit || 'exit';
    [$('#portrait-human'), $('#portrait-true')].forEach(p => { p.classList.remove('enter'); p.classList.add(exit); });
    Sound.footstepsExit(exit);
    clearDesk(false);
    Sound.paperSoft();
    await wait(exit === 'vanish' ? 1200 : 800);
    S.visitorIdx++;
    nextVisitor();
  }

  function showCitation(text) {
    const c = el('div', 'citation', `<h4>⚠ 항구 검문 수칙 위반</h4>${text}<br><small>수당 ${CFG.finePerMistake.toLocaleString()}금화가 차감됩니다.</small>`);
    $('#desk-surface').appendChild(c);
    setTimeout(() => { c.classList.add('out'); setTimeout(() => c.remove(), 450); }, 3200);
  }

  /* =========================================================
   *  항구 검문일지 정산
   * ========================================================= */
  function endDay() {
    busy = true;
    Sound.stopAmbient();
    if (window.VisitorAnim) VisitorAnim.cancel();
    if (window.SceneEffects) SceneEffects.stop();
    const d = day(), log = S.dayLog;
    const missedAnom = CCTV.getActiveCount();
    if (missedAnom > 0) {
      S.stats.anomaliesMissed += missedAnom;
      addRisk(missedAnom * 10);
    }

    const correct = log.entries.filter(e => e.correct).length;
    const wrong = log.entries.length - correct;
    const rows = [
      { label: '항구 검문 기본 수당', amount: CFG.baseWage, cls: 'plus' }
    ];
    if (correct) rows.push({ label: `정확 판정 수당 (${correct}명 × ${CFG.accuracyBonus.toLocaleString()}금화)`, amount: correct * CFG.accuracyBonus, cls: 'plus' });
    log.entries.forEach(e => e.coins.forEach(c => rows.push({ label: c.label, amount: c.amount, cls: 'plus' })));
    if (wrong) rows.push({ label: `판정 오류 차감 (${wrong}건 × ${CFG.finePerMistake.toLocaleString()}금화)`, amount: -wrong * CFG.finePerMistake, cls: 'minus' });

    const net = rows.reduce((a, r) => a + r.amount, 0);
    S.score += net;

    $('#settle-title').textContent = `항구 검문일지 — DAY ${d.id}`;
    $('#settle-sub').textContent = `${d.subtitle} · 방문 ${log.entries.length}명 중 정확 ${correct}명 · 위험도 ${S.risk}%`;
    $('#ledger').innerHTML =
      `<div class="row"><span class="lbl">발견한 이상현상 / 놓친 이상현상</span><span class="amt">${log.anomalies}건 / ${missedAnom}건</span></div>` +
      `<div class="row"><span class="lbl">항구 검문 수칙 위반 횟수</span><span class="amt">${log.violations}회</span></div>` +
      rows.map(r => `<div class="row ${r.cls}"><span class="lbl">${r.label}</span><span class="amt">${r.amount > 0 ? '+' : ''}${r.amount.toLocaleString()}금화</span></div>`).join('');

    $('#settle-total').innerHTML = `<span>누적 당직 수당</span><span>${S.score.toLocaleString()}금화</span>`;

    const eps = log.entries.map(e => e.epilogue).filter(Boolean);
    if (missedAnom > 0) eps.push(`확인하지 못한 망원경 이상현상 ${missedAnom}건이 남아 항구의 위험도가 상승했습니다.`);
    if (log.newLore.length) eps.push(`새롭게 기록된 괴담: ${log.newLore.join(', ')}`);
    $('#epilogue').innerHTML = eps.length ? `<h4>당직자 기록 및 특이사항</h4>` + eps.map(t => `<p>${t}</p>`).join('') : '';

    const last = S.dayIdx >= D.days.length - 1;
    settleIsLast = last;
    settleTransitioning = false;
    const nextBtn = $('#btn-next-day');
    if (nextBtn) {
      nextBtn.disabled = false;
      nextBtn.textContent = last ? '최종 결말 확인' : '다음 날 밤으로';
    }
    S.dayLog = null;
    if (!last) { S.dayIdx++; S.visitorIdx = 0; Store.setSave(S); }
    show('screen-settle');
    Sound.paper();
    if (window.Voice) Voice.stop(true);
    loadAdSenseOnce();
  }

  function loadAdSenseOnce() { /* Chapter 1 has no ads. */ }

  function runNextNightAd(onDone) {
    let done = false;
    const finish = () => { if (done) return; done = true; onDone(); };
    const allowAd = ENABLE_SETTLE_INTERSTITIAL || !!window.__TEST_AD_BREAK__;
    if (!allowAd || typeof window.adBreak !== 'function') return finish();

    let adStarted = false;
    let adClosed = false;
    const preTimer = setTimeout(() => { if (!adStarted) finish(); }, 1200);
    const postSafety = setTimeout(() => { finish(); }, 12000);
    try {
      window.adBreak({
        type: 'next',
        name: 'next-night',
        beforeAd: () => {
          adStarted = true;
          clearTimeout(preTimer);
          Sound.stopBGM();
        },
        afterAd: () => {
          adClosed = true;
          setTimeout(() => { clearTimeout(postSafety); finish(); }, 50);
        },
        adBreakDone: () => {
          clearTimeout(preTimer);
          clearTimeout(postSafety);
          if (!adStarted || adClosed) finish();
          else setTimeout(finish, 0);
        }
      });
    } catch (e) {
      clearTimeout(preTimer);
      clearTimeout(postSafety);
      finish();
    }
  }

  function afterSettle() {
    if (settleTransitioning) return;
    settleTransitioning = true;
    Sound.click();
    const btn = $('#btn-next-day');
    if (btn) btn.disabled = true;
    runNextNightAd(() => {
      if (btn) btn.disabled = false;
      if (S.risk >= CFG.riskMax) return showEnding('missing');
      if (!settleIsLast && S.dayIdx < D.days.length) {
        return goIntro();
      }
      showEnding(determineEnding());
    });
  }

  /* =========================================================
   *  6종 멀티 엔딩 판정
   * ========================================================= */
  function determineEnding() {
    if (S.risk >= CFG.riskMax) return 'missing';
    if (S.stats.wrong >= 3) return 'loop';
    if (S.stats.anomaliesFound > 0 || S.miniGames?.d1_luca?.solved) return 'secret';
    return 'upright';
  }

  function showEnding(id) {
    Sound.stopAmbient();
    if (window.Voice) Voice.stop(true);
    const e = D.endings.find(x => x.id === id) || D.endings[2];
    Store.unlockEnding(id);
    Store.clearSave();
    S.endingId = id;
    const scr = $('#screen-ending');
    scr.className = 'screen active tone-' + e.tone;
    $('#ending-seal').textContent = e.hanja;
    $('#ending-title').textContent = e.title;
    $('#ending-text').innerHTML = e.text.map(t => `<p>${t}</p>`).join('');
    const acc = S.stats.total ? Math.round(S.stats.correct / S.stats.total * 100) : 0;
    $('#ending-stats').innerHTML = `
      <div>⚖ 판정 정확도: <b>${S.stats.correct} / ${S.stats.total}</b> (${acc}%)</div>
      <div>☢ 최종 위험도: <b>${S.risk}%</b> · 수칙 위반: <b>${S.stats.ruleViolations}회</b></div>
      <div>📹 이상현상 해결: <b>${S.stats.anomaliesFound}건</b> · 미해결: <b>${S.stats.anomaliesMissed}건</b></div>
      <div>📓 항구 비밀 기록: <b>${Store.getLore().length} / ${D.lore.length}</b> · 수집 엔딩: <b>${Store.getEndings().length} / ${D.endings.length}</b></div>`;
    Sound.endingTheme(e.tone);
    Sound.playBGM('bgm_title');
    if (e.voice && window.Voice) Voice.play('end_' + e.id, e.voice, { priority: 3 });
  }

  function shareText(isSettle = false) {
    const acc = S.stats.total ? Math.round(S.stats.correct / S.stats.total * 100) : 0;
    if (isSettle) {
      return `⚓ 해적섬 야간 검문소 (NIGHT HARBOR) 검문일지\n` +
        `근무 진행: DAY 1 / 1 · 위험도 ${S.risk}%\n` +
        `판정 정확도: ${S.stats.correct}/${S.stats.total} (${acc}%)\n` +
        `👉 ${CFG.shareUrl}`;
    }
    const e = D.endings.find(x => x.id === S.endingId) || D.endings[2];
    return `⚓ 해적섬 야간 검문소 | NIGHT HARBOR\n` +
      `결말: 「${e.title}」 (${e.hanja})\n` +
      `판정 정확도: ${S.stats.correct}/${S.stats.total} (${acc}%) · 위험도 ${S.risk}%\n` +
      `항구 비밀 기록: ${Store.getLore().length}/${D.lore.length}\n` +
      `파도는 거짓말을 하지 않는다. 선원은 가끔 한다.\n👉 ${CFG.shareUrl}`;
  }
  async function share(isSettle = false) {
    const txt = shareText(isSettle);
    let ok = false;
    try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) {
      const ta = el('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (err) {}
      ta.remove();
    }
    toast(ok ? '📋 결과가 클립보드에 복사되었습니다!' : '복사에 실패했습니다.', ok ? 'good' : 'bad');
  }

  /* =========================================================
   *  모달 (도감 / 엔딩 목록 / 항구 검문 수칙 / 설정 / 제작 정보)
   * ========================================================= */
  function openCodex() {
    Sound.resume(); Sound.paper();
    const got = Store.getLore();
    const cards = D.lore.map(l => got.includes(l.id)
      ? `<button class="codex-card" data-lore="${l.id}"><div class="ico">${l.icon}</div><div class="nm">${l.title}</div><div class="sb">${l.sub}</div></button>`
      : `<div class="codex-card locked"><div class="ico">？</div><div class="nm">미해금</div><div class="sb">아직 마주치지 못한 괴담</div></div>`).join('');
    openModal(`<h2>📓 항구 비밀 기록 (${got.length}/${D.lore.length})</h2>
      <p style="opacity:.75;margin-top:0">항구 검문 중 마주친 괴담과 이상현상이 기록됩니다.</p>
      <div class="codex-grid">${cards}</div>`);
    document.querySelectorAll('[data-lore]').forEach(b => b.addEventListener('click', () => openLore(b.dataset.lore)));
  }
  function openLore(id) {
    Sound.paper();
    const l = D.lore.find(x => x.id === id);
    openModal(`<div style="text-align:center;font-size:2.4rem">${l.icon}</div><h2 style="text-align:center">${l.title}</h2>
      <p style="text-align:center;opacity:.65;margin-top:-6px">${l.sub}</p>${l.story.map(p => `<p>${p}</p>`).join('')}
      <p style="text-align:center"><button class="btn" id="lore-back">← 도감으로</button></p>`);
    $('#lore-back').addEventListener('click', openCodex);
  }
  function openEndingsModal() {
    Sound.resume(); Sound.paper();
    const ends = Store.getEndings();
    const chips = D.endings.map(e => `<div style="padding:10px;border:1px solid #9e967d;border-radius:4px;margin-bottom:8px;opacity:${ends.includes(e.id) ? 1 : .5}">
      <b>${ends.includes(e.id) ? `${e.hanja} · ${e.title}` : '？ · 미해금 엔딩'}</b>
      <div style="font-size:.82rem;margin-top:4px">${ends.includes(e.id) ? e.text[0] : '첫날의 선택과 단서에 따라 해금됩니다.'}</div>
    </div>`).join('');
    openModal(`<h2>🎞 수집한 엔딩 (${ends.length}/${D.endings.length})</h2>${chips}`);
  }
  function openHelp() {
    Sound.resume(); Sound.paper();
    openModal(`<h2>⚓ 항구 검문 수칙</h2>
      <p>1715년 카리브해. 선원 신분증, 상륙 허가증, 선원 명부의 이름과 선박을 대조하세요.</p>
      <p>상륙 허가, 재검문, 상륙 거부 중 하나를 선택합니다. 재검문은 서류 불일치를 알려주며 판정은 보류합니다.</p>
      <p>우측 망원경으로 부두를 관찰하고, 전령과 경고 종의 신호를 확인하세요.</p>
      <p>방문객이 제안하는 주사위·화물 검사·지도 해독은 선택 사항입니다. 화물 검사 결과는 판정에 반영됩니다.</p>`);
  }
  function openSettingsModal() {
    Sound.resume(); Sound.click();
    const st = Store.getSettings();
    const volPct = Math.round(Sound.volume * 100);
    const bgmPct = Math.round((st.bgmVolume !== undefined ? st.bgmVolume : 0.85) * 100);
    const sfxPct = Math.round((st.sfxVolume !== undefined ? st.sfxVolume : 0.85) * 100);
    const voicePct = Math.round((st.voiceVolume !== undefined ? st.voiceVolume : 0.9) * 100);
    const voiceOn = st.voiceEnabled !== false;
    openModal(`<h2>⚙ 환경 설정</h2>
      <div class="sound-box">
        <div class="sound-row">
          <label for="m-vol">🔊 전체 음량 (<b id="m-vol-val">${volPct}%</b>)</label>
          <input type="range" id="m-vol" min="0" max="100" value="${volPct}">
        </div>
        <div class="sound-row">
          <label for="m-bgm">🎵 배경음악 음량 (<b id="m-bgm-val">${bgmPct}%</b>)</label>
          <input type="range" id="m-bgm" min="0" max="100" value="${bgmPct}">
        </div>
        <div class="sound-row">
          <label for="m-sfx">🔔 효과음 음량 (<b id="m-sfx-val">${sfxPct}%</b>)</label>
          <input type="range" id="m-sfx" min="0" max="100" value="${sfxPct}">
        </div>
        <div class="sound-row">
          <label for="m-ambsfx">🏫 환경 효과음 음량 (<b id="m-ambsfx-val">${Math.round((st.ambientSfxVolume ?? 0.8) * 100)}%</b>)</label>
          <input type="range" id="m-ambsfx" min="0" max="100" value="${Math.round((st.ambientSfxVolume ?? 0.8) * 100)}">
        </div>
        <div class="sound-row">
          <label for="m-voice">🎙 음성 음량 (<b id="m-voice-val">${voicePct}%</b>)</label>
          <input type="range" id="m-voice" min="0" max="100" value="${voicePct}">
        </div>
        <div class="sound-row"><label>🚶 방문객 연출</label>
          <select id="opt-vanim">
            <option value="off" ${st.visitorAnim === 'off' ? 'selected' : ''}>끄기</option>
            <option value="simple" ${st.visitorAnim === 'simple' ? 'selected' : ''}>간소화</option>
            <option value="normal" ${!st.visitorAnim || st.visitorAnim === 'normal' ? 'selected' : ''}>기본</option>
          </select>
        </div>
        <div class="sound-row"><label>🌙 환경 연출</label>
          <select id="opt-scenefx">
            <option value="off" ${st.sceneFx === 'off' ? 'selected' : ''}>끄기</option>
            <option value="normal" ${!st.sceneFx || st.sceneFx === 'normal' ? 'selected' : ''}>기본</option>
            <option value="enhanced" ${st.sceneFx === 'enhanced' ? 'selected' : ''}>강화</option>
          </select>
        </div>
        <div class="sound-row"><label>⌨ 대사 타이핑</label>
          <select id="opt-typespeed">
            <option value="instant" ${st.typeSpeed === 'instant' ? 'selected' : ''}>즉시 표시</option>
            <option value="fast" ${st.typeSpeed === 'fast' ? 'selected' : ''}>빠르게</option>
            <option value="normal" ${!st.typeSpeed || st.typeSpeed === 'normal' ? 'selected' : ''}>기본</option>
          </select>
        </div>
        <div class="sound-row"><label><input type="checkbox" id="opt-fastmode" ${st.fastMode ? 'checked' : ''}> 빠른 진행 모드 (등장 연출 생략)</label></div>
        <div class="sound-row"><label><input type="checkbox" id="opt-voice" ${voiceOn ? 'checked' : ''}> AI 음성 연출 사용</label></div>
        <div class="sound-row"><label><input type="checkbox" id="opt-flicker" ${st.noFlicker ? 'checked' : ''}> 화면 깜빡임 효과 비활성화</label></div>
        <div class="sound-row"><label><input type="checkbox" id="opt-shake" ${st.noShake ? 'checked' : ''}> 화면 흔들림 효과 비활성화</label></div>
        <div class="sound-row"><label><input type="checkbox" id="opt-large" ${st.largeText ? 'checked' : ''}> 큰 글씨 모드</label></div>
      </div>
      <div class="menu-list">
        <button class="btn ghost" id="m-reset" style="color:#b8292f">모든 저장 데이터 초기화</button>
      </div>`);
    $('#m-vol').oninput = e => {
      const v = Number(e.target.value) / 100;
      $('#m-vol-val').textContent = e.target.value + '%';
      Sound.resume();
      if (Sound.muted && v > 0) { Sound.setMuted(false); syncSoundButtons(); }
      Sound.setVolume(v);
      Store.setSettings({ volume: v, muted: Sound.muted });
    };
    $('#m-bgm').oninput = e => {
      const v = Number(e.target.value) / 100;
      $('#m-bgm-val').textContent = e.target.value + '%';
      Sound.setBgmVolume(v);
      Store.setSettings({ bgmVolume: v });
    };
    $('#m-sfx').oninput = e => {
      const v = Number(e.target.value) / 100;
      $('#m-sfx-val').textContent = e.target.value + '%';
      Sound.setSfxVolume(v);
      Store.setSettings({ sfxVolume: v });
    };
    $('#m-ambsfx').oninput = e => {
      const v = Number(e.target.value) / 100;
      $('#m-ambsfx-val').textContent = e.target.value + '%';
      if (window.AmbientSfx) AmbientSfx.setVolume(v);
      Store.setSettings({ ambientSfxVolume: v });
    };
    $('#m-voice').oninput = e => {
      const v = Number(e.target.value) / 100;
      $('#m-voice-val').textContent = e.target.value + '%';
      if (window.Voice) Voice.setVolume(v);
      Store.setSettings({ voiceVolume: v });
    };
    $('#opt-vanim').onchange = e => { Store.setSettings({ visitorAnim: e.target.value }); applyAccessibility(); };
    $('#opt-scenefx').onchange = e => { Store.setSettings({ sceneFx: e.target.value }); applyAccessibility(); };
    $('#opt-typespeed').onchange = e => { Store.setSettings({ typeSpeed: e.target.value }); };
    $('#opt-fastmode').onchange = e => { Store.setSettings({ fastMode: e.target.checked }); applyAccessibility(); };
    $('#opt-voice').onchange = e => {
      if (window.Voice) Voice.setEnabled(e.target.checked);
      Store.setSettings({ voiceEnabled: e.target.checked });
    };
    $('#opt-flicker').onchange = e => { Store.setSettings({ noFlicker: e.target.checked }); applyAccessibility(); };
    $('#opt-shake').onchange = e => { Store.setSettings({ noShake: e.target.checked }); applyAccessibility(); };
    $('#opt-large').onchange = e => { Store.setSettings({ largeText: e.target.checked }); applyAccessibility(); };
    $('#m-reset').onclick = () => {
      if (confirm('진행 상황, 괴담 도감, 엔딩 기록을 모두 초기화할까요?')) {
        Store.resetAll(); closeModal(); Sound.stopAmbient(); if (window.Voice) Voice.resetSession(); refreshTitle(); show('screen-title'); toast('모든 데이터를 초기화했습니다.');
      }
    };
  }
  function openCredits() {
    Sound.resume(); Sound.click();
    openModal(`<h2>⚓ 제작 정보</h2><p><b>NIGHT HARBOR · 해적섬 야간 검문소</b></p>
      <p>Night School의 검문 인터페이스와 Night Series의 저장·오디오·애니메이션 시스템을 재활용한 독립 세계관입니다.</p>
      <p>1715년 검은산호 섬, 인물과 대사는 모두 신규 창작입니다.</p>
      <p>효과음: Gravity Sound (CC BY 4.0), stephan (Public Domain).</p>`);
  }
  function openMenu() {
    Sound.resume(); Sound.click();
    openModal(`<h2>☰ 항구 검문소 메뉴</h2>
      <div class="menu-list">
        <button class="btn" id="m-help">항구 검문 수칙 매뉴얼</button>
        <button class="btn" id="m-codex">항구 비밀 기록</button>
        <button class="btn" id="m-settings">환경 설정</button>
        <button class="btn" id="m-title">메인 화면으로 (자동 저장됨)</button>
      </div>`);
    $('#m-help').onclick = openHelp;
    $('#m-codex').onclick = openCodex;
    $('#m-settings').onclick = openSettingsModal;
    $('#m-title').onclick = () => { closeModal(); Sound.stopAmbient(); if (window.Voice) Voice.stop(true); refreshTitle(); show('screen-title'); Sound.playBGM('bgm_title'); };
  }

  /* =========================================================
   *  초기화
   * ========================================================= */
  function init() {
    HarborMini.init({ state: () => S, save: () => Store.setSave(S), refresh: updateTopbar, refreshQuestions: renderQuestions, say });
    const st = Store.getSettings();
    if (st.volume !== undefined) Sound.setVolume(st.volume);
    if (st.bgmVolume !== undefined) Sound.setBgmVolume(st.bgmVolume);
    if (st.sfxVolume !== undefined) Sound.setSfxVolume(st.sfxVolume);
    Sound.setMuted(!!st.muted);
    Sound.setAmbient(st.ambient !== false);
    if (window.Voice) {
      Voice.setEnabled(st.voiceEnabled !== false);
      if (st.voiceVolume !== undefined) Voice.setVolume(st.voiceVolume);
      Voice.setMuted(!!st.muted);
    }
    applyAccessibility();
    syncSoundButtons();
    refreshTitle();
    preloadArt();

    CCTV.init({
      onResolve: anom => {
        if (S && S.dayLog) {
          S.stats.anomaliesFound++;
          S.dayLog.anomalies++;
          if (anom.lore) unlockLoreWithToast(anom.lore);
          toast(`✓ 망원경 이상현상 대응 완료: ${anom.title}`, 'good', 2800);
        }
      },
      onPowerOff: () => {
        toast('🔭 망원경 렌즈를 덮었습니다.', 'good', 3000);
      }
    });

    Comms.init({
      onCallChoice: (callObj, action) => {
        if (callObj.lore) unlockLoreWithToast(callObj.lore);
        if (callObj.trapAnswer && action === 'answer') {
          S.flags.answered5fTrap = true;
          addRisk(25);
          Sound.wrong();
          toast('⚠ 수상한 전령의 신호에 응답했습니다. 항구 위험도가 상승합니다.', 'bad', 3600);
        } else if (callObj.trapAnswer && action === 'ignore') {
          Sound.good();
          toast('✓ 수상한 전령을 돌려보냈습니다.', 'good', 2600);
        }
      },
      onPAAction: (paObj, action) => {
        if (action === 'cut' && paObj && paObj.anomalous) {
          Sound.good();
          toast('🔇 비정상 항구 경고 종을 차단했습니다.', 'good', 2600);
        }
      }
    });

    window.GameCommsDial = target => {
      if (target === 'office') {
        if (cur && cur.v) return cur.v.checkResult || '항구 기록 대조 완료.';
        return '항구 관리인이 명부를 대조 중입니다.';
      }
      if (target === 'principal') return '경비병: 제2부두에 정박한 배는 은빛 물결 호입니다.';
      if (target === 'nurse') return '부두장: 만조 전에는 밧줄과 화물 상자를 단단히 묶으십시오.';
      return '전령이 이동 중입니다.';
    };

    const unlockAudio = () => {
      Sound.resume();
      if ($('#screen-title').classList.contains('active')) {
        if (Sound.ambientOn && !Sound.muted) Sound.startAmbient(1);
        Sound.playBGM('bgm_title');
      }
      document.removeEventListener('pointerdown', unlockAudio);
      document.removeEventListener('keydown', unlockAudio);
    };
    document.addEventListener('pointerdown', unlockAudio, { passive: true });
    document.addEventListener('keydown', unlockAudio);

    document.querySelectorAll('.con-tab').forEach(b => b.addEventListener('click', () => switchConsole(b.dataset.mode)));
    $('#btn-phone-top').addEventListener('click', () => switchConsole('phone'));
    $('#btn-pa-top').addEventListener('click', () => switchConsole('phone'));

    $('#btn-new').addEventListener('click', () => {
      if (Store.getSave() && !confirm('진행 중인 당직 기록이 있습니다. 새로 시작할까요?')) return;
      newGame();
    });
    $('#btn-continue').addEventListener('click', continueGame);
    $('#btn-codex').addEventListener('click', openCodex);
    $('#btn-endings-list').addEventListener('click', openEndingsModal);
    $('#btn-help').addEventListener('click', openHelp);
    $('#btn-settings').addEventListener('click', openSettingsModal);
    $('#btn-credits').addEventListener('click', openCredits);
    $('#btn-mute-title').addEventListener('click', toggleMute);
    $('#btn-mute').addEventListener('click', toggleMute);
    $('#btn-ambient').addEventListener('click', toggleAmbient);
    $('#btn-menu').addEventListener('click', openMenu);
    $('#btn-start-day').addEventListener('click', startDay);
    $('#speech').addEventListener('click', onSpeechClick);
    $('#btn-mirror').addEventListener('click', toggleMirror);
    $('#btn-pass').addEventListener('click', () => decide('pass'));
    $('#btn-check').addEventListener('click', recheckIdentity);
    $('#btn-deny').addEventListener('click', () => decide('deny'));
    $('#btn-next-day').addEventListener('click', afterSettle);
    $('#btn-settle-share').addEventListener('click', () => share(true));
    $('#btn-share').addEventListener('click', () => share(false));
    $('#btn-ending-codex').addEventListener('click', openCodex);
    $('#btn-restart').addEventListener('click', newGame);
    $('#btn-to-title').addEventListener('click', () => { Sound.click(); if (window.Voice) Voice.stop(true); refreshTitle(); show('screen-title'); Sound.playBGM('bgm_title'); });
    $('#modal-close').addEventListener('click', closeModal);
    $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeModal();
      if (!$('#screen-game').classList.contains('active') || $('#modal').classList.contains('open')) return;
      if (e.key === 'm' || e.key === 'M') toggleMirror();
      if (e.key === ' ') { e.preventDefault(); onSpeechClick(); }
    });
    bindLens();
    window.addEventListener('resize', () => Object.values(docs).forEach(n => setPos(n, n.offsetLeft, n.offsetTop)));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { Sound.stopAmbient(); Sound.stopBGM(); if (window.Voice) Voice.stop(true); }
      else if ($('#screen-game').classList.contains('active')) { Sound.startAmbient(day().id); Sound.playBGM('bgm_day_01'); }
      else if ($('#screen-title').classList.contains('active')) { Sound.playBGM('bgm_title'); }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
