// Kinetic UI, re-exported so the app imports from one place. See docs/ARCHITECTURE.md (UI).
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export { Kbd } from "@kineticui/ui";

/** Keys pressed together, e.g. <KbdGroup><Kbd>⌘</Kbd><Kbd>K</Kbd></KbdGroup>. */
export function KbdGroup({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <kbd className={cn("inline-flex items-center gap-1", className)} {...props} />;
}
