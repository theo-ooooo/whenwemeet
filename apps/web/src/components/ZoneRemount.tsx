"use client";
// (#612) 서버 렌더링은 KST 로 그린다. 기기 시간대가 다르면 하이드레이션 때 React 가 글자만 고치고
// class 같은 속성(오늘 표시 등)은 서버 값(KST 날짜)을 그대로 두므로, 하이드레이션 직후 본문을 기기 시간대로 다시 마운트한다.
// 한국 시간대는 key 가 바뀌지 않아 아무 일도 없다
import { Fragment, useSyncExternalStore } from "react";
import { displayZone, KOREA_ZONE } from "@/lib/date";

const noop = () => () => {};

export function ZoneRemount({ children }: { children: React.ReactNode }) {
  const zone = useSyncExternalStore(noop, displayZone, () => KOREA_ZONE);
  return <Fragment key={zone}>{children}</Fragment>;
}
