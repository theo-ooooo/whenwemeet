"use client";
import { useCallback } from "react";
import { api } from "@/lib/api";
import type { ReminderDefaults } from "@/lib/types";
import { useMutation, type MutationOptions } from "./_useMutation";

/** (#620) 새 일정 기본 알림 PATCH /me/default-reminders (바꾼 칸만, D-304) */
export function useUpdateDefaultReminders(opts?: MutationOptions) {
  const fn = useCallback((input: Partial<ReminderDefaults>) => api<ReminderDefaults>("/me/default-reminders", { method: "PATCH", body: input }), []);
  return useMutation(fn, opts);
}
