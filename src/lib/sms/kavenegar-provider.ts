import type { SmsNotice, SmsNoticeTokens, SmsProvider } from "./types";
import { SmsError } from "./types";
import { randomVerificationCode, toReceptor } from "./verification-code";

/** Kavenegar template names, as created in its panel. */
type KavenegarTemplates = { verificationCode: string } & Record<
  SmsNotice,
  string
>;

type KavenegarSmsProviderOptions = {
  apiKey: string;
  templates: KavenegarTemplates;
  /** Per request. Defaults to 10 seconds. */
  timeoutMs?: number;
  /** Injected in tests. */
  fetch?: typeof fetch;
};

/**
 * Which notice token fills which template placeholder: the first goes to
 * `%token`, the second to `%token2`, the third to `%token3`.
 */
const NOTICE_TOKEN_ORDER: {
  [N in SmsNotice]: readonly (keyof SmsNoticeTokens[N])[];
} = {
  orderConfirmed: ["orderNumber"],
  orderShipped: ["orderNumber", "trackingCode"],
};

const PLACEHOLDERS = ["token", "token2", "token3"] as const;

/** Kavenegar status codes worth explaining in the error message. */
const STATUS_HINTS: Record<number, string> = {
  401: "account is inactive",
  403: "API key is invalid",
  411: "receptor is invalid",
  418: "not enough credit",
  422: "a token has an invalid character",
  424: "template not found or not approved",
  431: "a token has an invalid structure",
  432: "template has no %token placeholder",
};

type LookupParams = {
  receptor: string;
  template: string;
  tokens: readonly string[];
};

/**
 * The Verify Lookup request: a form POST to
 * `https://api.kavenegar.com/v1/{API_KEY}/verify/lookup.json`.
 */
function buildLookupRequest(
  apiKey: string,
  { receptor, template, tokens }: LookupParams,
): { url: string; init: RequestInit } {
  if (tokens.length < 1 || tokens.length > PLACEHOLDERS.length) {
    throw new SmsError(
      `Kavenegar lookup takes 1–3 tokens, got ${tokens.length}`,
    );
  }

  const body = new URLSearchParams({ receptor, template });
  PLACEHOLDERS.forEach((placeholder, i) => {
    const token = tokens[i];
    if (token === undefined) return;
    // Kavenegar rejects whitespace in %token, %token2 and %token3.
    if (!token || /\s/.test(token)) {
      throw new SmsError(
        `Kavenegar ${placeholder} must be non-empty and without spaces`,
      );
    }
    body.set(placeholder, token);
  });

  return {
    url: `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/verify/lookup.json`,
    init: {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded; charset=utf-8",
        accept: "application/json",
      },
      body,
    },
  };
}

type KavenegarResponse = { return?: { status?: number; message?: string } };

function createKavenegarSmsProvider({
  apiKey,
  templates,
  timeoutMs = 10_000,
  fetch: fetchFn = fetch,
}: KavenegarSmsProviderOptions): SmsProvider {
  async function lookup(params: LookupParams) {
    const { url, init } = buildLookupRequest(apiKey, params);

    let response: Response;
    try {
      response = await fetchFn(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      // Never include `url`: it contains the API key.
      // Checked by name: DOMException can come from another realm.
      const timedOut = (error as { name?: unknown }).name === "TimeoutError";
      throw new SmsError(
        timedOut
          ? `Kavenegar did not respond within ${timeoutMs} ms`
          : "Could not reach Kavenegar",
        { cause: error },
      );
    }

    const data = (await response
      .json()
      .catch(() => null)) as KavenegarResponse | null;
    // Only a parsed body with `return.status` 200 means sent: an HTTP 200 with
    // an HTML or empty body (a proxy or captive page) is a failure.
    const bodyStatus = data?.return?.status;
    if (response.ok && bodyStatus === 200) return;
    if (typeof bodyStatus !== "number") {
      throw new SmsError(
        `Kavenegar returned an unreadable response (HTTP ${response.status})`,
        { status: response.status },
      );
    }

    const status = bodyStatus === 200 ? response.status : bodyStatus;
    const hint = STATUS_HINTS[status];
    const detail = [hint, data?.return?.message].filter(Boolean).join(": ");
    throw new SmsError(
      `Kavenegar lookup failed with status ${status}${detail ? ` (${detail})` : ""}`,
      { status },
    );
  }

  return {
    name: "kavenegar",
    fixedVerificationCode: null,
    generateVerificationCode: randomVerificationCode,
    sendVerificationCode: (mobile, code) =>
      lookup({
        receptor: toReceptor(mobile),
        template: templates.verificationCode,
        tokens: [code],
      }),
    sendNotice: (mobile, notice, tokens) =>
      lookup({
        receptor: toReceptor(mobile),
        template: templates[notice],
        tokens: NOTICE_TOKEN_ORDER[notice].map((key) =>
          String(tokens[key as keyof typeof tokens]),
        ),
      }),
  };
}

export { buildLookupRequest, createKavenegarSmsProvider };
export type { KavenegarSmsProviderOptions, KavenegarTemplates };
