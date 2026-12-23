import { describe, expect, it } from "vitest";
import {
  applyDraft,
  draftChanged,
  draftFromEvent,
  draftTimes,
  draftUntil,
  eventBody,
  eventInput,
  lunarError,
  memoHint,
  newDraft,
  quickDetailQuery,
  quickDraft,
  quickInput,
  rangeError,
  ruleChangedOf,
  sentUntilOf,
  timesKeptOf,
  titleError,
  type DraftAction,
  type DraftSpan,
  type EventDraft,
} from "../event-draft";
import { kstToIso } from "../date";
import { MEMBER_COLORS, type EventDetailData, type Member } from "../types";

const D = "2026-11-20";
const run = (d: EventDraft, span: DraftSpan, ...actions: DraftAction[]) => actions.reduce((s, a) => applyDraft(s, a, span), d);
const day = (start = "10:00", end = "11:00") => ({ ...quickDraft(D), startTime: start, endTime: end });
const range = (o: Partial<EventDraft> = {}): EventDraft => ({ ...newDraft({ start: kstToIso(D, "10:00"), end: kstToIso(D, "11:00") }), ...o });

const me: Member = { userId: 1, displayName: "지우", color: MEMBER_COLORS[0], profileImageUrl: null };
const other: Member = { userId: 2, displayName: "하늘", color: MEMBER_COLORS[1], profileImageUrl: null };
const loaded = (o: Partial<EventDetailData> = {}): EventDetailData => ({
  id: 10,
  groupId: 2,
  publicCode: "evnt10xx",
  title: "같이 요리하기",
  startsAt: kstToIso("2026-11-14", "19:30"),
  endsAt: kstToIso("2026-11-14", "21:00"),
  allDay: false,
  memo: "장보기는 번갈아",
  creator: me,
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z",
  repeat: null,
  repeatUntil: null,
  occurrence: null,
  seriesStartsAt: null,
  repeatAnchor: null,
  reminder: "MIN_10",
  participants: { all: false, members: [me, other] },
  color: null,
  hasLaterExceptions: false,
  ...o,
});

describe("처음 값", () => {
  it("빠른 추가 기본 10:00~11:00, 그 날 하나", () => {
    expect(quickDraft(D)).toMatchObject({ title: "", allDay: false, startDate: D, endDate: D, startTime: "10:00", endTime: "11:00", reminder: "NONE" });
  });

  it("(#192) 주 보기 빈 칸 시각이면 1시간 뒤까지, 자정에서 멈춘다", () => {
    expect(quickDraft(D, "14:30")).toMatchObject({ startTime: "14:30", endTime: "15:30" });
    expect(quickDraft(D, "23:30")).toMatchObject({ startTime: "23:30", endTime: "24:00" });
  });

  it("새 일정: 주소 시각, 없으면 오늘 10~11시", () => {
    expect(newDraft({ today: D })).toMatchObject({ startDate: D, startTime: "10:00", endDate: D, endTime: "11:00", title: "", allDay: false });
    expect(newDraft({ start: kstToIso(D, "20:00"), end: kstToIso("2026-11-21", "01:00") })).toMatchObject({
      startDate: D,
      startTime: "20:00",
      endDate: "2026-11-21",
      endTime: "01:00",
    });
  });

  it("(#46, #188) 빠른 추가 '자세히' 값: 제목은 50자로 자르고, 종일과 맞지 않는 알림은 없음", () => {
    const q = new URLSearchParams({ title: "가".repeat(60), allDay: "1", reminder: "MIN_10" });
    const d = newDraft({ today: D, query: q });
    expect(d.title).toBe("가".repeat(50));
    expect(d.allDay).toBe(true);
    expect(d.reminder).toBe("NONE");
    expect(newDraft({ today: D, query: new URLSearchParams({ reminder: "DAY_OF_0900", allDay: "1" }) }).reminder).toBe("DAY_OF_0900");
    expect(newDraft({ today: D, query: new URLSearchParams({ reminder: "엉뚱" }) }).reminder).toBe("NONE");
  });

  it("불러온 일정: 종일은 마지막 날 + 00:00, 메모 없음은 빈 칸", () => {
    const d = draftFromEvent(loaded({ allDay: true, startsAt: kstToIso("2026-11-24"), endsAt: kstToIso("2026-11-27"), memo: undefined }), false);
    expect(d).toMatchObject({ allDay: true, startDate: "2026-11-24", endDate: "2026-11-26", endTime: "00:00", memo: "" });
  });

  it("수정은 반복 값 그대로, 복제는 반복 안 함 (QA3-L2). 알림, 참여자, 색은 둘 다 원본", () => {
    const ev = loaded({ repeat: "WEEKLY", repeatUntil: "2026-12-31", color: "#FF8A65" });
    expect(draftFromEvent(ev, false)).toMatchObject({
      repeat: "WEEKLY",
      untilOn: true,
      untilDate: "2026-12-31",
      reminder: "MIN_10",
      pick: [1, 2],
      color: "#FF8A65",
    });
    expect(draftFromEvent(ev, true)).toMatchObject({ repeat: null, untilOn: false, untilDate: "", reminder: "MIN_10", pick: [1, 2], color: "#FF8A65" });
  });
});

describe("빠른 추가 (span day)", () => {
  it("시작을 옮기면 길이를 유지한다", () => {
    expect(run(day("10:00", "11:30"), "day", { type: "start", date: D, time: "14:00" })).toMatchObject({ startTime: "14:00", endTime: "15:30" });
  });

  it("시작을 옮겨 종료가 자정을 넘으면 자정(24:00) 에서 멈춘다", () => {
    expect(run(day("14:00", "16:30"), "day", { type: "start", date: D, time: "23:00" })).toMatchObject({ startTime: "23:00", endTime: "24:00" });
  });

  it("길이가 0 이하(거꾸로)면 1시간으로 본다", () => {
    expect(run(day("10:00", "10:00"), "day", { type: "start", date: D, time: "12:00" })).toMatchObject({ endTime: "13:00" });
  });

  it("시작이 시각 모양이 아니면 종료는 그대로", () => {
    expect(run(day("10:00", "11:00"), "day", { type: "start", date: D, time: "" })).toMatchObject({ startTime: "", endTime: "11:00" });
  });

  it("(#67) 종료가 시작보다 앞서거나 같으면 시작 1시간 뒤", () => {
    expect(run(day("14:00", "15:00"), "day", { type: "end", date: D, time: "13:00", by: "time" })).toMatchObject({ endTime: "15:00" });
    expect(run(day("14:00", "15:00"), "day", { type: "end", date: D, time: "14:00", by: "time" })).toMatchObject({ endTime: "15:00" });
    expect(run(day("14:00", "15:00"), "day", { type: "end", date: D, time: "16:30", by: "time" })).toMatchObject({ endTime: "16:30" });
  });

  it("(#67) 보정도 자정에서 멈춘다", () => {
    expect(run(day("23:30", "24:00"), "day", { type: "end", date: D, time: "23:00", by: "time" })).toMatchObject({ endTime: "24:00" });
  });

  it("날짜는 바꾸지 않는다 (하루 안)", () => {
    const d = run(
      day("22:00", "23:00"),
      "day",
      { type: "start", date: "2026-11-21", time: "23:30" },
      { type: "end", date: "2026-11-25", time: "10:00", by: "time" },
    );
    expect(d).toMatchObject({ startDate: D, endDate: D });
  });

  it("종일 전환은 알림만 맞춘다 (시각은 그대로)", () => {
    const d = run({ ...day("14:00", "15:00"), reminder: "HOUR_1", reminderDefaults: null }, "day", { type: "allDay", value: true });
    expect(d).toMatchObject({ allDay: true, reminder: "NONE", startTime: "14:00", endTime: "15:00" });
    const back = run({ ...d, reminder: "DAY_OF_0900" }, "day", { type: "allDay", value: false });
    expect(back.reminder).toBe("NONE");
  });

  it("범위 오류는 같은 날 시각 순서만 (종일은 없음)", () => {
    expect(rangeError(day("10:00", "11:00"), "day")).toBeNull();
    expect(rangeError(day("10:00", "24:00"), "day")).toBeNull();
    expect(rangeError(day("10:00", "10:00"), "day")).toBe("종료는 시작보다 뒤여야 해요");
    expect(rangeError(day("", "11:00"), "day")).toBe("종료는 시작보다 뒤여야 해요");
    expect(rangeError({ ...day("10:00", "09:00"), allDay: true }, "day")).toBeNull();
  });

  it("저장 본문: 제목 앞뒤 공백 제거, 알림 없음이면 생략, 24:00 은 다음 날 자정", () => {
    expect(quickInput({ ...day("23:00", "24:00"), title: "  야식 " })).toEqual({
      title: "야식",
      startsAt: kstToIso(D, "23:00"),
      endsAt: kstToIso("2026-11-21", "00:00"),
      allDay: false,
    });
    expect(quickInput({ ...day(), title: "a", reminder: "MIN_10", reminderDefaults: null }).reminder).toBe("MIN_10");
  });

  it("저장 본문: 종일은 그날 자정 ~ 다음 날 자정", () => {
    const b = quickInput({ ...day(), title: "a", allDay: true });
    expect(b).toMatchObject({ allDay: true, startsAt: kstToIso(D), endsAt: kstToIso("2026-11-21") });
  });

  it("'자세히' 주소 값: 종일이어도 시각을 넘기고, 빈 제목과 알림 없음은 뺀다", () => {
    const q = quickDetailQuery({ ...day("14:00", "15:00"), title: " 회의 ", allDay: true, reminder: "DAY_OF_0900", reminderDefaults: null });
    expect(Object.fromEntries(q)).toEqual({ start: kstToIso(D, "14:00"), end: kstToIso(D, "15:00"), title: "회의", allDay: "1", reminder: "DAY_OF_0900" });
    expect(Object.fromEntries(quickDetailQuery({ ...day("", ""), title: "  " }))).toEqual({ start: kstToIso(D, "10:00"), end: kstToIso(D, "11:00") });
  });
});

describe("일정 폼 (span range)", () => {
  it("(#67) 시각 일정: 시작을 옮기면 분 단위 길이를 유지하고 날짜를 넘긴다", () => {
    const d = run(range({ startTime: "20:00", endTime: "22:30" }), "range", { type: "start", date: D, time: "23:00" });
    expect(d).toMatchObject({ startDate: D, startTime: "23:00", endDate: "2026-11-21", endTime: "01:30" });
  });

  it("(#67) 여러 날 시각 일정: 시작 날짜를 옮기면 끝도 같이 민다", () => {
    const d = run(range({ endDate: "2026-11-23", endTime: "11:00" }), "range", { type: "start", date: "2026-11-21", time: "10:00" });
    expect(d).toMatchObject({ startDate: "2026-11-21", endDate: "2026-11-24", endTime: "11:00" });
  });

  it("거꾸로 된 값에서 시작을 옮기면 1시간으로 본다", () => {
    const d = run(range({ startTime: "15:00", endTime: "14:00" }), "range", { type: "start", date: D, time: "09:00" });
    expect(d).toMatchObject({ endDate: D, endTime: "10:00" });
  });

  it("(#67) 종일: 시작을 옮기면 일 수를 유지한다", () => {
    const d = run(range({ allDay: true, endDate: "2026-11-23" }), "range", { type: "start", date: "2026-11-25", time: "10:00" });
    expect(d).toMatchObject({ startDate: "2026-11-25", endDate: "2026-11-28" });
  });

  it("(#67) 종료 시각만 시작보다 앞으로 옮기면 다음 날 그 시각 (밤샘 일정)", () => {
    const d = run(range({ startTime: "20:00", endTime: "21:00" }), "range", { type: "end", date: D, time: "19:00", by: "time" });
    expect(d).toMatchObject({ endDate: "2026-11-21", endTime: "19:00" });
  });

  it("(#67) 종료 날짜를 시작보다 앞으로 옮기면 시작 1시간 뒤", () => {
    const d = run(range({ startTime: "20:00", endDate: "2026-11-21", endTime: "19:00" }), "range", { type: "end", date: D, time: "19:00", by: "date" });
    expect(d).toMatchObject({ endDate: D, endTime: "21:00" });
  });

  it("(#67) 시작 1시간 뒤가 자정을 넘으면 다음 날로", () => {
    const d = run(range({ startTime: "23:30", endTime: "23:45" }), "range", { type: "end", date: "2026-11-19", time: "10:00", by: "date" });
    expect(d).toMatchObject({ endDate: "2026-11-21", endTime: "00:30" });
  });

  it("종료가 뒤면 그대로 둔다", () => {
    const d = run(range(), "range", { type: "end", date: "2026-11-22", time: "09:00", by: "date" });
    expect(d).toMatchObject({ endDate: "2026-11-22", endTime: "09:00" });
  });

  it("종일 종료 날짜는 시작일보다 앞서지 않는다", () => {
    expect(run(range({ allDay: true }), "range", { type: "end", date: "2026-11-18", time: "", by: "date" }).endDate).toBe(D);
    expect(run(range({ allDay: true }), "range", { type: "end", date: "2026-11-22", time: "", by: "date" }).endDate).toBe("2026-11-22");
  });

  it("종일을 켜면 종료일을 시작일에 맞추고, 끄면 같은 날 거꾸로 된 시각을 1시간 뒤로 (23시에서 멈춤)", () => {
    expect(run(range({ endDate: "2026-11-19" }), "range", { type: "allDay", value: true })).toMatchObject({ allDay: true, endDate: D });
    expect(run(range({ allDay: true, startTime: "14:30", endTime: "00:00" }), "range", { type: "allDay", value: false })).toMatchObject({ endTime: "15:30" });
    expect(run(range({ allDay: true, startTime: "23:30", endTime: "00:00" }), "range", { type: "allDay", value: false })).toMatchObject({ endTime: "23:30" });
    // 여러 날이면 시각을 건드리지 않는다
    expect(run(range({ allDay: true, endDate: "2026-11-22", endTime: "00:00" }), "range", { type: "allDay", value: false }).endTime).toBe("00:00");
  });

  it("종일 전환에서 알림이 맞지 않으면 없음", () => {
    expect(run(range({ reminder: "HOUR_1", reminderDefaults: null }), "range", { type: "allDay", value: true }).reminder).toBe("NONE");
    expect(run(range({ reminder: "NONE" }), "range", { type: "allDay", value: true }).reminder).toBe("NONE");
  });

  it("범위 오류: 날짜 없음, 거꾸로(종일 문구 따로), 30일 상한", () => {
    expect(rangeError(range(), "range")).toBeNull();
    expect(rangeError(range({ endDate: "" }), "range")).toBe("날짜를 입력해 주세요");
    expect(rangeError(range({ endTime: "09:00" }), "range")).toBe("종료는 시작보다 뒤여야 해요");
    expect(rangeError(range({ allDay: true, endDate: "2026-11-19" }), "range")).toBe("종료일은 시작일과 같거나 뒤여야 해요");
    expect(rangeError(range({ endDate: "2026-12-20", endTime: "10:00" }), "range")).toBeNull();
    expect(rangeError(range({ endDate: "2026-12-20", endTime: "10:30" }), "range")).toBe("일정은 30일까지만 만들 수 있어요");
  });

  it("반복 종료: 처음 켜면 시작 30일 뒤, 이미 고른 날짜(시작 뒤)는 둔다", () => {
    const on = run(range({ repeat: "WEEKLY" }), "range", { type: "untilOn", value: true });
    expect(on).toMatchObject({ untilOn: true, untilDate: "2026-12-20" });
    expect(draftUntil(on)).toBe("2026-12-20");
    const kept = run(range({ repeat: "WEEKLY", untilDate: "2026-12-01" }), "range", { type: "untilOn", value: true });
    expect(kept.untilDate).toBe("2026-12-01");
    const before = run(range({ repeat: "WEEKLY", untilDate: "2026-11-01" }), "range", { type: "untilOn", value: true });
    expect(before.untilDate).toBe("2026-12-20");
    expect(draftUntil(run(on, "range", { type: "untilOn", value: false }))).toBeNull();
    expect(draftUntil({ ...on, repeat: null })).toBeNull();
  });

  it("제목 50자, 메모 500자로 자른다", () => {
    const d = run(range(), "range", { type: "title", value: "가".repeat(60) }, { type: "memo", value: "나".repeat(510) });
    expect(d.title).toHaveLength(50);
    expect(memoHint(d)).toBe("500/500");
  });

  it("(#248) 참여자: 새 일정에서 기본값 [나] 그대로 고르면 null 로 둔다", () => {
    expect(run(range(), "range", { type: "pick", value: [1], meId: 1 }).pick).toBeNull();
    expect(run(range(), "range", { type: "pick", value: [2, 1], meId: 1 }).pick).toEqual([1, 2]);
    expect(run(range({ pick: [1, 2] }), "range", { type: "pick", value: [1], meId: 1 }).pick).toEqual([1]);
    expect(run(range(), "range", { type: "pick", value: "ALL", meId: 1 }).pick).toBe("ALL");
  });

  it("색, 반복, 알림은 그대로 바꾼다", () => {
    const d = run(
      range(),
      "range",
      { type: "color", value: "#FF8A65" },
      { type: "repeat", value: "MONTHLY" },
      { type: "reminder", value: "DAY_1" },
      { type: "untilDate", value: "2027-01-01" },
    );
    expect(d).toMatchObject({ color: "#FF8A65", repeat: "MONTHLY", reminder: "DAY_1", untilDate: "2027-01-01" });
  });
});

describe("제목 오류", () => {
  it("touched 뒤 빈 제목(공백만 포함)만 오류", () => {
    expect(titleError(range({ title: " " }), false)).toBeNull();
    expect(titleError(range({ title: " " }), true)).toBe("제목을 입력해 주세요");
    expect(titleError(range({ title: "a" }), true)).toBeNull();
  });
});

describe("(#137) 처음 값과 비교", () => {
  it("같은 값이면 바뀌지 않음. 앞뒤 공백, 종일의 시각, 참여자 순서, 색 대소문자는 보지 않는다", () => {
    const a = range({ title: "a", pick: [1, 2], color: "#ff8a65" });
    expect(draftChanged(a, a)).toBe(false);
    expect(draftChanged({ ...a, title: " a ", pick: [2, 1], color: "#FF8A65" }, a)).toBe(false);
    expect(draftChanged({ ...a, allDay: true, startTime: "01:00" }, { ...a, allDay: true })).toBe(false);
    expect(draftChanged({ ...a, untilOn: true, untilDate: "2026-12-01" }, a)).toBe(false);
  });

  it("값이 바뀌면 바뀜", () => {
    const a = range();
    for (const b of [
      { ...a, title: "x" },
      { ...a, startTime: "11:00" },
      { ...a, endDate: "2026-11-21" },
      { ...a, memo: "m" },
      { ...a, repeat: "WEEKLY" as const },
      { ...a, repeat: "WEEKLY" as const, untilOn: true, untilDate: "2026-12-01" },
      { ...a, reminder: "MIN_10" as const },
      { ...a, pick: [1] },
      { ...a, color: "#FF8A65" },
      { ...a, allDay: true },
    ]) {
      expect(draftChanged(b, a)).toBe(true);
    }
  });
});

describe("일정 폼 본문", () => {
  it("draftTimes: 종일은 KST 자정 ~ 마지막 날 다음 자정, 빈 시각은 00:00", () => {
    expect(draftTimes(range({ allDay: true, endDate: "2026-11-22" }))).toEqual({ startsAt: kstToIso(D), endsAt: kstToIso("2026-11-23") });
    expect(draftTimes(range({ startTime: "", endTime: "" }))).toEqual({ startsAt: kstToIso(D), endsAt: kstToIso(D) });
    expect(draftTimes(range({ startDate: "" }))).toBeNull();
  });

  it("eventInput: 생성은 빈 메모, 알림 없음을 싣지 않는다", () => {
    const b = eventInput(range({ title: " 회의 " }), null)!;
    expect(JSON.parse(JSON.stringify(b))).toEqual({ title: "회의", startsAt: kstToIso(D, "10:00"), endsAt: kstToIso(D, "11:00"), allDay: false });
  });

  it("eventInput: 수정은 빈 메모를 '' 로 지우고, 알림을 아는 API 면 늘 싣는다", () => {
    expect(eventInput(range({ memo: "  " }), { reminder: "NONE" })).toMatchObject({ memo: "", reminder: "NONE" });
    expect(eventInput(range({ memo: " m " }), {})).toMatchObject({ memo: "m" });
    expect(eventInput(range(), {})).not.toHaveProperty("reminder");
  });

  const base = { editing: false, personal: false, showParticipants: true, currentPick: [1] as number[], initialPick: null, initialColor: null };

  it("새 일정: 참여자 늘, 고른 색, 반복은 켰을 때 종료 날짜와 함께", () => {
    const d = range({ title: "a", color: "#FF8A65", repeat: "WEEKLY", untilOn: true, untilDate: "2026-12-01" });
    const body = eventBody({ ...base, draft: d, input: eventInput(d, null)!, scope: null, series: null });
    expect(body).toMatchObject({ participants: [1], color: "#FF8A65", repeat: "WEEKLY", repeatUntil: "2026-12-01" });
    const plain = range({ title: "a" });
    const b2 = eventBody({ ...base, draft: plain, input: eventInput(plain, null)!, scope: null, series: null });
    expect(b2).not.toHaveProperty("repeat");
    expect(b2).not.toHaveProperty("color");
  });

  it("개인 팀, 참여자 줄 숨김이면 참여자를 싣지 않는다", () => {
    const d = range({ title: "a" });
    expect(eventBody({ ...base, personal: true, draft: d, input: eventInput(d, null)!, scope: null, series: null })).not.toHaveProperty("participants");
    expect(eventBody({ ...base, showParticipants: false, draft: d, input: eventInput(d, null)!, scope: null, series: null })).not.toHaveProperty(
      "participants",
    );
  });

  it("한 번짜리 수정: 바꾼 참여자, 색만", () => {
    const ev = loaded();
    const d = draftFromEvent(ev, false);
    const edit = { ...base, editing: true, initialPick: d.pick, initialColor: d.color, series: null, scope: null };
    const same = eventBody({ ...edit, draft: d, input: eventInput(d, ev)!, currentPick: d.pick });
    expect(same).not.toHaveProperty("participants");
    expect(same).not.toHaveProperty("color");
    const changed = { ...d, color: "#FF8A65" };
    const body = eventBody({ ...edit, draft: changed, input: eventInput(changed, ev)!, currentPick: [1] });
    expect(body).toMatchObject({ participants: [1], color: "#FF8A65" });
  });

  it("반복 일정 '이 일정만': 기본 본문만 (참여자, 색, 반복 없음)", () => {
    const ev = loaded({ repeat: "WEEKLY", occurrence: "2026-11-14" });
    const d = { ...draftFromEvent(ev, false), color: "#FF8A65", title: "x" };
    const input = eventInput(d, ev)!;
    expect(
      eventBody({ ...base, editing: true, draft: d, input, scope: "this", series: ev, currentPick: [1], initialPick: [1, 2], initialColor: null }),
    ).toEqual(input);
  });

  it("(QA3-M3, QA3-L1) 반복 일정 '이후 모두': 시각, 종료 날짜를 그대로 두면 보내지 않는다", () => {
    const ev = loaded({ repeat: "WEEKLY", repeatUntil: "2026-12-31", occurrence: "2026-11-14" });
    const d = draftFromEvent(ev, false);
    const input = eventInput(d, ev)!;
    expect(timesKeptOf(input, ev)).toBe(true);
    expect(sentUntilOf(d, ev)).toBeUndefined();
    const body = eventBody({
      ...base,
      editing: true,
      draft: d,
      input,
      scope: "following",
      series: ev,
      currentPick: d.pick,
      initialPick: d.pick,
      initialColor: null,
    });
    expect(body).not.toHaveProperty("startsAt");
    expect(body).not.toHaveProperty("repeatUntil");
    expect(body).toMatchObject({ repeat: "WEEKLY", title: ev.title });

    const moved = run(d, "range", { type: "start", date: "2026-11-14", time: "20:00" }, { type: "untilDate", value: "2027-01-31" });
    const input2 = eventInput(moved, ev)!;
    const body2 = eventBody({
      ...base,
      editing: true,
      draft: moved,
      input: input2,
      scope: "following",
      series: ev,
      currentPick: [1],
      initialPick: d.pick,
      initialColor: null,
    });
    expect(body2).toMatchObject({ startsAt: kstToIso("2026-11-14", "20:00"), repeatUntil: "2027-01-31", participants: [1] });
  });

  it("반복 규칙을 바꿨는지 (범위 시트 '이 일정만' 막기)", () => {
    const ev = loaded({ repeat: "WEEKLY", repeatUntil: null });
    const d = draftFromEvent(ev, false);
    expect(ruleChangedOf(d, ev)).toBe(false);
    expect(ruleChangedOf(d, null)).toBe(false);
    expect(ruleChangedOf({ ...d, repeat: "MONTHLY" }, ev)).toBe(true);
    expect(ruleChangedOf(run(d, "range", { type: "untilOn", value: true }), ev)).toBe(true);
  });

  it("반복 없는 새 일정이면 sentUntil 은 지금 값", () => {
    expect(sentUntilOf(range({ repeat: "WEEKLY", untilOn: true, untilDate: "2026-12-01" }), null)).toBe("2026-12-01");
    expect(timesKeptOf(null, loaded())).toBe(false);
  });
});

describe("(#199) 장소", () => {
  const place = { text: null, query: "숲", kakaoPlaceId: "8209184", url: "https://place.map.kakao.com/8209184" };
  const cand = {
    provider: "kakao" as const,
    kakaoPlaceId: "8209184",
    naverKey: null,
    name: "서울숲",
    address: "서울 성동구 뚝섬로 273",
    lat: 37.5444,
    lng: 127.0374,
    category: "공원",
  };

  it("불러오기, 복제 모두 장소를 채운다. 없으면 빈 값", () => {
    expect(draftFromEvent(loaded({ place }), false).place).toMatchObject({ text: "", picked: { provider: "kakao", id: "8209184", query: "숲" } });
    expect(draftFromEvent(loaded({ place }), true).place.picked?.id).toBe("8209184");
    expect(draftFromEvent(loaded(), false).place).toEqual({ text: "", picked: null });
  });

  it("적기, 고르기(그때 검색어), 지우기", () => {
    const d = run(range(), "range", { type: "placeText", value: "숲" }, { type: "placePick", value: cand, query: "숲" });
    expect(d.place).toEqual({ text: "", picked: { provider: "kakao", id: "8209184", query: "숲", name: "서울숲", address: cand.address } });
    expect(run(d, "range", { type: "placeClear" }).place).toEqual({ text: "", picked: null });
  });

  it("본문: 새 일정은 비면 생략, 수정은 비면 null. 고른 장소는 ID 와 검색어만. 빠른 추가는 장소 없음", () => {
    expect(eventInput(range(), null)).not.toHaveProperty("place");
    expect(eventInput(range(), { reminder: "NONE" })?.place).toBeNull();
    expect(eventInput(run(range(), "range", { type: "placeText", value: " 할머니 댁 " }), null)?.place).toEqual({ text: "할머니 댁" });
    expect(eventInput(run(range(), "range", { type: "placePick", value: cand, query: "숲" }), null)?.place).toEqual({ kakaoPlaceId: "8209184", query: "숲" });
    expect(quickInput(day())).not.toHaveProperty("place");
  });

  it("장소만 바꿔도 작성 중(이탈 확인)", () => {
    const first = range();
    expect(draftChanged(run(first, "range", { type: "placeText", value: "집" }), first)).toBe(true);
    expect(draftChanged(run(first, "range", { type: "placeText", value: " " }), first)).toBe(false);
  });

  it('반복 "이 일정만" 수정도 장소를 싣는다 (회차 예외)', () => {
    const d = run(draftFromEvent(loaded({ repeat: "WEEKLY", occurrence: "2026-11-14", place }), false), "range", { type: "placeText", value: "을지로" });
    const input = eventInput(d, { reminder: "NONE" })!;
    const body = eventBody({
      draft: d,
      input,
      scope: "this",
      series: { startsAt: input.startsAt, endsAt: input.endsAt, repeat: "WEEKLY", repeatUntil: null },
      editing: true,
      personal: false,
      showParticipants: true,
      currentPick: null,
      initialPick: null,
      initialColor: null,
    });
    expect(body.place).toEqual({ text: "을지로" });
  });
});

describe("(#450) AI 비서 [고치기] 로 연 새 일정 폼", () => {
  it("participants(쉼표 id) 와 place(직접 적은 장소, 100자) 를 채운다. 없으면 기본([나], 장소 없음)", () => {
    const q = new URLSearchParams({ title: "강남 회식", participants: "3,5,x", place: ` ${"강".repeat(120)} `, from: "assistant" });
    const d = newDraft({ start: kstToIso(D, "19:00"), end: kstToIso(D, "20:00"), query: q });
    expect(d.pick).toEqual([3, 5]);
    expect(d.place).toEqual({ text: "강".repeat(100), picked: null });
    expect(d.title).toBe("강남 회식");
    const plain = newDraft({ today: D, query: new URLSearchParams() });
    expect(plain.pick).toBeNull();
    expect(plain.place).toEqual({ text: "", picked: null });
  });
});

// (#566, D-298) 시작 날짜를 음력으로 고르기
describe("음력으로 고르기", () => {
  const base = { editing: false, personal: false, showParticipants: true, currentPick: [1] as number[], initialPick: null, initialColor: null };
  // 2026-11-20 = 음력 10월 12일, 2026-11-24 = 음력 10월 16일
  it("음력으로 바꾸면 지금 시작 날짜의 음력, 양력으로 바꾸면 날짜는 그대로 두고 음력만 끈다", () => {
    const d = run(range(), "range", { type: "calendar", value: "LUNAR" });
    expect(d.lunar).toEqual({ year: 2026, month: 10, day: 12, leap: false });
    expect(d.startDate).toBe(D);
    const back = run(d, "range", { type: "calendar", value: "SOLAR" });
    expect(back.lunar).toBeNull();
    expect(back.startDate).toBe(D);
  });

  it("음력 날짜를 고르면 그 양력으로 시작을 옮기고 길이를 지킨다 (시각 일정, 여러 날 종일)", () => {
    const timed = run(
      range({ endTime: "12:30" }),
      "range",
      { type: "calendar", value: "LUNAR" },
      { type: "lunar", value: { year: 2026, month: 10, day: 16, leap: false } },
    );
    expect(timed).toMatchObject({ startDate: "2026-11-24", startTime: "10:00", endDate: "2026-11-24", endTime: "12:30" });
    const multi = run(
      range({ allDay: true, endDate: "2026-11-22" }),
      "range",
      { type: "calendar", value: "LUNAR" },
      { type: "lunar", value: { year: 2026, month: 10, day: 16, leap: false } },
    );
    expect(multi).toMatchObject({ startDate: "2026-11-24", endDate: "2026-11-26" });
    expect(lunarError(multi)).toBeNull();
  });

  it("없는 날(29일 달의 30일, 그해에 없는 윤달)은 날짜를 옮기지 않고 오류 한 줄로 막는다", () => {
    const d = run(range(), "range", { type: "calendar", value: "LUNAR" }, { type: "lunar", value: { year: 2026, month: 2, day: 30, leap: false } });
    expect(d.startDate).toBe(D);
    expect(lunarError(d)).toBe("음력 2026년 2월은 29일까지예요");
    const leap = run(range(), "range", { type: "calendar", value: "LUNAR" }, { type: "lunar", value: { year: 2026, month: 6, day: 1, leap: true } });
    expect(lunarError(leap)).toBe("음력 2026년에는 윤6월이 없어요");
    expect(lunarError(range())).toBeNull();
    // 윤달이 있는 해면 윤달로 옮긴다 (2025 윤6월 1일 = 7월 25일)
    const ok = run(range(), "range", { type: "calendar", value: "LUNAR" }, { type: "lunar", value: { year: 2025, month: 6, day: 1, leap: true } });
    expect(ok.startDate).toBe("2025-07-25");
  });

  it("본문: 새 일정은 켰을 때만 lunarInput: true, 수정은 늘 싣고, 반복 이 일정만에는 싣지 않는다. 바꾸면 작성 중", () => {
    const d = run(range({ title: "제사" }), "range", { type: "calendar", value: "LUNAR" });
    expect(eventBody({ ...base, draft: d, input: eventInput(d, null)!, scope: null, series: null })).toMatchObject({ lunarInput: true });
    const plain = range({ title: "a" });
    expect(eventBody({ ...base, draft: plain, input: eventInput(plain, null)!, scope: null, series: null })).not.toHaveProperty("lunarInput");
    const ev = loaded({ lunarInput: true });
    const edit = draftFromEvent(ev, false);
    expect(edit.lunar).toEqual({ year: 2026, month: 10, day: 6, leap: false });
    const off = run(edit, "range", { type: "calendar", value: "SOLAR" });
    expect(draftChanged(off, edit)).toBe(true);
    expect(eventBody({ ...base, editing: true, draft: off, input: eventInput(off, ev)!, scope: null, series: null })).toMatchObject({ lunarInput: false });
    const series = { startsAt: ev.startsAt, endsAt: ev.endsAt, repeat: "WEEKLY" as const, repeatUntil: null };
    expect(eventBody({ ...base, editing: true, draft: edit, input: eventInput(edit, ev)!, scope: "this", series })).not.toHaveProperty("lunarInput");
    expect(eventBody({ ...base, editing: true, draft: edit, input: eventInput(edit, ev)!, scope: "following", series })).toMatchObject({ lunarInput: true });
  });

  it("볼까 [고치기] 주소 lunar=1 은 음력으로 연다", () => {
    const q = new URLSearchParams({ lunar: "1" });
    expect(newDraft({ start: kstToIso("2026-11-24", "10:00"), end: kstToIso("2026-11-24", "11:00"), query: q }).lunar).toEqual({
      year: 2026,
      month: 10,
      day: 16,
      leap: false,
    });
  });
});

describe("새 일정 기본 알림 (#620, D-304)", () => {
  const MINE = { timed: "HOUR_1", allDay: "DAY_BEFORE_0900" } as const;
  const received = (d: EventDraft) => applyDraft(d, { type: "reminderDefaults", value: MINE }, "day");

  it("고르지 않은 새 일정은 기본 알림으로 시작하고, 종일을 바꾸면 그쪽 기본값을 따라간다", () => {
    const d = received(quickDraft(D));
    expect(d.reminder).toBe("HOUR_1");
    const allDay = applyDraft(d, { type: "allDay", value: true }, "day");
    expect(allDay.reminder).toBe("DAY_BEFORE_0900");
    expect(applyDraft(allDay, { type: "allDay", value: false }, "day").reminder).toBe("HOUR_1");
  });

  it("고르지 않았으면 보내지 않고(서버가 채운다), 직접 고른 없음은 보낸다", () => {
    const d = { ...received(quickDraft(D)), title: "a" };
    expect(quickInput(d)).not.toHaveProperty("reminder");
    expect(eventInput(d, null)).not.toHaveProperty("reminder");
    const none = applyDraft(d, { type: "reminder", value: "NONE" }, "day");
    expect(quickInput(none).reminder).toBe("NONE");
    expect(eventInput(none, null)?.reminder).toBe("NONE");
  });

  it("직접 고른 뒤 늦게 온 기본 알림은 고른 값을 덮지 않는다", () => {
    const picked = applyDraft(quickDraft(D), { type: "reminder", value: "MIN_10" }, "day");
    expect(received(picked).reminder).toBe("MIN_10");
  });

  it("'자세히' 로 넘어가도 직접 고른 없음은 유지되고, 고르지 않았으면 기본 알림을 따른다", () => {
    const none = applyDraft(received(quickDraft(D)), { type: "reminder", value: "NONE" }, "day");
    expect(received(newDraft({ today: D, query: quickDetailQuery(none) })).reminder).toBe("NONE");
    expect(received(newDraft({ today: D, query: quickDetailQuery(received(quickDraft(D))) })).reminder).toBe("HOUR_1");
  });

  it("복제한 일정은 원본 알림 그대로 보낸다", () => {
    const copy = received(draftFromEvent(loaded({ reminder: "NONE" }), true));
    expect(copy.reminder).toBe("NONE");
    expect(eventInput(copy, null)?.reminder).toBe("NONE");
  });
});
