// @vitest-environment node
import { DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { afterEach, describe, expect, it, vi } from "vitest";

import { deleteObject, presignUpload } from "./s3-client";

// Fixed, fake settings: signing happens locally and nothing is sent.
vi.mock("@/env/serverEnv", () => ({
  serverEnv: {
    NEXT_AWS_ENDPOINT_URL_S3: "https://s3.example.test",
    NEXT_AWS_ACCESS_KEY_ID: "test-key",
    NEXT_AWS_SECRET_ACCESS_KEY: "test-secret",
    NEXT_AWS_REGION: "us-east-1",
    NEXT_AWS_BUCKET: "shop-images",
  },
}));

afterEach(() => {
  vi.restoreAllMocks();
});

describe("presignUpload", () => {
  const key = "products/new/4f3e2d1c-0b9a-4876-9543-210fedcba987.png";

  it("signs a PUT to the object in the bucket", async () => {
    const send = vi.spyOn(S3Client.prototype, "send");
    const url = new URL(
      await presignUpload({
        key,
        contentType: "image/png",
        contentLength: 1234,
      }),
    );

    expect(url.origin).toBe("https://s3.example.test");
    expect(url.pathname).toBe(`/shop-images/${key}`);
    expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(url.searchParams.get("X-Amz-Credential")).toMatch(/^test-key\//);
    expect(send).not.toHaveBeenCalled();
  });

  it("signs the content type and length, so other files are rejected", async () => {
    const url = new URL(
      await presignUpload({
        key,
        contentType: "image/png",
        contentLength: 1234,
        expiresIn: 60,
      }),
    );
    const signed = url.searchParams.get("X-Amz-SignedHeaders")?.split(";");

    expect(signed).toEqual(
      expect.arrayContaining(["content-length", "content-type", "host"]),
    );
    expect(url.searchParams.get("X-Amz-Expires")).toBe("60");
  });

  it("adds no checksum the browser's upload couldn't match", async () => {
    const url = await presignUpload({
      key,
      contentType: "image/png",
      contentLength: 1234,
    });

    expect(url.toLowerCase()).not.toContain("checksum");
  });
});

describe("deleteObject", () => {
  it("deletes the key from the bucket", async () => {
    const send = vi
      .spyOn(S3Client.prototype, "send")
      .mockResolvedValue({} as never);

    await deleteObject("products/a/b.png");

    expect(send).toHaveBeenCalledTimes(1);
    const command = send.mock.calls[0]![0];
    expect(command).toBeInstanceOf(DeleteObjectCommand);
    expect(command.input).toEqual({
      Bucket: "shop-images",
      Key: "products/a/b.png",
    });
  });
});
