import { initials } from "@/features/auth/utils/initials";
import { UserIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

/** Avatar text: the name's initials, or a person icon while the name is still the mobile number. */
function UserInitials({ name }: { name: string }) {
  const letters = initials(name);
  return letters || <HugeiconsIcon icon={UserIcon} strokeWidth={2} />;
}

export { UserInitials };
