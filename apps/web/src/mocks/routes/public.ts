// 로그인 없이 부르는 공개 라우트 (#491)
import { inviteMarkerOf, memberOf, mockEventCode, mockGroupCode, type Store } from "../fixtures";
import { err, nextId, nowIso, ok, type AuthedReq, type MockResult, type Req } from "./shared";

const FUNNEL_SOURCES = ["INVITE", "EVENT_SHARE", "WELCOME"] as const;
const FUNNEL_STEPS = ["VIEW", "LOGIN"] as const;

// (#585) 공개(선택 인증): 로그인 전 화면 세기. 로그인한 요청은 200 이지만 세지 않는다
export function funnelRoute(req: Req): MockResult | null {
  const { s, method, path, body, ctx } = req;
  if (method !== "POST" || path !== "/funnel") return null;
  const source = FUNNEL_SOURCES.find((v) => v === body?.source);
  const step = FUNNEL_STEPS.find((v) => v === body?.step);
  if (!source || !step) return err(400, "VALIDATION_FAILED", "source, step 값을 확인해 주세요");
  if (ctx.userId !== null && s.users.some((u) => u.id === ctx.userId)) return ok({ ok: true });
  const day = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
  const rows = (s.funnel ??= []);
  const row = rows.find((r) => r.day === day && r.source === source && r.step === step);
  if (row) row.count += 1;
  else rows.push({ day, source, step, count: 1 });
  return ok({ ok: true });
}

// 공개(선택 인증): 초대 미리보기. (#196) by 가 현재 멤버 표식이면 inviter, 로그인한 내가 멤버면 isMember + groupId
export function inviteRoute(req: Req): MockResult | null {
  const { s, method, seg, query, ctx } = req;
  if (method === "GET" && seg[0] === "invites" && seg[1]) {
    const code = seg[1].toUpperCase();
    const grp = s.groups.find((x) => x.inviteCode === code && !x.hidden);
    if (!grp) return err(404, "INVITE_NOT_FOUND", "초대 링크가 만료됐거나 잘못됐어요");
    const members = s.memberships.filter((m) => m.groupId === grp.id);
    const by = query.get("by");
    const inviter = by ? members.find((m) => inviteMarkerOf(grp.id, m.userId) === by) : undefined;
    const isMember = ctx.userId !== null && members.some((m) => m.userId === ctx.userId);
    return ok({
      groupName: grp.name,
      memberCount: members.length,
      inviter: inviter ? { nickname: memberOf(s, grp.id, inviter.userId).displayName } : null,
      isMember,
      groupId: isMember ? grp.id : null,
      groupCode: isMember ? mockGroupCode(grp.id) : null,
    });
  }
  return null;
}

function savedCopyOf(s: Store, sourceEventId: number, userId: number | null) {
  const row = (s.saves ?? []).find((r) => r.sourceEventId === sourceEventId && r.userId === userId);
  return row && s.events.find((e) => e.id === row.copyId);
}

// (#587) 로그인: 내 개인 달력에 담기. 제목과 시각만, 다시 담으면 있는 사본
export function eventShareSaveRoute(req: AuthedReq): MockResult | null {
  const { s, method, seg, userId } = req;
  if (method !== "POST" || seg[0] !== "event-shares" || seg[2] !== "save" || seg.length !== 3) return null;
  const e = s.events[0];
  const personal = s.groups.find((g) => g.type === "PERSONAL" && s.memberships.some((m) => m.groupId === g.id && m.userId === userId));
  if (!e || !personal) return err(404, "EVENT_SHARE_NOT_FOUND", "링크가 만료됐어요");
  const result = (copyId: number, created: boolean) =>
    ok({ groupId: personal.id, groupCode: mockGroupCode(personal.id), eventCode: mockEventCode(copyId), created });
  const existing = savedCopyOf(s, e.id, userId);
  if (existing) return result(existing.id, false);
  const copy = {
    ...e,
    id: nextId(),
    groupId: personal.id,
    memo: null,
    color: null,
    place: null,
    repeat: null,
    repeatUntil: null,
    exceptions: [],
    allMembers: false,
    participantIds: [userId],
    creatorId: userId,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  s.events.push(copy);
  const rows = (s.saves ??= []);
  const row = rows.find((r) => r.sourceEventId === e.id && r.userId === userId);
  if (row) row.copyId = copy.id;
  else rows.push({ sourceEventId: e.id, userId, copyId: copy.id, createdAt: nowIso() });
  return result(copy.id, true);
}

// (#274) 공개(선택 인증): 일정 공유 미리보기. 목은 토큰과 상관없이 첫 일정(SHARED)을 보여 준다 (화면 확인용)
export function eventShareRoute(req: Req): MockResult | null {
  const { s, method, seg, ctx } = req;
  if (method === "GET" && seg[0] === "event-shares" && seg[1] && seg.length === 2) {
    const e = s.events[0];
    const grp = e && s.groups.find((x) => x.id === e.groupId);
    if (!e || !grp) return err(404, "EVENT_SHARE_NOT_FOUND", "링크가 만료됐어요");
    const member = ctx.userId !== null && s.memberships.some((m) => m.groupId === grp.id && m.userId === ctx.userId);
    // (#587) 담아 둔 사본이 남아 있으면 그 주소
    const copy = savedCopyOf(s, e.id, ctx.userId);
    return ok({
      groupName: grp.name,
      memberCount: s.memberships.filter((m) => m.groupId === grp.id).length,
      sharer: null,
      event: { title: e.title, startsAt: e.startsAt, endsAt: e.endsAt, allDay: e.allDay, repeat: null, occurrence: null, color: null },
      expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      viewer: member
        ? {
            member: true,
            groupId: grp.id,
            eventId: e.id,
            groupCode: mockGroupCode(grp.id),
            eventCode: mockEventCode(e.id),
            occurrence: null,
            date: e.startsAt.slice(0, 10),
          }
        : { member: false, saved: copy ? { groupCode: mockGroupCode(copy.groupId), eventCode: mockEventCode(copy.id) } : null },
    });
  }
  return null;
}
