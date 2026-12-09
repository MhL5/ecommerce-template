import { AdminShippingMethods } from "@/features/admin/components/shipping/AdminShippingMethods";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Shipping" };

export default function AdminShippingPage() {
  return <AdminShippingMethods />;
}
