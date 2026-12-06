/** A message for an API (oRPC) or network error that's fine to show a shopper. */
function errorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
) {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export { errorMessage };
