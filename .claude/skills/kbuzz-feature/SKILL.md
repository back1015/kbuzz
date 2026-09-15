---
name: kbuzz-feature
description: "K-BUZZ 기능 개발 오케스트레이터 (하이브리드). 조사→설계→구현→경계면 QA를 4개 에이전트로 조율한다. K-BUZZ에 기능 추가·수정·리팩터링 요청 시 사용: 아티스트/멤버 추가, 착용 아이템 실데이터화, 컴백·공연 캘린더, 위버스 등 채널 확장, 아티스트 다중 지원, 랭킹 스냅샷 Redis 이전, 수집 로직 변경, API 라우트 추가, SSE/폴링 동작 변경. 후속 작업에도 반드시 사용: 다시 실행, 재실행, 업데이트, 수정, 보완, 이전 결과 개선, '설계만 다시', '구현만 다시', '검증만 다시', QA 재실행, 지적사항 반영. 단순 질문(파일 위치, 동작 설명)은 이 스킬 없이 직접 답한다."
---

# K-BUZZ Feature Orchestrator

K-BUZZ의 기능 개발을 조사 → 설계 → 구현 → 검증으로 조율한다.

## 실행 모드: 하이브리드

| Phase | 모드 | 이유 |
|-------|------|------|
| Phase 2 (조사) | 서브 에이전트 | 단일 에이전트의 독립 조사. 팀 통신 불필요 |
| Phase 3 (설계·검증기준 합의) | 에이전트 팀 | architect ↔ inspector가 "무엇을 어떻게 검증할지"를 구현 전에 합의해야 함 |
| Phase 4 (구현·incremental QA) | 에이전트 팀 | implementer ↔ inspector의 수정 루프. 실시간 피드백이 재작업을 줄임 |

**모드 전환 규칙:** Phase 3 팀을 `TeamDelete`로 정리한 뒤 Phase 4 팀을 새로 만든다 (세션당 1팀만 활성). 산출물은 `_workspace/`에 남으므로 새 팀이 `Read`로 접근한다.

## 에이전트 구성

| 에이전트 | subagent_type | 역할 | 스킬 | 출력 |
|---------|--------------|------|------|------|
| kbuzz-surveyor | `Explore` | 영향 범위·경계면·제약 추출 | kbuzz-conventions | `01_surveyor_survey.md` |
| kbuzz-architect | `Plan` | 구현 계획·경계면 계약·비용 영향 | kbuzz-conventions | `02_architect_plan.md` |
| kbuzz-implementer | `kbuzz-implementer` | 코드 작성 | kbuzz-conventions | `03_implementer_changes.md` |
| kbuzz-inspector | `kbuzz-inspector` | 경계면 교차 검증 | kbuzz-integration-check | `04_inspector_report.md` |

모든 Agent/TeamCreate 호출에 **`model: "opus"`**를 명시한다.

## 워크플로우

### Phase 0: 컨텍스트 확인

`_workspace/`의 존재와 사용자 요청을 보고 실행 모드를 정한다.

| 상황 | 모드 | 행동 |
|------|------|------|
| `_workspace/` 없음 | 초기 실행 | Phase 1로 |
| 있음 + 부분 수정 요청 ("설계만 다시", "QA 재실행") | 부분 재실행 | 해당 에이전트만 재호출. 이전 산출물 경로를 프롬프트에 포함해 읽고 개선하게 한다 |
| 있음 + 새 기능 요청 | 새 실행 | `_workspace/`를 `_workspace_{YYYYMMDD_HHMMSS}/`로 이동 후 Phase 1 |

부분 재실행 시 해당 에이전트 **이후 단계도 다시 돌린다** — 설계가 바뀌면 구현과 검증이 따라가야 한다.

### Phase 1: 준비

1. 요청을 분석해 한 줄 목표로 정리하고, 이 프로젝트의 고정 제약과 충돌하는지 먼저 본다 (`kbuzz-conventions` 참조). 충돌하면 진행 전에 사용자에게 알린다.
2. `_workspace/` 생성
3. 요청 원문을 `_workspace/00_request.md`에 저장

### Phase 2: 조사

**실행 모드:** 서브 에이전트

```
Agent(
  subagent_type: "Explore",
  model: "opus",
  prompt: "당신은 .claude/agents/kbuzz-surveyor.md에 정의된 K-BUZZ Surveyor다.
           해당 파일과 .claude/skills/kbuzz-conventions/SKILL.md를 먼저 읽고 역할을 수행하라.
           요청: {요청 원문}
           출력: _workspace/01_surveyor_survey.md"
)
```

조사 결과의 **경계면 표**가 이후 QA의 검증 대상 목록이 된다. 비어 있거나 얕으면 재조사를 요청한다.

### Phase 3: 설계 + 검증 기준 합의

**실행 모드:** 에이전트 팀

```
TeamCreate(
  team_name: "kbuzz-design",
  members: [
    { name: "architect", agent_type: "Plan", model: "opus",
      prompt: ".claude/agents/kbuzz-architect.md의 역할을 수행하라.
               _workspace/01_surveyor_survey.md를 읽고 _workspace/02_architect_plan.md를 작성하라." },
    { name: "inspector", agent_type: "kbuzz-inspector", model: "opus",
      prompt: ".claude/agents/kbuzz-inspector.md의 역할을 수행하라.
               이 Phase에서는 검증이 아니라 '검증 기준 합의'가 임무다.
               architect의 설계를 읽고, 검증 불가능한 지점과 빠진 경계면을 SendMessage로 지적하라." }
  ]
)
```

**통신 규칙:**
- architect가 계획 초안을 쓰면 inspector에게 알린다
- inspector는 "이 설계는 무엇으로 검증하는가"를 묻고, 답이 없는 항목을 지적한다
- 합의된 검증 포인트를 `02_architect_plan.md`의 "검증 포인트" 절에 반영한다

**왜 여기서 합의하는가:** 구현이 끝난 뒤 검증 기준을 정하면, 검증 불가능하게 만들어진 코드를 되돌려야 한다. 비용이 가장 낮은 시점은 설계 단계다.

합의 후 `TeamDelete`.

### Phase 4: 구현 + Incremental QA

**실행 모드:** 에이전트 팀

```
TeamCreate(
  team_name: "kbuzz-build",
  members: [
    { name: "implementer", agent_type: "kbuzz-implementer", model: "opus",
      prompt: ".claude/agents/kbuzz-implementer.md의 역할을 수행하라.
               _workspace/02_architect_plan.md의 구현 순서를 따르라.
               각 단계 완료 시 inspector에게 SendMessage로 검증을 요청하라." },
    { name: "inspector", agent_type: "kbuzz-inspector", model: "opus",
      prompt: ".claude/agents/kbuzz-inspector.md의 역할을 수행하고
               .claude/skills/kbuzz-integration-check/SKILL.md의 절차를 따르라.
               implementer의 요청이 오면 즉시 해당 경계면을 검증하고,
               발견은 파일:라인 + 수정 방법으로 즉시 SendMessage하라.
               최종 리포트: _workspace/04_inspector_report.md" }
  ]
)
```

`TaskCreate`로 `02_architect_plan.md`의 구현 순서를 작업으로 등록하고, 각 구현 작업 뒤에 검증 작업을 `depends_on`으로 연결한다.

**수정 루프 상한: 3회.** 3회 후에도 `치명`/`높음` 실패가 남으면 팀을 멈추고 리더가 사용자에게 에스컬레이션한다. 무한 루프 방지다.

완료 후 `TeamDelete`.

### Phase 5: 정리 및 보고

1. `04_inspector_report.md`의 판정 확인
2. `_workspace/` 보존 (삭제하지 않는다 — 사후 검증·감사 추적용)
3. 사용자에게 보고: 변경 파일, 검증 판정, **미검증·미완료 항목**, 남은 수동 작업(환경변수 추가, README 갱신 등)
4. 피드백 요청: "결과에서 개선할 부분이 있나요? 에이전트 구성이나 순서를 바꾸고 싶은 점이 있나요?"

## 데이터 흐름

```
요청 → 00_request.md
         ↓
    [surveyor(서브)] → 01_survey.md ─── 경계면 표
         ↓                                  │
  [architect ←팀→ inspector] → 02_plan.md ←┘ (검증 포인트 합의)
         ↓
  [implementer ←팀→ inspector] → 소스 수정 + 03_changes.md
         ↓                          ↕ (수정 루프 ≤3)
                              04_report.md
         ↓
      사용자 보고
```

## 에러 핸들링

| 상황 | 전략 |
|------|------|
| 조사 결과가 얕음 | 경계면 표가 비었으면 surveyor 1회 재호출. 재실패 시 리더가 직접 보완하고 보고서에 명시 |
| 설계가 고정 제약과 충돌 | 강행하지 않는다. 충돌 사실과 대안을 사용자에게 제시하고 판단을 받는다 |
| 빌드/린트 3회 실패 | implementer가 출력 그대로 리더에게 보고. 타입을 `any`로 바꾸거나 검사를 끄는 우회 금지 |
| 수정 루프 3회 초과 | 팀 정리 후 사용자 에스컬레이션. 남은 실패를 리포트에 명시 |
| 팀원 1명 중지 | 리더가 SendMessage로 상태 확인 → 재시작. 실패 시 해당 작업을 리더가 인계 |
| 팀원 간 판단 충돌 | 재현 시나리오를 근거로 판정. 재현 불가한 지적은 "재현 실패"로 기록하고 내린다 |
| 부분 구현만 가능 | 가능한 부분을 완성하고 **미완료를 명시 보고**. 조용히 범위를 줄이지 않는다 |

## 테스트 시나리오

### 정상 흐름 — "이슈 태그에 '팬미팅' 추가"

1. Phase 1: 고정 제약 충돌 없음 확인
2. Phase 2: surveyor가 `IssueTag` 유니온(`types.ts`) → 태깅 로직(`normalize.ts`) → 필터 UI 경계면을 식별
3. Phase 3: architect가 3파일 변경 계획. inspector가 "기존 기사에 소급 태깅되는가"를 검증 포인트로 추가
4. Phase 4: implementer가 유니온·태깅·UI를 한 단위로 수정 → inspector가 유니온 ↔ 태깅 ↔ 필터 3점 대조, lint/build 통과 확인
5. Phase 5: 합격 보고, `_workspace/` 보존

예상: 3개 파일 수정, 04_inspector_report.md 판정 "합격"

### 에러 흐름 — "LivePayload에 감정 점수 필드 추가"

1. Phase 4에서 implementer가 `LivePayload`에 `sentiment` 추가, `HUB_VERSION`은 2 그대로
2. inspector가 절차 1단계(HUB_VERSION 점검)에서 **치명** 판정 → 즉시 SendMessage
3. implementer가 `HUB_VERSION = 3`으로 수정, 재검증 요청
4. inspector가 `LivePayloadLike`에도 필드가 추가됐는지 2단계로 재확인 → 클라이언트 누락 발견, 2차 지적
5. implementer 수정 → 3단계 REST 경로(`/api/news`)에도 반영됐는지 확인 → 합격
6. 리포트에 "수정 루프 2회, HUB_VERSION 누락이 초기 원인" 기록
