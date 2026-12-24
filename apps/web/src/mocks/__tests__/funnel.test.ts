import { beforeEach, describe, expect, it } from "vitest";
import { mockHandle } from "../handler";
import { ME_ID } from "../fixtures";
import { resetStore } from "../routes/shared";

type Funnel = { countedSince: string | null; sources: { source: string; views: number; logins: number; joins: number | null }[] };

const post = (body: Record<string, unknown>, userId: number | null = null) =>
  mockHandle({ method: "POST", path: "/funnel", query: new URLSearchParams(), body, userId });
const funnel = () =>
  (mockHandle({ method: "GET", path: "/admin/stats", query: new URLSearchParams(), body: null, userId: ME_ID }).body as { data: { funnel: Funnel } }).data
    .funnel;

describe("목 초대 깔때기 (#585)", () => {
  beforeEach(() => resetStore());

  it("비로그인 요청만 대시보드 합계에 더한다", () => {
    const before = funnel().sources[0].views;
    expect(post({ source: "INVITE", step: "VIEW" }).status).toBe(200);
    expect(post({ source: "INVITE", step: "VIEW" }, ME_ID).status).toBe(200);
    expect(funnel().sources[0].views).toBe(before + 1);
  });

  it("모르는 값은 400", () => {
    expect(post({ source: "KAKAO", step: "VIEW" }).status).toBe(400);
    expect(post({ source: "INVITE" }).status).toBe(400);
  });

  it("응답은 늘 세 줄, 소개 페이지 합류는 null", () => {
    expect(funnel().sources.map((s) => [s.source, s.joins === null])).toEqual([
      ["INVITE", false],
      ["EVENT_SHARE", false],
      ["WELCOME", true],
    ]);
  });
});
