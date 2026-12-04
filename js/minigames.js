/* Three optional DAY 1 diversions. Uses the existing desk panel, Sound and save state. */
window.HarborMini = (() => {
  let api, visitor, stage, busy = false;
  const $ = s => document.querySelector(s);
  const results = () => api.state().miniGames || (api.state().miniGames = {});
  function close() {
    busy = false;
    $('#panel-mini').classList.remove('active');
    $('#panel-desk').classList.add('active');
    document.querySelectorAll('.con-tab').forEach(t => t.classList.toggle('active', t.dataset.mode === 'desk'));
  }
  function record(kind, data) {
    results()[visitor.id] = { kind, ...data };
    api.save();
    api.refreshQuestions();
    api.say(visitor.title, [data.line]);
    close();
    api.refresh();
  }
  function open(v) {
    visitor = v; stage = $('#mini-stage'); busy = false;
    $('#panel-desk').classList.remove('active');
    $('#panel-mini').classList.add('active');
    document.querySelectorAll('.con-tab').forEach(t => t.classList.remove('active'));
    if (v.id === 'd1_morgan') dice();
    else if (v.id === 'd1_bella') cargo();
    else if (v.id === 'd1_luca') map();
  }
  function dice() {
    stage.innerHTML = '<h2>⚄ 해적 주사위</h2><p>모건 선장: “검문관도 운이 필요하지. 금화 2닢으로 승부하겠나?”</p><div class="dice-board"><div class="wood-die" id="die-you">⚀</div><div class="wood-die" id="die-pirate">⚀</div></div><p id="mini-status">높은 눈이 이깁니다. 무승부면 판돈을 돌려받습니다.</p><div class="mini-actions"><button class="btn primary" id="mini-roll">금화 2닢 걸고 굴리기</button><button class="btn" id="mini-skip">정중히 거절</button></div>';
    $('#mini-skip').onclick = () => record('dice', { line: '모건: 하하, 신중한 검문관이군. 서류는 그래도 봐주게.' });
    $('#mini-roll').onclick = () => {
      if (busy || api.state().score < 2) return;
      busy = true; $('#mini-roll').disabled = true; $('#mini-skip').disabled = true;
      Sound.coin(); Sound.cardClack();
      const dice = [$('#die-you'), $('#die-pirate')];
      dice.forEach(d => d.classList.add('rolling'));
      let ticks = 0;
      const timer = setInterval(() => {
        dice.forEach(d => d.textContent = '⚀⚁⚂⚃⚄⚅'[Math.floor(Math.random()*6)]);
        if (++ticks < 12) return;
        clearInterval(timer);
        dice.forEach(d => d.classList.remove('rolling'));
        const you = 1 + Math.floor(Math.random()*6), pirate = 1 + Math.floor(Math.random()*6);
        dice[0].textContent = '⚀⚁⚂⚃⚄⚅'[you-1]; dice[1].textContent = '⚀⚁⚂⚃⚄⚅'[pirate-1];
        const delta = you > pirate ? 2 : you < pirate ? -2 : 0;
        api.state().score += delta;
        $('#mini-status').textContent = `검문관 ${you} : 모건 ${pirate} — ${delta > 0 ? '금화 2닢 획득' : delta < 0 ? '금화 2닢 잃음' : '무승부'}`;
        $('#mini-roll').replaceWith(Object.assign(document.createElement('button'), { className: 'btn primary', textContent: '검문으로 돌아가기', onclick: () => record('dice', { delta, line: delta > 0 ? '모건: 이런! 주사위도 항구 관리인 편인가?' : delta < 0 ? '모건: 하하! 내 모자가 운을 부르지.' : '모건: 우리 둘 다 바다에 빚진 셈이군.' }) }));
        api.save(); api.refresh();
      }, 80);
    };
  }
  function cargo() {
    const items = [
      ['계피 상자', '신고된 계피입니다. 향이 진하군.'],
      ['후추 자루', '신고된 후추입니다. 재채기가 납니다.'],
      ['허술한 바닥판', '이중 바닥 아래에 은제 단검 여섯 자루가 숨겨져 있습니다.'],
      ['빈 술병', '비어 있습니다. 벨라의 농담처럼요.']
    ];
    stage.innerHTML = '<h2>⚓ 화물 상자 검사</h2><p>벨라: “열어도 좋지만 향신료 값은 물어주셔야 해요.”</p><div class="cargo-crate" id="cargo-items"></div><p id="mini-status">물건을 눌러 확인하세요. 이중 바닥을 찾으면 실제 판정에 반영됩니다.</p><div class="mini-actions"><button class="btn" id="mini-finish">검사 종료</button></div>';
    const box = $('#cargo-items');
    items.forEach(([label,detail],i) => {
      const b = document.createElement('button');
      b.className = 'cargo-item'; b.textContent = ['▤','◈','▥','♧'][i] + ' ' + label;
      b.onclick = () => {
        Sound.paper(); b.disabled = true;
        $('#mini-status').textContent = detail;
        if (i === 2) {
          visitor.prohibitedCargo = '신고하지 않은 은제 단검';
          b.classList.add('found');
          results()[visitor.id] = { kind: 'cargo', found: true };
          api.save();
        }
      };
      box.appendChild(b);
    });
    $('#mini-finish').onclick = () => record('cargo', { found: !!visitor.prohibitedCargo, line: visitor.prohibitedCargo ? '벨라: 아, 그건... 후추를 자르는 칼이라고 해두죠.' : '벨라: 보셨죠? 제 웃음소리 빼곤 신고할 것이 없답니다.' });
  }
  function map() {
    const rotations = [1,3,2,1]; let turns = [0,0,0,0];
    stage.innerHTML = '<h2>🗺 찢어진 보물지도</h2><p>루카: “네 조각을 돌려 닻 문양을 맞춰주시오. 신분증 대신은 안 된다고요? 그건 압니다.”</p><div class="map-pieces" id="map-pieces"></div><p id="mini-status">조각을 눌러 90°씩 돌리세요. 네 방향이 맞으면 해도에 숨은 문양이 드러납니다.</p><div class="mini-actions"><button class="btn" id="mini-finish">지도 접기</button></div>';
    const box = $('#map-pieces');
    rotations.forEach((target,i) => {
      const b = document.createElement('button'); b.className = 'map-piece';
      b.innerHTML = '<span class="map-tile"></span>';
      b.querySelector('span').style.transform = 'rotate(' + (-target * 90) + 'deg)';
      b.setAttribute('aria-label', '지도 조각 ' + (i+1) + ' 회전');
      b.onclick = () => {
        Sound.paperSoft(); turns[i] = (turns[i]+1)%4;
        b.querySelector('span').style.transform = 'rotate(' + ((turns[i]-target)*90) + 'deg)';
        b.classList.toggle('correct', turns[i] === rotations[i]);
        if (turns.every((n,j) => n === rotations[j])) {
          $('#mini-status').textContent = '완성! 외곽 암초 아래에 세 갈래 닻 문양이 나타났습니다.';
          results()[visitor.id] = { kind: 'map', solved: true }; api.save();
          $('#mini-finish').textContent = '단서를 기록하고 돌아가기';
        }
      };
      box.appendChild(b);
    });
    $('#mini-finish').onclick = () => record('map', { solved: !!results()[visitor.id]?.solved, line: results()[visitor.id]?.solved ? '루카: 그 문양... 내가 찾던 것은 금화가 아닐지도 모르겠군.' : '루카: 알겠소. 다음에 더 좋은 지도를 들고 오리다.' });
  }
  function buttonFor(v) {
    const label = { d1_morgan: '⚄ 주사위 승부', d1_bella: '⚓ 화물 검사', d1_luca: '🗺 지도 해독' }[v.id];
    if (!label || results()[v.id]) return;
    const b = document.createElement('button'); b.className = 'q-chip mini-launch'; b.textContent = label;
    b.onclick = () => { Sound.click(); open(v); };
    $('#question-list').appendChild(b);
  }
  function restore(v) {
    const saved = results()[v.id];
    if (saved?.found) v.prohibitedCargo = '신고하지 않은 은제 단검';
  }
  return { init: hooks => { api = hooks; }, buttonFor, restore, close };
})();
