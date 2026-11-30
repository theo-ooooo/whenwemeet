import type { Metadata } from "next";
import Link from "next/link";
import { IconChevronDown } from "@/components/icons";
import { BIG, SECTION, SitePage, SUB, WRAP } from "@/components/SiteChrome";
import { FAQ_ITEMS, faqJsonLd, splitBold } from "@/lib/faq";
import { SUPPORT_EMAIL, supportMailto } from "@/lib/support";

// (#593) 자주 묻는 질문. 로그인 없이 열린다 (proxy.ts matcher 에 없음). 검색 사이트링크 후보라 sitemap 에 있고, 글은 lib/faq.ts
// (#597) 소개 페이지와 같은 틀(SiteChrome)
export const metadata: Metadata = {
  title: "자주 묻는 질문",
  description: "언제볼까(같이 쓰는 달력) 사용법: 무료인지, 어떤 기기에서 쓰는지, 로그인, 친구 초대, 빈 시간 찾기, 일정 옮기기, 탈퇴",
  alternates: { canonical: "/faq" },
};

function Paragraph({ text }: { text: string }) {
  return (
    <p className="mt-3 text-[16px] leading-[1.75] text-soft first:mt-0 min-[761px]:text-[17px]">
      {splitBold(text).map((part, i) =>
        part.bold ? (
          <b key={i} className="font-semibold text-ink">
            {part.text}
          </b>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </p>
  );
}

export default function FaqPage() {
  return (
    <SitePage current="/faq">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()) }} />
      <section className="pb-4 pt-14 text-center min-[761px]:pt-20">
        <div className={WRAP}>
          <h1 className={`${BIG} text-[clamp(42px,5.6vw,72px)]`}>자주 묻는 질문</h1>
          <p className={SUB}>궁금한 걸 먼저 찾아보세요</p>
        </div>
      </section>

      <section aria-label="질문 목록" className="pb-[84px] pt-10 min-[761px]:pb-[120px]">
        {/* WRAP 의 max-w 와 겹치지 않게 안쪽 칸으로 폭을 줄인다 */}
        <div className={WRAP}>
          <div className="mx-auto max-w-[800px]">
            {FAQ_ITEMS.map(({ q, a, link }, i) => (
              <details key={q} className="group border-b border-line" open={i === 0}>
                <summary className="flex min-h-[72px] cursor-pointer list-none items-center gap-4 py-5 [&::-webkit-details-marker]:hidden">
                  <h2 className="min-w-0 flex-1 text-[18px] font-bold leading-[1.4] tracking-[-0.03em] min-[761px]:text-[21px]">{q}</h2>
                  <IconChevronDown size={22} className="shrink-0 text-ink-2 transition-transform group-open:rotate-180" />
                </summary>
                <div className="pb-7 pr-10">
                  {a.map((p) => (
                    <Paragraph key={p} text={p} />
                  ))}
                  {link && (
                    <Link href={link.href} className="mt-4 inline-block text-[15px] font-semibold text-ink underline underline-offset-4">
                      {link.label}
                    </Link>
                  )}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className={`${SECTION} bg-surface`}>
        <div className={WRAP}>
          <h2 className={`${BIG} text-[clamp(34px,4.4vw,56px)]`}>
            찾는 답이 없나요?
            <br />
            <span className="text-ink-2">편하게 물어보세요</span>
          </h2>
          <p className={SUB}>하나하나 읽고 답장해요</p>
          <a
            href={supportMailto("문의")}
            className="mt-9 inline-flex h-14 items-center justify-center rounded-md bg-btn px-7 text-[17px] font-bold text-on-btn no-underline hover:brightness-95"
          >
            {SUPPORT_EMAIL}
          </a>
          <p className="mt-5 text-[14px] text-ink-2">
            계정 삭제와 TimeTree 에서 옮기기는{" "}
            <Link href="/support" className="font-semibold text-soft underline underline-offset-2">
              고객 지원
            </Link>
            에 있어요
          </p>
        </div>
      </section>
    </SitePage>
  );
}
