import { describe, expect, it } from "vitest";
import { ownView } from "./own-view";

describe("ownView", () => {
  it("finds where the child's own view begins after somebody else's", () => {
    expect(ownView("ba mình nói mây là hơi nước lạnh á mà mình thấy giống khói hơn", "vi")).toBe("mình thấy giống khói hơn");
    expect(ownView("Mẹ bảo mưa chảy ra biển, nhưng con nghĩ là đất uống hết", "vi")).toBe("con nghĩ là đất uống hết");
    expect(ownView("My brother says leaves breathe in oxygen but I think it's carbon dioxide", "en")).toBe("I think it's carbon dioxide");
  });

  it("finds none where nobody else is quoted, the child has no other view, or agrees", () => {
    for (const text of ["bạn Lan kêu mây là khói đó", "nước bay hơi mà mình thấy nóng", "cô nói mưa từ mây rớt xuống mà mình thấy đúng", "nước ở sông ở biển á trời nắng nóng thì nó bay hơi lên trời"])
      expect(ownView(text, "vi")).toBeNull();
    for (const text of ["my teacher says roots drink water", "roots drink water but I think that is funny", "my teacher says roots drink water but I think so too", "she said it is green, but I think she's right"])
      expect(ownView(text, "en")).toBeNull();
  });
});
