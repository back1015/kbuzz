# K-BUZZ 데이터 파이프라인 상세

`kbuzz-conventions` 스킬의 보충 레퍼런스. 수집·정규화·전달 경로를 고칠 때 읽는다.

## 목차

1. [전체 흐름](#1-전체-흐름)
2. [수집: 네이버 · 유튜브](#2-수집-네이버--유튜브)
3. [정규화: normalize.ts](#3-정규화-normalizets)
4. [통합: feed.ts](#4-통합-feedts)
5. [전달: liveHub → 클라이언트](#5-전달-livehub--클라이언트)
6. [썸네일: og.ts](#6-썸네일-ogts)
7. [멤버 언급량 계산](#7-멤버-언급량-계산)
8. [경계면 지도](#8-경계면-지도)

---

## 1. 전체 흐름

```
네이버 뉴스 API ─┐
                 ├─→ feed.ts (통합·중복제거) ─→ liveHub (단일 폴러)
유튜브 채널 RSS ─┘                                    │
                                          ┌──────────┴──────────┐
                                     SSE (개발)          REST 폴링 (프로덕션)
                                          └──────────┬──────────┘
                                                LiveProvider
                                                     │
                                          NewsFeed · MemberRail · BreakingTicker
```

폴링 주체가 브라우저가 아니라 **서버 하나**다. 접속자가 늘어도 외부 API 호출량은 고정이다.

## 2. 수집: 네이버 · 유튜브

### 네이버 (`lib/naver.ts`, 서버 전용)

- 도메인: `naverapihub.apigw.ntruss.com` (2026-06부터 개발자센터가 아닌 **NAVER API HUB**)
- 엔드포인트: `GET /search/v1/news`
- 인증 헤더: `X-NCP-APIGW-API-KEY-ID`, `X-NCP-APIGW-API-KEY`
- 기존 개발자센터 키는 2027-06-30까지만 동작
- `hasNaverKeys`가 false면 수집 전체가 `mock.ts`로 내려간다

`artists.ts`의 `newsQueries` 여러 개로 검색한 뒤 합쳐서 중복을 제거한다. **검색 결과를 그대로 믿지 않는다** — 제목·요약에 아티스트명이 실제로 등장하는지 한 번 더 확인한다. `CORTIS` 같은 영문 검색어에 동명의 무관한 기사가 섞이기 때문이다.

### 유튜브 (`lib/youtube.ts`)

- 채널 RSS(`/feeds/videos.xml`) — **API 키 불필요**
- 최근 15개까지, 제목·업로드 시각·썸네일·설명 포함
- 조회수·좋아요가 필요해지면 YouTube Data API로 교체 (화면은 그대로 둬도 됨)
- RSS를 읽지 못하면 샘플 영상으로 대체

## 3. 정규화: normalize.ts

네이버 응답과 RSS 항목을 공통 `FeedItem`으로 변환한다.

- **HTML 정리**: 네이버 응답의 `<b>` 태그·HTML 엔티티 제거
- **언론사 추출**: 링크 도메인에서 추론
- **이슈 태깅**: 제목·요약 키워드로 `IssueTag` 부여
- **중복 제거** (`dedupeItems`): 같은 기사가 여러 쿼리에 걸리거나 언론사별로 재배포되는 것을 병합
- **멤버 매칭**: 앞은 단어 경계, 뒤는 한국어 조사 허용. 단순 `includes`는 "성현"을 "성현동"에 매칭시킨다
- **속보 판정**: 발행 30분 이내면 `isBreaking`

`sanitizeFeedItems`/`compareFeedItems`는 클라이언트에서도 쓴다 — 서버가 보낸 payload를 클라이언트가 다시 검증·정렬하는 경로다.

## 4. 통합: feed.ts

- `getFeed()`: 뉴스 + 영상을 합쳐 발행 시각 역순 정렬
- `getMemberFeed(memberId)`: 해당 멤버가 언급된 항목만
- `computeMemberBuzz(items, now)`: 멤버별 언급량 랭킹 계산
- 반환에 `source`(`naver` | `mock`)와 `updatedAt`이 함께 실린다 — 이 값이 UI 배지와 healthcheck의 판정 근거다

## 5. 전달: liveHub → 클라이언트

### 허브 (`lib/liveHub.ts`)

- **싱글턴**, `globalThis.__kbuzzHub`에 보관 (HMR 중복 생성 방지)
- 첫 구독자가 붙으면 폴러 시작, 마지막 구독자가 떠나면 정지 → 유휴 시 외부 호출 0
- 폴링 주기: 실데이터 60초, 샘플 모드 20초 (키 없이 라이브 동작을 보여주기 위해)
- `MAX_ITEMS = 60`
- 새 항목이 있을 때(`newIds.length > 0`)**만** push한다 — 변화 없는 주기는 조용하다

### `HUB_VERSION` — 반드시 이해할 것

globalThis 캐시는 코드 수정 후에도 살아남는다. `LivePayload` 형태를 바꾸면서 버전을 올리지 않으면 **옛 스키마 payload가 새 클라이언트로 push된다**. `resolveHub()`가 버전 불일치 시 타이머까지 정리하고 새 허브를 만든다.

### 전달 경로 두 가지

| 경로 | 언제 | 구현 |
|------|------|------|
| SSE | 개발 (또는 `NEXT_PUBLIC_LIVE_MODE=sse`) | `api/stream` — 25초 heartbeat, `retry: 3000`, maxDuration 300 |
| REST 폴링 | 프로덕션 기본 | `LiveProvider`가 60초마다 `/api/news` + `/api/buzz` |

SSE 3회 연속 실패 시 폴링으로 자동 강등되고 헤더 배지에 표시된다.

### 클라이언트 (`components/LiveProvider.tsx`)

- `LiveStatus`: `connecting` | `live` | `polling` | `offline`
- 새 소식 삽입 시 **늘어난 높이만큼 스크롤을 보정**해 읽던 위치가 밀리지 않게 한다
- `newIds`는 4초 후 자동으로 비워진다 (하이라이트 효과)

## 6. 썸네일: og.ts

- 뉴스는 기사 원문의 `og:image`, 영상은 유튜브 썸네일
- 상단 12건(`PREFETCH_THUMBS`)은 서버가 미리 수집, 나머지는 뷰포트 진입 시 `/api/thumb` 지연 로딩
- HTML **앞 64KB만** 읽고 `</head>`에서 중단, 3초 타임아웃, URL 단위 6시간 캐시
- 사설 IP·비HTTP 스킴 차단 (SSRF 방어)
- 핫링크 대응: `referrerPolicy="no-referrer"`
- 실패 시 제목 해시 기반 그라데이션 플레이스홀더
- `mapWithConcurrency(head, 6, ...)` — 동시 6건 제한

## 7. 멤버 언급량 계산

- 멤버 이름이 언급된 횟수에 **시간 가중치(반감기 12시간)** 적용
- 영상은 1.2배 가중
- 0~100으로 정규화한 `score`
- 순위 등락(`rankDelta`)은 **5분 간격 스냅샷**과 비교

**주의:** 스냅샷이 프로세스 메모리에 있다. 배포 시 인스턴스별로 갈라져 등락이 부정확해진다 — Redis 교체가 README의 미해결 항목이다.

## 8. 경계면 지도

QA·리팩터링 시 이 표를 검증 대상 목록으로 쓴다.

| # | 생산자 | 소비자 | 계약 |
|---|--------|--------|------|
| 1 | `liveHub.ts` `LivePayload` | `LiveProvider.tsx` `LivePayloadLike` | `items`·`buzz`·`newIds`·`updatedAt`·`source` (+`type`) |
| 2 | `api/news` `{items, updatedAt, source}` | `LiveProvider` fetch | `items` 배열을 래핑해서 반환 — 언래핑 필요 |
| 3 | `api/buzz` `{items, updatedAt, source}` | `LiveProvider` fetch | 위와 동일 구조 |
| 4 | `api/member/[id]` `{member, items, styleItems, source, updatedAt}` | `member/[id]/page.tsx` | 5개 필드 |
| 5 | `api/thumb` `{thumbnail}` | `NewsThumb.tsx` | `string \| null` |
| 6 | `lib/types.ts` `FeedItem` | 전 컴포넌트 | 옵셔널: `thumbnail?`·`videoId?` |
| 7 | `artists.ts` 멤버 `id` | `/member/[id]` 라우트, `MEMBER_BY_ID` | id 불일치 시 404 |
| 8 | `IssueTag` 유니온 | `normalize.ts` 태깅 + 태그 필터 | 유니온에 없는 태그는 필터에 안 잡힘 |
| 9 | `feed.ts` `source` | 헤더 배지 + healthcheck | `naver` \| `mock` |

SSE 경로는 #1이 JSON 직렬화를 거친다 — `Date` 객체 같은 비직렬화 값을 payload에 넣으면 이 지점에서 조용히 깨진다.
