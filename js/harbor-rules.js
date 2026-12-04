/* Every displayed harbor rule is backed by these document checks. */
window.HarborRules = (() => {
  const currentDate = '1715.06.12';
  function inspect(v) {
    const problems = [];
    if (v.treasureMapId) problems.push('보물지도는 선원 신분증을 대체하지 못한다.');
    else if (!v.studentId?.name || !v.studentId.seal) problems.push('유효한 선원 신분증이 없다.');
    if (v.studentId?.name !== v.permit?.name) problems.push('신분증과 상륙 허가증의 이름이 다르다.');
    if (!v.permit?.expires || v.permit.expires < currentDate) problems.push('상륙 허가증의 기한이 지났다.');
    if (v.forgedSeal || v.permit?.seal !== '닻과 별 밀랍 인장') problems.push('밀랍 인장이 유효하지 않다.');
    if (v.ship !== v.permit?.cls || v.ship !== v.manifestShip || v.name !== v.manifestName || v.ship !== v.statementShip) problems.push('선박·선원 명부·진술이 일치하지 않는다.');
    if (v.prohibitedCargo) problems.push('금지 화물이 신고되었다: ' + v.prohibitedCargo);
    if (v.wanted) problems.push('현상수배 기록이 있다.');
    if (v.dead && !v.ghostPermit) problems.push('사망 선원의 일반 상륙 허가증은 무효다.');
    if (v.parrotClaim) problems.push('앵무새는 선원으로 인정되지 않는다.');
    return problems;
  }
  return { inspect, verdict: v => inspect(v).length ? 'deny' : 'pass' };
})();
