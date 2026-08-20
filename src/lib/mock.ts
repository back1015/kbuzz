import type { RawNaverNewsItem } from "./normalize";
import type { YoutubeVideo } from "./youtube";

/**
 * 네이버 API 키가 없어도 앱이 그대로 돌아가도록 하는 폴백 데이터.
 * 실제 코르티스 활동을 참고해 만든 샘플이며, pubDate는 실행 시점 기준 상대 시간이다.
 */
const TEMPLATES: Array<{ minutesAgo: number; title: string; description: string; press: string }> = [
  { minutesAgo: 6, title: "[속보] 코르티스, 동화약품 'K.O.D' 글로벌 모델 발탁", description: "코르티스가 활명수 글로벌 브랜드 K.O.D의 새 얼굴이 됐다. 'K-Food엔 K.O.D' 캠페인을 함께 전개한다.", press: "https://www.mydaily.co.kr/article/1" },
  { minutesAgo: 18, title: "코르티스, 2026 MTV VMA 후보…데뷔 1년 만의 쾌거", description: "코르티스가 2026 MTV 비디오 뮤직 어워즈 후보에 이름을 올렸다. 데뷔 1년 만이다.", press: "https://www.hankyung.com/article/2" },
  { minutesAgo: 34, title: "'데뷔 1주년' 코르티스 \"창작의 즐거움 잃지 않겠다\"", description: "마틴, 제임스, 주훈, 성현, 건호는 소속사를 통해 데뷔 1주년 소감을 전했다.", press: "https://news.jtbc.co.kr/article/3" },
  { minutesAgo: 52, title: "코르티스 성수 팝업 오픈…포토콜 현장", description: "서울 성수동에서 열린 팝업스토어 오픈 기념 포토콜에 제임스, 성현, 마틴, 주훈, 건호가 참석했다.", press: "https://sports.hankooki.com/article/4" },
  { minutesAgo: 78, title: "코르티스 'GREENGREEN', 빌보드 200 3위…자체 최고 기록", description: "미니 2집 GREENGREEN이 빌보드 메인 앨범 차트 3위에 올랐다. 데뷔 9개월 만의 성과다.", press: "https://www.newsis.com/article/5" },
  { minutesAgo: 96, title: "마틴, 신곡 작업기 공개…\"멤버들과 밤새 만든 트랙\"", description: "리더 마틴이 프로듀싱 과정을 직접 설명했다. 멤버 전원이 작업에 참여했다.", press: "https://www.osen.co.kr/article/6" },
  { minutesAgo: 120, title: "코르티스, 미국 라디오 인터뷰 출연…현지 반응 뜨거워", description: "코르티스가 미국 현지 라디오에 출연해 데뷔 1년 소회를 밝혔다.", press: "https://www.xportsnews.com/article/7" },
  { minutesAgo: 155, title: "주훈·건호, 브랜드 화보 공개…\"청량한 여름\"", description: "주훈과 건호가 여름 시즌 화보를 공개했다. 촬영 비하인드도 함께 공개됐다.", press: "https://www.tvreport.co.kr/article/8" },
  { minutesAgo: 190, title: "코르티스 팬덤 COER, 데뷔 1주년 기념 지하철 광고", description: "팬덤 COER가 데뷔 1주년을 맞아 서울 주요 역에 축하 광고를 게재했다.", press: "https://www.newsen.com/article/9" },
  { minutesAgo: 240, title: "\"우리가 차세대\"…코르티스, 남자 아이돌 각축전 속 상승세", description: "데뷔 1년 차 코르티스가 전방위적 성과를 내며 존재감을 키우고 있다.", press: "https://www.hani.co.kr/article/10" },
  { minutesAgo: 310, title: "성현, 무대 뒤 연습 영상 화제…\"연습벌레\"", description: "성현의 연습실 영상이 공개되며 팬들의 반응이 이어지고 있다.", press: "https://www.isplus.com/article/11" },
  { minutesAgo: 400, title: "코르티스, 하반기 월드투어 준비 착수", description: "소속사는 하반기 해외 일정 조율에 들어갔다고 밝혔다.", press: "https://www.sportsseoul.com/article/12" },
];

export function mockNaverItems(now = Date.now()): RawNaverNewsItem[] {
  return TEMPLATES.map((t, i) => ({
    title: t.title,
    description: t.description,
    originallink: t.press,
    link: t.press,
    pubDate: new Date(now - t.minutesAgo * 60_000 - i * 1000).toUTCString(),
  }));
}

/** 유튜브 RSS를 못 읽는 환경(네트워크 차단 등)에서 쓰는 샘플 영상 */
const VIDEO_TEMPLATES: Array<{ minutesAgo: number; title: string; description: string }> = [
  { minutesAgo: 42, title: "[CORTIS] 데뷔 1주년 비하인드 필름", description: "지난 1년을 함께한 순간들을 모았습니다." },
  { minutesAgo: 300, title: "CORTIS 'GREENGREEN' Dance Practice", description: "안무 연습 영상 공개." },
  { minutesAgo: 1500, title: "[CORTIS] 성수 팝업 스토어 방문기", description: "멤버들이 직접 팝업을 둘러봤습니다." },
  { minutesAgo: 2900, title: "CORTIS Live Performance @ KOREA UNIV.", description: "대학 축제 라이브 무대." },
];

export function mockVideos(now = Date.now()): YoutubeVideo[] {
  return VIDEO_TEMPLATES.map((t, i) => ({
    videoId: `sample${i + 1}`,
    title: t.title,
    description: t.description,
    publishedAt: new Date(now - t.minutesAgo * 60_000).toISOString(),
    // 샘플 모드에서는 외부 이미지를 부르지 않고 플레이스홀더로 처리한다
    thumbnail: "",
    channelTitle: "CORTIS (샘플)",
  }));
}

/**
 * 샘플 모드에서 라이브 push 동작을 보여주기 위한 "새로 들어오는 소식".
 * 네이버 키를 넣으면 이 경로는 사용되지 않는다.
 */
const LIVE_DROPS: Array<{ title: string; description: string; press: string }> = [
  { title: "[속보] 코르티스, 연말 단독 콘서트 확정…서울 3회차", description: "코르티스가 연말 서울에서 단독 콘서트를 연다. 예매는 다음 주 시작된다.", press: "https://www.osen.co.kr/live/1" },
  { title: "[속보] 코르티스 신곡 티저 공개…멤버 전원 작사 참여", description: "새 싱글 티저가 공개됐다. 마틴과 제임스가 작사·작곡에 참여했다.", press: "https://www.mydaily.co.kr/live/2" },
  { title: "[속보] 코르티스, 음악방송 1위…데뷔 후 통산 10번째", description: "코르티스가 음악방송에서 1위를 차지했다.", press: "https://www.newsen.com/live/3" },
  { title: "[속보] 건호, 첫 단독 화보 공개", description: "건호가 매거진 단독 커버를 장식했다.", press: "https://www.tvreport.co.kr/live/4" },
  { title: "[속보] 코르티스 팝업, 오픈 3일 만에 누적 1만 명 방문", description: "성수 팝업스토어가 흥행하고 있다.", press: "https://www.isplus.com/live/5" },
];

export function mockLiveDrop(index: number, publishedAtMs: number): RawNaverNewsItem {
  const drop = LIVE_DROPS[index % LIVE_DROPS.length];
  const round = Math.floor(index / LIVE_DROPS.length);
  return {
    title: drop.title,
    description: drop.description,
    originallink: `${drop.press}?r=${round}`,
    link: `${drop.press}?r=${round}`,
    pubDate: new Date(publishedAtMs).toUTCString(),
  };
}
