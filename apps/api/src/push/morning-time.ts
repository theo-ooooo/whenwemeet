/**
 * (#588, D-311) 아침 알림 받는 시각. 저장은 KST 하루의 분(User.morningMinute), API 는 "HH:MM".
 * 05:00 ~ 11:30 의 30분 단위
 */
export const MORNING_FIRST_MINUTE = 5 * 60;
export const MORNING_LAST_MINUTE = 11 * 60 + 30;
export const MORNING_STEP_MINUTES = 30;

/** 480 → "08:00" */
export const morningTimeText = (minute: number): string =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

/** "08:00" → 480. 형식과 범위는 MORNING_TIMES 로 먼저 거른다 */
export const morningMinuteOf = (time: string): number => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};

/** 고를 수 있는 시각 전부 */
export const MORNING_TIMES: readonly string[] = Array.from(
  {
    length:
      (MORNING_LAST_MINUTE - MORNING_FIRST_MINUTE) / MORNING_STEP_MINUTES + 1,
  },
  (_, i) => morningTimeText(MORNING_FIRST_MINUTE + i * MORNING_STEP_MINUTES),
);
