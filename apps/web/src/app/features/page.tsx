import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, legalCardClass } from "@/components/LegalPage";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/app-open";

// (#593) 기능 소개. 로그인 없이 열린다 (proxy.ts matcher 에 없음). 검색 사이트링크 후보라 sitemap 에 있다.
// 소개 페이지(/welcome)가 첫인상이라면 이 화면은 기능마다 무엇을 하는지 글로 정리한다. 화면 사진은 소개 페이지와 같은 public/welcome 캡처

export const metadata: Metadata = {
  title: "기능 소개",
  description: "같이 쓰는 달력, 모두 비는 시간 찾기, 약속 투표, 기념일 D-day, AI 비서 볼까, 같이 채우는 할 일, 알림과 위젯까지 언제볼까 기능을 모았어요",
  alternates: { canonical: "/features" },
};

type Feature = { id: string; title: string; body: string[]; shot?: { src: string; alt: string } };

const FEATURES: Feature[] = [
  {
    id: "calendar",
    title: "같이 쓰는 달력",
    body: [
      "팀을 만들고 초대 링크나 6자리 코드를 보내면 바로 같은 달력을 써요. 멤버마다 색이 달라 누가 넣은 일정인지 한눈에 보여요.",
      "한 사람이 여러 팀에 들어갈 수 있어요. 연인과 하나, 가족과 하나, 동아리와 하나. 혼자 쓰는 내 달력도 따로 있어요. 매주, 매달, 매년 반복 일정과 음력 날짜도 넣을 수 있어요.",
    ],
    shot: { src: "/welcome/calendar.webp", alt: "팀 달력 화면: 멤버별 색으로 표시된 일정" },
  },
  {
    id: "free-time",
    title: "모두 비는 시간 찾기",
    body: [
      "이번 주, 다음 주 또는 원하는 기간과 시간대, 최소 길이를 고르면 모든 멤버가 비는 시간을 날짜별로 보여 줘요. 마음에 드는 시간을 누르면 그 시간으로 일정 만들기가 열려요.",
      "각자 다른 팀이나 개인 달력에 넣은 일정도 바쁜 시간으로 계산해요. 그 일정의 내용은 보이지 않아요.",
    ],
    shot: { src: "/welcome/free.webp", alt: "빈 시간 찾기 화면: 날짜별로 모두 비는 시간" },
  },
  {
    id: "poll",
    title: "약속 투표",
    body: ["후보 시간 몇 개를 올리면 멤버들이 되는 시간에 투표해요. 정한 시간은 그대로 모두의 달력에 들어가요. 단톡방 투표보다 깔끔해요."],
    shot: { src: "/welcome/poll.webp", alt: "약속 투표 화면: 후보 시간과 가능한 사람" },
  },
  {
    id: "anniversary",
    title: "기념일 D-day",
    body: [
      "처음 만난 날을 넣으면 100일, 200일, 1주년을 달력에 알아서 표시해요. 생일처럼 매년 돌아오는 날, 시험처럼 그날만 있는 날도 넣을 수 있고, 다가오는 기념일은 D-day 로 보여요.",
    ],
    shot: { src: "/welcome/anniversary.webp", alt: "기념일 화면: 100일과 생일 D-day" },
  },
  {
    id: "assistant",
    title: "AI 비서 볼까",
    body: [
      '"다음 주 금요일 7시 강남에서 저녁" 이라고 쓰면 일정을 대신 만들어 줘요. "저녁 약속 8시로 미뤄줘", "영화 일정 지워줘" 처럼 고치고 지우는 것도 돼요.',
    ],
  },
  {
    id: "todos",
    title: "같이 채우는 할 일",
    body: ["여행 준비물, 장보기 목록을 팀이 같이 적고 체크해요."],
  },
  {
    id: "notify",
    title: "알림과 새 소식",
    body: ["일정 전에 미리 알려 주고, 다른 멤버가 일정을 넣거나 바꾸면 알림과 앱 안 새 소식으로 알려 줘요. 받고 싶은 알림은 내 정보 > 알림에서 골라요."],
  },
  {
    id: "app",
    title: "앱에서 더 편하게",
    body: [
      "홈 화면 위젯으로 앱을 열지 않아도 오늘 일정을 봐요. 휴대폰 캘린더에도 언제볼까 일정을 보이게 할 수 있어요(내 정보 > 휴대폰 캘린더).",
      "카카오톡으로 받은 초대 링크를 누르면 앱이 열리고 바로 팀에 합류해요.",
    ],
  },
  {
    id: "import",
    title: "다른 캘린더에서 옮기기",
    body: ["구글, 애플, 네이버 캘린더에서 내보낸 .ics 파일로 일정을 한 번에 옮겨요. 팀 설정 > 일정 가져오기에서 해요."],
  },
];

export default function FeaturesPage() {
  return (
    <LegalPage title="기능 소개" card={false}>
      <section className={legalCardClass} aria-label="요약">
        <p className="!mt-0">
          언제볼까는 친구, 연인, 가족, 팀이 달력 하나를 같이 쓰는 무료 일정 서비스예요. 웹, iPhone, Android 에서 같은 계정으로 쓰고, 카카오, Apple, 이메일로
          시작해요.
        </p>
        <nav aria-label="기능 목록" className="mt-3 flex flex-wrap gap-1.5">
          {FEATURES.map((f) => (
            <a
              key={f.id}
              href={`#${f.id}`}
              className="rounded-full border border-line px-3 py-1 text-[13px] font-semibold text-soft no-underline hover:text-ink"
            >
              {f.title}
            </a>
          ))}
        </nav>
      </section>

      {FEATURES.map((f) => (
        <section key={f.id} id={f.id} aria-labelledby={`${f.id}-title`} className={`scroll-mt-4 ${legalCardClass}`}>
          <h2 id={`${f.id}-title`}>{f.title}</h2>
          {f.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {f.shot && (
            // eslint-disable-next-line @next/next/no-img-element -- public 의 고정 캡처, 크기 변환 불필요
            <img
              src={f.shot.src}
              alt={f.shot.alt}
              width={780}
              height={1688}
              loading="lazy"
              className="mx-auto mt-4 block h-auto w-[200px] rounded-[20px] shadow-[0_12px_32px_-16px_rgba(25,31,40,0.35)]"
            />
          )}
        </section>
      ))}

      <section aria-labelledby="start" className={legalCardClass}>
        <h2 id="start">시작하기</h2>
        <p>
          브라우저에서{" "}
          <Link href="/login" className="font-semibold text-ink underline underline-offset-2">
            웹으로 시작
          </Link>
          하거나 앱을 설치해요:{" "}
          <a href={APP_STORE_URL} className="font-semibold text-ink underline underline-offset-2">
            App Store
          </a>
          ,{" "}
          <a href={PLAY_STORE_URL} className="font-semibold text-ink underline underline-offset-2">
            Google Play
          </a>
          . 궁금한 점은{" "}
          <Link href="/faq" className="font-semibold text-ink underline underline-offset-2">
            자주 묻는 질문
          </Link>
          에 있어요.
        </p>
      </section>
    </LegalPage>
  );
}
