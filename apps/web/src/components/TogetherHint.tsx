"use client";
// 같이 쓰기 입구 (#172): 혼자인 팀은 '초대하기', 개인 달력만 있는 사용자는 '팀 만들기 / 초대 코드 입력'.
// 달력 위 정보 카드의 첫 줄(아이콘 16 + 13/500 + --acc-ink 링크). 닫으면 이 브라우저에서 다시 안 보인다
// (#586) 일정 3개나 기념일을 넣은 혼자인 사람(me.inviteNudge SHOW)에게는 같은 자리에서 "같이 볼 사람 있어요?" 로 권한다.
//   이 권유는 닫은 시각을 서버에 두어 30일 동안 웹과 앱 모두에서 줄 전체를 감춘다 (D-306)
import Link from "next/link";
import { teamHref, withTeam } from "@/lib/routes";
import { IconChevronRight, IconClose, IconTeam } from "./icons";
import { dismissHint, useHintDismissed } from "@/lib/hint";
import type { GroupDetail, GroupSummary, InviteNudge } from "@/lib/types";

export type TogetherHintKind = { kind: "invite"; groupId: number } | { kind: "start" } | { kind: "nudge"; href: string; action: string };

const inviteNudge = (teamCode: string): TogetherHintKind => ({
  kind: "nudge",
  href: withTeam(teamHref({ invite: true }), teamCode),
  action: "초대하기",
});

/**
 * 보여 줄 입구. 멤버 1명 팀이면 초대, 개인 달력을 보고 있고 팀이 하나도 없으면 시작. 그 밖은 null.
 * 권유(SHOW)면 개인 달력에서도 혼자인 팀의 초대로 잇는다. 닫은 동안(CLOSED)은 모두 null
 */
export function togetherHintOf(group: GroupDetail | null, groups: GroupSummary[] | null, nudge: InviteNudge = "NONE"): TogetherHintKind | null {
  if (!group || nudge === "CLOSED") return null;
  const show = nudge === "SHOW";
  if (group.type === "TEAM") {
    if (group.members.length > 1) return null;
    return show ? inviteNudge(group.publicCode) : { kind: "invite", groupId: group.id };
  }
  if (!groups) return null;
  const teams = groups.filter((g) => g.type === "TEAM");
  if (teams.length === 0) return show ? { kind: "nudge", href: "/groups/new", action: "팀 만들기" } : { kind: "start" };
  const alone = teams.find((g) => g.memberCount <= 1 && !g.hidden);
  return show && alone ? inviteNudge(alone.publicCode) : null;
}

const link = "inline-flex h-10 shrink-0 items-center gap-0.5 font-medium text-acc-ink hover:underline underline-offset-2";

export function TogetherHint({ hint, onCloseNudge }: { hint: TogetherHintKind; onCloseNudge: () => void }) {
  const key = hint.kind === "invite" ? `invite.${hint.groupId}` : "start";
  const dismissed = useHintDismissed(key);
  const nudge = hint.kind === "nudge";
  if (dismissed && !nudge) return null;
  return (
    <>
      <div className="flex h-10 items-center gap-2 text-[13px]">
        <IconTeam size={16} className="shrink-0 text-acc-ink" />
        {hint.kind === "nudge" ? (
          <Link href={hint.href} className="group flex h-10 min-w-0 flex-1 items-center gap-1.5">
            <span className="min-w-0 truncate text-soft">같이 볼 사람 있어요?</span>
            <span className="shrink-0 font-semibold text-acc-ink group-hover:underline group-hover:underline-offset-2">{hint.action}</span>
            <IconChevronRight size={14} className="shrink-0 text-ink-2" />
          </Link>
        ) : hint.kind === "invite" ? (
          <>
            <span className="min-w-0 truncate text-soft">아직 나 혼자예요</span>
            <Link href={teamHref({ invite: true })} className={link}>
              초대하기
              <IconChevronRight size={14} />
            </Link>
          </>
        ) : (
          <span className="flex min-w-0 items-center gap-3 overflow-hidden">
            <Link href="/groups/new" className={link}>
              같이 쓸 팀 만들기
              <IconChevronRight size={14} />
            </Link>
            <Link href="/join" className={link}>
              초대 코드 입력
              <IconChevronRight size={14} />
            </Link>
          </span>
        )}
        <button
          type="button"
          onClick={nudge ? onCloseNudge : () => dismissHint(key)}
          aria-label="안내 닫기"
          className="hit -mr-1.5 ml-auto grid size-8 shrink-0 place-items-center rounded-sm text-ink-2 hover:bg-hover hover:text-ink"
        >
          <IconClose size={14} />
        </button>
      </div>
      <div aria-hidden="true" className="h-px bg-line" />
    </>
  );
}
