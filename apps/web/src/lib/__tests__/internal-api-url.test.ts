// (#601) 웹 서버가 직접 부르는 API 호출(프록시, OG 미리보기)만 API_INTERNAL_URL 로 간다.
// 브라우저를 보내는 로그인 시작 주소는 API_URL 그대로여야 한다 (OAuth 쿠키, 콜백 도메인)
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { internalApiUrl, upstream } from "../upstream";
import { loadInviteForOg } from "@/app/_og/invite";
import { loadEventShareForOg } from "@/app/_og/event-share";
import { GET as kakaoStart } from "@/app/auth/kakao/route";
import { GET as appleStart } from "@/app/auth/apple/route";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("API_URL", "https://api.example");
  vi.stubEnv("API_INTERNAL_URL", "https://edge-api.example/");
  vi.stubEnv("API_MOCK", "");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(Response.json({ status: 200, data: null, message: "OK" }));
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const calledUrl = () => String(fetchMock.mock.calls[0][0]);

describe("웹 서버 → API 주소 (#601)", () => {
  it("프록시는 API_INTERNAL_URL 로 보낸다 (끝 슬래시 제거)", async () => {
    await upstream({ method: "GET", path: "/groups", token: "t" });
    expect(calledUrl()).toBe("https://edge-api.example/v1/groups");
  });

  it("API_INTERNAL_URL 이 없으면 API_URL 로 보낸다 (개발, 미리보기)", async () => {
    vi.stubEnv("API_INTERNAL_URL", "");
    expect(internalApiUrl()).toBe("https://api.example");
    await upstream({ method: "GET", path: "/me", token: "t" });
    expect(calledUrl()).toBe("https://api.example/v1/me");
  });

  it("초대, 일정 공유 미리보기도 API_INTERNAL_URL 로 받는다", async () => {
    await loadInviteForOg("ABC123");
    expect(calledUrl().startsWith("https://edge-api.example/v1/")).toBe(true);
    fetchMock.mockClear();
    await loadEventShareForOg("abcdefghijklmnopqrstuv");
    expect(calledUrl().startsWith("https://edge-api.example/v1/")).toBe(true);
  });

  it("카카오, 애플 로그인 시작은 브라우저를 API_URL 로 보낸다", async () => {
    const req = (p: string) => new NextRequest(`https://whenwemeet.day${p}?next=%2Fcalendar`);
    expect((await kakaoStart(req("/auth/kakao"))).headers.get("location")).toBe("https://api.example/v1/auth/kakao?next=%2Fcalendar");
    const apple = await appleStart(req("/auth/apple"));
    expect(apple.headers.get("location")?.startsWith("https://api.example/v1/auth/apple")).toBe(true);
  });
});
