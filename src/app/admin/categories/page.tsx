import { AdminCategories } from "@/features/admin/components/categories/AdminCategories";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Categories" };

export default function AdminCategoriesPage() {
  return <AdminCategories />;
}
