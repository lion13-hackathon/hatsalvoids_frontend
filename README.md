# Hatsalvoids Frontend (He always 거리)

React 기반의 지도 애플리케이션으로, 현재 위치와 시간을 바탕으로 건물 그늘(Shade)을 시각화하고 웹소켓을 통해 주변 가게/건물 정보를 수신하여 마커로 표시합니다. OpenLayers와 VWorld 타일, SockJS, Open-Meteo API를 사용합니다.

## 주요 기능

- **그늘 보기**: 시간/위치 기반으로 백엔드 `GET /api/v1/shades`를 호출하고 그늘 스트립과 건물 폴리곤을 지도에 렌더링
- **주변 가게 찾기**: SockJS 웹소켓(`/ws/buildingSummary`)을 통해 주변 건물 요약을 스트리밍 수신 → 마커 및 팝업 표시
- **현재 위치 추적**: 10초 간격으로 사용자 위치 마커를 업데이트하여 지도에 표시
- **날씨 표시**: Open-Meteo API로 현재 기온/날씨 코드를 받아 상단에 간단한 아이콘과 함께 표기

## 기술 스택

- React 19, Create React App (react-scripts 5)
- OpenLayers (`ol`) + VWorld WMTS 타일
- SockJS (웹소켓 클라이언트)
- Web APIs: Geolocation, Fetch

## 시작하기

### 요구 사항

- Node.js 18+ (권장 20+) / npm

### 설치

```bash
npm install
```

### 환경 변수 설정

백엔드 API 및 웹소켓 엔드포인트는 `REACT_APP_API_HOST`로 주입합니다.

`.env` 예시:

```bash
# 백엔드 호스트 (예: 로컬 스프링부트)
REACT_APP_API_HOST=http://localhost:8080
```

참고사항:

- 개발 모드에서는 `package.json`의 `proxy`가 `http://localhost:8080`으로 설정되어 있어 REST 호출은 프록시됩니다. 단, 웹소켓은 프록시 대상이 아니므로 반드시 `REACT_APP_API_HOST`가 필요합니다.
- VWorld 타일 API 키는 다음 위치에서 사용됩니다. 필요 시 본인 키로 교체하세요.
  - `public/index.html`의 `<script src="https://map.vworld.kr/...&apiKey=...">`
  - `src/ShadeMapComponent.js`의 `const API_KEY = "..."`

### 개발 서버 실행

```bash
npm start
```

브라우저에서 `http://localhost:3000` 접속.

### 프로덕션 빌드

```bash
npm run build
```

`build/` 폴더가 생성됩니다. 정적 호스팅(Nginx, S3/CloudFront 등)으로 배포할 수 있습니다.

### 테스트 실행

```bash
npm test
```

## 폴더 구조

```text
hatsalvoids_frontend/
  public/
    index.html           # VWorld/SockJS 스크립트 로드, root div
    images/              # UI 아이콘들
    manifest.json        # PWA 메타
  src/
    App.js               # 상단 시간/날씨, 버튼, 지도 컨테이너
    ShadeMapComponent.js # OpenLayers 지도, 타일/레이어/그늘 렌더링, 위치 추적
    BuildingMarkerComponent.js # 마커 및 팝업 관리(오버레이 포함)
    TimeSettingPopup.js  # 날짜/시간 선택 팝업
    ErrorMessagePopup.js # 에러 메시지 팝업
    WebSocketService.js  # SockJS 연결/요청 유틸
```

## 동작 개요

- **그늘 보기**

  - 현재 위치(Geolocation)와 선택/현재 시간을 사용해 `GET ${REACT_APP_API_HOST}/api/v1/shades` 호출
  - 응답의 `shadeGeometryResults`를 변환하여 그늘 스트립과 건물 폴리곤을 OpenLayers 레이어로 렌더링

- **주변 가게 찾기**

  - SockJS로 `${REACT_APP_API_HOST}/ws/buildingSummary`에 접속 후 요청을 전송
  - 요청 메시지 예시:
    ```json
    {
      "type": "buildingSpec",
      "requestId": "req-<timestamp>",
      "payload": { "x": "<lon>", "y": "<lat>", "radius": "100" }
    }
    ```
  - 서버가 `type: "message"`로 내려주는 `payload`(건물명, 좌표, 카테고리 등)를 받아 마커 추가 → 팝업으로 상세 표시

- **날씨 표시**
  - Open-Meteo API로 현재 위치의 기온/코드를 받아 간단한 아이콘과 함께 상단에 노출

## 환경/설정 팁

- **HTTPS/Geolocation**: 프로덕션에서 위치 권한은 HTTPS에서 더 원활합니다. 로컬은 `localhost` 예외가 허용됩니다.
- **CORS**: REST는 CRA 프록시로 우회되지만, 웹소켓은 서버에서 CORS/Handshake 설정이 필요할 수 있습니다.
- **ngrok 경고 헤더**: 그늘 API 요청에 `ngrok-skip-browser-warning` 헤더를 추가하여 경고를 피합니다.
- **타일 API 키 관리**: 키는 공개 리포지토리에 커밋하지 않는 것이 좋습니다. 환경변수/서버 프록시로 관리 고려.

## 스크립트

- `npm start`: 개발 서버 실행
- `npm run build`: 프로덕션 빌드
- `npm test`: 테스트 실행
- `npm run eject`: CRA 구성 추출(권장하지 않음)

## 문제 해결

- 위치 권한 거부: 브라우저 설정에서 위치 권한 허용 후 새로고침
- 웹소켓 연결 실패: `REACT_APP_API_HOST` 확인, 서버 가동 상태 및 CORS/엔드포인트 경로 점검
- 타일 미표시: VWorld API 키 유효성 및 도메인 등록 확인
- 그늘 데이터 미표시: 백엔드 응답의 `status`/`message` 확인 (400 응답 시 UI 팝업으로 메시지 표시)

## 라이선스

내부 프로젝트 용도. 별도 공지 전까지 외부 배포/라이선스 없음.

---

## 제출용 서비스 설명(1000자 내외)

‘HE ALWAYS 거리’는 여름철 도심 보행의 불쾌감과 건강 위험을 줄이는 것을 목표로 한 AI 기반 보행 지도 서비스입니다. 핵심은 “길찾기”가 아니라 “지도” 위에서 시공간적 환경 정보를 시각화하고, 그 정보로 사용자의 판단과 경험을 돕는 데 있습니다. 본 서비스는 시간대별 태양 고도, 건물 높이, 일사량 등을 바탕으로 특정 시점·위치에서의 실제 그늘 분포를 계산하여 지도로 보여줍니다. 사용자는 지도만 보아도 어느 길이 시원한지 직관적으로 파악할 수 있으며, 필요 시 쾌적한 동선을 스스로 선택합니다. 기존 지도 서비스가 거리·시간 중심의 정적 정보 제공에 머물렀다면, ‘HE ALWAYS 거리’는 “체감 환경”이라는 동적 레이어를 제공해 여름 도심 보행의 본질적 문제(과도한 햇빛 노출, 피로, 위험)를 줄입니다.

또한 지도 상에서 주변 상권을 자연스럽게 노출합니다. 웹소켓으로 인근 장소의 요약 데이터를 실시간 수신하고, 카드형 팝업에 장소명·분류·요약을 간결하게 제공합니다. 과한 탐색 없이도 “지금 내 동선에서 잠시 머물 곳”을 빠르게 결정하도록 돕습니다. 날씨 API로 현재 기온을 함께 제시해, “기온-그늘-장소”가 하나의 맥락으로 연결되도록 UI를 설계했습니다. MVP는 OpenLayers·VWorld 타일·공공데이터를 활용해 신뢰도 높은 그늘 시각화를 구현했고, 10초 주기의 사용자 위치 갱신으로 ‘지금 여기’ 맥락을 강화합니다.

타깃은 여름철 보행에서 쾌적함을 원하는 시민·관광객이며, 동시에 그늘 동선에 맞춰 노출되는 지역 상권(카페·식당·점포)입니다. 기대효과는 다음과 같습니다. 사용자 측면에서는 열 스트레스 감소와 보행 만족도 상승, 상권 측면에서는 보행 흐름과 매장 노출 간의 단절 완화입니다. 궁극적으로 ‘HE ALWAYS 거리’는 단순 경로 제시가 아니라, “도심 보행 경험을 환경 데이터로 증강하는 지도 서비스”로서 도시와 사람, 지역 상권을 유기적으로 연결합니다. 이로써 여름철 건강·안전·활력을 함께 추구하는 지속가능한 도시 보행 문화를 지향합니다.

## 발표자료 8장 구성안

1. 표지 — 제목/로고/슬로건/팀명
2. 문제 정의와 인사이트 — 폭염 지표·인터뷰 핵심
3. 기회와 타깃 — 사용자/상권 페인포인트, 가치 가설
4. 핵심 가치제안(지도) — “길찾기 X, 지도 O”, 그늘 레이어 개념도
5. 기능 개요(플로우) — 그늘 렌더링 → 장소 카드 → 상세, 기온/위치
6. 구현 아키텍처 — 데이터→그늘계산→OL 레이어, 웹소켓 요약 수신
7. 차별점·효과 — 기존 대비 차별, 사용자/상권 기대효과 지표 가설
8. 로드맵·운영 — MVP→파일럿→B2B/B2G, KPI/목표

## 기획안 보완(요약/비전/KPI/로드맵)

- **한 문장 요약**: 실시간 그늘 레이어로 여름 보행을 시원하게 만들고, 동선 맥락의 장소를 자연스럽게 연결하는 AI 지도 서비스
- **비전**: 도심 보행의 체감 환경을 데이터로 증강하는 표준 지도 레이어화
- **KPI(예시)**: 세션당 체류시간, 그늘 경로 이용률, 장소 카드 클릭률/전환, 재방문율, 파일럿 상권 매출 지표
- **로드맵**: M0-1 MVP 고도화 → M2-3 파일럿(상권 1~2곳) → M4-6 지자체 PoC/접근성 확장 → 상용화(B2B/B2G)
