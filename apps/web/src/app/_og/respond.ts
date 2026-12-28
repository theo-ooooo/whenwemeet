import { ImageResponse } from "next/og";
import type { ReactElement } from "react";
import { OG_SIZE } from "./card";
import { ogFonts } from "./fonts";

/** 공유 미리보기 PNG 응답. Next 16.5.3 부터 기본 변환기가 resvg(wasm)라 운영에서 한 장에 22초가 걸렸다 (#643).
 *  sharp 는 이미지 주소를 사용자가 정할 때 쓰면 안 된다. 카드에는 img 를 넣지 않는다 */
export async function ogResponse(element: ReactElement, headers?: Record<string, string>): Promise<ImageResponse> {
  return new ImageResponse(element, { ...OG_SIZE, fonts: await ogFonts(), headers, renderer: "sharp" });
}
