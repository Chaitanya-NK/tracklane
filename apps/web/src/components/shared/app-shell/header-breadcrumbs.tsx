"use client";

import { usePathname } from "next/navigation";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { findNavItem } from "@/config/navigation";

export function HeaderBreadcrumbs() {
  const pathname = usePathname();
  const current = findNavItem(pathname);
  return <Breadcrumb items={[{ label: "Tracklane" }, { label: current?.title ?? "Page" }]} />;
}
