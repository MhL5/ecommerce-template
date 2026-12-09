import type { OrderAddress } from "@/features/orders/types";

/** A delivery address as lines of text: recipient, street, city and province, postal code, mobile. */
function AddressLines({ address }: { address: OrderAddress }) {
  return (
    <>
      <span className="block">{address.recipientName}</span>
      <span className="block">{address.streetAddress}</span>
      <span className="block">
        {address.city}, {address.province}
      </span>
      <span className="block">Postal code {address.postalCode}</span>
      <span className="block text-muted-foreground">
        {address.recipientMobile}
      </span>
    </>
  );
}

/** One-line summary: street address, city, province. */
function formatAddressLine(address: OrderAddress) {
  return `${address.streetAddress}, ${address.city}, ${address.province}`;
}

export { AddressLines, formatAddressLine };
