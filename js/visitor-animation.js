/* =========================================================
 *  NIGHT SERIES 공통 방문객 등장·퇴장 연출 엔진 (VisitorAnim)
 * ========================================================= */
window.VisitorAnim = (() => {
  const $ = s => document.querySelector(s);
  let runToken = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function getAnimLevel(settings = {}) {
    if (settings.fastMode || settings.visitorAnim === 'off' || reducedMotion()) return 'off';
    if (settings.visitorAnim === 'simple' || settings.lowSpec) return 'simple';
    return 'normal';
  }
  function setStatus(text, visible = true) {
    const el = $('#scene-approach-status');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('visible', !!visible && !!text);
  }
  function setShadow(active) {
    const sh = $('#scene-shadow-layer');
    if (!sh) return;
    sh.classList.remove('passing');
    sh.classList.toggle('active', !!active);
  }
  function clearClasses(el) {
    if (!el) return;
    el.classList.remove(
      'is-hidden', 'anim-idle-breathe',
      'anim-enter-normal', 'anim-enter-hurried', 'anim-enter-weak',
      'anim-enter-silent', 'anim-enter-shadow', 'anim-enter-sudden'
    );
  }
  function cancel() {
    runToken++;
    setStatus('', false);
    setShadow(false);
    if (window.AmbientSfx) AmbientSfx.stopAll();
  }

  async function playEntrance(opts = {}) {
    const myToken = ++runToken;
    const isAlive = () => myToken === runToken;
    const level = getAnimLevel(opts.settings);
    const presets = window.ANIMATION_PRESETS;
    const pattern = opts.pattern || (presets ? presets.pickPattern(opts.visitor, opts.dayData, opts.index || 0) : null);
    const loc = opts.hospitalId || 'school';
    const ph = $('#portrait-human'), pt = $('#portrait-true');

    setShadow(false);
    if (ph) { clearClasses(ph); ph.classList.add('is-hidden'); }
    if (pt) { clearClasses(pt); pt.classList.add('is-hidden'); }

    if (level === 'off' || !pattern) {
      setStatus('', false);
      if (opts.onRenderPortrait) await opts.onRenderPortrait();
      if (!isAlive()) return;
      if (ph) clearClasses(ph);
      if (pt) clearClasses(pt);
      if (opts.onShowDialogue) opts.onShowDialogue();
      if (opts.onRenderDocs) opts.onRenderDocs(false);
      if (opts.onReady) opts.onReady();
      return;
    }

    const scale = level === 'simple' ? 0.38 : 1;
    const ms = v => Math.round(v * scale);

    setStatus(pattern.statusApproach || '복도에서 발소리가 다가옵니다.', true);
    if (opts.onRenderPortrait) await opts.onRenderPortrait();
    if (!isAlive()) return;

    if (pattern.silenceMs > 0) { await wait(ms(pattern.silenceMs)); if (!isAlive()) return; }

    if (window.AmbientSfx) {
      if (pattern.speed !== 'silent') AmbientSfx.playFootsteps(loc, pattern.speed, false);
      if (pattern.knockCount > 0) AmbientSfx.playKnock(loc, pattern.knockCount);
      if (pattern.id === 'NORMAL' || pattern.id === 'HURRIED') {
        setTimeout(() => { if (isAlive() && window.AmbientSfx) AmbientSfx.playDoor(loc, 'open'); }, ms(Math.max(80, pattern.approachMs - 120)));
      }
    }

    if (pattern.shadowLeadMs > 0 && level === 'normal') { setShadow(true); await wait(ms(pattern.shadowLeadMs)); if (!isAlive()) return; }
    if (pattern.approachMs > 0) { await wait(ms(pattern.approachMs)); if (!isAlive()) return; }
    if (pattern.hesitateMs > 0) { setStatus(pattern.statusReady || '', true); await wait(ms(pattern.hesitateMs)); if (!isAlive()) return; }

    setShadow(false);
    if (pattern.id !== 'EMPTY') {
      const enterCls = pattern.enterClass || 'anim-enter-normal';
      [ph, pt].forEach(p => { if (!p) return; clearClasses(p); void p.offsetWidth; p.classList.add(enterCls); });
    }
    if (opts.hesitationAction) { setStatus(opts.hesitationAction, true); await wait(ms(200)); if (!isAlive()) return; }

    setStatus('', false);
    if (opts.onShowDialogue) opts.onShowDialogue();
    await wait(ms(160));
    if (!isAlive()) return;

    if (opts.onRenderDocs) opts.onRenderDocs(true);
    if (window.AmbientSfx) AmbientSfx.playPaperSlide();

    if (level === 'normal' && pattern.breathe && pattern.id !== 'EMPTY' && ph && !opts.isStatic) {
      setTimeout(() => {
        if (!isAlive() || !ph || ph.classList.contains('is-hidden')) return;
        clearClasses(ph); ph.classList.add('anim-idle-breathe');
      }, 460);
    }
    if (opts.onReady) opts.onReady();
  }

  return { cancel, playEntrance };
})();
