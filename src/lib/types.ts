/** 앱 전역에서 쓰는 도메인 타입 정의 */

export type CelebCategory = "idol" | "actor" | "singer" | "entertainer";

export interface Celeb {
  /** URL/키로 쓰는 식별자 (영문 slug) */
  id: string;
  /** 화면에 노출되는 이름 */
  name: string;
  /** 뉴스 본문 매칭에 쓰는 별칭 (그룹명, 영문명, 애칭 등) */
  aliases: string[];
  category: CelebCategory;
  /** 소속 그룹 (있는 경우) */
  group?: string;
}

/** 뉴스에 자동으로 붙는 이슈 태그 */
export type IssueTag =
  | "컴백"
  | "열애"
  | "결혼"
  | "논란"
  | "복귀"
  | "시상식"
  | "드라마"
  | "예능"
  | "화보"
  | "공항패션"
  | "해외";

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  /** 네이버 뉴스 링크 (없으면 원문 링크) */
  link: string;
  originalLink: string;
  /** 도메인에서 추출한 언론사명 */
  press: string;
  /** ISO 8601 */
  publishedAt: string;
  /** 매칭된 연예인 id 목록 */
  celebIds: string[];
  tags: IssueTag[];
  /** 발행 30분 이내면 속보로 표시 */
  isBreaking: boolean;
  thumbnail?: string | null;
}

export interface TrendingCeleb {
  celeb: Celeb;
  /** 0~100 정규화 점수 */
  score: number;
  /** 최근 기사에서 언급된 횟수 */
  mentions: number;
  rank: number;
  /** 직전 스냅샷 대비 순위 변동 (+ 상승 / - 하락 / null 신규) */
  rankDelta: number | null;
  topHeadline?: string;
  latestAt?: string;
}

/**
 * 2차 확장(연예인 착용 아이템) 도메인.
 * 지금은 목업 데이터로만 채우고, 이후 상품 DB/제휴 API에 연결한다.
 */
export interface StyleItem {
  id: string;
  celebId: string;
  /** 아이템 이름 */
  name: string;
  brand: string;
  category: "outer" | "top" | "bottom" | "shoes" | "bag" | "jewelry" | "eyewear" | "watch";
  priceKRW?: number;
  imageUrl?: string;
  /** 구매/상세 링크 */
  sourceUrl?: string;
  /** 착용 시점 설명 (예: "8/19 인천공항 출국") */
  wornAt?: string;
  /** 연결된 뉴스 id */
  newsId?: string;
}

export type DataSource = "naver" | "mock";

export interface FeedResponse {
  items: NewsItem[];
  updatedAt: string;
  source: DataSource;
}

export interface TrendingResponse {
  items: TrendingCeleb[];
  updatedAt: string;
  source: DataSource;
}
