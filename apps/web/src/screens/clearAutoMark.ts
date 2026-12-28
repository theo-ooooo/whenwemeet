// (#274, #587) 자동 합류, 담기 표시(`?auto=`)는 한 번만 쓴다 (D-41). 실패 후 새로고침하면 확인 버튼이 나온다
import { JOIN_AUTO_PARAM } from "@/lib/auth";
import { eventSharePath } from "@/lib/event-share";

export function clearAutoMark(token: string) {
  const q = new URLSearchParams(window.location.search);
  q.delete(JOIN_AUTO_PARAM);
  const qs = q.toString();
  window.history.replaceState(window.history.state, "", `${eventSharePath(token)}${qs ? `?${qs}` : ""}`);
}
