"use client";
// (#620) 내 정보 > 알림 > 새 일정 기본 알림 (D-304). 시간 일정과 종일 일정은 선택지가 달라 따로 고른다.
// 고르면 바로 저장, 실패하면 되돌리고 토스트 (받을 알림 토글과 같은 방식)
import { useState } from "react";
import { ReminderSheet } from "@/components/ReminderPicker";
import { useToast } from "@/components/Toast";
import { RowButton, RowGroup, Skeleton } from "@/components/ui";
import { messageOf, useMe, useUpdateDefaultReminders } from "@/hooks";
import { maybeOpenPushPrompt } from "@/lib/push";
import { REMINDER_LABEL } from "@/lib/reminder";
import type { EventReminder, ReminderDefaults } from "@/lib/types";

type Kind = keyof ReminderDefaults;
const ROWS: readonly { kind: Kind; label: string }[] = [
  { kind: "timed", label: "시간 일정" },
  { kind: "allDay", label: "종일 일정" },
];

export function DefaultReminderGroup() {
  const toast = useToast();
  const { data: me, error, setData: setMe } = useMe();
  const { mutate, isPending } = useUpdateDefaultReminders();
  const [open, setOpen] = useState(false);
  // 닫히는 동안 목록이 바뀌지 않게 열림과 따로 둔다
  const [kind, setKind] = useState<Kind>("timed");
  const defaults = me?.defaultReminders;

  function put(value: ReminderDefaults) {
    setMe((prev) => prev && { ...prev, defaultReminders: value });
  }

  async function pick(value: EventReminder) {
    setOpen(false);
    if (!defaults || defaults[kind] === value) return;
    const before = defaults;
    put({ ...before, [kind]: value });
    const r = await mutate({ [kind]: value });
    if (!r.ok) {
      put(before);
      toast.show(messageOf(r.error, "기본 알림을 바꾸지 못했어요. 다시 시도해 주세요"));
      return;
    }
    put(r.data);
    if (value !== "NONE") void maybeOpenPushPrompt();
  }

  // 내 정보를 못 받았으면 이 묶음만 숨긴다 (아래 받을 알림은 그대로 쓴다)
  if ((error && !me) || (me && !defaults)) return null;
  return (
    <>
      <RowGroup title="새 일정 기본 알림" hint="새로 만드는 일정에 적용돼요. 일정마다 바꿀 수 있어요">
        {ROWS.map((row) => (
          <RowButton
            key={row.kind}
            label={row.label}
            value={defaults ? REMINDER_LABEL[defaults[row.kind]] : <Skeleton className="h-4 w-16" />}
            disabled={!defaults || isPending}
            onClick={() => {
              setKind(row.kind);
              setOpen(true);
            }}
          />
        ))}
      </RowGroup>
      <ReminderSheet open={open} allDay={kind === "allDay"} value={defaults?.[kind] ?? "NONE"} onPick={(v) => void pick(v)} onClose={() => setOpen(false)} />
    </>
  );
}
