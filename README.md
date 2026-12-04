# NIGHT HARBOR — 해적섬 야간 검문소

1715년 카리브해 검은산호 섬의 야간 검문 시뮬레이션. 현재 시범판은 **DAY 1만** 구현합니다. 로컬에서 `python3 -m http.server 8123`을 실행하고 `http://127.0.0.1:8123/`에 접속합니다. 별도 빌드 과정은 없습니다.

## 플레이

여섯 방문객의 선원 신분증, 상륙 허가증, 선원 명부, 화물 목록을 대조해 상륙 허가·재검문·거부를 선택합니다. 망원경으로 부두를 관찰하고 전령과 항구 신호를 확인할 수 있습니다. 주사위, 화물 검사, 지도 해독은 방문객과의 대화에서 선택해서 시작하며 건너뛸 수 있습니다. 진행 상태는 브라우저 `localStorage`에 자동 저장됩니다.

## 재사용 범위

- Night School의 검문 진행, 서류 배치와 확대, 판정, 방문객 애니메이션, 저장, 결과 화면, 반응형 CSS 구조
- Night Series의 오디오 믹싱, 음성 재생과 BGM 덕킹, 환경음, 설정, 효과음 재생 구조
- Night School의 노크, 발걸음, 문 효과음 (`assets/audio/sfx/visitor/`)
- Night Hospital 계열 Draw Things 이미지 생성 스크립트와 로컬 YuE Studio 및 Qwen3 TTS 환경

기존 시리즈의 소스와 저장 데이터는 수정하지 않습니다. 이 디렉터리는 독립 Git 저장소입니다.

## 신규 콘텐츠와 자산

- `js/scenarios.js`: DAY 1 방문객 6명, 검문 데이터, 전령·망원경 이벤트, 엔딩 4종
- `js/harbor-rules.js`: 서류 정보와 화물 조사 결과를 실제 판정에 연결
- `js/minigames.js`: 해적 주사위, 밀수품 찾기, 보물지도 해독
- `css/harbor.css`: 첨부 콘셉트의 목재·황동·양피지·야간 항구 톤
- `assets/img/`: Draw Things로 로컬 생성한 검문소·엔딩 배경, 방문객 초상 6장, 망원경 관찰 지점 8장과 이상 징후 1장, 양피지·미니게임 소품·지도
- `assets/audio/voice/`: Qwen3 TTS로 로컬 생성한 방문객 소개 6개, 거부 시 실망 반응 6개, 전령 음성 1개
- `assets/audio/bgm_title.mp3`, `assets/audio/bgm_day_01.mp3`: YuE2로 현지 생성한 짧은 게임 음악

이미지 프롬프트, 시드, 크기와 모델 정보는 `tools/asset_manifest.json`에, 음성 생성 설정은 `tools/voice_manifest.json`에 기록했습니다. 음악 생성 스크립트는 `tools/generate_yue_day1.py`와 `tools/render_yue_saved.py`입니다. 전체 플레이 화면과 시스템 오디오는 `tools/record_gameplay.sh 출력파일.mov 초`로 녹화할 수 있습니다. 생성물은 기존 게임 음악이나 그래픽을 복제하지 않는 독립 자산입니다.

## 검증

`node tests/validate_day1.js`로 방문객 수, 규칙 판정, 화물 발견에 따른 판정 변경, 화면과 미니게임 모듈을 확인합니다. `node --check js/*.js` 형식으로 각 스크립트 구문을 확인할 수 있습니다.

DAY 2–5와 영어 번역은 DAY 1 검토 후 진행할 범위입니다.
