"use client";
import { useCallback } from "react";
import { api } from "@/lib/api";
import { useMutation } from "./_useMutation";

/** (#586) 달력 위 초대 권유 닫기 POST /me/invite-nudge/close (D-306) */
export function useCloseInviteNudge() {
  const fn = useCallback(() => api<{ ok: true }>("/me/invite-nudge/close", { method: "POST" }), []);
  return useMutation<void, { ok: true }>(fn);
}
