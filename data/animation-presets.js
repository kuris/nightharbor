/* =========================================================
 *  야간 당직실 (NIGHT SCHOOL) 방문객·공간 연출 프리셋
 *  - 2003년 한국 고등학교 야간 당직실 전용
 * ========================================================= */
window.ANIMATION_PRESETS = (() => {
  const PATTERNS = {
    NORMAL: {
      id: 'NORMAL', speed: 'normal', silenceMs: 110, approachMs: 360, knockCount: 0, hesitateMs: 0, shadowLeadMs: 0,
      enterClass: 'anim-enter-normal', exitClass: 'anim-exit-normal', breathe: true,
      statusApproach: '부두에서 발소리가 다가옵니다.',
      statusReady: '검문소 창구 앞에 방문객이 서 있습니다.'
    },
    KNOCK: {
      id: 'KNOCK', speed: 'normal', silenceMs: 100, approachMs: 320, knockCount: 1, hesitateMs: 130, shadowLeadMs: 0,
      enterClass: 'anim-enter-normal', exitClass: 'anim-exit-normal', breathe: true,
      statusApproach: '목조 창구을 두드리는 소리가 들립니다.',
      statusReady: '창구 너머에 누군가 서 있습니다.'
    },
    HESITANT: {
      id: 'HESITANT', speed: 'slow', silenceMs: 180, approachMs: 420, knockCount: 0, hesitateMs: 400, shadowLeadMs: 200,
      enterClass: 'anim-enter-weak', exitClass: 'anim-exit-normal', breathe: true,
      statusApproach: '부두 끝에서 느린 발소리가 멈칫합니다.',
      statusReady: '선원이 말을 꺼내려다 망설입니다.'
    },
    HURRIED: {
      id: 'HURRIED', speed: 'fast', silenceMs: 50, approachMs: 250, knockCount: 1, hesitateMs: 0, shadowLeadMs: 0,
      enterClass: 'anim-enter-hurried', exitClass: 'anim-exit-hurried', breathe: true,
      statusApproach: '급하게 뛰어오는 발소리가 부두에 울립니다.',
      statusReady: '숨을 고르며 창구 앞에 섰습니다.'
    },
    SILENT: {
      id: 'SILENT', speed: 'silent', silenceMs: 260, approachMs: 220, knockCount: 0, hesitateMs: 140, shadowLeadMs: 140,
      enterClass: 'anim-enter-silent', exitClass: 'anim-exit-normal', breathe: false,
      statusApproach: '파도 소리만 부두에 남습니다...',
      statusReady: '어느새 창구 앞에 누군가 서 있습니다.'
    },
    WEAK: {
      id: 'WEAK', speed: 'slow', silenceMs: 180, approachMs: 480, knockCount: 0, hesitateMs: 240, shadowLeadMs: 0,
      enterClass: 'anim-enter-weak', exitClass: 'anim-exit-normal', breathe: true,
      statusApproach: '느린 발소리가 천천히 가까워집니다.',
      statusReady: '방문객이 조용히 창구 앞에 섰습니다.'
    },
    DOUBLE_KNOCK: {
      id: 'DOUBLE_KNOCK', speed: 'normal', silenceMs: 120, approachMs: 320, knockCount: 2, hesitateMs: 160, shadowLeadMs: 0,
      enterClass: 'anim-enter-normal', exitClass: 'anim-exit-normal', breathe: true,
      statusApproach: '유리문을 두드린 뒤 잠시 정적이 흐릅니다...',
      statusReady: '다시 두드린 뒤 창구 앞에 모습을 드러냅니다.'
    },
    SHADOW: {
      id: 'SHADOW', speed: 'slow', silenceMs: 150, approachMs: 340, knockCount: 0, hesitateMs: 220, shadowLeadMs: 360,
      enterClass: 'anim-enter-shadow', exitClass: 'anim-exit-normal', breathe: false,
      statusApproach: '등불 아래 그림자가 먼저 길게 드리웁니다.',
      statusReady: '창구 앞에 인물이 들어섭니다.'
    },
    SUDDEN: {
      id: 'SUDDEN', speed: 'silent', silenceMs: 200, approachMs: 110, knockCount: 0, hesitateMs: 60, shadowLeadMs: 0,
      enterClass: 'anim-enter-sudden', exitClass: 'anim-exit-normal', breathe: false,
      statusApproach: '부두가 조용합니다.',
      statusReady: '예고 없이 창구 앞에 누군가 서 있습니다.'
    },
    DELAYED: {
      id: 'DELAYED', speed: 'normal', silenceMs: 160, approachMs: 320, knockCount: 1, hesitateMs: 440, shadowLeadMs: 180,
      enterClass: 'anim-enter-normal', exitClass: 'anim-exit-normal', breathe: true,
      statusApproach: '노크 소리는 났지만 창구 앞이 비어 있습니다...',
      statusReady: '잠시 후 방문객이 모습을 보입니다.'
    },
    RETURN: {
      id: 'RETURN', speed: 'slow', silenceMs: 140, approachMs: 360, knockCount: 1, hesitateMs: 180, shadowLeadMs: 150,
      enterClass: 'anim-enter-shadow', exitClass: 'anim-exit-normal', breathe: true,
      statusApproach: '멀어졌던 발소리가 다시 검문소로 돌아옵니다.',
      statusReady: '떠났던 방문객이 다시 창구 앞에 섰습니다.'
    },
    EMPTY: {
      id: 'EMPTY', speed: 'normal', silenceMs: 220, approachMs: 360, knockCount: 1, hesitateMs: 300, shadowLeadMs: 180,
      enterClass: 'anim-enter-silent', exitClass: 'anim-exit-normal', breathe: false,
      statusApproach: '노크와 발소리가 들립니다...',
      statusReady: '창구 밖 부두에는 아무도 없습니다.'
    }
  };

  const HOSPITAL_PROFILES = {
    school: {
      knockType: 'glass',
      doorType: 'handle',
      ambientIntervalMs: [10000, 18000],
      ambientPool: ['clock', 'rain', 'fluorescent', 'deskScrape', 'distantDoor', 'paStatic', 'shadow']
    },
    harbor: {
      knockType: 'wood',
      doorType: 'handle',
      ambientIntervalMs: [10000, 18000],
      ambientPool: ['wave', 'gull', 'wood', 'shadow']
    }
  };

  const HESITATION_ACTIONS = [
    '방문객이 잠시 망설입니다.',
    '방문객이 검문소 안쪽 선원 명부를 바라봅니다.',
    '방문객이 한동안 아무 말도 하지 않습니다.',
    '방문객이 무언가를 말하려다 멈춥니다.',
    '방문객이 조용히 선원 신분증과 허가증을 내밉니다.'
  ];

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function pickPattern(visitor, dayData, index) {
    if (visitor && visitor.animPattern && PATTERNS[visitor.animPattern]) return PATTERNS[visitor.animPattern];
    const seed = hashStr(`${dayData ? dayData.id : 1}:${visitor ? visitor.id : index}`);
    const isStaff = visitor && visitor.role === 'staff';
    const pool = isStaff
      ? ['NORMAL', 'HURRIED', 'KNOCK', 'SILENT', 'DOUBLE_KNOCK']
      : ['NORMAL', 'KNOCK', 'HESITANT', 'HURRIED', 'SILENT', 'WEAK', 'DOUBLE_KNOCK', 'SHADOW', 'DELAYED'];
    return PATTERNS[pool[seed % pool.length]] || PATTERNS.NORMAL;
  }

  function pickHesitationAction(visitor, dayData) {
    if (visitor && visitor.hesitationText) return visitor.hesitationText;
    const seed = hashStr(`hes:${dayData ? dayData.id : 1}:${visitor ? visitor.id : ''}`);
    return seed % 3 === 0 ? HESITATION_ACTIONS[seed % HESITATION_ACTIONS.length] : '';
  }

  return { PATTERNS, HOSPITAL_PROFILES, HESITATION_ACTIONS, pickPattern, pickHesitationAction };
})();
