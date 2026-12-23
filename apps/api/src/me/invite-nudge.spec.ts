import { inviteNudgeOf } from './invite-nudge.js';

describe('inviteNudgeOf (#586)', () => {
  const now = new Date('2026-12-23T00:00:00Z');
  const base = {
    hasCompany: false,
    eventCount: 0,
    anniversaryCount: 0,
    closedAt: null,
  };
  const of = (patch: object) => inviteNudgeOf({ ...base, ...patch }, now);

  it('일정 3개부터, 또는 기념일 하나부터 권한다', () => {
    expect(of({ eventCount: 2 })).toBe('NONE');
    expect(of({ eventCount: 3 })).toBe('SHOW');
    expect(of({ anniversaryCount: 1 })).toBe('SHOW');
  });

  it('같이 쓰는 팀이 있으면 권하지 않는다 (닫은 기록이 있어도 NONE)', () => {
    expect(of({ hasCompany: true, eventCount: 9 })).toBe('NONE');
    expect(of({ hasCompany: true, closedAt: now })).toBe('NONE');
  });

  it('닫으면 30일 동안 CLOSED, 30일이 되면 다시 권한다', () => {
    const closed = (iso: string) =>
      of({ eventCount: 3, closedAt: new Date(iso) });
    expect(closed('2026-11-23T00:00:01Z')).toBe('CLOSED');
    expect(closed('2026-11-23T00:00:00Z')).toBe('SHOW');
  });
});
