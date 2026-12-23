/** (#586) 달력 위 초대 권유 (D-306). NONE 권할 때가 아님, SHOW 권한다, CLOSED 닫은 지 30일 안 */
export type InviteNudge = 'NONE' | 'SHOW' | 'CLOSED';

export interface InviteNudgeFacts {
  /** 다른 멤버가 있는 팀에 속해 있는지 */
  hasCompany: boolean;
  /** 지금 속한 달력에 내가 만든 일정, 기념일 수 */
  eventCount: number;
  anniversaryCount: number;
  closedAt: Date | null;
}

const MIN_EVENTS = 3;
const CLOSED_MS = 30 * 24 * 60 * 60 * 1000;

export function inviteNudgeOf(facts: InviteNudgeFacts, now: Date): InviteNudge {
  if (facts.hasCompany) return 'NONE';
  if (facts.closedAt && now.getTime() - facts.closedAt.getTime() < CLOSED_MS)
    return 'CLOSED';
  return facts.eventCount >= MIN_EVENTS || facts.anniversaryCount > 0
    ? 'SHOW'
    : 'NONE';
}
