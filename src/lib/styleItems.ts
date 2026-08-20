/**
 * 2차 확장용 도메인: 멤버 착용 아이템(옷/악세서리).
 *
 * 지금은 목업이지만 인터페이스는 실제 운영 형태를 가정해 두었다.
 *  - 수집: 기사·화보·영상 캡처에서 아이템 태깅(초기엔 수동)
 *  - 저장: styleItems 테이블 (memberId, feedItemId로 소식과 연결)
 *  - 노출: 멤버 페이지 "착용 아이템" 섹션
 * getStyleItems()만 DB/API 호출로 바꾸면 화면은 그대로 동작한다.
 */
import type { StyleItem } from "./types";

const ITEMS: StyleItem[] = [
  { id: "si_001", memberId: "martin", name: "오버사이즈 워크 재킷", brand: "STUDIO EXAMPLE", category: "outer", priceKRW: 890_000, wornAt: "성수 팝업 포토콜" },
  { id: "si_002", memberId: "martin", name: "실버 체인 네크리스", brand: "ATELIER SAMPLE", category: "jewelry", priceKRW: 240_000, wornAt: "성수 팝업 포토콜" },
  { id: "si_003", memberId: "james", name: "레더 스니커즈", brand: "PLACEHOLDER MILANO", category: "shoes", priceKRW: 1_120_000, wornAt: "인천공항 출국" },
  { id: "si_004", memberId: "juhoon", name: "그래픽 니트 베스트", brand: "RUE DEMO", category: "top", priceKRW: 520_000, wornAt: "매거진 화보" },
  { id: "si_005", memberId: "seonghyeon", name: "라운드 틴티드 선글라스", brand: "OPTIC STUDIO", category: "eyewear", priceKRW: 380_000, wornAt: "뮤직뱅크 출근길" },
  { id: "si_006", memberId: "keonho", name: "크로스 미니백", brand: "MAISON EXAMPLE", category: "bag", priceKRW: 1_450_000, wornAt: "단독 화보" },
];

export const CATEGORY_LABEL: Record<StyleItem["category"], string> = {
  outer: "아우터",
  top: "상의",
  bottom: "하의",
  shoes: "슈즈",
  bag: "가방",
  jewelry: "주얼리",
  eyewear: "아이웨어",
  watch: "시계",
};

/** TODO: 실제 상품 DB/제휴 API 연동 지점 */
export async function getStyleItems(memberId: string): Promise<StyleItem[]> {
  return ITEMS.filter((item) => item.memberId === memberId);
}

export function formatPrice(krw?: number): string {
  if (!krw) return "가격 미정";
  return `${krw.toLocaleString("ko-KR")}원`;
}
