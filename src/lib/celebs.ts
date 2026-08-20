import type { Celeb } from "./types";

/**
 * 트렌드 감지 대상 워치리스트.
 * 뉴스 제목/요약에서 name 또는 aliases가 발견되면 해당 연예인의 이슈로 집계한다.
 * 새 인물을 추가하려면 이 배열에 한 줄만 넣으면 된다.
 */
export const CELEBS: Celeb[] = [
  { id: "iu", name: "아이유", aliases: ["IU", "이지은"], category: "singer" },
  { id: "bts", name: "BTS", aliases: ["방탄소년단", "정국", "지민", "슈가", "뷔", "RM", "제이홉", "진"], category: "idol", group: "BTS" },
  { id: "blackpink", name: "블랙핑크", aliases: ["BLACKPINK", "제니", "로제", "리사", "지수"], category: "idol", group: "BLACKPINK" },
  { id: "newjeans", name: "뉴진스", aliases: ["NewJeans", "민지", "하니", "다니엘", "해린", "혜인"], category: "idol", group: "NewJeans" },
  { id: "aespa", name: "에스파", aliases: ["aespa", "카리나", "윈터", "닝닝", "지젤"], category: "idol", group: "aespa" },
  { id: "ive", name: "아이브", aliases: ["IVE", "안유진", "장원영", "레이", "리즈", "이서"], category: "idol", group: "IVE" },
  { id: "lesserafim", name: "르세라핌", aliases: ["LE SSERAFIM", "김채원", "사쿠라", "허윤진", "카즈하", "홍은채"], category: "idol", group: "LE SSERAFIM" },
  { id: "seventeen", name: "세븐틴", aliases: ["SEVENTEEN", "에스쿱스", "우지", "호시", "민규"], category: "idol", group: "SEVENTEEN" },
  { id: "straykids", name: "스트레이키즈", aliases: ["Stray Kids", "스키즈", "방찬", "현진", "필릭스", "한지성"], category: "idol", group: "Stray Kids" },
  { id: "nct", name: "NCT", aliases: ["엔시티", "태용", "재현", "마크", "NCT 127", "NCT WISH", "엔시티 위시"], category: "idol", group: "NCT" },
  { id: "enhypen", name: "엔하이픈", aliases: ["ENHYPEN", "정원", "성훈", "니키"], category: "idol", group: "ENHYPEN" },
  { id: "txt", name: "투모로우바이투게더", aliases: ["TXT", "투바투", "연준", "수빈", "휴닝카이"], category: "idol", group: "TXT" },
  { id: "twice", name: "트와이스", aliases: ["TWICE", "나연", "쯔위", "사나", "지효"], category: "idol", group: "TWICE" },
  { id: "riize", name: "라이즈", aliases: ["RIIZE", "쇼타로", "성찬", "원빈"], category: "idol", group: "RIIZE" },
  { id: "theboyz", name: "더보이즈", aliases: ["THE BOYZ", "케빈", "주연", "선우"], category: "idol", group: "THE BOYZ" },
  { id: "babymonster", name: "베이비몬스터", aliases: ["BABYMONSTER", "베몬", "아현", "루카"], category: "idol", group: "BABYMONSTER" },
  { id: "illit", name: "아일릿", aliases: ["ILLIT", "윤아", "민주", "원희"], category: "idol", group: "ILLIT" },
  { id: "zerobaseone", name: "제로베이스원", aliases: ["ZEROBASEONE", "제베원", "성한빈", "김지웅"], category: "idol", group: "ZEROBASEONE" },
  { id: "gidle", name: "아이들", aliases: ["(여자)아이들", "전소연", "미연", "우기"], category: "idol", group: "(G)I-DLE" },
  { id: "itzy", name: "있지", aliases: ["ITZY", "예지", "류진", "채령"], category: "idol", group: "ITZY" },
  { id: "psy", name: "싸이", aliases: ["PSY", "박재상"], category: "singer" },
  { id: "limyoungwoong", name: "임영웅", aliases: ["임영웅"], category: "singer" },
  { id: "leehyori", name: "이효리", aliases: ["이효리"], category: "entertainer" },
  { id: "gdragon", name: "지드래곤", aliases: ["G-DRAGON", "권지용", "GD"], category: "singer" },
  { id: "taeyeon", name: "태연", aliases: ["소녀시대", "권유리", "티파니", "서현"], category: "singer", group: "소녀시대" },
  { id: "songkang", name: "송강", aliases: ["송강"], category: "actor" },
  { id: "kimgoeun", name: "김고은", aliases: ["김고은"], category: "actor" },
  { id: "leejongsuk", name: "이종석", aliases: ["이종석"], category: "actor" },
  { id: "parkbogum", name: "박보검", aliases: ["박보검"], category: "actor" },
  { id: "songhyekyo", name: "송혜교", aliases: ["송혜교"], category: "actor" },
  { id: "hanhyojoo", name: "한효주", aliases: ["한효주"], category: "actor" },
  { id: "jeonjongseo", name: "전종서", aliases: ["전종서"], category: "actor" },
  { id: "masondang", name: "마동석", aliases: ["마동석"], category: "actor" },
  { id: "kimsoohyun", name: "김수현", aliases: ["김수현"], category: "actor" },
  { id: "hanso", name: "한소희", aliases: ["한소희"], category: "actor" },
  { id: "kimyoojung", name: "김유정", aliases: ["김유정"], category: "actor" },
  { id: "yoojaeseok", name: "유재석", aliases: ["유재석"], category: "entertainer" },
  { id: "kangholdong", name: "강호동", aliases: ["강호동"], category: "entertainer" },
  { id: "jeonhyunmoo", name: "전현무", aliases: ["전현무"], category: "entertainer" },
  { id: "kimjongkook", name: "김종국", aliases: ["김종국"], category: "entertainer" },
];

export const CELEB_BY_ID = new Map(CELEBS.map((c) => [c.id, c]));

/** 매칭용 (검색어, 연예인) 페어 — 긴 문자열부터 매칭해 오탐을 줄인다 */
const MATCH_PAIRS: Array<{ token: string; id: string }> = CELEBS.flatMap((c) =>
  [c.name, ...c.aliases]
    .filter((token) => token.length >= 2) // 한 글자 별칭(진, 뷔 등)은 오탐이 너무 많아 제외
    .map((token) => ({ token: token.toLowerCase(), id: c.id })),
).sort((a, b) => b.token.length - a.token.length);

const WORD_CHAR = /[가-힣a-z0-9]/;
const HANGUL = /[가-힣]/;
/** 이름 뒤에 자연스럽게 붙는 조사/접미사 (예: "아이유의", "지민이") */
const PARTICLES = new Set([
  ..."은는이가을를의에와과도만로써서랑팀식표씨님",
]);

/**
 * 단순 includes로 매칭하면 "뉴진스"의 "진"이 BTS 진으로 잡히는 식의 오탐이 생긴다.
 * 앞쪽은 단어 경계를, 뒤쪽은 (한국어 조사를 허용하는) 완화된 경계를 확인한다.
 */
function boundaryIncludes(haystack: string, token: string): boolean {
  let idx = haystack.indexOf(token);
  while (idx !== -1) {
    const prev = haystack[idx - 1];
    const next = haystack[idx + token.length];
    const prevOk = !prev || !WORD_CHAR.test(prev);
    const nextOk =
      !next || !WORD_CHAR.test(next) || (HANGUL.test(next) && PARTICLES.has(next));
    if (prevOk && nextOk) return true;
    idx = haystack.indexOf(token, idx + 1);
  }
  return false;
}

/** 기사 텍스트에서 워치리스트에 있는 연예인을 찾아낸다 */
export function matchCelebs(text: string): string[] {
  const hay = text.toLowerCase();
  const found = new Set<string>();
  for (const { token, id } of MATCH_PAIRS) {
    if (found.has(id)) continue;
    if (boundaryIncludes(hay, token)) found.add(id);
  }
  return [...found];
}

/** 트렌드 수집에 쓰는 기본 검색 쿼리 */
export const FEED_QUERIES = ["연예", "아이돌 컴백", "배우 드라마", "K팝"];
