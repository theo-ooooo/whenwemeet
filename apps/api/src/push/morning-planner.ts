/**
 * (#588) 오늘 일정 아침 알림 (설계 푸시-알림.md 5-10, D-311).
 * 예약은 30분 슬롯(KST)이 창에 들면 그 시각을 고른 사람마다 1건, 일정과 문구는 펼칠 때 정한다.
 * 판정과 계산은 순수 함수로 두고 `MorningPlanner` 는 데이터만 모은다
 */
import { Injectable } from '@nestjs/common';
import {
  addDays,
  DAY_MS,
  KST_OFFSET_MS,
  kstDate,
  kstMidnight,
} from '../events/recurrence.js';
import {
  MORNING_FIRST_MINUTE,
  MORNING_LAST_MINUTE,
  MORNING_STEP_MINUTES,
} from './morning-time.js';
import {
  kstTimeLabel,
  type MorningItem,
  morningPayload,
  type PushPayload,
} from './push-copy.js';
import {
  morningDedupeKey,
  type PlannedMorning,
} from './push-notifications.repository.js';
import {
  type MorningGroup,
  PushPlanningRepository,
} from './push-planning.repository.js';
import { type WeeklyOccurrence, weekOccurrences } from './weekly-planner.js';

const MINUTE_MS = 60 * 1000;
const SLOT_MS = MORNING_STEP_MINUTES * MINUTE_MS;
/** 늦음 허용 1시간. 예약 창의 아래 끝과 펼치기, 다시 보내기가 같이 쓴다 */
export const MORNING_CATCH_UP_MS = 60 * MINUTE_MS;

/** 아침 알림의 창 (lo, hi]. 다른 종류의 10분 창과 따로 cursor 와 now - 1시간 중 늦은 쪽부터 */
export function morningWindow(
  cursor: Date | null,
  now: Date,
): { lo: Date; hi: Date } {
  const floor = now.getTime() - MORNING_CATCH_UP_MS;
  return { lo: new Date(Math.max(cursor?.getTime() ?? floor, floor)), hi: now };
}

export interface MorningSlot {
  at: Date;
  /** KST 'YYYY-MM-DD' */
  date: string;
  /** KST 하루의 분 */
  minute: number;
}

/** (lo, hi] 에 드는 고를 수 있는 시각(KST 30분 단위). KST 는 30분 경계가 UTC 와 같다 */
export function morningSlots(lo: Date, hi: Date): MorningSlot[] {
  const slots: MorningSlot[] = [];
  for (
    let at = (Math.floor(lo.getTime() / SLOT_MS) + 1) * SLOT_MS;
    at <= hi.getTime();
    at += SLOT_MS
  ) {
    const minute = ((at + KST_OFFSET_MS) % DAY_MS) / MINUTE_MS;
    if (minute >= MORNING_FIRST_MINUTE && minute <= MORNING_LAST_MINUTE)
      slots.push({ at: new Date(at), date: kstDate(new Date(at)), minute });
  }
  return slots;
}

/**
 * 그날의 시각 글자 (웹 widget-snapshot.ts widgetTimeText 와 같은 규칙). 종일과 그날을 통째로 걸친 일정 "종일",
 * 전날 시작해 그날 끝 "~오후 6:00", 그 밖은 시작 시각
 */
export function morningTimeLabel(
  event: { startsAt: Date; endsAt: Date; allDay: boolean },
  date: string,
): string {
  if (event.allDay) return '종일';
  if (kstDate(event.startsAt) >= date) return kstTimeLabel(event.startsAt);
  return kstDate(new Date(event.endsAt.getTime() - 1)) > date
    ? '종일'
    : `~${kstTimeLabel(event.endsAt)}`;
}

/** 종일 먼저, 그다음 시작 순, 제목 순 (위젯과 같은 순서) */
export function morningItems(
  occurrences: WeeklyOccurrence[],
  groups: MorningGroup[],
  date: string,
): MorningItem[] {
  const byId = new Map(groups.map((group) => [group.id, group]));
  return occurrences
    .map((event) => ({ event, time: morningTimeLabel(event, date) }))
    .sort(
      (a, b) =>
        Number(b.time === '종일') - Number(a.time === '종일') ||
        a.event.startsAt.getTime() - b.event.startsAt.getTime() ||
        a.event.title.localeCompare(b.event.title, 'ko'),
    )
    .map(({ event, time }) => {
      const group = byId.get(event.groupId)!;
      return {
        time,
        title: event.title,
        groupName: group.name,
        groupCode: group.publicCode,
      };
    });
}

/** 아침 알림 예약과 펼칠 때의 문구 (설계 5-10) */
@Injectable()
export class MorningPlanner {
  constructor(private readonly planning: PushPlanningRepository) {}

  /** 창에 든 슬롯이 없으면 쿼리하지 않는다. 같은 날 두 번째는 dedupeKey 가 막는다 */
  async plan(lo: Date, hi: Date): Promise<PlannedMorning[]> {
    const rows: PlannedMorning[] = [];
    for (const slot of morningSlots(lo, hi)) {
      for (const userId of await this.planning.listMorningUserIds(slot.minute))
        rows.push({
          kind: 'MORNING',
          dedupeKey: morningDedupeKey(userId, slot.date),
          groupId: null,
          scheduledAt: slot.at,
        });
    }
    return rows;
  }

  /**
   * 알림을 켠 팀(개인 달력 포함)의 그날 일정으로 문구를 만든다. 참여자, 참석 여부와 무관.
   * 일정이 없으면 null (보내지 않는다)
   */
  async build(userId: number, date: string): Promise<PushPayload | null> {
    const groups = await this.planning.listNotifiedGroups(userId);
    if (groups.length === 0) return null;
    const from = kstMidnight(date);
    const to = kstMidnight(addDays(date, 1));
    const events = await this.planning.listWeeklyEvents(
      groups.map((group) => group.id),
      from,
      to,
    );
    const occurrences = weekOccurrences(events.once, events.series, from, to);
    if (occurrences.length === 0) return null;
    return morningPayload(date, morningItems(occurrences, groups, date));
  }
}
