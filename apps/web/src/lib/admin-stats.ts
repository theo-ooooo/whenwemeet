// (#537) 관리자 대시보드 표기 (D-290). 단위 테스트 대상이라 React 를 import 하지 않는다
import type { AdminFunnelSource, AdminStats, AdminStatsRange, FunnelSource } from "./types";

/** URL `?range=` (기본 7) */
export function statsRangeOf(raw: string | null): AdminStatsRange {
  return raw === "30" ? 30 : 7;
}

/** 'YYYY-MM-DD' → '11.25' */
export function statsDayLabel(day: string): string {
  return `${Number(day.slice(5, 7))}.${Number(day.slice(8, 10))}`;
}

/** 막대 높이 비율 0~1. 최댓값이 0 이면 모두 0 */
export function barRatios(values: readonly number[]): number[] {
  const max = Math.max(0, ...values);
  return values.map((v) => (max === 0 ? 0 : v / max));
}

/** 막대 그래프 x 축 글자를 몇 칸마다 둘지 (7일은 매일, 30일은 5일마다. 마지막 날은 늘) */
export function axisLabelEvery(count: number): number {
  return count <= 10 ? 1 : 5;
}

export function showAxisLabel(index: number, count: number): boolean {
  return index === count - 1 || index % axisLabelEvery(count) === 0;
}

/** 쓰는 곳 막대: 사람 수와 전체 사용자 대비 비율(정수 %). 한 사람이 여러 기종이면 합이 100 을 넘는다 */
export function platformRows(stats: Pick<AdminStats, "platforms" | "totals">): { key: string; label: string; count: number; percent: number }[] {
  const total = stats.totals.users;
  const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 100));
  const p = stats.platforms;
  return [
    { key: "ios", label: "iOS", count: p.ios, percent: pct(p.ios) },
    { key: "android", label: "Android", count: p.android, percent: pct(p.android) },
    { key: "web", label: "웹", count: p.web, percent: pct(p.web) },
    { key: "unknown", label: "앱 (기종 모름)", count: p.unknown, percent: pct(p.unknown) },
  ];
}

/** (#585) 초대 깔때기 열 이름 */
export const FUNNEL_SOURCE_LABEL: Record<FunnelSource, string> = { INVITE: "초대 링크", EVENT_SHARE: "일정 공유", WELCOME: "소개 페이지" };

/** count 가 null 이면 해당 없는 칸, percent 가 null 이면 비율 숨김 */
export type FunnelCell = { count: number | null; percent: number | null };

/** 앞 단계 대비 정수 %. 분모가 없거나 0 이면 null */
export function funnelPercent(part: number, whole: number | null): number | null {
  return whole ? Math.round((part / whole) * 100) : null;
}

/** 열람, 로그인 누름을 기간 첫날부터 다 셌는지. 아니면 가입(기간 전체)과 견줄 수 없다 */
function countedWholeRange(countedSince: string | null, from: string): boolean {
  return countedSince !== null && countedSince <= from;
}

/**
 * 행마다 곳별 칸. 분모와 분자가 같은 사람들을 셀 때만 비율을 준다:
 * 팀 합류에는 기존 사용자가, 소개 페이지 가입에는 앱에서 바로 가입한 사람이 들어 비율이 없다. 가입은 로그인 누름을 기간 전체로 셌을 때만.
 * 일정은 합류 대비(합류가 없는 소개 페이지는 가입 대비)
 */
export function funnelRows({ countedSince, sources }: AdminStats["funnel"], from: string): { key: string; label: string; cells: FunnelCell[] }[] {
  const whole = countedWholeRange(countedSince, from);
  const row = (key: string, label: string, cell: (s: AdminFunnelSource) => FunnelCell) => ({ key, label, cells: sources.map(cell) });
  return [
    row("views", "열람", (s) => ({ count: s.views, percent: null })),
    row("logins", "로그인 누름", (s) => ({ count: s.logins, percent: funnelPercent(s.logins, s.views) })),
    row("signups", "새로 가입", (s) => ({ count: s.signups, percent: whole && s.joins !== null ? funnelPercent(s.signups, s.logins) : null })),
    row("joins", "팀 합류", (s) => ({ count: s.joins, percent: null })),
    // (#587) 기존 사용자도 담으므로 비율 없음
    row("saves", "내 달력에 담기", (s) => ({ count: s.saves ?? null, percent: null })),
    row("activated", "7일 안 일정 추가", (s) => ({ count: s.activated, percent: funnelPercent(s.activated, s.joins ?? s.signups) })),
  ];
}

/** 열람, 로그인 누름을 기간 도중부터 셌거나 아직 없으면 알리는 문구. 기간 전체를 셌으면 null. from 은 기간 첫날 */
export function funnelSinceNote(countedSince: string | null, from: string): string | null {
  if (countedSince === null) return "아직 센 열람이 없어요";
  return !countedWholeRange(countedSince, from) ? `열람과 로그인은 ${statsDayLabel(countedSince)} 부터 셌어요` : null;
}

/** 숫자 천 단위 쉼표 */
export function statNumber(n: number): string {
  return n.toLocaleString("ko-KR");
}
