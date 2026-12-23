import { afterEach, describe, expect, it, vi } from "vitest";
import type { PushStatus } from "../app-bridge";
import {
  claimPromptCheck,
  isPromptOpen,
  maybeOpenPushPrompt,
  parseLastPut,
  encodePromptRecord,
  parsePromptRecord,
  PROMPT_LATER_MS,
  PUSH_OFF_CLOSED_MS,
  pushOffAction,
  PUSH_PROMPT_KEY,
  PUSH_PUT_INTERVAL_MS,
  canAskPermission,
  resetPromptStateForTest,
  setPromptOpen,
  shouldPrompt,
  subscribePrompt,
  syncAction,
} from "../push";

const TOKEN = "ExponentPushToken[abc123]";
const status = (over: Partial<PushStatus> = {}): PushStatus => ({
  id: "p1",
  permission: "granted",
  canAskAgain: true,
  token: TOKEN,
  platform: "IOS",
  appVersion: "1.1.0",
  ...over,
});
const NOW = 1_800_000_000_000;

describe("syncAction (푸시-알림.md 2-3)", () => {
  it("허용 + 토큰이면 등록", () => {
    const a = syncAction(status(), null, null, NOW);
    expect(a.kind).toBe("put");
  });

  it("같은 토큰은 1시간 안이면 다시 등록하지 않는다", () => {
    expect(syncAction(status(), TOKEN, { token: TOKEN, at: NOW - 60_000 }, NOW).kind).toBe("none");
    expect(syncAction(status(), TOKEN, { token: TOKEN, at: NOW - PUSH_PUT_INTERVAL_MS }, NOW).kind).toBe("put");
    // 토큰이 바뀌었거나, 로컬 기록이 없으면(다른 탭에서 지움) 다시
    expect(syncAction(status({ token: "ExponentPushToken[new]" }), TOKEN, { token: TOKEN, at: NOW }, NOW).kind).toBe("put");
    expect(syncAction(status(), null, { token: TOKEN, at: NOW }, NOW).kind).toBe("put");
    // 시계가 뒤로 갔으면 다시
    expect(syncAction(status(), TOKEN, { token: TOKEN, at: NOW + 10_000 }, NOW).kind).toBe("put");
  });

  it("권한이 없거나 토큰이 없는데 등록한 토큰이 남아 있으면 지운다 (OS 에서 알림을 끈 기기)", () => {
    expect(syncAction(status({ permission: "denied", token: null }), TOKEN, null, NOW)).toEqual({ kind: "delete", token: TOKEN });
    expect(syncAction(status({ token: null }), TOKEN, null, NOW)).toEqual({ kind: "delete", token: TOKEN });
    expect(syncAction(status({ permission: "undetermined", token: null }), null, null, NOW).kind).toBe("none");
  });

  it("응답이 없으면(시간 초과, 옛 앱) 아무것도 하지 않는다", () => {
    expect(syncAction(null, TOKEN, null, NOW).kind).toBe("none");
  });
});

describe("shouldPrompt (8-1 조건 표)", () => {
  const cases: [boolean, PushStatus["permission"] | null, "accepted" | "later" | null, boolean][] = [
    [true, "undetermined", null, true],
    [true, "undetermined", "later", false],
    [true, "undetermined", "accepted", false],
    [true, "granted", null, false],
    [true, "denied", null, false],
    [true, null, null, false],
    [false, "undetermined", null, false],
  ];
  it.each(cases)("지원 %s, 권한 %s, 기록 %s → %s", (supported, permission, record, want) => {
    expect(shouldPrompt({ supported, permission, canAskAgain: false, record })).toBe(want);
  });

  // (#288) Android 13+ 는 묻지 않은 상태를 denied + canAskAgain true 로 준다
  it("denied 라도 다시 물을 수 있으면 띄운다", () => {
    expect(shouldPrompt({ supported: true, permission: "denied", canAskAgain: true, record: null })).toBe(true);
    expect(shouldPrompt({ supported: true, permission: "denied", canAskAgain: true, record: "later" })).toBe(false);
    expect(shouldPrompt({ supported: true, permission: "denied", canAskAgain: false, record: null })).toBe(false);
    expect(shouldPrompt({ supported: true, permission: "granted", canAskAgain: true, record: null })).toBe(false);
  });
});

describe("canAskPermission (#288)", () => {
  it("미정이거나 denied + canAskAgain 이면 물을 수 있다", () => {
    expect(canAskPermission("undetermined", false)).toBe(true);
    expect(canAskPermission("denied", true)).toBe(true);
    expect(canAskPermission("denied", false)).toBe(false);
    expect(canAskPermission("denied", undefined)).toBe(false);
    expect(canAskPermission("granted", true)).toBe(false);
    expect(canAskPermission(null, true)).toBe(false);
  });
});

describe("저장 값 읽기", () => {
  it("마지막 등록 기록", () => {
    expect(parseLastPut(JSON.stringify({ token: TOKEN, at: 5 }))).toEqual({ token: TOKEN, at: 5 });
    expect(parseLastPut("{")).toBeNull();
    expect(parseLastPut(JSON.stringify({ token: 1, at: 5 }))).toBeNull();
    expect(parseLastPut(null)).toBeNull();
  });
  it("시트 답 기록", () => {
    const now = 1_800_000_000_000;
    expect(parsePromptRecord(`later:${now - 1000}`, now)).toBe("later");
    expect(parsePromptRecord(`later:${now - PROMPT_LATER_MS}`, now)).toBeNull();
    expect(parsePromptRecord(`later:${now + 60_000}`, now)).toBeNull();
    expect(parsePromptRecord("later", now)).toBeNull();
    expect(encodePromptRecord("later", now)).toBe(`later:${now}`);
    expect(encodePromptRecord("accepted", now)).toBe("accepted");
    expect(parsePromptRecord("accepted")).toBe("accepted");
    expect(parsePromptRecord("yes")).toBeNull();
    expect(parsePromptRecord(null)).toBeNull();
  });
});

describe("권한 안내 시트 열림 상태와 계기", () => {
  afterEach(() => {
    resetPromptStateForTest();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("구독자는 열림, 닫힘을 한 번씩 듣는다", () => {
    const l = vi.fn();
    const off = subscribePrompt(l);
    setPromptOpen(true);
    setPromptOpen(true);
    setPromptOpen(false);
    off();
    setPromptOpen(true);
    expect(l).toHaveBeenCalledTimes(2);
  });

  it("두 계기 중 먼저 오는 것 한 번만 확인한다", () => {
    expect(claimPromptCheck()).toBe(true);
    expect(claimPromptCheck()).toBe(false);
  });

  function stubApp(version: string, opts: { record?: string; permission?: string } = {}) {
    const listeners = new Map<string, (e: Event) => void>();
    const store = new Map<string, string>(opts.record ? [[PUSH_PROMPT_KEY, opts.record]] : []);
    const postMessage = vi.fn((raw: string) => {
      const m = JSON.parse(raw) as { id: string };
      const detail = {
        v: 1,
        type: "pushStatus",
        id: m.id,
        permission: opts.permission ?? "undetermined",
        canAskAgain: true,
        token: null,
        platform: "IOS",
        appVersion: version,
      };
      queueMicrotask(() => listeners.get("wwm:app")?.({ detail } as unknown as Event));
    });
    vi.stubGlobal("navigator", { userAgent: `Mozilla/5.0 WhenwemeetApp/${version} (ios)` });
    vi.stubGlobal("window", {
      ReactNativeWebView: { postMessage },
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
      addEventListener: (n: string, f: (e: Event) => void) => listeners.set(n, f),
      removeEventListener: (n: string) => listeners.delete(n),
    });
    return postMessage;
  }

  it("1.1 앱, 권한 미정, 답한 적 없음 → 시트를 연다", async () => {
    const post = stubApp("1.1.0");
    await maybeOpenPushPrompt();
    expect(JSON.parse(post.mock.calls[0][0] as string)).toMatchObject({ v: 1, type: "pushStatus" });
    expect(isPromptOpen()).toBe(true);
  });

  it("[나중에] 7일 안이면 셸에 묻지도 않는다", async () => {
    const post = stubApp("1.1.0", { record: `later:${Date.now() - 60_000}` });
    await maybeOpenPushPrompt();
    expect(post).not.toHaveBeenCalled();
    expect(isPromptOpen()).toBe(false);
  });

  it("[나중에] 7일이 지나면 다시 연다 (#291)", async () => {
    stubApp("1.1.0", { record: `later:${Date.now() - PROMPT_LATER_MS - 1}` });
    await maybeOpenPushPrompt();
    expect(isPromptOpen()).toBe(true);
  });

  it("Android 13+ 묻지 않음(denied + canAskAgain) 도 연다 (#288)", async () => {
    stubApp("1.1.0", { permission: "denied" });
    await maybeOpenPushPrompt();
    expect(isPromptOpen()).toBe(true);
  });

  it("OS 에서 이미 허용한 기기는 띄우지 않는다", async () => {
    stubApp("1.2.0", { permission: "granted" });
    await maybeOpenPushPrompt();
    expect(isPromptOpen()).toBe(false);
  });

  it("1.0.x 앱은 새 메시지를 보내지 않는다 (D-81)", async () => {
    const post = stubApp("1.0.9");
    await maybeOpenPushPrompt();
    expect(post).not.toHaveBeenCalled();
    expect(isPromptOpen()).toBe(false);
  });
});

describe("알림이 꺼진 기기 안내 띠 (#621, D-305)", () => {
  const blocked = status({ permission: "denied", canAskAgain: false, token: null });
  const askable = status({ permission: "denied", canAskAgain: true, token: null });

  it("다시 물을 수 없게 꺼진 기기는 기기 설정으로 보낸다", () => {
    expect(pushOffAction(blocked, null, null, NOW)).toBe("settings");
  });

  it("알림 받기를 눌렀지만 허용하지 않은 기기는 다시 묻는다", () => {
    expect(pushOffAction(askable, "accepted", null, NOW)).toBe("ask");
  });

  it("받는 기기, 안내 시트가 맡는 기기, 상태를 모르면 보이지 않는다", () => {
    expect(pushOffAction(status(), "accepted", null, NOW)).toBeNull();
    expect(pushOffAction(status({ token: null }), null, null, NOW)).toBeNull();
    expect(pushOffAction(askable, null, null, NOW)).toBeNull();
    expect(pushOffAction(askable, "later", null, NOW)).toBeNull();
    expect(pushOffAction(null, null, null, NOW)).toBeNull();
  });

  it("닫으면 30일 동안 감추고 그 뒤 다시 보인다", () => {
    expect(pushOffAction(blocked, null, NOW - PUSH_OFF_CLOSED_MS + 1, NOW)).toBeNull();
    expect(pushOffAction(blocked, null, NOW - PUSH_OFF_CLOSED_MS, NOW)).toBe("settings");
  });
});
