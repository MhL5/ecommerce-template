import { AdminBrands } from "@/features/admin/components/brands/AdminBrands";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Brands" };

export default function AdminBrandsPage() {
  return <AdminBrands />;
}
