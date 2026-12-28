import {
  mockRepository,
  type RepositoryMock,
} from '../testing/repository-mock.js';
import {
  morningItems,
  MorningPlanner,
  morningSlots,
  morningTimeLabel,
  morningWindow,
} from './morning-planner.js';
import { MORNING_TIMES, morningMinuteOf } from './morning-time.js';
import { type MorningItem, morningPayload } from './push-copy.js';
import { parseMorningDedupeKey } from './push-notifications.repository.js';
import { PushPlanningRepository } from './push-planning.repository.js';
import type { WeeklyOccurrence } from './weekly-planner.js';

const kst = (value: string) => new Date(`${value}+09:00`);
const DATE = '2026-11-16';
const GROUPS = [
  { id: 1, name: '우리', publicCode: 'aaaa1111' },
  { id: 2, name: '회사', publicCode: 'bbbb2222' },
];
const event = (
  title: string,
  start: string,
  end: string,
  allDay = false,
  groupId = 1,
): WeeklyOccurrence => ({
  groupId,
  title,
  startsAt: kst(start),
  endsAt: kst(end),
  allDay,
});
const slotsBetween = (lo: string, hi: string) =>
  morningSlots(kst(lo), kst(hi)).map((slot) => [slot.date, slot.minute]);

describe('아침 알림 슬롯 (#588)', () => {
  it('(lo, hi]: 끝은 포함하고 시작은 뺀다', () => {
    expect(slotsBetween('2026-11-16T07:59:30', '2026-11-16T08:00:00')).toEqual([
      [DATE, 480],
    ]);
    expect(slotsBetween('2026-11-16T08:00:00', '2026-11-16T08:29:59')).toEqual(
      [],
    );
    expect(slotsBetween('2026-11-16T07:30:00', '2026-11-16T08:30:00')).toEqual([
      [DATE, 480],
      [DATE, 510],
    ]);
  });

  it('05:00 ~ 11:30 밖과 자정 근처는 없다. 날짜는 KST', () => {
    expect(slotsBetween('2026-11-15T23:30:00', '2026-11-16T00:30:00')).toEqual(
      [],
    );
    expect(slotsBetween('2026-11-16T04:29:00', '2026-11-16T05:00:00')).toEqual([
      [DATE, 300],
    ]);
    expect(slotsBetween('2026-11-16T11:29:00', '2026-11-16T12:00:00')).toEqual([
      [DATE, 690],
    ]);
  });

  it('창의 아래 끝은 cursor 와 now - 1시간 중 늦은 쪽, cursor 가 없으면 now - 1시간', () => {
    const now = kst('2026-11-16T08:40:00');
    const floor = kst('2026-11-16T07:40:00');
    expect(morningWindow(null, now)).toEqual({ lo: floor, hi: now });
    expect(morningWindow(kst('2026-11-16T03:00:00'), now).lo).toEqual(floor);
    const cursor = kst('2026-11-16T08:00:00');
    expect(morningWindow(cursor, now).lo).toEqual(cursor);
  });

  it('고를 수 있는 시각은 05:00 ~ 11:30 의 30분 단위 14개', () => {
    expect(MORNING_TIMES).toHaveLength(14);
    expect([MORNING_TIMES[0], MORNING_TIMES.at(-1)]).toEqual([
      '05:00',
      '11:30',
    ]);
    expect(morningMinuteOf('08:00')).toBe(480);
  });

  it('dedupeKey 에서 사용자와 날짜를 읽는다', () => {
    expect(parseMorningDedupeKey('M:7:2026-11-16')).toEqual({
      userId: 7,
      date: DATE,
    });
    expect(parseMorningDedupeKey('W:7:2026-11-16')).toBeNull();
  });
});

describe('아침 알림 문구 (#588)', () => {
  it('시각 글자: 종일, 시작 시각, 전날 시작해 오늘 끝, 통째로 걸침, 오늘 시작해 내일 끝', () => {
    const label = (start: string, end: string, allDay = false) =>
      morningTimeLabel(event('x', start, end, allDay), DATE);
    expect(label('2026-11-16T00:00:00', '2026-11-17T00:00:00', true)).toBe(
      '종일',
    );
    expect(label('2026-11-16T19:00:00', '2026-11-16T20:00:00')).toBe(
      '오후 7:00',
    );
    expect(label('2026-11-15T22:00:00', '2026-11-16T18:00:00')).toBe(
      '~오후 6:00',
    );
    expect(label('2026-11-15T22:00:00', '2026-11-17T18:00:00')).toBe('종일');
    expect(label('2026-11-15T22:00:00', '2026-11-17T00:00:00')).toBe(
      '~오전 12:00',
    );
    expect(label('2026-11-16T22:00:00', '2026-11-17T02:00:00')).toBe(
      '오후 10:00',
    );
  });

  it('순서: 종일(통째로 걸친 일정 포함) 먼저, 그다음 시작 순, 제목 순', () => {
    const items = morningItems(
      [
        event('나', '2026-11-16T09:00:00', '2026-11-16T10:00:00'),
        event('가', '2026-11-16T09:00:00', '2026-11-16T10:00:00'),
        event('밤샘', '2026-11-15T22:00:00', '2026-11-16T08:00:00'),
        event('휴가', '2026-11-16T00:00:00', '2026-11-17T00:00:00', true),
        event('출장', '2026-11-15T10:00:00', '2026-11-18T10:00:00', false, 2),
      ],
      GROUPS,
      DATE,
    );
    expect(items.map((item) => [item.time, item.title])).toEqual([
      ['종일', '출장'],
      ['종일', '휴가'],
      ['~오전 8:00', '밤샘'],
      ['오전 9:00', '가'],
      ['오전 9:00', '나'],
    ]);
  });

  const item = (time: string, title: string, group = 0): MorningItem => ({
    time,
    title,
    groupName: GROUPS[group].name,
    groupCode: GROUPS[group].publicCode,
  });

  it('1개, 2개, 3개: 앞 2개와 나머지 수. 한 팀이면 팀 이름, 만료는 그날 KST 24:00', () => {
    const one = [item('종일', '휴가')];
    expect(morningPayload(DATE, one)).toEqual({
      title: '오늘 일정 1개',
      subtitle: '우리',
      body: '종일 휴가',
      url: '/upcoming?team=aaaa1111',
      expiration: Math.floor(kst('2026-11-17T00:00:00').getTime() / 1000),
    });
    const two = [...one, item('오후 7:00', '저녁')];
    expect(morningPayload(DATE, two).body).toBe('종일 휴가, 오후 7:00 저녁');
    const three = [...two, item('오후 9:00', '영화')];
    expect(morningPayload(DATE, three)).toMatchObject({
      title: '오늘 일정 3개',
      body: '종일 휴가, 오후 7:00 저녁 외 1개',
    });
  });

  it('여러 팀이면 subtitle 은 null, url 은 첫 줄의 팀 (셋째 줄만 다른 팀이어도)', () => {
    const payload = morningPayload(DATE, [
      item('오전 9:00', '회의', 1),
      item('오전 10:00', '면담', 1),
      item('오후 7:00', '저녁', 0),
    ]);
    expect(payload.subtitle).toBeNull();
    expect(payload.url).toBe('/upcoming?team=bbbb2222');
  });
});

describe('MorningPlanner (#588)', () => {
  let planning: RepositoryMock<PushPlanningRepository>;
  let planner: MorningPlanner;

  beforeEach(() => {
    planning = mockRepository(PushPlanningRepository);
    planner = new MorningPlanner(planning as never);
  });

  it('슬롯이 없으면 쿼리하지 않고, 있으면 슬롯마다 그 시각 사람에게 1건', async () => {
    expect(
      await planner.plan(
        kst('2026-11-16T08:00:00'),
        kst('2026-11-16T08:20:00'),
      ),
    ).toEqual([]);
    expect(planning.listMorningUserIds).not.toHaveBeenCalled();

    planning.listMorningUserIds.mockImplementation(async (minute) =>
      minute === 480 ? [3] : [4],
    );
    expect(
      await planner.plan(
        kst('2026-11-16T07:50:00'),
        kst('2026-11-16T08:40:00'),
      ),
    ).toEqual([
      {
        kind: 'MORNING',
        dedupeKey: 'M:3:2026-11-16',
        groupId: null,
        scheduledAt: kst('2026-11-16T08:00:00'),
      },
      {
        kind: 'MORNING',
        dedupeKey: 'M:4:2026-11-16',
        groupId: null,
        scheduledAt: kst('2026-11-16T08:30:00'),
      },
    ]);
  });
});
