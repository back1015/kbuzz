import type { RawNaverNewsItem } from "./normalize";

/**
 * 네이버 API 키가 없어도 앱이 그대로 돌아가도록 하는 폴백 데이터.
 * pubDate를 실행 시점 기준 상대 시간으로 만들어 "속보" 배지까지 그대로 확인할 수 있다.
 */
const TEMPLATES: Array<{ minutesAgo: number; title: string; description: string; press: string }> = [
  { minutesAgo: 4, title: "[속보] 아이유, 연말 단독 콘서트 개최 확정…선예매 오늘 오픈", description: "가수 아이유가 연말 단독 콘서트로 팬들과 만난다. 소속사는 20일 공식 채널을 통해 서울 공연 일정을 공개했다.", press: "https://www.osen.co.kr/article/1" },
  { minutesAgo: 11, title: "뉴진스, 새 미니앨범 콘셉트 포토 공개…\"역대급 비주얼\"", description: "그룹 뉴진스가 다음 달 컴백을 앞두고 첫 콘셉트 포토를 공개하며 화제를 모으고 있다.", press: "https://www.mydaily.co.kr/article/2" },
  { minutesAgo: 23, title: "BTS 슈가, 월드투어 댈러스 공연 성료…현지 매체 극찬", description: "BTS 슈가가 월드투어 북미 일정을 이어가며 현지 팬들과 만났다. 공연장은 전석 매진을 기록했다.", press: "https://www.sportsseoul.com/article/3" },
  { minutesAgo: 38, title: "한소희, 인천공항 출국 현장…블랙 재킷에 실버 이어링 포인트", description: "배우 한소희가 해외 브랜드 행사 참석을 위해 출국했다. 이날 공항패션은 블랙 크롭 재킷과 실버 이어링으로 완성됐다.", press: "https://www.xportsnews.com/article/4" },
  { minutesAgo: 52, title: "박보검, 신작 드라마 남주인공 캐스팅 확정", description: "배우 박보검이 차기작 출연을 확정했다. 제작진은 \"캐릭터와의 싱크로율이 높다\"고 전했다.", press: "https://www.newsen.com/article/5" },
  { minutesAgo: 66, title: "에스파 카리나, 하이엔드 주얼리 브랜드 앰버서더 발탁", description: "에스파 카리나가 글로벌 주얼리 브랜드의 새 얼굴이 됐다. 브랜드 측은 독보적인 무드를 발탁 이유로 꼽았다.", press: "https://www.tvreport.co.kr/article/6" },
  { minutesAgo: 84, title: "임영웅, 데뷔 10주년 기념 팬송 깜짝 공개", description: "가수 임영웅이 데뷔 10주년을 맞아 팬들을 위한 신곡을 공개했다. 공개 직후 각종 차트 상위권에 올랐다.", press: "https://www.isplus.com/article/7" },
  { minutesAgo: 97, title: "세븐틴, 일본 돔 투어 추가 공연 확정…\"티켓 대란\"", description: "세븐틴이 일본 돔 투어 추가 공연을 확정했다. 예매 시작과 동시에 접속자가 몰렸다.", press: "https://sports.chosun.com/article/8" },
  { minutesAgo: 112, title: "김고은, 화보 인터뷰서 밝힌 차기작 고민", description: "배우 김고은이 매거진 화보 인터뷰를 통해 최근 작품 선택 기준을 이야기했다.", press: "https://www.heraldcorp.com/article/9" },
  { minutesAgo: 131, title: "스트레이키즈, 써클차트 2관왕…\"초동 신기록\"", description: "스트레이키즈가 주간 차트에서 2관왕에 올랐다. 초동 판매량도 자체 최고 기록을 경신했다.", press: "https://www.newsis.com/article/10" },
  { minutesAgo: 150, title: "유재석, 새 예능 MC 확정…\"관찰 예능 아닌 신선한 포맷\"", description: "방송인 유재석이 하반기 신규 예능 MC로 나선다. 제작진은 기존과 다른 포맷임을 예고했다.", press: "https://www.news1.kr/article/11" },
  { minutesAgo: 168, title: "블랙핑크 제니, 파리 패션위크 프런트로 참석", description: "블랙핑크 제니가 파리에서 열린 브랜드 쇼에 참석했다. 착용한 트위드 셋업이 온라인에서 화제가 됐다.", press: "https://www.dailian.co.kr/article/12" },
  { minutesAgo: 190, title: "아이브 장원영, 신규 광고 캠페인 공개", description: "아이브 장원영이 새 브랜드 캠페인의 모델로 나섰다. 공개된 영상은 하루 만에 조회수 100만을 넘겼다.", press: "https://www.topstarnews.net/article/13" },
  { minutesAgo: 214, title: "지드래곤, 자체 브랜드 신제품 티저 공개", description: "가수 지드래곤이 자신이 전개하는 브랜드의 신제품 티저를 공개하며 컴백설에 힘을 실었다.", press: "https://www.sportsdonga.com/article/14" },
  { minutesAgo: 240, title: "NCT 태용, 솔로 정규 앨범 활동 마무리…\"다음은 팀 컴백\"", description: "NCT 태용이 솔로 활동을 마무리하고 팀 활동에 합류한다. 소속사는 하반기 일정을 조율 중이다.", press: "https://www.stardailynews.co.kr/article/15" },
  { minutesAgo: 275, title: "송혜교, 신작 영화 촬영 돌입…9개월 만의 복귀작", description: "배우 송혜교가 신작 영화 촬영에 들어갔다. 복귀작으로 어떤 연기를 보여줄지 관심이 모인다.", press: "https://www.mk.co.kr/article/16" },
  { minutesAgo: 310, title: "르세라핌, 글로벌 페스티벌 헤드라이너 무대", description: "르세라핌이 해외 대형 페스티벌 무대에 올라 현지 관객과 만났다.", press: "https://www.hankyung.com/article/17" },
  { minutesAgo: 340, title: "트와이스 나연, 브랜드 팝업 현장 포착…미니백에 시선 집중", description: "트와이스 나연이 팝업 스토어 현장을 찾았다. 이날 착용한 미니백이 검색어에 올랐다.", press: "https://www.khan.co.kr/article/18" },
  { minutesAgo: 380, title: "마동석, 신작 액션 영화 제작 확정", description: "배우 마동석이 새 액션 영화 제작을 확정하며 다시 한번 흥행에 도전한다.", press: "https://www.donga.com/article/19" },
  { minutesAgo: 420, title: "엔하이픈, 21일 컴백 D-1…트랙리스트 공개", description: "엔하이픈이 컴백을 하루 앞두고 트랙리스트를 공개했다. 전곡 작업에 멤버들이 참여했다.", press: "https://www.joongang.co.kr/article/20" },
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

/**
 * 샘플 모드에서 라이브 push 동작을 보여주기 위한 "새로 들어오는 기사".
 * 네이버 키를 넣으면 이 경로는 사용되지 않는다.
 */
const LIVE_DROPS: Array<{ title: string; description: string; press: string }> = [
  { title: "[속보] 아이브 장원영, 글로벌 브랜드 앰버서더 발탁", description: "아이브 장원영이 글로벌 패션 브랜드의 새 얼굴로 발탁됐다. 브랜드 측은 곧 캠페인 영상을 공개할 예정이다.", press: "https://www.osen.co.kr/live/1" },
  { title: "[속보] 세븐틴, 서울 공연 추가 회차 확정…예매 오늘 밤 오픈", description: "세븐틴이 팬들의 요청에 응답해 서울 공연 추가 회차를 확정했다.", press: "https://www.mydaily.co.kr/live/2" },
  { title: "[속보] 김고은, 차기작 주연 확정…3년 만의 스크린 복귀", description: "배우 김고은이 신작 영화 주연을 맡는다. 촬영은 다음 달 시작된다.", press: "https://www.newsen.com/live/3" },
  { title: "[속보] 뉴진스 하니, 개인 화보로 매거진 커버 장식", description: "뉴진스 하니가 패션 매거진 단독 커버를 장식했다. 공개된 컷마다 화제를 모으고 있다.", press: "https://www.tvreport.co.kr/live/4" },
  { title: "[속보] 임영웅 콘서트 티켓 전석 매진…서버 대기 5만 명", description: "임영웅 전국투어 티켓이 오픈과 동시에 매진됐다.", press: "https://www.isplus.com/live/5" },
  { title: "[속보] 박보검·한소희, 신작 드라마 동반 캐스팅", description: "두 배우가 한 작품에서 처음으로 호흡을 맞춘다. 제작진은 캐스팅 확정 사실을 공식화했다.", press: "https://www.xportsnews.com/live/6" },
];

export function mockLiveDrop(index: number, publishedAtMs: number): RawNaverNewsItem {
  const drop = LIVE_DROPS[index % LIVE_DROPS.length];
  const round = Math.floor(index / LIVE_DROPS.length);
  return {
    title: drop.title,
    description: drop.description,
    // 같은 기사가 다시 등장할 때 별개의 id를 갖도록 회차를 링크에 포함
    originallink: `${drop.press}?r=${round}`,
    link: `${drop.press}?r=${round}`,
    pubDate: new Date(publishedAtMs).toUTCString(),
  };
}
