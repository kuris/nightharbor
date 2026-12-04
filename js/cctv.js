/* =========================================================
 *  8개 지점 망원경 — 이상현상 감시 및 대응
 * ========================================================= */
window.CCTV = (() => {
  const CHANNELS = [
    { id: 'cam01', code: '01', name: '제1부두', img: 'assets/img/telescope/cam01.png' },
    { id: 'cam02', code: '02', name: '제2부두', img: 'assets/img/telescope/cam02.png' },
    { id: 'cam03', code: '03', name: '항구 입구', img: 'assets/img/telescope/cam03.png' },
    { id: 'cam04', code: '04', name: '선술집 앞', img: 'assets/img/telescope/cam04.png' },
    { id: 'cam05', code: '05', name: '화물 보관소', img: 'assets/img/telescope/cam05.png' },
    { id: 'cam06', code: '06', name: '외곽 암초', img: 'assets/img/telescope/cam06.png' },
    { id: 'cam07', code: '07', name: '등대', img: 'assets/img/telescope/cam07.png' },
    { id: 'cam08', code: '08', name: '정박 해적선', img: 'assets/img/telescope/cam08.png' }
  ];

  let currentCam = 'cam01';
  let powerOn = true;
  let activeAnomalies = {}; // camId -> anomalyObj
  let resolvedIds = new Set();
  let missedIds = new Set();
  let lockedCams = new Set();
  let onResolveCb = null;
  let onPowerOffCb = null;
  let clockInterval = null;
  let currentDateStr = '1715-06-12';
  let currentHourMin = '22:00';

  const $ = s => document.querySelector(s);

  function svgFallback(cam) {
    const n = CHANNELS.findIndex(c => c.id === cam.id);
    const ship = n === 0 || n === 1 || n === 7;
    return `<svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id="sea" x2="0" y2="1"><stop stop-color="#10213b"/><stop offset=".55" stop-color="#24405a"/><stop offset="1" stop-color="#0a1424"/></linearGradient></defs>
      <rect width="640" height="360" fill="url(#sea)"/><circle cx="475" cy="80" r="35" fill="#d9dbc9" opacity=".8"/>
      <path d="M0 220 Q170 210 330 224 T640 218 L640 360 L0 360Z" fill="#092031"/>
      <path d="M0 260 Q150 245 330 260 T640 256" stroke="#8ca2a2" opacity=".25" fill="none" stroke-width="4"/>
      ${ship ? '<path d="M170 225 L475 225 L438 270 L215 270 Z" fill="#21160f"/><path d="M325 225 L325 72 M405 225 L405 98" stroke="#b99b6b" stroke-width="5"/><path d="M325 77 L325 215 L230 213Z M405 105 L405 215 L337 215Z" fill="#a5a088" opacity=".45"/>' : '<path d="M0 248 L140 220 L640 242 L640 360 L0 360Z" fill="#291c13"/><path d="M80 218 L80 150 L120 150 L120 224" stroke="#6b482a" stroke-width="9"/><circle cx="100" cy="170" r="20" fill="#c78135" opacity=".25"/>'}
      <text x="320" y="328" fill="#e5c084" font-family="serif" font-size="19" text-anchor="middle">${cam.name}</text>
    </svg>`;
  }

  function anomalyOverlayHTML(anom) {
    if (!anom) return '';
    if (anom.visual === 'figure' && anom.img) return '';
    if (anom.visual === 'figure') {
      return `<div class="cctv-ghost-wrap">
        <svg class="cctv-ghost-svg" viewBox="0 0 240 260" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <filter id="ghostBlur" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="2.8"/>
            </filter>
            <linearGradient id="ghostBody" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#070d0a" stop-opacity="0.92"/>
              <stop offset="55%" stop-color="#0b1410" stop-opacity="0.84"/>
              <stop offset="100%" stop-color="#09110d" stop-opacity="0.12"/>
            </linearGradient>
            <linearGradient id="ghostRim" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#4d7c5f" stop-opacity="0.18"/>
              <stop offset="50%" stop-color="#070d0a" stop-opacity="0"/>
              <stop offset="100%" stop-color="#4d7c5f" stop-opacity="0.12"/>
            </linearGradient>
          </defs>
          <!-- 바닥 투영 그림자 -->
          <ellipse cx="120" cy="242" rx="38" ry="7" fill="#020403" opacity="0.72" filter="url(#ghostBlur)"/>
          <!-- 저해상도 야간 망원경 모션 잔상 -->
          <g opacity="0.28" transform="translate(-6, 0)" filter="url(#ghostBlur)">
            <ellipse cx="120" cy="48" rx="13" ry="16" fill="#182b20"/>
            <path d="M98 72 C104 66 136 66 142 72 L152 146 L142 150 L137 110 L139 236 L101 236 L103 110 L98 150 L88 146 Z" fill="#182b20"/>
          </g>
          <!-- 실제 인체 비율의 어둡고 흐릿한 인물 실루엣 (고개 살짝 숙임) -->
          <g filter="url(#ghostBlur)">
            <ellipse cx="121" cy="48" rx="13.5" ry="16.5" transform="rotate(-5 121 48)" fill="#060b08"/>
            <path d="M114 62 L126 62 L129 70 L146 78 C151 94 152 126 149 152 L142 151 L139 108 L142 238 L98 238 L101 108 L98 151 L91 152 C88 126 89 94 94 78 L111 70 Z" fill="url(#ghostBody)"/>
            <path d="M114 62 L126 62 L129 70 L146 78 L142 238 L98 238 L94 78 L111 70 Z" fill="url(#ghostRim)"/>
          </g>
        </svg>
      </div>`;
    }
    if (anom.visual === 'dutyroom') {
      return `<div class="cctv-dutyroom-wrap">
        <img class="cctv-dutyroom-img" src="assets/img/backgrounds/title.png" alt="">
        <div class="cctv-dutyroom-tint"></div>
        <div class="cctv-dutyroom-hud">
          <div>[경고] 당직실 내부가 비춰지고 있습니다</div>
          <div style="font-size:11px;opacity:.82;margin-top:4px">즉시 렌즈 전원을 끄십시오</div>
        </div>
      </div>`;
    }
    if (anom.visual === 'stairs') {
      return `<div class="cctv-stairs-wrap">
        <div class="cctv-stairs-tear"></div>
        <div class="cctv-stairs-badge">계단 수 불일치: 13단 감지</div>
      </div>`;
    }
    return `<div style="position:absolute;inset:0;background:radial-gradient(circle, rgba(74,222,128,.14), transparent 70%);"></div>`;
  }

  function init(callbacks = {}) {
    onResolveCb = callbacks.onResolve || null;
    onPowerOffCb = callbacks.onPowerOff || null;

    const chBox = $('#cctv-channels');
    if (chBox && !chBox.children.length) {
      CHANNELS.forEach(c => {
        const b = document.createElement('button');
        b.className = 'cam-btn';
        b.dataset.cam = c.id;
        b.textContent = c.code;
        b.title = c.name;
        b.addEventListener('click', () => selectCam(c.id));
        chBox.appendChild(b);
      });
    }

    $('#btn-cctv-record')?.addEventListener('click', recordCurrentAnomaly);
    $('#btn-cctv-power')?.addEventListener('click', togglePower);
    $('#btn-cctv-lock')?.addEventListener('click', lockCurrentCam);
    $('#btn-cctv-map')?.addEventListener('click', openMapModal);

    clearInterval(clockInterval);
    clockInterval = setInterval(updateTimestamp, 1000);
  }

  function resetForDay(dateStr, timeStr) {
    currentDateStr = dateStr || '1715-06-12';
    currentHourMin = timeStr || '22:00';
    powerOn = true;
    activeAnomalies = {};
    resolvedIds = new Set();
    missedIds = new Set();
    lockedCams = new Set();
    currentCam = 'cam01';
    const log = $('#cctv-log');
    if (log) log.innerHTML = '<div>[항구] 8지점 망원경 관찰 시작...</div>';
    render();
  }

  function setTime(dateStr, timeStr) {
    if (dateStr) currentDateStr = dateStr;
    if (timeStr) currentHourMin = timeStr;
    updateTimestamp();
  }

  function updateTimestamp() {
    const ts = $('#cctv-timestamp');
    if (!ts) return;
    const anom = activeAnomalies[currentCam];
    if (anom && anom.wrongTime) {
      ts.textContent = `1715-06-12 02:13:00`;
      ts.style.color = '#f87171';
    } else {
      const sec = String(new Date().getSeconds()).padStart(2, '0');
      ts.textContent = `${currentDateStr} ${currentHourMin}:${sec}`;
      ts.style.color = '';
    }
  }

  function selectCam(camId) {
    Sound.resume();
    Sound.cctvSwitch();
    currentCam = camId;
    render();
  }

  function togglePower() {
    Sound.resume();
    Sound.cctvSwitch();
    powerOn = !powerOn;
    const offEl = $('#cctv-off-overlay');
    if (offEl) offEl.hidden = powerOn;

    // 당직실 내부 망원경 이상현상 대응
    if (!powerOn) {
      Object.keys(activeAnomalies).forEach(cid => {
        const a = activeAnomalies[cid];
        if (a && a.counter === 'poweroff') {
          resolveAnomaly(cid, '렌즈 전원을 즉시 차단하여 시선을 끊었다.');
          if (onPowerOffCb) onPowerOffCb(a);
        }
      });
    }
    render();
  }

  function triggerAnomaly(anom) {
    if (!anom || !anom.cam) return;
    activeAnomalies[anom.cam] = anom;
    addLog(`⚠ [${anom.cam.toUpperCase()}] 이상 신호 감지: ${anom.hint || '화면 확인 필요'}`);
    updateBadges();
    render();
  }

  function resolveAnomaly(camId, msg) {
    const a = activeAnomalies[camId];
    if (!a) return;
    delete activeAnomalies[camId];
    resolvedIds.add(a.id);
    addLog(`✓ [${camId.toUpperCase()}] 대응 완료 — ${msg}`);
    updateBadges();
    render();
    if (onResolveCb) onResolveCb(a);
  }

  function recordCurrentAnomaly() {
    Sound.resume();
    if (!powerOn) { addLog('렌즈 덮개가 닫혀 있어 기록할 수 없습니다.'); return; }
    const a = activeAnomalies[currentCam];
    if (!a) {
      Sound.click();
      addLog(`[${currentCam.toUpperCase()}] 특이사항 없음.`);
      return;
    }
    if (a.counter === 'poweroff') {
      Sound.wrong();
      addLog(`⚠ 수칙 위반! 당직실 내부가 보일 때는 기록하지 말고 즉시 렌즈를 꺼야 합니다!`);
      return;
    }
    Sound.good();
    resolveAnomaly(currentCam, `이상현상(${a.title})을 당직일지에 기록했다.`);
  }

  function lockCurrentCam() {
    Sound.resume();
    Sound.cardClack();
    lockedCams.add(currentCam);
    const a = activeAnomalies[currentCam];
    if (a && a.counter === 'lock') {
      Sound.good();
      resolveAnomaly(currentCam, `해당 구역 방화 부두를 잠갔다.`);
    } else {
      addLog(`🔒 [${currentCam.toUpperCase()}] 구역 부두 잠금 상태 전환.`);
    }
  }

  function addLog(txt) {
    const log = $('#cctv-log');
    if (!log) return;
    const d = document.createElement('div');
    d.textContent = txt;
    log.prepend(d);
  }

  function updateBadges() {
    const count = Object.keys(activeAnomalies).length;
    const badge = $('#badge-cctv');
    if (badge) {
      badge.hidden = count === 0;
      badge.textContent = String(count);
    }
  }

  function render() {
    const cam = CHANNELS.find(c => c.id === currentCam) || CHANNELS[0];
    const anom = activeAnomalies[currentCam];

    const lbl = $('#cctv-cam-label');
    if (lbl) lbl.textContent = anom && anom.overrideLabel ? anom.overrideLabel : `${cam.code} : ${cam.name}`;

    const st = $('#cctv-status');
    if (st) {
      st.textContent = anom ? '이상 징후' : (lockedCams.has(currentCam) ? '관찰 불가' : '평온');
      st.style.color = anom ? '#f87171' : '#e5c691';
    }

    const wrap = $('#cctv-img-wrap');
    if (wrap) {
      const view = anom?.img || cam.img || 'assets/img/backgrounds/scene-bg.png';
      wrap.innerHTML = `<img src="${view}" alt="${cam.name}" onerror="this.src='assets/img/backgrounds/scene-bg.png'">`;
    }

    const aLayer = $('#cctv-anomaly-layer');
    if (aLayer) aLayer.innerHTML = anomalyOverlayHTML(anom);

    const offEl = $('#cctv-off-overlay');
    if (offEl) offEl.hidden = powerOn;

    document.querySelectorAll('.cam-btn').forEach(b => {
      const cid = b.dataset.cam;
      b.classList.toggle('active', cid === currentCam);
      b.classList.toggle('has-alert', !!activeAnomalies[cid]);
    });
    updateTimestamp();
    updateBadges();
  }

  function openMapModal() {
    if (!window.openGameModal) return;
    window.openGameModal(`<h2>🗺 검은산호 항구 관찰 지도</h2>
      <p style="font-size:.85rem;opacity:.75">망원경을 돌려 부두와 외곽 암초를 살피십시오.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:.84rem;background:rgba(0,0,0,.06);padding:12px;border-radius:4px;">
        <div><b>01</b> 제1부두</div><div><b>02</b> 제2부두</div>
        <div><b>03</b> 항구 입구</div><div><b>04</b> 선술집 앞</div>
        <div><b>05</b> 화물 보관소</div><div><b>06</b> 외곽 암초</div>
        <div><b>07</b> 등대</div><div><b>08</b> 정박 해적선</div>
      </div>`);
  }

  function getActiveCount() { return Object.keys(activeAnomalies).length; }
  function getResolvedCount() { return resolvedIds.size; }
  function getChannelInfo(camId) { return CHANNELS.find(c => c.id === camId); }

  return {
    init, resetForDay, setTime, selectCam, togglePower,
    triggerAnomaly, recordCurrentAnomaly, getActiveCount, getResolvedCount,
    getChannelInfo, CHANNELS
  };
})();
