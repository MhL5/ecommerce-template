"use client";

import { Button } from "@/components/ui/button";
import type { MoveDirection } from "@/features/admin/utils/reorder";
import { ArrowDown01Icon, ArrowUp01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

/** Up / down controls for a row in an ordered admin list. */
function MoveButtons({
  label,
  isFirst,
  isLast,
  disabled,
  onMove,
}: {
  /** What the row is called, for the buttons' accessible names. */
  label: string;
  isFirst: boolean;
  isLast: boolean;
  disabled?: boolean;
  onMove: (direction: MoveDirection) => void;
}) {
  return (
    <span className="flex items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Move ${label} up`}
        disabled={disabled || isFirst}
        onClick={() => onMove("up")}
      >
        <HugeiconsIcon icon={ArrowUp01Icon} strokeWidth={2} />
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Move ${label} down`}
        disabled={disabled || isLast}
        onClick={() => onMove("down")}
      >
        <HugeiconsIcon icon={ArrowDown01Icon} strokeWidth={2} />
      </Button>
    </span>
  );
}

export { MoveButtons };
