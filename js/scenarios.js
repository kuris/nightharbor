/* NIGHT HARBOR: original DAY 1 story and inspection data. */
(() => {
  const specs = [
    ['morgan','모건 로우','선장','블랙 코럴 호','오~ 드디어 도착했군! 카리브무역조합의 정식 허가를 받아왔지. 술이 식기 전에 상륙시켜 주게!','', '향신료, 건빵','m'],
    ['jack','잭 피어스','신입 해적','종이배 호','오늘부터 해적입니다! 허가증은 제가 직접 그렸는데 꽤 그럴듯하지 않습니까?','seal','건빵, 밧줄','m'],
    ['bella','벨라 크루즈','향신료 상인','새벽 마리골드 호','계피 세 상자, 후추 두 상자. 그리고 제 웃음소리는 면세입니다.','', '계피, 후추','f'],
    ['tom','톰 버넷','술 취한 선원','블랙 코럴 호','제 이름이요? 잠깐만요. 어제까지는 알고 있었는데.','name','럼주, 건빵','m'],
    ['adela','아델라 베인','여성 해적 선장','은빛 물결 호','제 배가 먼저 들어왔소. 내 부하들은 바다보다 내 시간 약속을 더 무서워하거든.','', '식수, 항해도','f'],
    ['luca','루카 페레즈','보물 사냥꾼','푸른 게 호','신분증을 잃어버렸지만 지도는 있소! 내 얼굴도 꽤 정확하게 그려놨다니까.','map','보물지도, 나침반','m']
  ];
  const notes = {
    seal: '상륙 허가증의 밀랍 인장이 위조되었다.',
    name: '신분증과 상륙 허가증의 이름이 일치하지 않는다.',
    map: '보물지도는 선원 신분증을 대체할 수 없다.'
  };
  const denyLines = {
    morgan: '모건: 으음, 내 모자까지 실망했군. 항구 관리인에게 다시 가보리다.',
    jack: '잭: 아아, 첫날부터 퇴짜라니! 허가증 그리는 연습을 더 하겠습니다.',
    bella: '벨라: 이런, 제 향신료보다 마음이 더 쓰리네요. 돌아가죠.',
    tom: '톰: 에구, 배로 돌아가야겠군요. 어느 배였더라?',
    adela: '아델라: 유감이군. 내 선원들에게 기다리라고 전하겠소.',
    luca: '루카: 아, 실망이오. 다음에는 진짜 신분증을 찾아오겠소.'
  };
  const visitors = specs.map(([key,name,job,ship,line,issue,cargo,gender],i) => ({
    id: 'd1_' + key, name, title: job + ' ' + name, role: 'sailor', gender,
    voice: 'characters/' + key + '.mp3',
    imgBase: key, look: { gender, role: 'staff', style: gender === 'f' ? 'long' : 'short', outfit: 'coat', cloth: gender === 'f' ? '#665044' : '#44362d', hair: '#2b1e18', skin: '#c49a77', bg: '#1a2a35' },
    dialogue: [line],
    questions: [{ q: '선박과 화물을 다시 확인하겠습니다.', a: issue === 'name' ? '허가증에 팀이라고요? 톰입니다, 톰.' : issue === 'seal' ? '밀랍이 없어서 먹물로 도장을 그렸습니다. 예술 점수는 없나요?' : issue === 'map' ? '지도 구석에 그린 얼굴이 바로 저요!' : ship + '에 타고 왔습니다. 화물은 ' + cargo + '입니다.' }],
    checkResult: notes[issue] || '항구 기록과 선원 명부가 일치한다.',
    studentId: { name, idNo: 'NH-1715-0' + (i+1), cls: job + ' · ' + ship, issued: '1715.06.01', seal: issue === 'map' ? '' : '검은산호 항구 인장' },
    permit: { name: issue === 'name' ? '팀 버넷' : name, cls: ship, reason: '상륙 및 보급', time: '22:' + String(5+i*10).padStart(2,'0'), expires: '1715.06.18', seal: issue === 'seal' ? '손으로 그린 문어' : '닻과 별 밀랍 인장' },
    ship, cargo, manifestName: name, manifestShip: ship, statementShip: ship,
    forgedSeal: issue === 'seal', treasureMapId: issue === 'map', violation: notes[issue] || '',
    verdict: issue ? 'deny' : 'pass', trueForm: null,
    lines: { pass: '고맙소. 썰물 전에 한잔할 수 있겠군!', deny: denyLines[key] },
    epilogue: { pass: name + '이(가) 부두로 향했다.', deny: name + '이(가) 배로 돌아갔다.' },
    outcomes: {}
  }));
  window.GAME_DATA = {
    config: { startScore: 50, baseWage: 10, accuracyBonus: 3, finePerMistake: 5, riskMax: 100, shareUrl: 'https://github.com/kuris/nightharbor' },
    images: { title: 'backgrounds/title.png', 'scene-bg': 'backgrounds/scene-bg.png', desk: 'backgrounds/desk.png', ...Object.fromEntries(specs.map(s => [s[0], 'portraits/' + s[0] + '.png'])) },
    registry: visitors.map(v => ({ name: v.name, cls: v.title + ' · ' + v.ship, idNo: v.studentId.idNo, status: '입항 신고', fromDay: 1 })),
    yearbook: [{ year: '1715년 6월', title: '항구 관리인 기록', text: '등대가 세 번 깜박일 때만 안전 신호다. 물속에서 건져 올린 명부는 아직 대조 중.' }],
    days: [{
      id: 1, title: 'DAY 1 — 첫 근무', hanja: 'DAY 1', subtitle: '1715년 6월 12일 (월)', date: '1715.06.12', clockStart: '22:00',
      intro: ['카리브해 검은산호 섬의 밤. 오늘부터 당신은 항구 검문관이다.', '술집은 시끄럽고 파도는 느리다. 서류는 둘 중 어느 쪽보다 정확해야 한다.'],
      registry: true, yearbook: true, mirror: 'unlocked',
      rules: [
        { text: '선원 신분증과 상륙 허가증의 이름이 일치해야 한다.' },
        { text: '허가증의 유효기간과 항구 관리인의 밀랍 인장을 확인한다.' },
        { text: '선박명과 선원 명부가 일치해야 한다.' },
        { text: '금지 화물과 현상수배범은 상륙시킬 수 없다.' },
        { text: '보물지도는 신분증을 대체하지 못한다.', isNew: true },
        { text: '앵무새는 선원으로 인정하지 않는다.', isNew: true }
      ],
      cctvAnomalies: [{ id: 'd1_dock', cam: 'cam02', title: '제2부두의 세 번째 밧줄', hint: '은빛 물결 호 옆에서 물속으로 이어지는 밧줄', visual: 'figure', img: 'assets/img/telescope/cam02_anomaly.png', lore: 'lore_dock', counter: 'record' }],
      phoneEvents: [{ id: 'd1_messenger', atVisitor: 3, caller: '항구 관리인 전령', voice: 'phone/messenger.mp3', text: '정식 허가증은 닻과 별 밀랍 인장입니다. 손으로 그린 문어는 인장이 아닙니다.' }],
      paEvents: [{ id: 'd1_bell', atVisitor: 4, title: '항구 경고 종', text: '만조가 다가옵니다. 제2부두의 밧줄을 점검하십시오.', anomalous: false, bell: true }],
      visitors
    }],
    lore: [{ id: 'lore_dock', icon: '⚓', title: '제2부두의 세 번째 밧줄', sub: '첫날 밤', story: ['은빛 물결 호의 선원이 묶은 적 없는 세 번째 밧줄이 물속으로 이어져 있었다.'] }],
    endings: [
      { id: 'upright', title: '첫 근무 완료', hanja: '⚓', tone: 'dawn', text: ['첫날 검문을 마쳤다. 검은산호 항구는 아직 유쾌하다. 먼바다의 안개만이 내일의 이야기를 품고 있다.'] },
      { id: 'secret', title: '등대의 신호', hanja: '✦', tone: 'truth', text: ['망원경 기록에서 세 번째 밧줄을 발견했다. 항구 관리인은 보고를 듣고 잠시 말을 잃었다.'] },
      { id: 'loop', title: '길어진 밤', hanja: '☾', tone: 'loop', text: ['잘못된 판정이 쌓이자 항구에는 검문관을 믿지 못한다는 소문이 돌았다.'] },
      { id: 'missing', title: '어둠 속의 검문소', hanja: '✕', tone: 'blood', text: ['경고 신호를 놓친 밤, 검문소의 등불이 꺼졌다.'] }
    ]
  };
})();
