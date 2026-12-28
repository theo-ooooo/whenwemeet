"use client";
// (#588) 내 정보 > 알림 > 오늘 일정 > 받는 시각 (D-311). 누르면 알림 시각 시트(ReminderSheet)와 같은 모양의 목록
import { useState } from "react";
import { IconCheck } from "@/components/icons";
import { RowButton, Sheet } from "@/components/ui";
import { MORNING_TIMES, morningTimeLabel } from "@/lib/morning-time";

export function MorningTimeRow({ value, disabled, onPick }: { value: string; disabled: boolean; onPick: (time: string) => void }) {
  const [open, setOpen] = useState(false);

  function pick(time: string) {
    setOpen(false);
    if (time !== value) onPick(time);
  }

  return (
    <>
      <RowButton label="받는 시각" value={morningTimeLabel(value)} disabled={disabled} onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title="받는 시각">
        <ul role="radiogroup" aria-label="받는 시각" className="pb-1">
          {MORNING_TIMES.map((time) => {
            const on = time === value;
            return (
              <li key={time}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => pick(time)}
                  className={`flex h-12 w-full items-center gap-3 rounded-md px-3 text-left text-[15px] hover:bg-hover ${on ? "font-bold" : "font-medium"}`}
                >
                  <span className="min-w-0 flex-1 truncate">{morningTimeLabel(time)}</span>
                  {on && <IconCheck size={18} className="shrink-0 text-acc-ink" />}
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}
