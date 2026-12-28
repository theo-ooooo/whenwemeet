// (#643) 공유 미리보기는 스크래퍼가 기다리는 몇 초 안에 나와야 한다. sharp 를 못 불러와 next/og 가 resvg 로 떨어져도 지켜야 하므로 느린 쪽으로 잰다
import { ImageResponse } from "next/og";
import { expect, it } from "vitest";
import { OG_SIZE, OgCopy, OgFrame } from "../card";
import { ogFonts } from "../fonts";

const LIMIT_MS = 4000;

it("resvg 로 그려도 카드가 몇 초 안에 나온다", { timeout: 60_000 }, async () => {
  const fonts = await ogFonts();
  const started = performance.now();
  const res = new ImageResponse(
    <OgFrame now={new Date("2026-12-28T03:00:00Z")} team="아주아주 긴 팀 이름입니다">
      <OgCopy
        lines={[{ text: "같은 달력에" }, { text: "초대받았어요", gap: 6 }]}
        titleSize={80}
        lead="합류하면 모두 비는 시간을 바로 찾아요"
        chip="초대 수락하기"
      />
    </OgFrame>,
    { ...OG_SIZE, fonts, renderer: "resvg" },
  );
  const png = Buffer.from(await res.arrayBuffer());
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect(performance.now() - started).toBeLessThan(LIMIT_MS);
});
