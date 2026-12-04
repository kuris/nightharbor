/* =========================================================
 *  localStorage 저장 — 야간 당직실 (NIGHT SCHOOL)
 *  진행 상태 / 학교 괴담 도감 / 엔딩 / 환경 설정 (버전 관리)
 * ========================================================= */
window.Store = (() => {
  const KEY = 'nightharbor-v1';
  const VERSION = 1;
  let writable = true;

  function checkWritable() {
    try {
      const k = '__nightharbor_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      writable = true;
    } catch (e) {
      writable = false;
    }
    return writable;
  }
  checkWritable();

  const blank = () => ({
    version: VERSION,
    save: null,
    lore: [],
    endings: [],
    settings: {
      muted: false,
      ambient: true,
      volume: 0.85,
      bgmVolume: 0.85,
      sfxVolume: 0.85,
      voiceEnabled: true,
      voiceVolume: 0.9,
      noFlicker: false,
      noShake: false,
      largeText: false,
      visitorAnim: 'normal',
      sceneFx: 'normal',
      typeSpeed: 'normal',
      ambientSfxVolume: 0.8,
      fastMode: false
    },
    plays: 0
  });

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      const parsed = JSON.parse(raw);
      const base = blank();
      if (!parsed || typeof parsed !== 'object') return base;
      return {
        version: VERSION,
        save: parsed.save || null,
        lore: Array.isArray(parsed.lore) ? parsed.lore : [],
        endings: Array.isArray(parsed.endings) ? parsed.endings : [],
        settings: Object.assign(base.settings, parsed.settings || {}),
        plays: Number(parsed.plays) || 0
      };
    } catch (e) {
      return blank();
    }
  }

  function write(d) {
    try {
      d.version = VERSION;
      localStorage.setItem(KEY, JSON.stringify(d));
      writable = true;
    } catch (e) {
      writable = false;
    }
  }

  function update(fn) {
    const d = read();
    fn(d);
    write(d);
    return d;
  }

  return {
    isWritable: () => writable,
    getVersion: () => VERSION,
    getSave: () => read().save,
    setSave: s => update(d => { d.save = JSON.parse(JSON.stringify(s)); }),
    clearSave: () => update(d => { d.save = null; }),
    getLore: () => read().lore,
    unlockLore: id => {
      let isNew = false;
      update(d => {
        if (id && !d.lore.includes(id)) {
          d.lore.push(id);
          isNew = true;
        }
      });
      return isNew;
    },
    getEndings: () => read().endings,
    unlockEnding: id => update(d => {
      if (id && !d.endings.includes(id)) d.endings.push(id);
      d.plays++;
    }),
    getPlays: () => read().plays,
    getSettings: () => read().settings,
    setSettings: s => update(d => { d.settings = Object.assign(d.settings, s); }),
    resetAll: () => write(blank())
  };
})();
