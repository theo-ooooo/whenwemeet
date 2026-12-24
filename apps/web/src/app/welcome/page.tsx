import type { Metadata } from "next";
import { FunnelProbe } from "@/components/FunnelProbe";
import { BIG, Phone, SECTION, SiteFooter, SiteHeader, StoreBadges, SUB, WRAP } from "@/components/SiteChrome";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/app-open";
import { SITE_OG_IMAGE, SITE_TITLE, SITE_URL } from "@/lib/site";

// (#407) 소개 페이지. 로그인 안 한 웹 방문자가 맨 / 에서 여기로 온다 (app/route.ts, lib/welcome.ts). 로그인 없이 열린다 (proxy.ts matcher 에 없음)
// 시안 A(소개 첫 화면 + 사진 띠 + 기능 3구역 + 초대 링크 + 마무리). 색은 서비스 토큰(D-57), 글꼴은 루트 layout 의 Pretendard
// 화면 사진은 실제 서비스 캡처(데모 데이터, public/welcome), 사진 띠는 Unsplash 무료 라이선스 (images.unsplash.com/photo-1621359650222-1671b8009383)

const DESCRIPTION = "친구랑 여행 날짜도, 연인이랑 100일도, 가족이랑 병원 일정도. 같이 쓰는 달력이 모두 비는 시간을 찾아줘요";

export const metadata: Metadata = {
  title: { absolute: SITE_TITLE },
  description: DESCRIPTION,
  // (#413) 로그인 안 한 방문자는 맨 / 에서 이 화면을 본다(proxy rewrite). 검색에는 / 로 올린다
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "언제볼까",
    url: "/",
    title: SITE_TITLE,
    description: "다들 언제 돼? 이 질문, 이제 언제볼까가 대답해요",
    images: [SITE_OG_IMAGE],
  },
};

/** (#413) 검색 결과 구조화 데이터: 웹 앱 하나, 무료, 웹과 iOS, Android.
 *  (#593) WebSite 는 구글이 검색 결과 맨 위 사이트 이름을 정할 때 본다. 같은 이름의 다른 서비스와 구분되게 "같이 쓰는 달력" 을 함께 둔다 */
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "언제볼까",
      alternateName: [SITE_TITLE, "whenwemeet"],
      url: `${SITE_URL}/`,
      inLanguage: "ko",
    },
    {
      "@type": "WebApplication",
      name: "언제볼까",
      alternateName: "whenwemeet",
      url: SITE_URL,
      description: DESCRIPTION,
      applicationCategory: "LifestyleApplication",
      operatingSystem: "Web, iOS, Android",
      inLanguage: "ko",
      offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" },
      sameAs: [APP_STORE_URL, PLAY_STORE_URL],
    },
  ],
};

/** 기능 구역: 글은 가운데 위, 휴대폰은 아래에서 올라오고 구역 끝에서 잘린다 */
function Feature({ title, gray, sub, shot, alt, band = false }: { title: string; gray: string; sub: string; shot: string; alt: string; band?: boolean }) {
  return (
    <section className={`overflow-hidden pt-[84px] text-center min-[761px]:pt-[120px] ${band ? "bg-surface" : ""}`}>
      <div className={`${WRAP} flex flex-col items-center gap-14`}>
        <div>
          <h2 className={`${BIG} text-[clamp(36px,4.4vw,56px)]`}>
            {title}
            <br />
            <span className="text-ink-2">{gray}</span>
          </h2>
          <p className={SUB}>{sub}</p>
        </div>
        <Phone src={shot} alt={alt} className="-mb-[170px] w-[280px] min-[601px]:-mb-[200px] min-[601px]:w-[320px]" />
      </div>
    </section>
  );
}

export default function WelcomePage() {
  return (
    // (#585) 열람과 [로그인] 링크 누름만 브라우저에서 센다. 페이지는 정적 그대로
    <FunnelProbe source="WELCOME" loginSelector='a[href="/login"]'>
      <div className="min-h-dvh bg-paper text-ink [word-break:keep-all]">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
        <SiteHeader />
        <main>
          <section className="pt-10 text-center min-[761px]:pb-24 min-[761px]:pt-12">
            <div
              className={`${WRAP} grid grid-cols-1 items-center gap-9 min-[761px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] min-[761px]:gap-12 min-[761px]:text-left`}
            >
              <div>
                <h1 className={`${BIG} text-[clamp(48px,6.4vw,84px)]`}>다들 언제 돼?</h1>
                <p className={SUB}>이 질문, 이제 언제볼까가 대답해요</p>
                <StoreBadges align="start" />
              </div>
              <Phone src="/welcome/calendar.webp" alt="팀 달력 화면: 멤버별 색으로 표시된 11월 일정과 진행 중인 투표" className="mx-auto w-[300px]" />
            </div>
          </section>

          <section className="relative h-[460px] overflow-hidden min-[761px]:h-[clamp(380px,52vw,640px)]">
            {/* eslint-disable-next-line @next/next/no-img-element -- public 의 고정 사진 */}
            <img
              src="/welcome/friends.webp"
              alt="바다를 바라보는 친구 세 명의 뒷모습"
              width={1000}
              height={1500}
              className="absolute inset-0 size-full object-cover object-[50%_40%]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.55),transparent_60%)]" />
            <div className={`${WRAP} relative flex h-full items-end py-12`}>
              <p className="text-[clamp(28px,4.4vw,52px)] font-extrabold leading-[1.25] tracking-[-0.04em] text-white">
                친구랑 여행 날짜도,
                <br />
                연인이랑 100일도,
                <br />
                가족이랑 병원 일정도
              </p>
            </div>
          </section>

          <Feature
            title="각자 일정만 적으면"
            gray="모두 되는 시간이 보여요"
            sub="기간과 시간대만 고르면 날짜별로 모아 보여 줘요"
            shot="/welcome/free.webp"
            alt="빈 시간 찾기 화면: 날짜별로 둘 모두 비는 시간 막대와 시간 버튼"
          />
          <Feature
            band
            title="후보만 올리면"
            gray="투표로 정해져요"
            sub="정한 시간은 그대로 모두의 달력에 들어가요"
            shot="/welcome/poll.webp"
            alt="약속 투표 화면: 후보 시간 세 개와 가능한 사람, 이 시간으로 정하기 버튼"
          />
          <Feature
            title="100일도 생일도"
            gray="달력이 먼저 챙겨요"
            sub="처음 만난 날 하나만 적어 두세요"
            shot="/welcome/anniversary.webp"
            alt="기념일 화면: 오늘 처음 만난 날 100일, 하늘 생일 D-3"
          />

          <section className={`${SECTION} bg-surface`}>
            <div className={WRAP}>
              <h2 className={`${BIG} text-[clamp(40px,6.4vw,72px)]`}>
                앱이 없어도
                <br />
                <span className="text-ink-2">링크 하나로 함께해요</span>
              </h2>
              <p className={SUB}>카카오톡으로 초대 링크를 보내면 이 카드가 가요</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- public 의 고정 캡처 */}
              <img
                src="/welcome/invite-preview.webp"
                alt="카카오톡으로 보내는 초대 미리보기 이미지: 우리 가족 팀에 초대받았어요"
                width={1200}
                height={630}
                className="mx-auto mt-14 block h-auto w-[min(640px,100%)] rounded-[24px] bg-[#f4f3f1] shadow-[0_18px_48px_-20px_rgba(25,31,40,0.35)]"
              />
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
              <p className="mt-[18px] text-[14px] text-ink-2">카카오, Apple, 이메일로 시작해요. 어디서 시작해도 같은 달력이에요.</p>
            </div>
          </section>
        </main>
        <SiteFooter />
      </div>
    </FunnelProbe>
  );
}
