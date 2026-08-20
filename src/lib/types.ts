/** 앱 전역에서 쓰는 도메인 타입 정의 */

/** 피드에 자동으로 붙는 이슈 태그 */
export type IssueTag =
  | "컴백"
  | "신곡"
  | "차트"
  | "수상"
  | "광고"
  | "방송"
  | "공연"
  | "화보"
  | "패션"
  | "해외"
  | "논란";

/** 뉴스 기사와 유튜브 영상을 한 피드에서 다루기 위한 공통 아이템 */
export interface FeedItem {
  id: string;
  kind: "news" | "video";
  title: string;
  summary: string;
  link: string;
  originalLink: string;
  /** 뉴스는 언론사명, 영상은 채널명 */
  source: string;
  /** ISO 8601 */
  publishedAt: string;
  /** 언급된 멤버 id */
  memberIds: string[];
  tags: IssueTag[];
  /** 발행 30분 이내면 속보로 표시 */
  isBreaking: boolean;
  thumbnail?: string | null;
  /** kind === "video" 일 때만 존재 */
  videoId?: string;
}

/** 멤버별 언급량 랭킹 */
export interface MemberBuzz {
  memberId: string;
  name: string;
  /** 0~100 정규화 점수 */
  score: number;
  mentions: number;
  rank: number;
  /** 직전 스냅샷 대비 순위 변동 (+ 상승 / - 하락 / null 신규) */
  rankDelta: number | null;
  topHeadline?: string;
  latestAt?: string;
}

/**
 * 2차 확장(착용 아이템) 도메인.
 * 지금은 목업이지만 인터페이스는 실제 운영 형태를 가정해 두었다.
 */
export interface StyleItem {
  id: string;
  /** 착용한 멤버 */
  memberId: string;
  name: string;
  brand: string;
  category: "outer" | "top" | "bottom" | "shoes" | "bag" | "jewelry" | "eyewear" | "watch";
  priceKRW?: number;
  imageUrl?: string;
  sourceUrl?: string;
  /** 착용 시점 설명 (예: "8/19 성수 팝업") */
  wornAt?: string;
  /** 연결된 피드 아이템 id */
  feedItemId?: string;
}

export type DataSource = "naver" | "mock";

export interface FeedResponse {
  items: FeedItem[];
  updatedAt: string;
  source: DataSource;
}

export interface BuzzResponse {
  items: MemberBuzz[];
  updatedAt: string;
  source: DataSource;
}
