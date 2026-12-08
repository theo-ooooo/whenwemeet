// @vitest-environment happy-dom
// (#614) 사진 크게 보기: 누르면 창, 사진은 원본 주소, 닫기 버튼과 Esc 와 바깥 누르기로 닫는다
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ZoomableAvatar } from "../ImageViewer";

afterEach(cleanup);

describe("ZoomableAvatar", () => {
  it("사진이 있으면 눌러서 크게 보고, 닫기와 Esc 로 닫는다", () => {
    render(<ZoomableAvatar member={{ displayName: "하늘", profileImageUrl: "https://images.whenwemeet.day/a.jpg" }} size={64} />);
    fireEvent.click(screen.getByRole("button", { name: "하늘 프로필 사진 크게 보기" }));
    const dialog = screen.getByRole("dialog", { name: "하늘 프로필 사진" });
    expect(dialog.querySelector("img")?.getAttribute("src")).toBe("https://images.whenwemeet.day/a.jpg");
    fireEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "하늘 프로필 사진 크게 보기" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("사진이 없으면 누를 수 없다", () => {
    render(<ZoomableAvatar member={{ displayName: "하늘", profileImageUrl: null }} size={64} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
