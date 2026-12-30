// Kinetic UI, re-exported so the app imports from one place. See docs/ARCHITECTURE.md (UI).
import { ContextMenuItem as KineticContextMenuItem } from "@kineticui/ui";
import { ContextMenu as CtxPrimitive } from "radix-ui";
import { type ComponentProps, type ComponentRef, forwardRef } from "react";
import { cn } from "@/lib/utils";
import { menuItemClass } from "./dropdown-menu";

export {
  ContextMenu,
  ContextMenuContent,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@kineticui/ui";

type ItemProps = ComponentProps<typeof KineticContextMenuItem> & { asChild?: boolean };

/** Same as DropdownMenuItem: links (asChild) render the Radix item with Kinetic's styling. */
export const ContextMenuItem = forwardRef<ComponentRef<typeof KineticContextMenuItem>, ItemProps>(
  function ContextMenuItem({ asChild, className, ...props }, ref) {
    if (asChild) {
      return <CtxPrimitive.Item ref={ref} asChild className={cn(menuItemClass, className)} {...props} />;
    }
    return <KineticContextMenuItem ref={ref} className={className} {...props} />;
  },
);
