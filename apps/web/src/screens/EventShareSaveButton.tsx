"use client";
// (#587) 일정 링크 화면의 보조 동작 "내 달력에만 담기" (D-309). auto 면(담기 로그인에서 막 돌아온 경우) 누르지 않아도 담는다.
// 담은 뒤에는 화면에 남아 [내 달력에서 보기] 를 보인다. 합류 버튼은 위에 그대로
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { messageOf, useSaveEventShare } from "@/hooks";
import { haptic } from "@/lib/app-bridge";
import { eventShareLandingHref } from "@/lib/event-share";
import { rememberGroup } from "@/lib/group-cookie";
import type { EventShareSaved, EventShareSaveResult } from "@/lib/types";
import { clearAutoMark } from "./clearAutoMark";

export const SAVE_NOTE = "제목과 시각만 담겨요. 원본과 따로 저장돼서 바뀌어도 따라가지 않아요";

export function EventShareSaveButton({ token, auto = false, saved = null }: { token: string; auto?: boolean; saved?: EventShareSaved | null }) {
  const { mutate, isPending, error: failure } = useSaveEventShare();
  const [result, setResult] = useState<EventShareSaveResult | null>(null);
  const [autoRunning, setAutoRunning] = useState(auto);
  const loading = isPending || (autoRunning && !failure && !result);
  const started = useRef(false);
  const done = result ?? saved;

  async function save() {
    const r = await mutate(token);
    setAutoRunning(false);
    if (!r.ok) return;
    haptic("success");
    setResult(r.data);
  }

  useEffect(() => {
    if (!auto || started.current) return;
    started.current = true;
    clearAutoMark(token);
    void save();
    // 마운트 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (done) {
    return (
      <div className="mt-6">
        <p role="status" className="text-center text-[14px] font-semibold leading-5">
          내 달력에 담았어요
        </p>
        <Link href={eventShareLandingHref({ ...done, occurrence: null })} onClick={() => result && rememberGroup(result.groupId)} className="mt-3 block">
          <Button variant="outline" size="xl" full tabIndex={-1}>
            내 달력에서 보기
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-2">
      {failure && (
        <p role="alert" className="mb-2 text-[13px] text-danger">
          {failure.code === "EVENT_SHARE_NOT_FOUND"
            ? "링크가 만료됐거나 끊겼어요. 보낸 사람에게 새 링크를 받아 주세요"
            : messageOf(failure, "담지 못했어요. 다시 시도해 주세요")}
        </p>
      )}
      <Button variant="outline" size="xl" full loading={loading} onClick={save}>
        {autoRunning && loading ? "담는 중…" : "내 달력에만 담기"}
      </Button>
      <p className="mt-2 break-keep text-center text-balance text-[12px] leading-4 text-ink-2">{SAVE_NOTE}</p>
    </div>
  );
}
