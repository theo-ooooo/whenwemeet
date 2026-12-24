"use client";
// (#585) 로그인 전 화면의 열람과 로그인 누름을 센다 (D-307). 서버가 아니라 브라우저에서 세는 이유: 카카오톡 링크 미리보기 봇과 prefetch 를 열람으로 세지 않는다.
// 열람은 마운트 때 한 번, 로그인 누름은 감싼 영역에서 loginSelector 에 맞는 요소를 처음 누를 때 한 번. display: contents 라 레이아웃은 그대로다
import { useEffect, useRef } from "react";
import { useFunnelCount } from "@/hooks";
import type { FunnelSource } from "@/lib/types";

export function FunnelProbe({ source, loginSelector, children }: { source: FunnelSource; loginSelector: string; children: React.ReactNode }) {
  const count = useFunnelCount(source);
  const viewed = useRef(false);
  const clicked = useRef(false);

  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    void count("VIEW");
  }, [count]);

  return (
    <div
      className="contents"
      onClickCapture={(e) => {
        if (clicked.current || !(e.target as Element).closest(loginSelector)) return;
        clicked.current = true;
        void count("LOGIN");
      }}
    >
      {children}
    </div>
  );
}
