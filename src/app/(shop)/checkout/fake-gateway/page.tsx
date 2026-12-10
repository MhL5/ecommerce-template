import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer } from "@/features/layout/components/PageContainer";
import { formatPrice } from "@/lib/format";
import { isFakePaymentProvider } from "@/lib/payments";
import { fakeGatewayReturnPath } from "@/lib/payments/fake";
import { db } from "@/prisma/db";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Test payment gateway",
  robots: { index: false },
};

type SearchParams = PageProps<"/checkout/fake-gateway">["searchParams"];

/**
 * Stands in for a real gateway's payment page when `PAYMENT_PROVIDER=fake`:
 * Pay and Fail send the browser back to the callback URL as a gateway would.
 */
async function FakeGateway({ searchParams }: { searchParams: SearchParams }) {
  if (!isFakePaymentProvider()) notFound();

  const { ref, callback } = await searchParams;
  if (typeof ref !== "string" || typeof callback !== "string") notFound();

  const payment = await db.payment.findUnique({
    where: {
      provider_providerReference: { provider: "fake", providerReference: ref },
    },
    select: { amount: true, status: true, order: { select: { number: true } } },
  });
  if (!payment) notFound();

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>Test payment gateway</CardTitle>
        <CardDescription>
          Development only: no money moves. Choose what the gateway reports.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 text-sm">
        <span className="text-muted-foreground">
          Order {payment.order.number}
        </span>
        <span className="text-2xl font-semibold tabular-nums">
          {formatPrice(payment.amount)}
        </span>
        {payment.status !== "pending" && (
          <span className="text-muted-foreground">
            This payment is already {payment.status}.
          </span>
        )}
      </CardContent>
      <CardFooter className="gap-3">
        <Button
          nativeButton={false}
          render={<a href={fakeGatewayReturnPath(callback, ref, "OK")} />}
        >
          Pay
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<a href={fakeGatewayReturnPath(callback, ref, "NOK")} />}
        >
          Fail
        </Button>
      </CardFooter>
    </Card>
  );
}

export default function FakeGatewayPage({
  searchParams,
}: PageProps<"/checkout/fake-gateway">) {
  return (
    <PageContainer className="py-10 sm:py-14">
      <Suspense
        fallback={<Skeleton className="mx-auto h-64 w-full max-w-md" />}
      >
        <FakeGateway searchParams={searchParams} />
      </Suspense>
    </PageContainer>
  );
}
