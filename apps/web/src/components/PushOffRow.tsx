"use client";
// (#621) 달력 위 정보 카드의 "알림이 꺼져 있어요" 한 줄 (D-305). 새 공지 띠(NoticeBannerRow)와 같은 줄 모양.
// 앱에서 알림을 거절한 기기에만 보인다. 판단은 기기 안에서만 하고 서버에 알리지 않는다. × 는 30일 동안 감춘다
import { useSyncExternalStore } from "react";
import { openAppSettings, requestPushStatus } from "@/lib/app-bridge";
import { closePushOff, currentPushOff, subscribePushOff } from "@/lib/push";
import { usePushRegistrar } from "@/lib/usePushSync";
import { IconBell, IconChevronRight, IconClose } from "./icons";

export function PushOffRow() {
  const action = useSyncExternalStore(subscribePushOff, currentPushOff, () => null);
  const apply = usePushRegistrar();
  if (!action) return null;

  async function turnOn() {
    if (action === "settings") openAppSettings();
    else await apply(await requestPushStatus("request"));
  }

  return (
    <>
      <div className="flex h-10 items-center gap-2 text-[13px]">
        <IconBell size={16} className="shrink-0 text-acc-ink" />
        <button type="button" onClick={() => void turnOn()} className="group flex h-10 min-w-0 flex-1 items-center gap-1.5 text-left">
          <span className="min-w-0 truncate text-soft">이 기기 알림이 꺼져 있어요</span>
          <span className="shrink-0 font-semibold text-acc-ink group-hover:underline group-hover:underline-offset-2">켜기</span>
          <IconChevronRight size={14} className="shrink-0 text-ink-2" />
        </button>
        <button
          type="button"
          onClick={closePushOff}
          aria-label="알림 안내 닫기"
          className="hit -mr-1.5 grid size-8 shrink-0 place-items-center rounded-sm text-ink-2 hover:bg-hover hover:text-ink"
        >
          <IconClose size={14} />
        </button>
      </div>
      <div aria-hidden="true" className="h-px bg-line" />
    </>
  );
}
