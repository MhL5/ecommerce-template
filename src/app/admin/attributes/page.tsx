import { AdminAttributes } from "@/features/admin/components/attributes/AdminAttributes";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Attributes" };

export default function AdminAttributesPage() {
  return <AdminAttributes />;
}
