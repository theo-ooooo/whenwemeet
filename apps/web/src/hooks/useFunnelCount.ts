"use client";
import { useCallback } from "react";
import { api } from "@/lib/api";
import type { FunnelSource, FunnelStep } from "@/lib/types";
import { useMutation } from "./_useMutation";

/**
 * (#585) 로그인 전 화면의 열람, 로그인 누름 세기 POST /funnel (D-307). mutate 는 던지지 않아 실패는 조용히 버린다.
 * 화면을 막으면 안 되므로 점검 화면, 로그인 화면으로 보내지 않고, 로그인 버튼이 바로 화면을 떠나도 끝나게 keepalive
 */
export function useFunnelCount(source: FunnelSource) {
  const fn = useCallback(
    (step: FunnelStep) => api<{ ok: true }>("/funnel", { method: "POST", body: { source, step }, outageRedirect: false, authRedirect: false, keepalive: true }),
    [source],
  );
  return useMutation<FunnelStep, { ok: true }>(fn).mutate;
}
