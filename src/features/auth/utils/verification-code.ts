/** Better Auth error code for a Verification Code request that hit a rate limit. */
const VERIFICATION_CODE_RATE_LIMITED = "VERIFICATION_CODE_RATE_LIMITED";

/**
 * What a person sees when they must wait before asking for another
 * Verification Code: seconds under a minute, else whole minutes rounded up.
 */
function verificationCodeWaitMessage(retryAfterSeconds: number) {
  const seconds = Math.max(1, Math.ceil(retryAfterSeconds));
  const wait =
    seconds < 60
      ? `${seconds} ${seconds === 1 ? "second" : "seconds"}`
      : `${Math.ceil(seconds / 60)} ${Math.ceil(seconds / 60) === 1 ? "minute" : "minutes"}`;
  return `Please wait ${wait} before asking for another Verification Code.`;
}

export { VERIFICATION_CODE_RATE_LIMITED, verificationCodeWaitMessage };
