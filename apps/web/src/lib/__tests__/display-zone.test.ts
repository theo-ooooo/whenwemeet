import { afterEach, describe, expect, it } from "vitest";
import { clockText, dateKeyOf, formatEventTime, kstToIso, setDisplayZone, timeOf, todayKey, zoneNotice } from "../date";
import { allDayFromApi, allDayToApi } from "../all-day-zone";

// (#607) 기기 시간대 표시. 저장값(UTC ISO)은 그대로, 화면 글자만 표시 시간대를 따른다
afterEach(() => setDisplayZone("Asia/Seoul"));

describe("표시 시간대", () => {
  it("한국이면 지금처럼 KST", () => {
    expect(timeOf("2026-12-09T06:30:00.000Z")).toBe("15:30");
    expect(kstToIso("2026-12-09", "15:30")).toBe("2026-12-09T06:30:00.000Z");
  });

  it("LA 에서는 같은 순간을 현지 시각으로 (겨울 -8)", () => {
    setDisplayZone("America/Los_Angeles");
    expect(timeOf("2026-12-09T06:30:00.000Z")).toBe("22:30");
    expect(dateKeyOf("2026-12-09T06:30:00.000Z")).toBe("2026-12-08");
    expect(clockText("2026-12-09T06:30:00.000Z")).toBe("오후 10:30");
  });

  it("LA 에서 입력한 시각은 LA 시각으로 저장 (여름 -7)", () => {
    setDisplayZone("America/Los_Angeles");
    expect(kstToIso("2026-07-01", "09:00")).toBe("2026-07-01T16:00:00.000Z");
    expect(kstToIso("2026-12-01", "09:00")).toBe("2026-12-01T17:00:00.000Z");
  });

  it("서머타임 바뀌는 날 앞뒤로 왕복이 맞다", () => {
    setDisplayZone("America/New_York");
    // 2026-03-08 02:00 에 03:00 으로 넘어간다
    expect(kstToIso("2026-03-08", "01:30")).toBe("2026-03-08T06:30:00.000Z");
    expect(kstToIso("2026-03-08", "03:30")).toBe("2026-03-08T07:30:00.000Z");
    expect(timeOf("2026-03-08T07:30:00.000Z")).toBe("03:30");
    // 2026-11-01 02:00 에 01:00 으로 돌아간다
    expect(timeOf("2026-11-01T05:30:00.000Z")).toBe("01:30");
    expect(timeOf("2026-11-01T06:30:00.000Z")).toBe("01:30");
  });

  it("오늘 날짜도 표시 시간대 기준", () => {
    setDisplayZone("Europe/London");
    const now = Date.parse("2026-12-09T23:30:00.000Z");
    expect(todayKey(now)).toBe("2026-12-09");
    setDisplayZone("Asia/Seoul");
    expect(todayKey(now)).toBe("2026-12-10");
  });
});

describe("종일 일정은 시간대와 무관하게 같은 날짜", () => {
  // 서버는 종일을 KST 자정으로 저장한다: 12월 25일 종일 = 2026-12-24T15:00Z ~ 2026-12-25T15:00Z
  const stored = { id: 1, allDay: true, startsAt: "2026-12-24T15:00:00.000Z", endsAt: "2026-12-25T15:00:00.000Z", seriesStartsAt: null };

  it("LA 에서 받으면 현지 자정으로 옮겨 12월 25일 종일로 보인다", () => {
    setDisplayZone("America/Los_Angeles");
    const shown = allDayFromApi({ events: [stored] }) as { events: (typeof stored)[] };
    expect(dateKeyOf(shown.events[0].startsAt)).toBe("2026-12-25");
    expect(formatEventTime(shown.events[0].startsAt, shown.events[0].endsAt, true)).toBe("종일");
  });

  it("보낼 때는 다시 KST 자정으로 (왕복 그대로)", () => {
    setDisplayZone("America/Los_Angeles");
    const shown = allDayFromApi(stored);
    expect(allDayToApi(shown)).toEqual(stored);
    expect(allDayToApi({ allDay: true, startsAt: kstToIso("2026-12-25"), endsAt: kstToIso("2026-12-26") })).toEqual({
      allDay: true,
      startsAt: "2026-12-24T15:00:00.000Z",
      endsAt: "2026-12-25T15:00:00.000Z",
    });
  });

  it("시간 일정과 한국 시간대는 건드리지 않는다", () => {
    setDisplayZone("America/Los_Angeles");
    const timed = { allDay: false, startsAt: "2026-12-24T15:00:00.000Z", endsAt: "2026-12-24T16:00:00.000Z" };
    expect(allDayFromApi(timed)).toEqual(timed);
    setDisplayZone("Asia/Seoul");
    expect(allDayFromApi(stored)).toBe(stored);
  });
});

describe("시간대 안내", () => {
  it("한국이면 안내 없음", () => {
    expect(zoneNotice(Date.parse("2026-12-09T00:00:00.000Z"))).toBeNull();
  });

  it("해외면 시간대 이름과 한국과의 시차", () => {
    setDisplayZone("America/Los_Angeles");
    expect(zoneNotice(Date.parse("2026-12-09T00:00:00.000Z"))).toEqual({ zone: "America/Los_Angeles", name: "미 태평양 시간", diff: "한국보다 17시간 느려요" });
    setDisplayZone("Asia/Kolkata");
    expect(zoneNotice(Date.parse("2026-12-09T00:00:00.000Z"))?.diff).toBe("한국보다 3시간 30분 느려요");
    setDisplayZone("Pacific/Auckland");
    expect(zoneNotice(Date.parse("2026-12-09T00:00:00.000Z"))?.diff).toBe("한국보다 4시간 빨라요");
    setDisplayZone("Asia/Tokyo");
    expect(zoneNotice(Date.parse("2026-12-09T00:00:00.000Z"))?.diff).toBe("한국과 같은 시각이에요");
  });
});
