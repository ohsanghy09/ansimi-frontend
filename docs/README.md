# 안심이 개발 문서

2026-12-04 기준. 현재 구현은 프론트 `develop`의 [`181480f`](https://github.com/shinhan-ansimi/ansimi-frontend/commit/181480f)까지 반영했다. 2026-11-24 연동 기록의 기준 커밋은 프론트 [`29232c9`](https://github.com/shinhan-ansimi/ansimi-frontend/commit/29232c90cbb7df03def229017cadddc0a6784d0e)와 백엔드 [`2aa1f85`](https://github.com/shinhan-ansimi/ansimi-backend/commit/2aa1f853b2012124e86f3938894c2eb3c85144c9)다.

## 경로 조회와 귀가 안내 UX 개선 현황

1~8번은 구현을 완료했다. 실제 브라우저와 스마트폰에서 확인할 항목은 9번과 아래 검증 기준에 남겨 둔다.

1. [x] **버튼의 터치 반응**. 앱의 활성 버튼을 누르면 1px 내려가고, 살짝 어두워지며 그림자가 사라진다. 손을 떼면 약 120ms에 걸쳐 돌아온다. 동작 줄이기가 켜져 있으면 위치를 이동시키지 않고 스타일을 즉시 바꾼다. [공통 스타일](../src/index.css)
2. [x] **경로 조회 로딩과 재시도**. `경로 찾기` 버튼 안에 스피너와 `경로를 찾고 있어요`를 표시한다. 요청 중에도 버튼 크기를 유지하고 지도를 조작할 수 있다. 조회에 실패하면 확정한 출발지·도착지를 유지하고 오류 옆에 `다시 시도`를 표시한다. [메인 화면](../src/pages/MainPage.tsx)
3. [x] **출발·도착 카드와 지도 핀 강조**. 위치를 확정하면 해당 카드와 지도 핀에 연한 강조 테두리가 약 600ms 동안 표시된 뒤 약 240ms에 걸쳐 사라진다. 위치를 고르는 동안에는 카드에 `선택 중`이 표시되고, 확정된 위치에는 지도에 `출발`·`도착` 라벨이 남는다. [위치 카드](../src/components/location/LocationCard.tsx) · [지도](../src/components/KaKaoMap.tsx)
4. [x] **주변 시설 로딩과 결과 상태**. 시설을 조회하는 동안에도 추천 경로와 `귀가 시작`을 사용할 수 있다. 시설 카드에는 목록 모양의 스켈레톤을 표시한다. 조회가 끝나면 결과 목록, 주변 시설 없음, 선택한 유형의 결과 없음, 일부 또는 전체 조회 실패를 구분해 표시한다. 일부 또는 전체 조회에 실패하면 `시설 다시 찾기`를 제공한다. [시설 카드](../src/components/FacilityDetails.tsx) · [조회 상태](../src/hooks/useRouteFacilities.ts)
5. [x] **시설 상세 전환과 지도 마커 강조**. 목록에서 상세를 열면 카드 높이를 유지한 채 내용을 짧게 전환한다. 목록과 지도는 같은 시설 선택 상태를 공유하며, 상세를 닫거나 다른 시설을 열면 마커 강조를 갱신한다. 지도 마커에서 여는 다이얼로그에는 약 180ms의 등장 효과가 있다. [시설 상세와 마커](../src/components/FacilityDetails.tsx)
6. [x] **시설 주소 복사 안내**. 주소가 있는 시설은 목록에서 연 상세와 지도 다이얼로그에서 `주소 복사`를 쓸 수 있다. 일반 브라우저에서는 성공 시 화면 하단에 `주소를 복사했어요`를 약 2.4초 동안 표시한다. Android로 식별된 브라우저에서는 시스템 알림과 겹치지 않도록 복사 버튼에 `복사 완료`를 표시한다. 복사에 실패하면 상세 화면에 직접 복사하라는 안내를 표시한다. [시설 상세](../src/components/FacilityDetails.tsx)
7. [x] **GPS와 재탐색 상태**. `다음 안내` 카드의 같은 위치에 GPS 확인 중, 낮은 정확도, 재탐색 중 상태를 표시한다. 새 경로를 요청하는 동안이나 요청에 실패했을 때 기존 경로를 지도에 유지한다. 실패하면 카드에 `경로 다시 찾기`를 제공하고, 성공하면 새 경로와 다음 안내를 함께 갱신한다. 위치 권한 오류도 이 카드에서 안내한다. [귀가 안내](../src/components/HomeGuide.tsx) · [위치 감시](../src/hooks/useCurrentPosition.ts)
8. [x] **귀가 안내 지도 전환**. 지도 위의 `전체 경로 보기`는 경로 전체를 화면에 맞춘다. `현재 위치로 이동`은 GPS 위치를 받으면 활성화되고, 누르면 최신 위치를 중심으로 지도를 확대한다. 두 버튼은 36px 높이로 표시하며 44px의 터치 영역을 확보한다. [귀가 안내](../src/components/HomeGuide.tsx) · [지도](../src/components/KaKaoMap.tsx)
9. [ ] **접근성과 실제 사용 흐름 검증**. 실제 브라우저에서 키보드 포커스와 동작 줄이기를 확인하고, 실제 스마트폰에서 위치 권한·귀가 안내·지도 전환·주소 복사·PWA 복귀를 검증한다.

### 화면 스타일

- Color Hunt 팔레트의 밝은 초록 `#9DC08B`, 초록 `#609966`, 짙은 올리브 `#40513B`를 사용한다. 화면 배경은 팔레트의 크림색에서 노란 기를 줄인 `#F3F6EC`, 카드 배경은 흰색에 가까운 `#FCFDF9`로 표시한다. 지도 위험도, 시범 권역, 오류는 각각의 상태를 나타내는 색으로 표시한다. [공통 스타일](../src/index.css) · [Color Hunt 팔레트](https://colorhunt.co/palette/edf1d69dc08b60996640513b)
- 카드와 버튼에는 옅은 올리브색 그림자를 사용한다. 주변 시설 목록은 바깥 카드에 그림자를 주고, 장소 행은 누를 때 연한 배경색으로 표시한다. `경로 다시 찾기`는 메인과 귀가 안내 화면 모두 테두리 없이 그림자를 사용한다. 키보드로 포커스를 옮기면 윤곽선이 표시된다. [메인 화면](../src/pages/MainPage.tsx) · [시설 카드](../src/components/FacilityDetails.tsx) · [공통 스타일](../src/index.css)

### 검증 기준

- [ ] `/?routeExample=1`에서 버튼의 터치 반응, 주소 검색 후 즉시 확정, 위치 확정 시 카드와 핀의 강조, 경로 조회 중 버튼 크기와 지도 조작, 완료 후 `귀가 시작`을 확인한다.
- [ ] `/?routeExample=1&routeError=1`에서 첫 요청이 실패한 뒤 입력이 유지되고 재시도가 성공하는지 확인한다.
- [ ] `/?routeExample=1&facilityExample=1`에서 시설 목록과 상세의 전환, 지도 마커 강조, 시범 편의점의 주소 복사를 확인한다. 상세를 닫으면 시설 필터와 지도·목록 위치가 유지되는지 확인한다. 실제 시설 조회에서는 스켈레톤, 시설 조회 중 귀가 시작, 주변 시설 없음, 선택한 유형의 결과 없음, 조회 실패를 확인한다.
- [ ] 키보드로 시설 다이얼로그를 닫았을 때 포커스가 돌아오는지 확인한다. 동작 줄이기 설정에서도 색·테두리·문구로 선택과 진행 상태를 구분할 수 있는지 확인한다.
- [ ] 실제 스마트폰에서 위치 권한, GPS 확인과 낮은 정확도, 걷는 중 다음 안내, 이탈 재탐색 성공·실패, 도착, 전체 경로와 현재 위치 전환을 확인한다. PWA 설치와 화면 잠금 후 복귀도 확인한다.
- [ ] Android와 iPhone에서 시설 주소를 복사한 뒤 다른 앱에 붙여넣어 주소가 일치하는지 확인한다. Android에서는 앱 스낵바가 시스템 알림과 겹치지 않는지, iPhone에서는 스낵바가 정상적으로 표시되는지 확인한다.
- [x] `npm run build`와 `npm run lint`를 실행했다. 모의 환경에서 경로 요청 실패 후 재시도, 시설 조회 상태, 시설 선택과 마커 강조, 주소 복사 성공·실패와 Android 표시 분기, GPS 재탐색, 지도 보기 전환을 확인했다.

참고 자료는 [IBM Carbon 로딩](https://www.carbondesignsystem.com/building-blocks/core/patterns/loading), [Material Design 스낵바](https://m3.material.io/components/snackbar/overview), [Google Maps GPS 상태 안내](https://support.google.com/maps/answer/3273406?co=GENIE.Platform%3DiOS), [Apple 지도 전체 경로 보기](https://support.apple.com/ko-kr/guide/iphone/iph1b3553719/ios)다.

## 현재 사용자 흐름

1. **출발지·도착지 설정**. 주소 또는 장소를 검색하거나 지도를 움직여 중앙 핀으로 선택한다. 주소·장소 검색은 먼저 온 결과부터 표시하고 정확히 일치하는 결과를 우선한다. 검색 결과를 선택하면 장소명과 주소를 바로 확인해 확정할 수 있다. 핀을 옮기면 새 주소를 조회한다. 현재 위치를 출발지로 사용할 수 있고, 확정 위치에는 색이 다른 ‘출발’·‘도착’ 라벨이 표시된다. [메인 화면](../src/pages/MainPage.tsx) · [주소·장소 검색](../src/hooks/useLocationSearch.ts) · [카카오맵](../src/components/KaKaoMap.tsx)
2. **경로 찾기**. 시범 서비스 권역은 서울시 전체다. 양쪽 위치를 확정하면 추천 경로를 요청한다. 전체 도보 경로는 회색 선으로 그리고, 응답에서 평가된 구간에 위험도 색을 덧그린다. 평가 구간이 없는 응답은 일반 도보 경로로 표시하고 ‘위험도 평가 데이터 없음’을 안내한다. 지도 아래에는 경로 요약과 ‘귀가 시작’을 주변 시설보다 먼저 배치한다. [응답 처리](../src/lib/routes.ts) · [백엔드 경로 서비스](https://github.com/shinhan-ansimi/ansimi-backend/blob/develop/src/main/java/com/ansimi/route/RouteService.java)
3. **경로 주변 시설**. 카카오 장소 검색에서 편의점(`CS2`), 병원(`HP8`), 약국(`PM9`)을 찾는다. 전체 도보 경로를 우선 사용하고, 전체 경로가 없으면 평가 구간을 기준으로 계산한다. 경로 선까지의 최단 거리가 100m 이내인 시설만 남기고 장소 ID로 중복을 제거한다. 지도와 목록에는 같은 아이콘·유형 필터를 적용하며, 각 유형 안에서 경로에 가까운 순으로 정렬한다. 이 거리는 경로 선까지의 거리다. [시설 조회](../src/lib/facilities.ts) · [조회 상태](../src/hooks/useRouteFacilities.ts) · [시설 아이콘](../src/assets/icons/route-facilities/)
4. **시설 상세**. 시설 카드는 화면에 맞춰 260~360px 높이를 유지한다. 목록에서 선택하면 같은 카드에서 상세를 열고, 목록으로 돌아가면 필터와 스크롤 위치를 복원한다. 지도 마커를 누르면 시설 이름·종류·주소·경로까지의 거리를 담은 다이얼로그가 열린다. 상세가 열려 있는 시설은 지도에서 강조되며, 주소가 있는 시설은 두 화면에서 복사할 수 있다. 경로가 바뀌면 이전 시설 검색 결과를 폐기한다. [시설 카드와 마커](../src/components/FacilityDetails.tsx)
5. **귀가 안내**. 위치 권한을 허용하면 GPS로 다음 안내 지점까지의 거리와 남은 경로를 계산한다. 정확도가 낮거나 위치 갱신이 끊기면 구간 판단을 보류한다. 연속된 위치 갱신에서 이탈을 감지하면 현재 위치를 출발지로 경로를 다시 찾는다. 지도 위 버튼으로 전체 경로와 현재 위치를 오갈 수 있다. 도착하거나 안내를 종료하면 위치 추적과 진행 중 요청을 해제한다. [귀가 안내 화면](../src/components/HomeGuide.tsx) · [위치 감시](../src/hooks/useCurrentPosition.ts) · [구간 계산](../src/lib/navigation.ts)
6. **PWA와 복원**. 배포 빌드에는 설치용 매니페스트, 아이콘, 서비스 워커가 있다. 저장된 귀가 안내는 새로고침 후 사용자가 ‘이어가기’를 선택하면 복원된다. 마지막 저장 시각부터 2시간이 지나거나 안내를 종료·완료하면 저장 상태를 정리한다. 앱이 숨겨지면 위치 감시를 중단하고 복귀하면 새 위치를 받는다. 지도와 경로 조회에는 네트워크가 필요하다. [매니페스트](../public/manifest.webmanifest) · [서비스 워커](../public/sw.js) · [상태 저장](../src/lib/guideStorage.ts)

메인 화면 상단 문구는 ‘당신의 일상에 안심을’과 두 줄 제목 ‘오늘의 귀갓길, / 어디로 향하시나요?’다. [문구 복원 커밋](https://github.com/shinhan-ansimi/ansimi-frontend/commit/f5e118c)

## 프론트와 백엔드 연결

- 공개 화면은 [Vercel](https://ansimi-frontend.vercel.app/), 백엔드는 [Railway Swagger](https://ansimi-backend-production.up.railway.app/swagger-ui/index.html)에서 확인한다. 로컬 출처 `http://localhost:5173`와 Vercel 출처의 CORS 설정 및 서비스 권역 응답은 이전 연동 단계에서 확인했다.
- `GET /api/service-area`는 서울시 시범 권역을 GeoJSON `Feature`의 `MultiPolygon`으로 반환한다. 메인 지도는 권역을 받으면 첫 화면에서 ‘시범 권역 보기’ 버튼과 같은 범위로 서울시 경계 전체를 맞춘다. 그전에 사용자가 지도를 움직이거나 확대·축소하거나 위치를 선택하면 자동 맞춤을 건너뛴다. 메인·귀가 안내 지도에서 ‘시범 권역 보기’를 눌러 권역 전체를 볼 수 있다. `GET /api/health`는 서버 상태를 반환한다. [지도 표시](../src/components/KaKaoMap.tsx)
- `POST /api/routes/recommend`에 `origin`과 `destination`을 보낸다. 각 위치의 `coord`는 필수 `[경도, 위도]`이고 `name`은 선택이다. 현재 프론트는 확정 위치의 주소를 `name`으로 보내고 `allowUnassessed: true`를 함께 전달한다. 출발지·도착지의 직선거리 제한은 50m~5km다. [요청과 응답 처리](../src/lib/routes.ts) · [OpenAPI JSON](https://ansimi-backend-production.up.railway.app/v3/api-docs)
- `recommendedIndex`와 `index`가 일치하는 후보를 사용한다. 후보에는 거리(`distanceM`), 예상 시간(`durationMin`), 위험 점수·등급·고위험 구간 길이(`riskScore`, `riskLevel`, `redLengthM`)가 있다. `segments`는 GeoJSON `FeatureCollection`이며 각 구간은 `MultiLineString`과 `level`·`lengthM`을 가진다. `GREEN`, `YELLOW`, `RED`는 각각 위험도 낮음, 보통, 높음을 뜻한다. [위험도 구간 생성 코드](https://github.com/shinhan-ansimi/ansimi-backend/blob/develop/src/main/java/com/ansimi/risk/RiskScoringService.java)
- `navigation.path`는 출발에서 도착까지 순서가 있는 `[경도, 위도]` 배열이고, `navigation.steps`의 각 항목은 `pathIndex`와 `instruction`을 가진다. 권역 밖 일반 경로는 `modelVersion: "walking"`이며 위험도 값과 구간이 비어 있다. 기존 요청이 `allowUnassessed`를 생략하면 권역 밖에서 `422 OUT_OF_AREA`를 받는다. 카카오맵에 좌표를 넣을 때는 `new maps.LatLng(lat, lng)`처럼 순서를 바꾼다. [백엔드 안내 DTO](https://github.com/shinhan-ansimi/ansimi-backend/blob/develop/src/main/java/com/ansimi/route/dto/NavigationDto.java) · [프론트 위치 타입](../src/types/location.ts)

## 위험도 데이터와 표시 범위

AI 파이프라인은 CCTV·보안등·비상벨·경찰시설, 야간 인구, 범죄율 지표 등을 집계해 위험 격자를 생성한다. 백엔드는 격자를 PostGIS에 적재하고 Tmap 도보 경로와 겹치는 부분을 계산해 평가 구간을 반환한다. 현재 추천 응답은 위험도 수치와 구간을 제공한다. ‘조명이 부족해서 위험하다’처럼 특정 구간의 평가 이유를 표시하려면 원인이나 지표 기여도를 응답에 추가해야 한다. AI의 좌표별 `/score`도 격자 안전 점수와 안심길 포함 여부 등을 반환하며 요인별 기여도는 응답에 없다. [AI 점수 산정](https://github.com/shinhan-ansimi/ansimi-ai/blob/develop/data_pipeline/scoring.py) · [AI 점수 API](https://github.com/shinhan-ansimi/ansimi-ai/blob/develop/fastapi_app/main.py) · [격자 적재](https://github.com/shinhan-ansimi/ansimi-backend/blob/develop/src/main/java/com/ansimi/riskimport/RiskGridImportService.java)

화면의 ‘경로 주변 시설’은 카카오 장소 검색의 일반 시설이다. 공식 지정 안심시설, 원본 범죄주의구간, 경로 밖 위험 격자를 별도로 표시하려면 각 데이터를 조회할 수 있는 출처와 범위를 정해야 한다. [카카오 장소 카테고리 검색](https://apis.map.kakao.com/web/documentation/#services_Places_categorySearch)

## 작업 기록

아래 표에는 `develop`에 반영된 PR과 커밋을 기록한다.

| 작업 | 이슈·PR 또는 커밋 |
| --- | --- |
| 메인 위치 카드, 카카오맵, 주소 검색·지도 선택 | [#1](https://github.com/shinhan-ansimi/ansimi-frontend/issues/1) · [#2](https://github.com/shinhan-ansimi/ansimi-frontend/issues/2) · [#4](https://github.com/shinhan-ansimi/ansimi-frontend/issues/4) · [#6](https://github.com/shinhan-ansimi/ansimi-frontend/issues/6) · [PR #7](https://github.com/shinhan-ansimi/ansimi-frontend/pull/7) · [#6 작업 기록](./work/issue-6-location-selection.md) |
| 시범 권역과 위험도별 추천 경로 | [#8](https://github.com/shinhan-ansimi/ansimi-frontend/issues/8) · [PR #13](https://github.com/shinhan-ansimi/ansimi-frontend/pull/13) |
| 현재 위치와 귀가 안내, 구간 판단·재탐색·도착 | [#9](https://github.com/shinhan-ansimi/ansimi-frontend/issues/9) · [PR #14](https://github.com/shinhan-ansimi/ansimi-frontend/pull/14) · [#10](https://github.com/shinhan-ansimi/ansimi-frontend/issues/10) · [PR #15](https://github.com/shinhan-ansimi/ansimi-frontend/pull/15) |
| 예시 안전시설과 실제 경로 주변 시설 | [#11](https://github.com/shinhan-ansimi/ansimi-frontend/issues/11) · [PR #17](https://github.com/shinhan-ansimi/ansimi-frontend/pull/17) · [#18](https://github.com/shinhan-ansimi/ansimi-frontend/issues/18) · [PR #19](https://github.com/shinhan-ansimi/ansimi-frontend/pull/19) |
| PWA 설치 설정과 귀가 안내 복원 | [#12](https://github.com/shinhan-ansimi/ansimi-frontend/issues/12) · [PR #16](https://github.com/shinhan-ansimi/ansimi-frontend/pull/16) |
| 시설 아이콘·필터·목록 스크롤 | [`bc8bf49`](https://github.com/shinhan-ansimi/ansimi-frontend/commit/bc8bf49) · [`2d35dfd`](https://github.com/shinhan-ansimi/ansimi-frontend/commit/2d35dfd) |
| 권역 밖 일반 도보 안내와 기존 API 호출 호환 | [프론트 `f97956d`](https://github.com/shinhan-ansimi/ansimi-frontend/commit/f97956d) · [백엔드 `9acb018`](https://github.com/shinhan-ansimi/ansimi-backend/commit/9acb018) · [백엔드 `2aa1f85`](https://github.com/shinhan-ansimi/ansimi-backend/commit/2aa1f85) |
| 주소 검색·화면 배치 개선, 상단 문구 복원, 지도 마커 상세 창 | [`2f97507`](https://github.com/shinhan-ansimi/ansimi-frontend/commit/2f97507) · [`f5e118c`](https://github.com/shinhan-ansimi/ansimi-frontend/commit/f5e118c) · [`29232c9`](https://github.com/shinhan-ansimi/ansimi-frontend/commit/29232c9) |
| 주요 버튼 터치 반응과 경로 조회 로딩·재시도 | [#20](https://github.com/shinhan-ansimi/ansimi-frontend/issues/20) · [PR #21](https://github.com/shinhan-ansimi/ansimi-frontend/pull/21) |
| 위치 확정 강조, 주변 시설 로딩·상세·주소 복사, GPS 상태와 재탐색, 지도 보기 전환, 팔레트와 버튼 스타일 | [PR #22](https://github.com/shinhan-ansimi/ansimi-frontend/pull/22) |
| Android 주소 복사 안내 중복 방지와 시설 목록 그림자 정리 | [`181480f`](https://github.com/shinhan-ansimi/ansimi-frontend/commit/181480f) |

### 2026-12-02 출발·도착 장소명 유지

- 검색 결과에서 `답십리역` 같은 장소를 선택하면 지도 자동 이동 중에도 장소명·주소·좌표를 유지한다. 이전에는 검색 결과와 실제 지도 중심의 좌표가 조금만 달라도 주소만 있는 값으로 확정 후보가 바뀔 수 있었다. 이제 사용자가 지도를 조작해 핀 위치를 바꿨을 때 새 주소를 조회한다. 지도에서 직접 고른 위치는 도로명주소를 우선 사용하고, 없으면 지번주소를 사용한다. [지도 선택 로직](../src/components/KaKaoMap.tsx)
- 확정 전 확인 영역과 확정 후 출발·도착 카드에 장소명을 먼저 표시하고, 주소는 그 아래에 표시한다. 귀가 안내 상단과 새로고침 후 이어가기 카드에도 저장된 목적지의 장소명을 우선 표시한다. 장소명이 없으면 주소를 표시한다. [확정 전 확인](../src/components/location/LocationConfirm.tsx) · [출발·도착 카드](../src/components/location/LocationCard.tsx) · [귀가 안내](../src/components/HomeGuide.tsx) · [이어가기 카드](../src/pages/MainPage.tsx)
- `npm run build`, `npm run lint`를 통과했다. 지도 이벤트를 모의로 발생시켜 자동 이동과 제자리 확대 시 장소명 유지, 핀 이동 시 새 주소 조회, 이전 주소 조회 응답 무시를 확인했다. 실제 카카오맵에서는 `답십리역`을 검색해 출발지와 도착지로 각각 확정할 때 카드에 이름이 남는지, 핀을 옮기면 표시가 새 주소로 바뀌는지 확인이 남아 있다.

## 로컬 실행과 검증

1. 프로젝트 루트에서 `npm ci`를 실행한다.
2. `.env.example`을 복사해 `.env.local`을 만들고 `VITE_KAKAO_MAP_KEY`에 카카오 JavaScript 키를 설정한다. 카카오 앱의 허용 도메인에 로컬 주소를 등록한다.
3. `npm run dev`로 시작하고 `http://localhost:5173/`를 연다. 빌드와 린트는 `npm run build`, `npm run lint`로 확인한다. PWA 서비스 워커는 배포 빌드에서 등록한다.

| 개발 서버 URL | 확인할 동작 |
| --- | --- |
| `/?routeExample=1` | 선택한 위치를 바탕으로 예시 경로와 안내 응답을 표시한다. 주변 시설은 카카오 검색을 사용한다. |
| `/?routeExample=1&routeError=1` | 첫 경로 요청 실패, 오류 안내, 재시도를 확인한다. |
| `/?routeExample=1&facilityExample=1` | 예시 경로와 편의점·병원·약국 예시 마커를 함께 확인한다. 시범 편의점에서 주소 복사를 확인한다. |

### 확인한 결과와 남은 현장 검증

- 2026-11-24 배포 API를 다시 확인했다. 강남역 → 역삼역은 `200`, `v1`, **932m·약 14분·안내 지점 13개**, 전체 위험도 보통을 반환했다. 서울시청 → 광화문은 `200`, `walking`, **1.2km·약 17분·안내 지점 13개**, 위험도 평가 데이터 없음으로 응답했다. 이전 500 응답과 재검증은 [이슈 #8](https://github.com/shinhan-ansimi/ansimi-frontend/issues/8)에 기록돼 있다.
- 프론트 빌드·린트와 모의 데이터 검증에서 검색 결과 우선순위·시간 초과 시 부분 결과 유지, 시설 거리 필터·중복 제거·요청 취소, GPS 구간 계산, 저장 상태 복원·만료, 시설 상세 창 연결을 확인했다. 백엔드는 Tmap 파서, 경로 서비스, 기존 요청 호환성 관련 테스트를 통과했다.
- 2026-11-24 공개 Vercel 번들에서 일반 도보 요청, 출발·도착 라벨, PWA 매니페스트를 확인했다. 당시 공개 번들에서는 지도 마커 상세 창 코드를 확인하지 못했다. 이번 UX 개선의 공개 배포 여부와 실제 화면 조작은 별도로 확인한다.

## 기획 및 개발 참고 자료

- [프론트엔드 기획 및 구현 범위](./AnsimiFrontend_Guide.md)
- [React 프로젝트 시작 체크리스트](./React_프로젝트_시작_체크리스트.md)
- [카카오맵 SDK 구현 가이드](./카카오맵_SDK_구현_가이드.md)
- [화면 시안](./design/) · [작업별 기록](./work/)
