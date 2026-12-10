import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CreditCardIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

/** The payment step: paying happens on the gateway after the order is placed. */
function PaymentStep() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment</CardTitle>
        <CardDescription>
          After you place your order you’ll go to the secure payment page, then
          come back here.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3 rounded-lg border p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted [&_svg]:size-5">
            <HugeiconsIcon icon={CreditCardIcon} strokeWidth={2} />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-medium">
              Online payment with Zarinpal
            </span>
            <span className="text-xs text-muted-foreground">
              Pay with any Shetab bank card.
            </span>
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export { PaymentStep };
