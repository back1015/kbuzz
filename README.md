# K-BUZZ · 코르티스(CORTIS) 실시간 소식

한 아티스트의 **뉴스 · 속보 · 유튜브 최신 업로드**를 한 화면에 모아 보는 토이 프로젝트입니다.
현재는 코르티스(CORTIS)만 다루고, 아티스트는 설정 파일에 덧붙이는 방식으로 늘립니다.

- **Next.js 16 (App Router) + TypeScript + Tailwind CSS v4**
- 데이터: **네이버 검색 API**(뉴스) + **유튜브 채널 RSS**(영상, 키 불필요)
- 갱신: **SSE 푸시** — 새 소식이 올라오면 클릭 없이 즉시 화면에 꽂힙니다
- 외부 상태관리·데이터 페칭 라이브러리 없음

## 시작하기

```bash
npm install
cp .env.example .env.local   # 네이버 키를 넣으면 실시간 뉴스로 전환
npm run dev                  # http://localhost:3000
```

Windows에서는 `start.bat`을 더블클릭하면 설치 → 브라우저 오픈 → 서버 실행까지 한 번에 됩니다.
키가 없어도 샘플 데이터로 그대로 돌아갑니다(헤더의 `SAMPLE MODE` / `NAVER NEWS` 배지로 확인).

### 네이버 검색 API 키 (NAVER API HUB)

> ⚠️ 2026년 6월부터 네이버 검색 API는 **개발자센터가 아니라 NAVER API HUB**(네이버 클라우드 플랫폼)에서 발급합니다.
> 개발자센터의 "사용 API" 목록에 검색이 없는 이유입니다. 기존 키는 2027-06-30까지만 동작합니다.

1. [NAVER API HUB](https://www.ncloud.com/product/applicationService/naverApiHub)에서 네이버 클라우드 플랫폼 가입 후 신청
2. 콘솔에서 Application 등록 → **Client ID / Client Secret** 발급
3. `.env.local`(로컬) 또는 Vercel 환경변수에 `NAVER_CLIENT_ID` / `NAVER_CLIENT_SECRET` 입력

| 항목 | 값 |
|---|---|
| 도메인 | `naverapihub.apigw.ntruss.com` |
| 뉴스 검색 | `GET /search/v1/news` |
| 인증 헤더 | `X-NCP-APIGW-API-KEY-ID`, `X-NCP-APIGW-API-KEY` |
| 무료 한도 | 검색 API 합산 월 775,000회 (일 25,000회) |

요청 파라미터(`query`·`display`·`start`·`sort`)와 응답 구조는 이관 전과 동일합니다.

> 유튜브는 키가 필요 없습니다. 채널 RSS(`/feeds/videos.xml`)를 읽습니다.

## 구조

```
src/
├─ app/
│  ├─ page.tsx                 아티스트 홈 (프로필 + 통합 피드 + 멤버 랭킹)
│  ├─ member/[id]/page.tsx     멤버별 소식 + 착용 아이템
│  └─ api/
│     ├─ stream/route.ts       GET /api/stream (SSE · 새 소식 즉시 push)
│     ├─ news/route.ts         GET /api/news?member=&kind=&tag=&limit=
│     ├─ buzz/route.ts         GET /api/buzz (멤버별 언급량)
│     ├─ member/[id]/route.ts  멤버 프로필 + 소식 + 아이템
│     └─ thumb/route.ts        GET /api/thumb?url= (카드 썸네일 지연 로딩)
├─ lib/
│  ├─ artists.ts     ★ 아티스트/멤버 정의 — 여기만 고치면 대상이 바뀐다
│  ├─ naver.ts       네이버 API 클라이언트 (서버 전용 · 키 노출 없음)
│  ├─ youtube.ts     채널 RSS 수집 + 파싱 (키 불필요)
│  ├─ og.ts          기사 페이지에서 대표 이미지(og:image) 추출 + 캐시
│  ├─ liveHub.ts     서버 단일 폴러 + SSE 브로드캐스트
│  ├─ feed.ts        뉴스·영상 통합, 멤버 언급량 계산
│  ├─ normalize.ts   HTML 정리, 언론사 추출, 이슈 태깅, 중복 제거
│  ├─ styleItems.ts  2차 확장(착용 아이템) 도메인 — 현재 목업
│  └─ mock.ts        키 없을 때의 폴백 데이터
└─ components/
   ├─ LiveProvider.tsx  EventSource 연결 + 상태 공유 (실패 시 폴링 폴백)
   └─ Header, BreakingTicker, NewsCard, NewsThumb, NewsFeed, MemberRail …
```

## 아티스트 추가하기

`src/lib/artists.ts`의 `ARTISTS` 배열에 한 덩어리를 추가하면 됩니다.

```ts
{
  id: "example",
  name: "예시그룹",
  nameEn: "EXAMPLE",
  agency: "소속사",
  debutDate: "2024-01-01",
  fandom: "팬덤명",
  description: "한 줄 소개",
  members: [{ id: "aaa", name: "가나", aliases: ["Gana"] }],
  newsQueries: ["예시그룹", "EXAMPLE"],   // 네이버 뉴스 검색어
  youtube: { channelId: "UC...", handle: "@example" },
  instagram: { handle: "example", posts: [] },  // 게시물은 직접 큐레이션 (아래 "인스타그램" 참고)
  official: [{ label: "YouTube", url: "..." }],
  highlights: [{ date: "2024-01-01", title: "데뷔" }],
}
```

`PRIMARY_ARTIST`가 현재 노출 대상입니다. 여러 아티스트를 동시에 보여주려면 이 상수를 라우트 파라미터로 바꾸면 됩니다(`/artist/[id]`).

유튜브 `channelId`는 채널 페이지 소스의 `rel="canonical"` 또는 `externalId`에서 확인할 수 있습니다(`UC`로 시작).

## 동작 방식

### 1. SSE 푸시

서버의 라이브 허브가 주기적으로 네이버·유튜브를 확인하다가 **새 소식이 생긴 순간에만** 전 접속자에게 push합니다.

```
    ┌──────────┐  60초에 1회   ┌──────────────┐
    │ liveHub  │ ───────────▶ │ 네이버 / 유튜브 │
    └────┬─────┘   새 항목 diff └──────────────┘
         │ push (SSE)
   ┌─────┼─────┐
   ▼     ▼     ▼
 브라우저A  B    C
```

- 폴링 주체가 브라우저가 아니라 서버 하나 → 접속자가 늘어도 API 호출량은 그대로
- 첫 구독자가 붙을 때 시작하고 마지막 구독자가 떠나면 멈춤 (유휴 시 호출 0)
- 25초 heartbeat로 프록시가 연결을 끊지 않게 유지
- SSE 3회 연속 실패 시 60초 폴링으로 자동 강등 (헤더 배지에 표시)
- 새 소식이 삽입될 때 **늘어난 높이만큼 스크롤을 보정**해 읽던 위치가 밀리지 않음

> **배포 주의**: SSE는 연결을 오래 유지합니다. 서버리스 기본 함수는 실행 시간 제한에 걸릴 수 있으니
> 장시간 실행 가능한 런타임에 올리거나 폴백 폴링 모드를 쓰면 됩니다.

### 2. 뉴스 수집

`artists.ts`의 `newsQueries`로 검색한 뒤, 제목·요약에 아티스트명이 실제로 등장하는지 한 번 더 확인합니다.
`CORTIS` 같은 영문 검색어에는 동명의 무관한 기사가 섞이기 때문입니다.

**멤버 매칭 주의점**: 단순 `includes`로 판단하면 "성현"이 "성현동" 같은 단어에 걸립니다.
앞쪽은 단어 경계를, 뒤쪽은 한국어 조사(은/는/이/가/의…)를 허용하는 완화된 경계를 확인합니다.

### 3. 유튜브 영상

공식 채널 RSS를 읽어 최근 15개까지 가져옵니다. 제목·업로드 시각·썸네일·설명이 들어 있고 **API 키가 필요 없습니다**.
조회수·좋아요가 필요해지면 YouTube Data API로 교체하면 되고, 화면 쪽은 그대로 둬도 됩니다.
RSS를 읽지 못하는 환경에서는 샘플 영상으로 대체해 섹션이 비지 않게 합니다.

### 4. 인스타그램 (수동 큐레이션)

인스타그램은 계정 소유자만 API로 자기 게시물을 자동 수집할 수 있습니다
(개인 계정용 Basic Display API는 2024-12 종료, Graph API는 계정 소유자의 OAuth 연결이
필요). 우리가 관리하지 않는 공식 계정은 이 방식을 쓸 수 없어서, 대신 Meta가 2026-06부터
토큰 없이 다시 연 **공개 게시물 임베드**(`embed.js`)를 씁니다.

새 게시물이 올라오면 `artists.ts`의 `instagram.posts`에 URL을 하나 추가하세요:

```ts
instagram: {
  handle: "cortis",
  posts: [
    { url: "https://www.instagram.com/p/XXXXXXXXXXX/", addedAt: "2026-08-20", note: "K.O.D 캠페인" },
  ],
},
```

자동으로 최신 글을 긁어오는 피드가 아니라 직접 고른 게시물만 보여주는 방식입니다 —
스크래핑은 인스타그램 이용약관 위반이자 수시로 깨지는 방식이라 쓰지 않습니다.

### 5. 카드 썸네일

뉴스는 기사 원문의 `og:image`, 영상은 유튜브 썸네일을 씁니다.

- 상단 12건은 서버가 미리 수집, 나머지는 뷰포트 진입 시 `/api/thumb`로 지연 로딩
- HTML 앞 64KB만 읽고 `</head>`에서 중단, 3초 타임아웃, URL 단위 6시간 캐시
- 사설 IP·비 HTTP 스킴 차단, 핫링크 대응(`referrerPolicy="no-referrer"`)
- 실패 시 제목 해시 기반 그라데이션 플레이스홀더

### 6. 멤버별 언급량

최근 소식에서 멤버 이름이 언급된 횟수에 시간 가중치(반감기 12시간)를 적용하고, 영상은 1.2배로 칩니다.
순위 등락(▲▼)은 5분 간격 스냅샷과 비교합니다. 지금은 프로세스 메모리에 저장하므로 배포 시 Redis 등으로 교체하세요.

## 배포 (Vercel)

GitHub에 push하면 자동 배포됩니다. 최초 1회만 설정하면 됩니다.

1. [vercel.com](https://vercel.com) 가입 → **Add New… → Project** → `kbuzz` 저장소 Import
2. Framework는 Next.js로 자동 인식됩니다. 빌드 설정을 바꿀 필요 없습니다
3. **Environment Variables**에 아래를 추가하고 Deploy

| 변수 | 값 | 필수 |
|---|---|---|
| `NAVER_CLIENT_ID` | NAVER API HUB의 Client ID | ⭕ |
| `NAVER_CLIENT_SECRET` | NAVER API HUB의 Client Secret | ⭕ |
| `NEXT_PUBLIC_LIVE_MODE` | 비워두기 (또는 `poll` / `sse`) | ❌ |

4. 배포 후 점검: `npm run healthcheck https://<프로젝트>.vercel.app`
5. 원인 진단이 필요하면 `https://<프로젝트>.vercel.app/api/diag` (키 값은 노출하지 않고 설정 상태만 반환)

`vercel.json`에 서울 리전(`icn1`)을 지정해 두었습니다.

### 왜 프로덕션은 SSE가 아니라 폴링인가

Vercel Hobby는 **함수 메모리가 2GB로 고정**(변경 불가)이고, 무료 한도는 Provisioned Memory 360 GB-hr입니다.
계산하면 **인스턴스가 살아있을 수 있는 시간이 월 180시간**입니다.

SSE는 연결이 열려 있는 동안 인스턴스를 계속 붙잡으므로, 누군가 탭 하나만 종일 켜둬도 한도를 넘깁니다.
반면 폴링은 요청당 수백 ms만 인스턴스를 쓰기 때문에 (1분마다 갱신하는 사용자 1명 기준 시간당 약 12초) 여유가 큽니다.

그래서 `NEXT_PUBLIC_LIVE_MODE`를 비워두면 **로컬 개발은 SSE, 프로덕션 빌드는 폴링**으로 자동 분기합니다.
상시 실행 서버(직접 호스팅, Cloud Run, Render 등)에 올릴 때는 `NEXT_PUBLIC_LIVE_MODE=sse`로 켜세요. 코드는 그대로입니다.

> Hobby 플랜은 약관상 **비상업적·개인 용도**만 허용됩니다. 광고를 붙이거나 수익화하려면 Pro로 올려야 합니다.

## 다음 단계

1. **착용 아이템 확장** — `src/lib/styleItems.ts`의 `getStyleItems()`만 실제 소스로 바꾸면 화면은 그대로 동작합니다. 수집(수동 태깅) → DB(`memberId`/`feedItemId` 연결) → 네이버 쇼핑 API로 가격·구매 링크 매칭
2. 컴백·공연 일정 캘린더
3. 위버스·인스타 등 공식 채널 확장
4. 아티스트 다중 지원 (`/artist/[id]` 라우팅)
5. 랭킹 스냅샷을 Redis로 (배포 시 필수)

## 스크립트

```bash
npm run dev     # 개발 서버
npm run build   # 프로덕션 빌드
npm run start   # 빌드 결과 실행
npm run lint    # ESLint
```

뉴스와 영상의 저작권은 각 언론사·채널에 있습니다. 제목·요약·링크만 노출하고 본문은 저장하지 않습니다.
