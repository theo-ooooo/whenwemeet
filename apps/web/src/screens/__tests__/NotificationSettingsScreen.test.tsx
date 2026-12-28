// @vitest-environment happy-dom
// (#277) 알림 설정: "주간 요약"(기본 켬)과 "다 같이 비는 시간"(조용한 팀 깨우기, 기본 끔 D-204) 토글이 보이고 바꾼 키만 저장, 실패하면 되돌림
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MyNotificationSettings } from "@/lib/types";

const mutate = vi.fn<(input: Partial<MyNotificationSettings>) => Promise<unknown>>();
const show = vi.fn();
const maybeOpenPushPrompt = vi.fn();
let data: MyNotificationSettings | null;
const setData = vi.fn((next: MyNotificationSettings) => {
  data = next;
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn() }) }));
vi.mock("@/components/Toast", () => ({ useToast: () => ({ show }) }));
vi.mock("@/components/ReminderPicker", () => ({ usePushNote: () => "알림은 앱에서 받을 수 있어요" }));
vi.mock("@/lib/app-bridge", () => ({ appSupportsPush: () => false, openAppSettings: vi.fn(), requestPushStatus: vi.fn() }));
vi.mock("@/lib/push", () => ({ canAskPermission: () => false, recordPrompt: vi.fn(), maybeOpenPushPrompt: () => maybeOpenPushPrompt() }));
vi.mock("@/lib/usePushSync", () => ({ usePushRegistrar: () => vi.fn(), usePushSync: vi.fn() }));
vi.mock("@/hooks", () => ({
  messageOf: (e: { message?: string } | null, fallback: string) => e?.message || fallback,
  useNotificationSettings: () => ({ data, error: null, isLoading: false, refetch: vi.fn(), setData }),
  useUpdateNotificationSettings: () => ({ mutate, isPending: false, error: null }),
}));

vi.mock("../notification-settings/DefaultReminderGroup", () => ({ DefaultReminderGroup: () => null }));

const { NotificationSettingsScreen } = await import("../NotificationSettingsScreen");

const DEFAULTS: MyNotificationSettings = {
  reminder: true,
  change: true,
  anniversary: true,
  join: true,
  weekly: true,
  weeklyNudge: false,
  poll: true,
  notice: true,
  morning: false,
  morningTime: "08:00",
};
const switchOf = (name: string) => screen.getByRole("switch", { name: new RegExp(`^${name}`) });

describe("NotificationSettingsScreen (#277)", () => {
  beforeEach(() => {
    data = { ...DEFAULTS };
    mutate.mockReset();
    show.mockReset();
    maybeOpenPushPrompt.mockReset();
    setData.mockClear();
  });
  afterEach(cleanup);

  it("받을 알림 9줄. 주간 요약은 켬, 다 같이 비는 시간은 끔, (#189) 약속 투표는 켬, (#528) 공지는 켬", () => {
    render(<NotificationSettingsScreen />);
    expect(screen.getAllByRole("switch")).toHaveLength(9);
    expect(switchOf("공지").getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("새 기능, 점검 같은 언제볼까 소식을 알려 드려요")).toBeTruthy();
    expect(switchOf("약속 투표").getAttribute("aria-checked")).toBe("true");
    expect(switchOf("주간 요약").getAttribute("aria-checked")).toBe("true");
    expect(switchOf("다 같이 비는 시간").getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("월요일 아침 9시에 그 주 일정을 알려 드려요")).toBeTruthy();
  });

  it("다 같이 비는 시간을 켜면 그 키만 PATCH, 응답으로 맞춘다", async () => {
    mutate.mockResolvedValue({ ok: true, data: { ...DEFAULTS, weeklyNudge: true }, error: null });
    render(<NotificationSettingsScreen />);
    await act(async () => {
      fireEvent.click(switchOf("다 같이 비는 시간"));
    });
    expect(mutate).toHaveBeenCalledWith({ weeklyNudge: true });
    expect(setData).toHaveBeenLastCalledWith({ ...DEFAULTS, weeklyNudge: true });
  });

  it("주간 요약 저장이 실패하면 되돌리고 토스트", async () => {
    mutate.mockResolvedValue({ ok: false, data: null, error: { message: "" } });
    render(<NotificationSettingsScreen />);
    await act(async () => {
      fireEvent.click(switchOf("주간 요약"));
    });
    expect(mutate).toHaveBeenCalledWith({ weekly: false });
    expect(setData).toHaveBeenLastCalledWith(DEFAULTS);
    expect(show).toHaveBeenCalledWith("알림 설정을 바꾸지 못했어요. 다시 시도해 주세요");
  });

  it("(#528) 공지를 끄면 notice 만 PATCH", async () => {
    mutate.mockResolvedValue({ ok: true, data: { ...DEFAULTS, notice: false }, error: null });
    render(<NotificationSettingsScreen />);
    await act(async () => {
      fireEvent.click(switchOf("공지"));
    });
    expect(mutate).toHaveBeenCalledWith({ notice: false });
    expect(setData).toHaveBeenLastCalledWith({ ...DEFAULTS, notice: false });
  });

  const timeRow = () => screen.queryByRole("button", { name: /^받는 시각/ });
  const click = (el: Element) =>
    act(async () => {
      fireEvent.click(el);
    });

  it("(#588) 오늘 일정은 기본 끔이고 시각 줄이 없다. 켜면 저장하고 알림 허용 안내를 부른다", async () => {
    mutate.mockResolvedValue({ ok: true, data: { ...DEFAULTS, morning: true }, error: null });
    const view = render(<NotificationSettingsScreen />);
    expect(switchOf("오늘 일정").getAttribute("aria-checked")).toBe("false");
    expect(timeRow()).toBeNull();
    await click(switchOf("오늘 일정"));
    expect(mutate).toHaveBeenCalledWith({ morning: true });
    expect(maybeOpenPushPrompt).toHaveBeenCalledTimes(1);
    view.rerender(<NotificationSettingsScreen />);
    expect(timeRow()?.textContent).toContain("오전 8:00");
  });

  it("(#588) 시각을 고르면 morningTime 만 바로 저장한다", async () => {
    data = { ...DEFAULTS, morning: true };
    mutate.mockResolvedValue({ ok: true, data: { ...DEFAULTS, morning: true, morningTime: "07:30" }, error: null });
    render(<NotificationSettingsScreen />);
    await click(timeRow()!);
    expect(screen.getAllByRole("radio")).toHaveLength(14);
    await click(screen.getByRole("radio", { name: "오전 7:30" }));
    expect(mutate).toHaveBeenCalledWith({ morningTime: "07:30" });
    expect(setData).toHaveBeenLastCalledWith({ ...DEFAULTS, morning: true, morningTime: "07:30" });
    expect(maybeOpenPushPrompt).not.toHaveBeenCalled();
  });

  it("(#588) 시각 저장이 실패하면 되돌리고 토스트", async () => {
    data = { ...DEFAULTS, morning: true };
    mutate.mockResolvedValue({ ok: false, data: null, error: { message: "" } });
    render(<NotificationSettingsScreen />);
    await click(timeRow()!);
    await click(screen.getByRole("radio", { name: "오전 9:00" }));
    expect(setData).toHaveBeenLastCalledWith({ ...DEFAULTS, morning: true });
    expect(show).toHaveBeenCalledWith("알림 설정을 바꾸지 못했어요. 다시 시도해 주세요");
  });

  it("(#588) 옛 API 응답(morning, morningTime 없음)은 토글 끔, 시각 줄 숨김", () => {
    const { morning, morningTime, ...old } = DEFAULTS;
    void morning;
    void morningTime;
    data = old as MyNotificationSettings;
    render(<NotificationSettingsScreen />);
    expect(switchOf("오늘 일정").getAttribute("aria-checked")).toBe("false");
    expect(timeRow()).toBeNull();
  });
});
