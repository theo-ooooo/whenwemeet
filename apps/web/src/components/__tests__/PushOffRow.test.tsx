// @vitest-environment happy-dom
// (#621) 달력 위 "알림이 꺼져 있어요" 한 줄: 꺼진 앱에만 보이고, 누르면 설정이나 권한 창, 허용하면 사라진다 (D-305)
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PushStatus } from "@/lib/app-bridge";

const openAppSettings = vi.fn();
const requestPushStatus = vi.fn();
vi.mock("@/lib/app-bridge", () => ({ appSupportsPush: () => true, openAppSettings, requestPushStatus }));
vi.mock("@/hooks", () => ({
  useRegisterPushDevice: () => ({ mutate: async () => ({ ok: true }) }),
  useRemovePushDevice: () => ({ mutate: async () => ({ ok: true }) }),
}));

const { notePushStatus, recordPrompt, resetPromptStateForTest } = await import("@/lib/push");
const { PushOffRow } = await import("../PushOffRow");
const status = (over: Partial<PushStatus>): PushStatus => ({
  id: "p1",
  permission: "denied",
  canAskAgain: false,
  token: null,
  platform: "IOS",
  appVersion: "1.3.0",
  ...over,
});
const turnOn = () => screen.queryByRole("button", { name: /알림이 꺼져 있어요/ });

describe("PushOffRow (#621)", () => {
  beforeEach(() => {
    localStorage.clear();
    resetPromptStateForTest();
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it("상태를 모르거나 받는 기기에는 없다. 꺼진 것을 알면 보이고 누르면 기기 설정", () => {
    render(<PushOffRow />);
    expect(turnOn()).toBeNull();
    act(() => notePushStatus(status({})));
    fireEvent.click(turnOn()!);
    expect(openAppSettings).toHaveBeenCalledOnce();
    act(() => notePushStatus(status({ permission: "granted", token: "ExponentPushToken[a]" })));
    expect(turnOn()).toBeNull();
  });

  it("다시 물을 수 있으면 권한 창을 띄우고, 허용하면 사라진다", async () => {
    recordPrompt("accepted");
    requestPushStatus.mockResolvedValue(status({ permission: "granted", token: "ExponentPushToken[a]" }));
    render(<PushOffRow />);
    act(() => notePushStatus(status({ canAskAgain: true })));
    await act(async () => {
      fireEvent.click(turnOn()!);
    });
    expect(requestPushStatus).toHaveBeenCalledWith("request");
    expect(turnOn()).toBeNull();
  });

  it("닫으면 상태를 다시 읽어도 보이지 않는다", () => {
    render(<PushOffRow />);
    act(() => notePushStatus(status({})));
    fireEvent.click(screen.getByRole("button", { name: "알림 안내 닫기" }));
    act(() => notePushStatus(status({})));
    expect(turnOn()).toBeNull();
  });
});
