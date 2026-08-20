/**
 * 아티스트 정의.
 *
 * 새 아티스트를 추가하려면 이 배열에 한 덩어리만 넣으면 된다.
 * (뉴스 검색어 · 멤버 목록 · 유튜브 채널만 채우면 나머지 화면은 그대로 동작)
 * 지금은 코르티스 한 팀만 노출한다.
 */

export interface Member {
  id: string;
  name: string;
  /** 뉴스 본문 매칭용 별칭 (영문 표기 등) */
  aliases: string[];
  /** 프로필에 노출할 한 줄 소개 */
  role?: string;
}

export interface Highlight {
  /** YYYY-MM-DD */
  date: string;
  title: string;
  detail?: string;
}

/**
 * 큐레이션한 인스타그램 게시물 하나.
 *
 * 인스타그램은 계정 소유자만 API로 자기 게시물을 자동 수집할 수 있고,
 * 우리가 관리하지 않는 공식 계정은 그 방식을 쓸 수 없다(Basic Display API는
 * 2024-12 종료, Graph API는 계정 소유자의 OAuth 연결이 필요). 대신 Meta가
 * 2026-06부터 토큰 없이 다시 연 공개 게시물 임베드(embed.js)를 쓴다 — 새
 * 게시물이 올라오면 이 배열에 URL을 하나 추가하면 된다 (자동 수집 아님).
 */
export interface InstagramPost {
  /** 게시물 공개 URL, 예: https://www.instagram.com/p/XXXXXXXXXXX/ */
  url: string;
  /** 큐레이션한 날짜 (정렬 기준) — YYYY-MM-DD */
  addedAt: string;
  /** 카드 위에 보여줄 짧은 설명 (선택) */
  note?: string;
}

export interface Artist {
  id: string;
  name: string;
  nameEn: string;
  agency: string;
  /** YYYY-MM-DD */
  debutDate: string;
  fandom: string;
  description: string;
  members: Member[];
  /** 네이버 뉴스 검색에 사용할 쿼리 (여러 개를 합쳐 중복 제거) */
  newsQueries: string[];
  /** 공식 유튜브 채널 (RSS 수집에 사용) */
  youtube: { channelId: string; handle: string };
  /** 공식 인스타그램 — posts는 직접 큐레이션 (위 InstagramPost 주석 참고) */
  instagram: { handle: string; posts: InstagramPost[] };
  official: { label: string; url: string }[];
  highlights: Highlight[];
}

export const ARTISTS: Artist[] = [
  {
    id: "cortis",
    name: "코르티스",
    nameEn: "CORTIS",
    agency: "빅히트 뮤직",
    debutDate: "2025-08-18",
    fandom: "COER",
    description:
      "직접 만들고 직접 춤추는 5인조. 데뷔 9개월 만에 미니 2집 'GREENGREEN'으로 빌보드 200 3위에 올랐다.",
    members: [
      { id: "martin", name: "마틴", aliases: ["Martin"], role: "리더 · 프로듀싱" },
      { id: "james", name: "제임스", aliases: ["James"] },
      { id: "juhoon", name: "주훈", aliases: ["Juhoon", "Ju Hoon"] },
      { id: "seonghyeon", name: "성현", aliases: ["Seonghyeon", "Seong Hyeon"] },
      { id: "keonho", name: "건호", aliases: ["Keonho", "Keon Ho"] },
    ],
    newsQueries: ["코르티스", "CORTIS"],
    youtube: {
      channelId: "UCZMYvSPulDSUdx7bdtTFdrg",
      handle: "@cortis_bighit",
    },
    instagram: {
      // TODO: 실제 게시물이 확인되면 posts에 URL을 추가하세요 (handle은 확인 필요)
      handle: "cortis",
      posts: [],
    },
    official: [
      { label: "YouTube", url: "https://www.youtube.com/@cortis_bighit" },
      { label: "Instagram", url: "https://www.instagram.com/cortis/" },
      { label: "프로필", url: "https://ibighit.com/ko/cortis/profile/" },
    ],
    highlights: [
      { date: "2025-08-18", title: "데뷔", detail: "빅히트 뮤직 5인조 보이그룹으로 데뷔" },
      {
        date: "2026-05-18",
        title: "미니 2집 'GREENGREEN' 발매",
        detail: "빌보드 메인 앨범 차트 '빌보드 200' 3위",
      },
      { date: "2026-08-18", title: "데뷔 1주년", detail: "멤버 전원 소감 공개" },
      { date: "2026-08-19", title: "2026 MTV VMA 후보", detail: "데뷔 1년 만의 후보 지명" },
      {
        date: "2026-08-20",
        title: "동화약품 'K.O.D' 글로벌 모델 발탁",
        detail: "활명수 글로벌 캠페인 'K-Food엔 K.O.D'",
      },
    ],
  },
];

/** 현재 사이트가 다루는 아티스트 (추후 라우팅으로 확장) */
export const PRIMARY_ARTIST = ARTISTS[0];

export const ARTIST_BY_ID = new Map(ARTISTS.map((a) => [a.id, a]));
export const MEMBER_BY_ID = new Map(
  ARTISTS.flatMap((a) => a.members).map((m) => [m.id, m]),
);

const WORD_CHAR = /[가-힣a-z0-9]/;
const HANGUL = /[가-힣]/;
/** 이름 뒤에 자연스럽게 붙는 조사·접미사 (예: "마틴은", "건호가") */
const PARTICLES = new Set([..."은는이가을를의에와과도만로써서랑씨님"]);

/**
 * 단순 includes로 매칭하면 "성현"이 "성현동" 같은 단어에 걸린다.
 * 앞쪽은 단어 경계를, 뒤쪽은 한국어 조사를 허용하는 완화된 경계를 확인한다.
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

const MEMBER_TOKENS = ARTISTS.flatMap((artist) =>
  artist.members.flatMap((member) =>
    [member.name, ...member.aliases].map((token) => ({
      token: token.toLowerCase(),
      id: member.id,
    })),
  ),
).sort((a, b) => b.token.length - a.token.length);

/** 기사·영상 텍스트에서 언급된 멤버를 찾아낸다 */
export function matchMembers(text: string): string[] {
  const hay = text.toLowerCase();
  const found = new Set<string>();
  for (const { token, id } of MEMBER_TOKENS) {
    if (found.has(id)) continue;
    if (boundaryIncludes(hay, token)) found.add(id);
  }
  return [...found];
}

/** 기사가 이 아티스트를 실제로 다루는지 (검색 노이즈 제거용) */
export function mentionsArtist(text: string, artist = PRIMARY_ARTIST): boolean {
  const hay = text.toLowerCase();
  return [artist.name, artist.nameEn].some((token) =>
    boundaryIncludes(hay, token.toLowerCase()),
  );
}
