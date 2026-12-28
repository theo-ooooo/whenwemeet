import { describe, expect, it } from "vitest";
import { funnelRows, funnelSinceNote } from "../admin-stats";
import type { AdminFunnelSource } from "../types";

describe("초대 깔때기 표 (#585)", () => {
  const sources: AdminFunnelSource[] = [
    { source: "INVITE", views: 40, logins: 10, signups: 4, joins: 8, saves: null, activated: 2 },
    { source: "EVENT_SHARE", views: 0, logins: 0, signups: 0, joins: 0, saves: 7, activated: 0 },
    { source: "WELCOME", views: 3, logins: 1, signups: 6, joins: null, saves: null, activated: 3 },
  ];
  const FROM = "2026-12-18";
  const table = funnelRows({ countedSince: FROM, sources }, FROM);
  const cellsOf = (column: number) => table.map((r) => [r.label, r.cells[column].count, r.cells[column].percent]);

  it("앞 단계 대비 비율: 팀 합류는 비율 없음, 일정은 합류 대비", () => {
    expect(cellsOf(0)).toEqual([
      ["열람", 40, null],
      ["로그인 누름", 10, 25],
      ["새로 가입", 4, 40],
      ["팀 합류", 8, null],
      ["내 달력에 담기", null, null],
      ["7일 안 일정 추가", 2, 25],
    ]);
  });

  it("(#587) 내 달력에 담기는 일정 공유 칸만 값이 있고 비율이 없다", () => {
    const row = table.find((r) => r.label === "내 달력에 담기")!;
    expect(row.cells.map((c) => c.count)).toEqual([null, 7, null]);
    expect(row.cells.map((c) => c.percent)).toEqual([null, null, null]);
  });

  it("분모가 0 이면 비율을 숨긴다", () => {
    expect(table.map((r) => r.cells[1].percent)).toEqual([null, null, null, null, null, null]);
  });

  it("로그인 누름을 기간 도중부터 셌으면 기간 전체인 가입과 견주지 않는다", () => {
    const signups = (countedSince: string | null) => funnelRows({ countedSince, sources }, FROM)[2].cells[0];
    expect(signups("2026-11-01")).toEqual({ count: 4, percent: 40 });
    expect(signups("2026-12-19")).toEqual({ count: 4, percent: null });
    expect(signups(null)).toEqual({ count: 4, percent: null });
  });

  it("소개 페이지: 앱 가입이 섞인 가입은 비율 없음, 합류 칸 없음, 일정은 가입 대비", () => {
    expect(cellsOf(2).slice(2)).toEqual([
      ["새로 가입", 6, null],
      ["팀 합류", null, null],
      ["내 달력에 담기", null, null],
      ["7일 안 일정 추가", 3, 50],
    ]);
  });

  it("센 날이 기간 첫날보다 늦거나 없을 때만 안내", () => {
    expect(funnelSinceNote(null, "2026-12-18")).toBe("아직 센 열람이 없어요");
    expect(funnelSinceNote("2026-12-21", "2026-12-18")).toBe("열람과 로그인은 12.21 부터 셌어요");
    expect(funnelSinceNote("2026-12-18", "2026-12-18")).toBeNull();
    expect(funnelSinceNote("2026-11-01", "2026-12-18")).toBeNull();
  });
});
