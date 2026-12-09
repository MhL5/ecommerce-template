"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import {
  NEW_ADDRESS,
  SavedAddressPicker,
} from "@/features/addresses/components/SavedAddressPicker";
import {
  useAddressActions,
  useAddresses,
} from "@/features/addresses/hooks/use-addresses";
import { useSession } from "@/features/auth/hooks/use-session";
import { CartViewSkeleton } from "@/features/cart/components/CartViewSkeleton";
import { EmptyCart } from "@/features/cart/components/EmptyCart";
import { useCart } from "@/features/cart/hooks/use-cart";
import {
  type Discount,
  computeTotals,
  getFreeShippingThreshold,
} from "@/features/cart/utils/totals";
import {
  AddressFields,
  ContactFields,
} from "@/features/checkout/components/AddressFields";
import { CheckoutSummary } from "@/features/checkout/components/CheckoutSummary";
import { PaymentFields } from "@/features/checkout/components/PaymentFields";
import { ShippingMethodField } from "@/features/checkout/components/ShippingMethodField";
import {
  usePlaceOrder,
  useShippingMethods,
} from "@/features/checkout/hooks/use-checkout";
import {
  type CheckoutErrors,
  type CheckoutValues,
  toPlaceOrderInput,
  validateCheckout,
} from "@/features/checkout/utils/schema";
import { errorMessage } from "@/lib/errorMessage";
import { formatPrice } from "@/lib/format";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

function formValues(form: HTMLFormElement) {
  return Object.fromEntries(
    [...new FormData(form).entries()].map(([key, value]) => [
      key,
      typeof value === "string" ? value : "",
    ]),
  );
}

function PlacingOrder() {
  return (
    <Empty className="py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Spinner />
        </EmptyMedia>
        <EmptyTitle>Order placed</EmptyTitle>
        <EmptyDescription>Taking you to your confirmation…</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

function CheckoutForm() {
  const { items, subtotal, hydrated } = useCart();
  const { user } = useSession();
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const { methods, hydrated: methodsLoaded } = useShippingMethods();
  // `null` until the shopper picks, which means "the first method".
  const [pickedMethod, setPickedMethod] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const placeOrderMutation = usePlaceOrder();
  const placing = placeOrderMutation.isPending;
  const [discount, setDiscount] = useState<Discount | null>(null);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const { addresses } = useAddresses(!!user);
  const { saveAddress } = useAddressActions();
  // `null` until the shopper picks, which means "their default address".
  const [pickedAddressId, setPickedAddressId] = useState<string | null>(null);
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const router = useRouter();

  if (!hydrated || !methodsLoaded) return <CartViewSkeleton />;
  // The cart empties right after an order is placed; don’t flash "empty".
  if (placedOrderId) return <PlacingOrder />;
  if (items.length === 0) return <EmptyCart />;

  // A code can stop qualifying when the cart changes (e.g. SAVE500's minimum).
  const activeDiscount =
    discount && subtotal >= (discount.minSubtotal ?? 0) ? discount : null;
  const shippingMethod =
    methods.find((method) => method.code === pickedMethod) ?? methods[0];
  const totals = computeTotals(
    subtotal,
    shippingMethod ?? null,
    activeDiscount,
  );
  const freeShippingThreshold = getFreeShippingThreshold(methods);
  const [firstName = "", ...rest] = (user?.name ?? "").split(" ");
  const addressId = pickedAddressId ?? addresses[0]?.id ?? NEW_ADDRESS;
  const savedAddress = addresses.find((entry) => entry.id === addressId);
  const defaults = {
    ...(user ? { email: user.email, firstName, lastName: rest.join(" ") } : {}),
    ...savedAddress,
  };
  const canSaveAddress = !!user && !savedAddress;

  // After the first submit, re-validate as the user fixes fields.
  function revalidate() {
    if (!submitted || !formRef.current) return;
    const result = validateCheckout(formValues(formRef.current));
    setErrors(result.success ? {} : result.errors);
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    const form = event.currentTarget;
    const result = validateCheckout(formValues(form));
    if (!result.success) {
      setErrors(result.errors);
      // Move focus to the first problem once the error state has rendered.
      requestAnimationFrame(() => {
        form.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      });
      return;
    }
    setErrors({});
    void placeOrder(result.data);
  }

  async function placeOrder(values: CheckoutValues) {
    const shippingAddress = {
      firstName: values.firstName,
      lastName: values.lastName,
      address1: values.address1,
      address2: values.address2,
      city: values.city,
      region: values.region,
      postalCode: values.postalCode,
      country: values.country,
      phone: values.phone,
    };

    let orderId: string;
    try {
      const order = await placeOrderMutation.mutateAsync(
        toPlaceOrderInput(values, activeDiscount?.code),
      );
      orderId = order.id;
    } catch (error) {
      toast.add({
        type: "error",
        title: "Your order wasn’t placed",
        description: errorMessage(error),
      });
      return;
    }

    if (user && canSaveAddress && saveNewAddress) {
      // The order is placed either way; a failed save isn't worth blocking on.
      saveAddress({ ...shippingAddress, label: "" }).catch(() => {});
    }
    setPlacedOrderId(orderId);
    router.replace(`/checkout/success?order=${orderId}` as Route);
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      onChange={revalidate}
      className="grid items-start gap-8 lg:grid-cols-[1fr_24rem]"
    >
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Contact</CardTitle>
            <CardDescription>
              How we’ll reach you about this order.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ContactFields errors={errors} defaults={defaults} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Shipping address</CardTitle>
            <CardDescription>Where should we send it?</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {addresses.length > 0 && (
              <SavedAddressPicker
                addresses={addresses}
                value={addressId}
                onChange={(next) => {
                  setPickedAddressId(next);
                  // The fields remount with the new values; re-check them.
                  requestAnimationFrame(revalidate);
                }}
              />
            )}
            <AddressFields
              // Remount so the uncontrolled inputs take the picked address.
              key={addressId}
              errors={errors}
              defaults={defaults}
            />
            {canSaveAddress && (
              <Field orientation="horizontal">
                <Checkbox
                  id="save-address"
                  checked={saveNewAddress}
                  onCheckedChange={setSaveNewAddress}
                  aria-label="Save this address to my account"
                />
                <FieldLabel htmlFor="save-address" className="font-normal">
                  Save this address to my account
                </FieldLabel>
              </Field>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Delivery</CardTitle>
            {freeShippingThreshold !== null && (
              <CardDescription>
                Standard shipping is free on orders over{" "}
                {formatPrice(freeShippingThreshold)}.
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>
            <ShippingMethodField
              methods={methods}
              value={shippingMethod?.code ?? ""}
              onChange={setPickedMethod}
              subtotal={subtotal}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Payment</CardTitle>
            <CardDescription>
              Test checkout: card details stay in your browser; only the brand
              and last four digits are sent.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PaymentFields errors={errors} onFilled={revalidate} />
          </CardContent>
        </Card>
      </div>
      <CheckoutSummary
        items={items}
        totals={totals}
        discount={activeDiscount}
        onDiscountChange={setDiscount}
        shippingMethod={shippingMethod}
        placing={placing}
      />
    </form>
  );
}

export { CheckoutForm };
