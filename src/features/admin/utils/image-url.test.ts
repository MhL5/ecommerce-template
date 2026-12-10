import { describe, expect, it } from "vitest";

import { isAllowedImageUrl } from "./image-url";

describe("isAllowedImageUrl", () => {
  it.each(["", "https://images.pexels.com/photos/1/pexels-photo-1.jpeg?w=800"])(
    "accepts %j",
    (url) => {
      expect(isAllowedImageUrl(url)).toBe(true);
    },
  );

  it.each([
    "http://images.pexels.com/photos/1.jpeg",
    "https://example.com/logo.png",
    "https://images.pexels.com.evil.test/photos/1.jpeg",
    "not a url",
  ])("rejects %j", (url) => {
    expect(isAllowedImageUrl(url)).toBe(false);
  });
});
