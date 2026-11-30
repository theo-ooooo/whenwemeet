import { describe, expect, it } from "vitest";
import { FAQ_ITEMS, faqJsonLd, plainAnswer, splitBold } from "../faq";

describe("자주 묻는 질문 (#593)", () => {
  it("굵게 표시를 나눈다", () => {
    expect(splitBold("**내 정보** 에서 바꿔요")).toEqual([
      { text: "내 정보", bold: true },
      { text: " 에서 바꿔요", bold: false },
    ]);
    expect(splitBold("그냥 글")).toEqual([{ text: "그냥 글", bold: false }]);
  });

  it("짝이 안 맞는 ** 는 글자 그대로 둔다", () => {
    expect(splitBold("a ** b")).toEqual([{ text: "a ** b", bold: false }]);
  });

  it("모든 답의 ** 짝이 맞다 (화면에 ** 가 새지 않게)", () => {
    for (const item of FAQ_ITEMS) for (const p of item.a) expect(p.split("**").length % 2).toBe(1);
  });

  it("구조화 데이터는 화면과 같은 질문을 같은 순서로, 답은 굵게 표시 없이", () => {
    const ld = faqJsonLd();
    expect(ld["@type"]).toBe("FAQPage");
    expect(ld.mainEntity.map((q) => q.name)).toEqual(FAQ_ITEMS.map((i) => i.q));
    for (const q of ld.mainEntity) expect(q.acceptedAnswer.text).not.toContain("**");
    expect(plainAnswer({ q: "x", a: ["**가**", "나"] })).toBe("가 나");
  });

  it("질문은 겹치지 않는다 (details key)", () => {
    expect(new Set(FAQ_ITEMS.map((i) => i.q)).size).toBe(FAQ_ITEMS.length);
  });
});
