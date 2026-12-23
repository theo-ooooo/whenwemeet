// @vitest-environment happy-dom
// (#172, #586) 달력 위 같이 쓰기 입구: 보여 줄 것 고르기와 초대 권유 줄 (D-306)
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GroupDetail, GroupSummary } from "@/lib/types";
import { TogetherHint, togetherHintOf } from "../TogetherHint";

const detail = (type: "PERSONAL" | "TEAM", members = 1) =>
  ({ id: 7, type, publicCode: "teamcode", members: Array(members).fill({}) }) as unknown as GroupDetail;
const summary = (over: Partial<GroupSummary>) => ({ id: 7, type: "TEAM", publicCode: "teamcode", memberCount: 1, ...over }) as GroupSummary;
const mine = summary({ id: 1, type: "PERSONAL", publicCode: "personal" });
const INVITE = "/team?invite=1&team=teamcode";

describe("togetherHintOf", () => {
  it("권유할 때가 아니면 기존 입구: 팀이 없으면 시작, 혼자인 팀이면 초대", () => {
    expect(togetherHintOf(detail("PERSONAL"), [mine])).toEqual({ kind: "start" });
    expect(togetherHintOf(detail("PERSONAL"), [mine, summary({})])).toBeNull();
    expect(togetherHintOf(detail("TEAM"), null)).toEqual({ kind: "invite", groupId: 7 });
    expect(togetherHintOf(detail("TEAM", 2), null)).toBeNull();
  });

  it("권유: 팀이 없으면 팀 만들기로, 혼자인 팀이 있으면 어느 달력에서든 그 팀 초대로", () => {
    expect(togetherHintOf(detail("PERSONAL"), [mine], "SHOW")).toMatchObject({ kind: "nudge", href: "/groups/new" });
    expect(togetherHintOf(detail("PERSONAL"), [mine, summary({})], "SHOW")).toMatchObject({ kind: "nudge", href: INVITE });
    expect(togetherHintOf(detail("TEAM"), null, "SHOW")).toMatchObject({ kind: "nudge", href: INVITE });
    expect(togetherHintOf(detail("PERSONAL"), [mine, summary({ hidden: { reason: "x", hiddenAt: "x" } })], "SHOW")).toBeNull();
  });

  it("닫은 동안에는 기존 입구도 없다", () => {
    expect(togetherHintOf(detail("PERSONAL"), [mine], "CLOSED")).toBeNull();
    expect(togetherHintOf(detail("TEAM"), null, "CLOSED")).toBeNull();
  });
});

describe("TogetherHint 권유 줄 (#586)", () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it("예전에 입구를 닫은 기기에도 보이고, × 는 서버에 닫기를 부른다", () => {
    localStorage.setItem("wwm.hint.start", "1");
    const onCloseNudge = vi.fn();
    render(<TogetherHint hint={{ kind: "nudge", href: "/groups/new", action: "팀 만들기" }} onCloseNudge={onCloseNudge} />);
    expect(screen.getByRole("link", { name: /같이 볼 사람 있어요/ }).getAttribute("href")).toBe("/groups/new");
    fireEvent.click(screen.getByRole("button", { name: "안내 닫기" }));
    expect(onCloseNudge).toHaveBeenCalledOnce();
  });
});
