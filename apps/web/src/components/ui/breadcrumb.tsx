"use client";

// Kinetic UI's Breadcrumb with Next.js links. See docs/ARCHITECTURE.md (UI).
import { Breadcrumb as KineticBreadcrumb } from "@kineticui/ui";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface Crumb {
  /** Text, or text with an icon. */
  label: ReactNode;
  /** Leave out for the current page (the last crumb) or a step that isn't a link. */
  href?: string;
}

/**
 * The trail to the current page; the last crumb is the page itself. Server components can use
 * it too: Kinetic's link renderer (a function) stays on this side.
 */
export function Breadcrumb({ items, className }: { items: Crumb[]; className?: string }) {
  return (
    <KineticBreadcrumb
      items={items}
      className={cn("min-w-0 [&_li]:min-w-0 [&_li>*]:inline-flex [&_li>*]:items-center [&_li>*]:gap-1.5", className)}
      renderLink={(item, linkClass) => (
        <Link href={item.href as Route} className={linkClass}>
          {item.label}
        </Link>
      )}
    />
  );
}
