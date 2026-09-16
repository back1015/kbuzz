---
name: kbuzz-integration-check
description: "K-BUZZ 경계면 교차 검증 절차. API 응답 ↔ 클라이언트 타입, liveHub payload ↔ LiveProvider, 외부 소스 ↔ 폴백, 링크 ↔ 실제 라우트를 전수 대조해 빌드 통과만으로는 잡히지 않는 런타임 버그를 찾는다. K-BUZZ 코드를 수정한 뒤 검증할 때, QA·회귀 점검·'제대로 연결됐는지 확인' 요청 시, 배포 전 점검 시, 타입이나 API 응답 형태를 바꾼 뒤에 반드시 사용할 것. 'build는 통과하는데 화면이 안 나온다'류의 증상에도 적용."
---

# K-BUZZ 통합 정합성 검증

두 모듈이 각각 올바라도 연결 지점의 계약이 어긋나면 런타임에 깨진다. 그리고 그 결함은 `npm run build` 통과로 잡히지 않는다 — TypeScript 제네릭 캐스팅이 런타임 shape 불일치를 가리기 때문이다.

이 절차는 **양쪽을 동시에 읽어** 계약 불일치를 찾는다.

## 검증 순서

비용이 낮고 치명도가 높은 것부터 한다. 1~2에서 실패가 나오면 거기서 멈추고 보고한다 — 깨진 경계면 위에서 하는 나머지 검증은 의미가 없다.

### 1. HUB_VERSION 점검 (최우선, 30초)

`LivePayload`가 변경되었는데 `HUB_VERSION`이 그대로면 **즉시 실패**다.

```bash
git diff HEAD -- src/lib/liveHub.ts | grep -E "^[+-].*(LivePayload|interface|HUB_VERSION)"
```

`LivePayload` 필드가 바뀐 diff가 있는데 `HUB_VERSION` 증가가 없으면 보고한다. globalThis 캐시가 옛 스키마 payload를 새 클라이언트로 push한다 — 이 프로젝트에서 실제로 화면이 터졌던 경로다.

### 2. payload 경계면 대조

`liveHub.ts`의 `LivePayload`와 `LiveProvider.tsx`의 `LivePayloadLike`를 **같이 열어** 필드를 1:1로 맞춘다.

```bash
sed -n '/interface LivePayload/,/^}/p' src/lib/liveHub.ts
sed -n '/interface LivePayloadLike/,/^}/p' src/components/LiveProvider.tsx
```

확인할 것: 필드명 일치, 옵셔널 여부 일치, **JSON 직렬화 가능 여부**(`Date`·`Map`·`Set`·함수를 넣으면 SSE 직렬화에서 조용히 사라진다).

### 3. API 응답 ↔ 호출측 전수 대조

샘플링하지 않는다. 전부 뽑아서 짝을 맞춘다.

```bash
grep -rn "NextResponse.json(" src/app/api/
grep -rn "fetch(\"/api\|fetch(\`/api\|fetch(memberId" src/
```

각 쌍에 대해:
- 응답이 래핑되어 있으면(`{ items: [...] }`) 호출측이 `.items`를 꺼내는가
- 필드명 표기가 일치하는가 (camelCase ↔ snake_case 혼용 없음)
- 에러 응답(`{ error }` + status)을 호출측이 처리하는가
- **호출되지 않는 API가 있는가** → 죽은 코드인지 의도적인지 판정

### 4. 링크 ↔ 실제 라우트 대조

```bash
find src/app -name "page.tsx" | sed 's|src/app||; s|/page.tsx||'
grep -rn "href=\|router.push(\|redirect(" src/ | grep -v "http"
```

각 링크가 실제 존재하는 page 경로를 가리키는지 확인한다. 동적 세그먼트(`[id]`)는 채워지는 값이 유효한 id인지 본다 — 멤버 링크라면 `artists.ts`의 멤버 id 목록과 대조한다.

### 5. 폴백 경로 확인

화면이 비지 않는 것이 이 앱의 원칙이다. 각 외부 의존의 실패 경로를 추적한다.

| 실패 | 기대 동작 | 확인 지점 |
|------|----------|----------|
| 네이버 키 없음 | `mock` 데이터 + `SAMPLE MODE` 배지 | `hasNaverKeys` 분기, `source` 값 |
| 유튜브 RSS 실패 | 샘플 영상 | `youtube.ts` catch 경로 |
| og:image 실패 | 그라데이션 플레이스홀더 | `NewsThumb.tsx` |
| SSE 3회 실패 | 폴링 강등 + 배지 반영 | `MAX_SSE_RETRY` 처리 |

`source` 필드가 실제 출처와 일치하는지 반드시 본다 — mock인데 `naver`로 표기되면 healthcheck가 무력화된다.

### 6. 비용·남용 방어 확인

- 새 API 라우트에 rate limit이 있는가
- 외부 호출이 요청당 발생하지 않고 서버 단일 폴러를 통하는가 (접속자 수에 비례하면 네이버 한도를 태운다)
- 인스턴스를 장시간 붙잡는 코드가 프로덕션 경로에 새로 생기지 않았는가
- 서버 전용 값에 `NEXT_PUBLIC_`이 붙지 않았는가

```bash
grep -rn "NEXT_PUBLIC_" src/ | grep -iE "secret|key|token|client_id"
```

### 7. 도메인 규칙 회귀 확인

- 멤버 매칭이 단어 경계/조사 처리를 유지하는가 (단순 `includes`로 퇴행하지 않았는가)
- 아티스트명 실제 등장 재확인 필터가 살아있는가
- 속보 판정(30분)이 유지되는가

### 8. 빌드·실행

```bash
npm run lint && npm run build
```

통과가 곧 정상 동작은 아니다. 가능하면 `npm run dev` 후 `npm run healthcheck`로 실제 응답까지 본다. healthcheck는 "떴는데 데이터가 비어 있는" 상태와 "샘플로 돌고 있는" 상태를 잡는다.

## 판정 기준

| 판정 | 조건 |
|------|------|
| 합격 | 실패 0건, 미검증 항목이 있으면 명시 |
| 조건부 합격 | `보통`/`낮음` 심각도만 남음 |
| 불합격 | `치명` 또는 `높음` 심각도가 1건 이상 |

심각도: `치명`(런타임 크래시·데이터 유실·키 노출) / `높음`(기능 미동작) / `보통`(엣지 케이스) / `낮음`(코드 품질)

## 보고 형식

```markdown
# 검증 리포트: {대상}

## 판정
{합격 / 조건부 합격 / 불합격} — {한 줄 근거}

## 실패
### [심각도] {제목}
- 위치: {파일:라인} ↔ {파일:라인}
- 재현: {어떤 상황에서 무엇이 깨지는가}
- 원인: {계약이 어긋난 지점}
- 수정: {구체적 방법}

## 통과
| 항목 | 검증 방법 |

## 미검증
| 항목 | 이유 |
```

**"미검증"을 "통과"로 쓰지 않는다.** 검증하지 않은 것을 통과로 보고하면 이 절차 전체가 무의미해진다.

발견은 재현 시나리오와 함께 보고한다. "타입이 다릅니다"가 아니라 "SSE update 이벤트 수신 시 `LiveProvider`가 `payload.newIds`에서 undefined를 읽어 크래시한다"로 쓴다.

## 언제 실행하는가

전체 완성 후 1회가 아니라 **각 모듈 완성 직후**에 한다. 초기 경계면 불일치는 후속 모듈로 전파되어 수정 비용이 커진다.

## 경계면 목록

검증 대상 전체 목록은 `kbuzz-conventions` 스킬의 `references/data-pipeline.md` 8절 "경계면 지도"에 있다.
