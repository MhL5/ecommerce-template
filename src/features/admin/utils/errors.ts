import { toast } from "@/components/ui/toast";
import { ORPCError } from "@orpc/client";

/** A readable message for a failed admin request. */
function errorMessage(error: unknown) {
  if (error instanceof ORPCError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Try again.";
}

/** The failure toast every admin action shares. */
function toastError(title: string, error: unknown) {
  toast.add({ type: "error", title, description: errorMessage(error) });
}

export { errorMessage, toastError };
