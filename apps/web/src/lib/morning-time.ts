// (#588, D-311) 아침 알림 받는 시각 "HH:MM": 05:00 ~ 11:30 의 30분 단위. API 와 같은 규칙
import { clockOfMinutes } from "./date";

export const DEFAULT_MORNING_TIME = "08:00";

const pad = (n: number) => String(n).padStart(2, "0");

export const MORNING_TIMES: readonly string[] = Array.from({ length: 14 }, (_, i) => {
  const minute = 5 * 60 + i * 30;
  return `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
});

/** "08:00" → "오전 8:00" */
export function morningTimeLabel(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const clock = clockOfMinutes(h * 60 + m);
  return `${clock.meridiem} ${clock.text}`;
}
