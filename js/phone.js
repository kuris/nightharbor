/* =========================================================
 *  유선전화 및 교내 방송 시스템 (Phone & PA)
 * ========================================================= */
window.Comms = (() => {
  let activeCall = null;
  let activePA = null;
  let callHandler = null;
  let paHandler = null;

  const $ = s => document.querySelector(s);

  function init(opts = {}) {
    callHandler = opts.onCallChoice || null;
    paHandler = opts.onPAAction || null;

    $('#btn-call-office')?.addEventListener('click', () => dialInternal('office'));
    $('#btn-call-principal')?.addEventListener('click', () => dialInternal('principal'));
    $('#btn-call-nurse')?.addEventListener('click', () => dialInternal('nurse'));

    $('#btn-pa-curfew')?.addEventListener('click', () => triggerUserPA('curfew'));
    $('#btn-pa-cut')?.addEventListener('click', () => triggerUserPA('cut'));
  }

  function resetForDay() {
    activeCall = null;
    activePA = null;
    renderPhone();
    renderPA();
    updateBadges();
  }

  function incomingCall(callObj) {
    activeCall = Object.assign({ answered: false }, callObj);
    Sound.phoneRing();
    renderPhone();
    updateBadges();
  }

  function answerCall() {
    if (!activeCall) return;
    Sound.click();
    activeCall.answered = true;
    if (activeCall.eerie) Sound.eerie();
    if (activeCall.voice && window.Voice) Voice.play(activeCall.id, activeCall.voice, { priority: 3 });
    renderPhone();
  }

  function finishCall(actionKey) {
    if (!activeCall) return;
    const c = activeCall;
    activeCall = null;
    Sound.click();
    if (c.voice && window.Voice) Voice.stop(false);
    renderPhone();
    updateBadges();
    if (callHandler) callHandler(c, actionKey);
  }

  function dialInternal(target) {
    Sound.resume();
    Sound.click();
    if (window.GameCommsDial) {
      const msg = window.GameCommsDial(target);
      const disp = $('#phone-display');
      if (disp) disp.innerHTML = `<p><b>[직통 발신]</b> ${msg}</p>`;
    }
  }

  function incomingPA(paObj) {
    activePA = Object.assign({ cut: false }, paObj);
    Sound.paChime();
    if (paObj.bell) setTimeout(() => Sound.schoolBell(), 450);
    if (paObj.voice && window.Voice) setTimeout(() => { if (activePA && activePA.id === paObj.id) Voice.play(paObj.id, paObj.voice, { priority: 2 }); }, 750);
    renderPA();
    updateBadges();
  }

  function triggerUserPA(action) {
    Sound.resume();
    if (action === 'curfew') {
      Sound.paChime();
      const disp = $('#pa-display');
      if (disp) disp.innerHTML = `<p><b>[항구 경고 종]</b> 만조를 알리는 청동 종이 세 번 울렸습니다.</p>`;
      if (paHandler) paHandler(activePA, 'curfew');
    } else if (action === 'cut') {
      Sound.cctvSwitch();
      if (window.Voice) Voice.stop(true);
      if (activePA) {
        const p = activePA;
        activePA = null;
        renderPA();
        updateBadges();
        if (paHandler) paHandler(p, 'cut');
      } else {
        const disp = $('#pa-display');
        if (disp) disp.innerHTML = `<p class="muted">등불 신호를 껐습니다.</p>`;
      }
    }
  }

  function renderPhone() {
    const box = $('#phone-box');
    const disp = $('#phone-display');
    const btns = $('#phone-btn-row');
    const status = $('#phone-line-status');
    const topBtn = $('#btn-phone-top');

    if (!disp || !btns) return;
    if (!activeCall) {
      box?.classList.remove('ringing');
      topBtn?.classList.remove('alert');
      if (status) status.textContent = '전령 대기 중';
      disp.innerHTML = '<p class="muted">도착한 전령이 없습니다.</p>';
      btns.innerHTML = '';
      return;
    }

    box?.classList.add('ringing');
    topBtn?.classList.add('alert');
    if (status) status.textContent = `수신 중: ${activeCall.caller}`;

    if (!activeCall.answered) {
      disp.innerHTML = `<p>🏮 <b>도착: ${activeCall.caller}</b><br><small>전령이 문 앞에서 기다립니다...</small></p>`;
      btns.innerHTML = `
        <button class="btn small primary" id="p-ans">전령 맞이하기</button>
        <button class="btn small" id="p-ign">돌려보내기</button>`;
      $('#p-ans').onclick = answerCall;
      $('#p-ign').onclick = () => finishCall('ignore');
    } else {
      disp.innerHTML = `<p><b>[${activeCall.caller}]</b><br>"${activeCall.text}"</p>`;
      btns.innerHTML = `<button class="btn small" id="p-end">전령 보내기</button>`;
      $('#p-end').onclick = () => finishCall('answer');
    }
  }

  function renderPA() {
    const disp = $('#pa-display');
    const status = $('#pa-status');
    const topBtn = $('#btn-pa-top');
    if (!disp) return;

    if (!activePA) {
      topBtn?.classList.remove('alert');
      if (status) status.textContent = '대기';
      disp.innerHTML = '<p class="muted">현재 항구 신호가 없습니다.</p>';
      return;
    }
    topBtn?.classList.add('alert');
    if (status) status.textContent = activePA.anomalous ? '비정상 신호!' : '경고 종 울림';
    disp.innerHTML = `<p>📢 <b>${activePA.title}</b><br>"${activePA.text}"</p>`;
  }

  function updateBadges() {
    const count = (activeCall ? 1 : 0) + (activePA && activePA.anomalous ? 1 : 0);
    const badge = $('#badge-phone');
    if (badge) {
      badge.hidden = count === 0;
      badge.textContent = String(count);
    }
  }

  return { init, resetForDay, incomingCall, incomingPA, finishCall };
})();
