// (#597) 소개 페이지(app/welcome/page.tsx)의 공용 틀. 기능 소개(/features), 자주 묻는 질문(/faq)이 같은 머리줄, 바닥글, 글꼴 크기, 휴대폰 틀을 쓴다.
// 색은 서비스 토큰(D-57), 글꼴은 루트 layout 의 Pretendard
import Link from "next/link";
import { Symbol } from "@/components/Logo";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/app-open";
import { SUPPORT_EMAIL } from "@/lib/support";

/** (#593) 공개 안내 화면. 머리줄(넓은 화면)과 바닥글에 늘 둔다: 검색 엔진이 사이트 구조를 읽는 링크라 사이트링크 후보가 된다 */
export const SITE_NAV = [
  { href: "/features", label: "기능 소개" },
  { href: "/faq", label: "자주 묻는 질문" },
  { href: "/notices", label: "공지사항" },
  { href: "/support", label: "고객 지원" },
] as const;

export const WRAP = "mx-auto w-full max-w-[1100px] px-[max(20px,env(safe-area-inset-left))]";
export const SECTION = "py-[84px] text-center min-[761px]:py-[120px]";
export const BIG = "font-extrabold leading-[1.18] tracking-[-0.05em]";
export const SUB = "mt-5 text-[clamp(19px,2.2vw,24px)] leading-normal text-soft";

/** 휴대폰 틀 안에 실제 화면 캡처. 상태 바는 그림으로 그린다 */
export function Phone({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <div
      className={`relative max-w-[78vw] rounded-[52px] bg-[#111214] p-[9px] shadow-[inset_0_0_0_1.5px_#3a3b40,0_40px_80px_-30px_rgba(25,31,40,0.45)] ${className}`}
    >
      <div className="relative flex aspect-[390/844] flex-col overflow-hidden rounded-[44px] bg-[#f4f3f1]">
        <div
          aria-hidden="true"
          className="relative flex h-[12%] flex-none items-center justify-between pl-[11%] pr-[9%] text-[12px] font-semibold leading-none text-[#111] min-[761px]:text-[14px]"
        >
          <span>9:41</span>
          <i className="absolute left-1/2 top-[22%] h-[34%] w-[30%] -translate-x-1/2 rounded-full bg-black" />
          <span className="flex items-end gap-0.5">
            <b className="h-[5px] w-[3px] rounded-[1px] bg-[#111]" />
            <b className="h-[7px] w-[3px] rounded-[1px] bg-[#111]" />
            <b className="h-[9px] w-[3px] rounded-[1px] bg-[#111]" />
            <em className="ml-[5px] h-[10px] w-[22px] rounded-[3px] border-[1.5px] border-[#111] bg-[#111] shadow-[inset_0_0_0_1.5px_#f4f3f1]" />
          </span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- public 의 고정 캡처, 크기 변환 불필요 */}
        <img src={src} alt={alt} width={780} height={1688} className="min-h-0 w-full flex-1 object-cover object-top" />
      </div>
    </div>
  );
}

const BADGE =
  "inline-flex h-14 items-center gap-2 rounded-md px-2.5 text-left no-underline max-[600px]:flex-[1_1_calc(50%-5px)] min-[601px]:gap-2.5 min-[601px]:pl-3 min-[601px]:pr-4";

/** 웹으로 시작 + 스토어 두 개. 스토어 버튼은 각 스토어 배지처럼 검은 바탕 */
export function StoreBadges({ align, dark = false }: { align: "start" | "center"; dark?: boolean }) {
  const store = `${BADGE} bg-black text-white ${dark ? "shadow-[inset_0_0_0_1px_#5f5f66]" : "shadow-[inset_0_0_0_1px_#a6a6a6]"}`;
  const label = "flex flex-col leading-[1.1]";
  const small = "text-[11px] font-medium tracking-[0.01em]";
  const storeName = "mt-px text-[18px] font-semibold tracking-[-0.02em] min-[601px]:text-[21px]";
  return (
    <div className={`mt-9 flex flex-wrap gap-2.5 ${align === "start" ? "justify-center min-[761px]:justify-start" : "justify-center"}`}>
      <Link href="/login" className={`${BADGE} bg-btn text-on-btn max-[600px]:basis-full max-[600px]:justify-center`}>
        <svg
          className="size-6 flex-none min-[601px]:size-7"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
        </svg>
        <span className={label}>
          <small className={small}>브라우저에서 바로</small>
          <b className="mt-px text-[18px] font-bold tracking-[-0.02em] min-[601px]:text-[19px]">웹으로 시작</b>
        </span>
      </Link>
      <a href={APP_STORE_URL} className={store}>
        <svg className="size-6 flex-none min-[601px]:size-7" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
        </svg>
        <span className={label}>
          <small className={small}>Download on the</small>
          <b className={storeName}>App Store</b>
        </span>
      </a>
      <a href={PLAY_STORE_URL} className={store}>
        <svg className="size-6 flex-none min-[601px]:size-7" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#00A0FF" d="M3.6 2.3 13 12l-9.4 9.7c-.3-.2-.5-.6-.5-1.1V3.4c0-.5.2-.9.5-1.1z" />
          <path fill="#00D95F" d="M3.6 2.3c.4-.3 1-.3 1.6 0l11 6.3L13 12z" />
          <path fill="#FFCE00" d="M16.2 8.6l3.6 2.1c1 .6 1 2 0 2.6l-3.6 2.1L13 12z" />
          <path fill="#FF3A44" d="M13 12l3.2 3.4-11 6.3c-.6.3-1.2.3-1.6 0z" />
        </svg>
        <span className={label}>
          <small className={small}>GET IT ON</small>
          <b className={storeName}>Google Play</b>
        </span>
      </a>
    </div>
  );
}

/** 머리줄: 로고(맨 / 로), 넓은 화면(761 이상)에서 안내 링크, 로그인. current 는 지금 화면 주소 (굵게, aria-current) */
export function SiteHeader({ current }: { current?: string }) {
  return (
    <div className={WRAP}>
      <header className="flex items-center gap-[9px] py-4">
        <Link href="/" className="flex items-center gap-[9px] text-ink no-underline" aria-label="언제볼까 홈">
          <Symbol size={30} />
          <span className="text-[17px] font-extrabold tracking-[-0.02em]">언제볼까</span>
        </Link>
        <nav aria-label="사이트" className="ml-auto flex items-center gap-5 max-[760px]:hidden">
          {SITE_NAV.slice(0, 3).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={current === item.href ? "page" : undefined}
              className={`text-[15px] font-semibold no-underline hover:text-ink ${current === item.href ? "text-ink" : "text-soft"}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <Link href="/login" className="ml-auto text-[15px] font-semibold text-soft no-underline min-[761px]:ml-5">
          로그인
        </Link>
      </header>
    </div>
  );
}

/** 바닥글: 안내 화면 링크, 약관류, 문의, 웹과 스토어 */
export function SiteFooter() {
  return (
    <footer className="bg-surface pb-12 pt-11 text-[14px] text-soft">
      <div className={WRAP}>
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-2.5">
            <Symbol size={30} />
            <span className="flex flex-col leading-[1.3]">
              <b className="text-[16px] text-ink">언제볼까</b>
              <small className="text-[13px] text-ink-2">같이 쓰는 달력</small>
            </span>
          </div>
          <nav className="flex flex-wrap gap-x-[22px] gap-y-2" aria-label="바닥글">
            {SITE_NAV.map((item) => (
              <Link key={item.href} href={item.href} className="no-underline hover:text-ink">
                {item.label}
              </Link>
            ))}
            <Link href="/terms" className="no-underline hover:text-ink">
              이용약관
            </Link>
            <Link href="/privacy" className="font-bold text-ink no-underline">
              개인정보처리방침
            </Link>
            <Link href="/policy" className="no-underline hover:text-ink">
              운영정책
            </Link>
          </nav>
        </div>
        <div className="mt-7 flex flex-wrap justify-between gap-2.5 border-t border-line pt-5 text-[13px] text-ink-2">
          <span>
            문의 {SUPPORT_EMAIL}
            <br />© 2026 언제볼까
          </span>
          <span className="flex gap-4">
            <Link href="/login" className="no-underline hover:text-ink">
              웹
            </Link>
            <a href={APP_STORE_URL} className="no-underline hover:text-ink">
              iPhone
            </a>
            <a href={PLAY_STORE_URL} className="no-underline hover:text-ink">
              Android
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}

/** (#597) 소개 페이지와 같은 틀(바탕, 머리줄, 바닥글)로 감싼다. 기능 소개, 자주 묻는 질문이 쓴다 */
export function SitePage({ current, children }: { current?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-paper text-ink [word-break:keep-all]">
      <SiteHeader current={current} />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}
