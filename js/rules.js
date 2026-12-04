/* =========================================================
 *  당직 수칙 시스템 (Rules) — 일차별 수칙 및 위조 지침 판별
 * ========================================================= */
window.Rules = (() => {
  let verifiedForged = new Set();

  function resetForDay() {
    verifiedForged = new Set();
  }

  function listHTML(dayData, interactive = false) {
    if (!dayData || !dayData.rules) return '';
    return `<ol class="rules-list">${dayData.rules.map((r, i) => {
      const cls = [
        r.isNew ? 'new' : '',
        r.suspect ? 'suspect' : '',
        verifiedForged.has(i) ? 'verified-forged' : ''
      ].filter(Boolean).join(' ');
      const tag = verifiedForged.has(i) ? ' <small style="color:#b8292f">[위조 확인됨]</small>' : '';
      const btn = (interactive && r.suspect && !verifiedForged.has(i))
        ? ` <button class="q-chip rule-check-btn" data-ridx="${i}">☎ 진위 확인</button>`
        : '';
      return `<li class="${cls}">${r.text}${tag}${btn}</li>`;
    }).join('')}</ol>`;
  }

  function markForged(idx) {
    verifiedForged.add(idx);
  }

  function isForgedVerified(idx) {
    return verifiedForged.has(idx);
  }

  return { resetForDay, listHTML, markForged, isForgedVerified };
})();
