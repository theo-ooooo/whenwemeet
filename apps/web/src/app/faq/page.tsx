import type { Metadata } from "next";
import Link from "next/link";
import { IconChevronDown } from "@/components/icons";
import { LegalPage, legalCardClass } from "@/components/LegalPage";
import { FAQ_ITEMS, faqJsonLd, splitBold } from "@/lib/faq";
import { SUPPORT_EMAIL, supportMailto } from "@/lib/support";

// (#593) 자주 묻는 질문. 로그인 없이 열린다 (proxy.ts matcher 에 없음). 검색 사이트링크 후보라 sitemap 에 있고, 글은 lib/faq.ts
export const metadata: Metadata = {
  title: "자주 묻는 질문",
  description: "언제볼까(같이 쓰는 달력) 사용법: 무료인지, 어떤 기기에서 쓰는지, 로그인, 친구 초대, 빈 시간 찾기, 일정 옮기기, 탈퇴",
  alternates: { canonical: "/faq" },
};

function Paragraph({ text }: { text: string }) {
  return <p>{splitBold(text).map((part, i) => (part.bold ? <b key={i}>{part.text}</b> : <span key={i}>{part.text}</span>))}</p>;
}

export default function FaqPage() {
  return (
    <LegalPage title="자주 묻는 질문" card={false}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()) }} />
      <section aria-label="자주 묻는 질문 목록" className={legalCardClass}>
        {FAQ_ITEMS.map(({ q, a, link }, i) => (
          <details key={q} className={`group ${i === 0 ? "" : "border-t border-line"}`} open={i === 0}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 py-2.5 text-[14px] font-semibold leading-5 [&::-webkit-details-marker]:hidden">
              <h2 className="!mt-0 min-w-0 flex-1 !text-[14px] !font-semibold">{q}</h2>
              <IconChevronDown size={16} className="shrink-0 text-ink-2 transition-transform group-open:rotate-180" />
            </summary>
            <div className="pb-3 [&_p:first-child]:mt-0">
              {a.map((p) => (
                <Paragraph key={p} text={p} />
              ))}
              {link && (
                <p>
                  <Link href={link.href} className="font-semibold text-ink underline underline-offset-2">
                    {link.label}
                  </Link>
                </p>
              )}
            </div>
          </details>
        ))}
      </section>

      <section aria-labelledby="faq-contact" className={legalCardClass}>
        <h2 id="faq-contact">찾는 답이 없나요?</h2>
        <p>
          <a href={supportMailto("문의")} className="font-semibold text-ink underline underline-offset-2">
            {SUPPORT_EMAIL}
          </a>{" "}
          로 보내 주세요. 문의 방법은{" "}
          <Link href="/support" className="font-semibold text-ink underline underline-offset-2">
            고객 지원
          </Link>
          에 있어요.
        </p>
      </section>
    </LegalPage>
  );
}
