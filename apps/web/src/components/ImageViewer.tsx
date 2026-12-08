"use client";
// (#614) 사진 크게 보기. 어두운 화면 가운데 사진 하나, 닫기 버튼, Esc, 바깥 누르기로 닫는다. 지금은 관리자 사용자 상세의 프로필 사진만 쓴다
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Member } from "@/lib/types";
import { Avatar } from "./ui";
import { IconClose } from "./icons";

function ImageViewer({ src, title, onClose }: { src: string; title: string; onClose: () => void }) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [onClose]);
  return createPortal(
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="anim-fade fixed inset-0 z-[70] grid place-items-center bg-black/85 p-4 pb-[calc(16px+var(--sab))] pt-[calc(56px+var(--sat))] outline-none"
    >
      <h2 id={titleId} className="sr-only">
        {title}
      </h2>
      <button
        type="button"
        onClick={onClose}
        aria-label="닫기"
        className="absolute right-3 top-[calc(8px+var(--sat))] grid size-11 place-items-center rounded-full text-white hover:bg-white/15"
      >
        <IconClose size={22} />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element -- 외부(R2, 카카오) 원본을 그대로 보여 준다 */}
      <img src={src} alt={title} className="max-h-[calc(100dvh-72px-var(--sat)-var(--sab))] max-w-full rounded-lg object-contain" />
    </div>,
    document.body,
  );
}

/** 누르면 사진을 크게 보는 프로필. 사진이 없으면 그냥 프로필 */
export function ZoomableAvatar({ member, size }: { member: Pick<Member, "displayName" | "profileImageUrl">; size: number }) {
  const [open, setOpen] = useState(false);
  const src = member.profileImageUrl;
  if (!src) return <Avatar member={member} size={size} />;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${member.displayName} 프로필 사진 크게 보기`}
        className="shrink-0 cursor-zoom-in rounded-full"
      >
        <Avatar member={member} size={size} />
      </button>
      {open && <ImageViewer src={src} title={`${member.displayName} 프로필 사진`} onClose={() => setOpen(false)} />}
    </>
  );
}
