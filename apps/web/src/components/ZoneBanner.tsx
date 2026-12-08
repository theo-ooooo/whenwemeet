"use client";
// (#607) 기기 시간대가 한국이 아니면 시각을 어느 시간대로 보여주는지 본문 위 한 줄로 알린다. 시간대마다 한 번 닫을 수 있다.
// 서버 렌더와 첫 하이드레이션은 닫힘으로 보고(useHintDismissed) 그 뒤에 나타난다
import { zoneNotice } from "@/lib/date";
import { dismissHint, useHintDismissed } from "@/lib/hint";
import { IconClock, IconClose } from "./icons";

export function ZoneBanner() {
  const notice = zoneNotice();
  const key = `zone.${notice?.zone ?? ""}`;
  const dismissed = useHintDismissed(key);
  if (dismissed || !notice) return null;
  return (
    <div className="mb-3 flex min-h-11 items-center gap-2 rounded-xl bg-paper py-1.5 pl-3.5 pr-2 text-[13px] fold:mb-4" role="status">
      <IconClock size={16} className="shrink-0 text-acc-ink" />
      <p className="min-w-0 flex-1 leading-snug">
        <span className="font-semibold text-ink">{notice.name} 기준으로 보여요</span>
        <span className="text-ink-2"> {notice.diff}</span>
      </p>
      <button
        type="button"
        onClick={() => dismissHint(key)}
        aria-label="시간대 안내 닫기"
        className="hit grid size-8 shrink-0 place-items-center rounded-sm text-ink-2 hover:bg-hover hover:text-ink"
      >
        <IconClose size={14} />
      </button>
    </div>
  );
}
