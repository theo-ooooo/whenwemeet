// @vitest-environment happy-dom
// (#585) 열람은 마운트에 한 번, 로그인 누름은 로그인 요소를 처음 누를 때 한 번. 요청이 실패해도 화면은 그대로 (D-307)
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FunnelProbe } from "../FunnelProbe";

const fetchMock = vi.fn();
const sent = () => fetchMock.mock.calls.map(([url, init]) => ({ url, keepalive: init.keepalive, body: JSON.parse(init.body as string) as unknown }));
const view = (step: "VIEW" | "LOGIN") => ({ url: "/api/funnel", keepalive: true, body: { source: "INVITE", step } });

function renderProbe() {
  render(
    <StrictMode>
      <FunnelProbe source="INVITE" loginSelector="a, button">
        <p>안내 글</p>
        <button type="button">
          <span>카카오로 계속하기</span>
        </button>
        <a href="#email">이메일로 계속하기</a>
      </FunnelProbe>
    </StrictMode>,
  );
}

describe("FunnelProbe (#585)", () => {
  beforeEach(() => {
    fetchMock.mockReset().mockImplementation(async () => new Response(JSON.stringify({ status: 200, data: { ok: true }, message: "OK" })));
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("StrictMode 의 이중 실행에도 열람은 한 번, 글을 눌러도 로그인으로 세지 않는다", () => {
    renderProbe();
    fireEvent.click(screen.getByText("안내 글"));
    expect(sent()).toEqual([view("VIEW")]);
  });

  it("버튼 안쪽을 눌러도 세고, 여러 요소를 여러 번 눌러도 로그인은 한 번", () => {
    renderProbe();
    fireEvent.click(screen.getByText("카카오로 계속하기"));
    fireEvent.click(screen.getByText("카카오로 계속하기"));
    fireEvent.click(screen.getByText("이메일로 계속하기"));
    expect(sent()).toEqual([view("VIEW"), view("LOGIN")]);
  });

  it("API 가 500 이어도 점검 화면으로 보내지 않는다", async () => {
    fetchMock.mockImplementation(async () => new Response("{}", { status: 500 }));
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    renderProbe();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(assign).not.toHaveBeenCalled();
    expect(screen.getByText("안내 글")).toBeTruthy();
  });
});
