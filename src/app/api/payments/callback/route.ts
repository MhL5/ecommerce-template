import {
  callbackRedirectPath,
  handlePaymentCallback,
} from "@/features/checkout/server/payment-callback";
import { type NextRequest, NextResponse } from "next/server";

/**
 * The payment gateway sends the buyer back here (Zarinpal: `?Authority=…&
 * Status=OK|NOK`). The payment is verified server-side, then the buyer is sent
 * to their order or to the "payment failed" page.
 */
export async function GET(request: NextRequest) {
  const result = await handlePaymentCallback(request.nextUrl.searchParams);
  return NextResponse.redirect(
    new URL(callbackRedirectPath(result), request.url),
    303,
  );
}
