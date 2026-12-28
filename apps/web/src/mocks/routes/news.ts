import { mockEventCode, memberOf, type Store } from "../fixtures";
import { DAY_MS, nowIso, ok, type GroupReq, type MockResult } from "./shared";

export function unread(s: Store, groupId: number, userId: number) {
  const ms = s.memberships.find((m) => m.groupId === groupId && m.userId === userId);
  const seen = ms?.lastSeenAt ?? "";
  // (#191) 일정 기록 + 팀 활동 기록
  const byOthers = (r: { groupId: number; actorId: number | null; createdAt: string }) => r.groupId === groupId && r.actorId !== userId && r.createdAt > seen;
  // (#189) 투표로 정한 일정 기록은 숨기므로 POLL_CLOSED 수만큼 뺀다 (D-236)
  const closed = (s.activities ?? []).filter((a) => a.type === "POLL_CLOSED" && byOthers(a)).length;
  const saved = savedNews(s, groupId, userId).filter((n) => n.createdAt > seen).length;
  return s.logs.filter(byOthers).length + (s.activities ?? []).filter(byOthers).length - closed + saved;
}

/** (#587) 내가 만든 일정의 공유를 남이 담았으면 일정마다 한 줄. 사람 없이 수만 (D-309) */
function savedNews(s: Store, groupId: number, userId: number) {
  const cutoff = new Date(Date.now() - 30 * DAY_MS).toISOString();
  return s.events.flatMap((e) => {
    if (e.groupId !== groupId || e.creatorId !== userId || e.hidden) return [];
    const saves = (s.saves ?? []).filter((r) => r.sourceEventId === e.id && r.userId !== userId);
    const latest = saves
      .map((r) => r.createdAt)
      .sort()
      .at(-1);
    if (!latest || latest < cutoff) return [];
    const payload = {
      count: saves.length,
      title: e.title,
      startsAt: e.startsAt,
      endsAt: e.endsAt,
      allDay: e.allDay,
      eventCode: mockEventCode(e.id),
      occurrence: null,
    };
    return [{ kind: "ACTIVITY" as const, id: e.id, type: "EVENT_SAVED" as const, actor: null, anniversaryId: null, payload, createdAt: latest }];
  });
}

export function newsRoutes(req: GroupReq): MockResult | null {
  const { s, method, query, userId, groupId, ms, rest } = req;
  if (rest[0] === "news") {
    if (rest.length === 1 && method === "GET") {
      const seen = ms.lastSeenAt ?? "";
      const cutoff = new Date(Date.now() - 30 * DAY_MS).toISOString();
      const items = s.logs
        .filter((l) => l.groupId === groupId && l.actorId !== userId && l.createdAt >= cutoff)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 50)
        .map((l) => ({
          id: l.id,
          action: l.action,
          eventId: l.eventId,
          eventCode: l.eventId !== null && s.events.some((e) => e.id === l.eventId) ? mockEventCode(l.eventId) : null,
          title: l.title,
          startsAt: l.startsAt,
          endsAt: l.endsAt,
          allDay: l.allDay,
          repeat: l.repeat,
          scope: l.scope,
          occurrence: l.occurrence,
          actor: memberOf(s, groupId, l.actorId),
          createdAt: l.createdAt,
          isNew: l.createdAt > seen,
        }));
      if (query.get("v") !== "2") return ok({ items, lastSeenAt: ms.lastSeenAt });
      // (#191) v=2: 팀 활동 기록을 섞는다. 시각 내림차순, 같은 시각은 일정 먼저, 50건
      const activities = (s.activities ?? [])
        .filter((a) => a.groupId === groupId && a.actorId !== userId && a.createdAt >= cutoff)
        .map((a) => {
          const member = a.actorId === null ? null : s.memberships.find((m) => m.groupId === groupId && m.userId === a.actorId);
          const actor = member
            ? memberOf(s, groupId, a.actorId)
            : a.actorId === null && a.type !== "MEMBER_DELETED"
              ? memberOf(s, groupId, null)
              : { userId: a.actorId, displayName: a.actorName, color: "#9CA3AF", profileImageUrl: null };
          return {
            kind: "ACTIVITY" as const,
            id: a.id,
            type: a.type,
            actor,
            anniversaryId: a.anniversaryId,
            payload: a.payload,
            createdAt: a.createdAt,
            isNew: a.createdAt > seen,
          };
        });
      // (#189) 투표로 정해 생긴 일정 기록은 POLL_CLOSED 한 줄로 보인다 (D-236)
      const hidden = new Set(activities.flatMap((a) => (a.type === "POLL_CLOSED" && typeof a.payload?.eventLogId === "number" ? [a.payload.eventLogId] : [])));
      const saved = savedNews(s, groupId, userId).map((n) => ({ ...n, isNew: n.createdAt > seen }));
      const merged = [...items.filter((i) => !hidden.has(i.id)).map((i) => ({ kind: "EVENT" as const, ...i })), ...activities, ...saved]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || (a.kind === b.kind ? 0 : a.kind === "EVENT" ? -1 : 1))
        .slice(0, 50);
      return ok({ items: merged, lastSeenAt: ms.lastSeenAt });
    }
    if (rest[1] === "seen" && method === "POST") {
      ms.lastSeenAt = nowIso();
      return ok({ lastSeenAt: ms.lastSeenAt });
    }
  }
  return null;
}
