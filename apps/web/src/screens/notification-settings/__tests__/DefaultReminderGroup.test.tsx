// @vitest-environment happy-dom
// (#620) 새 일정 기본 알림: 시간 일정, 종일 일정의 선택지가 다르고, 바꾼 칸만 저장하며, 실패하면 되돌린다 (D-304)
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReminderDefaults } from "@/lib/types";

const mutate = vi.fn();
const show = vi.fn();
vi.mock("@/components/Toast", () => ({ useToast: () => ({ show }) }));
vi.mock("@/lib/push", () => ({ maybeOpenPushPrompt: vi.fn() }));
vi.mock("@/hooks", () => ({
  messageOf: (_e: unknown, f: string) => f,
  useMe: () => {
    const [data, setData] = useState<{ defaultReminders: ReminderDefaults } | null>({ defaultReminders: { timed: "NONE", allDay: "NONE" } });
    return { data, error: null, setData };
  },
  useUpdateDefaultReminders: () => ({ mutate, isPending: false }),
}));

const { DefaultReminderGroup } = await import("../DefaultReminderGroup");
const row = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });

async function pick(rowName: string, option: string) {
  fireEvent.click(row(rowName));
  await act(async () => {
    fireEvent.click(screen.getByRole("radio", { name: option }));
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("DefaultReminderGroup (#620)", () => {
  it("종일 일정에는 종일 선택지만 보이고, 고른 칸만 저장한다", async () => {
    mutate.mockResolvedValue({ ok: true, data: { timed: "NONE", allDay: "DAY_BEFORE_0900" } });
    render(<DefaultReminderGroup />);
    fireEvent.click(row("종일 일정"));
    expect(screen.queryByRole("radio", { name: "1시간 전" })).toBeNull();
    await pick("종일 일정", "전날 오전 9시");
    expect(mutate).toHaveBeenCalledWith({ allDay: "DAY_BEFORE_0900" });
    expect(row("종일 일정").textContent).toContain("전날 오전 9시");
    expect(row("시간 일정").textContent).toContain("없음");
  });

  it("저장에 실패하면 되돌리고 알린다", async () => {
    mutate.mockResolvedValue({ ok: false, error: {} });
    render(<DefaultReminderGroup />);
    await pick("시간 일정", "1시간 전");
    expect(row("시간 일정").textContent).toContain("없음");
    expect(show).toHaveBeenCalledOnce();
  });
});
