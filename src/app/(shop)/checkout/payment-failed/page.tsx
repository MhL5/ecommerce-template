import {
  PaymentFailed,
  PaymentFailedSkeleton,
} from "@/features/checkout/components/PaymentFailed";
import { PageContainer } from "@/features/layout/components/PageContainer";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Payment failed",
  robots: { index: false },
};

export default function PaymentFailedPage() {
  return (
    <PageContainer className="py-10 sm:py-14">
      <Suspense fallback={<PaymentFailedSkeleton />}>
        <PaymentFailed />
      </Suspense>
    </PageContainer>
  );
}
