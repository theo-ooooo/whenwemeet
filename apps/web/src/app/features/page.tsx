import type { Metadata } from "next";
import { BIG, Phone, SECTION, SitePage, StoreBadges, SUB, WRAP } from "@/components/SiteChrome";

// (#593) 기능 소개. 로그인 없이 열린다 (proxy.ts matcher 에 없음). 검색 사이트링크 후보라 sitemap 에 있다.
// (#597) 소개 페이지와 같은 틀(SiteChrome). 화면 사진은 소개 페이지와 같은 public/welcome 캡처

export const metadata: Metadata = {
  title: "기능 소개",
  description: "같이 쓰는 달력, 모두 비는 시간 찾기, 약속 투표, 기념일 D-day, AI 비서 볼까, 같이 채우는 할 일, 알림과 위젯까지 언제볼까 기능을 모았어요",
  alternates: { canonical: "/features" },
};

type Shot = { src: string; alt: string };
type Feature = { id: string; title: string; gray: string; body: string[]; shot?: Shot };

/** 화면 사진이 있는 큰 구역 */
const MAIN_FEATURES: Feature[] = [
  {
    id: "calendar",
    title: "같이 쓰는 달력",
    gray: "누가 언제 바쁜지 한눈에",
    body: [
      "팀을 만들고 초대 링크나 6자리 코드를 보내면 바로 같은 달력을 써요. 멤버마다 색이 달라 누가 넣은 일정인지 보여요.",
      "연인과 하나, 가족과 하나, 동아리와 하나. 혼자 쓰는 내 달력도 따로 있어요. 매주, 매달, 매년 반복 일정과 음력 날짜도 넣을 수 있어요.",
    ],
    shot: { src: "/welcome/calendar.webp", alt: "팀 달력 화면: 멤버별 색으로 표시된 일정" },
  },
  {
    id: "free-time",
    title: "모두 비는 시간 찾기",
    gray: "날짜별로 모아 보여 줘요",
    body: [
      "기간과 시간대, 최소 길이만 고르면 모든 멤버가 비는 시간이 나와요. 마음에 드는 시간을 누르면 그 시간으로 일정 만들기가 열려요.",
      "각자 다른 팀이나 개인 달력에 넣은 일정도 바쁜 시간으로 계산해요. 그 일정의 내용은 보이지 않아요.",
    ],
    shot: { src: "/welcome/free.webp", alt: "빈 시간 찾기 화면: 날짜별로 모두 비는 시간" },
  },
  {
    id: "poll",
    title: "약속 투표",
    gray: "후보만 올리면 정해져요",
    body: ["후보 시간 몇 개를 올리면 멤버들이 되는 시간에 투표해요. 정한 시간은 그대로 모두의 달력에 들어가요."],
    shot: { src: "/welcome/poll.webp", alt: "약속 투표 화면: 후보 시간과 가능한 사람" },
  },
  {
    id: "anniversary",
    title: "기념일 D-day",
    gray: "달력이 먼저 챙겨요",
    body: ["처음 만난 날을 넣으면 100일, 200일, 1주년을 알아서 표시해요. 생일처럼 매년 돌아오는 날, 시험처럼 그날만 있는 날도 넣고 D-day 로 봐요."],
    shot: { src: "/welcome/anniversary.webp", alt: "기념일 화면: 100일과 생일 D-day" },
  },
];

/** 글만 있는 작은 칸 */
const MORE_FEATURES: { id: string; title: string; body: string }[] = [
  {
    id: "assistant",
    title: "AI 비서 볼까",
    body: '"다음 주 금요일 7시 강남에서 저녁" 이라고 쓰면 일정을 대신 만들어요. "8시로 미뤄줘", "영화 일정 지워줘" 도 돼요.',
  },
  { id: "todos", title: "같이 채우는 할 일", body: "여행 준비물, 장보기 목록을 팀이 같이 적고 체크해요." },
  {
    id: "notify",
    title: "알림과 새 소식",
    body: "일정 전에 미리 알려 주고, 다른 멤버가 일정을 넣거나 바꾸면 알림과 새 소식으로 알려 줘요. 받을 알림은 내 정보 > 알림에서 골라요.",
  },
  {
    id: "app",
    title: "위젯과 휴대폰 캘린더",
    body: "홈 화면 위젯으로 오늘 일정을 보고, 휴대폰 캘린더에도 언제볼까 일정을 보이게 할 수 있어요(내 정보 > 휴대폰 캘린더).",
  },
  { id: "import", title: "다른 캘린더에서 옮기기", body: "구글, 애플, 네이버 캘린더에서 내보낸 .ics 파일로 일정을 한 번에 옮겨요." },
  { id: "devices", title: "웹, iPhone, Android", body: "어디서 로그인해도 같은 달력이에요. 카카오, Apple, 이메일로 시작하고 무료예요." },
];

/** 사진 구역: 넓은 화면에서 글과 휴대폰을 좌우로, 구역마다 방향을 바꾼다 */
function FeatureRow({ f, flip, band }: { f: Feature; flip: boolean; band: boolean }) {
  return (
    <section id={f.id} aria-labelledby={`${f.id}-title`} className={`scroll-mt-4 overflow-hidden py-[72px] min-[761px]:py-[104px] ${band ? "bg-surface" : ""}`}>
      <div
        className={`${WRAP} grid grid-cols-1 items-center gap-12 text-center min-[761px]:grid-cols-2 min-[761px]:gap-16 min-[761px]:text-left ${flip ? "min-[761px]:[&>*:first-child]:order-2" : ""}`}
      >
        <div>
          <h2 id={`${f.id}-title`} className={`${BIG} text-[clamp(34px,4vw,52px)]`}>
            {f.title}
            <br />
            <span className="text-ink-2">{f.gray}</span>
          </h2>
          {f.body.map((p) => (
            <p key={p} className="mt-5 text-[17px] leading-[1.7] text-soft min-[761px]:text-[18px]">
              {p}
            </p>
          ))}
        </div>
        {f.shot && <Phone src={f.shot.src} alt={f.shot.alt} className="mx-auto w-[260px] min-[761px]:w-[300px]" />}
      </div>
    </section>
  );
}

export default function FeaturesPage() {
  return (
    <SitePage current="/features">
      <section className="pb-6 pt-14 text-center min-[761px]:pt-20">
        <div className={WRAP}>
          <h1 className={`${BIG} text-[clamp(42px,5.6vw,72px)]`}>
            언제볼까로
            <br />
            <span className="text-ink-2">할 수 있는 것</span>
          </h1>
          <p className={SUB}>친구, 연인, 가족, 팀이 달력 하나를 같이 써요</p>
          <nav aria-label="기능 목록" className="mx-auto mt-9 flex max-w-[720px] flex-wrap justify-center gap-2">
            {[...MAIN_FEATURES, ...MORE_FEATURES].map((f) => (
              <a
                key={f.id}
                href={`#${f.id}`}
                className="rounded-full bg-surface px-4 py-2 text-[14px] font-semibold text-soft no-underline hover:text-ink min-[761px]:text-[15px]"
              >
                {f.title}
              </a>
            ))}
          </nav>
        </div>
      </section>

      {MAIN_FEATURES.map((f, i) => (
        <FeatureRow key={f.id} f={f} flip={i % 2 === 1} band={i % 2 === 0} />
      ))}

      <section aria-labelledby="more-title" className={SECTION}>
        <div className={WRAP}>
          <h2 id="more-title" className={`${BIG} text-[clamp(34px,4vw,52px)]`}>
            그리고 더
          </h2>
          <ul className="mt-12 grid grid-cols-1 gap-4 text-left min-[601px]:grid-cols-2 min-[961px]:grid-cols-3">
            {MORE_FEATURES.map((f) => (
              <li key={f.id} id={f.id} className="scroll-mt-4 rounded-[24px] bg-surface p-7">
                <h3 className="text-[20px] font-bold tracking-[-0.03em]">{f.title}</h3>
                <p className="mt-3 text-[16px] leading-[1.7] text-soft">{f.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${SECTION} bg-ink text-surface`}>
        <div className={WRAP}>
          <h2 className={`${BIG} text-[clamp(40px,6.4vw,72px)]`}>
            언제 볼까?
            <br />
            <span className="text-ink-2">이제 달력에서 정해요</span>
          </h2>
          <StoreBadges align="center" dark />
        </div>
      </section>
    </SitePage>
  );
}
