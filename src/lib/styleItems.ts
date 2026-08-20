/**
 * 2차 확장용 도메인: 연예인 착용 아이템(옷/악세서리).
 *
 * 지금은 목업 데이터지만, 인터페이스는 실제 운영 형태를 가정해 두었다.
 *  - 수집: 기사/화보 이미지 → 아이템 태깅(수동 또는 비전 모델)
 *  - 저장: styleItems 테이블 (celebId, newsId로 뉴스와 연결)
 *  - 노출: 연예인 상세 페이지 "오늘의 착장" 섹션, 아이템 상세 페이지
 * 이 파일의 getStyleItems()만 DB/API 호출로 바꾸면 화면은 그대로 동작한다.
 */
import type { StyleItem } from "./types";

const ITEMS: StyleItem[] = [
  {
    id: "si_001",
    celebId: "hanso",
    name: "크롭 트위드 재킷",
    brand: "MAISON EXAMPLE",
    category: "outer",
    priceKRW: 1_890_000,
    wornAt: "인천공항 출국",
  },
  {
    id: "si_002",
    celebId: "hanso",
    name: "실버 후프 이어링",
    brand: "ATELIER SAMPLE",
    category: "jewelry",
    priceKRW: 320_000,
    wornAt: "인천공항 출국",
  },
  {
    id: "si_003",
    celebId: "aespa",
    name: "다이아 컷 하이주얼리 네크리스",
    brand: "LUMIERE",
    category: "jewelry",
    priceKRW: 12_400_000,
    wornAt: "브랜드 앰버서더 화보",
  },
  {
    id: "si_004",
    celebId: "blackpink",
    name: "트위드 셋업",
    brand: "RUE DEMO",
    category: "top",
    priceKRW: 4_250_000,
    wornAt: "파리 패션위크",
  },
  {
    id: "si_005",
    celebId: "twice",
    name: "미니 숄더백",
    brand: "PLACEHOLDER MILANO",
    category: "bag",
    priceKRW: 2_700_000,
    wornAt: "팝업 스토어 방문",
  },
  {
    id: "si_006",
    celebId: "iu",
    name: "라운드 틴티드 선글라스",
    brand: "OPTIC STUDIO",
    category: "eyewear",
    priceKRW: 480_000,
    wornAt: "콘서트 리허설",
  },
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
export async function getStyleItems(celebId: string): Promise<StyleItem[]> {
  return ITEMS.filter((item) => item.celebId === celebId);
}

export function formatPrice(krw?: number): string {
  if (!krw) return "가격 미정";
  return `${krw.toLocaleString("ko-KR")}원`;
}
