import { describe, expect, it, vi } from "vitest";

import {
  buildLookupRequest,
  createKavenegarSmsProvider,
} from "./kavenegar-provider";
import { SmsError } from "./types";

const templates = {
  verificationCode: "verify",
  orderConfirmed: "order-confirmed",
  orderShipped: "order-shipped",
};

function jsonResponse(status: number, message = "") {
  return new Response(
    JSON.stringify({ return: { status, message }, entries: [] }),
    {
      status,
      headers: { "content-type": "application/json" },
    },
  );
}

function setup(response: Response | { throws: unknown } = jsonResponse(200)) {
  const fetchMock = vi.fn<typeof fetch>(async () => {
    if ("throws" in response) throw response.throws;
    return response;
  });
  const provider = createKavenegarSmsProvider({
    apiKey: "KEY123",
    templates,
    fetch: fetchMock,
  });
  const sentBody = () =>
    Object.fromEntries(
      fetchMock.mock.calls[0]![1]!.body as URLSearchParams,
    ) as Record<string, string>;
  return { fetchMock, provider, sentBody };
}

describe("buildLookupRequest", () => {
  it("posts a form to the verify/lookup endpoint", () => {
    const { url, init } = buildLookupRequest("KEY123", {
      receptor: "09123456789",
      template: "verify",
      tokens: ["123456"],
    });
    expect(url).toBe("https://api.kavenegar.com/v1/KEY123/verify/lookup.json");
    expect(init.method).toBe("POST");
    expect(String(init.body)).toBe(
      "receptor=09123456789&template=verify&token=123456",
    );
  });

  it("maps tokens to token, token2 and token3", () => {
    const { init } = buildLookupRequest("KEY123", {
      receptor: "09123456789",
      template: "t",
      tokens: ["a", "b", "c"],
    });
    const body = init.body as URLSearchParams;
    expect(body.get("token")).toBe("a");
    expect(body.get("token2")).toBe("b");
    expect(body.get("token3")).toBe("c");
  });

  it.each([[[]], [["a", "b", "c", "d"]], [["has space"]], [[""]]])(
    "rejects tokens %j",
    (tokens) => {
      expect(() =>
        buildLookupRequest("KEY123", {
          receptor: "09123456789",
          template: "t",
          tokens,
        }),
      ).toThrow(SmsError);
    },
  );
});

describe("createKavenegarSmsProvider", () => {
  it("sends Verification Codes with the verification template", async () => {
    const { fetchMock, provider, sentBody } = setup();
    await provider.sendVerificationCode("+989123456789", "482913");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
    expect(sentBody()).toEqual({
      receptor: "09123456789",
      template: "verify",
      token: "482913",
    });
  });

  it("sends notices with their tokens in template order", async () => {
    const { provider, sentBody } = setup();
    await provider.sendNotice("09123456789", "orderShipped", {
      trackingCode: "TR99",
      orderNumber: "NS-1234",
    });
    expect(sentBody()).toEqual({
      receptor: "09123456789",
      template: "order-shipped",
      token: "NS-1234",
      token2: "TR99",
    });
  });

  it("throws the Kavenegar status on failure", async () => {
    const { provider } = setup(jsonResponse(424, "الگو یافت نشد"));
    const error = await provider
      .sendVerificationCode("09123456789", "482913")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SmsError);
    expect((error as SmsError).status).toBe(424);
    expect((error as SmsError).message).toContain(
      "template not found or not approved",
    );
  });

  it.each([
    ["an HTML body", "<html><body>OK</body></html>"],
    ["an empty body", ""],
    ["JSON without a status", JSON.stringify({ entries: [] })],
  ])("throws on HTTP 200 with %s", async (_label, body) => {
    const { provider } = setup(new Response(body, { status: 200 }));
    const error = (await provider
      .sendVerificationCode("09123456789", "482913")
      .catch((e: unknown) => e)) as SmsError;
    expect(error).toBeInstanceOf(SmsError);
    expect(error.message).toContain("unreadable response");
    expect(error.message).not.toContain("KEY123");
  });

  it("never leaks the API key in network errors", async () => {
    const { provider } = setup({
      throws: new TypeError("fetch failed: KEY123"),
    });
    const error = (await provider
      .sendVerificationCode("09123456789", "482913")
      .catch((e: unknown) => e)) as SmsError;
    expect(error).toBeInstanceOf(SmsError);
    expect(error.message).not.toContain("KEY123");
  });

  it("reports timeouts", async () => {
    const { provider } = setup({
      throws: new DOMException("The operation timed out.", "TimeoutError"),
    });
    await expect(
      provider.sendVerificationCode("09123456789", "482913"),
    ).rejects.toThrow("did not respond within 10000 ms");
  });

  it("generates random 6-digit codes and has no fixed code", () => {
    const { provider } = setup();
    expect(provider.fixedVerificationCode).toBeNull();
    expect(provider.generateVerificationCode()).toMatch(/^\d{6}$/);
  });
});
