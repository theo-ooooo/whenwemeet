import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, legalCardClass } from "@/components/LegalPage";
import { SUPPORT_EMAIL, supportMailto } from "@/lib/support";

// 스토어 지원 URL 과 계정 삭제 안내 URL(#delete-account). 로그인 없이 열린다 (proxy.ts matcher 에 없음, #148)
export const metadata: Metadata = {
  title: "고객 지원",
  description: "언제볼까 문의하기: 문의 이메일, TimeTree 에서 옮기기, 계정 삭제(회원 탈퇴) 방법",
};

export default function SupportPage() {
  return (
    <LegalPage title="고객 지원" card={false}>
      <section aria-labelledby="contact" className={legalCardClass}>
        <h2 id="contact">문의</h2>
        <p>궁금한 점이나 불편한 점은 이메일로 보내 주세요.</p>
        <a
          href={supportMailto("문의")}
          className="mt-3 flex h-11 items-center justify-center rounded-md bg-btn px-5 text-[13.5px] font-bold text-on-btn hover:brightness-95"
        >
          {SUPPORT_EMAIL}
        </a>
        <p>
          개인이 운영하는 서비스라 답장까지 며칠 걸릴 수 있어요. 쓰고 있는 기기(iPhone, Android, PC)와 어떤 화면에서 생긴 일인지 함께 적어 주시면 더 빨리 확인할
          수 있어요.
        </p>
      </section>

      {/* (#593) 자주 묻는 질문은 /faq 로 옮겼다 (검색 사이트링크 후보, FAQPage 구조화 데이터). 옛 /support#faq 주소는 이 카드에 닿는다 */}
      <section id="faq" aria-labelledby="faq-title" className={`scroll-mt-4 ${legalCardClass}`}>
        <h2 id="faq-title">자주 묻는 질문</h2>
        <p>초대, 빈 시간, 로그인, 일정 옮기기, 탈퇴처럼 자주 받는 질문과 답을 모아 두었어요.</p>
        <Link
          href="/faq"
          className="mt-3 flex h-11 items-center justify-center rounded-md border border-line px-5 text-[13.5px] font-bold text-ink no-underline hover:bg-surface"
        >
          자주 묻는 질문 보기
        </Link>
      </section>

      <section id="timetree" aria-labelledby="timetree-title" className={`scroll-mt-4 ${legalCardClass}`}>
        <h2 id="timetree-title">TimeTree 에서 옮기기</h2>
        <p>
          TimeTree 는 일정을 내보내는 공식 방법이 없어요. 공개 API 는 2023년 12월에 끝났고, TimeTree 고객센터도 일정을 내보낼 수 없다고 안내해요. 일정이 많지
          않다면 언제볼까에 직접 옮겨 적는 방법이 가장 안전해요.
        </p>
        <p>
          개인이 만든 비공식 도구{" "}
          <a
            href="https://pypi.org/project/timetree-exporter/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-ink underline underline-offset-2"
          >
            timetree-exporter
          </a>{" "}
          로 .ics 파일을 만들 수도 있어요. 이 도구는 내 컴퓨터에서 직접 실행하며 TimeTree 이메일과 비밀번호를 도구에 입력해야 해요. 언제볼까와 관계없는 도구이고
          TimeTree 화면이 바뀌면 동작하지 않을 수 있으니 본인 판단으로 써 주세요. 언제볼까는 TimeTree 계정 정보를 묻거나 받지 않아요.
        </p>
        <p>
          만든 .ics 파일은 <b>팀 설정</b> 의 <b>일정 가져오기</b> 에서 넣을 수 있어요.
        </p>
      </section>

      <section id="delete-account" aria-labelledby="delete-account-title" className={`scroll-mt-4 ${legalCardClass}`}>
        <h2 id="delete-account-title">계정 삭제 (회원 탈퇴)</h2>
        <p>앱과 웹 어디서든 같은 방법으로 탈퇴할 수 있어요. 탈퇴는 되돌릴 수 없어요.</p>
        <ol>
          <li>
            로그인한 뒤 <b>내 정보</b> 로 가요 (화면의 내 프로필 사진을 누르면 열려요)
          </li>
          <li>
            화면 맨 아래 <b>회원 탈퇴</b> 를 눌러요
          </li>
          <li>
            칸에 <b>탈퇴</b> 라고 입력하고 <b>회원 탈퇴</b> 버튼을 눌러요
          </li>
        </ol>
        <p>
          로그인할 수 없다면{" "}
          <a href={supportMailto("계정 삭제 요청")} className="font-semibold text-ink underline underline-offset-2">
            {SUPPORT_EMAIL}
          </a>{" "}
          로 가입한 방법(카카오, Apple 또는 이메일)과 닉네임을 적어 보내 주세요. 본인인지 확인한 뒤 대신 삭제해 드려요.
        </p>

        <h3>바로 삭제되는 정보</h3>
        <ul>
          <li>계정과 닉네임</li>
          <li>카카오, Apple 계정 연결. 카카오는 연결을 끊고, Apple 은 로그인 때 받은 토큰을 폐기(revoke)해요</li>
          <li>이메일로 가입했다면 이메일 주소와 로그인 메일 기록</li>
          <li>올린 프로필 사진 파일</li>
          <li>개인 달력과 그 안의 일정, 기념일</li>
          <li>팀 멤버 자격과 팀마다 정한 표시 이름, 색</li>
          <li>나 혼자 남아 있던 팀은 팀과 그 일정 전체</li>
        </ul>

        <h3>남는 정보</h3>
        <ul>
          <li>
            다른 멤버가 있는 팀에 내가 만든 일정과 기념일은 팀의 것이라 남아요. 만든 사람은 &quot;탈퇴한 멤버&quot; 로 표시되고, 내 계정과는 더 이상 연결되지
            않아요
          </li>
          <li>그 팀의 새 소식에 남은 변경 기록도 &quot;탈퇴한 멤버&quot; 로 표시돼요</li>
        </ul>
        <p>팀에 남기고 싶지 않은 일정은 탈퇴하기 전에 직접 지워 주세요.</p>
        <p>카카오나 Apple 연결을 끊는 데 실패하면 아무것도 지우지 않고 탈퇴를 멈춰요. 잠시 후 다시 시도해 주세요.</p>
      </section>

      <p className="t-sub px-1 pt-2">
        개인정보를 어떻게 다루는지는{" "}
        <Link href="/privacy" className="underline underline-offset-2">
          개인정보처리방침
        </Link>
        에 있어요.
      </p>
    </LegalPage>
  );
}
